// ================================================================
// rules.js - 规则解析与应用
// 负责扫描 entities 找出三连规则，并将规则效果写入实体的 props。
// 暴露 window.Game.rules = { parse, apply, describe }
// ================================================================
(function () {
  const NOUNS = window.WORD_TABLE.nouns;
  const VERBS = window.WORD_TABLE.verbs;
  const ATTRS = window.WORD_TABLE.attrs;

  function stripText(type) {
    return type && type.startsWith("TEXT_") ? type.slice(5) : null;
  }
  function wordOf(entity) {
    return entity.category === "text" ? stripText(entity.type) : null;
  }
  function isNoun(w) { return NOUNS.includes(w); }
  function isVerb(w) { return VERBS.includes(w); }
  function isAttr(w) { return ATTRS.includes(w); }

  // verb + target → 效果（含 payload）
  function resolveEffect(verb, target) {
    if (verb === "可" && target === "推") return { effect: "PUSH" };
    if (verb === "禁" && target === "行") return { effect: "STOP" };
    if (verb === "为" && target === "归") return { effect: "WIN" };
    if (verb === "为" && target === "陷") return { effect: "LOSE" };
    if (verb === "开" && isNoun(target))  return { effect: "OPEN", payload: target };
    if (verb === "化" && isNoun(target))  return { effect: "TRANSFORM", payload: target };
    if (verb === "克" && isNoun(target))  return { effect: "CLEAR", payload: target };
    return null;
  }

  // ----------------------------------------------------------------
  // parse: 扫描实体，找出所有横向/纵向三连规则
  // ----------------------------------------------------------------
  function parse(entities) {
    // 建坐标查表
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

    const rules = [];
    for (const e of entities) {
      if (e.category !== "text") continue;
      const w0 = wordOf(e);
      if (!w0 || !isNoun(w0)) continue;

      // 横向 (x,y)+(x+1,y)+(x+2,y)
      const w1 = textAt(e.x + 1, e.y);
      const w2 = textAt(e.x + 2, e.y);
      if (w1 && w2 && isVerb(w1) && (isAttr(w2) || isNoun(w2))) {
        const eff = resolveEffect(w1, w2);
        if (eff) rules.push({ subject: w0, verb: w1, target: w2, ...eff, dir: "H" });
      }

      // 纵向 (x,y)+(x,y+1)+(x,y+2)
      const v1 = textAt(e.x, e.y + 1);
      const v2 = textAt(e.x, e.y + 2);
      if (v1 && v2 && isVerb(v1) && (isAttr(v2) || isNoun(v2))) {
        const eff = resolveEffect(v1, v2);
        if (eff) rules.push({ subject: w0, verb: v1, target: v2, ...eff, dir: "V" });
      }
    }

    // 去重：同 subject|verb|target 只保留一条
    const seen = new Set();
    return rules.filter(r => {
      const k = r.subject + "|" + r.verb + "|" + r.target;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  // ----------------------------------------------------------------
  // apply: 将规则应用到实体 props（原地修改），处理 TRANSFORM/CLEAR
  // ----------------------------------------------------------------
  // 默认可推的"物品"对象（玩家随身物：钥匙/工具类）
  const ITEM_TYPES = ["卡", "章", "咖"];

  function apply(rules, entities) {
    // 1. 清空所有 props（每帧重算）
    for (const e of entities) {
      e.props.clear();
      // 字牌默认 PUSH（玩家总能推字牌）
      if (e.category === "text") e.props.add("PUSH");
      // 物品默认 PUSH（玩家可以推着走）
      if (e.category === "object" && ITEM_TYPES.includes(e.type)) e.props.add("PUSH");
    }
    // 2. 默认：「人」是 YOU
    for (const e of entities) {
      if (e.type === "人") e.props.add("YOU");
    }

    // 3. 收集 TRANSFORM / CLEAR，立即处理 PUSH/STOP/WIN/LOSE/OPEN-key
    const toTransform = []; // {from, to}
    const toClear = [];     // {subject, target}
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
        // 主体携带 KEY_FOR_Y 标记
        for (const e of entities) if (e.type === r.subject) e.props.add("KEY_FOR_" + r.target);
      } else if (r.effect === "TRANSFORM") {
        toTransform.push({ from: r.subject, to: r.target });
      } else if (r.effect === "CLEAR") {
        toClear.push({ subject: r.subject, target: r.target });
      }
    }

    // 4. TRANSFORM：所有 from 类型的对象实体 → to
    //    简化：直接替换 type；ASSETS 中应有 to 的渲染信息
    for (const t of toTransform) {
      for (const e of entities) {
        if (e.type === t.from && e.category === "object") {
          e.type = t.to;
        }
      }
    }

    // 5. CLEAR：subject 与 target 相邻（含同格）时双方消除
    const toDelete = new Set();
    for (const c of toClear) {
      const subs = entities.filter(e => e.type === c.subject && e.category === "object");
      const tars = entities.filter(e => e.type === c.target && e.category === "object");
      const adjacent = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
      for (const s of subs) {
        for (const [dx, dy] of adjacent) {
          for (const t of tars) {
            if (t.x === s.x + dx && t.y === s.y + dy) {
              toDelete.add(t.id);
              toDelete.add(s.id);
            }
          }
        }
      }
    }
    if (toDelete.size > 0) {
      for (let i = entities.length - 1; i >= 0; i--) {
        if (toDelete.has(entities[i].id)) entities.splice(i, 1);
      }
    }

    // 6. OPEN：subject 类型的对象与 target 类型的对象**相邻或同格**时，让该 target PASSABLE
    //    （像携带钥匙到门前）
    const adjacentOffsets = [[1,0],[-1,0],[0,1],[0,-1],[0,0]];
    for (const r of rules) {
      if (r.effect !== "OPEN") continue;
      const subs = entities.filter(x => x.type === r.subject && x.category === "object");
      const targets = entities.filter(x => x.type === r.target && x.category === "object");
      for (const s of subs) {
        for (const [dx, dy] of adjacentOffsets) {
          const nx = s.x + dx, ny = s.y + dy;
          for (const t of targets) {
            if (t.x === nx && t.y === ny) t.props.add("PASSABLE");
          }
        }
      }
    }
  }

  // ----------------------------------------------------------------
  // describe: 生成可读文案
  // ----------------------------------------------------------------
  function describe(rule) {
    const ASSETS = window.ASSETS || {};
    const subDesc = (ASSETS[rule.subject] && ASSETS[rule.subject].desc) || rule.subject;
    const tarDesc = (ASSETS[rule.target] && ASSETS[rule.target].desc) || rule.target;
    const phrases = {
      PUSH:      `${subDesc}可被推动`,
      STOP:      `${subDesc}阻挡通行`,
      WIN:       `${subDesc}是下班出口`,
      LOSE:      `碰到${subDesc}会被加班`,
      OPEN:      `${subDesc}可打开${tarDesc}`,
      TRANSFORM: `${subDesc}会变成${tarDesc}`,
      CLEAR:     `${subDesc}能消除${tarDesc}`,
    };
    return `${rule.subject} ${rule.verb} ${rule.target} —— ${phrases[rule.effect] || ""}`;
  }

  window.Game = window.Game || {};
  window.Game.rules = { parse, apply, describe };
})();
