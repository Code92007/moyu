import { clean, plainPinyin } from './engine.js';
import { createSession, finishSession } from './game.js';
export const puzzleModes = {
 clues:{name:'线索猜成语',tag:'一条线索，一步推理',description:'从含义、典故、例句逐条寻找答案。',icon:'spark',max:6,chinese:true},
 handle:{name:'汉兜 · 拼音猜成语',tag:'声母 · 韵母 · 声调',description:'根据汉字与拼音的分项反馈，十步内猜中。',icon:'book',max:10,chinese:true},
 ciying:{name:'词影 · 笔画猜成语',tag:'在笔画影子里认字',description:'真实笔画相似度提示，六次猜中四字成语。',icon:'scroll',max:6,chinese:true},
 emoji:{name:'Emoji 猜成语',tag:'把表情读成一句成语',description:'从表情组合找意思，还能逐条揭晓线索。',icon:'flower',max:6,chinese:true},
 wordle:{name:'Wordle · 猜单词',tag:'五个字母，六次机会',description:'绿色位置正确，黄色字母存在但位置不对。',icon:'book',max:6},
 numberle:{name:'数迹 · 猜数字',tag:'数字也有 Wordle',description:'猜四位数字，可重复、可零开头，按位置反馈。',icon:'link',max:6},
 mathle:{name:'Math · 猜等式',tag:'让推理与算术相遇',description:'提交有效的八字符等式，找出隐藏的那一道。',icon:'spark',max:6},
};
export function scoreSequence(guess,answer){
 const g=Array.from(guess),a=Array.from(answer),result=g.map(()=> 'absent'),counts=new Map();
 for(let i=0;i<a.length;i++)if(g[i]===a[i])result[i]='correct';else counts.set(a[i],(counts.get(a[i])||0)+1);
 for(let i=0;i<g.length;i++)if(result[i]!=='correct'&&(counts.get(g[i])||0)>0){result[i]='present';counts.set(g[i],counts.get(g[i])-1);}
 return result;
}
export function splitPinyin(syllable){
 const toneMarks=['āáǎà','ēéěè','īíǐì','ōóǒò','ūúǔù','ǖǘǚǜ'];let tone=5;
 for(const group of toneMarks)for(let i=0;i<group.length;i++)if(syllable.includes(group[i]))tone=i+1;
 const bare=plainPinyin(syllable), initial=bare.match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/u)?.[0] || '';
 return {initial,final:bare.slice(initial.length),tone:String(tone)};
}
export function handleFeedback(guess,answer){
 const g=guess.pinyin.split(/\s+/).map(splitPinyin),a=answer.pinyin.split(/\s+/).map(splitPinyin);
 return {characters:scoreSequence(guess.word,answer.word),initial:scoreSequence(g.map(x=>x.initial),a.map(x=>x.initial)),final:scoreSequence(g.map(x=>x.final),a.map(x=>x.final)),tone:scoreSequence(g.map(x=>x.tone),a.map(x=>x.tone)),parts:g};
}
export function buildClues(entry,first='meaning'){
 const redact=text=>String(text||'').split(entry.word).join('□□□□').replace(/～/g,'□□□□');
 const clues=[];
 if(entry.explanation&&entry.explanation!=='无')clues.push({kind:'meaning',label:'含义',text:redact(entry.explanation)});
 if(entry.derivation&&entry.derivation!=='无')clues.push({kind:'story',label:'典故 · 出处',text:redact(entry.derivation)});
 if(entry.example&&entry.example!=='无')clues.push({kind:'example',label:'例句',text:redact(entry.example)});
 if(first!=='meaning'){const i=clues.findIndex(x=>x.kind===first);if(i>0)clues.unshift(...clues.splice(i,1));}
 clues.push({label:'拼音首字母',text:entry.abbreviation || entry.pinyin.split(/\s+/).map(x=>plainPinyin(x)[0]).join('')});
 clues.push({label:'首字提示',text:Array.from(entry.word)[0]+'□□□'});
 clues.push({label:'完整拼音',text:entry.pinyin});return clues;
}
export function equationValue(expression){
 if(!/^\d+(?:[+*/-]\d+)+$/.test(expression))return null;
 const tokens=expression.match(/\d+|[+*/-]/g);
 if(tokens.some(x=>/^0\d/.test(x)))return null;
 let total=0,term=Number(tokens[0]);
 for(let i=1;i<tokens.length;i+=2){const op=tokens[i],number=Number(tokens[i+1]);
  if(op==='*')term*=number;else if(op==='/'){if(number===0)return null;term/=number;}
  else{total+=term;term=op==='+'?number:-number;}
 }
 const value=total+term;return Number.isFinite(value)?value:null;
}
export function validEquation(text){
 const parts=text.split('=');if(parts.length!==2||!/^\d+$/.test(parts[1])||/^0\d/.test(parts[1]))return false;
 const value=equationValue(parts[0]);return value!==null&&Math.abs(value-Number(parts[1]))<1e-9;
}
function hash(text){let h=2166136261;for(const c of text)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
export function makeEquation(random=Math.random){
 for(let i=0;i<200;i++){
  const a=1+Math.floor(random()*99),b=1+Math.floor(random()*99),op=['+','-','*','/'][Math.floor(random()*4)];
  const value=equationValue(`${a}${op}${b}`);if(value===null||value<0||!Number.isInteger(value))continue;
  const text=`${a}${op}${b}=${value}`;if(text.length===8)return text;
 }
 return '12+34=46';
}
export function createPuzzle(mode,config,library,assets,now=Date.now(),random=Math.random){
 if(!Object.hasOwn(puzzleModes,mode))throw new Error('未知游戏模式');
 const day=Math.floor((now+8*3600000)/86400000),dailyKey=config.challenge==='daily'?`${day}:${mode}:${config.difficulty||'normal'}:${config.first||'meaning'}`:null;
 if(dailyKey)random=seeded(hash(dailyKey));
 let pool;
 if(mode==='emoji')pool=Object.keys(assets.emoji);
 else if(puzzleModes[mode].chinese){
  pool=config.difficulty==='hard'&&mode==='clues'?library.idioms.filter(x=>Array.from(x.word).length===4&&x.pinyin.split(/\s+/).length===4).map(x=>x.word):assets.idioms;
 }else if(mode==='wordle')pool=assets.englishAnswers;
 const answer=pool?pool[Math.floor(random()*pool.length)]:mode==='numberle'?Array.from({length:4},()=>Math.floor(random()*10)).join(''):makeEquation(random);
 const session=createSession('guess',{...config,mode,players:'solo',keyword:mode,seconds:'0'},[],undefined,now);
 return {...session,answer,max:puzzleModes[mode].max,dailyKey,revealed:mode==='clues'?1:0};
}
function hardConstraint(text,session){
 for(const previous of session.history){
  const statuses=scoreSequence(previous.text,session.answer),required=new Map();
  for(let i=0;i<statuses.length;i++){
   if(statuses[i]==='correct'&&text[i]!==previous.text[i])return '困难模式须保留已经猜对位置的字母。';
   if(statuses[i]!=='absent')required.set(previous.text[i],(required.get(previous.text[i])||0)+1);
  }
  for(const [letter,count]of required)if(Array.from(text).filter(x=>x===letter).length<count)return '困难模式须继续使用已经确认存在的字母。';
 }
 return null;
}
export function guessPuzzle(session,input,library,assets,now=Date.now()){
 if(session.ended)return {error:'本局已收卷，换一道题再来。'};
 const mode=session.config.mode;
 let text=puzzleModes[mode].chinese?clean(input):input.trim().toLowerCase().replace(/\s+/g,'').replace(/[×x]/g,'*').replace(/÷/g,'/');
 if(puzzleModes[mode].chinese){
  const entry=library.idiomMap.get(text);
  if(Array.from(text).length!==4||!entry)return {error:'请输入词库收录的完整四字成语，无效输入不消耗次数。'};
  if(mode==='handle'&&entry.pinyin.split(/\s+/).length!==4)return {error:'这个成语的拼音数据不完整，请换一个。'};
  if(mode==='ciying'&&!Array.from(text).every(c=>assets.strokes[c]?.f))return {error:'笔画库暂未收录其中的字，请换一个常见成语。'};
 }else if(mode==='wordle'){
  // Keep literal x in English guesses; x is only a multiplication alias in Math.
  text=input.trim().toLowerCase();
  if(!/^[a-z]{5}$/.test(text)||!assets.englishWords.includes(text))return {error:'请输入词典收录的 5 个英文字母单词，无效输入不消耗次数。'};
  if(session.config.difficulty==='hard'){const error=hardConstraint(text,session);if(error)return {error};}
 }else if(mode==='numberle'&&!/^\d{4}$/.test(text))return {error:'请输入 4 位数字，可以重复，也可以 0 开头。'};
 else if(mode==='mathle'&&(text.length!==8||!validEquation(text)))return {error:'请输入成立的 8 字符等式，如 12+34=46；支持 + - * /，先乘除后加减。'};
 if(session.history.some(x=>x.text===text))return {error:'已经猜过这个答案了，换一个试试，不消耗次数。'};
 let next={...session,history:[...session.history,{text,role:'你'}]};
 if(text===session.answer)return {session:finishSession(next,'猜中了！字里藏着的答案，被你找到了。','win',now)};
 if(next.history.length>=session.max)return {session:finishSession(next,'本局次数已用完，看看答案，下次再来。','loss',now)};
 if(['clues','emoji'].includes(mode))next.revealed=Math.min(buildClues(library.idiomMap.get(session.answer),session.config.first).length,(session.revealed||0)+1);
 return {session:next};
}
export function revealPuzzle(session,library,assets){
 if(session.ended)return session;
 const max=['clues','emoji'].includes(session.config.mode)?buildClues(library.idiomMap.get(session.answer),session.config.first).length:session.config.mode==='ciying'?Math.max(...Array.from(session.answer).map(c=>assets.strokes[c].f.length)):session.answer.length;
 if((session.revealed||0)>=max)return session;
 return {...session,revealed:(session.revealed||0)+1,hints:(session.hints||0)+1};
}
export function strokeSimilarity(guessFeatures,targetFeatures){
 const used=new Set();
 return targetFeatures.map(target=>{
  let best=Infinity,index=-1;
  for(let i=0;i<guessFeatures.length;i++)if(!used.has(i)){
   const other=guessFeatures[i];let distance=0;
   for(let j=0;j<target.length;j+=2)distance+=Math.hypot(target[j]-other[j],target[j+1]-other[j+1]);
   distance/=target.length/2;
   if(distance<best){best=distance;index=i;}
  }
  if(best<22)used.add(index);
  return best<10?2:best<22?1:0;
 });
}
export function strokeHints(session,strokes){
 const hard=session.config.difficulty==='hard';
 const moves=hard?session.history.slice(-1):session.history;
 return Array.from(session.answer).map((char,position)=>{
  const target=strokes[char],scores=target.f.map((_,i)=>i<(session.revealed||0)?2:0);
  if(session.ended||session.history.some(x=>Array.from(x.text)[position]===char))return scores.map(()=>2);
  for(const move of moves){const source=strokes[Array.from(move.text)[position]];if(!source)continue;
   const match=strokeSimilarity(source.f,target.f);for(let i=0;i<scores.length;i++)scores[i]=Math.max(scores[i],match[i]);
  }
  return scores;
 });
}
