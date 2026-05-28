/*
================================================================================
 文件: Prototype01/explore_01.qa.js
 用途: Prototype01 的 QA 验证脚本。三档 Bot 验证（可达性 / 难易度 / 策略性）。
 输入: explore_01.html 的 window.__game hooks; prototype01_DesignCard.md 的核心动词
 输出: 控制台 + Feedback_log_02.json 追加 entry
 何时被读写:
   - 读: 在 explore_01.html 旁加载执行
   - 写: 关卡机制变化时 / QA 标准升级时
 关联文件:
   - 上游: explore_01.html, prototype01_DesignCard.md
   - 下游: Feedback_log_02.json
 状态: 空壳，等开做时填（结构同 Prototype_Template/explore_XX.qa.js）
================================================================================
*/

// TODO: 见 Prototype_Template/explore_XX.qa.js
async function runQA() {
  return { prototype: '01', verdict: 'INCOMPLETE', note: 'TODO' };
}

if (typeof window !== 'undefined') {
  window.__runQA = runQA;
}
