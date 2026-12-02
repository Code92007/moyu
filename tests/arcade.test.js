import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Library } from '../src/engine.js';
import { restoreSession } from '../src/game.js';
import { puzzleModes,scoreSequence,splitPinyin,handleFeedback,buildClues,equationValue,validEquation,makeEquation,createPuzzle,guessPuzzle,revealPuzzle,strokeSimilarity,strokeHints } from '../src/arcade.js';
import { puzzleView } from '../src/arcade-ui.js';
const read=async name=>JSON.parse(await readFile(new URL(`../data/${name}.json`,import.meta.url)));
const [idioms,assets,strokes]=await Promise.all(['idioms','arcade','strokes'].map(read));assets.strokes=strokes;
const library=new Library(idioms,[]);
const config={challenge:'practice',difficulty:'normal',first:'meaning'};
const fresh=(mode,extra={})=>createPuzzle(mode,{...config,...extra},library,assets,1000,()=>0);

test('feedback consumes duplicate letters after reserving exact matches',()=>{
 assert.deepEqual(scoreSequence('allee','apple'),['correct','present','absent','absent','correct']);
 assert.deepEqual(scoreSequence('0011','0102'),['correct','present','present','absent']);
 assert.deepEqual(scoreSequence('aaaaa','apple'),['correct','absent','absent','absent','absent']);
});
test('pinyin keeps ü, digraphs, zero initial and neutral tone separate',()=>{
 assert.deepEqual(splitPinyin('lǜ'),{initial:'l',final:'v',tone:'4'});
 assert.deepEqual(splitPinyin('zhōng'),{initial:'zh',final:'ong',tone:'1'});
 assert.deepEqual(splitPinyin('ā'),{initial:'',final:'a',tone:'1'});
 assert.equal(splitPinyin('de').tone,'5');
 const entry=library.idiomMap.get('一心一意'),f=handleFeedback(entry,entry);
 for(const part of ['characters','initial','final','tone'])assert.deepEqual(f[part],Array(4).fill('correct'));
});
test('clues redact answer and example placeholder and respect chosen first hint',()=>{
 const entry={word:'画蛇添足',pinyin:'huà shé tiān zú',explanation:'画蛇添足比喻多余',derivation:'画蛇添足的故事',example:'他做事～。'};
 const clues=buildClues(entry,'example');assert.equal(clues[0].kind,'example');
 assert.equal(clues.length,6);assert.ok(clues.every(x=>!x.text.includes(entry.word)&&!x.text.includes('～')));
 assert.equal(buildClues({...entry,derivation:'无',example:''}).length,4);
});
test('safe arithmetic supports precedence and rejects invalid syntax, zero division and leading zeros',()=>{
 assert.equal(equationValue('2+3*4'),14);assert.equal(equationValue('20-8/2*3'),8);
 for(const bad of ['1/0','01+2','1++2','(1+2)*3','Math.random()','-1+2'])assert.equal(equationValue(bad),null);
 assert.ok(validEquation('12+34=46'));assert.ok(validEquation('2+3*4=14'));
 for(const bad of ['1+2=4','1+2=03','1=1','1+2=3=3','1/0=0'])assert.equal(validEquation(bad),false);
});
test('generated equations are valid eight-character equations',()=>{
 for(let i=0;i<400;i++){const text=makeEquation();assert.equal(text.length,8);assert.ok(validEquation(text));}
 assert.equal(makeEquation(()=>0),'12+34=46');
});
test('daily questions are reproducible in Beijing time across sessions and differ by settings',()=>{
 const before=Date.parse('2026-12-03T15:59:59Z'),after=before+1000;
 for(const mode of Object.keys(puzzleModes)){
  const a=createPuzzle(mode,{...config,challenge:'daily'},library,assets,before);
  const b=createPuzzle(mode,{...config,challenge:'daily'},library,assets,before,()=>0.99);
  assert.equal(a.answer,b.answer);assert.equal(a.dailyKey,b.dailyKey);assert.notEqual(a.id,b.id);
  assert.notEqual(a.dailyKey,createPuzzle(mode,{...config,challenge:'daily'},library,assets,after).dailyKey);
 }
 assert.notEqual(fresh('clues',{challenge:'daily'}).dailyKey,fresh('clues',{challenge:'daily',first:'story'}).dailyKey);
 assert.throws(()=>fresh('constructor'));
});
test('all curated Chinese targets have dictionary entries, four syllables and real SVG strokes',()=>{
 assert.equal(assets.idioms.length,201);assert.equal(new Set(assets.idioms).size,assets.idioms.length);
 for(const word of assets.idioms){
  assert.ok(library.idiomMap.has(word));assert.equal(library.idiomMap.get(word).pinyin.split(/\s+/).length,4);
  for(const char of word){const data=strokes[char];assert.equal(data.p.length,data.f.length);assert.ok(data.p.every(x=>/^[MmZzLlHhVvCcSsQqTtAa0-9.,\s-]+$/.test(x)));assert.ok(data.f.every(x=>x.length===16&&x.every(Number.isFinite)));}
 }
 for(const word of Object.keys(assets.emoji))assert.ok(library.idiomMap.has(word));
 for(const word of assets.englishAnswers)assert.ok(/^[a-z]{5}$/.test(word)&&assets.englishWords.includes(word));
});
test('invalid and repeated guesses do not consume attempts or mutate the original',()=>{
 for(const [mode,invalid]of [['clues','不是成语'],['handle','ABC'],['ciying','你好'],['wordle','zzzzz'],['numberle','123'],['mathle','12+34=47']]){
  const before=fresh(mode),copy=structuredClone(before);assert.ok(guessPuzzle(before,invalid,library,assets).error);assert.deepEqual(before,copy);
 }
 let session={...fresh('numberle'),answer:'1234'};
 session=guessPuzzle(session,'0000',library,assets).session;
 assert.ok(guessPuzzle(session,'0000',library,assets).error);assert.equal(session.history.length,1);
});
test('incremental clues advance one step per wrong guess or explicit hint; correct guess finishes',()=>{
 const before={...fresh('clues'),answer:'画蛇添足'};
 const next=guessPuzzle(before,'一心一意',library,assets).session;
 assert.equal(next.revealed,2);assert.equal(before.revealed,1);
 const hint=revealPuzzle(next,library,assets);assert.equal(hint.revealed,3);assert.equal(hint.hints,1);
 const won=guessPuzzle(hint,'画蛇添足',library,assets,2000).session;assert.equal(won.outcome,'win');assert.equal(won.finishedAt,2000);
 assert.equal(revealPuzzle(won,library,assets),won);
 let all=next;for(let i=0;i<20;i++)all=revealPuzzle(all,library,assets);assert.equal(all.revealed,buildClues(library.idiomMap.get(all.answer)).length);
});
test('English accepts case and x; hard mode enforces green positions and known multiplicity',()=>{
 assert.equal(guessPuzzle({...fresh('wordle'),answer:'extra'},'EXTRA',library,assets).session.outcome,'win');
 let session={...fresh('wordle',{difficulty:'hard'}),answer:'apple'};
 session=guessPuzzle(session,'alien',library,assets).session;
 assert.match(guessPuzzle(session,'cigar',library,assets).error,/位置/);
 assert.match(guessPuzzle(session,'abode',library,assets).error,/存在/);
 assert.equal(guessPuzzle(session,'apple',library,assets).session.outcome,'win');
});
test('number and equation modes accept valid guesses and stop exactly at the attempt limit',()=>{
 let session={...fresh('numberle'),answer:'0000'};
 for(let i=1;i<=6;i++)session=guessPuzzle(session,String(i).padStart(4,'0'),library,assets).session;
 assert.equal(session.history.length,6);assert.equal(session.outcome,'loss');assert.ok(guessPuzzle(session,'0000',library,assets).error);
 assert.equal(guessPuzzle({...fresh('mathle'),answer:'12*3=036'},'12×3=036',library,assets).session,undefined);
 assert.equal(guessPuzzle({...fresh('mathle'),answer:'12*3=036'},'12*3=36',library,assets).session,undefined);
 assert.equal(guessPuzzle({...fresh('mathle'),answer:'9*12=108'},'9×12=108',library,assets).session.outcome,'win');
 const math={...fresh('mathle'),answer:'12+34=46'};assert.equal(guessPuzzle(math,'12 + 34 = 46',library,assets).session.outcome,'win');
});
test('stroke similarity matches geometry and limits each source stroke to a single target',()=>{
 const line=Array(16).fill(0),far=Array(16).fill(100),partial=Array(16).fill(12);
 assert.deepEqual(strokeSimilarity([line],[line,line]),[2,0]);
 assert.deepEqual(strokeSimilarity([far],[line]),[0]);assert.deepEqual(strokeSimilarity([partial],[line]),[1]);
});
test('stroke mode accumulates normal comparisons but hard mode only uses the last; exact positions stay locked',()=>{
 const line=Array(16).fill(0),far=Array(16).fill(100),data={甲:{f:[line]},乙:{f:[line]},丙:{f:[far]}};
 const base={answer:'甲甲甲甲',history:[{text:'乙乙乙乙'},{text:'丙丙丙丙'}],config:{difficulty:'normal'},revealed:0};
 assert.deepEqual(strokeHints(base,data),Array.from({length:4},()=>[2]));
 assert.deepEqual(strokeHints({...base,config:{difficulty:'hard'}},data),Array.from({length:4},()=>[0]));
 assert.deepEqual(strokeHints({...base,history:[{text:'甲甲甲甲'},{text:'丙丙丙丙'}],config:{difficulty:'hard'}},data),Array.from({length:4},()=>[2]));
 let s=fresh('ciying');for(let i=0;i<100;i++)s=revealPuzzle(s,library,assets);
 assert.equal(s.revealed,Math.max(...Array.from(s.answer).map(c=>strokes[c].f.length)));
});
test('all guessing sessions survive serialized restore with bounded attempts and valid answers',()=>{
 for(const mode of Object.keys(puzzleModes)){
  const session=fresh(mode);assert.equal(restoreSession(JSON.parse(JSON.stringify(session)),library).answer,session.answer);
  const won=guessPuzzle(session,session.answer,library,assets).session;assert.equal(won.outcome,'win');assert.equal(restoreSession(won,library).history.length,1);
  assert.equal(restoreSession({...session,max:100},library),null);assert.equal(restoreSession({...session,revealed:-1},library),null);
 }
});
test('stroke UI draws only revealed paths and hides target characters until the result',()=>{
 const session=fresh('ciying'),before=puzzleView('ciying',session,library,assets,()=> '');
 assert.equal((before.match(/<g transform=[^>]+><\/g>/g)||[]).length,4);assert.ok(!before.includes(session.answer));
 const hinted=puzzleView('ciying',revealPuzzle(session,library,assets),library,assets,()=> '');
 assert.ok(hinted.includes('fill="#6b998c"'));assert.ok(!hinted.includes(session.answer));
});
