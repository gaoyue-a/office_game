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
  let hintContainerEl = null;
  let hintToggleBtnEl = null;
  let hintBubbleEl = null;
  let hintTextEl = null;
  let overlayEl = null;
  const cellSize = 54; /* 保持原来的棋盘格尺寸 */

  // ----------------------------------------------------------------
  // mount: 初始化 DOM 骨架
  // ----------------------------------------------------------------
  function mount(rootEl) {
    root = rootEl;
    root.innerHTML = `
      <div class="game-wrap">
        <img class="stage-bg" src="../asset/images/bg.png" alt="">
        <div class="game-main">
          <div class="hud" id="hud-bar">
            <div class="hud-left">
              <select class="lv-select" id="lv-select" title="选择关卡"></select>
              <span class="lv-name" id="lv-name"></span>
            </div>
            <div class="hud-right">
              <div class="steps-card" title="本关已走步数">
                <div class="steps-label">步数</div>
                <div class="steps-value" id="steps-value">0</div>
                <div class="steps-best" id="steps-best"></div>
              </div>
              <div class="hud-btns">
                <button class="hud-btn" id="btn-undo" title="撤销一步">↶ 撤销<span class="key">Z</span></button>
                <button class="hud-btn" id="btn-reset" title="重开本关">↻ 重开<span class="key">R</span></button>
                <button class="hud-btn" id="btn-prev" title="上一关">←<span class="key">P</span></button>
                <button class="hud-btn" id="btn-next" title="下一关">→<span class="key">N</span></button>
                <button class="hud-btn" id="btn-help" title="规则指引">❓<span class="key">?</span></button>
              </div>
            </div>
          </div>
          <div class="grid" id="grid"></div>
          <div class="hint-container" id="hint-container">
            <button id="btn-hint-toggle" class="hint-toggle-btn" title="点击获取下班妙计">💡 下班妙计</button>
            <div class="hint-bubble" id="hint-bubble" style="display: none;">
              <span class="hint-bubble-arrow"></span>
              <button class="hint-bubble-close" id="btn-hint-close" title="收起提示">×</button>
              <div class="hint-bubble-content" id="hint-text"></div>
            </div>
          </div>
        </div>
        <aside class="sidebar">
          <h3>当前制度</h3>
          <ul class="rules" id="rules"></ul>
          <div class="legend" title="字牌按词性分色">
            <span class="legend-item"><span class="legend-swatch legend-noun"></span>名词</span>
            <span class="legend-item"><span class="legend-swatch legend-verb"></span>动词</span>
            <span class="legend-item"><span class="legend-swatch legend-attr"></span>属性</span>
          </div>
          <div class="controls">
            <div class="key-row"><b>↑↓←→</b> 或 <b>WASD</b> 移动</div>
            <div class="key-row"><b>R</b> 重开 · <b>Z</b> 撤销 · <b>N</b> 下一关 · <b>P</b> 上一关</div>
            <div class="key-row" style="color:#999;font-size:11px;margin-top:6px">
              悬浮字牌可见词义
            </div>
          </div>
        </aside>
        
        <!-- 底部与左侧空间精心规划的小摆件摆设，画面饱满并可萌意 hover interactive 互动 -->
        <img class="ui-deco" src="../asset/images/icons/ui2_flower_planter.png" style="left: 210px; bottom: 35px; height: 50px;" title="猫茸茸花盆 - 戳一戳我！" alt="">
        <img class="ui-deco" src="../asset/images/icons/ui1_flower_grass_patch.png" style="left: 285px; bottom: 38px; height: 42px;" title="茁壮成长的嫩草 - 戳一戳我！" alt="">
        <img class="ui-deco" src="../asset/images/icons/ui2_flower_bush.png" style="left: 630px; bottom: 35px; height: 44px;" title="初夏小灌木 - 戳一戳我！" alt="">
        <img class="ui-deco" src="../asset/images/icons/ui1_flower_pair_left.png" style="left: 700px; bottom: 35px; height: 42px;" title="并肩开放的两朵红花 - 戳一戳我！" alt="">
        <img class="ui-deco" src="../asset/images/icons/ui1_landscape_frame_left.png" style="left: 55px; top: 195px; height: 75px;" title="像素山水小相框" alt="">

        <!-- 首次关卡封面 landing cover -->
        <div class="cover-overlay" id="cover-overlay" style="display:none">
          <img class="cover-bg" src="../asset/images/first.png" alt="cover">
          <button class="cover-start-btn" id="cover-start-btn" title="开始游戏">
            <img src="../asset/images/icons/start_game_button.png" alt="开始游戏">
          </button>
        </div>
      </div>
      <div class="overlay" id="overlay" style="display:none"></div>
      <div class="help-overlay" id="help-overlay" style="display:none">
        <img src="../asset/images/icons/ui2_cat_pillow.png" class="help-cat-deco" alt="cat">
        <div class="help-card" role="dialog" aria-label="规则指引">
          <button class="help-close" id="help-close" title="关闭" aria-label="关闭">×</button>
          <h2>规则指引</h2>
          <p class="help-intro">💼 你是被困在办公室的打工人，目标是走到电梯下班。</p>
          <ul>
            <li><b>移动</b>：方向键或 WASD。把自己推向制度牌或物体，就会尝试推动它。</li>
            <li><b>制度</b>来自地图上的三张连续字牌，例如 <span class="word-chip noun">人</span><span class="word-chip verb">可</span><span class="word-chip attr">推</span>。右侧"当前制度"只是实时投影。</li>
            <li><span class="word-chip noun">梯</span><span class="word-chip verb">为</span><span class="word-chip attr">归</span> 生效时，走到电梯即通关。</li>
            <li><span class="word-chip noun">门</span><span class="word-chip verb">禁</span><span class="word-chip attr">行</span> 会挡路；让工牌或审批章靠近门，并保持 <span class="word-chip noun">卡</span><span class="word-chip verb">开</span><span class="word-chip noun">门</span> 这类制度即可开门。</li>
            <li><b>常用操作</b>：Z 撤销，R 重开，N 下一关，? 重新打开本指引。</li>
          </ul>
          <div class="help-actions">
            <button class="help-start" id="help-start">开　始</button>
          </div>
        </div>
      </div>
    `;
    gridEl = root.querySelector("#grid");
    rulesEl = root.querySelector("#rules");
    hudEl = root.querySelector("#hud-bar");
    hintContainerEl = root.querySelector("#hint-container");
    hintToggleBtnEl = root.querySelector("#btn-hint-toggle");
    hintBubbleEl = root.querySelector("#hint-bubble");
    hintTextEl = root.querySelector("#hint-text");
    overlayEl = root.querySelector("#overlay");

    // 绑定提示气泡开关与关闭事件
    if (hintToggleBtnEl && hintBubbleEl) {
      hintToggleBtnEl.addEventListener("click", () => {
        const isHidden = hintBubbleEl.style.display === "none";
        hintBubbleEl.style.display = isHidden ? "block" : "none";
      });
    }
    const hintCloseBtnEl = root.querySelector("#btn-hint-close");
    if (hintCloseBtnEl && hintBubbleEl) {
      hintCloseBtnEl.addEventListener("click", (ev) => {
        ev.stopPropagation();
        hintBubbleEl.style.display = "none";
      });
    }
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
        cell.style.gridColumn = x + 1;
        cell.style.gridRow = y + 1;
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
          if (window.WORD_TABLE.nouns.includes(w))
            el.classList.add("tile-noun");
          else if (window.WORD_TABLE.verbs.includes(w))
            el.classList.add("tile-verb");
          else if (window.WORD_TABLE.attrs.includes(w))
            el.classList.add("tile-attr");
        }
      } else {
        el.classList.add("tile-obj");
      }

      // 属性状态
      const props = e.props instanceof Set ? e.props : new Set(e.props || []);
      if (props.has("YOU")) el.classList.add("is-you");
      if (props.has("WIN")) el.classList.add("is-win");
      if (props.has("LOSE")) el.classList.add("is-lose");
      if (props.has("STOP")) el.classList.add("is-stop");
      if (props.has("PUSH") && !isText) el.classList.add("is-push");
      if (props.has("PASSABLE")) el.classList.add("is-passable");

      el.style.gridColumn = e.x + 1;
      el.style.gridRow = e.y + 1;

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
        : a.desc || e.type;
      el.title = desc;

      gridEl.appendChild(el);
    }

    // HUD
    if (hudEl) {
      const nameEl = hudEl.querySelector("#lv-name");
      if (nameEl) {
        nameEl.textContent = lv.name ? `· ${lv.name}` : "";
      }
      const stepsEl = hudEl.querySelector("#steps-value");
      if (stepsEl) {
        stepsEl.textContent = typeof state.steps === "number" ? state.steps : 0;
      }
      const bestEl = hudEl.querySelector("#steps-best");
      if (bestEl && window.Game && Game.progress) {
        const rec = Game.progress.get(levelId);
        if (rec && typeof rec.best === "number") {
          bestEl.textContent = `最佳 ${rec.best}`;
        } else {
          bestEl.textContent = "";
        }
      }
    }

    // 规则栏
    if (rulesEl) {
      rulesEl.innerHTML = "";
      let rules = [];
      if (
        window.Game &&
        window.Game.rules &&
        typeof window.Game.rules.parse === "function"
      ) {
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
            try {
              txt = window.Game.rules.describe(r);
            } catch (e) {
              /* keep fallback */
            }
          }
          li.textContent = txt;
          // 按效果上色
          if (r.effect) li.dataset.effect = r.effect;
          rulesEl.appendChild(li);
        }
      }
    }

    // 提示的渲染与显示设定
    if (hintContainerEl && hintTextEl) {
      const prevHint = hintTextEl.textContent;
      hintTextEl.textContent = lv.hint || "";
      if (lv.hint) {
        hintContainerEl.style.display = "flex";
      } else {
        hintContainerEl.style.display = "none";
      }
      // 如果本关提示内容变了，默认收起气泡，不允许剧透
      if (hintBubbleEl && prevHint !== (lv.hint || "")) {
        hintBubbleEl.style.display = "none";
      }
    }

    // 胜负 overlay
    renderOverlay(win, lose);
  }

  function renderOverlay(win, lose) {
    if (!overlayEl) return;
    if (win) {
      // 拼接步数 / 最佳 / 新纪录
      let statsHtml = "";
      if (window.Game && Game.engine && Game.progress) {
        const st = Game.engine.getState();
        const steps = typeof st.steps === "number" ? st.steps : 0;
        const rec = Game.progress.get(st.levelId) || {};
        const prevBest = typeof rec.best === "number" ? rec.best : null;
        const isNewBest = prevBest == null || steps < prevBest;
        const bestNow = isNewBest ? steps : prevBest;
        statsHtml = `
          <div class="stats">
            本次 <span class="v">${steps}</span> 步
            · 最佳 <span class="v">${bestNow}</span> 步
            ${isNewBest ? '<span class="new-best">✨ 新纪录</span>' : ""}
          </div>`;
      }
      overlayEl.style.display = "flex";
      overlayEl.innerHTML = `
        <div class="banner banner-win">
          <img class="stamp-img" src="../asset/images/stamp_win.png" alt="打卡成功">
          ${statsHtml}
          <div class="hint-row">按 <b>N</b> 进入下一工位 · <b>R</b> 再玩一次</div>
        </div>`;
    } else if (lose) {
      overlayEl.style.display = "flex";
      overlayEl.innerHTML = `
        <div class="banner banner-lose">
          <img class="stamp-img" src="../asset/images/stamp_lose.png" alt="加班循环">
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
    if (hintContainerEl && hintTextEl) {
      hintTextEl.textContent = text || "";
      if (text) {
        hintContainerEl.style.display = "flex";
        if (hintBubbleEl) {
          hintBubbleEl.style.display = "block"; // 主动调用临时提示时，可以直接张开气泡
        }
      } else {
        hintContainerEl.style.display = "none";
        if (hintBubbleEl) {
          hintBubbleEl.style.display = "none";
        }
      }
    }
  }

  // ----------------------------------------------------------------
  // showWin: 主控可显式触发
  // ----------------------------------------------------------------
  function showWin() {
    renderOverlay(true, false);
  }

  window.Game = window.Game || {};
  window.Game.ui = { mount, render, showHint, showWin, getRoot: () => root };
})();
