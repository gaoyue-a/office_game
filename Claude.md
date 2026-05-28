<!--
================================================================================
 文件: Claude.md
 用途: 项目主约束文档。所有协作者（包括 LLM）在介入本项目前必须先读这份文件，
       它定义了项目目标、工作流、QA 分级验证规则、文件目录约定。
 输入: 无（这是源头文档，由人类维护）
 输出: 约束所有原型的产出方式、QA 通过标准、复盘格式
 何时被读写:
   - 读: 每次新会话开始 / 每个新原型立项前 / QA Bot 编写前
   - 写: 项目方向调整、QA 标准升级、目录约定变更时（人类手动更新）
 关联文件:
   - 下游约束所有 Prototype*/、ProjectMemory/、ExternalTheory/、SampleProject/
   - 与 ProjectMemory/General/ 双向呼应（通用理论沉淀回这里时同步更新）
================================================================================
-->

# ActionGame —— 项目主约束文档

> 这是项目的"宪法"。所有原型、所有 QA、所有复盘都必须服从下面的规则。
> 修改本文件需谨慎，等同于修改项目方向。

---

## 1. 项目目标

> （TODO: 由人类填写。例如："验证 LLM 能否做出好玩的赛道型动作游戏"。）

**核心问题**: LLM 能做出好玩的游戏吗？

**当前 Stage**: STAGE 01 —— 赛道型动作游戏

---

## 2. 工作流（原型循环）

每个原型走完整的 4 步循环：

1. **Design**: 写 `prototypeXX_DesignCard.md` —— 这一轮要验证什么核心玩法假设
2. **Build**: 实现 `explore_XX.html` —— 可玩的最小原型
3. **QA**: 跑 `explore_XX.qa.js` —— 三档 Bot 验证（见第 3 节）
4. **Postmortem**: 写 `ProjectMemory/explore_XX_Postmortem.md` —— 这轮学到了什么，能不能沉淀成 General/ 里的通用积木

> 任何一步缺席都不算完成一个原型。

---

## 3. QA 的分级验证 ⭐

QA 由三个 Bot 组成，分别验证三个维度：

### 3.1 可达性 Bot（Reachability）

- **问题**: 知道关卡 Layout 的 bot 能否物理上到达终点？
- **PASS**: 能到达
- **FAIL**: 不能到达 → 说明赛道有不可通过的阻塞，关卡设计有 bug

### 3.2 难易度 Bot（Difficulty）

- **问题**: 默认角色 bot 通关时间 ≤ 120 秒？
- **PASS**: ≤ 120 秒
- **FAIL**: > 120 秒 → 说明关卡难度不合理（太慢/卡住/路径过长）

### 3.3 策略性 Bot（Strategy / Anti-Trivial）

- **问题**: 默认 bot **纯直线前进**（不使用核心动词 1 / 不使用核心动词 2 / 不变道），能否通关？
- **PASS**: 不能通关 → 关卡确实需要核心机制，策略性达标 ✅
- **FAIL**: 能通关 → 说明赛道不需要核心机制即可通关，策略性不足 ❌

> 这一档是**反向判定**：笨 bot 能赢就是 FAIL。

### 3.4 QA 判定原则（重要）

> **PASS / FAIL 只绑定在不需要智商的测试上**（可达性、机制必要性、机制可用性）。
>
> 涉及策略质量的 bot（如贪心策略、最优得分）**只输出参考数据，不作为 PASS/FAIL 判定依据**——
> 笨 bot FAIL 不能错杀好玩法。

换句话说：
- ✅ 可以判 FAIL 的：物理走不通、时长超标、笨策略竟然能赢
- ❌ 不能判 FAIL 的：bot 玩得不够聪明、bot 没拿满分、bot 没找到最优解

---

## 4. 文件目录约定

```
ActionGame/
├── Claude.md                  # 本文件，主约束
├── SampleProject/             # 参考样例（学习用，不参与原型循环）
├── Prototype_Template/        # 原型模板，新原型从这里复制
├── PrototypeXX/               # 单个原型实例（XX = 01, 02, ...）
├── ExternalTheory/            # 给响应式 LLM 的外部 trigger（RLD 等）
└── ProjectMemory/             # 项目记忆
    ├── explore_XX_Postmortem.md   # 每个原型的复盘
    └── General/                   # 跨原型沉淀的通用理论
        ├── defineFun/             # "什么是好玩"理论
        ├── suggestion/            # 协作偏好
        ├── building_blocks.md     # 可复用机制积木
        └── todo.md                # 待办
```

### 命名规则

- 原型编号两位数补零：`Prototype01`, `Prototype02`, ..., `Prototype10`
- 原型内文件统一前缀：`prototypeXX_*` 或 `explore_XX*`
- 复盘文件：`explore_XX_Postmortem.md`（与原型编号对应）

### 新原型流程

1. 复制 `Prototype_Template/` → `PrototypeXX/`
2. 把所有文件名里的 `XX` / `Template` 替换成实际编号
3. 走第 2 节的 4 步工作流

---

## 5. ExternalTheory 的角色

`ExternalTheory/` 存放给响应式 LLM 的"外部 trigger"——
即不属于本项目原创、但需要 LLM 在恰当时机调用的外部理论（如 RLD）。

> 与 `ProjectMemory/General/` 的区别：
> - `ExternalTheory/` = 别人的理论（外部输入）
> - `ProjectMemory/General/` = 我们自己沉淀的理论（内部输出）

---

## 6. 元规则

- 本文件即"宪法"，原型实现与 Claude.md 冲突时，**以 Claude.md 为准**
- 发现 Claude.md 里的规则不合理 → 先改 Claude.md，再改实现
- 复盘里发现的通用规律 → 沉淀到 `ProjectMemory/General/`，不直接塞进 Claude.md（避免膨胀）
