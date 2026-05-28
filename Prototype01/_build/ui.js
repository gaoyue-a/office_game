// ================================================================
// ui.js - UI 渲染与样式
// 负责 DOM 渲染、规则栏、悬浮提示、胜负 overlay
// 暴露 window.Game.ui = { mount, render, showHint, showWin }
// ================================================================
(function () {
  let root = null;
  let gridEl = null;
  let rulesEl = null;
  let hudEl = null;
  let hintEl = null;
  let overlayEl = null;
  const cellSize = 48;

  // ----------------------------------------------------------------
  // mount: 初始化 DOM 骨架
  // ----------------------------------------------------------------
  function mount(rootEl) {
    root = rootEl;
    root.innerHTML = `
      <div class="game-wrap">
        <div class="game-main">
          <div class="hud" id="hud-bar">工位 ?? · </div>
          <div class="grid" id="grid"></div>
          <div class="hint" id="hint"></div>
        </div>
        <aside class="sidebar">
          <h3>当前制度</h3>
          <ul class="rules" id="rules"></ul>
          <div class="controls">
            <div class="key-row"><b>↑↓←→</b> 或 <b>WASD</b> 移动</div>
            <div class="key-row"><b>R</b> 重开 · <b>Z</b> 撤销 · <b>N</b> 下一关</div>
            <div class="key-row" style="color:#999;font-size:11px;margin-top:6px">
              悬浮字牌可见词义
            </div>
          </div>
        </aside>
      </div>
      <div class="overlay" id="overlay" style="display:none"></div>
    `;
    gridEl = root.querySelector("#grid");
    rulesEl = root.querySelector("#rules");
    hudEl = root.querySelector("#hud-bar");
    hintEl = root.querySelector("#hint");
    overlayEl = root.querySelector("#overlay");
  }

  // ----------------------------------------------------------------
  // render: 根据 state 重渲染
  // state = { width, height, entities, win, lose, levelId, level }
  // ----------------------------------------------------------------
  function render(state) {
    if (!state || !state.entities || !gridEl) return;
    const { width, height, entities, win, lose, levelId } = state;
    const lv = state.level || {};

    // 网格尺寸
    gridEl.style.setProperty("--cols", width);
    gridEl.style.setProperty("--rows", height);
    gridEl.style.setProperty("--cell", cellSize + "px");

    // 重建底层 cell（网格背景）
    gridEl.innerHTML = "";
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.style.gridColumn = (x + 1);
        cell.style.gridRow = (y + 1);
        gridEl.appendChild(cell);
      }
    }

    // 渲染实体
    for (const e of entities) {
      const el = document.createElement("div");
      const a = (window.ASSETS && window.ASSETS[e.type]) || {};
      const isText = e.category === "text";
      el.className = "ent";

      // 字牌细分样式
      if (isText) {
        el.classList.add("tile-text");
        const w = e.type.replace("TEXT_", "");
        if (window.WORD_TABLE) {
          if (window.WORD_TABLE.nouns.includes(w)) el.classList.add("tile-noun");
          else if (window.WORD_TABLE.verbs.includes(w)) el.classList.add("tile-verb");
          else if (window.WORD_TABLE.attrs.includes(w)) el.classList.add("tile-attr");
        }
      } else {
        el.classList.add("tile-obj");
      }

      // 属性状态
      const props = (e.props instanceof Set) ? e.props : new Set(e.props || []);
      if (props.has("YOU")) el.classList.add("is-you");
      if (props.has("WIN")) el.classList.add("is-win");
      if (props.has("LOSE")) el.classList.add("is-lose");
      if (props.has("STOP")) el.classList.add("is-stop");
      if (props.has("PUSH") && !isText) el.classList.add("is-push");
      if (props.has("PASSABLE")) el.classList.add("is-passable");

      el.style.gridColumn = (e.x + 1);
      el.style.gridRow = (e.y + 1);

      // 内容（优先 icon，fallback glyph）
      if (a.icon) {
        const img = document.createElement("img");
        img.src = a.icon;
        img.alt = e.type;
        el.appendChild(img);
      } else {
        el.textContent = a.glyph || e.type.replace("TEXT_", "");
      }

      // 颜色（仅对象类应用）
      if (a.color && !isText) {
        el.style.setProperty("--ent-color", a.color);
      }

      // 悬浮提示
      const desc = isText
        ? `字牌「${a.glyph || e.type.replace("TEXT_", "")}」`
        : (a.desc || e.type);
      el.title = desc;

      gridEl.appendChild(el);
    }

    // HUD
    if (hudEl) {
      hudEl.innerHTML = `<strong>工位 ${levelId || "??"}</strong> · <span class="lv-name">${lv.name || ""}</span>`;
    }

    // 规则栏
    if (rulesEl) {
      rulesEl.innerHTML = "";
      let rules = [];
      if (window.Game && window.Game.rules && typeof window.Game.rules.parse === "function") {
        try {
          rules = window.Game.rules.parse(entities) || [];
        } catch (err) {
          console.warn("rules.parse 出错:", err);
          rules = [];
        }
      }
      if (!rules.length) {
        const li = document.createElement("li");
        li.className = "empty";
        li.textContent = "（暂无制度）";
        rulesEl.appendChild(li);
      } else {
        for (const r of rules) {
          const li = document.createElement("li");
          let txt = `${r.subject} ${r.verb} ${r.target}`;
          if (window.Game.rules.describe) {
            try { txt = window.Game.rules.describe(r); } catch (e) { /* keep fallback */ }
          }
          li.textContent = txt;
          // 按效果上色
          if (r.effect) li.dataset.effect = r.effect;
          rulesEl.appendChild(li);
        }
      }
    }

    // 提示
    if (hintEl) {
      hintEl.textContent = lv.hint || "";
      hintEl.style.display = lv.hint ? "block" : "none";
    }

    // 胜负 overlay
    renderOverlay(win, lose);
  }

  function renderOverlay(win, lose) {
    if (!overlayEl) return;
    if (win) {
      overlayEl.style.display = "flex";
      overlayEl.innerHTML = `
        <div class="banner banner-win">
          <div class="stamp">下班成功</div>
          <div class="big">已下班 ✓</div>
          <div class="small">打卡时间：18:29</div>
          <div class="hint-row">按 <b>N</b> 进入下一工位 · <b>R</b> 再玩一次</div>
        </div>`;
    } else if (lose) {
      overlayEl.style.display = "flex";
      overlayEl.innerHTML = `
        <div class="banner banner-lose">
          <div class="stamp stamp-lose">加班通知</div>
          <div class="big">已自动加班 1 小时</div>
          <div class="small">制度未优化，下班失败</div>
          <div class="hint-row">按 <b>R</b> 重新打卡 · <b>Z</b> 撤销一步</div>
        </div>`;
    } else {
      overlayEl.style.display = "none";
      overlayEl.innerHTML = "";
    }
  }

  // ----------------------------------------------------------------
  // showHint: 临时提示（覆盖 level.hint）
  // ----------------------------------------------------------------
  function showHint(text) {
    if (!hintEl) return;
    hintEl.textContent = text || "";
    hintEl.style.display = text ? "block" : "none";
  }

  // ----------------------------------------------------------------
  // showWin: 主控可显式触发
  // ----------------------------------------------------------------
  function showWin() {
    renderOverlay(true, false);
  }

  window.Game = window.Game || {};
  window.Game.ui = { mount, render, showHint, showWin };
})();
