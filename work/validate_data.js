const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "site", "data.json"), "utf8"));
const sourceData = JSON.parse(
  fs.readFileSync(path.join(ROOT, "work", "season_data_192d.json"), "utf8")
);
const iconMap = JSON.parse(fs.readFileSync(path.join(ROOT, "work", "icon_map.json"), "utf8"));
const appSource = fs.readFileSync(path.join(ROOT, "work", "app.js"), "utf8");
const officialNoticePath = path.join(ROOT, "work", "official_notice.json");
const officialNotice = fs.existsSync(officialNoticePath)
  ? JSON.parse(fs.readFileSync(officialNoticePath, "utf8"))
  : null;
const catalogMeta = JSON.parse(fs.readFileSync(path.join(ROOT, "work", "catalog_meta.json"), "utf8"));
const curatedPatch = JSON.parse(fs.readFileSync(path.join(ROOT, "work", "patch_192d.json"), "utf8"));

const errors = [];
function assert(condition, message) {
  if (!condition) errors.push(message);
}

assert(data.units.length === 94, `弈子数量应为 94，实际 ${data.units.length}`);
assert(data.traits.length === 49, `羁绊数量应为 49，实际 ${data.traits.length}`);
assert(data.items.length === 150, `装备数量应为 150，实际 ${data.items.length}`);
assert(
  Boolean(data.snapshot.baseVersion) && data.snapshot.baseVersion === catalogMeta.patchDisplay,
  `基础版本应与资料源标注一致：snapshot=${data.snapshot.baseVersion}，资料源=${catalogMeta.patchDisplay}`
);
assert(Boolean(data.snapshot.latestVersion), "latestVersion 不能为空");
assert(typeof data.snapshot.patchApplied === "boolean", "patchApplied 应为布尔值");
assert(
  String(data.snapshot.catalogSource || "").startsWith("https://jcc.aitft.com/"),
  `基础资料源应为远端地址，实际 ${data.snapshot.catalogSource}`
);

assert(Boolean(officialNotice), "缺少 work/official_notice.json（官方公告自动抓取结果）");
if (officialNotice) {
  assert(/^\d+\.\d+[a-z]?$/.test(String(officialNotice.version || "")), `公告版本号格式异常：${officialNotice.version}`);
  assert(
    /^《金铲铲之战》.*更新公告/.test(String(officialNotice.title || "")),
    `公告标题异常：${officialNotice.title}`
  );
  assert(
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(String(officialNotice.published || "")),
    `公告发布时间格式异常：${officialNotice.published}`
  );
  assert(
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(String(officialNotice.effective || "")),
    `公告生效时间格式异常：${officialNotice.effective}`
  );
  assert(
    String(officialNotice.url || "").startsWith("https://jcc.qq.com/"),
    `公告链接应指向腾讯官方新闻中心，实际 ${officialNotice.url}`
  );
  assert(Boolean(officialNotice.summary), "公告摘要为空");
  assert(Array.isArray(officialNotice.sections) && officialNotice.sections.length >= 3, "公告解析章节过少");
  const noticeRows = (officialNotice.sections || []).reduce(
    (sum, section) => sum + (Array.isArray(section.rows) ? section.rows.length : 0),
    0
  );
  assert(noticeRows >= 10, `公告解析条目过少：${noticeRows}`);
  assert(Boolean(officialNotice.fetchedAt), "公告缺少抓取时间 fetchedAt");
  assert(Boolean(officialNotice.docId), "公告缺少 docId");
  assert(
    (officialNotice.sections || []).every(
      (section) => section.title && Array.isArray(section.rows) && section.rows.length > 0
    ),
    "公告存在空章节"
  );
  assert(officialNotice === null || data.patch.version === officialNotice.version, "页面公告版本与官方抓取版本不一致");
  assert(data.snapshot.noticeAutoUpdated === true, "snapshot.noticeAutoUpdated 应为 true");
  assert(data.snapshot.noticeVersion === officialNotice.version, "snapshot.noticeVersion 不一致");
  assert(data.snapshot.noticeFetchedAt === officialNotice.fetchedAt, "snapshot.noticeFetchedAt 不一致");
  assert(data.patch.title === officialNotice.title, "页面公告标题未与官方同步");
  assert(data.patch.url === officialNotice.url, "页面公告链接未与官方同步");
  assert(data.patch.published === officialNotice.published, "页面公告发布时间未与官方同步");
  assert(data.patch.effective === officialNotice.effective, "页面公告生效时间未与官方同步");
  assert(data.patch.summary === officialNotice.summary, "页面公告摘要未与官方同步");
  assert(data.snapshot.latestVersion === officialNotice.version, "snapshot.latestVersion 未跟随官方公告");
  const matchesCurated = officialNotice.version === curatedPatch.version;
  assert(
    data.patch.source === (matchesCurated ? "official+curated" : "official-auto"),
    `patch.source 应为 ${matchesCurated ? "official+curated" : "official-auto"}，实际 ${data.patch.source}`
  );
  assert(data.patch.curatedSectionsUsed === matchesCurated, "curatedSectionsUsed 与公告版本不匹配");
  if (matchesCurated) {
    assert(
      JSON.stringify(data.patch.sections) === JSON.stringify(curatedPatch.sections),
      "同版本公告应保留精编章节内容"
    );
  } else {
    assert(
      JSON.stringify(data.patch.sections) === JSON.stringify(officialNotice.sections),
      "新版本公告应使用官方自动解析的章节内容"
    );
    assert(data.snapshot.patchApplied === false, "出现新版本公告时不应标记为已合并数值");
  }
}

const guardianSixTier = data.traits.find((trait) => trait.name === "护卫")?.tiers?.find(
  (tier) => tier.countLabel === "6 人"
);
const discTrait = data.traits.find((trait) => trait.name === "合成器浪潮");
const gamblerItem = data.items.find((item) => item.name === "投机者之刃");
const valuesReflect192d = Boolean(
  guardianSixTier &&
    !guardianSixTier.effect.includes("105") &&
    guardianSixTier.effect.includes("100") &&
    discTrait &&
    !discTrait.description.includes("40%") &&
    discTrait.description.includes("35%【生命上限】") &&
    gamblerItem &&
    !gamblerItem.effect.includes("6%几率") &&
    gamblerItem.effect.includes("5%几率")
);
assert(
  data.snapshot.basePatchAdjustmentsApplied === valuesReflect192d,
  `basePatchAdjustmentsApplied 应以实际数值为准：期望 ${valuesReflect192d}，实际 ${data.snapshot.basePatchAdjustmentsApplied}`
);
const expectedPatchApplied =
  valuesReflect192d && (!officialNotice || officialNotice.version === curatedPatch.version);
assert(
  data.snapshot.patchApplied === expectedPatchApplied,
  `patchApplied 应为 ${expectedPatchApplied}，实际 ${data.snapshot.patchApplied}`
);

const unitNames = new Set(data.units.map((unit) => unit.name));
const itemNames = new Set(data.items.map((item) => item.name));
const traitNames = new Set(data.traits.map((trait) => trait.name));

for (const [kind, rows] of [
  ["unit", data.units],
  ["trait", data.traits],
  ["item", data.items]
]) {
  for (const row of rows) {
    if (!row.iconSource || !row.iconSource.startsWith("/")) {
      errors.push(`${kind} ${row.name} 缺少 iconSource`);
      continue;
    }
    const mapped = iconMap[row.iconSource];
    if (!mapped) {
      errors.push(`${kind} ${row.name} 的图标未映射到本地`);
      continue;
    }
    if (row.icon !== mapped) errors.push(`${kind} ${row.name} 的 icon 字段与映射不一致`);
    const iconPath = path.resolve(ROOT, "site", mapped);
    if (!iconPath.startsWith(path.resolve(ROOT, "site", "icons") + path.sep)) {
      errors.push(`${kind} ${row.name} 的图标路径越界：${mapped}`);
    } else if (!fs.existsSync(iconPath) || fs.statSync(iconPath).size < 64) {
      errors.push(`${kind} ${row.name} 的图标文件不存在或为空：${mapped}`);
    }
  }
}

const presetMarker = "  const PRESET_DEFS = [";
const markerIndex = appSource.indexOf(presetMarker);
assert(markerIndex >= 0, "未找到 PRESET_DEFS");
let presets = [];
if (markerIndex >= 0) {
  const arrayStart = appSource.indexOf("[", markerIndex);
  const arrayEnd = appSource.indexOf("\n  ];", arrayStart);
  assert(arrayEnd > arrayStart, "无法定位 PRESET_DEFS 结束位置");
  if (arrayEnd > arrayStart) {
    const arrayText = appSource.slice(arrayStart, arrayEnd + 4);
    presets = vm.runInNewContext(`(${arrayText})`, {}, { timeout: 1000 });
  }
}

assert(presets.length === 3, `预设阵容数量应为 3，实际 ${presets.length}`);
const phaseKeys = ["early", "mid", "late"];
const phaseTotals = [];
for (const preset of presets) {
  assert(Boolean(preset.id && preset.name && preset.tag), `预设缺少名称或标签：${preset.id}`);
  const finalNames = [];
  for (const entry of preset.units || []) {
    assert(unitNames.has(entry.name), `预设 ${preset.id} 的弈子不存在：${entry.name}`);
    finalNames.push(entry.name);
    for (const itemName of entry.items || []) {
      assert(itemNames.has(itemName), `预设 ${preset.id} / ${entry.name} 的装备不存在：${itemName}`);
    }
  }
  assert(new Set(finalNames).size === finalNames.length, `预设 ${preset.id} 存在重复弈子`);
  assert(Array.isArray(preset.phases) && preset.phases.length === 3, `预设 ${preset.id} 必须有前中后三个阶段`);
  if (!Array.isArray(preset.phases)) continue;
  assert(
    preset.phases.map((phase) => phase.key).join(",") === phaseKeys.join(","),
    `预设 ${preset.id} 的阶段顺序应为 early,mid,late`
  );
  for (const [index, phase] of preset.phases.entries()) {
    const label = `${preset.id}/${phase.key}`;
    assert(phase.label === ["前期", "中期", "后期"][index], `${label} 阶段中文标签错误：${phase.label}`);
    assert(Boolean(phase.stage && phase.level && phase.headline && phase.summary), `${label} 缺少阶段说明字段`);
    assert(Array.isArray(phase.tips) && phase.tips.length >= 2, `${label} 至少需要 2 条节奏要点`);
    assert(Array.isArray(phase.units) && phase.units.length >= 4, `${label} 阶段弈子少于 4 名`);
    for (const [text, list] of [
      ["弈子", phase.units],
      ["装备优先级", phase.priorities]
    ]) {
      if (!Array.isArray(list)) {
        errors.push(`${label} 的${text}不是数组`);
        continue;
      }
      for (const entry of list) {
        if (text === "弈子") {
          const unitName = typeof entry === "string" ? entry : entry && entry.name;
          assert(unitNames.has(unitName), `${label} 引用了不存在的弈子：${unitName}`);
        } else {
          assert(itemNames.has(entry), `${label} 引用了不存在的装备：${entry}`);
        }
      }
    }
    for (const entry of phase.units) {
      for (const itemName of entry.items || []) {
        assert(itemNames.has(itemName), `${label} / ${entry.name} 引用了不存在的装备：${itemName}`);
      }
    }
    phaseTotals.push(`${preset.id}:${phase.key}:${phase.units.length}`);
    if (phase.key === "late") {
      const sameUnits =
        phase.units.map((entry) => entry.name).join(",") === finalNames.join(",");
      const sameItems = phase.units.every((entry, entryIndex) => {
        const finalEntry = preset.units[entryIndex];
        return (
          finalEntry &&
          (entry.items || []).join(",") === (finalEntry.items || []).join(",")
        );
      });
      assert(sameUnits && sameItems, `${preset.id} 的后期阶段应与完整成型阵容完全一致`);
    }
  }
}

assert(
  sourceData.snapshot.catalogSource === data.snapshot.catalogSource,
  "构建产物与中间资料的最新年份来源不一致"
);

if (errors.length) {
  console.error(`数据校验失败，共 ${errors.length} 项：`);
  for (const error of errors.slice(0, 40)) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(
    JSON.stringify(
      {
        ok: true,
        counts: {
          units: data.units.length,
          traits: data.traits.length,
          items: data.items.length,
          uniqueIcons: Object.keys(iconMap).length,
          presets: presets.length,
          phases: phaseTotals.length
        },
        phaseTotals,
        catalogSource: data.snapshot.catalogSource,
        checkedOn: data.snapshot.catalogCheckedOn,
        latestVersion: data.snapshot.latestVersion,
        baseVersion: data.snapshot.baseVersion,
        patchApplied: data.snapshot.patchApplied,
        patchSource: data.snapshot.patchSource,
        valuesReflect192d,
        notice: officialNotice
          ? {
              version: officialNotice.version,
              title: officialNotice.title,
              published: officialNotice.published,
              effective: officialNotice.effective,
              sections: officialNotice.sections.length,
              source: officialNotice.source
            }
          : null
      },
      null,
      2
    )
  );
}
