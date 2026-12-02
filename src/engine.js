export const clean = (s = '') => s.normalize('NFKC').replace(/[^\p{Script=Han}a-zA-Z0-9]/gu, '').toLowerCase();
export const plainPinyin = (s = '') => s.toLowerCase().replace(/[üǖǘǚǜ]/g, 'v').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zv]/g, '');
export const escapeHTML = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Common everyday descriptions supplement lexical retrieval; no remote AI or API key.
export const intents = [
  ['多余 反而坏事 多做 不必要 多此一举 画蛇加脚', '画蛇添足,多此一举,弄巧成拙'],
  ['坚持 不放弃 毅力 努力到底 持续 不懈 恒心', '持之以恒,锲而不舍,坚持不懈,百折不挠,水滴石穿'],
  ['团结 一起努力 合作 齐心 集体力量', '众志成城,齐心协力,同舟共济,群策群力'],
  ['自相矛盾 前后矛盾 说话矛盾 不能自圆其说', '自相矛盾,出尔反尔'],
  ['努力白费 白忙 没有收获 无用功', '徒劳无功,事倍功半,竹篮打水'],
  ['没准备 临时 着急 慌张 手忙 慌乱', '手忙脚乱,措手不及,惊慌失措,临阵磨枪'],
  ['眼界狭窄 见识短浅 局限 目光短浅', '井底之蛙,坐井观天,鼠目寸光,管窥蠡测'],
  ['突然明白 想通 理解 开窍 顿悟', '恍然大悟,茅塞顿开,豁然开朗,醍醐灌顶'],
  ['难过 悲伤 伤心 心痛 痛苦', '悲痛欲绝,肝肠寸断,痛不欲生,黯然神伤'],
  ['高兴 开心 快乐 兴奋 喜悦', '兴高采烈,喜出望外,欢天喜地,欣喜若狂,喜上眉梢'],
  ['骄傲 自满 自以为了不起 自大', '自高自大,骄傲自满,目中无人,夜郎自大'],
  ['勤奋 学习 刻苦 读书 用功', '废寝忘食,悬梁刺股,凿壁偷光,囊萤映雪,孜孜不倦'],
  ['成功 很顺利 容易 达成 顺风', '一帆风顺,马到成功,水到渠成,得心应手'],
  ['很多 人多 热闹 拥挤 人山', '人山人海,摩肩接踵,熙熙攘攘,门庭若市'],
  ['安静 没声音 寂静 沉默', '鸦雀无声,万籁俱寂,悄无声息'],
  ['事情变化很快 变化大 难以预料', '瞬息万变,沧海桑田,变幻莫测,白云苍狗'],
  ['等待 运气 不努力 侥幸 兔子', '守株待兔,不劳而获,坐享其成'],
  ['模仿 失去自己 盲目学别人', '东施效颦,邯郸学步,亦步亦趋'],
  ['帮助别人 善良 乐于助人 雪天送炭', '雪中送炭,助人为乐,乐善好施,扶危济困'],
  ['美丽 风景 景色 自然 景致', '山清水秀,鸟语花香,风和日丽,湖光山色'],
  ['没有办法 无能为力 没辙 无奈', '束手无策,无可奈何,爱莫能助,无能为力'],
  ['危险 紧急 情况危急 快要失败', '千钧一发,危在旦夕,岌岌可危,迫在眉睫'],
  ['认真 专心 集中 注意力 投入', '全神贯注,聚精会神,专心致志,一心一意'],
  ['犹豫 拿不定主意 纠结 难决定', '犹豫不决,举棋不定,优柔寡断'],
  ['后悔 太晚 来不及 晚了', '悔不当初,追悔莫及,悔之晚矣'],
  ['困难后成功 绝境 希望 转机', '柳暗花明,绝处逢生,峰回路转,苦尽甘来'],
  ['表面好 内心坏 伪善 假装善良', '口蜜腹剑,笑里藏刀,阳奉阴违'],
  ['不知道 自己错 掩盖 欺骗自己', '掩耳盗铃,自欺欺人,欲盖弥彰'],
  ['基础 重要 从小做起 积累 一点一点', '积少成多,聚沙成塔,积土成山,厚积薄发'],
  ['快速 很快 速度快 迅速', '风驰电掣,一日千里,健步如飞,快马加鞭'],
  ['抓住重点 说到关键 准确 深刻', '一针见血,一语中的,入木三分,切中要害'],
  ['互相帮助 困难 同甘共苦 患难', '同舟共济,风雨同舟,相濡以沫,患难与共'],
];
const stop = /形容|比喻|一个|一种|的人|的事|什么|成语|意思|表示|怎么|事情|感觉|就是|可以|自己|别人|非常|特别|有点|很是|了|的|地|得|是|很|在|和|与|也|又|但|而|不|有|人/g;
function tokens(s) {
  const parts = s.replace(stop, ' ').match(/[\p{Script=Han}]+|[a-z]+/gu) || [];
  return [...new Set(parts.flatMap(p => p.length <= 2 ? [p] : [...Array.from({ length: p.length - 1 }, (_, i) => p.slice(i, i + 2)), ...(p.length <= 8 ? [p] : [])]))];
}
export class Library {
  constructor(idioms, poems) {
    this.idioms = idioms;
    this.poems = poems;
    this.idiomMap = new Map(idioms.map(x => [x.word, x]));
    this.idiomText = idioms.map(x => clean(x.explanation + x.example));
    this.idiomWords = idioms.map(x => clean(x.word));
    this.pinyin = idioms.map(x => plainPinyin(x.pinyin));
    this.poemText = poems.map(x => clean(x.title + x.author + x.paragraphs.join('')));
    this.lines = [];
    this.lineMap = new Map();
    for (const poem of poems) {
      for (const paragraph of poem.paragraphs) {
        const clauses = paragraph.split(/[，。！？；：、,.!?;\n]/u).map(clean).filter(s => s.length >= 4);
        const candidates = [...clauses];
        if (clauses.length > 1 && clauses.length <= 4) candidates.push(clauses.join(''));
        for (const text of candidates) {
          if (!this.lineMap.has(text)) {
            const record = { text, poem, clauses: clauses.filter(c => text.includes(c)) };
            this.lineMap.set(text, record);
            this.lines.push(record);
          }
        }
      }
    }
  }
  searchIdioms(query, mode = 'word', limit = 80) {
    const q = /\p{Script=Han}/u.test(query) ? clean(query) : plainPinyin(query);
    if (!q) return [];
    const ts = tokens(q);
    const boosts = new Map();
    if (mode === 'meaning') {
      for (const [descriptions, words] of intents) {
        const ds = descriptions.split(' ');
        const strength = Math.max(0, ...ds.map(s => q.includes(s) || (q.length >= 2 && s.includes(q)) ? Math.min(6, s.length) : 0));
        if (strength >= 2) words.split(',').forEach((w, i) => boosts.set(w, Math.max(boosts.get(w) || 0, 60 + strength * 10 - i)));
      }
    }
    const results = [];
    for (let i = 0; i < this.idioms.length; i++) {
      const x = this.idioms[i];
      let score = 0;
      if (mode === 'word') {
        if (this.idiomWords[i] === q) score = 1000;
        else if (this.idiomWords[i].includes(q)) score = 500 - this.idiomWords[i].indexOf(q);
        else if (/^[a-z]+$/.test(q) && (x.abbreviation === q || this.pinyin[i].includes(q))) score = 200;
      } else {
        score = boosts.get(x.word) || 0;
        if (this.idiomText[i].includes(q)) score += 40;
        let lexicalHits = 0;
        for (const t of ts) if (this.idiomText[i].includes(t)) score += t.length === 1 ? 0.2 : 3;
        for (const t of ts) if (t.length > 1 && this.idiomText[i].includes(t)) lexicalHits++;
        if (x.word === q) score += 200;
        if (!boosts.has(x.word) && x.word !== q && q.length >= 5 && ts.length >= 3 && lexicalHits < 2) continue;
        if (score < 3) continue;
      }
      if (score > 0) results.push({ item: x, score, reason: boosts.has(x.word) ? '常见说法匹配' : mode === 'meaning' ? '释义 / 例句相关' : x.word === q ? '精确匹配' : '词目匹配' });
    }
    return results.sort((a, b) => b.score - a.score || a.item.word.localeCompare(b.item.word, 'zh-CN')).slice(0, limit);
  }
  searchPoems(query, dynasty = '', limit = 80) {
    const qs = query.trim().split(/\s+/).map(clean).filter(Boolean);
    return this.poems.map((item, i) => ({ item, i })).filter(({ item, i }) => (!dynasty || item.dynasty === dynasty) && qs.every(q => this.poemText[i].includes(q)))
      .sort((a, b) => Number(b.item.author === query) - Number(a.item.author === query) || Number(b.item.title === query) - Number(a.item.title === query)).slice(0, limit).map(x => x.item);
  }
  chainCandidates(last, mode = 'char', used = []) {
    const end = Array.from(last.word).at(-1);
    const sound = plainPinyin(last.pinyin.split(/\s+/).at(-1));
    const seen = new Set(used);
    return this.idioms.filter(x => Array.from(x.word).length === 4 && !seen.has(x.word) && (mode === 'sound' ? plainPinyin(x.pinyin.split(/\s+/)[0]) === sound : x.word.startsWith(end)));
  }
  validateIdiom(input, last, mode, used) {
    const word = clean(input);
    const item = this.idiomMap.get(word);
    if (!item) return { error: '词库暂未收录这个成语，试试另一个。' };
    if (Array.from(word).length !== 4) return { error: '这一局限定四字成语。' };
    if (used.includes(word)) return { error: '这个成语已经用过了，换一个吧。' };
    if (!this.chainCandidates(last, mode, used).some(x => x.word === word)) return { error: mode === 'sound' ? '首字读音需要与上一个成语的尾字同音（不计声调）。' : `请接一个以「${Array.from(last.word).at(-1)}」开头的成语。` };
    return { item };
  }
  validatePoem(input, rule, used = []) {
    const text = clean(input);
    const record = this.lineMap.get(text);
    if (!record) return { error: '未在本地诗词库中找到完整诗句。请检查用字，输入一句或一联。' };
    if (used.some(x => x === text || record.clauses.some(c => x.includes(c)))) return { error: '这句诗或其中的句子已经用过了。' };
    if (!matchesRule(text, rule)) return { error: ruleDescription(rule) + '，再想一句吧。' };
    return { record };
  }
  poemCandidates(rule, used = []) {
    return this.lines.filter(x => matchesRule(x.text, rule) && !used.some(u => u === x.text || x.clauses.some(c => u.includes(c))));
  }
  poemHints(rule, used = []) {
    return this.poemCandidates(rule, used).sort((a,b) => Number(a.text.length > 14) - Number(b.text.length > 14)).slice(0, 20);
  }
  pickPoemReply(rule, used = [], random = Math.random) {
    const candidates = this.poemCandidates(rule, used);
    const singleLines = candidates.filter(x => x.clauses.length === 1);
    const pool = singleLines.length ? singleLines : candidates;
    return pool.length ? pool[Math.floor(random() * pool.length)] : null;
  }
}
export function matchesRule(text, rule) {
  const chars = [...new Set(Array.from(clean(rule.keyword)))];
  switch (rule.mode) {
    case 'both': return chars.every(c => text.includes(c));
    case 'either': case 'theme': return chars.some(c => text.includes(c));
    case 'position': return Array.from(text)[Number(rule.position) - 1] === chars[0];
    case 'chain': return text.startsWith(rule.expected || chars[0]);
    default: return text.includes(chars[0]);
  }
}
export function ruleDescription(rule) {
  const chars = [...new Set(Array.from(clean(rule.keyword)))];
  if (rule.mode === 'both') return `诗句需同时包含「${chars.join('」「')}」`;
  if (rule.mode === 'either' || rule.mode === 'theme') return `诗句需包含「${chars.join(' / ')}」中的任意一字`;
  if (rule.mode === 'position') return `诗句的第 ${rule.position} 个字须是「${chars[0]}」`;
  if (rule.mode === 'chain') return `诗句须以「${rule.expected || chars[0]}」开头`;
  return `诗句中须包含「${chars[0]}」`;
}
