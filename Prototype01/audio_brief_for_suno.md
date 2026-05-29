# 《准点下班》音频需求清单 —— Suno Brief

> 游戏定位：像素风益智小游戏「准点下班」。视觉是蜜桃马卡龙配色 + 萌系像素工牌风。
> 整体气质关键词：**治愈、活泼、轻松、温暖、奶油感、办公室小确幸、不带压力**。
> 风格参考：动森 / 星露谷 / 节奏医生 / Mini Metro 的温柔感 + 8-bit 复古玩具感。

---

## 全局音频风格指南（给 Suno 的统一前缀）

- **音色**：chiptune / 8-bit / 16-bit pixel game style，加入轻量真实乐器（玩具钢琴 toy piano、马林巴 marimba、木琴 glockenspiel、ukulele、手风琴、柔和合成器 soft synth pad）
- **节奏感**：轻快但不紧张，BPM 90–115
- **调性**：大调（C major / F major / G major 优先），避免任何小调忧郁感
- **混音**：低饱和、低失真、留白多、不要重低音、不要鼓机轰击
- **情绪禁区**：❌ 紧张、❌ 史诗、❌ 黑暗、❌ 战斗感、❌ 电子舞曲、❌ 人声歌词

---

## 1. BGM（主背景音乐）

| 项目 | 内容 |
|---|---|
| **用途** | 游戏主界面 + 关卡进行中全程循环播放 |
| **时长** | **60–90 秒**（一个完整 loop 段落） |
| **是否循环** | ✅ **必须无缝循环**（首尾衔接自然，无明显断点） |
| **风格** | 治愈系 lo-fi chiptune + toy piano + ukulele，慢悠悠摇摆感 |
| **BPM** | 95–105 |
| **乐器** | 玩具钢琴主旋律 + 马林巴和弦垫 + 轻拨 ukulele + 极轻的手指鼓 / shaker |
| **情绪** | 像周五下午三点的办公室，阳光斜照在桌上，泡了一杯热茶。轻松、慵懒、有一点点小期待 |
| **Suno Prompt 建议** | `cozy lofi chiptune, toy piano lead, soft marimba, ukulele, gentle shaker, 100 bpm, C major, seamless loop, healing, warm office afternoon vibe, no vocals, no drums kick, peach pastel mood` |

---

## 2. 移动音效（角色/方块移动）

| 项目 | 内容 |
|---|---|
| **用途** | 玩家每次推动方块 / 角色走一格时触发 |
| **时长** | **0.1–0.2 秒**（极短，高频触发不能腻） |
| **是否循环** | ❌ 不循环，one-shot |
| **风格** | 一颗圆润的小 "啵" 或 "嘟"，像果冻被轻按一下 |
| **音色** | 短促的 8-bit blip + 一点点木质感（木鱼 / 玩具琴单音） |
| **情绪** | 软糯、Q 弹、不刺耳 |
| **Suno Prompt 建议** | `short cute 8-bit blip sound effect, soft pop, jelly bounce, marimba single note, 0.15 seconds, pixel game footstep, no reverb` |
| **备注** | 建议出 2–3 个微变体轮播，避免单调 |

---

## 3. 按钮音效（UI 点击 / 菜单确认）

| 项目 | 内容 |
|---|---|
| **用途** | 点击按钮、切换菜单、确认选项 |
| **时长** | **0.15–0.3 秒** |
| **是否循环** | ❌ 不循环，one-shot |
| **风格** | 清脆的 "叮" 或 "嗒"，带一点点上扬尾音，有反馈感但不尖锐 |
| **音色** | 玻璃风铃 / 三角铁 / 玩具琴高音 + 轻微 8-bit click |
| **情绪** | 干净、确定、令人安心 |
| **Suno Prompt 建议** | `cute UI click sound, glockenspiel ding, soft chime, pixel game button confirm, 0.2 seconds, bright friendly, no reverb tail` |
| **备注** | 可选做两版：①「悬停 hover」更轻；②「确认 confirm」稍亮一点 |

---

## 4. 胜利音效（通关 / 准点下班成功）

| 项目 | 内容 |
|---|---|
| **用途** | 玩家成功完成关卡触发，配合 `stamp_win.png` 印章弹出 |
| **时长** | **1.5–2.5 秒** |
| **是否循环** | ❌ 不循环，one-shot |
| **风格** | 一小段欢快上行的 "叮当当～♪"，最后落在一个明亮的大调和弦上 |
| **音色** | 玩具钢琴 + 木琴 + 一抹弦乐 pad + 末尾一颗小 "ding" |
| **情绪** | 像盖章那一刻的爽快 + 走出公司大门的轻松微笑 |
| **Suno Prompt 建议** | `cute victory jingle, pixel game level clear, ascending toy piano arpeggio, glockenspiel sparkle, ending on bright major chord, 2 seconds, warm joyful, healing, no vocals` |

---

## 5. 失败音效（关卡失败 / 加班了）

| 项目 | 内容 |
|---|---|
| **用途** | 玩家未能完成目标触发，配合 `stamp_lose.png` 印章 |
| **时长** | **1.2–1.8 秒** |
| **是否循环** | ❌ 不循环，one-shot |
| **风格** | 一小段下行的 "嘟～噜～哒"，软软地泄气，**绝不刺耳、绝不悲伤** |
| **音色** | 玩具钢琴下行三连音 + 一颗温柔的低音 "噗" |
| **情绪** | 像猫咪从桌上滑下去那种无奈又可爱的感觉，让人想笑着再来一次 |
| **Suno Prompt 建议** | `cute fail sound, pixel game game-over jingle, gentle descending toy piano, soft sigh, playful not sad, 1.5 seconds, healing pastel mood, no harsh tones, no minor key drama` |

---

## 总览表

| # | 名称 | 时长 | 循环 | 触发频率 |
|---|---|---|---|---|
| 1 | BGM | 60–90 s | ✅ 无缝循环 | 全程 |
| 2 | 移动音效 | 0.1–0.2 s | ❌ | 高频 |
| 3 | 按钮音效 | 0.15–0.3 s | ❌ | 中频 |
| 4 | 胜利音效 | 1.5–2.5 s | ❌ | 低频（每关一次） |
| 5 | 失败音效 | 1.2–1.8 s | ❌ | 低频 |

---

## 给 Suno 的统一注意事项

1. **全部无人声**（no vocals / no lyrics）
2. **全部大调**，禁止小调忧郁
3. **统一调性家族**：建议 BGM 和音效都落在 C / F / G 大调附近，避免冲突
4. **导出格式**：WAV 优先（音效需要无损），BGM 可 MP3 320k
5. **风格一致性 > 单曲精彩**：宁可朴素一点，也要五个音频听起来像「一家人」
