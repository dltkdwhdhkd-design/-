// PHYSICS GP v13.8. Rebuild only the fields used by the game from decoded JSON.
// The transport supplies peerId and isHost from its connection, never from p.
(function () {
  'use strict';
  const PLAYER = /^p[0-9a-f]{16}$/;
  const AI = /^ai(?:[0-9]|1[0-5])$/;
  const RADIO = ['push', 'save', 'fuel', 'gap', 'good'];
  const SETUP = ['wg', 'gr', 'bb', 'fu'];
  const invalid = {};
  function requireValid(ok) { if (!ok) throw invalid; }
  function record(v) {
    requireValid(v !== null && typeof v === 'object' && !Array.isArray(v));
    const proto = Object.getPrototypeOf(v);
    requireValid(proto === Object.prototype || proto === null);
  }
  function array(v, min, max = min) {
    requireValid(Array.isArray(v) && v.length >= min && v.length <= max);
    return v;
  }
  function number(v, min, max) {
    requireValid(Number.isFinite(v) && v >= min && v <= max);
    return v;
  }
  function uint(v, max, min = 0) {
    requireValid(Number.isSafeInteger(v) && v >= min && v <= max);
    return v;
  }
  function bit(v) { return uint(v, 1); }
  function time(v) { return number(v, 0, 86400); }
  function text(v, max) {
    requireValid(typeof v === 'string' && v.length <= max * 2);
    return Array.from(v.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/</g, '‹').replace(/>/g, '›')).slice(0, max).join('');
  }
  function player(v) {
    requireValid(typeof v === 'string' && PLAYER.test(v));
    return v;
  }
  function raceId(v) {
    requireValid(typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v));
    return v;
  }
  function laps(v) {
    requireValid([1, 3, 5, 10, 15].includes(v));
    return v;
  }
  function setup(src, dst) {
    for (const k of SETUP) if (src[k] != null) dst[k] = uint(src[k], 2);
    if (src.ty != null) dst.ty = uint(src.ty, 3);
    if (src.num != null) dst.num = uint(src.num, 99);
  }
  function settings(s) {
    record(s);
    return { laps: laps(s.laps), fill: bit(s.fill), diff: uint(s.diff, 2),
      wet: s.wet == null ? 0 : bit(s.wet), trk: s.trk == null ? 0 : bit(s.trk) };
  }

  // Race descriptions are short-lived. All cars, seats and crews refer to this grid.
  function raceSpec(s, hostId) {
    record(s); record(s.h); record(s.cr);
    array(s.grid, 1, 16); array(s.ai, 0, 16);
    requireValid(s.aiBy === hostId);
    const spec = { rid: raceId(s.rid), aiBy: hostId, laps: laps(s.laps),
      hold: number(s.hold, 0.4, 1.6), w: bit(s.w), trk: bit(s.trk),
      grid: [], h: {}, ai: [], cr: {} };
    const cars = new Map(), seats = new Set(), crews = new Map(), teams = new Map();
    for (const g of s.grid) {
      array(g, 2);
      const human = g[0] === 'p';
      requireValid(human || g[0] === 'a');
      const key = human ? player(g[1]) : uint(g[1], s.ai.length - 1);
      const id = human ? key : 'ai' + key;
      const e = human ? s.h[key] : s.ai[key];
      record(e);
      const team = uint(e.l, 7), side = e.k == null ? 0 : bit(e.k);
      const seat = team * 2 + side;
      requireValid(!cars.has(id) && !seats.has(seat));
      cars.set(id, team); seats.add(seat);
      const entry = { n: text(e.n, 8), l: team, k: side, num: uint(e.num, 99) };
      if (human) {
        setup(e, entry);
        spec.h[id] = entry;
      } else {
        entry.t = text(e.t, 3);
        entry.sk = number(e.sk, 0.5, 1);
        entry.pm = number(e.pm, 0.5, 1);
        spec.ai[key] = entry;
      }
      spec.grid.push([g[0], key]);
    }
    requireValid(Object.keys(spec.h).length + s.ai.length === cars.size);
    requireValid(Object.keys(s.h).length === Object.keys(spec.h).length);
    const keys = Object.keys(s.cr);
    requireValid(keys.length <= cars.size);
    for (const id of keys) {
      requireValid(cars.has(id));
      const crew = array(s.cr[id], 2), pid = player(crew[0]), team = cars.get(id);
      requireValid(!cars.has(pid) && (!crews.has(pid) || crews.get(pid) === team));
      requireValid(!teams.has(team) || teams.get(team) === pid);
      crews.set(pid, team); teams.set(team, pid);
      spec.cr[id] = [pid, text(crew[1], 8)];
    }
    return spec;
  }

  // packCar uses radians. Bound even accumulated headings before wrapAng's loop.
  function motion(v) {
    const heading = number(v[2], -1e6, 1e6);
    return [number(v[0], -50000, 50000), number(v[1], -50000, 50000),
      heading % (2 * Math.PI), number(v[3], -500, 500), number(v[4], -500, 500), uint(v[5], 255)];
  }
  function tyre(v) {
    array(v, 6);
    requireValid(typeof v[3] === 'string' && /^[SMHW]{1,64}$/.test(v[3]));
    return [uint(v[0], 3), uint(v[1], 100), uint(v[2], 63), v[3],
      number(v[4], 0, 1e6), uint(v[5], 100000)];
  }
  function telemetry(t) {
    array(t, 13);
    return [number(t[0], 0, 250), uint(t[1], 100), time(t[2]), uint(t[3], 4),
      uint(t[4], 64), uint(t[5], 3), uint(t[6], 0x7fffffff), number(t[7], -1e4, 1e4),
      time(t[8]), bit(t[9]), uint(t[10], 1024), time(t[11]), bit(t[12])];
  }
  // Distances start negative on the grid. Finished cars can keep circulating.
  function distance(v) { return number(v, -1e6, 1e6); }
  function aiCars(list) {
    const ids = new Set(), result = [];
    for (const v of array(list, 0, 16)) {
      array(v, 12, 13);
      const id = uint(v[10], 15);
      requireValid(!ids.has(id)); ids.add(id);
      const row = motion(v);
      row.push(distance(v[6]), uint(v[7], 1024), time(v[8]), time(v[9]), id, tyre(v[11]));
      if (v.length === 13) row.push(telemetry(v[12]));
      result.push(row);
    }
    return result;
  }

  // The simulator also checks each recipient's crewId against the sending peer.
  function crewFields(p, out, peerId) {
    requireValid(out.rid && !out.c);
    out.crew = 1;
    out.cf = [];
    out.hb = uint(p.hb, 999);
    for (const id of array(p.cf, 1, 2)) {
      requireValid(typeof id === 'string' && (PLAYER.test(id) || AI.test(id)));
      requireValid(id !== peerId && !out.cf.includes(id));
      out.cf.push(id);
    }
    if (p.cmd != null) {
      out.cmd = [];
      let last = 0;
      for (const cm of array(p.cmd, 0, 8)) {
        array(cm, 4);
        const seq = uint(cm[0], 0x7fffffff, last + 1), kind = cm[1], target = cm[3];
        requireValid(out.cf.includes(target));
        let value = cm[2];
        if (kind === 'm') value = text(value, 40);
        else if (kind === 'r') requireValid(RADIO.includes(value));
        else {
          requireValid(kind === 'b' || kind === 'u' || kind === 't');
          uint(value, 3);
        }
        out.cmd.push([seq, kind, value, target]);
        last = seq;
      }
    }
    if (p.rel != null) {
      out.rel = [];
      for (const rel of array(p.rel, 0, 2)) {
        array(rel, 4);
        requireValid(out.cf.includes(rel[3]) && !out.rel.some(r => r[3] === rel[3]));
        out.rel.push([uint(rel[0], 64, 1), bit(rel[1]), uint(rel[2], 600000), rel[3]]);
      }
    }
  }

  window.gpValidate = function gpValidate(p, isHost, peerId) {
    try {
      record(p); player(peerId);
      const out = { sq: uint(p.sq, Number.MAX_SAFE_INTEGER, 1) };
      if (p.nick != null) out.nick = text(p.nick, 8);
      if (p.st != null) {
        requireValid(['lobby', 'race', 'results', 'left'].includes(p.st));
        out.st = p.st;
        if (p.st === 'left') return out;
      }
      if (p.liv != null) out.liv = uint(p.liv, 7);
      setup(p, out);
      if (p.seat != null) {
        array(p.seat, 2);
        out.seat = [uint(p.seat[0], 7), uint(p.seat[1], 2)];
        out.sa = uint(p.sa, Number.MAX_SAFE_INTEGER, 1);
      }
      if (p.ready != null) out.ready = !!out.seat;
      if (p.lr != null) out.lr = raceId(p.lr);
      if (p.rid != null) out.rid = raceId(p.rid);
      if (p.c != null) {
        requireValid(out.rid);
        out.c = motion(array(p.c, 6));
        out.d = distance(p.d);
        out.lap = uint(p.lap, 1024);
        out.fin = time(p.fin);
        out.best = time(p.best);
        if (p.vm != null) out.vm = number(p.vm, 0, 500);
        if (p.tp != null) out.tp = tyre(p.tp);
        if (p.tel != null) out.tel = telemetry(p.tel);
      }
      if (p.crew === 1) crewFields(p, out, peerId);
      if (isHost === true || isHost === 1) {
        if (p.host === 1) out.host = 1;
        if (p.tv === 1) {
          requireValid(!out.seat && !out.c && !out.crew);
          out.tv = 1;
          if (p.ok === 1) out.ok = 1;
        }
        if (p.set != null) out.set = settings(p.set);
        if (p.race != null) out.race = raceSpec(p.race, peerId);
        if (p.rt != null) out.rt = time(p.rt);
        if (p.ended != null) out.ended = raceId(p.ended);
        if (p.ai != null) {
          requireValid(out.rid);
          out.ai = aiCars(p.ai);
        }
      }
      return out;
    } catch (_) {
      return null;
    }
  };
})();
