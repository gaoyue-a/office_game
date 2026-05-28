/*
================================================================================
 文件: Prototype_Template/explore_XX.qa.js
 用途: 原型的 QA 验证脚本。跑三档 Bot（可达性 / 难易度 / 策略性），
       输出 PASS/FAIL 结果到 Feedback_log_XX.json。
 输入:
   - explore_XX.html 暴露的 window.__game hooks
   - prototypeXX_DesignCard.md 里的"核心动词"列表（用于策略性 Bot 禁用）
 输出:
   - 控制台打印每个 Bot 的 PASS/FAIL
   - 落盘到 Feedback_log_XX.json（结构化结果）
 何时被读写:
   - 读: 在 explore_XX.html 旁边以 headless 模式被加载执行
   - 写: 实现关卡机制变化后；QA 标准升级后（一般跟着 Claude.md §3 走）
 关联文件:
   - 上游: explore_XX.html（被驱动方）, prototypeXX_DesignCard.md（取核心动词）
   - 下游: Feedback_log_XX.json（写入结果）
 三档 Bot 速查（详见 Claude.md §3）:
   - reachabilityBot: 知道 Layout 的最优路径 bot，能不能到终点 → 不能就 FAIL
   - difficultyBot:   默认能力 bot 通关 ≤ 120s → 超时就 FAIL
   - strategyBot:     "笨 bot"（不用核心动词、不变道）→ 它能赢就 FAIL（反向判定）
 重要原则（Claude.md §3.4）:
   - PASS/FAIL 只绑定在不需要智商的测试上
   - 涉及策略质量的 bot 只输出参考数据，不作为 PASS/FAIL
================================================================================
*/

// ============================================================
// 入口：跑完三档 Bot，汇总写入 Feedback_log_XX.json
// ============================================================
async function runQA() {
  const results = {
    prototype: 'XX',                  // TODO: 替换为实际编号
    timestamp: new Date().toISOString(),
    bots: {
      reachability: await reachabilityBot(),
      difficulty:   await difficultyBot(),
      strategy:     await strategyBot(),
    },
  };
  results.verdict = computeVerdict(results.bots);
  // TODO: 写入 Feedback_log_XX.json（浏览器环境用下载/Node 环境用 fs）
  console.log(JSON.stringify(results, null, 2));
  return results;
}

// ============================================================
// Bot 1: 可达性 —— 知道 Layout 的"上帝 bot"能不能到终点
// PASS = 能到达；FAIL = 物理走不通
// ============================================================
async function reachabilityBot() {
  // TODO: 实现一个使用最优路径的 bot，看能否 isWin()
  return { pass: null, note: 'TODO' };
}

// ============================================================
// Bot 2: 难易度 —— 默认能力 bot 通关时间是否 ≤ 120s
// PASS = ≤ 120s；FAIL = 超时
// ============================================================
async function difficultyBot() {
  // TODO: 实现一个"普通玩家水平"的 bot，统计通关帧数 / 时间
  return { pass: null, timeSec: null, note: 'TODO' };
}

// ============================================================
// Bot 3: 策略性 —— 笨 bot（禁用核心动词、不变道）能否通关
// PASS = 笨 bot 不能通关（说明赛道需要核心机制）
// FAIL = 笨 bot 能通关（说明赛道不需要核心机制即可过，策略性不足）
// 注意：这是反向判定！
// ============================================================
async function strategyBot() {
  // TODO: 从 DesignCard 里读"核心动词"，禁用之；让 bot 纯直线前进
  // 若 isWin() === true → 此 Bot FAIL（设计有问题）
  return { pass: null, note: 'TODO' };
}

// ============================================================
// 汇总判定
// 只有三档全 PASS 才算原型 QA 通过
// ============================================================
function computeVerdict(bots) {
  const all = [bots.reachability.pass, bots.difficulty.pass, bots.strategy.pass];
  if (all.includes(false)) return 'FAIL';
  if (all.includes(null))  return 'INCOMPLETE';
  return 'PASS';
}

// 自动执行（也允许外部手动调用 runQA）
if (typeof window !== 'undefined') {
  window.__runQA = runQA;
}
