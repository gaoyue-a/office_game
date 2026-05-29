// ================================================================
// engine.js - 网格游戏引擎
// 负责：加载关卡 / 维护实体 / 玩家移动 / 推动 / 撤销栈 / 胜负判定
// 对外接口：window.Game.engine
// ================================================================
(function () {
  const MAX_HISTORY = 200;

  const state = {
    level: null,
    width: 0,
    height: 0,
    entities: [],   // [{id, type, category, x, y, props:Set}]
    history: [],    // 撤销快照栈（每项: { snap, steps }）
    win: false,
    lose: false,
    steps: 0,
  };

  let nextId = 0;
  function genId() { return "e_" + (nextId++); }

  const DIRS = {
    up:    [0, -1],
    down:  [0,  1],
    left:  [-1, 0],
    right: [ 1, 0],
  };

  // ---------- 快照 / 恢复 ----------
  function snapshot() {
    return JSON.stringify({
      entities: state.entities.map(e => ({
        id: e.id,
        type: e.type,
        category: e.category,
        x: e.x,
        y: e.y,
        props: [...e.props],
      })),
      win: state.win,
      lose: state.lose,
      steps: state.steps,
    });
  }

  function restore(snap) {
    const d = JSON.parse(snap);
    state.entities = d.entities.map(e => ({
      id: e.id,
      type: e.type,
      category: e.category,
      x: e.x,
      y: e.y,
      props: new Set(e.props),
    }));
    state.win = d.win;
    state.lose = d.lose;
    if (typeof d.steps === "number") state.steps = d.steps;
  }

  function pushHistory() {
    state.history.push(snapshot());
    if (state.history.length > MAX_HISTORY) {
      state.history.shift(); // 移除最旧
    }
  }

  // ---------- 查询工具 ----------
  function entitiesAt(x, y) {
    const out = [];
    for (const e of state.entities) {
      if (e.x === x && e.y === y) out.push(e);
    }
    return out;
  }

  function inBounds(x, y) {
    return x >= 0 && y >= 0 && x < state.width && y < state.height;
  }

  function findPlayer() {
    return state.entities.find(e => e.props.has("YOU"));
  }

  // ---------- 规则重算辅助 ----------
  function recomputeRules() {
    if (window.Game && Game.rules && Game.rules.parse && Game.rules.apply) {
      const rs = Game.rules.parse(state.entities);
      Game.rules.apply(rs, state.entities);
    }
  }

  function fireAfterStep() {
    if (window.Game && Game.engine && typeof Game.engine.onAfterStep === "function") {
      Game.engine.onAfterStep();
    }
  }

  // ---------- 推动 ----------
  // 尝试把 entity 推向 (dx,dy)；递归推动后续阻挡物。
  // pushedSet 防止循环引用（同一帧同一实体不重复处理）。
  function tryPush(entity, dx, dy, pushedSet) {
    if (pushedSet.has(entity.id)) return true;
    pushedSet.add(entity.id);

    const nx = entity.x + dx;
    const ny = entity.y + dy;
    if (!inBounds(nx, ny)) return false;

    const blockers = entitiesAt(nx, ny);
    for (const b of blockers) {
      if (b.id === entity.id) continue;
      // 字牌兜底：rules 还没就绪时也允许推字牌
      const canBePushed = b.props.has("PUSH") || b.category === "text";
      if (canBePushed) {
        if (!tryPush(b, dx, dy, pushedSet)) return false;
      } else if (b.props.has("STOP")) {
        // 但若同时具备 PASSABLE，则允许穿过
        if (!b.props.has("PASSABLE")) return false;
      }
      // 其他无属性的对象不阻挡（视为可踩过）
    }

    entity.x = nx;
    entity.y = ny;
    return true;
  }

  // ---------- 胜负判定 ----------
  function checkWinLose(player) {
    const here = entitiesAt(player.x, player.y);
    for (const e of here) {
      if (e.id === player.id) continue;
      if (e.props.has("WIN")) state.win = true;
      if (e.props.has("LOSE")) state.lose = true;
    }
  }

  // ---------- 核心 API ----------
  function init(levelData) {
    state.level = levelData;
    state.width = levelData.width;
    state.height = levelData.height;
    state.entities = levelData.entities.map(e => ({
      id: genId(),
      type: e.type,
      category: (typeof e.type === "string" && e.type.startsWith("TEXT_")) ? "text" : "object",
      x: e.x,
      y: e.y,
      props: new Set(),
    }));
    state.history = [];
    state.win = false;
    state.lose = false;
    state.steps = 0;

    recomputeRules();
    fireAfterStep();
  }

  function movePlayer(dir) {
    if (state.win || state.lose) return;
    const player = findPlayer();
    if (!player) return;

    const delta = DIRS[dir];
    if (!delta) return;
    const [dx, dy] = delta;
    if (dx === 0 && dy === 0) return;

    // 先 snapshot，便于失败时回滚 / 成功时支持 undo
    pushHistory();

    const nx = player.x + dx;
    const ny = player.y + dy;
    if (!inBounds(nx, ny)) {
      // 撞墙不算一步
      state.history.pop();
      return;
    }

    const blockers = entitiesAt(nx, ny);
    let canMove = true;
    for (const b of blockers) {
      if (b.id === player.id) continue;
      const canBePushed = b.props.has("PUSH") || b.category === "text";
      if (canBePushed) {
        const ok = tryPush(b, dx, dy, new Set());
        if (!ok) { canMove = false; break; }
      } else if (b.props.has("STOP")) {
        if (!b.props.has("PASSABLE")) { canMove = false; break; }
      }
      // 其他实体让玩家踩过
    }

    if (!canMove) {
      state.history.pop();
      return;
    }

    player.x = nx;
    player.y = ny;
    state.steps += 1;

    // 移动完成后重算规则（字牌移动可能改变规则集）
    recomputeRules();

    // 重算规则后玩家引用可能仍有效（同一对象），但保险起见再次定位
    const playerAfter = findPlayer() || player;
    checkWinLose(playerAfter);

    fireAfterStep();
  }

  function reset() {
    if (state.level) init(state.level);
  }

  function undo() {
    if (state.history.length === 0) return;
    restore(state.history.pop());
    // 撤销后重算规则（防止 props 与位置失同步）
    recomputeRules();
    fireAfterStep();
  }

  function getState() {
    return {
      width: state.width,
      height: state.height,
      entities: state.entities,
      win: state.win,
      lose: state.lose,
      levelId: state.level && state.level.id,
      steps: state.steps,
    };
  }

  // ---------- 暴露 ----------
  window.Game = window.Game || {};
  window.Game.engine = {
    init: init,
    movePlayer: movePlayer,
    reset: reset,
    undo: undo,
    getState: getState,
    onAfterStep: null,
  };
})();
