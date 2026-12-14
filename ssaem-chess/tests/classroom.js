// Exercise real lobby, command and sync handlers. Only the network transport
// is replaced. Serializing every packet keeps clients' state independent.
import assert from 'node:assert/strict';
import {Session} from '../session.js';
import {Room} from '../net.js';

const noop=()=>{};
const pipe=receive=>(key,data)=>{
  const json=JSON.stringify(data);
  assert(Buffer.byteLength(json)<61440);
  receive(key,JSON.parse(json));
  return true;
};

export function classroom(names=[],fill=false){
  const peers=[],errors=[],leaves=[],clients=new Map();
  function connect(mode,name){
    const s=new Session(mode,(kind,msg)=>{if(kind==='leave')leaves.push(msg)},msg=>errors.push(msg));
    const method=mode==='host'?'host':'join';
    const original=Room.prototype[method];
    try{
      Room.prototype[method]=noop;
      s.connect(name,'2718');
    }finally{Room.prototype[method]=original}
    s.room.destroy=s.room.broadcast=noop;
    s.room.onStatus('online','연결됨');
    return s;
  }
  const host=connect('host','선생님');
  host.fill=fill;
  host.room.send=pipe((key,data)=>clients.get(key).room.onData('host',data));
  function add(name){
    const guest=connect('guest',name);
    const key=(peers.length+1).toString(16).padStart(32,'0');
    peers.push(guest);
    clients.set(key,guest);
    guest.room.send=pipe((target,data)=>{
      assert.equal(target,'host');
      host.room.onData(key,data);
    });
    guest.room.onOpen('host');
    return guest;
  }
  function teardown(){
    peers.forEach(p=>p.destroy());
    host.destroy();
  }
  names.forEach(add);
  return {host,peers,add,teardown,errors,leaves};
}
