/* PHYSICS GP · MQTT 3.1.1 over WebSocket, clean sessions, QoS 0.
   Only live, non-retained traffic is used. Messages are never queued offline. */
(function () {
  'use strict';
  const MAX = 100 * 1024, encoder = new TextEncoder(), decoder = new TextDecoder('utf-8', { fatal: true });
  const bytes = (...args) => new Uint8Array(args);
  function join(chunks) {
    const out = new Uint8Array(chunks.reduce((n, chunk) => n + chunk.length, 0));
    let pos = 0;
    for (const chunk of chunks) { out.set(chunk, pos); pos += chunk.length; }
    return out;
  }
  function field(value) {
    const b = encoder.encode(value);
    if (!b.length || b.length > 65535 || value.includes('\0')) throw Error('Invalid MQTT text');
    return join([bytes(b.length >> 8, b.length), b]);
  }
  function frame(header, ...chunks) {
    let length = chunks.reduce((n, chunk) => n + chunk.length, 0);
    if (length > MAX) throw Error('MQTT packet too large');
    const prefix = [header];
    do {
      prefix.push((length & 127) | (length > 127 ? 128 : 0));
      length >>>= 7;
    } while (length);
    return join([new Uint8Array(prefix), ...chunks]);
  }
  function uniqueId() {
    return 'gp' + Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');
  }
  window.GPBroker = function (url, topics, onPacket, onStatus) {
    const filters = Array.from(new Set(topics));
    if (!filters.length) throw Error('Missing MQTT topics');
    const subscribe = frame(0x82, bytes(0, 1), ...filters.map(t => join([field(t), bytes(0)])));
    let ws, phase, pending, timer, failures = 0, stopped = false, status = null;
    const ready = () => !stopped && phase === 'ready' && ws && ws.readyState === 1;
    function report(value) {
      if (status === value) return;
      status = value;
      try { onStatus(value); } catch (e) { console.error(e); }
    }
    function schedule(fn, ms) {
      clearTimeout(timer);
      timer = setTimeout(fn, ms);
    }
    function disconnect() {
      clearTimeout(timer);
      const old = ws;
      ws = null; phase = 'idle'; pending = null;
      if (old) {
        old.onopen = old.onmessage = old.onerror = old.onclose = null;
        try {
          if (stopped && old.readyState === 1) old.send(bytes(0xe0, 0));
          old.close();
        } catch (_) { }
      }
      if (!stopped) {
        const base = Math.min(12000, 600 * Math.pow(2, failures++));
        schedule(connect, base * (0.7 + Math.random() * 0.6));
      }
      report(false);
    }
    function ping() {
      if (!ready()) return disconnect();
      try {
        ws.send(bytes(0xc0, 0));
        schedule(disconnect, 12000);
      } catch (_) { disconnect(); }
    }
    function handle(header, b) {
      if (phase === 'conn') {
        if (header !== 0x20 || b.length !== 2 || b[0] || b[1]) return disconnect();
        phase = 'sub';
        ws.send(subscribe);
      } else if (phase === 'sub' && header === 0x90) {
        if (b.length !== 2 + filters.length || b[0] || b[1] !== 1 || b.subarray(2).some(v => v !== 0)) return disconnect();
        phase = 'ready'; failures = 0;
        schedule(ping, 12000);
        report(true);
      } else if (header === 0xd0 && !b.length && phase === 'ready') {
        schedule(ping, 12000);
      } else if (header === 0x30 || header === 0x31) {
        // A broker may send retained PUBLISH packets even before its SUBACK.
        if (header & 1 || phase !== 'ready') return;
        const start = 2 + (b[0] << 8) + b[1];
        if (b.length < 3 || start <= 2 || start > b.length) return disconnect();
        const topic = decoder.decode(b.subarray(2, start));
        try { onPacket(topic, b.subarray(start)); } catch (e) { console.error(e); }
      } else disconnect();
    }
    // WebSocket message boundaries do not necessarily match MQTT packet boundaries.
    function receive(data) {
      const incoming = new Uint8Array(data);
      if (incoming.length > 4 * MAX) return disconnect();
      const buffer = pending ? join([pending, incoming]) : incoming;
      pending = null;
      let pos = 0;
      while (ws && pos < buffer.length) {
        const begin = pos, header = buffer[pos++];
        let length = 0, shift = 0, octet;
        do {
          if (pos === buffer.length) { pending = buffer.slice(begin); return; }
          octet = buffer[pos++];
          length += (octet & 127) << shift;
          shift += 7;
          if (length > MAX || (shift >= 21 && (octet & 128))) return disconnect();
        } while (octet & 128);
        if (pos + length > buffer.length) { pending = buffer.slice(begin); return; }
        handle(header, buffer.subarray(pos, pos + length));
        pos += length;
      }
    }
    function connect() {
      if (stopped || ws) return;
      try {
        const sock = ws = new WebSocket(url, 'mqtt');
        phase = 'conn';
        sock.binaryType = 'arraybuffer';
        schedule(disconnect, 10000);
        sock.onerror = sock.onclose = disconnect;
        sock.onopen = () => {
          try { sock.send(frame(0x10, field('MQTT'), bytes(4, 2, 0, 30), field(uniqueId()))); }
          catch (_) { disconnect(); }
        };
        sock.onmessage = e => {
          try { receive(e.data); } catch (_) { disconnect(); }
        };
      } catch (_) { disconnect(); }
    }
    function retry() { if (!stopped && !ws) schedule(connect, 50 + Math.random() * 300); }
    window.addEventListener('online', retry);
    schedule(connect, 0);
    return {
      get ready() { return !!ready(); },
      publish(topic, payload) {
        if (!ready() || ws.bufferedAmount > 65536 || !(payload instanceof Uint8Array) ||
            payload.length > MAX || !topic || /[+#\0]/.test(topic)) return false;
        let packet;
        try { packet = frame(0x30, field(topic), payload); } catch (_) { return false; }
        try { ws.send(packet); return true; } catch (_) { disconnect(); return false; }
      },
      close() {
        if (stopped) return;
        stopped = true;
        window.removeEventListener('online', retry);
        disconnect();
      }
    };
  };
})();
