const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const WORK_DIR = path.join(ROOT, "work");
const SITE_DIR = path.join(ROOT, "site");
const ICON_DIR = path.join(SITE_DIR, "icons");
const REMOTE_ORIGIN = "https://jcc.aitft.com";
const REQUEST_TIMEOUT_MS = 25000;
const SOURCE_DATA = path.join(WORK_DIR, "season_data_192d.json");
const ICON_MAP_PATH = path.join(WORK_DIR, "icon_map.json");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeFileName(sourceUrl) {
  const pathname = new URL(sourceUrl, REMOTE_ORIGIN).pathname;
  const base = path.posix.basename(pathname).replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!base || base === "." || base === "..") {
    return `icon-${crypto.createHash("sha256").update(sourceUrl).digest("hex").slice(0, 16)}.png`;
  }
  return base;
}

function looksLikeImage(buffer) {
  if (!buffer || buffer.length < 64) return false;
  const png = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const webp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  const gif = buffer.subarray(0, 4).toString("ascii") === "GIF8";
  return png || jpg || webp || gif;
}

async function downloadIcon(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
          Referer: `${REMOTE_ORIGIN}/jcc/database`,
          Accept: "image/avif,image/webp,image/png,image/*,*/*;q=0.8"
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (!looksLikeImage(buffer)) {
        throw new Error(`响应不是有效图片（${buffer.length} bytes）`);
      }
      return buffer;
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(attempt * 700);
    }
  }
  throw new Error(`下载失败 ${url}：${lastError?.message || lastError}`);
}

function collectEntities(data) {
  const entities = [];
  for (const unit of data.units || []) entities.push({ kind: "unit", entity: unit });
  for (const trait of data.traits || []) entities.push({ kind: "trait", entity: trait });
  for (const item of data.items || []) entities.push({ kind: "item", entity: item });
  return entities;
}

async function main() {
  const force = process.argv.includes("--force");
  const data = JSON.parse(fs.readFileSync(SOURCE_DATA, "utf8"));
  const previousIconMap = fs.existsSync(ICON_MAP_PATH)
    ? JSON.parse(fs.readFileSync(ICON_MAP_PATH, "utf8"))
    : {};
  const entities = collectEntities(data);
  fs.mkdirSync(ICON_DIR, { recursive: true });
  fs.mkdirSync(SITE_DIR, { recursive: true });

  const bySource = new Map();
  for (const { kind, entity } of entities) {
    const source = String(entity.iconSource || "").trim();
    if (!source.startsWith("/")) {
      throw new Error(`${kind} ${entity.name} 缺少有效 iconSource：${source || "(空)"}`);
    }
    if (!bySource.has(source)) {
      bySource.set(source, {
        source,
        url: `${REMOTE_ORIGIN}${source}`,
        kinds: new Set(),
        names: []
      });
    }
    const entry = bySource.get(source);
    entry.kinds.add(kind);
    entry.names.push(entity.name);
  }

  const usedNames = new Map();
  const iconMap = {};
  const failures = [];
  let downloaded = 0;
  let skipped = 0;
  let totalBytes = 0;

  const sourceList = [...bySource.values()];
  for (const entry of sourceList) {
    let fileName = safeFileName(entry.url);
    const existing = usedNames.get(fileName);
    if (existing && existing !== entry.source) {
      const ext = path.extname(fileName);
      const stem = fileName.slice(0, -ext.length);
      fileName = `${stem}-${crypto.createHash("sha256").update(entry.source).digest("hex").slice(0, 8)}${ext}`;
    }
    usedNames.set(fileName, entry.source);
    entry.fileName = fileName;
    entry.relative = `icons/${fileName}`;
    entry.target = path.join(ICON_DIR, fileName);
    const resolvedTarget = path.resolve(entry.target);
    if (!resolvedTarget.startsWith(path.resolve(ICON_DIR) + path.sep)) {
      throw new Error(`非法图标输出路径：${resolvedTarget}`);
    }
  }

  let cursor = 0;
  const workerCount = Math.min(10, sourceList.length);
  async function worker() {
    while (cursor < sourceList.length) {
      const entry = sourceList[cursor];
      cursor += 1;
      try {
        let buffer;
        const sameOwner = previousIconMap[entry.source] === entry.relative;
        if (
          !force &&
          sameOwner &&
          fs.existsSync(entry.target) &&
          fs.statSync(entry.target).size > 64
        ) {
          buffer = fs.readFileSync(entry.target);
          if (!looksLikeImage(buffer)) {
            buffer = await downloadIcon(entry.url);
            fs.writeFileSync(entry.target, buffer);
            downloaded += 1;
          } else {
            skipped += 1;
          }
        } else {
          buffer = await downloadIcon(entry.url);
          fs.writeFileSync(entry.target, buffer);
          downloaded += 1;
        }
        entry.bytes = buffer.length;
        totalBytes += buffer.length;
        iconMap[entry.source] = entry.relative;
      } catch (error) {
        failures.push(`${entry.source}：${error.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  if (failures.length) {
    throw new Error(`有 ${failures.length} 个图标下载失败：\n${failures.slice(0, 12).join("\n")}`);
  }

  for (const { entity } of entities) {
    entity.icon = iconMap[entity.iconSource];
  }

  fs.writeFileSync(
    path.join(SITE_DIR, "data.json"),
    `${JSON.stringify(data)}\n`,
    "utf8"
  );
  fs.writeFileSync(
    ICON_MAP_PATH,
    `${JSON.stringify(iconMap, null, 2)}\n`,
    "utf8"
  );
  fs.writeFileSync(
    path.join(SITE_DIR, ".nojekyll"),
    "",
    "utf8"
  );
  fs.writeFileSync(
    path.join(SITE_DIR, "404.html"),
    `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=./"><title>棱彩阵容工坊</title></head><body><p><a href="./">前往金铲铲之战 S19 棱彩阵容工坊</a></p></body></html>\n`,
    "utf8"
  );

  const manifest = {
    updatedAt: new Date().toISOString(),
    iconOrigin: REMOTE_ORIGIN,
    uniqueIcons: sourceList.length,
    unitIcons: data.units.length,
    traitIcons: data.traits.length,
    itemIcons: data.items.length,
    downloaded,
    skipped,
    totalBytes,
    icons: sourceList.map((entry) => ({
      source: entry.source,
      file: entry.relative,
      bytes: entry.bytes || 0,
      usedBy: entry.kinds.size
    }))
  };
  fs.writeFileSync(
    path.join(WORK_DIR, "icons_manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8"
  );

  console.log(
    JSON.stringify(
      {
        uniqueIcons: sourceList.length,
        unitIcons: data.units.length,
        traitIcons: data.traits.length,
        itemIcons: data.items.length,
        downloaded,
        skipped,
        totalBytes,
        siteData: path.join(SITE_DIR, "data.json")
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = { looksLikeImage, safeFileName };
