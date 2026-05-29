// ================================================================
// levels.js v6 —— 20 关《准点下班》关卡数据
// 配套 rules.js v2：OPEN 改为相邻判定；物品默认 PUSH
// 设计准则：
//  1) 标准格子 9x7（单阻挡），双阻挡 12x7，三阻挡 13x8
//  2) 阻挡列居中（x=4 或 4/7 或 4/6/8），玩家活动区在左
//  3) OPEN/CLEAR 类规则预拼好，玩家学的核心动词是"把物品送到目标边"
//  4) 拆/拼规则类把字牌放在玩家可达的 x<=3 区
//  5) 物品(卡/章/咖) x>=1 起步，避免被卡在左墙
// ================================================================
(function () {
  const list = [];

  function get(id) { return list.find((lv) => lv.id === id); }

  function validate(lv) {
    const errors = [];
    if (!lv) return { ok: false, errors: ["lv 是 null"] };
    if (typeof lv.id !== "string") errors.push("缺 id");
    if (typeof lv.name !== "string") errors.push("缺 name");
    if (typeof lv.hint !== "string") errors.push("缺 hint");
    if (typeof lv.width !== "number") errors.push("缺 width");
    if (typeof lv.height !== "number") errors.push("缺 height");
    if (!Array.isArray(lv.entities)) { errors.push("缺 entities"); return { ok: false, errors }; }
    const players = lv.entities.filter((e) => e.type === "人");
    if (players.length !== 1) errors.push("玩家数 != 1");
    const ASSETS = window.ASSETS || {};
    const valid = Object.keys(ASSETS);
    const occupied = {};
    for (let i = 0; i < lv.entities.length; i++) {
      const e = lv.entities[i];
      if (valid.length > 0 && !valid.includes(e.type)) errors.push(`[${i}] type "${e.type}" 不在 ASSETS`);
      if (e.x < 0 || e.y < 0 || e.x >= lv.width || e.y >= lv.height) errors.push(`[${i}] ${e.type} 越界 (${e.x},${e.y})`);
      const k = e.x + "," + e.y;
      if (occupied[k]) errors.push(`重叠: ${e.type} 与 ${occupied[k]} 都在 (${e.x},${e.y})`);
      else occupied[k] = e.type;
    }
    return { ok: errors.length === 0, errors };
  }

  function fullColumn(type, x, height) {
    return Array.from({length: height}, (_, y) => ({ type, x, y }));
  }
  function columnExcept(type, x, height, skipY) {
    const skip = new Set(skipY);
    const arr = [];
    for (let y = 0; y < height; y++) if (!skip.has(y)) arr.push({ type, x, y });
    return arr;
  }

  // ================================================================
  // 01 迟到的闸机：把工牌带到门旁（卡开门预拼）
  // ================================================================
  list.push({
    id: "01",
    name: "迟到的闸机",
    hint: "「卡 开 门」已写好——把工牌带到门旁，门就开。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 5, y: 0 }, { type: "TEXT_禁", x: 6, y: 0 }, { type: "TEXT_行", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      // 预拼「卡 开 门」（顶行 y=1）
      { type: "TEXT_卡", x: 5, y: 1 }, { type: "TEXT_开", x: 6, y: 1 }, { type: "TEXT_门", x: 7, y: 1 },
      { type: "人", x: 0, y: 3 },
      { type: "卡", x: 1, y: 3 },
      ...fullColumn("门", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // 02 公告栏不是装饰：墙已可推；自己拼「梯为归」
  // ================================================================
  list.push({
    id: "02",
    name: "公告栏不是装饰",
    hint: "墙已经可推。但走到电梯没反应——拼「梯 为 归」让电梯成为出口。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_墙", x: 5, y: 0 }, { type: "TEXT_可", x: 6, y: 0 }, { type: "TEXT_推", x: 7, y: 0 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("墙", 4, 7),
      { type: "梯", x: 8, y: 3 },
      // 散落「梯 为 归」
      { type: "TEXT_梯", x: 1, y: 2 },
      { type: "TEXT_为", x: 2, y: 4 },
      { type: "TEXT_归", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // 03 隔断也能搬：拼「墙 可 推」
  // 墙(1,2) 可(2,2) 已就位；推(3,3)，玩家从下方推上去到(3,2)形成 (1,2)(2,2)? 不行——
  // 改成纵向：墙(2,1) 可(2,2)，推(3,3)→玩家把推从(3,3)推到(2,3)，纵向(2,1)(2,2)(2,3)成立
  // ================================================================
  list.push({
    id: "03",
    name: "隔断也能搬",
    hint: "墙 可 _ 已经摆好，把「推」推到对的位置。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_墙", x: 5, y: 0 }, { type: "TEXT_禁", x: 6, y: 0 }, { type: "TEXT_行", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("墙", 4, 7),
      { type: "梯", x: 8, y: 3 },
      // 纵向三连待补：墙(2,1) 可(2,2) ?(2,3)
      { type: "TEXT_墙", x: 2, y: 1 },
      { type: "TEXT_可", x: 2, y: 2 },
      { type: "TEXT_推", x: 3, y: 3 },
    ],
  });

  // ================================================================
  // 04 第一份审批：章开门预拼
  // ================================================================
  list.push({
    id: "04",
    name: "第一份审批",
    hint: "「章 开 门」已写好——把审批章送到门旁。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 5, y: 0 }, { type: "TEXT_禁", x: 6, y: 0 }, { type: "TEXT_行", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      // 预拼「章 开 门」
      { type: "TEXT_章", x: 5, y: 1 }, { type: "TEXT_开", x: 6, y: 1 }, { type: "TEXT_门", x: 7, y: 1 },
      { type: "人", x: 0, y: 3 },
      { type: "章", x: 1, y: 3 },
      ...fullColumn("门", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // 05 只有一个「可」：「人 可 推」纵向，把"墙"字牌挪过来顶替"人"
  // ================================================================
  list.push({
    id: "05",
    name: "只有一个「可」",
    hint: "「人 可 推」是纵向的。把右边的「墙」字牌挪过去，挤掉「人」组成「墙 可 推」。",
    width: 9, height: 7,
    entities: [
      // 预拼「墙 禁 行」「梯 为 归」
      { type: "TEXT_墙", x: 5, y: 0 }, { type: "TEXT_禁", x: 6, y: 0 }, { type: "TEXT_行", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      // 初始「人 可 推」纵向 col 1
      { type: "TEXT_人", x: 1, y: 1 }, { type: "TEXT_可", x: 1, y: 2 }, { type: "TEXT_推", x: 1, y: 3 },
      // 待挪位的「墙」字牌
      { type: "TEXT_墙", x: 2, y: 1 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("墙", 4, 7),
      { type: "梯", x: 8, y: 4 },
    ],
  });

  // ================================================================
  // 06 下班还是搬墙：拆「会 为 陷」抢「为」
  // ================================================================
  list.push({
    id: "06",
    name: "下班还是搬墙",
    hint: "「为」只一个。拆「会 为 陷」，把「为」给电梯。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      // 玩家侧待拆「会 为 陷」
      { type: "TEXT_会", x: 1, y: 2 }, { type: "TEXT_为", x: 2, y: 2 }, { type: "TEXT_陷", x: 3, y: 2 },
      // 玩家侧已就位「梯 _ 归」
      { type: "TEXT_梯", x: 1, y: 6 }, { type: "TEXT_归", x: 3, y: 6 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("会", 4, 7),
      { type: "梯", x: 8, y: 4 },
    ],
  });

  // ================================================================
  // 07 门禁借用：两扇门，一张工牌——卡贴第一扇过完，再贴第二扇
  // ================================================================
  list.push({
    id: "07",
    name: "门禁借用",
    hint: "两扇门，一张工牌。卡贴着哪扇，那扇才开。",
    width: 12, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 8, y: 0 }, { type: "TEXT_禁", x: 9, y: 0 }, { type: "TEXT_行", x: 10, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      // 预拼「卡 开 门」
      { type: "TEXT_卡", x: 9, y: 6 }, { type: "TEXT_开", x: 10, y: 6 }, { type: "TEXT_门", x: 11, y: 6 },
      { type: "人", x: 0, y: 3 },
      { type: "卡", x: 1, y: 3 },
      ...fullColumn("门", 4, 7),
      ...columnExcept("门", 7, 7, [6]),
      { type: "梯", x: 11, y: 3 },
    ],
  });

  // ================================================================
  // 08 三块制度牌：墙列(x=4) + 门列(x=7)
  // ================================================================
  list.push({
    id: "08",
    name: "三块制度牌",
    hint: "墙能推，门要工牌。两道关，到电梯。",
    width: 12, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_墙", x: 5, y: 0 }, { type: "TEXT_可", x: 6, y: 0 }, { type: "TEXT_推", x: 7, y: 0 },
      { type: "TEXT_卡", x: 9, y: 6 }, { type: "TEXT_开", x: 10, y: 6 }, { type: "TEXT_门", x: 11, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      { type: "卡", x: 1, y: 3 },
      ...fullColumn("墙", 4, 7),
      ...columnExcept("门", 7, 7, [0, 3]),
      { type: "梯", x: 11, y: 3 },
    ],
  });

  // ================================================================
  // 09 会议是陷阱：拆「会 为 陷」+「梯 为 归」预拼
  // ================================================================
  list.push({
    id: "09",
    name: "会议是陷阱",
    hint: "踩会议就加班。拆「会 为 陷」让会议安全。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_会", x: 1, y: 2 }, { type: "TEXT_为", x: 2, y: 2 }, { type: "TEXT_陷", x: 3, y: 2 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("会", 4, 7),
      { type: "梯", x: 8, y: 4 },
    ],
  });

  // ================================================================
  // 10 咖啡救命：「咖 克 会」预拼
  // ================================================================
  list.push({
    id: "10",
    name: "咖啡救命",
    hint: "「咖 克 会」已写好——把咖啡送到会议旁，会议消失。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_咖", x: 5, y: 0 }, { type: "TEXT_克", x: 6, y: 0 }, { type: "TEXT_会", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      { type: "咖", x: 1, y: 3 },
      ...fullColumn("会", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // 11 需求变更：拆「单 化 墙」（注：墙 禁 行 直接预拼，不靠 单→墙 间接传递）
  // ================================================================
  list.push({
    id: "11",
    name: "需求变更",
    hint: "需求单会化成墙。拆「单 化 墙」让单不再变形。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_单", x: 1, y: 2 }, { type: "TEXT_化", x: 2, y: 2 }, { type: "TEXT_墙", x: 3, y: 2 },
      // 顶部预拼「墙 禁 行」（让转化出来的墙真的挡路）
      { type: "TEXT_墙", x: 5, y: 0 }, { type: "TEXT_禁", x: 6, y: 0 }, { type: "TEXT_行", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("单", 4, 7),
      { type: "梯", x: 8, y: 4 },
    ],
  });

  // ================================================================
  // 12 红点消息：「咖 克 红」预拼
  // ================================================================
  list.push({
    id: "12",
    name: "红点消息",
    hint: "「咖 克 红」已写好——咖啡贴住红点就清掉。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_咖", x: 5, y: 0 }, { type: "TEXT_克", x: 6, y: 0 }, { type: "TEXT_红", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      { type: "咖", x: 1, y: 3 },
      ...fullColumn("红", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // 13 两个出口：电梯被双层墙包围（局部），从顶上绕路到打卡钟
  // 墙列只占 y=2..6（顶上 y=0,1 留通路）
  // ================================================================
  list.push({
    id: "13",
    name: "两个出口",
    hint: "电梯被墙堵住推不开。从顶上绕到打卡钟，拼「钟 为 归」。",
    width: 11, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_墙", x: 7, y: 0 }, { type: "TEXT_禁", x: 8, y: 0 }, { type: "TEXT_行", x: 9, y: 0 },
      { type: "人", x: 0, y: 4 },
      // 双层墙包夹电梯，但只在 y=2..6 区间，顶部 y=0/1 是通路
      ...columnExcept("墙", 4, 7, [0, 1]),
      { type: "梯", x: 5, y: 4 },
      ...columnExcept("墙", 6, 7, [0, 1]),
      { type: "钟", x: 10, y: 4 },
      // 散落「钟 为 归」
      { type: "TEXT_钟", x: 1, y: 3 },
      { type: "TEXT_为", x: 2, y: 4 },
      { type: "TEXT_归", x: 1, y: 5 },
    ],
  });

  // ================================================================
  // 14 错误制度：门可推 + 门禁行同时存在 → 必须用 卡开门
  // ================================================================
  list.push({
    id: "14",
    name: "错误制度",
    hint: "门又可推又禁行——必须用工牌过。「卡 开 门」已写好。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 5, y: 0 }, { type: "TEXT_可", x: 6, y: 0 }, { type: "TEXT_推", x: 7, y: 0 },
      { type: "TEXT_门", x: 5, y: 1 }, { type: "TEXT_禁", x: 6, y: 1 }, { type: "TEXT_行", x: 7, y: 1 },
      { type: "TEXT_卡", x: 5, y: 6 }, { type: "TEXT_开", x: 6, y: 6 }, { type: "TEXT_门", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      { type: "卡", x: 1, y: 3 },
      ...fullColumn("门", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // 15 主管来了：拆「管 为 陷」
  // ================================================================
  list.push({
    id: "15",
    name: "主管来了",
    hint: "主管是陷阱。拆「管 为 陷」让主管失效。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_管", x: 1, y: 2 }, { type: "TEXT_为", x: 2, y: 2 }, { type: "TEXT_陷", x: 3, y: 2 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("管", 4, 7),
      { type: "梯", x: 8, y: 4 },
    ],
  });

  // ================================================================
  // 16 会议室借道：拆「会 禁 行」
  // ================================================================
  list.push({
    id: "16",
    name: "会议室借道",
    hint: "会议挡路。拆「会 禁 行」让会议室成为通道。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_会", x: 1, y: 2 }, { type: "TEXT_禁", x: 2, y: 2 }, { type: "TEXT_行", x: 3, y: 2 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("会", 4, 7),
      { type: "梯", x: 8, y: 4 },
    ],
  });

  // ================================================================
  // 17 审批流：两扇门，卡 + 章 各一
  // ================================================================
  list.push({
    id: "17",
    name: "审批流",
    hint: "一门要工牌，一门要审批章。把对的物品贴对的门。",
    width: 12, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_卡", x: 8, y: 0 }, { type: "TEXT_开", x: 9, y: 0 }, { type: "TEXT_门", x: 10, y: 0 },
      { type: "TEXT_章", x: 9, y: 6 }, { type: "TEXT_开", x: 10, y: 6 }, { type: "TEXT_门", x: 11, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      { type: "卡", x: 1, y: 2 },
      { type: "章", x: 1, y: 4 },
      ...fullColumn("门", 4, 7),
      ...columnExcept("门", 7, 7, [3]),
      { type: "梯", x: 11, y: 3 },
    ],
  });

  // ================================================================
  // 18 加班灯：「咖 克 灯」预拼
  // ================================================================
  list.push({
    id: "18",
    name: "加班灯",
    hint: "「咖 克 灯」已写好——咖啡贴住加班灯就清掉。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_咖", x: 5, y: 0 }, { type: "TEXT_克", x: 6, y: 0 }, { type: "TEXT_灯", x: 7, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      { type: "咖", x: 1, y: 3 },
      ...fullColumn("灯", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // 19 制度重构：门 + 红点 双关
  // ================================================================
  list.push({
    id: "19",
    name: "制度重构",
    hint: "门要工牌，红点要咖啡。把两件物品分别送到对应阻挡边。",
    width: 13, height: 8,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      // 顶部预拼「卡 开 门」
      { type: "TEXT_卡", x: 9, y: 0 }, { type: "TEXT_开", x: 10, y: 0 }, { type: "TEXT_门", x: 11, y: 0 },
      // 底部预拼「梯 为 归」+「咖 克 红」
      { type: "TEXT_梯", x: 0, y: 7 }, { type: "TEXT_为", x: 1, y: 7 }, { type: "TEXT_归", x: 2, y: 7 },
      { type: "TEXT_咖", x: 9, y: 7 }, { type: "TEXT_克", x: 10, y: 7 }, { type: "TEXT_红", x: 11, y: 7 },
      { type: "人", x: 0, y: 4 },
      { type: "卡", x: 1, y: 4 },
      { type: "咖", x: 2, y: 4 },
      ...fullColumn("门", 4, 8),
      ...fullColumn("红", 7, 8),
      { type: "梯", x: 12, y: 4 },
    ],
  });

  // ================================================================
  // 20 准点下班：终局——双重阻挡 + 拆陷阱 + 中段拾咖啡
  //   x=4 门列：「门 禁 行」+「卡 开 门」均预拼
  //   x=7 管列：「管 禁 行」+「咖 克 管」预拼，但「管 为 陷」也预拼——
  //            管列任一格 = LOSE，玩家必须先拆陷阱
  //   咖啡在 x=5,6 中段（玩家过门列后才能拿到）
  //   终点电梯在最右
  //
  //   必经依赖链：
  //     1. 推卡到门列旁 → 卡格 PASSABLE → 玩家+卡 进中段
  //     2. 拆陷阱「管为陷」（"为"或"陷"在中段，玩家路过时推开）
  //     3. 推咖到管列旁 → CLEAR 消管列
  //     4. 走到电梯
  // ================================================================
  list.push({
    id: "20",
    name: "准点下班",
    hint: "门要工牌、主管是陷阱、咖啡能消主管。过门拿咖、拆陷阱、再让咖啡过去。",
    width: 11, height: 7,
    entities: [
      // 顶部固定提示「人 可 推」
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },

      // === 「门 禁 行」+「卡 开 门」（顶部预拼） ===
      { type: "TEXT_门", x: 4, y: 0 }, { type: "TEXT_禁", x: 5, y: 0 }, { type: "TEXT_行", x: 6, y: 0 },
      { type: "TEXT_卡", x: 8, y: 0 }, { type: "TEXT_开", x: 9, y: 0 }, { type: "TEXT_门", x: 10, y: 0 },

      // === 「管 禁 行」+「咖 克 管」（最底行预拼） ===
      { type: "TEXT_管", x: 4, y: 6 }, { type: "TEXT_禁", x: 5, y: 6 }, { type: "TEXT_行", x: 6, y: 6 },
      { type: "TEXT_咖", x: 8, y: 6 }, { type: "TEXT_克", x: 9, y: 6 }, { type: "TEXT_管", x: 10, y: 6 },

      // === 「梯 为 归」预拼（玩家区左下纵向） ===
      { type: "TEXT_梯", x: 0, y: 1 }, { type: "TEXT_为", x: 0, y: 2 }, { type: "TEXT_归", x: 0, y: 3 },

      // === 已拼陷阱「管 为 陷」（中段，玩家进中段前要拆） ===
      { type: "TEXT_管", x: 5, y: 2 }, { type: "TEXT_为", x: 5, y: 3 }, { type: "TEXT_陷", x: 5, y: 4 },

      // === 玩家与物品 ===
      { type: "人", x: 2, y: 3 },
      { type: "卡", x: 3, y: 3 },
      // 咖啡也在玩家区，玩家直接带过门
      { type: "咖", x: 2, y: 2 },

      // === 两道阻挡列 ===
      ...fullColumn("门", 4, 7),
      ...fullColumn("管", 7, 7),

      // === 终点电梯 ===
      { type: "梯", x: 10, y: 3 },
    ],
  });

  window.Game = window.Game || {};
  window.Game.levels = { list, get, validate };
})();
