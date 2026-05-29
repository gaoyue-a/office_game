// ================================================================
// solver.js - 关卡 BFS 求解器（Node.js 运行）
// 复刻 engine.js + rules.js 行为，对每关搜索最短通关步序。
// 用法: node solver.js          → 求解全部 20 关
//       node solver.js 02       → 只求第 02 关
// ================================================================
const fs = require('fs');
const path = require('path');

// ---- 准备 window 沙箱并加载 assets / levels ----
const sandbox = { window: {} };
function loadFile(p) {
  const code = fs.readFileSync(path.join(__dirname, p), 'utf8');
  const fn = new Function('window', code);
  fn(sandbox.window);
}
loadFile('assets.js');
loadFile('levels.js');

const ASSETS = sandbox.window.ASSETS;
const WORD_TABLE = sandbox.window.WORD_TABLE = {
  nouns: ["人","门","卡","梯","墙","会","管","红","单","咖","章","钟","板","灯"],
  verbs: ["可","禁","为","开","化","克"],
  attrs: ["推","行","归","陷"],
};
const NOUNS = WORD_TABLE.nouns;
const VERBS = WORD_TABLE.verbs;
const ATTRS = WORD_TABLE.attrs;

// ---- rules.parse / apply 复刻 ----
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

const ITEM_TYPES = ["卡", "章", "咖"];

function applyRules(rules, entities) {
  for (const e of entities) {
    e.props = new Set();
    if (e.category === 'text') e.props.add('PUSH');
    if (e.category === 'object' && ITEM_TYPES.includes(e.type)) e.props.add('PUSH');
  }
  for (const e of entities) if (e.type === '人') e.props.add('YOU');
  const toTransform = [];
  const toClear = [];
  for (const r of rules) {
    if (r.effect === 'PUSH') {
      for (const e of entities) if (e.type === r.subject) e.props.add('PUSH');
    } else if (r.effect === 'STOP') {
      for (const e of entities) if (e.type === r.subject) e.props.add('STOP');
    } else if (r.effect === 'WIN') {
      for (const e of entities) if (e.type === r.subject) e.props.add('WIN');
    } else if (r.effect === 'LOSE') {
      for (const e of entities) if (e.type === r.subject) e.props.add('LOSE');
    } else if (r.effect === 'OPEN') {
      for (const e of entities) if (e.type === r.subject) e.props.add('KEY_FOR_' + r.target);
    } else if (r.effect === 'TRANSFORM') {
      toTransform.push({ from: r.subject, to: r.target });
    } else if (r.effect === 'CLEAR') {
      toClear.push({ subject: r.subject, target: r.target });
    }
  }
  for (const t of toTransform) {
    for (const e of entities) {
      if (e.type === t.from && e.category === 'object') e.type = t.to;
    }
  }
  const toDelete = new Set();
  for (const c of toClear) {
    const subs = entities.filter(e => e.type === c.subject && e.category === 'object');
    const tars = entities.filter(e => e.type === c.target && e.category === 'object');
    const adj = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
    for (const s of subs) for (const [dx,dy] of adj) for (const t of tars) {
      if (t.x === s.x+dx && t.y === s.y+dy) {
        toDelete.add(t.id); toDelete.add(s.id);
      }
    }
  }
  if (toDelete.size > 0) {
    for (let i = entities.length-1; i >= 0; i--) {
      if (toDelete.has(entities[i].id)) entities.splice(i, 1);
    }
  }
  for (const r of rules) {
    if (r.effect !== 'OPEN') continue;
    const subs = entities.filter(x => x.type === r.subject && x.category === 'object');
    const tars = entities.filter(x => x.type === r.target && x.category === 'object');
    const adjOpen = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
    for (const s of subs) for (const [dx,dy] of adjOpen) {
      const nx = s.x+dx, ny = s.y+dy;
      for (const t of tars) if (t.x === nx && t.y === ny) t.props.add('PASSABLE');
    }
  }
}

// ---- 引擎复刻 ----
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
function recompute(s) {
  const rs = parseRules(s.entities);
  applyRules(rs, s.entities);
}
function inBounds(s, x, y) { return x >= 0 && y >= 0 && x < s.width && y < s.height; }
function entitiesAt(s, x, y) { return s.entities.filter(e => e.x === x && e.y === y); }
function findPlayer(s) { return s.entities.find(e => e.props.has('YOU')); }

function tryPush(s, entity, dx, dy, pushedSet) {
  if (pushedSet.has(entity.id)) return true;
  pushedSet.add(entity.id);
  const nx = entity.x + dx, ny = entity.y + dy;
  if (!inBounds(s, nx, ny)) return false;
  const blockers = entitiesAt(s, nx, ny);
  for (const b of blockers) {
    if (b.id === entity.id) continue;
    const canBePushed = b.props.has('PUSH') || b.category === 'text';
    if (canBePushed) {
      if (!tryPush(s, b, dx, dy, pushedSet)) return false;
    } else if (b.props.has('STOP')) {
      if (!b.props.has('PASSABLE')) return false;
    }
  }
  entity.x = nx; entity.y = ny;
  return true;
}

const DIRS = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] };
function movePlayer(s, dir) {
  if (s.win || s.lose) return false;
  const player = findPlayer(s);
  if (!player) return false;
  const [dx, dy] = DIRS[dir];
  const nx = player.x + dx, ny = player.y + dy;
  if (!inBounds(s, nx, ny)) return false;
  const blockers = entitiesAt(s, nx, ny);
  let canMove = true;
  for (const b of blockers) {
    if (b.id === player.id) continue;
    const canBePushed = b.props.has('PUSH') || b.category === 'text';
    if (canBePushed) {
      if (!tryPush(s, b, dx, dy, new Set())) { canMove = false; break; }
    } else if (b.props.has('STOP')) {
      if (!b.props.has('PASSABLE')) { canMove = false; break; }
    }
  }
  if (!canMove) return false;
  player.x = nx; player.y = ny;
  recompute(s);
  const pAfter = findPlayer(s) || player;
  const here = entitiesAt(s, pAfter.x, pAfter.y);
  for (const e of here) {
    if (e.id === pAfter.id) continue;
    if (e.props.has('WIN')) s.win = true;
    if (e.props.has('LOSE')) s.lose = true;
  }
  return true;
}

// ---- 序列化（用于 BFS visited） ----
function cloneState(s) {
  return {
    width: s.width, height: s.height,
    win: s.win, lose: s.lose,
    entities: s.entities.map(e => ({
      id: e.id, type: e.type, category: e.category,
      x: e.x, y: e.y, props: new Set(e.props),
    })),
  };
}
function key(s) {
  // 只用 type+x+y（props 由 type+pos 决定）
  const arr = s.entities.map(e => e.type + ':' + e.x + ',' + e.y).sort();
  return arr.join('|');
}

// ---- BFS（父指针队列，省内存） ----
function solve(level, maxNodes = 5000000, reportEvery = 100000) {
  const start = makeState(level);
  if (start.win) return { moves: '', steps: 0 };
  const startKey = key(start);
  const states = [start];                 // 索引 = id
  const parent = [-1];                    // 父节点 id
  const moveFrom = [''];                  // 到达该节点用的方向
  const visited = new Map([[startKey, 0]]);
  let head = 0;
  let nodes = 0;
  let lastReport = Date.now();
  const ARROW = {up:'↑',down:'↓',left:'←',right:'→'};
  while (head < states.length) {
    const id = head++;
    const s = states[id];
    nodes++;
    if (nodes % reportEvery === 0) {
      const dt = Date.now() - lastReport;
      let depth = 0; let p = id;
      while (parent[p] !== -1) { depth++; p = parent[p]; }
      process.stderr.write(`  [${level.id}] ${nodes} 节点 / 队列 ${states.length-head} / depth=${depth} (${dt}ms)\n`);
      lastReport = Date.now();
    }
    if (nodes > maxNodes) return { error: 'maxNodes 超限', explored: nodes };
    for (const dir of ['up','down','left','right']) {
      const ns = cloneState(s);
      const ok = movePlayer(ns, dir);
      if (!ok) continue;
      if (ns.lose) continue;
      const k = key(ns);
      if (visited.has(k)) continue;
      const nid = states.length;
      visited.set(k, nid);
      states.push(ns);
      parent.push(id);
      moveFrom.push(ARROW[dir]);
      if (ns.win) {
        // 回溯路径
        const path = [];
        let p = nid;
        while (parent[p] !== -1) { path.push(moveFrom[p]); p = parent[p]; }
        const moves = path.reverse().join('');
        return { moves, steps: moves.length, explored: nodes };
      }
    }
    // 释放已展开节点（保留 parent / moveFrom 用于回溯）
    states[id] = null;
  }
  return { error: '搜不到解', explored: nodes };
}

// ---- 入口 ----
const arg = process.argv[2];
const targets = arg ? [arg] : sandbox.window.Game.levels.list.map(l => l.id);

for (const id of targets) {
  const lv = sandbox.window.Game.levels.get(id);
  if (!lv) { console.log(`关卡 ${id} 不存在`); continue; }
  const t0 = Date.now();
  const res = solve(lv);
  const dt = Date.now() - t0;
  if (res.error) {
    console.log(`[${id} ${lv.name}] ❌ ${res.error}（探索 ${res.explored} 节点，${dt}ms）`);
  } else {
    console.log(`[${id} ${lv.name}] ✅ ${res.steps} 步: ${res.moves}（探索 ${res.explored} 节点，${dt}ms）`);
  }
}
