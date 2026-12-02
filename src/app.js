import { Library, clean, escapeHTML as e, ruleDescription } from './engine.js';
import { puzzleModes, createPuzzle, guessPuzzle, revealPuzzle } from './arcade.js';
import { arcadeHome, puzzleView, puzzleMoves } from './arcade-ui.js';
import { createSession, finishSession, expireSession, playPoemTurn, archiveSession, restoreSession, ruleNames, playerNames, outcomeNames } from './game.js';
const paths = {
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
 book:'<path d="M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-4-2-7-1-10 1v15"/>',
 spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM21 2v4M19 4h4"/>',
 scroll:'<path d="M5 3h13v15H7V6a2 2 0 1 0-4 0v3h4M7 18v1a2 2 0 0 0 4 0v-1h10v1a2 2 0 0 1-2 2H9M10 7h5M10 11h5"/>',
 link:'<path d="m10 13 4-4M8 15l-2 2a4 4 0 0 1-5-6l5-5a4 4 0 0 1 6 0M12 18a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-2 2" transform="translate(0 -1) scale(.95)"/>',
 flower:'<path d="M12 11C3 4 13-3 14 7 22 0 26 11 16 12c10 5 1 15-4 5-5 10-14 0-5-5-10-1-6-12 2-5"/><circle cx="12" cy="12" r="2"/>',
 bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
 search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.book}</svg>`;
const app = document.querySelector('#app');
const dialog = document.querySelector('#detail');
const fmt = n => n.toLocaleString('en-US');
const pageNames = { home:'首页', idioms:'成语辞典', reverse:'按意寻词', poems:'诗词雅集', chain:'成语接龙', feihua:'飞花令', favorites:'我的摘抄', about:'关于墨语', history:'对战历史', arcade:'字词游乐场', play:'猜词游戏' };
let library, page = 'home', homeTab = 'idioms', query = '', dynasty = '', game, currentDetail, favorites = [], matchHistory = [], puzzle, dailyPuzzles = {}, arcadeAssets, arcadeLoading, arcadeError, toastTimer;
const storage = {
 get(key, fallback) { try { return JSON.parse(localStorage.getItem(`moyu:${key}`)) ?? fallback; } catch { return fallback; } },
 set(key, value) { try { localStorage.setItem(`moyu:${key}`, JSON.stringify(value)); } catch { toast('浏览器无法保存记录，本次仍可正常使用。'); } }
};
function toast(message) { const box = document.querySelector('#toast'); box.textContent = message; box.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('show'), 2600); }
function paintIcons(root = document) { root.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon)); }
function saved(type, id) { return favorites.some(x => x.type === type && x.id === id); }
function bookmark(type, id) { return `<button class="bookmark-card ${saved(type,id) ? 'bookmarked' : ''}" data-action="save" data-type="${type}" data-id="${e(id)}" aria-label="${saved(type,id) ? '取消收藏' : '收藏'}" title="${saved(type,id) ? '取消收藏' : '收藏'}">${icon('bookmark')}</button>`; }
function intro(kicker, title, text) { return `<section class="page-intro"><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${text}</p></section>`; }
function empty(title, text) { return `<div class="empty">${icon('book')}<h3>${title}</h3><p>${text}</p></div>`; }
function currentRoute() { const [key, qs=''] = location.hash.slice(1).split('?'); return { page: pageNames[key] ? key : 'home', query: new URLSearchParams(qs).get('q') || '' }; }
function navigate(key, q='') { location.hash = key + (q ? `?q=${encodeURIComponent(q)}` : ''); }
function searchBox(tab = page, value = query) {
 const tabs = [['idioms','查成语'], ['reverse','按意思找'], ['poems','搜诗词']];
 const placeholders = { idioms:'输入成语、关键字或拼音首字母…', reverse:'记得意思，忘了成语？比如：做了多余的事反而坏事', poems:'输入诗句、篇名或诗人，如：李白 明月' };
 const examples = { idioms:['春风得意','守株待兔','山高水长'], reverse:['做了多余的事反而坏事','坚持不放弃','突然明白了'], poems:['李白 明月','苏轼','春江花月夜'] };
 return `<section class="search-section"><div class="search-tabs" role="tablist" aria-label="检索方式">${tabs.map(([key,title])=>`<button role="tab" aria-selected="${key===tab}" class="${key===tab?'active':''}" data-action="search-tab" data-tab="${key}">${title}</button>`).join('')}</div><form id="search-form" class="search-row" data-tab="${tab}">${icon('search')}<input id="search-input" name="q" value="${e(value)}" placeholder="${placeholders[tab]}" aria-label="${tabs.find(x=>x[0]===tab)[1]}" autocomplete="off" maxlength="120"><button class="button primary" type="submit">寻一下 ${icon('arrow')}</button></form><div class="search-examples"><span>不妨试试</span>${examples[tab].map(s=>`<button class="text-button" data-action="example" data-tab="${tab}" data-query="${e(s)}">${e(s)}</button>`).join('')}</div></section>`;
}
function home() {
 const dailyIndex = Math.floor((Date.now()+8*60*60*1000)/86400000);
 const words = ['山高水长','春风得意','温故知新','虚怀若谷','行云流水','水到渠成','一叶知秋'];
 const word = library.idiomMap.get(words[dailyIndex % words.length]) || library.idioms[0];
 const titles = ['山居秋暝','静夜思','登鹳雀楼','春晓','相思','望岳','望月怀远'];
 const poem = library.poems.find(x=>x.title===titles[dailyIndex % titles.length]) || library.poems[0];
 const verses = (poem.paragraphs[0] || '').match(/[^，。！？]+[，。！？]?/g) || [];
 return `<section class="hero"><div><div class="eyebrow">字里行间 · 与古人相逢</div><h1>一字一世界，<br>一句<em>一乾坤。</em></h1><p>在成语里读懂智慧，在诗词里遇见山河。<br>寻一个恰好的词，赴一场文字的雅集。</p></div><div class="hero-art" aria-hidden="true"><div class="moon"></div><svg class="mountain" viewBox="0 0 400 200" preserveAspectRatio="none"><defs><linearGradient id="mist" x2="0" y2="1"><stop stop-color="#a8b49e" stop-opacity=".38"/><stop offset="1" stop-color="#dfe3d5" stop-opacity=".05"/></linearGradient></defs><path d="M-20 170 40 125 70 141 130 54 156 78 181 48 221 107 256 87 330 147 400 120 420 200H-20" fill="url(#mist)" stroke="none"/><path d="M-20 191 70 150 113 162 166 112 218 146 270 125 333 166 420 148V210H-20" fill="#c1cbb6" opacity=".23" stroke="none"/><path d="m50 165 28-15 34 11 54-48 26 17M141 74l-12 39-24 26" stroke="#b0bca3" opacity=".3" stroke-width="1"/></svg><div class="vertical-poem">山高水长<br>文脉悠远</div><span class="art-stamp">字里乾坤</span></div></section>${searchBox(homeTab,'')}<div class="section-heading"><h2>今日拾句 <small>DAILY INSPIRATION</small></h2><span>日有所读，心有所获</span></div><div class="daily-grid"><article class="daily-card"><div class="card-kicker">${icon('book')} 每日一成语</div>${bookmark('idiom',word.word)}<div class="daily-word">${e(word.word)}</div><div class="pinyin">${e(word.pinyin)}</div><p>${e(word.explanation.slice(0,63))}${word.explanation.length>63?'…':''}</p><button class="text-button card-link" data-action="detail-idiom" data-id="${e(word.word)}">探寻出处 ${icon('arrow')}</button><span class="card-ghost">文</span></article><article class="daily-card poetry"><div class="card-kicker">${icon('scroll')} 每日一首诗</div>${bookmark('poem',poem.id)}<div class="verse">${verses.slice(0,2).map(e).join('<br>')}</div><div class="poem-credit">〔${e(poem.dynasty)}〕${e(poem.author)} ·《${e(poem.title)}》</div><button class="text-button card-link" style="margin-top:18px" data-action="detail-poem" data-id="${poem.id}">读一首好诗 ${icon('arrow')}</button></article></div><div class="section-heading"><h2>以文会友 <small>PLAY WITH WORDS</small></h2><a href="#arcade">字词游乐场 · 7 种猜词玩法 ↗</a></div><div class="games-grid"><a href="#chain" class="game-entry"><span class="game-icon">${icon('link')}</span><div><h3>成语接龙</h3><p>首尾相接，妙语连珠。你的词库有多深？</p><div class="tiny-tags"><span>单人练习</span><span>人机对弈</span><span>同音接龙</span></div></div><span class="entry-arrow">↗</span></a><a href="#feihua" class="game-entry"><span class="game-icon">${icon('flower')}</span><div><h3>飞花令</h3><p>拈一字为令，与千年诗意来一场相逢。</p><div class="tiny-tags"><span>六种令式</span><span>限时挑战</span><span>人机对战</span></div></div><span class="entry-arrow">↗</span></a></div><div class="stats-strip"><span><strong>${fmt(library.idioms.length)}</strong>则成语</span><span><strong>${fmt(library.poems.length)}</strong>首诗词</span><span><strong>每一天</strong>与文字相遇</span></div>`;
}
function idiomCard(x, reason='') { return `<button class="result-card" data-action="detail-idiom" data-id="${e(x.word)}"><span class="reason">${reason || '成语辞典'}</span><h3>${e(x.word)}</h3><div class="pinyin">${e(x.pinyin)}</div><p>${e(x.explanation.slice(0,90))}${x.explanation.length>90?'…':''}</p></button>`; }
function poemCard(x) { return `<button class="result-card poem-result" data-action="detail-poem" data-id="${x.id}"><span class="reason">${e(x.collection)}</span><h3>${e(x.title)}</h3><div class="poem-credit">〔${e(x.dynasty)}〕${e(x.author)}</div><div class="excerpt">${e((x.paragraphs[0] || '').slice(0,45))}</div><p>读原文，品诗意 ${icon('arrow')}</p></button>`; }
function searchPage() {
 const reverse = page==='reverse', poetry = page==='poems';
 let result;
 if (poetry) result = library.searchPoems(query,dynasty);
 else if (query) result = library.searchIdioms(query, reverse?'meaning':'word');
 else result = ['春风得意','山高水长','画蛇添足','温故知新','守株待兔','锲而不舍','行云流水','海纳百川','柳暗花明'].map(w=>library.idiomMap.get(w)).filter(Boolean).map(item=>({item}));
 return intro(poetry?'在诗词里 · 看见山河':reverse?'心中有意 · 字里寻词':'字有来处 · 词有深意',poetry?'诗词雅集':reverse?'记得意思，就能寻到。':'成语辞典',poetry?'循着一句诗、一位诗人，走进古人的山河与日常。':reverse?'用自己的话描述，寻找那个恰到好处的成语。':'查一个成语，读一段出处，懂一种用法。')+searchBox()+ (poetry?`<div class="filter-row">${['','唐','宋','明'].map(x=>`<button class="chip ${dynasty===x?'active':''}" data-action="dynasty" data-value="${x}">${x||'全部朝代'}</button>`).join('')}</div>`:'')+`<div class="results-meta"><span>${query?`「${e(query)}」的${reverse?'相关成语':'搜索结果'}`:poetry?'从一首诗开始':'不妨从这些成语读起'} · ${result.length>=80?'显示前 80 条':`${result.length} 条`}</span><span>${reverse?'释义检索 + 常见说法匹配':poetry?`${fmt(library.poems.length)} 首入藏诗词`:`${fmt(library.idioms.length)} 则成语`}</span></div>${result.length?`<div class="result-grid">${result.map(x=>poetry?poemCard(x):idiomCard(x.item,x.reason)).join('')}</div>`:empty('这次尚未寻到','试试缩短关键词，或换一种说法。诗词搜索支持用空格组合作者与诗句。')}`;
}
function favoritesPage() {
 const items = favorites.map(x=>x.type==='idiom'?{type:x.type,item:library.idiomMap.get(x.id)}:{type:x.type,item:library.poems.find(p=>p.id===x.id)}).filter(x=>x.item);
 return intro('把喜欢的 · 留在身边','我的摘抄','读过的好词好句，值得再相逢。收藏保存在当前浏览器，也可导出备份。')+`<div class="collection-tools"><button class="button" data-action="export">导出摘抄</button><button class="button" data-action="import">导入摘抄</button></div>`+(items.length?`<div class="results-meta">共收藏 ${items.length} 条</div><div class="result-grid">${items.map(x=>x.type==='idiom'?idiomCard(x.item,'我的摘抄'):poemCard(x.item)).join('')}</div>`:empty('摘抄本，等你落笔','在成语或诗词详情中点击「收藏」，把喜欢的文字留在这里。'));
}
function aboutPage() { return intro('一间小书房 · 一份长久的热爱','关于墨语','寻词、读诗、游戏，让文字回到日常。')+`<article class="about-content"><h2>字里有乾坤</h2><p>墨语将成语辞典、按意寻词、诗词阅读、成语接龙、飞花令与七种猜词玩法放进同一间书房。无需注册，收藏与对局保存在当前浏览器。双人模式指两人在同一台设备上轮流作答。</p><h2>有来处，也有边界</h2><p>成语词库收录 ${fmt(library.idioms.length)} 则，来自 <a href="https://github.com/pwxcoo/chinese-xinhua" target="_blank" rel="noopener noreferrer">chinese-xinhua</a>；诗词收录 ${fmt(library.poems.length)} 首，选自 <a href="https://github.com/chinese-poetry/chinese-poetry" target="_blank" rel="noopener noreferrer">chinese-poetry</a> 的《唐诗三百首》《宋词三百首》《千家诗》和「水墨唐诗」。保留上游 MIT 许可证。部分诗词提供上游导读；未提供的内容不会自动编造。</p><p>开源整理的文本可能存在错字、异文或来源缺失。用于学习时可参考原典核对。飞花令按本地收录文本判定，不代表收录了全部古诗词；标点、空格不影响核验，暂不自动等同所有异体字与异文。</p><h2>字词游乐场</h2><p>线索猜成语、汉兜拼音、词影笔画、Emoji 成语、Wordle、数迹与 Math 等式均支持每日题和随机练习。玩法参考 <a href="https://yuukabot.yunmengdu.cn/function/" target="_blank" rel="noopener noreferrer">幽幽子 bot 公开文档</a>，在本站独立实现。英文词表来自 dwyl/english-words（Unlicense）；笔画来自 hanzi-writer-data / Make Me a Hanzi，原字形版权归 Arphic，数据与转换结果按 <a href="./licenses/ARPHICPL.TXT" target="_blank" rel="noopener noreferrer">ARPHIC Public License</a> 分发，按原样提供、不附担保。转换说明见仓库 data/SOURCES.md。</p><h2>按意寻词，如何寻？</h2><p>在释义和例句中做中文词组检索，并补充常见口语描述。它适合「突然明白」「做了多余的事反而坏事」这类描述；结果以相关程度排序，不调用在线大模型。描述越具体，越容易找到合适的成语。</p><h2>一字为令，六种雅趣</h2><p>单字令：含指定字。双字令：同一句或一联含两个字。任选字令：含指定字组中的任意字。定位令：指定字出现在第几字。诗句接龙：首字接上句尾字。主题字令：以四季、山水、花鸟等字组为令。所有玩法可选单人练习、人机对战或本机双人轮流，也可为每回合设定倒计时。</p><p>静态网站使用本地数据文件，无账号、无服务端、无 API 密钥。清理浏览器数据会删除收藏与对局，建议定期导出摘抄。</p></article>`; }
function gameSettings(kind) {
 const chain = kind==='chain';
 const current = game?.kind===kind ? game.config : {};
 const options = (xs,value)=>xs.map(([v,t])=>`<option value="${v}" ${String(value)===String(v)?'selected':''}>${t}</option>`).join('');
 return `<form id="settings-form" class="panel settings" data-kind="${kind}"><h2>设一局雅趣</h2><div><label for="game-mode">${chain?'接龙规则':'飞花令式'}</label><select id="game-mode" name="mode">${options(chain?[['char','同字接龙'],['sound','同音接龙 · 不计声调']]:[['char','单字令'],['both','双字令 · 同时包含'],['either','任选字令'],['position','定位令'],['chain','诗句接龙'],['theme','主题字令']],current.mode||'char')}</select></div><div><label for="game-players">对局方式</label><select id="game-players" name="players">${options(chain?[['solo','单人练习'],['bot','人机对弈']]:[['solo','单人练习'],['bot','人机对战 · 墨友'],['duo','双人轮流 · 本机']],current.players||'solo')}</select></div><div><label for="game-keyword">${chain?'起始成语':'令字 / 字组'}</label><input id="game-keyword" name="keyword" maxlength="20" value="${e(current.keyword||(chain?'一心一意':'花'))}" placeholder="${chain?'如：一心一意':'如：花、花月、春夏秋冬'}" required></div>${chain?'':`<div><label for="game-position">定位令字位</label><select id="game-position" name="position" ${current.mode==='position'?'':'disabled'}>${options(Array.from({length:7},(_,i)=>[i+1,`第 ${i+1} 个字`]),current.position||1)}</select></div>`}<div><label for="game-seconds">每回合时间</label><select id="game-seconds" name="seconds">${options([['0','不限时'],['30','30 秒'],['60','60 秒'],['120','120 秒']],current.seconds||'0')}</select></div><button type="submit" class="button primary">${game?.kind===kind?'重新开一局':'开始这一局'} ${icon('arrow')}</button><div class="rules-note">${chain?'四字成语首尾相接，每局不能重复。人机会自动接下一词；提示可查看候选成语。':'输入完整的一句或一联，忽略标点。人机对战时，你先吟，墨友从词库中接一句，双方不能重复。双字令请输入两个不同汉字；主题字令可输入「春夏秋冬」等。'}<br>改好设置后，点击按钮开启新局。</div></form>`;
}
function sessionSummary(session) {
 if(session.kind==='guess')return `已猜 ${session.history.length} / ${session.max} 次`;
 const unit = session.kind === 'chain' ? '词' : '句';
 if (session.config.players === 'bot') {
  return `你 ${session.history.filter(x=>x.role==='你').length} ${unit} · 墨友 ${session.history.filter(x=>x.role==='墨友').length} ${unit}`;
 }
 if (session.config.players === 'duo') {
  return `诗友甲 ${session.history.filter(x=>x.role==='诗友甲').length} ${unit} · 诗友乙 ${session.history.filter(x=>x.role==='诗友乙').length} ${unit}`;
 }
 return `答对 ${session.kind==='chain'?session.history.filter(x=>x.role==='你').length:session.history.length} ${unit}`;
}
function sessionRule(session) {
 const {kind, config} = session;
 if(kind==='guess')return `${puzzleModes[config.mode].name} · ${session.dailyKey?'今日一题':'随机练习'} · ${config.difficulty==='hard'?'困难':'普通'}`;
 const name = kind==='chain' ? (config.mode==='sound'?'同音接龙':'同字接龙') : ruleNames[config.mode] || '飞花令';
 return `${name} · ${config.keyword}${config.mode==='position'?` · 第 ${config.position} 字`:''} · ${Number(config.seconds)>0?`${config.seconds} 秒 / 回合`:'不限时'}`;
}
function renderMoves(session, reverse = true) {
 const chain = session.kind==='chain';
 const moves = reverse ? [...session.history].reverse() : session.history;
 return moves.map((x,i)=>`<div class="log-row"><span class="log-number">${String(reverse?session.history.length-i:i+1).padStart(2,'0')}</span><div class="log-content"><button class="text-button word" data-action="${chain?'detail-idiom':'detail-poem'}" data-id="${e(chain?x.text:x.poemId)}">${e(x.text)}</button><small>${chain?e((library.idiomMap.get(x.text)?.explanation||'').slice(0,65)):e(x.credit || '')}</small></div><span class="log-role ${x.role==='墨友'?'bot-role':''}">${e(x.role)}</span></div>`).join('');
}
function gamePage(kind) {
 const chain = kind==='chain', active = game?.kind===kind;
 let board;
 if (!active) board = `<div class="game-prompt" style="padding-top:65px"><div class="game-icon" style="margin:0 auto 25px">${icon(chain?'link':'flower')}</div><h2>${chain?'妙语连珠，从一词开始。':'拈字为令，飞花入诗。'}</h2><p>先设好规则，再开始这一局。</p></div>`;
 else {
   const last = chain ? library.idiomMap.get(game.history.at(-1).text) : null;
   const who = game.config.players==='duo'?`诗友${game.history.length%2===0?'甲':'乙'}作答`:game.config.players==='bot'?'轮到你了':'你的回合';
   const prompt = chain?last.word:game.rule.mode==='chain'?(game.rule.expected||game.rule.keyword):game.rule.keyword;
   const explanation = chain?(game.config.mode==='sound'?`接一个首字与「${Array.from(last.word).at(-1)}」同音的成语（不计声调）`:`接一个以「${Array.from(last.word).at(-1)}」开头的成语`):ruleDescription(game.rule);
   board = `<div class="board-top"><span>${game.ended?'本局已收卷':who} · ${playerNames[game.config.players] || '文字雅集'}</span><span class="timer" id="timer">${timerText()}</span></div><div class="match-score">${e(sessionSummary(game))}</div><div class="game-prompt"><div class="label">${chain?'上一词':'本局令字'}</div><div class="big-word">${e(prompt)}</div><p>${e(explanation)}</p></div>${game.ended?`<div class="round-result"><strong>${e(outcomeNames[game.outcome] || '本局已结束')}</strong><br>${e(game.ended)}<br>${e(sessionSummary(game))}，使用提示 ${game.hints||0} 次。<br>本局已收入对战历史，可以随时回看。</div>`:`<form id="answer-form" class="answer-form"><input name="answer" id="answer-input" maxlength="100" autocomplete="off" aria-label="${chain?'输入成语':'输入诗句'}" placeholder="${chain?'想到了，就接上吧…':'想一句诗，写在这里…'}" required><button class="button sage" type="submit">${chain?'接上':'吟一句'} ${icon('arrow')}</button></form><div class="feedback" id="feedback" role="status" aria-live="polite"></div><div class="game-tools"><button class="text-button" data-action="hint">${icon('spark')} 借一点灵感</button><button class="text-button" data-action="end-game">收卷，结束本局</button></div><div id="hint"></div>`}<div class="game-log">${renderMoves(game)}${!game.history.length?'<p style="text-align:center;padding:20px 0">第一句诗，等你来吟。</p>':''}</div>`;
 }
 const count = matchHistory.filter(x=>x.kind===kind).length;
 return intro(chain?'一词接一词 · 文思不打烊':'古有曲水流觞 · 今有飞花入诗',chain?'成语接龙':'飞花令',chain?'在首尾之间，遇见你意想不到的词语。':'一字为令，一句相逢。和墨友对一局，或邀朋友来一场诗词雅集。')+`<div class="game-page-actions"><a class="button" href="#history?kind=${kind}">${icon('clock')} 对战历史${count?` · ${count}`:''}</a><span>每局收卷后自动保存</span></div><div class="game-layout"><section class="panel game-board">${board}</section>${gameSettings(kind)}</div>`;
}
function outcomeLabel(session){return session.kind==='guess' && ['win','loss'].includes(session.outcome)?(session.outcome==='win'?'猜中了':'未猜中'):outcomeNames[session.outcome] || '已结束';}
function sessionTitle(session){return session.kind==='guess'?puzzleModes[session.config.mode].name:session.kind==='chain'?'成语接龙':'飞花令';}
function historyPage() {
 const kind = new URLSearchParams(location.hash.split('?')[1] || '').get('kind') || '';
 const records = matchHistory.filter(x=>!kind || x.kind===kind);
 const active = [game,puzzle].filter(x=>x&&!x.ended&&(!kind||x.kind===kind));
 const date = value => value ? new Date(value).toLocaleString('zh-CN',{hour12:false}) : '时间未记录';
 function card(session, running=false) {
  return `<button class="history-card" data-action="${running?'resume-game':'view-match'}" data-id="${e(session.id)}"><div class="history-card-top"><span class="card-kicker">${icon(session.kind==='guess'?'spark':session.kind==='chain'?'link':'flower')} ${e(sessionTitle(session))} · ${e(playerNames[session.config.players] || '文字雅集')}</span><span class="match-outcome ${session.outcome==='win'?'is-win':''}">${running?'进行中':e(outcomeLabel(session))}</span></div><h3>${e(sessionRule(session))}</h3><p>${e(sessionSummary(session))} · 提示 ${Number(session.hints)||0} 次</p><div class="history-card-bottom"><time>${e(date(session.startedAt))}</time><span>${running?'继续这一局':'回看完整对局'} ↗</span></div></button>`;
 }
 return intro('一局一相逢 · 字句留余香','对战历史','保存最近 50 局的规则、结果与完整过程，记录留在当前浏览器。')+`<div class="filter-row">${[['','全部'],['feihua','飞花令'],['chain','成语接龙'],['guess','猜词游戏']].map(([value,label])=>`<button class="chip ${kind===value?'active':''}" data-action="history-filter" data-kind="${value}">${label}</button>`).join('')}</div>${active.length?`<div class="history-list">${active.map(x=>card(x,true)).join('')}</div>`:''}<div class="results-meta"><span>已收卷 ${records.length} 局</span><span>按结束时间倒序</span></div>${records.length?`<div class="history-list">${records.map(x=>card(x)).join('')}</div>`:empty('上一局，值得记下来','结束、超时或重新开局时，这一局会自动收入历史。')}`;
}
function showMatch(id) {
 const session = matchHistory.find(x=>x.id===id); if(!session)return;
 document.querySelector('#detail-content').innerHTML=`<article class="detail-inner"><button class="close-dialog" data-action="close" aria-label="关闭详情">${icon('close')}</button><div class="eyebrow">对战回顾 · ${e(playerNames[session.config.players] || '文字雅集')}</div><h2>${e(sessionTitle(session))}</h2><p class="history-rule">${e(sessionRule(session))}</p><div class="round-result"><strong>${e(outcomeLabel(session))}</strong><br>${e(session.ended)}<br>${e(sessionSummary(session))} · 使用提示 ${Number(session.hints)||0} 次</div><div class="detail-section"><h3>完整对局 · 按作答顺序</h3><div class="replay-log">${session.kind==='guess'?`<p>答案：<strong>${e(session.answer.toUpperCase())}</strong></p><div class="guess-grid">${puzzleMoves(session,library) || '<p>本局没有提交猜测。</p>'}</div>`:renderMoves(session,false) || '<p>本局尚未作答。</p>'}</div></div><div class="detail-actions"><button class="button primary" data-action="rematch" data-id="${e(session.id)}">按原规则再来一局 ${icon('arrow')}</button><button class="button" data-action="close">返回历史</button></div></article>`;
 if(!dialog.open)dialog.showModal();
}
function rematch(id) {
 const session = matchHistory.find(x=>x.id===id); if(!session)return;
 dialog.close();
 if(session.kind==='guess'){history.replaceState(null,'',`#play?mode=${session.config.mode}`);ensureArcade().then(()=>{render();beginPuzzle(session.config.mode,session.config);}).catch(()=>toast('游戏词库暂未加载，请稍后重试。'));return;}
 history.replaceState(null,'',`#${session.kind}`);render();
 const form=document.querySelector('#settings-form');
 for(const [name,value] of Object.entries(session.config))if(form.elements.namedItem(name))form.elements.namedItem(name).value=String(value);
 const position=form.elements.namedItem('position');if(position)position.disabled=session.config.mode!=='position';
 startGame(form);
}
function render() {
 if (!library) return;
 const route = currentRoute(); page=route.page; query=route.query;
 document.title = `${page==='home'?'字里有乾坤':pageNames[page]} · 墨语`;
 document.querySelector('#breadcrumb').textContent=`书房 / ${pageNames[page]}`;
 document.querySelectorAll('[data-page]').forEach(a=>{a.classList.toggle('active',(a.dataset.page===page||(a.dataset.page==='arcade'&&page==='play'))); if((a.dataset.page===page||(a.dataset.page==='arcade'&&page==='play'))) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');});
 if(['arcade','play'].includes(page)){
  if(!arcadeAssets){app.innerHTML=empty(arcadeError?'游戏词卷暂未展开':'正在准备游戏词卷…',arcadeError?'点击下方重试加载。':'首次进入会加载字母词表与汉字笔画。')+(arcadeError?'<button class="button" data-action="retry-arcade">重新加载</button>':'');if(!arcadeLoading&&!arcadeError)ensureArcade().then(render).catch(render);return;}
  const mode=new URLSearchParams(location.hash.split('?')[1]||'').get('mode');
  app.innerHTML=page==='play'&&Object.hasOwn(puzzleModes,mode)?puzzleView(mode,puzzle,library,arcadeAssets,icon):arcadeHome(arcadeAssets,icon,puzzle);return;
 }
 app.innerHTML = page==='home'?home():['idioms','reverse','poems'].includes(page)?searchPage():page==='favorites'?favoritesPage():page==='about'?aboutPage():page==='history'?historyPage():gamePage(page);
}
async function ensureArcade(){
 if(arcadeAssets)return arcadeAssets;
 if(arcadeLoading)return arcadeLoading;
 arcadeError=null;
 arcadeLoading=Promise.all(['arcade','strokes'].map(async name=>{const res=await fetch(new URL(`../data/${name}.json`,import.meta.url));if(!res.ok)throw new Error(`HTTP ${res.status}`);return res.json();})).then(([data,strokes])=>{
  arcadeAssets={...data,strokes};
  if(puzzle?.config.mode==='ciying'&&!Array.from(puzzle.answer).every(c=>strokes[c]?.p))puzzle=null;
  return arcadeAssets;
 }).catch(error=>{arcadeError=error;throw error;}).finally(()=>{arcadeLoading=null;});
 return arcadeLoading;
}
function persistPuzzle(){
 storage.set('puzzle',puzzle);
 if(puzzle?.dailyKey){dailyPuzzles[puzzle.dailyKey]=puzzle;dailyPuzzles=Object.fromEntries(Object.entries(dailyPuzzles).sort(([a],[b])=>Number(b.split(':')[0])-Number(a.split(':')[0])).slice(0,300));storage.set('daily-puzzles',dailyPuzzles);}
 const records=archiveSession(matchHistory,puzzle);
 if(records!==matchHistory){matchHistory=records;storage.set('game-history',matchHistory);}
}
function beginPuzzle(mode,config){
 if(!arcadeAssets)return;
 let next=createPuzzle(mode,config,library,arcadeAssets);
 if(next.dailyKey){const previous=dailyPuzzles[next.dailyKey]||matchHistory.find(x=>x.dailyKey===next.dailyKey);if(previous)next=previous;}
 if(puzzle&&!puzzle.ended&&puzzle.id!==next.id){
  if(puzzle.dailyKey)persistPuzzle();
  else{puzzle=finishSession(puzzle,'换了一道新题，本局收卷。','restarted');persistPuzzle();}
 }
 puzzle=next;persistPuzzle();render();document.querySelector('#puzzle-input')?.focus();
}
function answerPuzzle(form){
 if(!puzzle||puzzle.ended)return;
 const result=guessPuzzle(puzzle,new FormData(form).get('answer'),library,arcadeAssets);
 if(result.error){const box=document.querySelector('#puzzle-feedback');if(box)box.textContent=result.error;return;}
 puzzle=result.session;persistPuzzle();render();document.querySelector('#puzzle-input')?.focus();
}
function setFeedback(text, good=false) { const box=document.querySelector('#feedback'); if(box){box.textContent=text;box.classList.toggle('good',good);}else toast(text); }
function persistGame() {
 storage.set('game',game);
 const records=archiveSession(matchHistory,game);
 if(records!==matchHistory){matchHistory=records;storage.set('game-history',matchHistory);}
}
function timerText() { if(game?.ended) return '已结束'; if(!game?.deadline) return '不限时'; return `${Math.max(0,Math.ceil((game.deadline-Date.now())/1000))} 秒`; }
function resetDeadline() { game.deadline = !game.ended && Number(game.config.seconds)>0?Date.now()+Number(game.config.seconds)*1000:null; }
function expireGame() {
 const expired=expireSession(game);
 if(expired!==game){game=expired;persistGame();if(page===game.kind || page==='history')render();}
 return Boolean(game?.ended);
}
function startGame(form) {
 const config=Object.fromEntries(new FormData(form)); config.keyword=clean(config.keyword);
 const kind=form.dataset.kind;
 let next;
 if(kind==='chain') {
  const item=library.idiomMap.get(config.keyword);
  if(!item || Array.from(item.word).length!==4) return toast('起始词需是词库收录的四字成语。');
  if(!library.chainCandidates(item,config.mode,[item.word]).length) return toast('这个成语没有可接的词，换个起始词吧。');
  next=createSession(kind,config,[{text:item.word,role:'起始'}]);
 } else {
  const chars=[...new Set(Array.from(config.keyword))];
  if(!/^[\p{Script=Han}]+$/u.test(config.keyword)) return toast('令字请输入汉字。');
  if(['char','position','chain'].includes(config.mode) && chars.length!==1) return toast('这个令式请输入一个汉字。');
  if(config.mode==='both' && chars.length!==2) return toast('双字令需要两个不同的汉字，例如「花月」。');
  if(chars.length>8) return toast('字组最多设置 8 个不同汉字。');
  const rule={mode:config.mode,keyword:chars.join(''),position:Number(config.position)||1};
  if(!library.poemHints(rule).length) return toast('当前词库暂无符合这组规则的诗句，请换个令字或字位。');
  next=createSession(kind,config,[],rule);
 }
 if(game&&!game.ended){game=finishSession(game,'另开了一局，本局已收卷。','restarted');persistGame();}
 game=next;persistGame();render();document.querySelector('#answer-input')?.focus();
}
function answerGame(form) {
 if(!game || expireGame()) return;
 const input=new FormData(form).get('answer');
 if(game.kind==='chain') {
  const used=game.history.map(x=>x.text), last=library.idiomMap.get(used.at(-1));
  const result=library.validateIdiom(input,last,game.config.mode,used);
  if(result.error)return setFeedback(result.error);
  game.history.push({text:result.item.word,role:'你'});
  const candidates=library.chainCandidates(result.item,game.config.mode,game.history.map(x=>x.text));
  if(!candidates.length) game=finishSession(game,'妙哉！词库中已无可接的成语。',game.config.players==='bot'?'win':'complete');
  else if(game.config.players==='bot') {
   const picked=candidates.find(x=>library.chainCandidates(x,game.config.mode,[...used,result.item.word,x.word]).length>0)||candidates[0];
   game.history.push({text:picked.word,role:'墨友'});
   if(!library.chainCandidates(picked,game.config.mode,game.history.map(x=>x.text)).length)game=finishSession(game,'墨友接出了词库中的最后一词，本局结束。','loss');
  }
 } else {
  const result=playPoemTurn(library,game,input);
  if(result.error)return setFeedback(result.error);
  game=result.session;
 }
 resetDeadline();persistGame();render();if(!game.ended)setFeedback(game.config.players==='bot'?'墨友已接上，轮到你了！':'接得好，文思继续！',true);document.querySelector('#answer-input')?.focus();
}
function showHint() {
 if(!game||expireGame())return;
 let hints;
 if(game.kind==='chain')hints=library.chainCandidates(library.idiomMap.get(game.history.at(-1).text),game.config.mode,game.history.map(x=>x.text)).slice(0,4).map(x=>`${e(x.word)} <small>（${e(x.pinyin)}）</small>`);
 else hints=library.poemHints(game.rule,game.history.map(x=>x.text)).slice(0,3).map(x=>`${e(x.text)}<br><small>〔${e(x.poem.dynasty)}〕${e(x.poem.author)}《${e(x.poem.title)}》</small>`);
 game.hints=(game.hints||0)+1;persistGame();document.querySelector('#hint').innerHTML=`<div class="hint-box">${hints.join('<br>')}</div>`;
}
function showDetail(type,id) {
 const x=type==='idiom'?library.idiomMap.get(id):library.poems.find(p=>p.id===id);if(!x)return;
 currentDetail={type,id};
 const goodValue=s=>s&&s!=='无';
 document.querySelector('#detail-content').innerHTML=`<article class="detail-inner"><button class="close-dialog" data-action="close" aria-label="关闭详情">${icon('close')}</button><div class="eyebrow">${type==='idiom'?'一词一来处':'一诗一山河'}</div><h2>${e(type==='idiom'?x.word:x.title)}</h2>${type==='idiom'?`<div class="pinyin">${e(x.pinyin)}</div>${[['释义',x.explanation],['出处',goodValue(x.derivation)?x.derivation:'原词库暂未提供出处。'],['例句',goodValue(x.example)?x.example.replace(/～/g,x.word):'原词库暂未提供例句。']].map(([t,s])=>`<section class="detail-section"><h3>${t}</h3><p>${e(s)}</p></section>`).join('')}`:`<div class="poem-credit">〔${e(x.dynasty)}〕${e(x.author)} · ${e(x.collection)}</div><div class="detail-poem">${x.paragraphs.map(s=>e(s)).join('<br>')}</div>${x.note?`<section class="detail-section"><h3>诗意 · 上游导读</h3><p>${e(x.note)}</p></section>`:''}`}<div class="detail-actions"><button class="button ${saved(type,id)?'bookmarked':''}" data-action="save" data-type="${type}" data-id="${e(id)}">${icon('bookmark')} ${saved(type,id)?'已收藏 · 取消':'收藏到摘抄'}</button><button class="button" data-action="copy">${icon('copy')} 复制文字</button></div><div class="source-note">数据来源：<a href="${type==='idiom'?'https://github.com/pwxcoo/chinese-xinhua':'https://github.com/chinese-poetry/chinese-poetry'}" target="_blank" rel="noopener noreferrer">${type==='idiom'?'chinese-xinhua':'chinese-poetry'} ↗</a> · ${type==='idiom'?'保留原词库文本':'繁体原文经 OpenCC 转为简体'}<br>整理文本或有异文，可与原典相互参照。</div></article>`;
 if(!dialog.open)dialog.showModal();
}
function toggleFavorite(type,id) {
 if(saved(type,id))favorites=favorites.filter(x=>!(x.type===type&&x.id===id));else favorites.unshift({type,id});storage.set('favorites',favorites);
 if(dialog.open)showDetail(type,id);render();
 toast(saved(type,id)?'已收入摘抄。':'已从摘抄中移除。');
}
async function copyDetail() {
 const {type,id}=currentDetail;
 const x=type==='idiom'?library.idiomMap.get(id):library.poems.find(p=>p.id===id);
 const text=type==='idiom'?`${x.word}（${x.pinyin}）\n释义：${x.explanation}\n出处：${x.derivation}\n例句：${x.example}`:`《${x.title}》\n〔${x.dynasty}〕${x.author}\n${x.paragraphs.join('\n')}`;
 try{await navigator.clipboard.writeText(text);toast('文字已复制。');}catch{toast('浏览器暂不允许复制，可直接选中文字。');}
}
function exportFavorites() {
 const blob=new Blob([JSON.stringify({version:1,favorites},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='墨语-我的摘抄.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function importFavorites() {
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{
  try{
   if(!input.files[0] || input.files[0].size>2000000)throw new Error();
   const data=JSON.parse(await input.files[0].text());if(data.version!==1||!Array.isArray(data.favorites))throw new Error();
   const incoming=data.favorites.filter(x=>x&&((x.type==='idiom'&&library.idiomMap.has(x.id))||(x.type==='poem'&&library.poems.some(p=>p.id===x.id)))).map(x=>({type:x.type,id:x.id}));
   favorites=[...new Map([...favorites,...incoming].map(x=>[x.type+':'+x.id,x])).values()];storage.set('favorites',favorites);render();toast(`已导入 ${incoming.length} 条摘抄，重复项已合并。`);
  }catch{toast('无法读取这份摘抄，请选择墨语导出的 JSON 文件。');}
 };input.click();
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-action]');if(!el||!library)return;
 const {action,id,type,tab}=el.dataset;
 switch(action){
  case 'search-tab':if(page==='home'){homeTab=tab;render();document.querySelector('#search-input')?.focus();}else navigate(tab,query);break;
  case 'example':navigate(tab,el.dataset.query);break;
  case 'detail-idiom':showDetail('idiom',id);break;
  case 'detail-poem':showDetail('poem',id);break;
  case 'save':toggleFavorite(type,id);break;
  case 'close':dialog.close();break;
  case 'copy':copyDetail();break;
  case 'dynasty':dynasty=el.dataset.value;render();break;
  case 'hint':showHint();break;
  case 'end-game':if(game&&!expireGame()){game=finishSession(game,'本局已主动收卷，愿你下次再赴雅集。','stopped');persistGame();render();}break;
  case 'history-filter':location.hash='history'+(el.dataset.kind?`?kind=${el.dataset.kind}`:'');break;
  case 'view-match':showMatch(id);break;
  case 'resume-game':if(puzzle?.id===id)location.hash=`play?mode=${puzzle.config.mode}`;else if(game)navigate(game.kind);break;
  case 'retry-arcade':arcadeError=null;render();break;
  case 'puzzle-hint':if(puzzle&&!puzzle.ended){const next=revealPuzzle(puzzle,library,arcadeAssets);if(next===puzzle)toast('所有提示都已展开。');puzzle=next;persistPuzzle();render();}break;
  case 'puzzle-giveup':if(puzzle&&!puzzle.ended){puzzle=finishSession(puzzle,'本局已收卷，看看答案与猜测过程。','stopped');persistPuzzle();render();}break;
  case 'rematch':rematch(id);break;
  case 'export':exportFavorites();break;
  case 'import':importFavorites();break;
 }
});
document.addEventListener('change', ev=>{if(ev.target.id==='game-mode'){const position=document.querySelector('#game-position');if(position)position.disabled=ev.target.value!=='position';}});
document.addEventListener('submit',ev=>{
 const form=ev.target;if(!['search-form','settings-form','answer-form','puzzle-settings','puzzle-answer-form'].includes(form.id))return;ev.preventDefault();
 if(form.id==='search-form'){const q=new FormData(form).get('q').trim();if(!q)return toast('先写下想找的文字吧。');navigate(form.dataset.tab,q);if(currentRoute().page===page&&currentRoute().query===q)render();}
 else if(form.id==='settings-form')startGame(form);else if(form.id==='puzzle-settings')beginPuzzle(form.dataset.mode,Object.fromEntries(new FormData(form)));else if(form.id==='puzzle-answer-form')answerPuzzle(form);else answerGame(form);
});
dialog.addEventListener('click',ev=>{if(ev.target===dialog){const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dialog.close();}});
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();render();window.scrollTo({top:0});});
document.querySelector('#focus-search').innerHTML=icon('search');
document.querySelector('#focus-search').onclick=()=>{if(!['home','idioms','reverse','poems'].includes(page)){navigate('idioms');setTimeout(()=>document.querySelector('#search-input')?.focus(),0);}else document.querySelector('#search-input')?.focus();};
document.addEventListener('keydown',ev=>{if(ev.key==='/'&&!dialog.open&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){ev.preventDefault();document.querySelector('#focus-search').click();}});
setInterval(()=>{if(!game)return;expireGame();const timer=document.querySelector('#timer');if(timer)timer.textContent=timerText();},500);
paintIcons();
async function init(){
 try {
  const [idioms,poems]=await Promise.all(['idioms','poems'].map(async name=>{const res=await fetch(new URL(`../data/${name}.json`,import.meta.url));if(!res.ok)throw new Error(`HTTP ${res.status}`);return res.json();}));
  library=new Library(idioms,poems);
  const restored=storage.get('favorites',[]);
  favorites=Array.isArray(restored)?restored.filter(x=>x&&typeof x.id==='string'&&['idiom','poem'].includes(x.type)):[];
  const records=storage.get('game-history',[]);
  matchHistory=Array.isArray(records)?records.map(x=>restoreSession(x,library)).filter(x=>x?.ended).slice(0,50):[];
  game=restoreSession(storage.get('game',null),library);if(game?.kind==='guess')game=null;
  if(game)persistGame();
  puzzle=restoreSession(storage.get('puzzle',null),library);if(puzzle?.kind!=='guess')puzzle=null;
  const daily=storage.get('daily-puzzles',{});
  dailyPuzzles=daily&&typeof daily==='object'?Object.fromEntries(Object.entries(daily).map(([key,value])=>[key,restoreSession(value,library)]).filter(([key,value])=>value?.kind==='guess'&&value.dailyKey===key)):{};
  if(puzzle)persistPuzzle();
  document.querySelector('#load-status').textContent='词卷已备，随时可读';expireGame();render();
 }catch(err){document.querySelector('#load-status').textContent='词卷暂未加载';app.innerHTML=empty('词卷还未展开','请检查网络后刷新页面。本地运行时，请通过 README 中的 HTTP 服务打开。')+'<p style="text-align:center;margin-top:25px"><button class="button" id="retry-load">重新加载</button></p>';document.querySelector('#retry-load').onclick=init;console.error(err);}
}
init();
