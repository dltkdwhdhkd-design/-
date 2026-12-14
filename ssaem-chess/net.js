import {Relay} from './relay.js';
// A single host owns the game. Guest transport IDs never carry a nickname.
// Only a room address and random signalling IDs are needed to set up WebRTC.
// Same-browser players can also meet on a local BroadcastChannel.
const PREFIX = 'ssc-kr-school3-';
const now = () => performance.now();
const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
const valid = s => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s);
const noop = () => {};
const encoder = new TextEncoder();
const failed = link => link.conn?.peerConnection?.connectionState === 'failed' ||
  link.conn?.peerConnection?.iceConnectionState === 'failed';

export class Room {
  constructor({onStatus=noop, onOpen=noop, onClose=noop, onData=noop}={}) {
    Object.assign(this, {onStatus, onOpen, onClose, onData});
    this.links = new Map();
    this.pending = new Set();
    this.recovering = new Map();
    this.localLinks = new Map();
    this.tab = nonce();
    this.pageLeave = () => {
      if(this.hosting&&this.relay&&this.onSuspend){
        this.onSuspend();
        this.destroy(true);
      }else this.destroy();
    };
    this.wake = () => {
      if (this.done || !this.clock || document.hidden) return;
      // On return from a suspended tab, allow the heartbeat to arrive
      // before treating the time spent asleep as a network failure.
      const t = now();
      for (const link of this.links.values()) {
        link.last = Math.max(link.last, t - 20000);
        link.ping = 0;
      }
      this._tick();
    };
  }

  host(code) { this._start(code, true); }
  join(code) { this._start(code, false); }

  send(id, payload) {
    if(this.relay)return this.relay.send(id,payload);
    const link = this.links.get(id);
    if (!link || this.done) return false;
    const n = link.tx + 1;
    if (!this._write(link, ['data', n, payload])) return false;
    link.tx = n;
    return true;
  }

  broadcast(payload) {
    for (const id of this.links.keys()) this.send(id, payload);
  }

  destroy(suspended=false) {
    if (this.done) return;
    this.done = true;
    this.relay?.close(suspended||this.hosting&&(this.failure==='network'||!!this.hostResume));
    removeEventListener('pagehide', this.pageLeave);
    globalThis.document?.removeEventListener('visibilitychange', this.wake);
    clearInterval(this.clock);
    clearTimeout(this.boot);
    // Closing the host tab terminates the match. A dropped heartbeat is
    // different: 'bye' without this marker permits reconnecting.
    for (const link of this.links.values()) this._write(link, this.hosting ? ['bye','closed'] : ['bye']);
    this.bc?.close();
    this.links.clear();
    this.pending.clear();
    this.recovering.clear();
    this.localLinks.clear();
    this.peer?.destroy();
    this.unlock?.();
  }

  _status(kind, detail) {
    if (this.done || this.state === kind && this.detail === detail) return;
    this.state = kind;
    this.detail = detail;
    this.onStatus(kind, detail);
  }

  _start(code, hosting) {
    if (this.done || this.code) return;
    if (!/^\d{4}$/.test(String(code))) {
      this._status('error', '방 코드 네 자리를 확인하세요.');
      return;
    }
    this.code = String(code);
    this.hosting = hosting;
    this.addr = PREFIX + this.code;
    this.started = now();
    this.nextDial = this.nextSignal = 0;
    this.failures = 0;
    addEventListener('pagehide', this.pageLeave);
    globalThis.document?.addEventListener('visibilitychange', this.wake);
    this._status('retry', hosting ? '방을 여는 중입니다.' : '방을 찾는 중입니다.');
    if (hosting) this._begin();
    else this._identity();
  }

  // A duplicated browser tab inherits sessionStorage. Only one active tab
  // may claim the same guest slot. A refresh releases the lock.
  async _identity() {
    const key = this.addr + ':seat';
    let seat=this.ticket?.key;
    try {
      const old=sessionStorage.getItem(key+':name');
      if(!seat&&!this.freshSeat&&(!old||old===this.name))seat=sessionStorage.getItem(key);
    } catch {}
    if (!valid(seat)) seat = nonce();
    const activate = id => {
      if (this.done) return;
      this.seat = id;
      try { sessionStorage.setItem(key, id);sessionStorage.setItem(key+':name',this.name||''); } catch {}
      this._begin();
    };
    let locks;
    try{locks=globalThis.navigator?.locks}catch{}
    if (!locks) {
      if (!this.ticket&&performance.getEntriesByType('navigation')[0]?.type === 'navigate') seat = nonce();
      return activate(seat);
    }
    const claim = async id => {
      await locks.request(PREFIX + id, {ifAvailable:true}, lock => {
        if (this.done) return;
        if(!lock&&this.ticket){
          this._status('error','이 자리는 다른 탭에서 접속 중입니다. 먼저 열어 둔 탭을 닫고 재접속해 주세요.');
          this.destroy();return;
        }
        if (!lock) return claim(nonce());
        return new Promise(release => {
          this.unlock = release;
          activate(id);
        });
      });
    };
    claim(seat).catch(() => { if (!this.seat) activate(seat); });
  }

  _begin() {
    if (this.done) return;
    // The published game always uses HTTPS, including classmates on the
    // same Wi-Fi. No device-to-device route, UDP or local discovery required.
    if (['dltkdwhdhkd-design.github.io','ssaem-chess-rooms.kittien.chatgpt.site'].includes(globalThis.location?.hostname)) {
      this.relay=new Relay(this);
      return;
    }
    try {
      this.bc = new BroadcastChannel(this.addr);
      this.bc.onmessage = e => this._local(e.data);
      this._post('*', [this.hosting ? 'check' : 'find']);
    } catch { this.bc = null; }
    this.boot = setTimeout(() => this._tick(), this.hosting ? 50 : 230);
    this.clock = setInterval(() => this._tick(), 1000);
  }

  _post(to, msg) {
    this.bc?.postMessage({from:this.tab, to, msg});
  }

  _occupied() {
    this._status('error', '이미 사용 중인 코드입니다. 새 방을 만들어 주세요.');
    this.destroy();
  }

  _local(packet) {
    if (!packet || this.done) return;
    const {from, to, msg} = packet;
    if (!valid(from) || from === this.tab || !Array.isArray(msg)) return;
    if (this.hosting && to === '*') {
      if (msg[0] === 'check') this._post(from, ['taken']);
      if (msg[0] === 'find') this._post(from, ['here']);
      return;
    }
    if (to !== this.tab) return;
    if (this.hosting && msg[0] === 'taken') return this._occupied();
    if (!this.hosting && msg[0] === 'here') {
      if (this.links.size || this.pending.size || now() < this.nextDial) return;
      const link = this._link(from);
      this.localLinks.set(from, link);
      this._write(link, ['hello', this.seat]);
      return;
    }
    let link = this.localLinks.get(from);
    // A suspended tab may wake up and rediscover us before our own timeout.
    // The new handshake starts a fresh ordered stream in both directions.
    if (this.hosting && link?.id && msg[0] === 'hello' && link.id === msg[1]) {
      link.tx = link.rx = 0;
      link.last = now();
      return this._write(link, ['accept']);
    }
    if (this.hosting && !link && msg[0] === 'hello') {
      if (this.links.size + this.pending.size > 24) return;
      link = this._link(from);
      this.localLinks.set(from, link);
    }
    if (link) this._read(link, msg);
  }

  _link(tab=null, conn=null) {
    const link = {tab, conn, tx:0, rx:0, last:now(), ping:0};
    this.pending.add(link);
    return link;
  }

  _bind(link, id) {
    this.pending.delete(link);
    this.recovering.delete(id);
    const old = this.links.get(id);
    link.id = id;
    this.links.set(id, link);
    if (old && old !== link) this._drop(old);
    if (!this.hosting) {
      this.wasConnected = true;
      this.lostAt = null;
      this._status(link.tab ? 'local' : 'online', link.tab ? '같은 브라우저에서 연결됐습니다.' : '방장과 연결됐습니다.');
    }
    if (!this.done) this.onOpen(id);
  }

  _drop(link, interrupted = failed(link)) {
    if (link.closed) return;
    link.closed = true;
    this.pending.delete(link);
    this.localLinks.delete(link.tab);
    try { link.conn?.close(); } catch {}
    if (this.links.get(link.id) !== link) return;
    this.links.delete(link.id);
    if (this.done) return;
    if (this.hosting && interrupted) {
      // Allow a failed ICE connection to be replaced before handing the
      // seat to a bot. An explicit leave still takes effect immediately.
      this.recovering.set(link.id, now() + 1800);
      return;
    }
    if (!this.hosting) {
      this.lostAt = now();
      this.nextDial = 0;
      this._status('disconnected', '방장과 연결이 끊겨 다시 연결하고 있습니다.');
    }
    this.onClose(link.id);
    if (interrupted && !this.hosting) this._dial();
  }

  _write(link, msg) {
    if (link.closed) return false;
    try {
      if (link.tab) this._post(link.tab, msg);
      else {
        if (failed(link)) { this._drop(link, true); return false; }
        if (!link.conn?.open) return false;
        const text = JSON.stringify(msg);
        if (encoder.encode(text).length > 61440) return false;
        link.conn.send(text);
      }
      return !link.closed;
    } catch {
      this._drop(link);
      return false;
    }
  }

  _read(link, msg) {
    if (this.done || link.closed || !Array.isArray(msg)) return;
    const [type, n, payload] = msg;
    if (!link.id) {
      if (this.hosting && type === 'hello' && valid(n)) {
        if (this._write(link, ['accept'])) this._bind(link, n);
      } else if (!this.hosting && type === 'accept' && !this.links.size) {
        this._bind(link, 'host');
      } else this._drop(link);
      return;
    }
    if (this.links.get(link.id) !== link) return;
    link.last = now();
    if (type === 'bye' && n === 'closed' && !this.hosting) {
      this.onData('host', {op:'closed'});
      return this.destroy();
    }
    if (type === 'bye') return this._drop(link);
    if (type === 'ping') return this._write(link, ['pong']);
    if (type !== 'data' || !Number.isSafeInteger(n) || n <= link.rx) return;
    if (n !== link.rx + 1) return this._drop(link);
    link.rx = n;
    this.onData(link.id, payload);
  }

  _wire(conn) {
    if (this.done || this.links.size + this.pending.size > 24 ||
        conn.serialization !== 'raw' || conn.label !== this.addr) {
      conn.close();
      return;
    }
    const link = this._link(null, conn);
    conn.on('close', () => this._drop(link));
    conn.on('error', () => this._drop(link));
    conn.on('open', () => {
      // Some browsers leave the data channel "open" even after its peer
      // connection failed. Reconnect before the current 10-second pick ends.
      conn.peerConnection?.addEventListener('connectionstatechange', () => {
        if (failed(link)) this._drop(link, true);
      });
      if (!this.hosting) this._write(link, ['hello', this.seat]);
    });
    conn.on('data', value => {
      if (typeof value !== 'string' || value.length > 61440) return this._drop(link);
      let packet;
      try { packet = JSON.parse(value); } catch { return this._drop(link); }
      this._read(link, packet);
    });
  }

  _signalDown() {
    if (this.done || now() < this.nextSignal) return;
    this.nextSignal = now() + Math.min(15000, 1200 * 2 ** Math.min(this.failures++, 4));
    if (this.hosting && this.bc) this._status('local', '같은 브라우저에서만 연결됩니다. 온라인 연결을 다시 시도합니다.');
    else if (!this.links.size) this._status('retry', '연결을 다시 시도하고 있습니다.');
  }

  async _signal() {
    if (this.starting || this.done) return;
    this.starting = true;
    this.connectingAt = now();
    try {
      if (this.peer && !this.peer.destroyed) {
        if (this.peer.disconnected) this.peer.reconnect();
        return;
      }
      await import('./vendor/peer.min.js');
      if (this.done || !this.hosting && this.links.size) return;
      const addr = this.hosting ? this.addr : PREFIX + 'g-' + nonce();
      const peer = this.peer = new window.Peer(addr, {secure:true, debug:0});
      peer.on('open', () => {
        if (this.done || peer !== this.peer) return;
        this.failures = this.nextSignal = 0;
        this.registered = true;
        if (this.hosting) this._status('online', '다른 기기에서 참가할 수 있습니다.');
        else this._dial();
      });
      peer.on('connection', c => {
        if (this.hosting) this._wire(c);
        else c.close();
      });
      peer.on('call', c => c.close());
      peer.on('disconnected', () => { if (peer === this.peer) this._signalDown(); });
      peer.on('error', e => {
        if (this.done || peer !== this.peer) return;
        if (e.type === 'unavailable-id' && this.hosting && !this.registered) return this._occupied();
        if (e.type === 'peer-unavailable' && !this.hosting) {
          for (const link of this.pending) if (link.conn && !link.conn.open) this._drop(link);
          this.nextDial = now() + 1800;
          if (!this.links.size) this._status('retry', '방을 찾고 있습니다. 방 코드를 확인하세요.');
        } else if (!peer.open) this._signalDown();
      });
    } catch { this._signalDown(); }
    finally { this.starting = false; }
  }

  _dial() {
    if (this.hosting || this.links.size || this.pending.size || !this.peer?.open || now() < this.nextDial) return;
    this.nextDial = now() + 1500;
    try {
      this._wire(this.peer.connect(this.addr, {label:this.addr, reliable:true, serialization:'raw'}));
    } catch { this._signalDown(); }
  }

  _tick() {
    if (this.done) return;
    const t = now();
    for (const [id, until] of this.recovering) {
      if (t < until) continue;
      this.recovering.delete(id);
      this.onClose(id);
    }
    for (const link of this.pending) if (t - link.last > (link.tab ? 3000 : 11000)) this._drop(link);
    for (const link of this.links.values()) {
      if (failed(link)) this._drop(link, true);
      else if (t - link.last > 25000) {
        if (link.tab) this._write(link, ['bye']);
        this._drop(link);
      }
      else if (t - link.ping >= 3500) {
        link.ping = t;
        this._write(link, ['ping']);
      }
    }
    if (!this.hosting) {
      if (this.links.size) return;
      if (this.lostAt != null && t - this.lostAt > 45000) {
        this._status('error', '방장과 다시 연결할 수 없습니다. 방이 열려 있다면 같은 탭에서 다시 참가하세요.');
        return this.destroy();
      }
      if (!this.wasConnected && t - this.started > 18000) {
        this._status('error', '방에 연결할 수 없습니다. 방 코드와 네트워크를 확인하세요.');
        return this.destroy();
      }
      if (!this.pending.size) this._post('*', ['find']);
    }
    if (!this.peer || this.peer.destroyed || this.peer.disconnected) {
      if (t >= this.nextSignal) this._signal();
    } else if (!this.peer.open && t - this.connectingAt > 8500) {
      this.peer.disconnect();
      this._signalDown();
    } else this._dial();
  }
}
