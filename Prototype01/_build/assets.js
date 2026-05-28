// ================================================================
// assets.js - 资源映射表
// 用户后期给真实 icon 后，只改这里的 icon 字段，不改其他代码
// ================================================================
window.ASSETS = {
  // ===== 对象类 =====
  "人":   { glyph: "🧑‍💼", icon: "../asset/images/person.png",   color: "#e74c3c", desc: "打工人（你）" },
  "门":   { glyph: "🚪",     icon: "../asset/images/door.png",     color: "#7f8c8d", desc: "门禁/闸机" },
  "卡":   { glyph: "🪪",     icon: "../asset/images/card.png",     color: "#3498db", desc: "工牌" },
  "梯":   { glyph: "🛗",     icon: "../asset/images/elevator.png", color: "#27ae60", desc: "电梯" },
  "墙":   { glyph: "🧱",     icon: "../asset/images/wall.png",     color: "#95a5a6", desc: "隔断" },
  "会":   { glyph: "📅",     icon: "../asset/images/meeting.png",  color: "#9b59b6", desc: "会议" },
  "管":   { glyph: "👔",     icon: "../asset/images/manager.png",  color: "#c0392b", desc: "主管" },
  "红":   { glyph: "🔴",     icon: "../asset/images/red.png",      color: "#e74c3c", desc: "红点消息" },
  "单":   { glyph: "📋",     icon: "../asset/images/ticket.png",   color: "#f39c12", desc: "需求单" },
  "咖":   { glyph: "☕",     icon: "../asset/images/coffee.png",   color: "#8e44ad", desc: "咖啡" },
  "章":   { glyph: "🔖",     icon: "../asset/images/stamp.png",    color: "#d35400", desc: "审批章" },
  "钟":   { glyph: "🕐",     icon: "../asset/images/clock.png",    color: "#2c3e50", desc: "打卡钟" },
  "板":   { glyph: "📌",     icon: "../asset/images/board.png",    color: "#16a085", desc: "公告牌" },
  "灯":   { glyph: "💡",     icon: "../asset/images/light.png",    color: "#f1c40f", desc: "加班灯" },

  // ===== 字牌类（名词） =====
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
