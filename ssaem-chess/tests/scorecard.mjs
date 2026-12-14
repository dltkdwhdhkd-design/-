import assert from 'node:assert/strict';
import {finale} from '../finale.js';

const name='<b>&"글\'';
const board=[null,{id:3,star:3,item:'marker',item2:'quill'}];
const players=[{rank:2,name:'나',board,wins:3},{rank:1,name,board:[],wins:4}];
const match={winner:1,players,round:7};
const renders=(mode,rows,me=0)=>finale({mode,me,match},rows,'<i>rank-list</i>');
const history=[1,1,-1,1,0,-1].map((win,i)=>({
  round:i+1,win,pve:i===2,units:[{id:8,star:1,total:102},{id:8,star:2,total:101},{id:3,star:3,total:202}]
}));
const solo=renders('solo',history);
assert(solo.includes('&lt;b&gt;&amp;&quot;글&#39; 우승'));
assert(!solo.includes(name));
for(const s of ['3승 1무 1패','3회','배혜진','t09_s2.webp','1,218','채점 펜','속기 깃펜','rank-list','data-do="recap"','data-do="again"','data-do="leave"']){
  assert(solo.includes(s),s);
}
const losing=history.map(r=>({...r,hp:r.round===6?0:60}));
assert(renders('guest',losing).includes('6R 탈락'));
assert(!renders('guest',[{...losing.at(-1),round:7}]).includes('탈락'));
for(const p of players)p.hp=0;
assert(renders('guest',losing).includes('동시에 탈락'));
players[1].hp=1;
assert(!renders('guest',losing).includes('동시에 탈락'));
const empty=renders('guest',[],1);
assert(!empty.includes('data-do="again"')&&!empty.includes('data-do="recap"'));
assert(empty.includes('방장이 재경기')&&empty.includes('data-do="leave"')&&empty.includes('출전한 선생님이 없습니다'));
assert(renders('guest',history.slice(1)).includes('이 기기에 남은'));
const host=renders('host',[],-1);
for(const s of ['우승 팀','&lt;b&gt;&amp;&quot;글&#39; 우승','rank-list','data-do="again"','data-do="leave"'])assert(host.includes(s),s);
for(const s of ['내 순위','채점 펜','data-do="recap"'])assert(!host.includes(s),s);
console.log('Scorecard verified for win streaks, duplicate teachers, equipment, escaped names, guests and partial records.');
