// ================================================================
// trace.js - 给定关卡 + 方向序列，逐步打印玩家坐标和关键状态
// 用法: node trace.js <levelId> <moves>   或  node trace.js all
// ================================================================
const fs = require('fs');
const path = require('path');
const sandbox = { window: {} };
function loadFile(p) {
  const code = fs.readFileSync(path.join(__dirname, p), 'utf8');
  new Function('window', code)(sandbox.window);
}
loadFile('assets.js');
loadFile('levels.js');

const WORD_TABLE = sandbox.window.WORD_TABLE = {
  nouns: ["人","门","卡","梯","墙","会","管","红","单","咖","章","钟","板","灯"],
  verbs: ["可","禁","为","开","化","克"],
  attrs: ["推","行","归","陷"],
};
const NOUNS = WORD_TABLE.nouns, VERBS = WORD_TABLE.verbs, ATTRS = WORD_TABLE.attrs;
const ITEM_TYPES = ["卡","章","咖"];

function stripText(t) { return t && t.startsWith('TEXT_') ? t.slice(5) : null; }
function wordOf(e) { return e.category === 'text' ? stripText(e.type) : null; }
function isNoun(w) { return NOUNS.includes(w); }
function isVerb(w) { return VERBS.includes(w); }
function isAttr(w) { return ATTRS.includes(w); }
function resolveEffect(verb, target) {
  if (verb === '可' && target === '推') return { effect: 'PUSH' };
  if (verb === '禁' && target === '行') return { effect: 'STOP' };
  if (verb === '为' && target === '归') return { effect: 'WIN' };
  if (verb === '为' && target === '陷') return { effect: 'LOSE' };
  if (verb === '开' && isNoun(target)) return { effect: 'OPEN', payload: target };
  if (verb === '化' && isNoun(target)) return { effect: 'TRANSFORM', payload: target };
  if (verb === '克' && isNoun(target)) return { effect: 'CLEAR', payload: target };
  return null;
}
function parseRules(entities) {
  const grid = new Map();
  for (const e of entities) {
    const k = e.x + ',' + e.y;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(e);
  }
  function textAt(x, y) {
    const arr = grid.get(x + ',' + y) || [];
    for (const e of arr) if (e.category === 'text') return wordOf(e);
    return null;
  }
  const rules = [];
  for (const e of entities) {
    if (e.category !== 'text') continue;
    const w0 = wordOf(e);
    if (!w0 || !isNoun(w0)) continue;
    const w1 = textAt(e.x + 1, e.y);
    const w2 = textAt(e.x + 2, e.y);
    if (w1 && w2 && isVerb(w1) && (isAttr(w2) || isNoun(w2))) {
      const eff = resolveEffect(w1, w2);
      if (eff) rules.push({ subject: w0, verb: w1, target: w2, ...eff });
    }
    const v1 = textAt(e.x, e.y + 1);
    const v2 = textAt(e.x, e.y + 2);
    if (v1 && v2 && isVerb(v1) && (isAttr(v2) || isNoun(v2))) {
      const eff = resolveEffect(v1, v2);
      if (eff) rules.push({ subject: w0, verb: v1, target: v2, ...eff });
    }
  }
  const seen = new Set();
  return rules.filter(r => {
    const k = r.subject + '|' + r.verb + '|' + r.target;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
function applyRules(rules, entities) {
  for (const e of entities) {
    e.props = new Set();
    if (e.category === 'text') e.props.add('PUSH');
    if (e.category === 'object' && ITEM_TYPES.includes(e.type)) e.props.add('PUSH');
  }
  for (const e of entities) if (e.type === '人') e.props.add('YOU');
  const toTransform = [], toClear = [];
  for (const r of rules) {
    if (r.effect === 'PUSH') for (const e of entities) if (e.type === r.subject) e.props.add('PUSH');
    else if (r.effect === 'STOP') for (const e of entities) if (e.type === r.subject) e.props.add('STOP');
    else if (r.effect === 'WIN') for (const e of entities) if (e.type === r.subject) e.props.add('WIN');
    else if (r.effect === 'LOSE') for (const e of entities) if (e.type === r.subject) e.props.add('LOSE');
    else if (r.effect === 'OPEN') for (const e of entities) if (e.type === r.subject) e.props.add('KEY_FOR_' + r.target);
    else if (r.effect === 'TRANSFORM') toTransform.push({ from: r.subject, to: r.target });
    else if (r.effect === 'CLEAR') toClear.push({ subject: r.subject, target: r.target });
  }
  for (const t of toTransform) for (const e of entities) if (e.type === t.from && e.category === 'object') e.type = t.to;
  const toDelete = new Set();
  for (const c of toClear) {
    const subs = entities.filter(e => e.type === c.subject && e.category === 'object');
    const tars = entities.filter(e => e.type === c.target && e.category === 'object');
    const adj = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
    for (const s of subs) for (const [dx,dy] of adj) for (const t of tars) {
      if (t.x === s.x+dx && t.y === s.y+dy) { toDelete.add(t.id); toDelete.add(s.id); }
    }
  }
  if (toDelete.size > 0) {
    for (let i = entities.length-1; i >= 0; i--) if (toDelete.has(entities[i].id)) entities.splice(i, 1);
  }
  for (const r of rules) {
    if (r.effect !== 'OPEN') continue;
    const subs = entities.filter(x => x.type === r.subject && x.category === 'object');
    const tars = entities.filter(x => x.type === r.target && x.category === 'object');
    const adj = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
    for (const s of subs) for (const [dx,dy] of adj) {
      const nx = s.x+dx, ny = s.y+dy;
      for (const t of tars) if (t.x === nx && t.y === ny) t.props.add('PASSABLE');
    }
  }
}

function makeState(level) {
  let nextId = 0;
  const entities = level.entities.map(e => ({
    id: 'e_' + (nextId++),
    type: e.type,
    category: (typeof e.type === 'string' && e.type.startsWith('TEXT_')) ? 'text' : 'object',
    x: e.x, y: e.y,
    props: new Set(),
  }));
  const s = { width: level.width, height: level.height, entities, win: false, lose: false };
  recompute(s);
  return s;
}
function recompute(s) { applyRules(parseRules(s.entities), s.entities); }
function inBounds(s, x, y) { return x >= 0 && y >= 0 && x < s.width && y < s.height; }
function entitiesAt(s, x, y) { return s.entities.filter(e => e.x === x && e.y === y); }
function findPlayer(s) { return s.entities.find(e => e.props.has('YOU')); }
function tryPush(s, entity, dx, dy, pushedSet) {
  if (pushedSet.has(entity.id)) return true;
  pushedSet.add(entity.id);
  const nx = entity.x + dx, ny = entity.y + dy;
  if (!inBounds(s, nx, ny)) return false;
  for (const b of entitiesAt(s, nx, ny)) {
    if (b.id === entity.id) continue;
    const canPush = b.props.has('PUSH') || b.category === 'text';
    if (canPush) { if (!tryPush(s, b, dx, dy, pushedSet)) return false; }
    else if (b.props.has('STOP') && !b.props.has('PASSABLE')) return false;
  }
  entity.x = nx; entity.y = ny;
  return true;
}
const DIRS = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
const ARROW2DIR = { '↑':'up','↓':'down','←':'left','→':'right' };
function movePlayer(s, dir) {
  if (s.win || s.lose) return false;
  const player = findPlayer(s);
  if (!player) return false;
  const [dx,dy] = DIRS[dir];
  const nx = player.x+dx, ny = player.y+dy;
  if (!inBounds(s, nx, ny)) return false;
  let canMove = true;
  for (const b of entitiesAt(s, nx, ny)) {
    if (b.id === player.id) continue;
    const canPush = b.props.has('PUSH') || b.category === 'text';
    if (canPush) { if (!tryPush(s, b, dx, dy, new Set())) { canMove = false; break; } }
    else if (b.props.has('STOP') && !b.props.has('PASSABLE')) { canMove = false; break; }
  }
  if (!canMove) return false;
  player.x = nx; player.y = ny;
  recompute(s);
  const p = findPlayer(s) || player;
  for (const e of entitiesAt(s, p.x, p.y)) {
    if (e.id === p.id) continue;
    if (e.props.has('WIN')) s.win = true;
    if (e.props.has('LOSE')) s.lose = true;
  }
  return true;
}

function describeRules(s) {
  const rs = parseRules(s.entities);
  return rs.map(r => `${r.subject}${r.verb}${r.target}`);
}
function trace(level, movesStr) {
  const s = makeState(level);
  const out = [];
  const p0 = findPlayer(s);
  out.push(`  起点  人(${p0.x},${p0.y})  规则: ${describeRules(s).join(' / ')}`);
  let prevRules = describeRules(s).join('|');
  for (let i = 0; i < movesStr.length; i++) {
    const arrow = movesStr[i];
    const dir = ARROW2DIR[arrow];
    movePlayer(s, dir);
    const p = findPlayer(s);
    const rs = describeRules(s).join('|');
    const ruleChange = rs !== prevRules
      ? `  规则→ ${describeRules(s).join(' / ')}` : '';
    out.push(`  步${String(i+1).padStart(2)} ${arrow} 人(${p.x},${p.y})${ruleChange}${s.win ? '  🏆 WIN':''}${s.lose ? '  💀 LOSE':''}`);
    prevRules = rs;
  }
  return out.join('\n');
}

// 已知最优解（来自 solver v6，9x7 标准格子）
const SOLUTIONS = {
  '01': '→→→↑→↓→→→→',
  '02': '↑↑→↓↓↓↑→↓→→→↑→→→',
  '03': '↑↑→→←↓→↓↓→→→↑→→→',
  '04': '→→→↑→↓→→→→',
  '05': '↑↑→←↓→↓↓→→→→↑→→→',
  '06': '↑↑↑→→↓↓↓↓↑→→→→→→',
  '07': '→→→→→→↑→↓→→→→',
  '08': '↑→→→→→↓→→→→→→',
  '09': '↑→↑↓↓→→→→→→→',
  '10': '→→→→→→→→',
  '11': '↑↑↑→↓↑→↓←↓→←←↓→→↓→↑→→→→→',
  '12': '→→→→→→→→',
  '13': '↓→↑←↑→↑↑→→→→→→↓↓↓→→→',
  '14': '↑→→→→→↓→→→',
  '15': '↑→↑↓↓→→→→→→→',
  '16': '↑→↑↓↓→→→→→→→',
  '17': '→→→→→→→→→→→',
  '18': '→→→→→→→→',
  '19': '↑→↓→→→→→→→→→→→',
  '20': '↑→→→→→→→→↓→→→→',
};

const arg = process.argv[2];
const ids = arg && arg !== 'all' ? [arg] : Object.keys(SOLUTIONS);
for (const id of ids) {
  const lv = sandbox.window.Game.levels.get(id);
  if (!lv) { console.log(`关卡 ${id} 不存在`); continue; }
  const moves = process.argv[3] || SOLUTIONS[id];
  console.log(`\n=== [${id}] ${lv.name}  ${moves.length} 步: ${moves} ===`);
  console.log(trace(lv, moves));
}
