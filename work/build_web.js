const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const TEMPLATE_PATH = path.join(ROOT, "work", "app_template.html");
const APP_JS_PATH = path.join(ROOT, "work", "app.js");
const ICON_MAP_PATH = path.join(ROOT, "work", "icon_map.json");
const SITE_DIR = path.join(ROOT, "site");
const SITE_DATA_PATH = path.join(SITE_DIR, "data.json");
const OUTPUT_DIR = path.join(ROOT, "outputs");
const OFFLINE_HTML_PATH = path.join(
  OUTPUT_DIR,
  "金铲铲之战_S19棱彩音乐盛典_阵容搭配器.html"
);

function escapeForScript(jsonText) {
  return jsonText
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function mimeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml"
  };
  return map[ext] || "application/octet-stream";
}

function main() {
  const template = fs.readFileSync(TEMPLATE_PATH, "utf8");
  const appJs = fs.readFileSync(APP_JS_PATH, "utf8");
  for (const placeholder of [
    "__SEASON_DATA__",
    "__APP_JS__",
    "__ICON_DATA__",
    "__BOOT_MODE__"
  ]) {
    if (!template.includes(placeholder)) {
      throw new Error(`Template placeholder is missing: ${placeholder}`);
    }
  }
  if (!fs.existsSync(SITE_DATA_PATH)) {
    throw new Error("site/data.json 不存在，请先运行 node work/prepare_assets.js");
  }
  if (!fs.existsSync(ICON_MAP_PATH)) {
    throw new Error("work/icon_map.json 不存在，请先运行 node work/prepare_assets.js");
  }

  const data = JSON.parse(fs.readFileSync(SITE_DATA_PATH, "utf8"));
  const iconMap = JSON.parse(fs.readFileSync(ICON_MAP_PATH, "utf8"));
  const offlineIconData = {};
  for (const [source, relative] of Object.entries(iconMap)) {
    const filePath = path.join(SITE_DIR, relative);
    if (!fs.existsSync(filePath)) {
      throw new Error(`图标文件缺失：${relative}（来源 ${source}）`);
    }
    const buffer = fs.readFileSync(filePath);
    offlineIconData[relative] = `data:${mimeFor(filePath)};base64,${buffer.toString("base64")}`;
  }

  const inlineData = escapeForScript(JSON.stringify(data));
  const renderHtml = (mode, iconData) => {
    const iconPayload = escapeForScript(JSON.stringify(iconData));
    return template
      .replace("__BOOT_MODE__", () => mode)
      .replace("__ICON_DATA__", () => iconPayload)
      .replace("__APP_JS__", () => appJs)
      .replace("__SEASON_DATA__", () => inlineData);
  };

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.mkdirSync(SITE_DIR, { recursive: true });

  const offlineHtml = renderHtml("offline", offlineIconData);
  fs.writeFileSync(OFFLINE_HTML_PATH, offlineHtml, "utf8");

  const siteHtml = renderHtml("site", {});
  fs.writeFileSync(path.join(SITE_DIR, "index.html"), siteHtml, "utf8");

  const manifest = {
    builtAt: new Date().toISOString(),
    season: data.snapshot.season,
    baseVersion: data.snapshot.baseVersion,
    latestVersion: data.snapshot.latestVersion,
    latestEffective: data.snapshot.latestEffective,
    counts: {
      units: data.units.length,
      traits: data.traits.length,
      items: data.items.length,
      icons: Object.keys(iconMap).length
    },
    offlineHtml: {
      path: OFFLINE_HTML_PATH,
      bytes: Buffer.byteLength(offlineHtml, "utf8")
    },
    siteIndex: {
      path: path.join(SITE_DIR, "index.html"),
      bytes: Buffer.byteLength(siteHtml, "utf8")
    },
    siteData: {
      path: SITE_DATA_PATH,
      bytes: fs.statSync(SITE_DATA_PATH).size
    }
  };
  fs.writeFileSync(
    path.join(OUTPUT_DIR, "build_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );

  console.log(JSON.stringify(manifest, null, 2));
}

main();
