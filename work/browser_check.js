const fs = require("fs");
const http = require("http");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SITE_DIR = path.join(ROOT, "site");
const WORK_DIR = path.join(ROOT, "work");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const DEBUG_PORT = 9348;
const OFFLINE_HTML = path.join(
  ROOT,
  "outputs",
  "金铲铲之战_S19棱彩音乐盛典_阵容搭配器.html"
);
const PROFILE_DIR = path.join(WORK_DIR, "chrome-browser-check");
const PUBLIC_URL = process.env.JCC_BROWSER_URL || "";
const REPORT_NAME = PUBLIC_URL ? "verify_report_public.json" : "verify_report.json";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function startServer() {
  const server = http.createServer((request, response) => {
    try {
      const requestUrl = new URL(request.url, "http://127.0.0.1");
      let pathname = decodeURIComponent(requestUrl.pathname);
      if (pathname === "/") pathname = "/index.html";
      const filePath = path.resolve(SITE_DIR, `.${pathname}`);
      if (!filePath.startsWith(path.resolve(SITE_DIR) + path.sep)) {
        response.writeHead(403);
        response.end("Forbidden");
        return;
      }
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        response.writeHead(404);
        response.end("Not found");
        return;
      }
      response.writeHead(200, {
        "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      fs.createReadStream(filePath).pipe(response);
    } catch (error) {
      response.writeHead(500);
      response.end(String(error));
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
    this.ws = new WebSocket(wsUrl);
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      const listeners = this.events.get(message.method) || [];
      for (const listener of listeners) listener(message.params);
    });
  }

  on(method, listener) {
    if (!this.events.has(method)) this.events.set(method, []);
    this.events.get(method).push(listener);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    try {
      this.ws.close();
    } catch (error) {
      // Ignore close errors during cleanup.
    }
  }
}

async function waitForHttp(url, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch (error) {
      // Chrome is still starting.
    }
    await sleep(200);
  }
  throw new Error(`等待 Chrome 调试端口超时：${url}`);
}

async function main() {
  fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  let server = null;
  let siteUrl = PUBLIC_URL;
  if (!siteUrl) {
    const started = await startServer();
    server = started.server;
    siteUrl = `http://127.0.0.1:${started.port}/`;
  }
  console.log(`验证目标：${siteUrl}`);
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${PROFILE_DIR}`,
      "--window-size=1440,1100",
      "about:blank"
    ],
    { stdio: "ignore", windowsHide: true }
  );

  const results = [];
  const runtimeErrors = [];
  let cdp;
  try {
    await waitForHttp(`http://127.0.0.1:${DEBUG_PORT}/json/version`, 15000);
    const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
    const page = targets.find((target) => target.type === "page");
    if (!page) throw new Error("未找到 Chrome 页面目标");
    cdp = new CdpClient(page.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    cdp.on("Runtime.exceptionThrown", (params) => {
      runtimeErrors.push(
        params.exceptionDetails?.exception?.description ||
          params.exceptionDetails?.text ||
          "unknown runtime exception"
      );
    });

    const evaluate = async (expression) => {
      const response = await cdp.send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true
      });
      if (response.exceptionDetails) {
        throw new Error(
          `页面脚本执行失败：${response.exceptionDetails.exception?.description || response.exceptionDetails.text}`
        );
      }
      return response.result.value;
    };
    const waitFor = async (expression, timeoutMs = 12000) => {
      const started = Date.now();
      let lastValue;
      while (Date.now() - started < timeoutMs) {
        lastValue = await evaluate(expression);
        if (lastValue) return lastValue;
        await sleep(150);
      }
      throw new Error(`等待条件超时：${expression}（最后值：${JSON.stringify(lastValue)}）`);
    };
    const check = (name, pass, detail) => {
      results.push({ name, pass: Boolean(pass), detail });
      if (!pass) console.error(`FAIL ${name}: ${detail}`);
    };
    const screenshot = async (fileName) => {
      const response = await cdp.send("Page.captureScreenshot", {
        format: "png",
        fromSurface: true
      });
      fs.writeFileSync(path.join(WORK_DIR, fileName), Buffer.from(response.data, "base64"));
    };
    const setViewport = async (width, height) => {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: width <= 500
      });
    };
    const navigate = async (url) => {
      await cdp.send("Page.navigate", { url });
      await waitFor(
        "document.readyState === 'complete' && Boolean(window.__JCC_BOOT_INFO__) && Boolean(window.__JCC_APP_STARTED__)",
        20000
      );
      await sleep(500);
    };

    // Desktop site checks.
    await setViewport(1440, 1100);
    await navigate(siteUrl);
    const siteBoot = await evaluate(`({
      boot: window.__JCC_BOOT_INFO__,
      badge: document.getElementById("versionBadge").textContent,
      phases: [...document.querySelectorAll("#phaseGuide .phase-card")].map(card => ({
        key: card.dataset.phaseKey,
        label: card.querySelector(".phase-step").innerText.trim(),
        title: card.querySelector("h3").innerText.trim(),
        units: card.querySelectorAll(".phase-unit").length
      })),
      counts: {
        units: window.__JCC_APP_DATA__.units.length,
        traits: window.__JCC_APP_DATA__.traits.length,
        items: window.__JCC_APP_DATA__.items.length
      }
    })`);
    check("站点启动读取云端 data.json", siteBoot.boot?.mode === "site" && siteBoot.boot?.source === "云端 data.json", siteBoot.boot);
    check("版本徽标显示 19.2d", siteBoot.badge.includes("19.2d"), siteBoot.badge);
    check("全量资料 94 弈子 / 49 羁绊 / 150 装备", siteBoot.counts.units === 94 && siteBoot.counts.traits === 49 && siteBoot.counts.items === 150, siteBoot.counts);
    check("默认展示三阶段运营节奏", siteBoot.phases.length === 3 && ["前期", "中期", "后期"].every((label, index) => siteBoot.phases[index].label.includes(label)), siteBoot.phases);
    check("离子火花三阶段人数为 4 / 7 / 9", siteBoot.phases.map((p) => p.units).join(",") === "4,7,9", siteBoot.phases.map((p) => p.units));

    // Phase loading and icons.
    for (const [phase, expected] of [["early", 4], ["mid", 7], ["late", 9]]) {
      await evaluate(`document.querySelector('[data-action="apply-phase"][data-preset="ionic"][data-phase="${phase}"]').click()`);
      await waitFor(
        `(() => {
          const ok = (list, need) => [...document.querySelectorAll(list)].filter(img => img.complete && img.naturalWidth > 0).length >= need;
          return ok("#boardGrid .avatar-img", Math.min(${expected}, 4)) && ok("#boardGrid .equip-mini .item-icon", 1) && ok("#phaseGuide .avatar-img", 3) && ok("#phaseGuide .item-icon", 3);
        })()`,
        12000
      ).catch(() => {});
      await sleep(200);
      const state = await evaluate(`({
        name: document.getElementById("lineupName").value,
        filled: document.querySelectorAll("#boardGrid .board-slot.filled").length,
        active: document.querySelector("#phaseGuide .phase-card.active")?.dataset.phaseKey || "",
        boardIconLoaded: [...document.querySelectorAll("#boardGrid .avatar-img")].filter(img => img.complete && img.naturalWidth > 0).length,
        equipIconLoaded: [...document.querySelectorAll("#boardGrid .equip-mini .item-icon")].filter(img => img.complete && img.naturalWidth > 0).length,
        phaseIconLoaded: [...document.querySelectorAll("#phaseGuide .avatar-img")].filter(img => img.complete && img.naturalWidth > 0).length,
        phaseItemLoaded: [...document.querySelectorAll("#phaseGuide .item-icon")].filter(img => img.complete && img.naturalWidth > 0).length
      })`);
      check(`载入${phase}阶段：${expected} 人`, state.filled === expected && state.active === phase, state);
      check(`${phase}阶段真实头像与装备图标可见`, state.boardIconLoaded >= Math.min(expected, 4) && state.equipIconLoaded >= 1 && state.phaseIconLoaded >= 3 && state.phaseItemLoaded >= 3, state);
    }
    const itemOnlyInfo = await evaluate(`(() => {
      const tags = [...document.querySelectorAll("#phaseGuide .phase-item-tag")];
      const filled = [...document.querySelectorAll("#boardGrid .equip-mini.filled")];
      const empty = [...document.querySelectorAll("#boardGrid .equip-mini.empty")];
      const fallbackTexts = [...document.querySelectorAll("#phaseGuide .item-icon-fallback, #boardGrid .item-icon-fallback")].map(el => el.textContent.trim());
      return {
        tags: tags.length,
        tagText: tags.map(el => el.innerText.trim()).join(""),
        tagIcons: tags.filter(el => {
          const img = el.querySelector(".item-icon");
          return img && img.complete && img.naturalWidth > 0;
        }).length,
        boardFilled: filled.length,
        boardText: filled.map(el => el.innerText.trim()).join(""),
        boardEmpty: empty.length,
        boardEmptyTexts: [...new Set(empty.map(el => el.innerText.trim()))],
        gearOwners: document.querySelectorAll("#phaseGuide .phase-gear-owner .avatar").length,
        gearOwnerIcons: [...document.querySelectorAll("#phaseGuide .phase-gear-owner .avatar-img")].filter(img => img.complete && img.naturalWidth > 0).length,
        fallbackCjk: fallbackTexts.filter(text => /[\\u4e00-\\u9fff]/.test(text)).length
      };
    })()`);
    check(
      "工坊装备仅展示真实图标且不出现中文",
      itemOnlyInfo.tags >= 3 &&
        itemOnlyInfo.tagText === "" &&
        itemOnlyInfo.tagIcons >= 3 &&
        itemOnlyInfo.boardFilled >= 1 &&
        itemOnlyInfo.boardText === "" &&
        itemOnlyInfo.boardEmpty >= 1 &&
        itemOnlyInfo.boardEmptyTexts.length === 1 &&
        itemOnlyInfo.boardEmptyTexts[0] === "+" &&
        itemOnlyInfo.gearOwners >= 3 &&
        itemOnlyInfo.gearOwnerIcons >= 3 &&
        itemOnlyInfo.fallbackCjk === 0,
      itemOnlyInfo
    );

    await evaluate(`(() => {
      const slot = [...document.querySelectorAll("#boardGrid .board-slot.filled")].find(el => el.querySelector(".equip-mini.filled"));
      if (slot) slot.click();
    })()`);
    await sleep(800);
    const modalItems = await evaluate(`(() => {
      const slots = [...document.querySelectorAll("#modalContent .equip-slots .equip-slot")];
      const filled = slots.filter(el => el.classList.contains("filled"));
      return {
        open: document.getElementById("modal").classList.contains("open"),
        slotCount: slots.length,
        filled: filled.length,
        filledIcons: filled.filter(el => {
          const img = el.querySelector(".item-icon");
          return img && img.complete && img.naturalWidth > 0;
        }).length,
        extraText: slots.map(el => el.innerText).join("").replace(/[×+\\s]/g, ""),
        details: document.querySelectorAll("#modalContent .equipped-details").length,
        fallbackCjk: [...document.querySelectorAll("#modalContent .item-icon-fallback")].filter(el => /[\\u4e00-\\u9fff]/.test(el.textContent)).length
      };
    })()`);
    check(
      "弈子装备槽仅展示真实图标与卸下/空位符号",
      modalItems.open &&
        modalItems.slotCount === 3 &&
        modalItems.filled >= 1 &&
        modalItems.filledIcons >= 1 &&
        modalItems.extraText === "" &&
        modalItems.details === 0 &&
        modalItems.fallbackCjk === 0,
      modalItems
    );
    await screenshot("verify-modal-desktop.png");
    await evaluate(`document.querySelector(".modal-close").click()`);
    await sleep(200);

    const ionicTraits = await evaluate(`({
      text: document.querySelector("#lineupName").value,
      active: [...document.querySelectorAll("#traitProgress .trait-row.active")].map(row => row.querySelector(".trait-summary-name").innerText + ":" + row.querySelector(".trait-count").innerText)
    })`);
    check("离子火花后期完整开出 7 离子火花", ionicTraits.active.some((text) => text.includes("离子火花:7 人")), ionicTraits);
    await screenshot("verify-workspace-desktop.png");

    // Trait codex checks and screenshot.
    await evaluate(`document.querySelector('[data-tab="traits"]').click(); window.scrollTo(0, 0);`);
    await sleep(1200);
    const traitsInfo = await evaluate(`(() => {
      const grid = document.getElementById("traitCodexGrid");
      const cards = [...grid.querySelectorAll(".trait-codex-card")];
      const first = cards[0];
      const detailed = cards.find(card => card.querySelectorAll(".trait-tier-row").length > 0);
      return {
        count: cards.length,
        columns: getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length,
        firstHasIcon: Boolean(first.querySelector(".trait-card-icon")),
        firstTitle: first.querySelector("h3")?.innerText,
        detailedTitle: detailed?.querySelector("h3")?.innerText,
        detailedTiers: detailed?.querySelectorAll(".trait-tier-row").length || 0,
        detailedMembers: detailed?.querySelectorAll(".member-chip").length || 0,
        detailedHeight: Math.round(detailed?.getBoundingClientRect().height || 0),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        iconsLoaded: [...document.querySelectorAll("#traitCodexGrid .trait-icon")].filter(img => img.complete && img.naturalWidth > 0).length
      };
    })()`);
    check("羁绊图鉴渲染 49 张卡片且桌面为多列布局", traitsInfo.count === 49 && traitsInfo.columns >= 2, traitsInfo);
    check("羁绊图鉴卡片含真实图标、分档与成员区", traitsInfo.firstHasIcon && traitsInfo.detailedTiers >= 1 && traitsInfo.detailedMembers >= 1 && traitsInfo.iconsLoaded >= 3, traitsInfo);
    check("羁绊图鉴无横向溢出", traitsInfo.overflow <= 1, traitsInfo.overflow);
    await screenshot("verify-traits-desktop.png");

    // Search filter inside trait codex.
    await evaluate(`(() => {
      const input = document.getElementById("traitCodexSearch");
      input.value = "离子火花";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);
    await sleep(250);
    const filteredTraits = await evaluate(`({ count: document.querySelectorAll("#traitCodexGrid .trait-codex-card").length, text: document.querySelector("#traitCodexCount").textContent })`);
    check("羁绊图鉴搜索筛选正常", filteredTraits.count >= 1 && filteredTraits.text.includes("49"), filteredTraits);
    await evaluate(`(() => {
      const input = document.getElementById("traitCodexSearch");
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    })()`);

    // Item codex real icons.
    await evaluate(`document.querySelector('[data-tab="items"]').click(); window.scrollTo(0, 0);`);
    await sleep(900);
    const itemsInfo = await evaluate(`({
      cards: document.querySelectorAll("#itemCodexGrid .item-card").length,
      loaded: [...document.querySelectorAll("#itemCodexGrid .item-icon")].filter(img => img.complete && img.naturalWidth > 0).length,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    })`);
    check("装备图鉴 150 张卡片且真实图标加载", itemsInfo.cards === 150 && itemsInfo.loaded >= 8, itemsInfo);
    check("装备图鉴无横向溢出", itemsInfo.overflow <= 1, itemsInfo.overflow);
    await screenshot("verify-items-desktop.png");

    // Official notice auto-sync view.
    await evaluate(`document.querySelector('[data-tab="patch"]').click(); window.scrollTo(0, 0);`);
    await sleep(600);
    const patchInfo = await evaluate(`({
      subtitle: document.getElementById("patchSubtitle").textContent,
      summaryTag: document.querySelector("#patchSummary .patch-tag")?.textContent || "",
      cards: document.querySelectorAll("#patchGrid .patch-card").length,
      rows: document.querySelectorAll("#patchGrid .change-row, #patchGrid .change-note").length,
      url: document.querySelector("#patchSummary a")?.href || "",
      sourceText: document.getElementById("sourceStrip").innerText,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    })`);
    check(
      "最新公告页展示官方自动同步信息与调整内容",
      patchInfo.subtitle.includes("19.2d") &&
        patchInfo.subtitle.includes("2026-12-24 12:00") &&
        patchInfo.summaryTag.includes("官方自动同步") &&
        patchInfo.cards >= 5 &&
        patchInfo.rows >= 10 &&
        patchInfo.url === "https://jcc.qq.com/news.html" &&
        patchInfo.sourceText.includes("腾讯游戏官方公告接口") &&
        patchInfo.sourceText.includes("定时抓取官方最新公告"),
      patchInfo
    );
    check("最新公告页无横向溢出", patchInfo.overflow <= 1, patchInfo.overflow);
    await screenshot("verify-patch-desktop.png");

    // Update check against unchanged data.json.
    await evaluate(`document.getElementById("checkUpdateBtn").click()`);
    await waitFor(`document.getElementById("updateStatus").textContent.includes("已是最新资料")`, 8000);
    const updateStatus = await evaluate(`document.getElementById("updateStatus").textContent`);
    check("站内检查更新可获取云端资料并判断版本一致", updateStatus.includes("19.2d"), updateStatus);

    // Mobile 390px layout and no overflow.
    await setViewport(390, 844);
    await navigate(siteUrl);
    const mobileInfo = await evaluate(`({
      boot: window.__JCC_BOOT_INFO__,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      phaseCards: document.querySelectorAll("#phaseGuide .phase-card").length,
      phaseColumns: getComputedStyle(document.querySelector("#phaseGuide .phase-grid")).gridTemplateColumns.split(" ").filter(Boolean).length,
      bodyWidth: document.body.getBoundingClientRect().width,
      imagesLoaded: [...document.querySelectorAll("#phaseGuide .avatar-img")].filter(img => img.complete && img.naturalWidth > 0).length
    })`);
    check("390px 移动端无横向溢出且三阶段单列显示", mobileInfo.overflow <= 1 && mobileInfo.phaseCards === 3 && mobileInfo.phaseColumns === 1, mobileInfo);
    await sleep(700);
    await screenshot("verify-mobile390.png");
    await evaluate(`document.querySelector('[data-tab="traits"]').click(); window.scrollTo(0, 0);`);
    await sleep(900);
    const mobileTraits = await evaluate(`({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      columns: getComputedStyle(document.getElementById("traitCodexGrid")).gridTemplateColumns.split(" ").filter(Boolean).length,
      cards: document.querySelectorAll("#traitCodexGrid .trait-codex-card").length
    })`);
    check("390px 羁绊图鉴单列显示且无横向溢出", mobileTraits.overflow <= 1 && mobileTraits.columns === 1 && mobileTraits.cards === 49, mobileTraits);
    await screenshot("verify-traits-mobile390.png");

    // Offline single-file check with embedded icons.
    await setViewport(1440, 1100);
    const fileUrl = new URL(`file:///${OFFLINE_HTML.replace(/\\/g, "/")}`).href;
    await navigate(fileUrl);
    const offlineInfo = await evaluate(`({
      boot: window.__JCC_BOOT_INFO__,
      updateHidden: document.getElementById("checkUpdateBtn").hidden || getComputedStyle(document.getElementById("checkUpdateBtn")).display === "none",
      phaseCards: document.querySelectorAll("#phaseGuide .phase-card").length,
      firstAvatarSrc: document.querySelector("#phaseGuide .avatar-img")?.src.slice(0, 22) || "",
      avatarLoaded: [...document.querySelectorAll("#phaseGuide .avatar-img")].filter(img => img.complete && img.naturalWidth > 0).length,
      itemLoaded: [...document.querySelectorAll("#phaseGuide .item-icon")].filter(img => img.complete && img.naturalWidth > 0).length
    })`);
    check("离线单文件使用内嵌资料与内嵌真实图标", offlineInfo.boot?.mode === "offline" && offlineInfo.phaseCards === 3 && offlineInfo.avatarLoaded >= 5 && offlineInfo.itemLoaded >= 3 && offlineInfo.firstAvatarSrc.startsWith("data:image/"), offlineInfo);
    check("离线单文件隐藏云端检查按钮", offlineInfo.updateHidden === true, offlineInfo.updateHidden);
    await evaluate(`document.querySelector('[data-action="preset"][data-preset="heartsteel"]').click()`);
    await sleep(500);
    await evaluate(`document.querySelector('[data-action="apply-phase"][data-preset="heartsteel"][data-phase="mid"]').click()`);
    await sleep(600);
    const offlineHeartsteel = await evaluate(`({
      name: document.getElementById("lineupName").value,
      filled: document.querySelectorAll("#boardGrid .board-slot.filled").length,
      activeIonic: [...document.querySelectorAll("#traitProgress .trait-row.active")].map(row => row.querySelector(".trait-summary-name").innerText)
    })`);
    check("离线单文件可载入心之钢中期 7 人阵容", offlineHeartsteel.filled === 7 && offlineHeartsteel.name.includes("心之钢") && offlineHeartsteel.activeIonic.includes("心之钢"), offlineHeartsteel);
    await screenshot("verify-offline-desktop.png");

    check("页面运行期间无未捕获脚本异常", runtimeErrors.length === 0, runtimeErrors);
  } finally {
    try {
      if (cdp) {
        await cdp.send("Browser.close").catch(() => {});
        cdp.close();
      }
    } catch (error) {
      // Ignore cleanup errors.
    }
    await sleep(500);
    try {
      if (!chrome.killed) chrome.kill();
    } catch (error) {
      // Ignore cleanup errors.
    }
    if (server) await new Promise((resolve) => server.close(resolve));
  }

  const passed = results.filter((item) => item.pass).length;
  const report = { passed, total: results.length, runtimeErrors, results };
  fs.writeFileSync(
    path.join(WORK_DIR, REPORT_NAME),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8"
  );
  console.log(JSON.stringify({ passed, total: results.length, runtimeErrors }, null, 2));
  for (const item of results) {
    console.log(`${item.pass ? "PASS" : "FAIL"} ${item.name}${item.pass ? "" : ` :: ${JSON.stringify(item.detail)}`}`);
  }
  if (passed !== results.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
