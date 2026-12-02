export const ruleNames = {
  char: '单字令', both: '双字令', either: '任选字令',
  position: '定位令', chain: '诗句接龙', theme: '主题字令',
};
export const playerNames = { solo: '单人练习', bot: '人机对战', duo: '双人轮流' };
export const outcomeNames = {
  win: '你获胜', loss: '墨友获胜', complete: '已完成',
  stopped: '主动收卷', restarted: '另开新局',
};

export function createSession(kind, config, history = [], rule, now = Date.now()) {
  return {
    id: crypto.randomUUID(), kind, config: { ...config }, history: [...history],
    ...(rule ? { rule: { ...rule } } : {}), hints: 0, startedAt: now,
    deadline: Number(config.seconds) > 0 ? now + Number(config.seconds) * 1000 : null,
  };
}

export function finishSession(session, message, outcome = 'complete', now = Date.now()) {
  if (session.ended) return session;
  return { ...session, ended: message, outcome, finishedAt: now, deadline: null };
}

export function expireSession(session, now = Date.now()) {
  if (!session || session.ended || !session.deadline || now < session.deadline) return session;
  const bot = session.config.players === 'bot';
  const message = bot ? '时间到，你未能在本回合作答，墨友胜。'
    : session.config.players === 'duo'
      ? `时间到，诗友${session.history.length % 2 === 0 ? '甲' : '乙'}本回合未能作答。`
      : '时间到，这一局先收卷。';
  return finishSession(session, message, bot ? 'loss' : 'complete', now);
}

// One atomic turn: validation, the player's line, and the database opponent's reply.
// The input session stays untouched, including on invalid answers or timeouts.
export function playPoemTurn(library, session, input, now = Date.now(), random = Math.random) {
  if (session.ended) return { error: '本局已结束，请重新开一局。' };
  const timed = expireSession(session, now);
  if (timed !== session) return { session: timed };
  const result = library.validatePoem(input, session.rule, session.history.map(x => x.text));
  if (result.error) return result;
  let next = { ...session, rule: { ...session.rule }, history: [...session.history] };
  function add(record, role) {
    const { text, poem } = record;
    next.history.push({
      text, poemId: poem.id, credit: `〔${poem.dynasty}〕${poem.author}《${poem.title}》`, role,
    });
    if (next.rule.mode === 'chain') next.rule.expected = Array.from(text).at(-1);
  }
  add(result.record, session.config.players === 'duo'
    ? (session.history.length % 2 === 0 ? '诗友甲' : '诗友乙') : '你');
  if (session.config.players === 'bot') {
    const reply = library.pickPoemReply(next.rule, next.history.map(x => x.text), random);
    if (!reply) return { session: finishSession(next, '墨友未能从词库中找到未用过的合规诗句，你获胜！', 'win', now) };
    add(reply, '墨友');
    if (!library.poemCandidates(next.rule, next.history.map(x => x.text)).length) {
      return { session: finishSession(next, '墨友接上了最后一句，词库中已无可接的诗句，墨友胜。', 'loss', now) };
    }
  } else if (!library.poemCandidates(next.rule, next.history.map(x => x.text)).length) {
    return { session: finishSession(next, '词库中已无符合条件的新诗句，恭喜你完成这一局。', 'complete', now) };
  }
  next.deadline = Number(next.config.seconds) > 0 ? now + Number(next.config.seconds) * 1000 : null;
  return { session: next };
}

export function archiveSession(records, session, limit = 50) {
  if (!session?.ended || !session.id || records.some(x => x.id === session.id)) return records;
  return [structuredClone(session), ...records].sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0)).slice(0, limit);
}

// Validate persisted records and migrate the single-session format from version 1.
export function restoreSession(value, library) {
  if (!value || !['chain', 'feihua', 'guess'].includes(value.kind) || !value.config ||
    !['solo', 'bot', 'duo'].includes(value.config.players) || !Array.isArray(value.history) ||
    !value.history.every(x => x && typeof x.text === 'string' && typeof x.role === 'string') ||
    (value.ended !== undefined && typeof value.ended !== 'string')) return null;
  if (value.kind === 'chain') {
    if (!['char', 'sound'].includes(value.config.mode) || !value.history.length ||
      !value.history.every(x => library.idiomMap.has(x.text))) return null;
  } else if (value.kind === 'guess') {
    const limits={clues:6, handle:10, ciying:6, emoji:6, wordle:6, numberle:6, mathle:6};
    const mode=value.config.mode;
    if (!limits[mode] || value.max!==limits[mode] || typeof value.answer!=='string' ||
      value.history.length>value.max || !Number.isInteger(value.revealed) || value.revealed<0 || value.revealed>100) return null;
    if (['clues','handle','ciying','emoji'].includes(mode)) {
      if (Array.from(value.answer).length!==4 || !library.idiomMap.has(value.answer) ||
        !value.history.every(x=>Array.from(x.text).length===4 && library.idiomMap.has(x.text))) return null;
      if (mode==='handle' && ![value.answer,...value.history.map(x=>x.text)].every(w=>library.idiomMap.get(w).pinyin.split(/\s+/).length===4))return null;
    } else {
      const pattern=mode==='wordle'?/^[a-z]{5}$/:mode==='numberle'?/^\d{4}$/:/^[\d+*/=-]{8}$/;
      if (![value.answer,...value.history.map(x=>x.text)].every(x=>pattern.test(x)))return null;
    }
  } else if (!value.rule || !ruleNames[value.rule.mode] || typeof value.rule.keyword !== 'string' ||
    !value.history.every(x => library.lineMap.has(x.text) && library.poems.some(p => p.id === x.poemId))) return null;
  return {
    ...value,
    id: typeof value.id === 'string' ? value.id : crypto.randomUUID(),
    startedAt: Number.isFinite(value.startedAt) ? value.startedAt : null,
    ...(value.ended ? { finishedAt: Number.isFinite(value.finishedAt) ? value.finishedAt : Date.now(), outcome: value.outcome || 'complete' } : {}),
  };
}
