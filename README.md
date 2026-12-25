# 金铲铲之战 S19「棱彩音乐盛典」棱彩阵容工坊

一个可自由搭配阵容、查看全英雄羁绊与装备的静态网页。当前资料为 **19.2 基础数据 + 官方 19.2d 调整（2026-12-24 12:00 生效）**，包含：

- 94 名弈子、49 项羁绊、150 项装备与转职/专属物品。
- 293 张真实游戏图标：弈子头像、羁绊图标、装备图标，全部已本地化到 `site/icons/`。
- 3 套示例阵容：离子火花 7、五杀乐队 7、心之钢 7。
- 每套示例均有 **前期 → 中期 → 后期** 三阶段路线，包含阶段人口、推荐弈子、带装思路、装备优先级与节奏要点，可一键载入某一阶段后继续编辑。
- 手动上阵、装备配置、智能补全、羁绊进度、保存方案、复制摘要、导出 JSON。
- 重排后的羁绊图鉴：真实图标标题区、分档效果条、成本色点成员区，桌面多列 / 手机单列。
- 自动更新机制：GitHub Actions 定时抓取 **腾讯官方最新更新公告** 与 AITFT 基础资料、下载新图标、校验后重建并部署站点；页面启动优先读取同源 `data.json`，失败时回退内嵌数据。

**在线访问（公开）：** <https://xtaps.github.io/jcc-s19-lineup/>

**GitHub 仓库：** <https://github.com/xtaps/jcc-s19-lineup>

> 本项目是第三方整理与阵容规划工具，不是腾讯官方页面，也非强度榜；具体数值与阵容强度以游戏内实战为准。

## 分享给朋友

直接把公开链接发给朋友即可，无需你的电脑开机，也无需对方安装任何东西：

<https://xtaps.github.io/jcc-s19-lineup/>

移动端 390px 宽度已适配，无横向溢出。

## 其他查看方式

- 离线单文件（真实图标已内嵌，可直接双击打开）：`outputs/金铲铲之战_S19棱彩音乐盛典_阵容搭配器.html`
- 静态站入口：`site/index.html`
- 本地预览静态站（含 `data.json` 读取流程）：

```powershell
node work/serve_site.js
# 浏览器打开 http://127.0.0.1:8080/
```

## 自动更新机制（GitHub Actions）

仓库已带 `.github/workflows/update-catalog.yml`：

- 每天北京时间 **06:00** 自动运行，也可在 Actions 页点击 **Run workflow** 手动触发；推送到 `main` 且涉及 `work/**`、`site/**` 或工作流文件时也会运行。
- **官方公告自动抓取**：调用腾讯游戏官方公告列表接口 `https://apps.game.qq.com/cmc/cross?...` 选中最新版本更新公告，再按官方签名规则调用 `complexDetail` 详情接口，清洗 HTML 实体与标签后解析为分节条目，仅在内容变化时写入 `work/official_notice.json`。
- **基础资料自动抓取**：请求 `https://jcc.aitft.com/jcc.js` 自动发现最新 `/jcc-s\d+\.json`，抓取弈子、羁绊、装备与图标路径；与旧数据合并，保留旧资料里更完整的羁绊档位说明。
- **公告合并规则**：官方公告版本与人工精编的 19.2d 一致时，页面沿用精编章节排版，但标题、发布时间、生效时间、摘要、来源链接均取自官方接口；若官方发布更新的版本，则自动切换为该公告解析出的章节，并明确标注「公告已自动同步 · 数值调整待资料源跟进」，不会把旧版修正套到新版本上。
- **图标与构建**：下载新增/缺失图标到 `site/icons/`，更新 `site/data.json`，校验 94 弈子 / 49 羁绊 / 150 装备 / 293 图标 / 9 个阶段与公告字段，再构建 `site/index.html` 与离线单文件。
- **有变化才提交**：仅当公告、基础资料、图标或站点有变化时才提交并推送 `main`，随后部署 GitHub Pages。
- **站内检查更新**：访客打开页面时优先请求同源 `data.json`；失败则回退 HTML 内嵌资料。右上角「检查更新」可手动拉取同源新资料，有新版本时自动刷新。

## 自动更新边界

- 自动更新覆盖：腾讯官方最新版本更新公告的标题、版本号、发布/生效时间、摘要、官方链接与分节正文；AITFT 当前赛季 JSON 中的弈子、羁绊、装备、图标与基础说明。
- 新公告刚发布时，页面会先自动显示公告内容；弈子/羁绊/装备的具体数值能否立即按新公告变化，取决于官方正文解析与 AITFT 基础资料是否已跟进。页面会区分「公告已同步」与「数值已合并」，不把未应用的数值说成已生效。
- 数据源或公告接口若结构大改，校验/抓取会失败并阻止发布错误站点；已上线版本保持不变，等待修复。
- 三阶段运营思路属于编辑整理，会随基础数据更新保留；不会按实时胜率自动改写。
- 数据源为第三方 AITFT 资料站（<https://jcc.aitft.com/jcc/database>）。

## 本地重新生成

```powershell
node work/fetch_latest_catalog.js --write   # 抓取最新基础资料，仅在变化时写文件
node work/fetch_latest_notice.js --write    # 抓取腾讯官方最新更新公告，仅在变化时写文件
node work/build_season_data.js              # 合并公告与精编内容并生成 work/season_data_192d.json
node work/prepare_assets.js                 # 下载缺失图标并生成 site/data.json
node work/validate_data.js                  # 校验数据、图标、三阶段阵容与公告字段
node work/build_web.js                      # 生成 site/index.html 与离线单文件
node work/browser_check.js                  # 无头 Chrome 交互与截图检查
node work/test_notice_switch.js             # 模拟新版本公告，验证自动切换与保护逻辑
```

要求 Node.js 24（使用原生 `fetch`、`WebSocket`）与 Chrome；不依赖 npm 安装。

## 目录说明

- `site/`：可部署静态站（`index.html`、`data.json`、`icons/`、`.nojekyll`、`404.html`）。
- `work/`：数据抓取、公告抓取、资料合并、图标下载、构建、校验、测试脚本及中间数据。
- `outputs/`：离线单文件、Excel / Markdown 资料、构建清单、部署说明与压缩包。
- `release/jcc-s19-site/`：可直接推送或已推送 GitHub 的精简仓库包。
- `.github/workflows/update-catalog.yml`：每日定时更新与 Pages 部署工作流。
