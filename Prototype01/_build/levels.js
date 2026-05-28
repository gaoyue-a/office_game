// ================================================================
// levels.js v3 —— 20 关《准点下班》关卡数据
// 关键修复：散落字牌全部放在玩家侧（阻挡列的左边）
// 玩家拼好规则后才能突破阻挡列到达电梯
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

  // 完整列：x 列从 y=0 到 height-1 全填
  function fullColumn(type, x, height) {
    return Array.from({length: height}, (_, y) => ({ type, x, y }));
  }
  // 跳过特定 y 的列
  function columnExcept(type, x, height, skipY) {
    const skip = new Set(skipY);
    const arr = [];
    for (let y = 0; y < height; y++) if (!skip.has(y)) arr.push({ type, x, y });
    return arr;
  }

  // 玩家区：x=0..阻挡列x-1 是玩家活动区
  // 字牌都放在这里，玩家拼出规则改变阻挡列对象的属性

  // ================================================================
  // === 关卡 01：迟到的闸机 ===
  // 9x7。玩家在 x=0..3，门列 x=4，电梯在 x=8
  // 散落「卡 开 门」让玩家拼
  // 预拼「人 可 推」「门 禁 行」「梯 为 归」
  // ================================================================
  list.push({
    id: "01",
    name: "迟到的闸机",
    hint: "用方向键移动。把「卡 开 门」拼成横向或纵向 3 连（在门附近），门就开了。Z 撤销，R 重开。",
    width: 9, height: 7,
    entities: [
      // 预拼规则区（顶部）：人可推 / 门禁行
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 5, y: 6 }, { type: "TEXT_禁", x: 6, y: 6 }, { type: "TEXT_行", x: 7, y: 6 },
      // 预拼「梯为归」（底部左）
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      // 玩家
      { type: "人", x: 0, y: 3 },
      // 门完整阻挡列
      ...fullColumn("门", 4, 7),
      // 卡本体（钥匙物，需要带在身边）
      { type: "卡", x: 0, y: 4 },
      // 梯
      { type: "梯", x: 8, y: 3 },
      // 散落「卡 开 门」在玩家侧
      { type: "TEXT_卡", x: 1, y: 2 },
      { type: "TEXT_开", x: 2, y: 3 },
      { type: "TEXT_门", x: 3, y: 4 },
    ],
  });

  // ================================================================
  // === 关卡 02：公告栏不是装饰（教学：规则栏即时投影）===
  // 9x6。预拼人可推，散落「梯为归」「墙可推」
  // 玩家先拼「墙可推」推开墙，再拼「梯为归」让梯有 WIN
  // ================================================================
  list.push({
    id: "02",
    name: "公告栏不是装饰",
    hint: "拼「墙 可 推」让墙能推开。再拼「梯 为 归」让电梯成为出口。",
    width: 9, height: 6,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("墙", 4, 6),
      { type: "梯", x: 8, y: 3 },
      // 散落
      { type: "TEXT_墙", x: 1, y: 2 },
      { type: "TEXT_可", x: 2, y: 4 },
      { type: "TEXT_推", x: 3, y: 5 },
      { type: "TEXT_梯", x: 1, y: 5 },
      { type: "TEXT_为", x: 2, y: 5 },
      { type: "TEXT_归", x: 3, y: 4 },
    ],
  });

  // ================================================================
  // === 关卡 03：隔断也能搬 ===
  // 预拼人可推 / 墙禁行 / 梯为归。散落「墙 可 推」
  // ================================================================
  list.push({
    id: "03",
    name: "隔断也能搬",
    hint: "墙挡路？拼「墙 可 推」就能搬走它。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_墙", x: 5, y: 6 }, { type: "TEXT_禁", x: 6, y: 6 }, { type: "TEXT_行", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("墙", 4, 7),
      { type: "梯", x: 8, y: 3 },
      { type: "TEXT_墙", x: 1, y: 2 },
      { type: "TEXT_可", x: 2, y: 4 },
      { type: "TEXT_推", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 04：第一份审批 ===
  // 散落「章 开 门」+ 章本体
  // ================================================================
  list.push({
    id: "04",
    name: "第一份审批",
    hint: "这次有审批章。拼出「章 开 门」让门可通过。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 5, y: 6 }, { type: "TEXT_禁", x: 6, y: 6 }, { type: "TEXT_行", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("门", 4, 7),
      { type: "章", x: 0, y: 4 },
      { type: "梯", x: 8, y: 3 },
      { type: "TEXT_章", x: 1, y: 2 },
      { type: "TEXT_开", x: 2, y: 4 },
      { type: "TEXT_门", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 05：只有一个「可」===
  // 预拼「人 可 推」。玩家要把"可"挪给"墙"
  // ================================================================
  list.push({
    id: "05",
    name: "只有一个「可」",
    hint: "全场只有一个「可」字牌。需要先用「人可推」推动其他牌，再把「可」挪到「墙_推」中间。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_墙", x: 5, y: 6 }, { type: "TEXT_禁", x: 6, y: 6 }, { type: "TEXT_行", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("墙", 4, 7),
      { type: "梯", x: 8, y: 3 },
      { type: "TEXT_墙", x: 2, y: 3 },
      { type: "TEXT_推", x: 3, y: 4 },
    ],
  });

  // ================================================================
  // === 关卡 06：下班还是搬墙 ===
  // 预拼「会 为 陷」+「人 可 推」+ 散落「梯」「归」
  // 玩家要拆「会 为 陷」释放"为"
  // ================================================================
  list.push({
    id: "06",
    name: "下班还是搬墙",
    hint: "「为」只一个。拆掉「会 为 陷」，把「为」给电梯。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_会", x: 5, y: 6 }, { type: "TEXT_为", x: 6, y: 6 }, { type: "TEXT_陷", x: 7, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("会", 4, 7),
      { type: "梯", x: 8, y: 3 },
      // 散落 梯 归（在玩家侧）
      { type: "TEXT_梯", x: 1, y: 2 },
      { type: "TEXT_归", x: 2, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 07：门禁借用 ===
  // 两扇门，一个「开」字牌
  // ================================================================
  list.push({
    id: "07",
    name: "门禁借用",
    hint: "两扇门，一个「开」字牌。先用「卡开门」过第一扇，再把「开」挪过第二扇。",
    width: 12, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 8, y: 0 }, { type: "TEXT_禁", x: 9, y: 0 }, { type: "TEXT_行", x: 10, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("门", 4, 7),
      { type: "卡", x: 0, y: 4 },
      ...columnExcept("门", 7, 7, [6]),
      { type: "梯", x: 11, y: 3 },
      // 散落
      { type: "TEXT_卡", x: 1, y: 2 },
      { type: "TEXT_开", x: 2, y: 3 },
      { type: "TEXT_门", x: 3, y: 4 },
    ],
  });

  // ================================================================
  // === 关卡 08：三块制度牌 ===
  // 综合：墙列+门列
  // ================================================================
  list.push({
    id: "08",
    name: "三块制度牌",
    hint: "「可」「为」「开」各一个。在推墙、开门、保留下班之间切换。",
    width: 12, height: 8,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 5, y: 7 }, { type: "TEXT_禁", x: 6, y: 7 }, { type: "TEXT_行", x: 8, y: 7 },
      { type: "TEXT_梯", x: 0, y: 7 }, { type: "TEXT_为", x: 1, y: 7 }, { type: "TEXT_归", x: 2, y: 7 },
      { type: "TEXT_墙", x: 9, y: 7 }, { type: "TEXT_禁", x: 10, y: 7 }, { type: "TEXT_行", x: 11, y: 7 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("墙", 4, 8),
      { type: "卡", x: 0, y: 5 },
      ...columnExcept("门", 7, 8, [7]),
      { type: "梯", x: 11, y: 4 },
      { type: "TEXT_墙", x: 1, y: 2 },
      { type: "TEXT_推", x: 1, y: 3 },
      { type: "TEXT_卡", x: 2, y: 3 },
      { type: "TEXT_开", x: 3, y: 3 },
      { type: "TEXT_门", x: 3, y: 4 },
    ],
  });

  // ================================================================
  // === 关卡 09：会议是陷阱 ===
  // 预拼「会 为 陷」。玩家拆掉"为陷"。
  // ================================================================
  list.push({
    id: "09",
    name: "会议是陷阱",
    hint: "踩会议就加班。拆掉「会 为 陷」让会议不再是陷阱。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_会", x: 5, y: 6 }, { type: "TEXT_为", x: 6, y: 6 }, { type: "TEXT_陷", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("会", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // === 关卡 10：咖啡救命 ===
  // 预拼「会 为 陷」+ 提供「咖 克 会」字牌
  // ================================================================
  list.push({
    id: "10",
    name: "咖啡救命",
    hint: "会议挡道。拼「咖 克 会」让咖啡相邻时消除会议。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_会", x: 5, y: 6 }, { type: "TEXT_为", x: 6, y: 6 }, { type: "TEXT_陷", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("会", 4, 7),
      { type: "咖", x: 0, y: 4 },
      { type: "梯", x: 8, y: 3 },
      { type: "TEXT_咖", x: 1, y: 2 },
      { type: "TEXT_克", x: 2, y: 4 },
      { type: "TEXT_会", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 11：需求变更 ===
  // 单化墙 + 墙禁行
  // ================================================================
  list.push({
    id: "11",
    name: "需求变更",
    hint: "需求单会化成墙。拆「单 化 墙」或破坏「墙 禁 行」。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_单", x: 5, y: 6 }, { type: "TEXT_化", x: 6, y: 6 }, { type: "TEXT_墙", x: 7, y: 6 },
      { type: "TEXT_墙", x: 5, y: 5 }, { type: "TEXT_禁", x: 6, y: 5 }, { type: "TEXT_行", x: 7, y: 5 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("单", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // === 关卡 12：红点消息 ===
  // ================================================================
  list.push({
    id: "12",
    name: "红点消息",
    hint: "红点挡道。拼「咖 克 红」让咖啡清掉。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_红", x: 5, y: 6 }, { type: "TEXT_为", x: 6, y: 6 }, { type: "TEXT_陷", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("红", 4, 7),
      { type: "咖", x: 0, y: 4 },
      { type: "梯", x: 8, y: 3 },
      { type: "TEXT_咖", x: 1, y: 2 },
      { type: "TEXT_克", x: 2, y: 4 },
      { type: "TEXT_红", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 13：两个出口 ===
  // ================================================================
  list.push({
    id: "13",
    name: "两个出口",
    hint: "电梯被堵死。但打卡钟也能下班，拼「钟 为 归」。",
    width: 11, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("墙", 4, 7),
      { type: "梯", x: 5, y: 3 },
      ...fullColumn("墙", 6, 7),
      { type: "钟", x: 10, y: 3 },
      { type: "TEXT_钟", x: 1, y: 2 },
      { type: "TEXT_为", x: 2, y: 4 },
      { type: "TEXT_归", x: 3, y: 5 },
      { type: "TEXT_墙", x: 1, y: 5 },
      { type: "TEXT_可", x: 2, y: 5 },
      { type: "TEXT_推", x: 3, y: 4 },
    ],
  });

  // ================================================================
  // === 关卡 14：错误制度 ===
  // 门可推 + 门禁行同时存在
  // ================================================================
  list.push({
    id: "14",
    name: "错误制度",
    hint: "门「可推」又「禁行」——推得动但走不过。拼「卡 开 门」破解。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 5, y: 6 }, { type: "TEXT_可", x: 6, y: 6 }, { type: "TEXT_推", x: 7, y: 6 },
      { type: "TEXT_门", x: 5, y: 5 }, { type: "TEXT_禁", x: 6, y: 5 }, { type: "TEXT_行", x: 7, y: 5 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("门", 4, 7),
      { type: "卡", x: 0, y: 4 },
      { type: "梯", x: 8, y: 3 },
      { type: "TEXT_卡", x: 1, y: 2 },
      { type: "TEXT_开", x: 2, y: 4 },
      { type: "TEXT_门", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 15：主管来了 ===
  // ================================================================
  list.push({
    id: "15",
    name: "主管来了",
    hint: "主管是陷阱。拆「管 为 陷」让主管失效，或绕过。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_管", x: 5, y: 6 }, { type: "TEXT_为", x: 6, y: 6 }, { type: "TEXT_陷", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("管", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // === 关卡 16：会议室借道 ===
  // ================================================================
  list.push({
    id: "16",
    name: "会议室借道",
    hint: "会议挡路。拆掉「会 禁 行」让会议室成为通道。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_会", x: 5, y: 6 }, { type: "TEXT_禁", x: 6, y: 6 }, { type: "TEXT_行", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("会", 4, 7),
      { type: "梯", x: 8, y: 3 },
    ],
  });

  // ================================================================
  // === 关卡 17：审批流 ===
  // 两扇门
  // ================================================================
  list.push({
    id: "17",
    name: "审批流",
    hint: "一门要工牌，一门要审批章。「开」只一个，需要复用。",
    width: 12, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 8, y: 0 }, { type: "TEXT_禁", x: 9, y: 0 }, { type: "TEXT_行", x: 10, y: 0 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("门", 4, 7),
      { type: "卡", x: 0, y: 4 },
      { type: "章", x: 0, y: 5 },
      ...columnExcept("门", 7, 7, [6]),
      { type: "梯", x: 11, y: 3 },
      { type: "TEXT_卡", x: 1, y: 2 },
      { type: "TEXT_开", x: 2, y: 3 },
      { type: "TEXT_门", x: 3, y: 4 },
      { type: "TEXT_章", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 18：加班灯 ===
  // ================================================================
  list.push({
    id: "18",
    name: "加班灯",
    hint: "加班灯让你加班。拼「咖 克 灯」清掉。",
    width: 9, height: 7,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_灯", x: 5, y: 6 }, { type: "TEXT_为", x: 6, y: 6 }, { type: "TEXT_陷", x: 7, y: 6 },
      { type: "TEXT_梯", x: 0, y: 6 }, { type: "TEXT_为", x: 1, y: 6 }, { type: "TEXT_归", x: 2, y: 6 },
      { type: "人", x: 0, y: 3 },
      ...fullColumn("灯", 4, 7),
      { type: "咖", x: 0, y: 4 },
      { type: "梯", x: 8, y: 3 },
      { type: "TEXT_咖", x: 1, y: 2 },
      { type: "TEXT_克", x: 2, y: 4 },
      { type: "TEXT_灯", x: 3, y: 5 },
    ],
  });

  // ================================================================
  // === 关卡 19：制度重构 ===
  // ================================================================
  list.push({
    id: "19",
    name: "制度重构",
    hint: "门 + 红点 + 墙三道关。工牌开门、咖啡清红、推墙开路。",
    width: 13, height: 8,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 9, y: 0 }, { type: "TEXT_禁", x: 10, y: 0 }, { type: "TEXT_行", x: 11, y: 0 },
      { type: "TEXT_红", x: 9, y: 1 }, { type: "TEXT_为", x: 10, y: 1 }, { type: "TEXT_陷", x: 11, y: 1 },
      { type: "TEXT_梯", x: 0, y: 7 }, { type: "TEXT_为", x: 1, y: 7 }, { type: "TEXT_归", x: 2, y: 7 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("门", 4, 8),
      { type: "卡", x: 0, y: 5 },
      ...fullColumn("红", 6, 8),
      { type: "咖", x: 0, y: 3 },
      ...columnExcept("墙", 8, 8, [7]),
      { type: "梯", x: 12, y: 4 },
      // 散落（在玩家侧）
      { type: "TEXT_卡", x: 1, y: 2 },
      { type: "TEXT_开", x: 2, y: 2 },
      { type: "TEXT_门", x: 3, y: 2 },
      { type: "TEXT_咖", x: 1, y: 4 },
      { type: "TEXT_克", x: 2, y: 4 },
      { type: "TEXT_红", x: 3, y: 4 },
      { type: "TEXT_墙", x: 1, y: 6 },
      { type: "TEXT_可", x: 2, y: 6 },
      { type: "TEXT_推", x: 3, y: 6 },
    ],
  });

  // ================================================================
  // === 关卡 20：准点下班（终局综合）===
  // ================================================================
  list.push({
    id: "20",
    name: "准点下班",
    hint: "今晚必须准点。门 + 主管 + 加班灯三道关。",
    width: 13, height: 8,
    entities: [
      { type: "TEXT_人", x: 0, y: 0 }, { type: "TEXT_可", x: 1, y: 0 }, { type: "TEXT_推", x: 2, y: 0 },
      { type: "TEXT_门", x: 9, y: 0 }, { type: "TEXT_禁", x: 10, y: 0 }, { type: "TEXT_行", x: 11, y: 0 },
      { type: "TEXT_管", x: 9, y: 1 }, { type: "TEXT_为", x: 10, y: 1 }, { type: "TEXT_陷", x: 11, y: 1 },
      { type: "TEXT_灯", x: 9, y: 2 }, { type: "TEXT_为", x: 10, y: 2 }, { type: "TEXT_陷", x: 11, y: 2 },
      { type: "TEXT_梯", x: 0, y: 7 }, { type: "TEXT_为", x: 1, y: 7 }, { type: "TEXT_归", x: 2, y: 7 },
      { type: "人", x: 0, y: 4 },
      ...fullColumn("门", 4, 8),
      { type: "卡", x: 0, y: 5 },
      ...fullColumn("管", 6, 8),
      ...columnExcept("灯", 8, 8, [7]),
      { type: "咖", x: 0, y: 3 },
      { type: "梯", x: 12, y: 4 },
      { type: "TEXT_卡", x: 1, y: 2 },
      { type: "TEXT_开", x: 2, y: 2 },
      { type: "TEXT_门", x: 3, y: 2 },
      { type: "TEXT_咖", x: 1, y: 4 },
      { type: "TEXT_克", x: 2, y: 4 },
      { type: "TEXT_灯", x: 3, y: 4 },
      { type: "TEXT_管", x: 1, y: 6 },
      { type: "TEXT_可", x: 2, y: 6 },
      { type: "TEXT_推", x: 3, y: 6 },
    ],
  });

  window.Game = window.Game || {};
  window.Game.levels = { list, get, validate };
})();
