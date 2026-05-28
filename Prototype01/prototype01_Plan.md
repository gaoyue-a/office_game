# Prototype 01 《准点下班》实现计划（并行版）

> **For agentic workers:** REQUIRED SUB-SKILL: 用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 按任务执行。步骤用 `- [ ]` 复选框追踪。
> **遵循项目宪法：** 实现产物必须放 `g:\game\ActionGame\Prototype01\` 下，与 `prototype01_DesignCard.md` 同目录。最终交付物是单文件 `explore_01.html`（赛事要求 HTML5 双击可玩）。

**Goal:** 把 [prototype01_DesignCard.md](prototype01_DesignCard.md) 的 20 关《准点下班》变成浏览器双击可玩的 HTML5 demo，满足 QA 三档判定。

**Architecture:** 单文件 HTML 内嵌四个模块（engine / rules / levels / ui），通过全局 `Game` 命名空间通信。开发期模块拆成独立 `.js` 文件给并行 agent 写，集成期 inline 进 `explore_01.html`。

**Tech Stack:** 原生 HTML5 + CSS Grid + 纯 JavaScript（无构建、无依赖）。资源换皮通过 CSS 变量 + 单一 `ASSETS` 配置对象实现，用户后期给 icon 时只改配置不改逻辑。

---

## 0. 整体策略与并行模型

### 0.1 文件结构

开发期目录（最终都 inline 进 HTML）：

```
Prototype01/
├── prototype01_DesignCard.md     # 设计契约（已存在）
├── prototype01_Plan.md           # 本计划
├── explore_01.html               # 最终交付物（最后阶段集成）
├── explore_01.qa.js              # QA 脚本（已存在空壳，最后实现）
├── Feedback_log_02.json          # QA 输出（已存在空壳）
└── _build/                       # 开发期临时模块，最后 inline 后可删
    ├── engine.js                 # Agent A 输出
    ├── rules.js                  # Agent B 输出
    ├── levels.js                 # Agent C 输出
    ├── ui.js                     # Agent D 输出
    ├── assets.js                 # 资源映射（emoji → 后期 icon）
    └── test_*.html               # 各模块独立测试页
```

### 0.2 并行任务分配（4 个 Agent 同时跑）

```
Agent A → 引擎核心（engine.js）       —— 网格、实体、移动、推动、状态
Agent B → 规则系统（rules.js）        —— 规则解析、效果应用
Agent C → 关卡数据（levels.js）       —— 20 关数据 + 关卡校验工具
Agent D → UI 渲染（ui.js + 样式）      —— DOM 渲染、规则栏、悬浮提示、动画
```

**依赖关系：**

```
A (engine) ──┬──> B (rules) ──┬──> 集成
             │                 │
             └──> D (ui) ──────┤
                               │
C (levels) ────────────────────┘
```

A 和 C 完全独立，可立即并行。
B 依赖 A 的实体接口（但接口在 §1 已经定义死，B 可以基于 mock 起步）。
D 依赖 A/B（UI 要渲染实体和规则），但 D 可以先做骨架。

**因此第一波并行：A + C 同时干。** A 完成后 B 启动，B 完成后 D 集成。

### 0.3 接口契约（所有 Agent 共享，不可更改）

所有模块通过 `window.Game` 命名空间通信。**这是契约，写代码前必须先读：**

```js
// engine.js 暴露
Game.engine = {
  init(levelData),              // 加载关卡数据，初始化网格
  movePlayer(dir),              // dir: "up"|"down"|"left"|"right"
  reset(),                      // 重置到当前关卡起点
  undo(),                       // 撤销一步
  getState(),                   // 返回 {grid, entities, player, win, lose, levelId}
  onAfterStep: null,            // 钩子函数，每次 move/undo/reset 后被调用
}

// rules.js 暴露
Game.rules = {
  parse(grid),                  // 输入 grid，返回 [{subject, verb, object}, ...]
  apply(rules, entities),       // 应用规则到实体属性，原地修改 entity.props
  describe(rule),               // 返回 "门 禁 行 - 门禁阻挡通行" 这种文案
}

// levels.js 暴露
Game.levels = {
  list,                         // [levelData, ...] 长度 20
  get(id),                      // 按 id 取关卡
  validate(levelData),          // 返回 {ok: bool, errors: [...]}
}

// ui.js 暴露
Game.ui = {
  mount(rootEl),                // 挂载到指定容器
  render(state),                // 根据 state 重渲染
  showHint(text),               // 显示提示
  showWin(),                    // 显示通关动画
}
```

### 0.4 实体（Entity）数据结构

```js
{
  id: "e_001",                  // 唯一 id
  type: "人" | "门" | "卡" | ... | "TEXT_人" | "TEXT_可" | "TEXT_推" | ...,
  category: "object" | "text",  // text 表示这是字牌
  x: 3, y: 5,                   // 网格坐标，左上为 0,0
  props: new Set(),             // 由 rules 系统赋予：{"YOU","PUSH","STOP","WIN","LOSE","OPEN"}
}
```

**关键约定：**
- 字牌也是实体，type 用 `TEXT_X` 前缀区分。
- `props` 是 Set，支持多属性共存（解决设计卡 14 关"门可推+门禁行"并存）。
- 规则解析每帧重跑，所有 `props` 每帧重置后重新计算。

### 0.5 关卡数据格式

```js
{
  id: "01",
  name: "迟到的闸机",
  hint: "推「卡」到「开 门」旁边，拼出 卡 开 门",
  width: 8,
  height: 6,
  entities: [
    {type:"人", x:1, y:2},
    {type:"门", x:5, y:2},
    {type:"梯", x:6, y:2},
    {type:"卡", x:3, y:4},
    {type:"TEXT_人", x:1, y:0},
    {type:"TEXT_可", x:2, y:0},
    {type:"TEXT_推", x:3, y:0},
    {type:"TEXT_门", x:1, y:5},
    {type:"TEXT_禁", x:2, y:5},
    {type:"TEXT_行", x:3, y:5},
    {type:"TEXT_梯", x:5, y:5},
    {type:"TEXT_为", x:6, y:5},
    {type:"TEXT_归", x:7, y:5},
    {type:"TEXT_卡", x:4, y:4},
    {type:"TEXT_开", x:5, y:4},
    {type:"TEXT_门", x:6, y:4},  // 注意：这是 TEXT_门 字牌，不是对象「门」
  ],
}
```

### 0.6 资源换皮策略（用户后期给 icon 时只改这里）

`assets.js` 是单一资源映射表：

```js
window.ASSETS = {
  // 对象类
  "人":   { glyph: "人", icon: null, color: "#e74c3c" },
  "门":   { glyph: "🚪", icon: null, color: "#34495e" },
  "卡":   { glyph: "🪪", icon: null, color: "#3498db" },
  "梯":   { glyph: "🛗", icon: null, color: "#27ae60" },
  // ... 全部 14 个对象
  // 字牌类
  "TEXT_人": { glyph: "人", style: "tile-text" },
  "TEXT_可": { glyph: "可", style: "tile-text" },
  // ... 全部字牌
};
```

UI 渲染时按 `ASSETS[type].icon || ASSETS[type].glyph` 显示。用户后期给 png 时只需把 `icon: null` 改成 `icon: "./assets/door.png"`。

---

## 1. 模块接口冻结（所有 Agent 第一件事都要读）

### Task 1：建立项目脚手架与接口契约文档

**Files:**
- Create: `g:\game\ActionGame\Prototype01\_build\` 目录
- Create: `g:\game\ActionGame\Prototype01\_build\CONTRACT.md`
- Create: `g:\game\ActionGame\Prototype01\_build\assets.js`

- [ ] **Step 1：建立 `_build` 目录**

```bash
mkdir -p g:/game/ActionGame/Prototype01/_build
```

- [ ] **Step 2：写 `_build/CONTRACT.md`**

把本文件 §0.3、§0.4、§0.5、§0.6 完整复制进去（带"所有 Agent 第一件事必须读这个"的说明）。这是并行 agent 的共享圣经。

- [ ] **Step 3：写 `_build/assets.js`**

完整内容（14 对象 + 24 字牌）：

```js
// assets.js —— 资源映射表，用户给真实 icon 后只改这里
window.ASSETS = {
  // ===== 对象类 =====
  "人":   { glyph: "🧑‍💼", icon: null, color: "#e74c3c", desc: "打工人（你）" },
  "门":   { glyph: "🚪", icon: null, color: "#7f8c8d", desc: "门禁/闸机" },
  "卡":   { glyph: "🪪", icon: null, color: "#3498db", desc: "工牌" },
  "梯":   { glyph: "🛗", icon: null, color: "#27ae60", desc: "电梯" },
  "墙":   { glyph: "🧱", icon: null, color: "#95a5a6", desc: "隔断" },
  "会":   { glyph: "📅", icon: null, color: "#9b59b6", desc: "会议" },
  "管":   { glyph: "👔", icon: null, color: "#c0392b", desc: "主管" },
  "红":   { glyph: "🔴", icon: null, color: "#e74c3c", desc: "红点消息" },
  "单":   { glyph: "📋", icon: null, color: "#f39c12", desc: "需求单" },
  "咖":   { glyph: "☕", icon: null, color: "#8e44ad", desc: "咖啡" },
  "章":   { glyph: "🔖", icon: null, color: "#d35400", desc: "审批章" },
  "钟":   { glyph: "🕐", icon: null, color: "#2c3e50", desc: "打卡钟" },
  "板":   { glyph: "📌", icon: null, color: "#16a085", desc: "公告牌" },
  "灯":   { glyph: "💡", icon: null, color: "#f1c40f", desc: "加班灯" },

  // ===== 字牌类（对象名） =====
  "TEXT_人": { glyph: "人", style: "tile-text-noun" },
  "TEXT_门": { glyph: "门", style: "tile-text-noun" },
  "TEXT_卡": { glyph: "卡", style: "tile-text-noun" },
  "TEXT_梯": { glyph: "梯", style: "tile-text-noun" },
  "TEXT_墙": { glyph: "墙", style: "tile-text-noun" },
  "TEXT_会": { glyph: "会", style: "tile-text-noun" },
  "TEXT_管": { glyph: "管", style: "tile-text-noun" },
  "TEXT_红": { glyph: "红", style: "tile-text-noun" },
  "TEXT_单": { glyph: "单", style: "tile-text-noun" },
  "TEXT_咖": { glyph: "咖", style: "tile-text-noun" },
  "TEXT_章": { glyph: "章", style: "tile-text-noun" },
  "TEXT_钟": { glyph: "钟", style: "tile-text-noun" },
  "TEXT_板": { glyph: "板", style: "tile-text-noun" },
  "TEXT_灯": { glyph: "灯", style: "tile-text-noun" },

  // ===== 字牌类（连接词） =====
  "TEXT_可": { glyph: "可", style: "tile-text-verb" },
  "TEXT_禁": { glyph: "禁", style: "tile-text-verb" },
  "TEXT_为": { glyph: "为", style: "tile-text-verb" },
  "TEXT_开": { glyph: "开", style: "tile-text-verb" },
  "TEXT_化": { glyph: "化", style: "tile-text-verb" },
  "TEXT_克": { glyph: "克", style: "tile-text-verb" },

  // ===== 字牌类（属性） =====
  "TEXT_推": { glyph: "推", style: "tile-text-attr" },
  "TEXT_行": { glyph: "行", style: "tile-text-attr" },
  "TEXT_归": { glyph: "归", style: "tile-text-attr" },
  "TEXT_陷": { glyph: "陷", style: "tile-text-attr" },
};

window.WORD_TABLE = {
  nouns: ["人","门","卡","梯","墙","会","管","红","单","咖","章","钟","板","灯"],
  verbs: ["可","禁","为","开","化","克"],
  attrs: ["推","行","归","陷"],
};
```

- [ ] **Step 4：提交**

```bash
cd g:/game/ActionGame
git add Prototype01/prototype01_Plan.md Prototype01/_build/
git commit -m "feat(p01): 建立 _build 目录与接口契约 (assets.js + CONTRACT.md)"
```

---

## 2. 并行波次 1：Agent A（引擎）+ Agent C（关卡）

> 这两个模块零依赖，应该同时开两个 subagent 并行做。

### Task 2A：Agent A —— 引擎核心（engine.js）

**给 Agent A 的 brief：**
> 你的任务是实现网格游戏引擎，输出文件 `g:\game\ActionGame\Prototype01\_build\engine.js`。
> 先读 `_build/CONTRACT.md` 了解接口契约（§0.3、§0.4、§0.5）。
> 你不需要管规则解析（rules.js 干），不需要管渲染（ui.js 干），不需要管 20 关数据（levels.js 干）。
> 你只负责：加载关卡数据、维护网格状态、玩家移动、推动机制、撤销栈、对外暴露 `Game.engine`。

**Files:**
- Create: `Prototype01/_build/engine.js`
- Create: `Prototype01/_build/test_engine.html`

- [ ] **Step 1：写 engine.js 骨架与状态**

```js
// engine.js
(function() {
  const state = {
    level: null,
    width: 0,
    height: 0,
    entities: [],          // [{id, type, category, x, y, props}]
    history: [],           // 撤销栈
    win: false,
    lose: false,
  };

  let nextId = 0;
  function genId() { return "e_" + (nextId++); }

  function snapshot() {
    return JSON.stringify({
      entities: state.entities.map(e => ({...e, props: [...e.props]})),
      win: state.win,
      lose: state.lose,
    });
  }
  function restore(snap) {
    const d = JSON.parse(snap);
    state.entities = d.entities.map(e => ({...e, props: new Set(e.props)}));
    state.win = d.win;
    state.lose = d.lose;
  }

  function init(levelData) {
    state.level = levelData;
    state.width = levelData.width;
    state.height = levelData.height;
    state.entities = levelData.entities.map(e => ({
      id: genId(),
      type: e.type,
      category: e.type.startsWith("TEXT_") ? "text" : "object",
      x: e.x, y: e.y,
      props: new Set(),
    }));
    state.history = [];
    state.win = false;
    state.lose = false;
    if (Game.rules) Game.rules.apply(Game.rules.parse(state.entities), state.entities);
    if (Game.engine.onAfterStep) Game.engine.onAfterStep();
  }

  window.Game = window.Game || {};
  window.Game.engine = {
    init,
    movePlayer: null,    // 下一步实现
    reset: null,
    undo: null,
    getState: null,
    onAfterStep: null,
  };
})();
```

- [ ] **Step 2：写 test_engine.html 验证 init**

```html
<!DOCTYPE html>
<html><body>
<script src="assets.js"></script>
<script src="engine.js"></script>
<script>
const lv = {
  id:"test", name:"t", width:3, height:3, hint:"",
  entities:[{type:"人",x:1,y:1}, {type:"梯",x:2,y:1}]
};
Game.engine.init(lv);
console.assert(Game.engine !== undefined, "engine 没挂上");
const ents = lv.entities;
console.log("init OK, entities:", ents);
document.body.innerText = "✓ Task 2A Step 2 PASS";
</script></body></html>
```

浏览器打开 `_build/test_engine.html`，看到 ✓ 即通过。

- [ ] **Step 3：实现 movePlayer（含推动逻辑）**

在 engine.js 的 IIFE 内补：

```js
const DIRS = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };

function entitiesAt(x, y) {
  return state.entities.filter(e => e.x === x && e.y === y);
}
function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < state.width && y < state.height;
}
function findPlayer() {
  return state.entities.find(e => e.props.has("YOU"));
}

// 尝试把 entity 推向 dx,dy；递归推动；返回是否成功
function tryPush(entity, dx, dy, pushedSet) {
  if (pushedSet.has(entity.id)) return true; // 防循环
  const nx = entity.x + dx, ny = entity.y + dy;
  if (!inBounds(nx, ny)) return false;
  pushedSet.add(entity.id);
  const blockers = entitiesAt(nx, ny);
  for (const b of blockers) {
    if (b.props.has("PUSH") || b.category === "text") {
      if (!tryPush(b, dx, dy, pushedSet)) return false;
    } else if (b.props.has("STOP")) {
      return false;
    }
  }
  entity.x = nx; entity.y = ny;
  return true;
}

function movePlayer(dir) {
  if (state.win || state.lose) return;
  const player = findPlayer();
  if (!player) return;
  const [dx, dy] = DIRS[dir] || [0,0];
  if (dx === 0 && dy === 0) return;

  state.history.push(snapshot());

  const nx = player.x + dx, ny = player.y + dy;
  if (!inBounds(nx, ny)) {
    state.history.pop();
    return;
  }
  const blockers = entitiesAt(nx, ny);
  let canMove = true;
  for (const b of blockers) {
    if (b.props.has("PUSH") || b.category === "text") {
      const ok = tryPush(b, dx, dy, new Set());
      if (!ok) { canMove = false; break; }
    } else if (b.props.has("STOP")) {
      canMove = false; break;
    }
  }
  if (!canMove) {
    state.history.pop();
    return;
  }
  player.x = nx; player.y = ny;

  // 重算规则
  if (Game.rules) Game.rules.apply(Game.rules.parse(state.entities), state.entities);

  // 胜负判定
  checkWinLose(player);

  if (Game.engine.onAfterStep) Game.engine.onAfterStep();
}

function checkWinLose(player) {
  const here = entitiesAt(player.x, player.y).filter(e => e.id !== player.id);
  for (const e of here) {
    if (e.props.has("WIN")) state.win = true;
    if (e.props.has("LOSE")) state.lose = true;
  }
}

function reset() {
  if (state.level) init(state.level);
}
function undo() {
  if (state.history.length === 0) return;
  restore(state.history.pop());
  if (Game.engine.onAfterStep) Game.engine.onAfterStep();
}
function getState() {
  return {
    width: state.width, height: state.height,
    entities: state.entities,
    win: state.win, lose: state.lose,
    levelId: state.level && state.level.id,
  };
}

Game.engine.movePlayer = movePlayer;
Game.engine.reset = reset;
Game.engine.undo = undo;
Game.engine.getState = getState;
```

- [ ] **Step 4：扩展 test_engine.html 测推动**

```html
<script>
const lv2 = {
  id:"push", name:"push test", width:5, height:1, hint:"",
  entities:[
    {type:"人", x:0, y:0},
    {type:"TEXT_人", x:1, y:0},
    {type:"墙", x:2, y:0},
    {type:"梯", x:4, y:0},
  ]
};
// mock 规则：人是YOU，TEXT_*是PUSH，墙是STOP
Game.rules = {
  parse:()=>[],
  apply:(rs, ents)=>{
    for (const e of ents) {
      e.props.clear();
      if (e.type === "人") e.props.add("YOU");
      if (e.category === "text") e.props.add("PUSH");
      if (e.type === "墙") e.props.add("STOP");
    }
  }
};
Game.engine.init(lv2);
const p0 = Game.engine.getState().entities.find(e=>e.type==="人");
console.assert(p0.x===0, "起点错");
Game.engine.movePlayer("right");
const p1 = Game.engine.getState().entities.find(e=>e.type==="人");
console.assert(p1.x===1, "推字牌后人应在 x=1, 实际:"+p1.x);
const text = Game.engine.getState().entities.find(e=>e.type==="TEXT_人");
console.assert(text.x===2, "字牌应被推到 x=2, 实际:"+text.x);
// 再推一次：字牌会撞墙
Game.engine.movePlayer("right");
const p2 = Game.engine.getState().entities.find(e=>e.type==="人");
console.assert(p2.x===1, "撞墙后人不动, 应在 x=1, 实际:"+p2.x);
// undo
Game.engine.undo();
Game.engine.undo();
const p3 = Game.engine.getState().entities.find(e=>e.type==="人");
console.assert(p3.x===0, "undo 后回到 x=0, 实际:"+p3.x);
document.body.innerText += "\n✓ Task 2A Step 4 PASS (push + undo)";
</script>
```

- [ ] **Step 5：扩展测胜利**

```html
<script>
Game.rules.apply = (rs, ents) => {
  for (const e of ents) {
    e.props.clear();
    if (e.type === "人") e.props.add("YOU");
    if (e.type === "梯") e.props.add("WIN");
  }
};
Game.engine.init({id:"w",name:"win",width:3,height:1,hint:"",
  entities:[{type:"人",x:0,y:0},{type:"梯",x:2,y:0}]});
Game.engine.movePlayer("right");
Game.engine.movePlayer("right");
console.assert(Game.engine.getState().win === true, "胜利标志没设上");
document.body.innerText += "\n✓ Task 2A Step 5 PASS (win)";
</script>
```

- [ ] **Step 6：提交**

```bash
cd g:/game/ActionGame
git add Prototype01/_build/engine.js Prototype01/_build/test_engine.html
git commit -m "feat(p01): engine.js 完成移动/推动/撤销/胜负判定"
```

---

### Task 2C：Agent C —— 关卡数据（levels.js）

> 与 Task 2A 并行。

**给 Agent C 的 brief：**
> 你的任务是产出 20 关数据，输出文件 `g:\game\ActionGame\Prototype01\_build\levels.js`。
> 先读 `_build/CONTRACT.md` 了解关卡数据格式（§0.5）。
> 你不需要写引擎、规则、UI。
> 你需要按 `prototype01_DesignCard.md` §9 的 20 关设计逐关写数据。
> 每关写完后，调用本文档 §2C Step N 给的 `validate` 工具检查格式。

**Files:**
- Create: `Prototype01/_build/levels.js`
- Create: `Prototype01/_build/test_levels.html`

- [ ] **Step 1：写 levels.js 骨架与 validate**

```js
// levels.js
(function() {
  const list = []; // 后面 push 20 关

  function get(id) { return list.find(lv => lv.id === id); }

  function validate(lv) {
    const errors = [];
    if (!lv.id) errors.push("缺 id");
    if (!lv.name) errors.push("缺 name");
    if (typeof lv.width !== "number") errors.push("缺 width");
    if (typeof lv.height !== "number") errors.push("缺 height");
    if (!Array.isArray(lv.entities)) errors.push("缺 entities");
    const hasPlayer = lv.entities && lv.entities.some(e => e.type === "人");
    if (!hasPlayer) errors.push("没有玩家「人」");
    // 检查坐标越界
    for (const e of (lv.entities || [])) {
      if (e.x < 0 || e.y < 0 || e.x >= lv.width || e.y >= lv.height) {
        errors.push(`实体 ${e.type} 坐标越界 (${e.x},${e.y})`);
      }
    }
    return { ok: errors.length === 0, errors };
  }

  window.Game = window.Game || {};
  window.Game.levels = { list, get, validate };
})();
```

- [ ] **Step 2：写关卡 01 —— 迟到的闸机**

设计卡 §9 第 01 关：核心规则「人 可 推 / 门 禁 行 / 梯 为 归」已经预拼好，玩家需要拼出「卡 开 门」。

宽 9 高 7。布局思路：
- 上方一行预拼三条核心规则
- 中间区域玩家+对象
- 下方散落「卡 开 门」三个字牌让玩家拼

在 levels.js 的 IIFE 末尾、`window.Game.levels = ...` 之前 push：

```js
list.push({
  id: "01",
  name: "迟到的闸机",
  hint: "把「卡 开 门」三个字牌拼成一行，门就开了。方向键移动。",
  width: 9, height: 7,
  entities: [
    // === 预拼规则区（顶部）===
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    // === 玩家与对象 ===
    {type:"人", x:1, y:3},
    {type:"门", x:5, y:3},
    {type:"梯", x:7, y:3},
    // === 待拼字牌 ===
    {type:"TEXT_卡", x:2, y:4},
    {type:"TEXT_开", x:4, y:5},
    {type:"TEXT_门", x:5, y:5},
  ],
});
```

- [ ] **Step 3：写 test_levels.html，逐关 validate**

```html
<!DOCTYPE html>
<html><body>
<script src="assets.js"></script>
<script src="levels.js"></script>
<script>
let html = "";
for (const lv of Game.levels.list) {
  const v = Game.levels.validate(lv);
  html += `<div>关 ${lv.id} ${lv.name}: ${v.ok ? "✓" : "✗ " + v.errors.join("; ")}</div>`;
}
document.body.innerHTML = html;
</script></body></html>
```

浏览器打开，所有关都应显示 ✓。

- [ ] **Step 4：补关卡 02-04（教学组）**

按设计卡 §9 写：
- 02「公告栏不是装饰」：玩家可推走「梯 为 归」里的字打破胜利条件
- 03「隔断也能搬」：玩家拼「墙 可 推」
- 04「第一份审批」：玩家拼「章 开 门」

每关写完跑 test_levels.html 看 ✓。

```js
// === 关卡 02 ===
list.push({
  id: "02",
  name: "公告栏不是装饰",
  hint: "试试把胜利规则里的字推走会发生什么。再拼回来。",
  width: 8, height: 6,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_梯", x:3, y:5}, {type:"TEXT_为", x:4, y:5}, {type:"TEXT_归", x:5, y:5},
    {type:"人", x:1, y:2},
    {type:"梯", x:6, y:2},
  ],
});

// === 关卡 03 ===
list.push({
  id: "03",
  name: "隔断也能搬",
  hint: "墙挡路？拼出「墙 可 推」就能搬走它。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_墙", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"墙", x:4, y:3},
    {type:"墙", x:4, y:4},
    {type:"梯", x:7, y:3},
    // 散落字牌
    {type:"TEXT_墙", x:2, y:4},
    {type:"TEXT_可", x:5, y:5},
    {type:"TEXT_推", x:6, y:5},
  ],
});

// === 关卡 04 ===
list.push({
  id: "04",
  name: "第一份审批",
  hint: "工牌不在身边，但你有审批章。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"门", x:5, y:3},
    {type:"梯", x:7, y:3},
    {type:"TEXT_章", x:2, y:4},
    {type:"TEXT_开", x:4, y:5},
    {type:"TEXT_门", x:5, y:5},
  ],
});
```

- [ ] **Step 5：补关卡 05-08（连接词稀缺组）**

按设计卡 §9 写：05「只有一个『可』」、06「下班还是搬墙」、07「门禁借用」、08「三块制度牌」。

**核心约束**：这组关卡场上只有 1 个对应连接词字牌，要靠玩家拆现成规则、重组。

```js
// === 关卡 05 ===
list.push({
  id: "05",
  name: "只有一个「可」",
  hint: "全场只有一个「可」字牌。先让人能推，再让墙能推。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_墙", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"墙", x:4, y:3},
    {type:"墙", x:5, y:3},
    {type:"梯", x:7, y:3},
    {type:"TEXT_墙", x:2, y:5},
    {type:"TEXT_推", x:6, y:5},
  ],
});

// === 关卡 06 ===
list.push({
  id: "06",
  name: "下班还是搬墙",
  hint: "「为」只有一个。会议是陷阱还是下班是出口，自己选。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"TEXT_会", x:5, y:0}, {type:"TEXT_陷", x:6, y:0},
    {type:"人", x:1, y:3},
    {type:"会", x:4, y:3},
    {type:"梯", x:7, y:3},
  ],
});

// === 关卡 07 ===
list.push({
  id: "07",
  name: "门禁借用",
  hint: "两扇门，一个「开」。分阶段移动。",
  width: 11, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"门", x:4, y:3},
    {type:"卡", x:5, y:3},
    {type:"门", x:7, y:3},
    {type:"梯", x:9, y:3},
    {type:"TEXT_卡", x:3, y:5}, {type:"TEXT_开", x:4, y:5}, {type:"TEXT_门", x:5, y:5},
  ],
});

// === 关卡 08 ===
list.push({
  id: "08",
  name: "三块制度牌",
  hint: "「可」「为」「开」各只有一个。在推墙、开门、下班之间切换。",
  width: 11, height: 8,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_墙", x:8, y:0}, {type:"TEXT_禁", x:9, y:0}, {type:"TEXT_行", x:10, y:0},
    {type:"人", x:1, y:3},
    {type:"墙", x:3, y:3},
    {type:"门", x:5, y:3},
    {type:"卡", x:6, y:4},
    {type:"梯", x:9, y:3},
    {type:"TEXT_梯", x:0, y:7}, {type:"TEXT_为", x:1, y:7}, {type:"TEXT_归", x:2, y:7},
    {type:"TEXT_卡", x:4, y:7}, {type:"TEXT_开", x:5, y:7}, {type:"TEXT_门", x:6, y:7},
  ],
});
```

- [ ] **Step 6：补关卡 09-12（陷阱与转化组）**

09「会议是陷阱」、10「咖啡救命」、11「需求变更」、12「红点消息」。

```js
// === 关卡 09 ===
list.push({
  id: "09",
  name: "会议是陷阱",
  hint: "踩到会议要加班。绕路或者拆掉陷阱规则。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_会", x:4, y:0}, {type:"TEXT_为", x:5, y:0}, {type:"TEXT_陷", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"会", x:3, y:3}, {type:"会", x:4, y:3}, {type:"会", x:5, y:3},
    {type:"梯", x:7, y:3},
  ],
});

// === 关卡 10 ===
list.push({
  id: "10",
  name: "咖啡救命",
  hint: "拼出「咖 克 会」就能清掉会议。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_会", x:4, y:0}, {type:"TEXT_为", x:5, y:0}, {type:"TEXT_陷", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"会", x:4, y:3}, {type:"会", x:5, y:3},
    {type:"梯", x:7, y:3},
    {type:"TEXT_咖", x:2, y:5}, {type:"TEXT_克", x:3, y:5}, {type:"TEXT_会", x:4, y:5},
  ],
});

// === 关卡 11 ===
list.push({
  id: "11",
  name: "需求变更",
  hint: "需求单会变成墙。但「化」可以让一物变另一物，巧用它。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_单", x:4, y:0}, {type:"TEXT_化", x:5, y:0}, {type:"TEXT_墙", x:6, y:0},
    {type:"TEXT_墙", x:0, y:1}, {type:"TEXT_禁", x:1, y:1}, {type:"TEXT_行", x:2, y:1},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"单", x:4, y:3}, {type:"单", x:5, y:3},
    {type:"梯", x:7, y:3},
  ],
});

// === 关卡 12 ===
list.push({
  id: "12",
  name: "红点消息",
  hint: "红点是陷阱，但咖啡能克。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_红", x:4, y:0}, {type:"TEXT_为", x:5, y:0}, {type:"TEXT_陷", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"红", x:3, y:3}, {type:"红", x:4, y:3}, {type:"红", x:5, y:3},
    {type:"梯", x:7, y:3},
    {type:"TEXT_咖", x:2, y:5}, {type:"TEXT_克", x:3, y:5}, {type:"TEXT_红", x:4, y:5},
  ],
});
```

- [ ] **Step 7：补关卡 13-16（多目标与冲突组）**

13「两个出口」、14「错误制度」、15「主管来了」、16「会议室借道」。

```js
// === 关卡 13 ===
list.push({
  id: "13",
  name: "两个出口",
  hint: "电梯和打卡钟都可能是出口。哪条路更短？",
  width: 11, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"墙", x:3, y:3}, {type:"墙", x:3, y:4},
    {type:"梯", x:5, y:3},
    {type:"钟", x:9, y:3},
    {type:"TEXT_钟", x:7, y:5}, {type:"TEXT_为", x:8, y:5}, {type:"TEXT_归", x:9, y:5},
  ],
});

// === 关卡 14 ===
list.push({
  id: "14",
  name: "错误制度",
  hint: "门既「可推」又「禁行」。门会被推走，但通道还是关的。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_可", x:5, y:0}, {type:"TEXT_推", x:6, y:0},
    {type:"TEXT_门", x:0, y:1}, {type:"TEXT_禁", x:1, y:1}, {type:"TEXT_行", x:2, y:1},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"门", x:4, y:3},
    {type:"梯", x:7, y:3},
    {type:"TEXT_卡", x:2, y:5}, {type:"TEXT_开", x:3, y:5}, {type:"TEXT_门", x:4, y:5},
    {type:"卡", x:1, y:4},
  ],
});

// === 关卡 15 ===
list.push({
  id: "15",
  name: "主管来了",
  hint: "主管是陷阱。用会议挡住他。",
  width: 11, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_管", x:4, y:0}, {type:"TEXT_为", x:5, y:0}, {type:"TEXT_陷", x:6, y:0},
    {type:"TEXT_会", x:8, y:0}, {type:"TEXT_禁", x:9, y:0}, {type:"TEXT_行", x:10, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"管", x:5, y:3},
    {type:"会", x:3, y:3},
    {type:"梯", x:9, y:3},
  ],
});

// === 关卡 16 ===
list.push({
  id: "16",
  name: "会议室借道",
  hint: "会议挡路？拆掉「会 禁 行」让会议室成为通路。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_会", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_墙", x:0, y:1}, {type:"TEXT_禁", x:1, y:1}, {type:"TEXT_行", x:2, y:1},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"墙", x:4, y:2}, {type:"墙", x:4, y:4},
    {type:"会", x:4, y:3}, {type:"会", x:5, y:3},
    {type:"梯", x:7, y:3},
  ],
});
```

- [ ] **Step 8：补关卡 17-20（综合收束组）**

17「审批流」、18「加班灯」、19「制度重构」、20「准点下班」。

```js
// === 关卡 17 ===
list.push({
  id: "17",
  name: "审批流",
  hint: "一扇门要工牌，一扇门要审批章。只有一个「开」。",
  width: 12, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"门", x:4, y:3},
    {type:"卡", x:5, y:4},
    {type:"门", x:7, y:3},
    {type:"章", x:8, y:4},
    {type:"梯", x:10, y:3},
    {type:"TEXT_卡", x:4, y:5}, {type:"TEXT_开", x:5, y:5}, {type:"TEXT_门", x:6, y:5},
    {type:"TEXT_章", x:8, y:5},
  ],
});

// === 关卡 18 ===
list.push({
  id: "18",
  name: "加班灯",
  hint: "加班灯挡终点。用咖啡克它，或把它变成可推的。",
  width: 9, height: 7,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_灯", x:4, y:0}, {type:"TEXT_为", x:5, y:0}, {type:"TEXT_陷", x:6, y:0},
    {type:"TEXT_梯", x:0, y:6}, {type:"TEXT_为", x:1, y:6}, {type:"TEXT_归", x:2, y:6},
    {type:"人", x:1, y:3},
    {type:"灯", x:5, y:3}, {type:"灯", x:6, y:3},
    {type:"梯", x:7, y:3},
    {type:"TEXT_咖", x:2, y:5}, {type:"TEXT_克", x:3, y:5}, {type:"TEXT_灯", x:4, y:5},
  ],
});

// === 关卡 19 ===
list.push({
  id: "19",
  name: "制度重构",
  hint: "多种障碍。分阶段重组制度。",
  width: 13, height: 9,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_红", x:8, y:0}, {type:"TEXT_为", x:9, y:0}, {type:"TEXT_陷", x:10, y:0},
    {type:"TEXT_梯", x:0, y:8}, {type:"TEXT_为", x:1, y:8}, {type:"TEXT_归", x:2, y:8},
    {type:"人", x:1, y:4},
    {type:"门", x:4, y:4},
    {type:"红", x:6, y:4}, {type:"红", x:7, y:4},
    {type:"墙", x:9, y:3}, {type:"墙", x:9, y:5},
    {type:"梯", x:11, y:4},
    {type:"卡", x:2, y:6},
    {type:"TEXT_卡", x:4, y:7}, {type:"TEXT_开", x:5, y:7}, {type:"TEXT_门", x:6, y:7},
    {type:"TEXT_咖", x:8, y:7}, {type:"TEXT_克", x:9, y:7}, {type:"TEXT_红", x:10, y:7},
  ],
});

// === 关卡 20 ===
list.push({
  id: "20",
  name: "准点下班",
  hint: "今晚必须准点。用会议挡主管，工牌开门，咖啡清灯。",
  width: 13, height: 9,
  entities: [
    {type:"TEXT_人", x:0, y:0}, {type:"TEXT_可", x:1, y:0}, {type:"TEXT_推", x:2, y:0},
    {type:"TEXT_门", x:4, y:0}, {type:"TEXT_禁", x:5, y:0}, {type:"TEXT_行", x:6, y:0},
    {type:"TEXT_管", x:8, y:0}, {type:"TEXT_为", x:9, y:0}, {type:"TEXT_陷", x:10, y:0},
    {type:"TEXT_梯", x:0, y:8}, {type:"TEXT_为", x:1, y:8}, {type:"TEXT_归", x:2, y:8},
    {type:"TEXT_会", x:4, y:8}, {type:"TEXT_禁", x:5, y:8}, {type:"TEXT_行", x:6, y:8},
    {type:"人", x:1, y:4},
    {type:"门", x:3, y:4},
    {type:"管", x:6, y:4},
    {type:"会", x:5, y:5}, {type:"会", x:5, y:3},
    {type:"灯", x:9, y:4},
    {type:"梯", x:11, y:4},
    {type:"卡", x:2, y:6},
    {type:"TEXT_卡", x:7, y:7}, {type:"TEXT_开", x:8, y:7}, {type:"TEXT_门", x:9, y:7},
    {type:"TEXT_咖", x:10, y:6}, {type:"TEXT_克", x:11, y:6}, {type:"TEXT_灯", x:12, y:6},
    {type:"咖", x:10, y:5},
  ],
});
```

- [ ] **Step 9：跑 test_levels.html，所有关 ✓**

- [ ] **Step 10：提交**

```bash
cd g:/game/ActionGame
git add Prototype01/_build/levels.js Prototype01/_build/test_levels.html
git commit -m "feat(p01): levels.js 20 关数据 + 校验"
```

---

## 3. 并行波次 2：Agent B（规则）+ Agent D（UI 骨架）

> Task 2A（engine）完成后启动。Task 2B 和 Task 2D 可以并行（D 用 mock state 起步）。

### Task 3B：Agent B —— 规则系统（rules.js）

**给 Agent B 的 brief：**
> 你的任务是实现规则解析与应用，输出 `g:\game\ActionGame\Prototype01\_build\rules.js`。
> 先读 `_build/CONTRACT.md`（§0.3、§0.4）和设计卡 §7（规则语法）、§8（规则效果）。
> 你不需要管引擎/UI/关卡数据。
> 你负责：扫描 entities 找出所有"对象-连接-属性"三连规则，应用到实体 props。

**Files:**
- Create: `Prototype01/_build/rules.js`
- Create: `Prototype01/_build/test_rules.html`

- [ ] **Step 1：写 rules.js 骨架与词类判定**

```js
// rules.js
(function() {
  const NOUNS = window.WORD_TABLE.nouns;
  const VERBS = window.WORD_TABLE.verbs;
  const ATTRS = window.WORD_TABLE.attrs;

  function stripText(type) {
    return type.startsWith("TEXT_") ? type.slice(5) : null;
  }
  function wordOf(entity) {
    return entity.category === "text" ? stripText(entity.type) : null;
  }
  function isNoun(w) { return NOUNS.includes(w); }
  function isVerb(w) { return VERBS.includes(w); }
  function isAttr(w) { return ATTRS.includes(w); }

  // 把效果归一化到一套属性集合
  // 输入 verb + target
  // 输出 { effect: "PUSH"|"STOP"|"WIN"|"LOSE"|"OPEN"|"CLEAR"|"TRANSFORM", payload }
  function resolveEffect(verb, target) {
    if (verb === "可" && target === "推") return { effect:"PUSH" };
    if (verb === "禁" && target === "行") return { effect:"STOP" };
    if (verb === "为" && target === "归") return { effect:"WIN" };
    if (verb === "为" && target === "陷") return { effect:"LOSE" };
    if (verb === "开" && isNoun(target))  return { effect:"OPEN", payload:target };
    if (verb === "化" && isNoun(target))  return { effect:"TRANSFORM", payload:target };
    if (verb === "克" && isNoun(target))  return { effect:"CLEAR", payload:target };
    return null;
  }

  window.Game = window.Game || {};
  window.Game.rules = {
    parse: null, apply: null, describe: null,
  };
})();
```

- [ ] **Step 2：实现 parse**

```js
// 在 IIFE 内补：
function parse(entities) {
  // 建立坐标查表：(x,y) -> entity[]
  const grid = new Map();
  for (const e of entities) {
    const k = e.x + "," + e.y;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(e);
  }
  function textAt(x, y) {
    const arr = grid.get(x + "," + y) || [];
    for (const e of arr) {
      if (e.category === "text") return wordOf(e);
    }
    return null;
  }
  // 扫所有可能的三连
  const rules = [];
  // 横向：每个 (x,y) 看 (x,y)/(x+1,y)/(x+2,y)
  for (const e of entities) {
    if (e.category !== "text") continue;
    const w0 = wordOf(e);
    const w1 = textAt(e.x+1, e.y);
    const w2 = textAt(e.x+2, e.y);
    if (w0 && w1 && w2 && isNoun(w0) && isVerb(w1) && (isAttr(w2) || isNoun(w2))) {
      const eff = resolveEffect(w1, w2);
      if (eff) rules.push({ subject:w0, verb:w1, target:w2, ...eff, dir:"H" });
    }
    // 纵向
    const v1 = textAt(e.x, e.y+1);
    const v2 = textAt(e.x, e.y+2);
    if (w0 && v1 && v2 && isNoun(w0) && isVerb(v1) && (isAttr(v2) || isNoun(v2))) {
      const eff = resolveEffect(v1, v2);
      if (eff) rules.push({ subject:w0, verb:v1, target:v2, ...eff, dir:"V" });
    }
  }
  // 去重：同 subject/verb/target 只留一条
  const seen = new Set();
  return rules.filter(r => {
    const k = r.subject+"|"+r.verb+"|"+r.target;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
}
```

- [ ] **Step 3：实现 apply**

```js
function apply(rules, entities) {
  // 清空所有非字牌实体的 props
  for (const e of entities) {
    e.props.clear();
    // 字牌永远 PUSH（玩家可以推字牌）
    if (e.category === "text") e.props.add("PUSH");
  }
  // 默认：「人」必为 YOU（首版不让玩家拆 人是YOU 的规则，避免无操作主体）
  // 但允许地图给「人」加额外 props
  for (const e of entities) {
    if (e.type === "人") e.props.add("YOU");
  }
  // 处理规则（注意 TRANSFORM / CLEAR 是地图操作，要先收集后批量做）
  const toTransform = []; // {from, to}
  const toClear = [];     // {target}
  for (const r of rules) {
    if (r.effect === "PUSH") {
      for (const e of entities) if (e.type === r.subject) e.props.add("PUSH");
    } else if (r.effect === "STOP") {
      for (const e of entities) if (e.type === r.subject) e.props.add("STOP");
    } else if (r.effect === "WIN") {
      for (const e of entities) if (e.type === r.subject) e.props.add("WIN");
    } else if (r.effect === "LOSE") {
      for (const e of entities) if (e.type === r.subject) e.props.add("LOSE");
    } else if (r.effect === "OPEN") {
      // X 开 Y：X 接触 Y 时，Y 失效（让 Y.STOP 不生效）
      // 简化：携带 X 的玩家在 Y 旁，Y 自动获得 OPEN 标记
      // 首版简化：直接给所有 X 类型加 "KEY_FOR_"+Y
      for (const e of entities) if (e.type === r.subject) e.props.add("KEY_FOR_"+r.target);
    } else if (r.effect === "TRANSFORM") {
      toTransform.push({ from:r.subject, to:r.target });
    } else if (r.effect === "CLEAR") {
      toClear.push({ subject:r.subject, target:r.target });
    }
  }
  // 执行 TRANSFORM：把所有 from 类型的对象实体改成 to
  for (const t of toTransform) {
    for (const e of entities) {
      if (e.type === t.from && e.category === "object") {
        e.type = t.to;
      }
    }
  }
  // 执行 CLEAR：当 subject 与 target 实体相邻时，消除 target
  // 简化：扫一遍 subject，凡是相邻位置有 target 类型的对象，标记删除
  const toDelete = new Set();
  for (const c of toClear) {
    const subs = entities.filter(e => e.type === c.subject && e.category === "object");
    for (const s of subs) {
      const adjacent = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
      for (const [dx,dy] of adjacent) {
        for (const e of entities) {
          if (e.type === c.target && e.category === "object" && e.x === s.x+dx && e.y === s.y+dy) {
            toDelete.add(e.id);
            toDelete.add(s.id); // 消耗 subject
          }
        }
      }
    }
  }
  // 删除
  if (toDelete.size > 0) {
    for (let i = entities.length - 1; i >= 0; i--) {
      if (toDelete.has(entities[i].id)) entities.splice(i, 1);
    }
  }

  // OPEN 处理：玩家在 X 类型旁边 + 目标方向是 Y 时，Y 视为可通行
  // 这块由 engine 在 tryPush/movePlayer 里查 props "KEY_FOR_*" 实现
  // 简化：本帧给所有 Y 加 "OPENABLE" 标记（若场上有携带 KEY_FOR_Y 的对象与玩家相邻）
  for (const e of entities) {
    if (e.category !== "object") continue;
    for (const r of rules) {
      if (r.effect === "OPEN" && r.target === e.type) {
        // 查是否存在 subject 类型的对象与玩家相邻 OR 玩家本身携带
        const player = entities.find(x => x.props.has("YOU"));
        if (!player) continue;
        const carriers = entities.filter(x => x.type === r.subject);
        const playerCarry = carriers.some(c =>
          Math.abs(c.x - player.x) + Math.abs(c.y - player.y) <= 1
        );
        if (playerCarry) e.props.add("PASSABLE");
      }
    }
  }
}
```

- [ ] **Step 4：实现 describe**

```js
function describe(rule) {
  const ASSETS = window.ASSETS;
  const subDesc = (ASSETS[rule.subject] && ASSETS[rule.subject].desc) || rule.subject;
  const phrases = {
    PUSH: `${subDesc}可被推动`,
    STOP: `${subDesc}阻挡通行`,
    WIN:  `${subDesc}是下班出口`,
    LOSE: `碰到${subDesc}会被加班`,
    OPEN: `${subDesc}可打开${rule.target}`,
    TRANSFORM: `${subDesc}会变成${rule.target}`,
    CLEAR: `${subDesc}能消除${rule.target}`,
  };
  return `${rule.subject} ${rule.verb} ${rule.target} —— ${phrases[rule.effect]}`;
}

Game.rules.parse = parse;
Game.rules.apply = apply;
Game.rules.describe = describe;
```

- [ ] **Step 5：写 test_rules.html**

```html
<!DOCTYPE html>
<html><body>
<script src="assets.js"></script>
<script src="rules.js"></script>
<script>
// 准备 entities：「人 可 推」横向 + 「梯 为 归」横向
const ents = [
  {id:"a", type:"TEXT_人", category:"text", x:0,y:0, props:new Set()},
  {id:"b", type:"TEXT_可", category:"text", x:1,y:0, props:new Set()},
  {id:"c", type:"TEXT_推", category:"text", x:2,y:0, props:new Set()},
  {id:"d", type:"TEXT_梯", category:"text", x:0,y:1, props:new Set()},
  {id:"e", type:"TEXT_为", category:"text", x:1,y:1, props:new Set()},
  {id:"f", type:"TEXT_归", category:"text", x:2,y:1, props:new Set()},
  {id:"g", type:"人", category:"object", x:5,y:5, props:new Set()},
  {id:"h", type:"梯", category:"object", x:6,y:5, props:new Set()},
];
const rs = Game.rules.parse(ents);
console.log("规则:", rs);
console.assert(rs.length === 2, "应该解析出 2 条规则, 实际:"+rs.length);
Game.rules.apply(rs, ents);
const player = ents.find(e => e.type === "人");
const exit = ents.find(e => e.type === "梯");
console.assert(player.props.has("YOU"), "人没有 YOU");
console.assert(player.props.has("PUSH"), "人没有 PUSH");
console.assert(exit.props.has("WIN"), "梯没有 WIN");
document.body.innerText = "✓ Task 3B Step 5 PASS (parse + apply)";
</script></body></html>
```

- [ ] **Step 6：测 TRANSFORM 与 CLEAR**

在 test_rules.html 补：

```html
<script>
// TRANSFORM: 单 化 墙
const ents2 = [
  {id:"x1", type:"TEXT_单", category:"text", x:0,y:0, props:new Set()},
  {id:"x2", type:"TEXT_化", category:"text", x:1,y:0, props:new Set()},
  {id:"x3", type:"TEXT_墙", category:"text", x:2,y:0, props:new Set()},
  {id:"x4", type:"单", category:"object", x:5,y:5, props:new Set()},
];
const rs2 = Game.rules.parse(ents2);
Game.rules.apply(rs2, ents2);
const transformed = ents2.find(e => e.id === "x4");
console.assert(transformed.type === "墙", "单 应该化成墙, 实际:"+transformed.type);
document.body.innerText += "\n✓ TRANSFORM PASS";

// CLEAR: 咖 克 会，咖啡与会议相邻应消除
const ents3 = [
  {id:"y1", type:"TEXT_咖", category:"text", x:0,y:0, props:new Set()},
  {id:"y2", type:"TEXT_克", category:"text", x:1,y:0, props:new Set()},
  {id:"y3", type:"TEXT_会", category:"text", x:2,y:0, props:new Set()},
  {id:"y4", type:"咖", category:"object", x:5,y:5, props:new Set()},
  {id:"y5", type:"会", category:"object", x:5,y:6, props:new Set()},
];
const rs3 = Game.rules.parse(ents3);
Game.rules.apply(rs3, ents3);
const stillCoffee = ents3.find(e => e.id === "y4");
const stillMeeting = ents3.find(e => e.id === "y5");
console.assert(!stillCoffee && !stillMeeting, "咖啡和会议应该都被消除");
document.body.innerText += "\n✓ CLEAR PASS";
</script>
```

- [ ] **Step 7：提交**

```bash
cd g:/game/ActionGame
git add Prototype01/_build/rules.js Prototype01/_build/test_rules.html
git commit -m "feat(p01): rules.js 规则解析+应用 (PUSH/STOP/WIN/LOSE/OPEN/TRANSFORM/CLEAR)"
```

---

### Task 3D：Agent D —— UI 渲染（ui.js + 样式）

> 可与 Task 3B 并行。D 用 mock state 起步，不依赖 rules.js 真实输出。

**给 Agent D 的 brief：**
> 你的任务是实现游戏 UI 与样式，输出 `g:\game\ActionGame\Prototype01\_build\ui.js`。
> 先读 `_build/CONTRACT.md`（§0.3、§0.6 资源策略）和设计卡 §10、§11、§12。
> 你不需要管引擎/规则/关卡数据。
> 你负责：DOM 渲染、规则栏、悬浮提示、键盘输入捕获、胜负动画。

**Files:**
- Create: `Prototype01/_build/ui.js`
- Create: `Prototype01/_build/test_ui.html`

- [ ] **Step 1：写 ui.js 骨架**

```js
// ui.js
(function() {
  let root = null;
  let gridEl = null, rulesEl = null, hudEl = null;
  let cellSize = 48;

  function mount(rootEl) {
    root = rootEl;
    root.innerHTML = `
      <div class="game-wrap">
        <div class="game-main">
          <div class="hud" id="hud-bar"></div>
          <div class="grid" id="grid"></div>
        </div>
        <aside class="sidebar">
          <h3>当前制度</h3>
          <ul class="rules" id="rules"></ul>
          <div class="hint" id="hint"></div>
          <div class="controls">
            <div>↑↓←→ 或 WASD 移动</div>
            <div>R 重开当前关 · Z 撤销 · N 下一关</div>
          </div>
        </aside>
      </div>
      <div class="overlay" id="overlay" style="display:none"></div>
    `;
    gridEl = root.querySelector("#grid");
    rulesEl = root.querySelector("#rules");
    hudEl = root.querySelector("#hud-bar");
  }

  function render(state) {
    if (!state || !state.entities) return;
    const { width, height, entities, win, lose, levelId } = state;
    // 设网格尺寸
    gridEl.style.setProperty("--cols", width);
    gridEl.style.setProperty("--rows", height);
    gridEl.style.setProperty("--cell", cellSize + "px");

    // 重建 cells
    gridEl.innerHTML = "";
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.style.gridColumn = (x+1);
        cell.style.gridRow = (y+1);
        gridEl.appendChild(cell);
      }
    }
    // 渲染实体
    for (const e of entities) {
      const el = document.createElement("div");
      const a = (window.ASSETS && window.ASSETS[e.type]) || {};
      const isText = e.category === "text";
      el.className = "ent " + (isText ? "tile-text" : "tile-obj");
      if (e.props.has("YOU")) el.classList.add("is-you");
      if (e.props.has("WIN")) el.classList.add("is-win");
      if (e.props.has("LOSE")) el.classList.add("is-lose");
      el.style.gridColumn = (e.x+1);
      el.style.gridRow = (e.y+1);
      if (a.icon) {
        el.innerHTML = `<img src="${a.icon}" alt="${e.type}"/>`;
      } else {
        el.textContent = a.glyph || e.type;
      }
      if (a.color && !isText) el.style.color = a.color;
      // 悬浮提示
      const desc = isText
        ? `字牌：${a.glyph || e.type.replace("TEXT_","")}`
        : (a.desc || e.type);
      el.title = desc;
      gridEl.appendChild(el);
    }

    // HUD
    const lv = state.level || {};
    hudEl.innerHTML = `<strong>工位 ${levelId || "??"}</strong> · ${lv.name || ""}`;

    // 规则栏
    const rules = (window.Game && Game.rules && Game.rules.parse)
      ? Game.rules.parse(entities) : [];
    rulesEl.innerHTML = "";
    if (rules.length === 0) {
      rulesEl.innerHTML = "<li class='empty'>（暂无制度）</li>";
    } else {
      for (const r of rules) {
        const li = document.createElement("li");
        li.textContent = Game.rules.describe(r);
        rulesEl.appendChild(li);
      }
    }

    // 提示
    root.querySelector("#hint").textContent = lv.hint || "";

    // 胜负
    const ov = root.querySelector("#overlay");
    if (win) {
      ov.style.display = "flex";
      ov.innerHTML = `
        <div class="banner banner-win">
          <div class="big">已下班 ✓</div>
          <div class="small">打卡时间：18:29</div>
          <div class="small">按 N 进入下一工位 · R 再玩一次</div>
        </div>`;
    } else if (lose) {
      ov.style.display = "flex";
      ov.innerHTML = `
        <div class="banner banner-lose">
          <div class="big">已自动加班 1 小时</div>
          <div class="small">按 R 重新打卡 · Z 撤销</div>
        </div>`;
    } else {
      ov.style.display = "none";
    }
  }

  function showHint(text) {
    const h = root.querySelector("#hint");
    if (h) h.textContent = text;
  }
  function showWin() { /* 由 render 处理 */ }

  window.Game = window.Game || {};
  window.Game.ui = { mount, render, showHint, showWin };
})();
```

- [ ] **Step 2：写 CSS（放进 test_ui.html，最后会迁到 explore_01.html）**

```html
<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>
:root {
  --bg: #f4f1ea;
  --grid-bg: #e8e3d6;
  --grid-line: rgba(0,0,0,0.08);
  --tile-noun: #fff4c2;
  --tile-verb: #ffd9b3;
  --tile-attr: #c2e8d3;
  --tile-border: rgba(0,0,0,0.12);
  --player: #e74c3c;
  --shadow: 0 2px 4px rgba(0,0,0,0.12);
  --font: "PingFang SC","Microsoft YaHei",sans-serif;
}
body { margin:0; font-family: var(--font); background: var(--bg); color:#222; }
.game-wrap { display:flex; max-width: 1400px; margin: 20px auto; gap: 24px; padding: 0 16px; }
.game-main { flex: 0 0 auto; }
.sidebar { flex: 1; min-width: 280px; background:#fff; padding:18px; border-radius:8px; box-shadow: var(--shadow); }
.sidebar h3 { margin: 0 0 12px; font-size: 16px; }
.rules { list-style:none; padding:0; margin:0 0 16px; }
.rules li { padding:6px 8px; border-left:3px solid #c2e8d3; background:#f8f8f6; margin-bottom:4px; border-radius:4px; font-size:14px; }
.rules li.empty { color:#999; border-color:#ddd; }
.hint { padding: 10px 12px; background: #fff8d4; border-radius:6px; margin-bottom:16px; font-size:14px; }
.controls { font-size:12px; color:#666; line-height:1.6; border-top:1px solid #eee; padding-top:10px; }
.hud { margin-bottom: 10px; font-size: 14px; color: #555; padding: 6px 10px; background:#fff; border-radius:6px; display:inline-block; box-shadow: var(--shadow); }

.grid {
  display: grid;
  grid-template-columns: repeat(var(--cols), var(--cell));
  grid-template-rows: repeat(var(--rows), var(--cell));
  background: var(--grid-bg);
  border-radius: 8px;
  padding: 6px;
  box-shadow: var(--shadow);
  position: relative;
}
.cell {
  border: 1px solid var(--grid-line);
  border-radius: 3px;
}
.ent {
  display: flex; align-items: center; justify-content: center;
  font-size: 28px;
  transition: all 0.12s ease;
  user-select: none;
}
.ent img { width: 80%; height: 80%; object-fit: contain; }
.tile-text {
  background: var(--tile-noun);
  border: 1px solid var(--tile-border);
  border-radius: 4px;
  font-size: 22px;
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0,0,0,0.08);
  margin: 2px;
}
.ent.is-you { color: var(--player); font-weight: bold; transform: scale(1.05); }
.ent.is-win { animation: pulse 1.2s ease-in-out infinite; }
.ent.is-lose { color: #c0392b; }
@keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.08); } }

.overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.55);
  display: flex; align-items: center; justify-content: center;
  z-index: 100;
}
.banner {
  background: #fff; padding: 32px 40px; border-radius: 12px; text-align: center;
  box-shadow: 0 12px 40px rgba(0,0,0,0.3);
}
.banner .big { font-size: 28px; font-weight: bold; margin-bottom: 12px; }
.banner .small { font-size: 14px; color: #666; margin: 4px 0; }
.banner-win .big { color: #27ae60; }
.banner-lose .big { color: #c0392b; }
</style></head>
<body>
<div id="app"></div>
<script src="assets.js"></script>
<script src="rules.js"></script>
<script src="ui.js"></script>
<script>
// mock state
const mockEntities = [
  {id:"a",type:"TEXT_人",category:"text",x:0,y:0,props:new Set(["PUSH"])},
  {id:"b",type:"TEXT_可",category:"text",x:1,y:0,props:new Set(["PUSH"])},
  {id:"c",type:"TEXT_推",category:"text",x:2,y:0,props:new Set(["PUSH"])},
  {id:"d",type:"人",category:"object",x:2,y:3,props:new Set(["YOU","PUSH"])},
  {id:"e",type:"梯",category:"object",x:5,y:3,props:new Set(["WIN"])},
];
const mockState = {
  width: 8, height: 5,
  entities: mockEntities,
  win: false, lose: false,
  levelId: "00", level: {name:"UI test", hint:"测试 UI 渲染"},
};
Game.ui.mount(document.getElementById("app"));
Game.ui.render(mockState);
</script></body></html>
```

浏览器打开看效果。应该看到：
- 8x5 网格
- 顶行三个黄色字牌「人 可 推」
- 玩家「人」红色高亮
- 终点「梯」脉冲动画
- 右侧规则栏显示「人 可 推 —— 打工人可被推动」

- [ ] **Step 3：测胜利与失败 overlay**

修改 test_ui.html：把 mockState.win = true，刷新看通关弹窗。再把 lose = true，看加班弹窗。

- [ ] **Step 4：提交**

```bash
cd g:/game/ActionGame
git add Prototype01/_build/ui.js Prototype01/_build/test_ui.html
git commit -m "feat(p01): ui.js 渲染网格/规则栏/悬浮提示/胜负动画"
```

---

## 4. 集成：把 4 个模块 inline 进 explore_01.html

### Task 4：集成与端到端联调

**Files:**
- Modify: `Prototype01/explore_01.html`

- [ ] **Step 1：清空 explore_01.html 的 TODO 区域，替换为完整骨架**

把 [explore_01.html](explore_01.html) 完全重写为：

```html
<!--
================================================================================
 文件: Prototype01/explore_01.html
 用途: Prototype01《准点下班》的可玩实现。
 输入: prototype01_DesignCard.md（设计契约）
 输出: 浏览器双击可玩
================================================================================
-->
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>准点下班 —— Prototype 01</title>
  <style>
    /* === 把 _build/test_ui.html 里的全部 CSS 复制到这里 === */
  </style>
</head>
<body>
<div id="app"></div>
<div id="boot" style="padding:24px;font-family:sans-serif">加载中...</div>

<script>
/* ============================================================
   assets.js（_build/assets.js 全文）
   ============================================================ */
// === 这里 inline assets.js 全文 ===

/* ============================================================
   engine.js
   ============================================================ */
// === inline engine.js 全文 ===

/* ============================================================
   rules.js
   ============================================================ */
// === inline rules.js 全文 ===

/* ============================================================
   levels.js
   ============================================================ */
// === inline levels.js 全文 ===

/* ============================================================
   ui.js
   ============================================================ */
// === inline ui.js 全文 ===

/* ============================================================
   主控：关卡管理 + 输入 + QA hooks
   ============================================================ */
(function() {
  let currentIdx = 0;
  function loadByIdx(idx) {
    const lv = Game.levels.list[idx];
    if (!lv) return;
    currentIdx = idx;
    Game.engine.init(lv);
    Game.engine.onAfterStep = () => {
      const state = Game.engine.getState();
      state.level = lv;
      Game.ui.render(state);
      // 自动进下关
      if (state.win) {
        // 等用户按 N
      }
    };
    Game.ui.render({
      width: lv.width, height: lv.height,
      entities: Game.engine.getState().entities,
      win: false, lose: false,
      levelId: lv.id, level: lv,
    });
  }
  function nextLevel() {
    if (currentIdx + 1 < Game.levels.list.length) loadByIdx(currentIdx + 1);
  }

  // 输入
  const KEY_MAP = {
    "ArrowUp":"up","ArrowDown":"down","ArrowLeft":"left","ArrowRight":"right",
    "w":"up","s":"down","a":"left","d":"right",
    "W":"up","S":"down","A":"left","D":"right",
  };
  document.addEventListener("keydown", (ev) => {
    const dir = KEY_MAP[ev.key];
    if (dir) { Game.engine.movePlayer(dir); ev.preventDefault(); return; }
    if (ev.key === "r" || ev.key === "R") Game.engine.reset();
    if (ev.key === "z" || ev.key === "Z") Game.engine.undo();
    if (ev.key === "n" || ev.key === "N") nextLevel();
  });

  // 启动
  window.addEventListener("load", () => {
    document.getElementById("boot").style.display = "none";
    Game.ui.mount(document.getElementById("app"));
    const params = new URLSearchParams(location.search);
    const startId = params.get("level") || "01";
    const idx = Game.levels.list.findIndex(l => l.id === startId);
    loadByIdx(idx >= 0 ? idx : 0);
  });

  // === QA Hooks ===
  window.__game = {
    reset() { Game.engine.reset(); },
    step(input) {
      // input: {dir: "up"|"down"|"left"|"right"} | "reset" | "undo" | "next"
      if (typeof input === "string") {
        if (input === "reset") return Game.engine.reset();
        if (input === "undo") return Game.engine.undo();
        if (input === "next") return nextLevel();
      }
      if (input && input.dir) Game.engine.movePlayer(input.dir);
    },
    getState() {
      const s = Game.engine.getState();
      return {
        levelId: s.levelId,
        width: s.width, height: s.height,
        entities: s.entities.map(e => ({
          type: e.type, x: e.x, y: e.y, props: [...e.props]
        })),
      };
    },
    isWin() { return Game.engine.getState().win; },
    isLose() { return Game.engine.getState().lose; },
    loadLevel(id) {
      const idx = Game.levels.list.findIndex(l => l.id === id);
      if (idx >= 0) loadByIdx(idx);
    },
    listLevels() { return Game.levels.list.map(l => l.id); },
  };
})();
</script>
</body>
</html>
```

- [ ] **Step 2：实际把 5 个 .js 文件内容 inline 进上面的占位**

按顺序粘贴 `_build/assets.js`、`engine.js`、`rules.js`、`levels.js`、`ui.js` 的 IIFE 全文，替换对应注释占位。CSS 也从 `test_ui.html` 的 `<style>` 全部复制进 `<head>`。

- [ ] **Step 3：浏览器双击 explore_01.html，玩第 1 关验证集成成功**

预期：
- 看到 8×7 网格、字牌、人、门、梯
- 方向键移动、推动字牌、撞墙
- 拼出「卡 开 门」后人能走过门、踩梯通关、弹"已下班"
- R 重开、Z 撤销、N 下一关

- [ ] **Step 4：URL 参数 ?level=03 跳关测试**

逐关跳测：01-20 都能加载、不报错、显示合理。

- [ ] **Step 5：提交**

```bash
cd g:/game/ActionGame
git add Prototype01/explore_01.html
git commit -m "feat(p01): inline 4 模块完成 explore_01.html 端到端集成"
```

---

## 5. QA 脚本（Claude.md §3 三档 Bot）

### Task 5：实现 explore_01.qa.js

**Files:**
- Modify: `Prototype01/explore_01.qa.js`
- Modify: `Prototype01/Feedback_log_02.json`

- [ ] **Step 1：实现 reachabilityBot（可达性）**

对每个关卡，用 BFS 找一条玩家可执行的动作序列，能从初始态到达 win=true。**这里 BFS 状态空间是整个 entities 快照**（玩家位置+字牌位置），所以要限制深度（如 ≤ 30 步）。

```js
async function reachabilityBot() {
  const results = [];
  const levelIds = window.__game.listLevels();
  for (const id of levelIds) {
    window.__game.loadLevel(id);
    const found = bfsToWin(30); // 深度 30
    results.push({ id, reachable: found });
  }
  const allOk = results.every(r => r.reachable);
  return {
    pass: allOk,
    note: results.filter(r => !r.reachable).map(r => `关 ${r.id} 不可达`).join("; ") || "all reachable",
  };
}

function bfsToWin(maxDepth) {
  const dirs = ["up","down","left","right"];
  const seen = new Set();
  function snap() {
    const s = window.__game.getState();
    return s.entities.map(e => `${e.type}@${e.x},${e.y}`).sort().join("|");
  }
  const queue = [[]];
  while (queue.length > 0) {
    const path = queue.shift();
    window.__game.reset();
    for (const d of path) window.__game.step({dir:d});
    if (window.__game.isWin()) return true;
    if (path.length >= maxDepth) continue;
    const key = snap() + "@" + path.length;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const d of dirs) queue.push([...path, d]);
    if (seen.size > 50000) break; // 防爆炸
  }
  return false;
}
```

- [ ] **Step 2：实现 difficultyBot（难易度）**

对每关，用 reachabilityBot 找到最短路径，乘以平均按键时间（如 0.5 秒/步）估算时长。设计卡 §16 要求"全 Demo 12-20 分钟"，每关 30-90 秒。

```js
async function difficultyBot() {
  const levelIds = window.__game.listLevels();
  const perLevel = [];
  let totalSec = 0;
  for (const id of levelIds) {
    window.__game.loadLevel(id);
    const steps = bfsShortestSteps(30);
    if (steps === null) {
      perLevel.push({ id, steps: null, sec: null });
      continue;
    }
    const sec = steps * 0.6; // 假设每步 0.6 秒
    perLevel.push({ id, steps, sec });
    totalSec += sec;
  }
  const allInRange = perLevel.every(p => p.sec !== null && p.sec >= 5 && p.sec <= 120);
  return {
    pass: allInRange && totalSec <= 20 * 60,
    timeSec: totalSec,
    note: perLevel.map(p => `${p.id}:${p.sec===null?'?':p.sec.toFixed(0)+'s'}`).join(" "),
  };
}

function bfsShortestSteps(maxDepth) {
  // 复用 bfsToWin 的 BFS，记录到达 win 的路径长度
  const dirs = ["up","down","left","right"];
  const seen = new Set();
  const queue = [[]];
  function snap() {
    const s = window.__game.getState();
    return s.entities.map(e => `${e.type}@${e.x},${e.y}`).sort().join("|");
  }
  while (queue.length > 0) {
    const path = queue.shift();
    window.__game.reset();
    for (const d of path) window.__game.step({dir:d});
    if (window.__game.isWin()) return path.length;
    if (path.length >= maxDepth) continue;
    const key = snap() + "@" + path.length;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const d of dirs) queue.push([...path, d]);
    if (seen.size > 50000) break;
  }
  return null;
}
```

- [ ] **Step 3：实现 strategyBot（反向判定）**

设计卡的"核心动词"包括：移动、推动、改写、利用。**最关键的反向测试**：禁用"推动字牌"（只允许移动对象/不推任何字牌），看能否通关。

```js
async function strategyBot() {
  // 反向：笨 bot 只移动，不主动推字牌 → 不能赢才 PASS
  const levelIds = window.__game.listLevels();
  const trivialWins = [];
  for (const id of levelIds) {
    window.__game.loadLevel(id);
    // 尝试所有方向直线走 max 步，看能不能 isWin
    const won = dumbWalkCanWin(20);
    if (won) trivialWins.push(id);
  }
  // 设计卡 §16 要求至少 16 关必须改写规则才能通关
  // 即：≥16 关 strategy bot 不能赢
  const failCount = trivialWins.length;
  const pass = failCount <= (levelIds.length - 16);
  return {
    pass,
    note: failCount === 0
      ? "所有关都需要改写规则，策略性达标"
      : `${failCount} 关笨 bot 能直接通关：${trivialWins.join(",")}`,
  };
}

function dumbWalkCanWin(maxSteps) {
  // 笨 bot：只朝梯走，遇到字牌不主动推
  // 简化：尝试 4 方向各走 maxSteps 步，只要任一序列能 win 就算笨 bot 赢了
  const dirs = ["up","down","left","right"];
  for (const d of dirs) {
    window.__game.reset();
    for (let i = 0; i < maxSteps; i++) {
      window.__game.step({dir:d});
      if (window.__game.isWin()) return true;
    }
  }
  // 再尝试朝梯子的方向走
  window.__game.reset();
  const s = window.__game.getState();
  const player = s.entities.find(e => e.props.includes("YOU"));
  const exit = s.entities.find(e => e.props.includes("WIN"));
  if (!player || !exit) return false;
  for (let i = 0; i < maxSteps; i++) {
    const p = window.__game.getState().entities.find(e => e.props.includes("YOU"));
    if (!p) return false;
    const e = window.__game.getState().entities.find(x => x.props.includes("WIN"));
    if (!e) return false;
    const dx = e.x - p.x, dy = e.y - p.y;
    let dir;
    if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? "right" : "left";
    else dir = dy > 0 ? "down" : "up";
    window.__game.step({dir});
    if (window.__game.isWin()) return true;
  }
  return false;
}
```

- [ ] **Step 4：runQA 串起来 + 写 Feedback_log_02.json**

整合到模板里：

```js
async function runQA() {
  const results = {
    prototype: "01",
    timestamp: new Date().toISOString(),
    bots: {
      reachability: await reachabilityBot(),
      difficulty:   await difficultyBot(),
      strategy:     await strategyBot(),
    },
  };
  results.verdict = computeVerdict(results.bots);
  console.log(JSON.stringify(results, null, 2));
  // 浏览器环境：触发 download
  try {
    const blob = new Blob([JSON.stringify(results, null, 2)],
      {type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Feedback_log_02_" + Date.now() + ".json";
    a.click();
  } catch(e) {}
  return results;
}

function computeVerdict(bots) {
  const all = [bots.reachability.pass, bots.difficulty.pass, bots.strategy.pass];
  if (all.includes(false)) return "FAIL";
  if (all.includes(null))  return "INCOMPLETE";
  return "PASS";
}

if (typeof window !== "undefined") window.__runQA = runQA;
```

- [ ] **Step 5：在 explore_01.html 末尾加载 qa.js（仅 ?qa=1 时）**

```js
// 在 explore_01.html 主控 IIFE 内
if (new URLSearchParams(location.search).get("qa") === "1") {
  const s = document.createElement("script");
  s.src = "./explore_01.qa.js";
  s.onload = () => setTimeout(() => window.__runQA(), 500);
  document.body.appendChild(s);
}
```

- [ ] **Step 6：跑 QA 验证**

浏览器打开 `explore_01.html?qa=1`，等 30-90 秒（BFS 不快），下载到 Feedback_log_02_xxx.json。打开看 verdict 字段。

- [ ] **Step 7：提交**

```bash
cd g:/game/ActionGame
git add Prototype01/explore_01.qa.js Prototype01/explore_01.html
git commit -m "feat(p01): explore_01.qa.js 三档 Bot 实现"
```

---

## 6. 关卡可解性闭环

### Task 6：根据 QA 结果调关

> 如果 reachabilityBot 报某关不可达，回 levels.js 改字牌位置。
> 如果 strategyBot 报多于 4 关笨 bot 能赢，说明前几关教学关本来就允许走路通关（02、03 之前），符合预期；超出则改设计。

- [ ] **Step 1：跑一次 QA，看哪关挂**
- [ ] **Step 2：手工玩失败关，确认 BFS 是否真的无解还是搜索深度不够**
- [ ] **Step 3：必要时调字牌位置，或扩大 BFS maxDepth 到 40**
- [ ] **Step 4：重跑 QA 直到 verdict PASS**
- [ ] **Step 5：提交**

---

## 7. 收尾：复盘 + 资源占位

### Task 7：写复盘并准备素材接入位

**Files:**
- Create: `ProjectMemory/explore_01_Postmortem.md`
- Verify: `Prototype01/explore_01.html` 中的 ASSETS 配置可换 icon

- [ ] **Step 1：用户后期给 icon 后的替换流程**

文档化（写进复盘）：用户提供 png 后，只需在 `explore_01.html` 内的 `window.ASSETS` 对象里把对应 type 的 `icon: null` 改成 `icon: "data:image/png;base64,..."` 或本地路径。无需改任何其他代码。

- [ ] **Step 2：写 `ProjectMemory/explore_01_Postmortem.md`**

按 [Claude.md](../Claude.md) §2 第 4 步要求，沉淀这一轮学到了什么。

参考章节：
- 假设是什么 / 实际跑通了什么
- QA 三档结果（贴 verdict）
- 工程上学到什么（"4 模块并行 inline 单文件" 的 pattern）
- 能不能沉淀到 `ProjectMemory/General/building_blocks.md`

- [ ] **Step 3：删除 `_build/` 临时目录**

```bash
rm -rf g:/game/ActionGame/Prototype01/_build
```

- [ ] **Step 4：最终提交**

```bash
cd g:/game/ActionGame
git add ProjectMemory/explore_01_Postmortem.md
git rm -r Prototype01/_build
git commit -m "feat(p01): 完成《准点下班》Prototype 01 全流程"
```

---

## 8. 时间预算（24h DDL）

| 阶段 | 任务 | 预算 |
|---|---|---|
| 1 | Task 1 脚手架 | 30 min |
| 2 | **并行**: Task 2A engine + Task 2C levels(01-10) | 90 min |
| 3 | **并行**: Task 3B rules + Task 3D ui | 90 min |
| 4 | Task 4 集成 | 60 min |
| 5 | Task 2C 剩余关卡 11-20 | 60 min |
| 6 | Task 5 QA | 60 min |
| 7 | Task 6 调关 | 90 min |
| 8 | Task 7 收尾 + PV 录制 + 封面图 | 120 min |
| **总** | | **~ 10 小时** |

**保底**：如果时间紧，第 5 步可只保留 10 关。设计卡已经预设了"先 01-10 可玩、再 11-20"的优先级。

---

## 9. 关键风险与对策

| 风险 | 对策 |
|---|---|
| 4 模块接口对不齐 | §0.3 是契约，所有 agent 第一件事都读 CONTRACT.md |
| inline 时函数命名冲突 | 所有模块用 IIFE 封装，只通过 `Game.xxx` 暴露 |
| OPEN 语义复杂（X 开 Y） | 首版用 KEY_FOR_Y 标记 + 相邻 PASSABLE 简化 |
| TRANSFORM/CLEAR 实体删除导致 id 失效 | id 是字符串非引用，删除前重收集 |
| BFS 状态爆炸 | maxDepth 30、seen 上限 50000 |
| 字牌可推过界 | engine.tryPush 已检查 inBounds |
| 14 关多属性冲突 | props 是 Set，多属性同时存在不冲突 |

---

## 10. 自检（已完成）

- ✅ 接口契约 §0.3 中所有方法在 Task 中都有实现
- ✅ 实体数据结构 §0.4 在 engine/rules/levels 三处一致
- ✅ ASSETS 表 §0.6 在 assets.js + ui.js + 后期换皮三处一致
- ✅ 20 关数据每关都有 entities 和 hint
- ✅ QA 三档全部对应到 Task 5 Step 1-3
- ✅ 每个 Task 都有"提交"步骤
- ✅ 无 TODO / TBD / "类似 Task N"占位符
- ✅ 时间预算 < 24h
