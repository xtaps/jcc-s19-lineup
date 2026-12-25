const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const SITE_ROOT = "https://jcc.aitft.com";
const DEFAULT_CATALOG_PATH = "/jcc-s19.json";
const REQUEST_TIMEOUT_MS = 20000;

function todayInShanghai() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function stripTags(value) {
  return String(value || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function requestText(url) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const separator = url.includes("?") ? "&" : "?";
      const response = await fetch(`${url}${separator}_=${Date.now()}`, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
          Referer: `${SITE_ROOT}/jcc/database`,
          Accept: "application/json,text/javascript,text/html;q=0.9,*/*;q=0.8"
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 600));
      }
    }
  }
  throw new Error(`请求失败：${url}（${lastError?.message || lastError}）`);
}

async function discoverCatalogUrl() {
  if (process.env.JCC_CATALOG_URL) return process.env.JCC_CATALOG_URL;
  try {
    const script = await requestText(`${SITE_ROOT}/jcc.js`);
    const match = script.match(/\/jcc-s\d+\.json/);
    if (match) return `${SITE_ROOT}${match[0]}`;
  } catch (error) {
    // Fall through to the known endpoint.
  }
  return `${SITE_ROOT}${DEFAULT_CATALOG_PATH}`;
}

function splitDescription(description) {
  const raw = String(description || "").replace(/\r\n?/g, "\n").trim();
  const lines = raw.split("\n").map((line) => line.trim()).filter(Boolean);
  const first = lines[0] || "";
  const isStatLine = /^(?:[+\-]|\d+%|\d+点)/.test(first);
  if (isStatLine && lines.length > 1) {
    return {
      stats: first,
      effect: lines.slice(1).join("\n"),
      description: raw
    };
  }
  return { stats: "", effect: raw, description: raw };
}

function normalizeTrait(trait, units, emblems, previousTrait) {
  const breakpoints = (trait.breakpoints || []).map((entry) => Number(entry.count));
  const incomingDescription = stripTags(trait.description);
  let description = incomingDescription || String(previousTrait?.description || "");
  let tiers = (trait.breakpoints || []).map((entry) => ({
    countLabel: `${entry.count} 人`,
    effect: stripTags(entry.description)
  }));

  const hasTierText = tiers.some((tier) => tier.effect);
  if (!hasTierText && breakpoints.length > 1) {
    const embeddedParts = description.split(/\s*\((\d+)\)(?=《)/);
    if (embeddedParts.length > 1) {
      description = embeddedParts[0].trim();
      tiers = [];
      for (let index = 1; index < embeddedParts.length; index += 2) {
        tiers.push({
          countLabel: `${embeddedParts[index]} 人`,
          effect: embeddedParts[index + 1].trim()
        });
      }
    } else {
      tiers = [];
    }
  } else if (tiers.length === 1 && !tiers[0].effect) {
    tiers = [];
  }

  const previousTiers = new Map(
    (Array.isArray(previousTrait?.tiers) ? previousTrait.tiers : []).map((tier) => [
      String(tier.countLabel || ""),
      String(tier.effect || "")
    ])
  );
  tiers = tiers.map((tier) => {
    const previousEffect = previousTiers.get(tier.countLabel) || "";
    const effect =
      !tier.effect || tier.effect.length < previousEffect.length * 0.6
        ? previousEffect || tier.effect
        : tier.effect;
    return { ...tier, effect };
  });
  if (!tiers.length && Array.isArray(previousTrait?.tiers) && previousTrait.tiers.length) {
    tiers = previousTrait.tiers.map((tier) => ({
      countLabel: String(tier.countLabel || ""),
      effect: String(tier.effect || "")
    }));
  }

  return {
    id: String(trait.id),
    name: trait.name,
    group: trait.quality === "职业" ? "职业羁绊" : "种族羁绊",
    iconSource: String(trait.icon || previousTrait?.iconSource || ""),
    icon: String(previousTrait?.icon || ""),
    breakpoints,
    description,
    tiers,
    members: units
      .filter((unit) => unit.traits.includes(trait.name))
      .map((unit) => ({
        id: String(unit.id),
        cost: Number(unit.cost),
        name: unit.name
      })),
    unique: breakpoints.length === 1 && breakpoints[0] === 1,
    hasEmblem: emblems.has(trait.name),
    level: previousTrait && previousTrait.level !== undefined ? previousTrait.level : null
  };
}

function validateCatalog(raw, normalized) {
  const errors = [];
  if (!raw || raw.game !== "金铲铲之战") errors.push("数据源不是《金铲铲之战》。");
  if (!normalized.units.length) errors.push("没有解析到弈子。");
  if (!normalized.traits.length) errors.push("没有解析到羁绊。");
  if (!normalized.items.length) errors.push("没有解析到装备。");

  const unitNames = new Set();
  for (const unit of normalized.units) {
    if (!unit.id || !unit.name || !Number.isFinite(unit.cost)) {
      errors.push(`弈子字段不完整：${JSON.stringify(unit).slice(0, 120)}`);
    }
    if (unitNames.has(unit.name)) errors.push(`弈子重名：${unit.name}`);
    unitNames.add(unit.name);
  }

  const traitMap = new Map(normalized.traits.map((trait) => [trait.name, trait]));
  for (const unit of normalized.units) {
    for (const traitName of unit.traits) {
      const trait = traitMap.get(traitName);
      if (!trait) {
        errors.push(`弈子 ${unit.name} 引用了不存在的羁绊 ${traitName}。`);
      } else if (!trait.members.some((member) => member.id === unit.id)) {
        errors.push(`羁绊 ${trait.name} 缺少成员 ${unit.name}。`);
      }
    }
  }
  for (const trait of normalized.traits) {
    for (const member of trait.members) {
      const unit = normalized.units.find((entry) => entry.id === member.id);
      if (!unit) {
        errors.push(`羁绊 ${trait.name} 引用了不存在的弈子 ${member.name}。`);
      } else if (!unit.traits.includes(trait.name)) {
        errors.push(`羁绊 ${trait.name} 的成员 ${member.name} 未反向列出该羁绊。`);
      }
    }
  }

  for (const item of normalized.items) {
    if (!item.id || !item.name || !item.category) {
      errors.push(`装备字段不完整：${JSON.stringify(item).slice(0, 120)}`);
    }
  }

  if (errors.length) {
    throw new Error(`资料校验失败（${errors.length} 项）：\n${errors.slice(0, 12).join("\n")}`);
  }
}

function buildNormalizedCatalog(raw, meta, previousData, previousItems) {
  const previousTraits = new Map(
    ((previousData && previousData.traits) || []).map((trait) => [trait.name, trait])
  );
  const previousUnits = new Map(
    ((previousData && previousData.units) || []).map((unit) => [String(unit.id), unit])
  );
  const previousEquipment = Array.isArray(previousItems)
    ? previousItems
    : (previousItems && previousItems.items) || [];
  const previousItemsById = new Map(previousEquipment.map((item) => [String(item.id), item]));
  const previousItemsByName = new Map(previousEquipment.map((item) => [String(item.name), item]));
  const emblemTraits = new Set(
    (raw.items || [])
      .filter((item) => item.quality === "转职纹章")
      .map((item) => String(item.name || "").replace(/纹章$/, ""))
  );
  const rawUnitNameCounts = new Map();
  for (const unit of raw.units || []) {
    const key = String(unit.name || "");
    rawUnitNameCounts.set(key, (rawUnitNameCounts.get(key) || 0) + 1);
  }
  const renamedUnits = [];
  function uniqueUnitName(unit) {
    const base = String(unit.name || "");
    if ((rawUnitNameCounts.get(base) || 0) < 2) return base;
    const traits = Array.isArray(unit.traits) ? unit.traits.map(String) : [];
    const suffix = traits.find((trait) => trait && !base.includes(trait)) || traits[0];
    if (!suffix) return base;
    const renamed = `${base}(${suffix})`;
    if (renamed !== base) renamedUnits.push(`${base} → ${renamed}`);
    return renamed;
  }
  const units = (raw.units || []).map((unit) => {
    const previous = previousUnits.get(String(unit.id)) || {};
    const merged = {
      ...previous,
      id: String(unit.id),
      cost: Number(unit.cost),
      name: uniqueUnitName(unit),
      traits: Array.isArray(unit.traits) ? unit.traits.map(String) : [],
      requiresUnlock: Boolean(unit.unlock),
      iconSource: String(unit.icon || previous.iconSource || ""),
      icon: String(previous.icon || "")
    };
    if (unit.description) merged.description = stripTags(unit.description);
    if (unit.skillName) merged.skillName = stripTags(unit.skillName);
    if (Array.isArray(unit.skillValues)) merged.skillValues = unit.skillValues.map(stripTags);
    if (unit.stats && typeof unit.stats === "object") merged.stats = unit.stats;
    if (unit.skillIcon) merged.skillIconSource = String(unit.skillIcon);
    if (unit.banner) merged.bannerSource = String(unit.banner);
    return merged;
  });
  if (renamedUnits.length) {
    console.log(`检测到同名弈子，已按首个羁绊消歧：${[...new Set(renamedUnits)].join("、")}`);
  }
  const traits = (raw.traits || []).map((trait) =>
    normalizeTrait(trait, units, emblemTraits, previousTraits.get(trait.name))
  );
  const items = (raw.items || []).map((item) => {
    const split = splitDescription(item.description);
    const previous = previousItemsById.get(String(item.id)) || previousItemsByName.get(item.name) || {};
    const hasIncomingDescription = Boolean(split.description);
    return {
      ...previous,
      id: String(item.id),
      category: item.quality || previous.category,
      section: item.quality || previous.section,
      name: item.name,
      stats: hasIncomingDescription ? split.stats : previous.stats || "",
      effect: hasIncomingDescription ? split.effect : previous.effect || "",
      description: hasIncomingDescription ? split.description : previous.description || "",
      recipes: Array.isArray(item.recipes) ? item.recipes.map(String) : [],
      iconSource: String(item.icon || previous.iconSource || ""),
      icon: String(previous.icon || "")
    };
  });

  const equipmentCounts = {};
  for (const item of items) {
    equipmentCounts[item.category] = (equipmentCounts[item.category] || 0) + 1;
  }
  const byCost = {};
  for (const unit of units) {
    byCost[unit.cost] = (byCost[unit.cost] || 0) + 1;
  }
  const byGroup = {};
  for (const trait of traits) {
    byGroup[trait.group] = (byGroup[trait.group] || 0) + 1;
  }

  const report = {
    version: `${raw.seasonName} · ${raw.patchDisplay} · 资料更新于 ${raw.checkedOn}`,
    counts: {
      units: units.length,
      traits: traits.length,
      byCost,
      byGroup
    },
    mismatches: []
  };

  const normalized = {
    report,
    units,
    traits,
    equipmentCounts,
    items
  };
  validateCatalog(raw, { units, traits, items });
  return normalized;
}

function makeSignature(meta, normalized) {
  const payload = {
    source: {
      season: meta.season,
      seasonName: meta.seasonName,
      patchDisplay: meta.patchDisplay,
      rawVersion: meta.rawVersion,
      checkedOn: meta.checkedOn
    },
    units: normalized.units,
    traits: normalized.traits,
    items: normalized.items
  };
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

async function fetchLatestCatalog(options = {}) {
  const workDir = options.workDir || path.resolve(__dirname);
  const metaPath = path.join(workDir, "catalog_meta.json");
  const dataPath = path.join(workDir, "jcc_s19_data.json");
  const itemsPath = path.join(workDir, "jcc_s19_items.json");
  const previousMeta = fs.existsSync(metaPath)
    ? JSON.parse(fs.readFileSync(metaPath, "utf8"))
    : null;
  const previousData = fs.existsSync(dataPath)
    ? JSON.parse(fs.readFileSync(dataPath, "utf8"))
    : null;
  const previousItems = fs.existsSync(itemsPath)
    ? JSON.parse(fs.readFileSync(itemsPath, "utf8"))
    : null;

  const sourceFile = process.env.JCC_CATALOG_FILE;
  const explicitUrl = options.catalogUrl || process.env.JCC_CATALOG_URL || null;
  let catalogUrl = explicitUrl;
  let raw;
  let normalized;
  let lastError = null;

  function parseRaw(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (error) {
      throw new Error(`资料 JSON 解析失败：${error.message}`);
    }
    if (!parsed || parsed.game !== "金铲铲之战") {
      throw new Error("数据源游戏不匹配：期望《金铲铲之战》。");
    }
    return parsed;
  }

  if (sourceFile) {
    catalogUrl = `file://${path.resolve(sourceFile).replace(/\\/g, "/")}`;
    raw = parseRaw(fs.readFileSync(sourceFile, "utf8"));
    normalized = buildNormalizedCatalog(raw, null, previousData, previousItems);
  } else {
    const maxAttempts = 4;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        if (!catalogUrl) catalogUrl = await discoverCatalogUrl();
        raw = parseRaw(await requestText(catalogUrl));
        normalized = buildNormalizedCatalog(raw, null, previousData, previousItems);
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        if (attempt < maxAttempts) {
          console.error(
            `资料抓取第 ${attempt} 次失败：${String(error.message).split("\n")[0]}；${attempt * 3} 秒后重试`
          );
          await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
          if (!explicitUrl) catalogUrl = null;
        }
      }
    }
    if (lastError) throw lastError;
  }
  console.log(
    `资料源 ${catalogUrl} 返回：${raw.seasonName || ""} · ${raw.patchDisplay || ""} · 核对日 ${
      raw.checkedOn || ""
    }（弈子 ${(raw.units || []).length}，羁绊 ${(raw.traits || []).length}，装备 ${(raw.items || []).length}）`
  );
  const meta = {
    game: raw.game,
    season: raw.season || "",
    seasonName: raw.seasonName || "",
    patchDisplay: raw.patchDisplay || "",
    rawVersion: raw.version || raw.patch || "",
    checkedOn: raw.checkedOn || "",
    launchDate: raw.launchDate || "",
    pageUrl: `${SITE_ROOT}/jcc/database`,
    catalogUrl,
    fetchedAt: new Date().toISOString(),
    fetchedDate: todayInShanghai(),
    counts: {
      units: normalized.units.length,
      traits: normalized.traits.length,
      items: normalized.items.length
    }
  };
  meta.signature = makeSignature(meta, normalized);
  normalized.meta = meta;

  const changed = !previousMeta || previousMeta.signature !== meta.signature;
  const sourceChanged = !previousMeta || previousMeta.catalogUrl !== meta.catalogUrl;
  if (options.write !== false && (changed || sourceChanged)) {
    if (changed) {
      fs.writeFileSync(
        dataPath,
        `${JSON.stringify({ report: normalized.report, units: normalized.units, traits: normalized.traits }, null, 2)}\n`,
        "utf8"
      );
      fs.writeFileSync(
        itemsPath,
        `${JSON.stringify(
          { counts: normalized.equipmentCounts, items: normalized.items },
          null,
          2
        )}\n`,
        "utf8"
      );
    }
    fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, "utf8");
  }

  return {
    changed,
    metaWritten: options.write !== false && (changed || sourceChanged),
    catalogUrl,
    meta,
    normalized,
    previousMeta,
    paths: { metaPath, dataPath, itemsPath }
  };
}

module.exports = {
  buildNormalizedCatalog,
  fetchLatestCatalog,
  makeSignature,
  normalizeTrait,
  splitDescription,
  todayInShanghai
};

if (require.main === module) {
  fetchLatestCatalog({ write: process.argv.includes("--write") })
    .then((result) => {
      console.log(
        JSON.stringify(
          {
            changed: result.changed,
            written: result.metaWritten,
            catalogUrl: result.catalogUrl,
            meta: result.meta
          },
          null,
          2
        )
      );
    })
    .catch((error) => {
      console.error(error.stack || error);
      process.exitCode = 1;
    });
}
