# CONTRACT —— 所有 Agent 第一件事必须读

> 这是 Prototype01《准点下班》4 模块并行开发的共享圣经。
> 任何模块对外暴露的接口、数据结构、命名都必须严格遵守本文档。
> 修改本契约会影响其他 agent 已写的代码，请勿擅自变更。

## 1. 总体架构

```
window.Game = {
  engine: { init, movePlayer, reset, undo, getState, onAfterStep },
  rules:  { parse, apply, describe },
  levels: { list, get, validate },
  ui:     { mount, render, showHint, showWin },
}
window.ASSETS = { /* 资源映射表 */ }
window.WORD_TABLE = { nouns, verbs, attrs }
```

四模块通过 `window.Game.xxx` 通信，依赖关系：

```
engine ──> 用 rules.parse + rules.apply 在每次移动后重算
rules  ──> 读 entities，修改 entity.props
ui     ──> 读 engine.getState()，调 rules.describe 渲染规则栏
levels ──> 纯数据，被 engine.init 消费
```

## 2. Entity 数据结构（核心契约）

```js
{
  id: "e_001",                       // 唯一 string id（engine 内部分配）
  type: "人" | "门" | "TEXT_可" | ..., // 实体类型
  category: "object" | "text",       // "text" 表示这是字牌
  x: 3, y: 5,                        // 网格坐标，左上 (0,0)
  props: new Set(),                  // 由 rules.apply 写入
                                     // 可能值: "YOU","PUSH","STOP","WIN","LOSE","PASSABLE","KEY_FOR_X"
}
```

**关键约定：**
- 字牌也是实体，type 用 `TEXT_X` 前缀（X 是一字符号）
- `props` 是 Set，多属性可共存（解决"门可推+门禁行"并存）
- 每帧 rules.apply 先 clear props 再重算
- 字牌默认有 PUSH（玩家总能推字牌）

## 3. Level 数据结构

```js
{
  id: "01",                          // 关卡 id，两位数字符串
  name: "迟到的闸机",                  // 显示名
  hint: "把「卡 开 门」拼成一行",       // 提示文案
  width: 9, height: 7,               // 网格尺寸
  entities: [                        // 初始实体列表（无 id，由 engine 分配）
    {type:"人", x:1, y:2},
    {type:"门", x:5, y:2},
    {type:"TEXT_卡", x:2, y:4},
    // ...
  ],
}
```

## 4. engine.js 接口

```js
window.Game.engine = {
  init(levelData),     // 加载关卡数据，初始化网格状态。调用 rules.apply 后触发 onAfterStep
  movePlayer(dir),     // dir: "up"|"down"|"left"|"right"。处理推动+撞墙+胜负。完成后触发 onAfterStep
  reset(),             // 重置到当前关卡起点
  undo(),              // 撤销一步（基于 history 栈，每次 move 前 snapshot）
  getState(),          // 返回 {width,height,entities,win,lose,levelId}
                       // 注意 entities 是引用，不是拷贝；外部不应修改
  onAfterStep: null,   // 钩子，主控/UI 设置，每次 init/move/reset/undo 后被调用
}
```

## 5. rules.js 接口

```js
window.Game.rules = {
  parse(entities),     // 扫描 entities，返回 [{subject, verb, target, effect, payload?, dir}, ...]
  apply(rules, entities), // 应用规则到实体 props（原地修改）。会先 clear props 再写入
  describe(rule),      // 返回 "门 禁 行 —— 门禁阻挡通行" 这种文案
}
```

**规则解析规则：**
- 横向：(x,y) + (x+1,y) + (x+2,y) 三连字牌
- 纵向：(x,y) + (x,y+1) + (x,y+2) 三连字牌
- 第1位必须是 NOUN 字牌（人/门/卡/...）
- 第2位必须是 VERB 字牌（可/禁/为/开/化/克）
- 第3位是 ATTR 字牌（推/行/归/陷）或 NOUN 字牌（开/化/克 的目标）
- 去重：同 subject/verb/target 只保留一条

**效果映射：**

| verb + target | effect | 行为 |
|---|---|---|
| 可 + 推 | PUSH | 主体可被玩家推动 |
| 禁 + 行 | STOP | 主体阻挡通行 |
| 为 + 归 | WIN | 玩家踩到主体获胜 |
| 为 + 陷 | LOSE | 玩家踩到主体失败 |
| 开 + Y(noun) | OPEN | 主体接触 Y 时让 Y 可穿过（PASSABLE）|
| 化 + Y(noun) | TRANSFORM | 主体变成 Y |
| 克 + Y(noun) | CLEAR | 主体与 Y 相邻时双方消除 |

## 6. levels.js 接口

```js
window.Game.levels = {
  list,                // [levelData, ...] 长度 20
  get(id),             // 按 id 查找
  validate(lv),        // 返回 {ok: bool, errors: [...]}
}
```

## 7. ui.js 接口

```js
window.Game.ui = {
  mount(rootEl),       // 挂载到指定容器（root 内部生成 DOM 骨架）
  render(state),       // 根据 state 重渲染（state 来自 engine.getState() + 主控注入 level）
  showHint(text),      // 显示提示
  showWin(),           // 显示通关动画（也由 render 自动处理）
}
```

`render` 收到的 state 形态：

```js
{
  width, height, entities,
  win, lose, levelId,
  level: { name, hint, ... }  // 主控注入
}
```

## 8. 资源映射 ASSETS

```js
window.ASSETS["人"] = {
  glyph: "🧑‍💼",      // 显示文字/emoji（fallback）
  icon: null,           // 后期换皮：填 "./assets/x.png" 或 base64
  color: "#e74c3c",
  desc: "打工人（你）",
}
window.ASSETS["TEXT_可"] = {
  glyph: "可",
  style: "tile-text-verb",
}
```

UI 渲染时优先用 `icon`，没有则用 `glyph`。

## 9. 词表（不可扩展，扩展需先改契约）

```js
window.WORD_TABLE = {
  nouns: ["人","门","卡","梯","墙","会","管","红","单","咖","章","钟","板","灯"],
  verbs: ["可","禁","为","开","化","克"],
  attrs: ["推","行","归","陷"],
}
```

## 10. 文件命名

- `_build/engine.js` (Agent A)
- `_build/rules.js` (Agent B)
- `_build/levels.js` (Agent C)
- `_build/ui.js` (Agent D)
- `_build/assets.js` (Task 1)
- 每个模块用 IIFE 封装：`(function(){ ... })()`
- 只通过 `window.Game.xxx` / `window.ASSETS` / `window.WORD_TABLE` 暴露
- 不污染全局，不互相 import

## 11. 集成顺序

最终 inline 进 `explore_01.html` 时按此顺序：

```
1. assets.js   （定义 ASSETS、WORD_TABLE）
2. engine.js   （读 rules, 但启动时 rules 可能没就绪，用 if (Game.rules) 守护）
3. rules.js    （依赖 ASSETS）
4. levels.js   （独立）
5. ui.js       （依赖 ASSETS + rules.describe）
6. 主控        （依赖以上全部）
```
