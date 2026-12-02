import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Library, matchesRule, clean, plainPinyin, escapeHTML } from '../src/engine.js';
const idioms = JSON.parse(await readFile(new URL('../data/idioms.json', import.meta.url)));
const poems = JSON.parse(await readFile(new URL('../data/poems.json', import.meta.url)));
const library = new Library(idioms, poems);

test('bundled corpus is nonempty, unique and has the fields the UI reads', () => {
 assert.ok(idioms.length > 30000 && poems.length > 800);
 assert.equal(new Set(idioms.map(x=>x.word)).size, idioms.length);
 assert.equal(new Set(poems.map(x=>x.id)).size, poems.length);
 for(const x of idioms) for(const key of ['word','pinyin','explanation','derivation','example'])assert.equal(typeof x[key],'string');
 for(const p of poems){assert.ok(p.title&&p.author&&p.paragraphs.length);assert.ok(p.paragraphs.every(s=>typeof s==='string'));}
});
test('exact idiom outranks partial matches; full pinyin and abbreviations work',()=>{
 assert.equal(library.searchIdioms('画蛇添足')[0].item.word,'画蛇添足');
 assert.ok(library.searchIdioms('画蛇').some(x=>x.item.word==='画蛇添足'));
 assert.ok(library.searchIdioms('hs tz'.replace(' ', '')).some(x=>x.item.word==='画蛇添足'));
 assert.ok(library.searchIdioms('huashetianzu').some(x=>x.item.word==='画蛇添足'));
 assert.ok(library.searchIdioms('huà shé tiān zú').some(x=>x.item.word==='画蛇添足'));
 assert.ok(library.searchIdioms('八仙过海，各显神通').some(x=>x.item.word==='八仙过海，各显神通'));
});
test('everyday descriptions surface relevant idioms',()=>{
 const cases=[['做了多余的事反而坏事','画蛇添足'],['坚持不放弃','锲而不舍'],['突然明白了','恍然大悟'],['说话前后矛盾','自相矛盾'],['大家一起努力合作','齐心协力']];
 for(const [q,word] of cases)assert.ok(library.searchIdioms(q,'meaning').slice(0,6).some(x=>x.item.word===word),q);
 assert.deepEqual(library.searchIdioms('','meaning'),[]);
 assert.deepEqual(library.searchIdioms('xyzqzzx','meaning'),[]);
});
test('poems support combined author/content and dynasty filters',()=>{
 const hits=library.searchPoems('李白 明月','唐');assert.ok(hits.length>0);
 assert.ok(hits.every(x=>x.author==='李白'&&x.paragraphs.join('').includes('明月')));
 assert.equal(library.searchPoems('李白','宋').length,0);
 assert.ok(library.searchPoems('静夜思').length>0);
});
test('same-character chain enforces head, dictionary membership and no repeats',()=>{
 const last=library.idiomMap.get('一心一意');
 assert.ok(library.validateIdiom('意气风发',last,'char',['一心一意']).item);
 assert.ok(library.validateIdiom('画蛇添足',last,'char',['一心一意']).error);
 assert.ok(library.validateIdiom('意气风发',last,'char',['一心一意','意气风发']).error);
 assert.ok(library.validateIdiom('意气很好',last,'char',['一心一意']).error);
});
test('sound chain ignores tone while char chain does not',()=>{
 const last=library.idiomMap.get('一心一意');
 assert.ok(library.validateIdiom('一帆风顺',last,'sound',['一心一意']).item);
 assert.ok(library.validateIdiom('一帆风顺',last,'char',['一心一意']).error);
 assert.equal(plainPinyin('lǜ'),plainPinyin('lǘ'));
 assert.notEqual(plainPinyin('lǜ'),plainPinyin('lù'));
});
test('all six flower-order rules enforce their actual constraints',()=>{
 const text='春花秋月何时了';
 assert.ok(matchesRule(text,{mode:'char',keyword:'月'}));
 assert.ok(matchesRule(text,{mode:'both',keyword:'花月'}));
 assert.ok(!matchesRule(text,{mode:'both',keyword:'花雪'}));
 assert.ok(matchesRule(text,{mode:'either',keyword:'风月'}));
 assert.ok(matchesRule(text,{mode:'theme',keyword:'春夏秋冬'}));
 assert.ok(matchesRule(text,{mode:'position',keyword:'月',position:4}));
 assert.ok(!matchesRule(text,{mode:'position',keyword:'月',position:3}));
 assert.ok(matchesRule(text,{mode:'chain',keyword:'花',expected:'春'}));
 assert.ok(!matchesRule(text,{mode:'chain',keyword:'春',expected:'秋'}));
});
test('flower order validates real verses, punctuation, theme, unknown and duplicate lines',()=>{
 const rule={mode:'char',keyword:'月'};
 const valid=library.validatePoem('床前明月光，疑是地上霜。',rule);
 assert.ok(valid.record);assert.equal(valid.record.poem.author,'李白');
 assert.ok(library.validatePoem('床前明月光',rule,['床前明月光疑是地上霜']).error);
 assert.ok(library.validatePoem('床前明月光疑是地上霜',rule,['床前明月光']).error);
 assert.ok(library.validatePoem('今天明月真好看',rule).error);
 assert.ok(library.validatePoem('床前明月光',{mode:'char',keyword:'花'}).error);
 assert.ok(library.poemHints(rule).every(x=>x.text.includes('月')));
});
test('long verses remain available for hints and do not cause false exhaustion',()=>{
 const custom=new Library([], [{id:'p',author:'测试',title:'测试',dynasty:'唐',paragraphs:['一二三四五六七八九十百千万月山川。']}]);
 assert.equal(custom.poemHints({mode:'char',keyword:'月'}).length,1);
});
test('text normalization and HTML escaping handle punctuation and injection-shaped input',()=>{
 assert.equal(clean(' 床前，明月光。'),'床前明月光');
 assert.equal(escapeHTML('<img onerror="alert(1)">'),'&lt;img onerror=&quot;alert(1)&quot;&gt;');
});
