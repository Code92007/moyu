import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Library, matchesRule } from '../src/engine.js';
import { createSession, playPoemTurn, finishSession, expireSession, archiveSession, restoreSession } from '../src/game.js';
const poems=JSON.parse(await readFile(new URL('../data/poems.json',import.meta.url)));
const library=new Library([],poems);
const config={mode:'char',keyword:'月',players:'bot',seconds:'30'};
const fresh=()=>createSession('feihua',config,[],{mode:'char',keyword:'月'},1000);

test('opponent replies with a valid unused real verse and source, and resets the human timer',()=>{
 const before=fresh();const copy=structuredClone(before);
 const {session}=playPoemTurn(library,before,'床前明月光',2000,()=>0);
 assert.equal(session.history.length,2);
 assert.deepEqual(session.history.map(x=>x.role),['你','墨友']);
 assert.ok(session.history.every(x=>x.text.includes('月')&&x.poemId&&x.credit));
 assert.notEqual(session.history[0].text,session.history[1].text);
 assert.ok(library.validatePoem(session.history[1].text,session.rule,['床前明月光']).record);
 assert.equal(session.deadline,32000);assert.deepEqual(before,copy);
});
test('both sides share the used list across many rounds and refresh serialization',()=>{
 let session=fresh();
 for(let round=0;round<15&&!session.ended;round++){
  const human=library.poemCandidates(session.rule,session.history.map(x=>x.text))[0];assert.ok(human);
  session=playPoemTurn(library,session,human.text,2000+round,()=>0.5).session;
  session=restoreSession(JSON.parse(JSON.stringify(session)),library);assert.ok(session);
 }
 const used=[];
 for(const move of session.history){assert.ok(library.validatePoem(move.text,{mode:'char',keyword:'月'},used).record);used.push(move.text);}
 assert.equal(new Set(used).size,used.length);
});
test('invalid or repeated player answers do not trigger an opponent turn',()=>{
 const start=fresh();assert.ok(playPoemTurn(library,start,'今晚月亮好漂亮',2000).error);assert.equal(start.history.length,0);
 const valid=playPoemTurn(library,start,'床前明月光',2000,()=>0).session;
 const snapshot=structuredClone(valid);
 assert.ok(playPoemTurn(library,valid,valid.history[1].text,3000).error);
 assert.deepEqual(valid,snapshot);
});
test('all six rules apply to the opponent, including the updated head in verse chaining',()=>{
 const rules=[{mode:'char',keyword:'花'},{mode:'both',keyword:'花月'},{mode:'either',keyword:'风月'},{mode:'position',keyword:'月',position:1},{mode:'chain',keyword:'春'},{mode:'theme',keyword:'春夏秋冬'}];
 for(const rule of rules){
  const first=library.poemCandidates(rule).find(x=>library.poemCandidates({...rule,...(rule.mode==='chain'?{expected:Array.from(x.text).at(-1)}:{})},[x.text]).length);
  assert.ok(first,rule.mode);
  const session=createSession('feihua',{...config,...rule},[],rule,1000);
  const next=playPoemTurn(library,session,first.text,2000,()=>0).session;
  assert.equal(next.history.length,2,rule.mode);
  const expectedRule=rule.mode==='chain'?{...rule,expected:Array.from(first.text).at(-1)}:rule;
  assert.ok(matchesRule(next.history[1].text,expectedRule),rule.mode);
  if(rule.mode==='chain')assert.equal(next.rule.expected,Array.from(next.history[1].text).at(-1));
 }
});
test('opponent searches beyond the first 20 hints',()=>{
 const custom=new Library([],Array.from({length:30},(_,i)=>({id:String(i),title:'测试',author:'测试',dynasty:'唐',paragraphs:[`月${String.fromCharCode(0x4e00+i)}山水风云。`]})));
 const used=custom.lines.slice(0,25).map(x=>x.text);
 const reply=custom.pickPoemReply({mode:'char',keyword:'月'},used,()=>0);
 assert.ok(reply&&!used.includes(reply.text));
});
test('no available opponent reply produces a win; no human reply after the bot produces a loss',()=>{
 const single=new Library([],[{id:'a',title:'甲',author:'甲',dynasty:'唐',paragraphs:['床前明月光。']}]);
 const win=playPoemTurn(single,fresh(),'床前明月光',2000).session;
 assert.equal(win.outcome,'win');assert.equal(win.history.length,1);assert.equal(win.deadline,null);
 const pair=new Library([],[{id:'a',title:'甲',author:'甲',dynasty:'唐',paragraphs:['床前明月光。','举头望明月。']}]);
 const loss=playPoemTurn(pair,fresh(),'床前明月光',2000,()=>0).session;
 assert.equal(loss.outcome,'loss');assert.equal(loss.history.length,2);
});
test('timeout ends a bot match before accepting a late verse; completed games cannot advance',()=>{
 const session=fresh();assert.equal(expireSession(session,30999),session);
 const ended=expireSession(session,31000);assert.equal(ended.outcome,'loss');assert.equal(ended.finishedAt,31000);
 assert.equal(ended.history.length,0);assert.equal(ended.deadline,null);
 assert.equal(playPoemTurn(library,session,'床前明月光',31000).session.outcome,'loss');
 assert.ok(playPoemTurn(library,ended,'床前明月光',32000).error);
});
test('solo and local two-player modes keep one answer per turn and alternate the right player',()=>{
 for(const players of ['solo','duo']){
  const start=createSession('feihua',{...config,players},[],{mode:'char',keyword:'月'},1000);
  const next=playPoemTurn(library,start,'床前明月光',2000).session;assert.equal(next.history.length,1);
  const other=playPoemTurn(library,next,'举头望明月',3000).session;assert.equal(other.history.length,2);
  assert.deepEqual(other.history.map(x=>x.role),players==='duo'?['诗友甲','诗友乙']:['你','你']);
 }
});
test('archive saves each completed match once, snapshots it, keeps newest 50 and survives JSON restore',()=>{
 assert.deepEqual(archiveSession([],fresh()),[]);
 let records=[];
 for(let i=0;i<55;i++)records=archiveSession(records,finishSession(fresh(),'主动结束','stopped',2000+i));
 assert.equal(records.length,50);assert.equal(records[0].finishedAt,2054);assert.equal(records.at(-1).finishedAt,2005);
 assert.equal(archiveSession(records,records[0]),records);
 const live=finishSession(fresh(),'另开一局','restarted',3000);records=archiveSession(records,live);live.config.keyword='花';
 assert.equal(records[0].config.keyword,'月');
 const restored=JSON.parse(JSON.stringify(records)).map(x=>restoreSession(x,library));assert.ok(restored.every(Boolean));
 assert.equal(restored[0].outcome,'restarted');
});
test('legacy last-game records migrate without discarding moves; malformed history is ignored',()=>{
 const value={kind:'feihua',config:{...config,players:'solo'},rule:{mode:'char',keyword:'月'},history:[],hints:0};
 const restored=restoreSession(value,library);assert.ok(restored.id);assert.equal(restored.startedAt,null);
 assert.equal(restoreSession({kind:'feihua',history:'bad'},library),null);
 assert.equal(restoreSession({...value,history:[{text:'编造诗句',role:'你',poemId:'missing'}]},library),null);
});
