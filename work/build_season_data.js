const fs = require("fs");

const heroes = require("./jcc_s19_data.json");
const equipment = require("./jcc_s19_items.json");
const patch = require("./patch_192d.json");
const officialNoticePath = process.env.JCC_NOTICE_PATH || "work/official_notice.json";
const officialNotice = fs.existsSync(officialNoticePath)
  ? JSON.parse(fs.readFileSync(officialNoticePath, "utf8"))
  : null;
const officialHasSections = Boolean(
  officialNotice &&
    officialNotice.version &&
    Array.isArray(officialNotice.sections) &&
    officialNotice.sections.length
);
const officialMatchesCurated = officialHasSections && officialNotice.version === patch.version;
const catalogMetaPath = "work/catalog_meta.json";
const catalogMeta = fs.existsSync(catalogMetaPath)
  ? JSON.parse(fs.readFileSync(catalogMetaPath, "utf8"))
  : null;
const compiledDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
}).format(new Date());

const normalRecipes = [
  ["暴风之剑", "暴风之剑", "锐利之刃"],
  ["暴风之剑", "反曲之弓", "巨人捕手"],
  ["暴风之剑", "无用大棒", "海克斯科技枪刃"],
  ["暴风之剑", "女神之泪", "朔极之矛"],
  ["暴风之剑", "锁子甲", "夜之锋刃"],
  ["暴风之剑", "负极斗篷", "汲取剑"],
  ["暴风之剑", "巨人腰带", "斯特拉克的挑战护手"],
  ["暴风之剑", "拳套", "无尽之刃"],

  ["反曲之弓", "反曲之弓", "红霸符"],
  ["反曲之弓", "无用大棒", "鬼索的狂暴之刃"],
  ["反曲之弓", "女神之泪", "虚空之杖"],
  ["反曲之弓", "锁子甲", "泰坦的坚决"],
  ["反曲之弓", "负极斗篷", "海妖之怒"],
  ["反曲之弓", "巨人腰带", "纳什之牙"],
  ["反曲之弓", "拳套", "最后的轻语"],

  ["无用大棒", "无用大棒", "班克斯的魔法帽"],
  ["无用大棒", "女神之泪", "大天使之杖"],
  ["无用大棒", "锁子甲", "冕卫"],
  ["无用大棒", "负极斗篷", "离子火花"],
  ["无用大棒", "巨人腰带", "莫雷洛秘典"],
  ["无用大棒", "拳套", "珠光护手"],

  ["女神之泪", "女神之泪", "蓝霸符"],
  ["女神之泪", "锁子甲", "圣盾使的誓约"],
  ["女神之泪", "负极斗篷", "适应性头盔"],
  ["女神之泪", "巨人腰带", "振奋盔甲"],
  ["女神之泪", "拳套", "正义之手"],

  ["锁子甲", "锁子甲", "棘刺背心"],
  ["锁子甲", "负极斗篷", "石像鬼石板甲"],
  ["锁子甲", "巨人腰带", "日炎斗篷"],
  ["锁子甲", "拳套", "坚定之心"],

  ["负极斗篷", "负极斗篷", "巨龙之爪"],
  ["负极斗篷", "巨人腰带", "薄暮法袍"],
  ["负极斗篷", "拳套", "水银"],

  ["巨人腰带", "巨人腰带", "狂徒铠甲"],
  ["巨人腰带", "拳套", "强袭者的链枷"],

  ["拳套", "拳套", "秘法手套"]
];

const crownRecipes = [
  ["金铲铲", "金铲铲", "金铲铲冠冕"],
  ["金锅锅", "金锅锅", "金锅锅冠冕"],
  ["金铲铲", "金锅锅", "金锅铲冠冕"]
];

const completedRoles = {
  "无尽之刃": "物理暴击主C",
  "海克斯科技枪刃": "混合输出 / 团队续航",
  "朔极之矛": "技能施放主C / 回蓝功能",
  "夜之锋刃": "物理战士 / 免控保命",
  "汲取剑": "物理战士 / 续航",
  "斯特拉克的挑战护手": "战士半肉 / 残血护盾",
  "红霸符": "攻速持续输出 / 群体灼烧重伤",
  "鬼索的狂暴之刃": "攻速叠加主C",
  "虚空之杖": "法术功能 / 减魔抗",
  "泰坦的坚决": "战士半肉 / 双攻叠加",
  "海妖之怒": "物理攻速主C",
  "纳什之牙": "法术攻速 / 暴击回蓝",
  "班克斯的魔法帽": "法术输出",
  "大天使之杖": "法术长线输出",
  "冕卫": "法术副坦 / 开局护盾",
  "离子火花": "前排功能 / 减魔抗",
  "莫雷洛秘典": "法术功能 / 灼烧重伤",
  "蓝霸符": "技能启动 / 法力续航",
  "圣盾使的誓约": "前排启动 / 残血护盾",
  "适应性头盔": "坦克或输出回蓝（按定位）",
  "振奋盔甲": "前排续航",
  "棘刺背心": "物理前排 / 反伤",
  "石像鬼石板甲": "主坦 / 多重集火",
  "日炎斗篷": "前排功能 / 灼烧重伤",
  "巨龙之爪": "法术前排",
  "薄暮法袍": "前排功能 / 破甲",
  "狂徒铠甲": "高血量前排",
  "金铲铲冠冕": "人口功能",
  "最后的轻语": "物理功能 / 破甲",
  "珠光护手": "法术暴击",
  "正义之手": "暴击续航 / 随血量切换",
  "坚定之心": "前排护甲 / 减伤",
  "水银": "免控 / 攻速",
  "强袭者的链枷": "暴击功能 / 团队增伤",
  "秘法手套": "随机装备 / 高下限",
  "锐利之刃": "物理纯输出",
  "巨人捕手": "泛用输出 / 打坦",
  "金锅锅冠冕": "人口功能",
  "金锅铲冠冕": "人口功能"
};

const artifactRoles = {
  "大亨之铠": "坦克功能 / 产金币",
  "死亡之蔑": "战士续航 / 延迟承伤",
  "三相之力": "全能混合输出",
  "魔蕴": "技能启动 / 集中回蓝",
  "金币收集者": "物理收割 / 产金币",
  "中娅悖论": "法术保命 / 残血无敌",
  "碎舰者": "独立站场 / 双抗半肉",
  "投机者之刃": "攻速主C / 产金币",
  "飞升护符": "延迟爆发 / 残局成长",
  "鱼骨头": "远程物理 / 随机索敌",
  "连指手套": "攻速输出 / 免控免减益",
  "卢登的激荡": "法术爆发 / 击杀溅射",
  "密银黎明": "物理控制 / 全能吸血",
  "智慧末刃": "法伤战士 / 魔法吸血",
  "禁忌雕像": "护盾前排 / 护盾转血量",
  "视界专注": "坦克功能 / 眩晕反伤",
  "疾射火炮": "远程物理 / 击杀叠加射程",
  "枯萎珠宝": "法术功能 / 持续减魔抗",
  "探索者的护臂": "法术半肉 / 击杀成长",
  "光盾徽章": "前排辅助 / 群体护盾",
  "巫妖之祸": "技能后强化普攻",
  "纳沃利烁刃": "攻速叠加 / 双攻成长",
  "斯塔缇克电刃": "法术攻速 / 群体电伤",
  "顽强不屈": "主坦控制 / 不可阻挡",
  "巨型九头蛇": "血量战士 / 范围物伤",
  "黎明核心": "低蓝耗技能核心",
  "黎明圣盾": "物理前排 / 成长护甲",
  "黄昏圣盾": "法术前排 / 成长魔抗",
  "虚空护手": "主坦 / 倒下范围伤害",
  "帽子饮品": "成长型泛用输出",
  "恶火小斧": "高血量战士 / 低血加攻速",
  "永恒契约": "辅助绑定 / 法术增幅"
};

const supportRoles = {
  "基克的先驱": "攻速辅助 / 同排光环",
  "兰顿之兆": "双抗辅助 / 邻格光环",
  "能量圣杯": "法强与回蓝辅助 / 同排光环",
  "兹若特传送门": "召唤前排 / 功能装备"
};

const specialRoles = {
  "幸运装备宝箱": "定制装备库 / 弈子推荐装",
  "天祈绘卷": "国风专属 / 随机推荐装",
  "异兽绘卷": "国风专属 / 经验与11级成长",
  "本命选择器#1": "心之钢专属 / 本命强化",
  "本命选择器#2": "心之钢专属 / 本命强化",
  "蒙多医生的唱片合约": "唱片大亨专属 / 签约成长",
  "巴德的旅者号角": "巴德专属 / 木灵经济",
  "离子火花次级英雄复制器": "离子火花专属 / 复制低费"
};

const baseRoles = {
  "暴风之剑": "物理合成件",
  "反曲之弓": "攻速合成件",
  "无用大棒": "法术合成件",
  "女神之泪": "法力合成件",
  "锁子甲": "护甲合成件",
  "负极斗篷": "魔抗合成件",
  "巨人腰带": "生命合成件",
  "金铲铲": "转职/人口合成件",
  "拳套": "暴击合成件",
  "金锅锅": "转职/人口合成件"
};

function getBaseName(lightName) {
  return lightName.replace(/^光明版/, "");
}

function roleFor(item) {
  if (item.category === "基础装备") return baseRoles[item.name] || "基础合成件";
  if (item.category === "成型装备") return completedRoles[item.name] || "成型装备";
  if (item.category === "光明武器") {
    return `${completedRoles[getBaseName(item.name)] || "成型装备"}（光明上限）`;
  }
  if (item.category === "神器装备") return artifactRoles[item.name] || "神器功能";
  if (item.category === "辅助装备") return supportRoles[item.name] || "辅助光环";
  if (item.category === "特殊装备") return specialRoles[item.name] || "赛季特殊功能";
  if (item.category === "转职纹章") {
    return `转职 · ${item.name.replace(/纹章$/, "")}`;
  }
  return "";
}

const recipeByResult = new Map();
for (const [one, two, result] of [...normalRecipes, ...crownRecipes]) {
  recipeByResult.set(result, `${one} + ${two}`);
}

const allCompletedNames = equipment.items
  .filter((item) => item.category === "成型装备")
  .map((item) => item.name);
if (allCompletedNames.length !== 39) {
  throw new Error(`Expected 39 completed items, found ${allCompletedNames.length}.`);
}
for (const name of allCompletedNames) {
  if (!recipeByResult.has(name)) {
    throw new Error(`Missing recipe for ${name}.`);
  }
}
for (const name of recipeByResult.keys()) {
  if (!allCompletedNames.includes(name)) {
    throw new Error(`Recipe result not in current item list: ${name}.`);
  }
}

const traits = heroes.traits.map((trait) => {
  const updated = JSON.parse(JSON.stringify(trait));
  if (updated.name === "护卫") {
    const tier = updated.tiers.find((item) => item.countLabel === "6 人");
    if (!tier) throw new Error("Missing Guardian 6-piece tier.");
    tier.effect = tier.effect.replace("105", "100").replace("105", "100");
  }
  if (updated.name === "合成器浪潮") {
    updated.description = updated.description.replace("40%", "35%");
  }
  return updated;
});

const items = equipment.items.map((sourceItem) => {
  const item = { ...sourceItem };
  if (
    item.category === "基础装备" &&
    !item.stats &&
    /^\+/.test(item.description)
  ) {
    item.stats = item.description;
    item.effect = "";
  }
  if (item.name === "投机者之刃") {
    item.effect = item.effect.replace("每次攻击有6%几率掉落", "每次攻击有5%几率掉落");
  }
  if (item.category === "成型装备") {
    item.recipe = recipeByResult.get(item.name);
  } else if (item.category === "光明武器") {
    const baseName = getBaseName(item.name);
    item.baseItem = baseName;
    item.recipe = `光明升级版（对应“${baseName}”）`;
  } else if (item.category === "基础装备") {
    item.recipe = "基础装备";
  } else if (item.category === "转职纹章") {
    item.recipe = "转职纹章体系（以当前模式来源为准）";
  } else if (item.category === "神器装备") {
    item.recipe = "神器独立来源";
  } else if (item.category === "辅助装备") {
    item.recipe = "辅助装备独立来源";
  } else {
    item.recipe = "赛季机制 / 专属来源";
  }
  item.role = roleFor(item);
  return item;
});

const guardianTrait = traits.find((trait) => trait.name === "护卫");
const guardianSixTier = guardianTrait?.tiers?.find((tier) => tier.countLabel === "6 人");
const discTrait = traits.find((trait) => trait.name === "合成器浪潮");
const gamblerItem = items.find((item) => item.name === "投机者之刃");
const guardianCorrected = Boolean(
  guardianSixTier && !guardianSixTier.effect.includes("105") && guardianSixTier.effect.includes("100")
);
const discCorrected = Boolean(
  discTrait && !discTrait.description.includes("40%") && discTrait.description.includes("35%【生命上限】")
);
const gamblerCorrected = Boolean(
  gamblerItem && !gamblerItem.effect.includes("6%几率") && gamblerItem.effect.includes("5%几率")
);
const patchValuesEffective = guardianCorrected && discCorrected && gamblerCorrected;

const units = heroes.units.map((unit) => ({
  ...unit,
  icon: unit.icon || "",
  iconSource: unit.iconSource || ""
}));

const displayPatch = officialHasSections
  ? {
      version: officialNotice.version,
      title: officialNotice.title || patch.title,
      published: officialNotice.published || patch.published,
      effective: officialNotice.effective || patch.effective,
      url: officialNotice.url || patch.url,
      summary: officialNotice.summary || patch.summary,
      source: officialMatchesCurated ? "official+curated" : "official-auto",
      sourceName: officialNotice.sourceName || "腾讯游戏官方公告接口",
      docId: officialNotice.docId || null,
      newsId: officialNotice.newsId || null,
      fetchedAt: officialNotice.fetchedAt || null,
      curatedVersion: patch.version,
      curatedSectionsUsed: officialMatchesCurated,
      sections: officialMatchesCurated ? patch.sections : officialNotice.sections
    }
  : {
      ...patch,
      source: "curated",
      sourceName: "人工整理（官方公告）",
      docId: null,
      newsId: null,
      fetchedAt: null,
      curatedVersion: patch.version,
      curatedSectionsUsed: true
    };

const latestVersion = officialHasSections
  ? officialNotice.version
  : patchValuesEffective
    ? patch.version
    : catalogMeta?.patchDisplay || "19.2";
const latestEffective = officialHasSections
  ? officialNotice.effective || patch.effective
  : patchValuesEffective
    ? patch.effective
    : `基础资料核对日 ${catalogMeta?.checkedOn || "2026-12-19"}`;
const patchApplied =
  patchValuesEffective && (!officialHasSections || officialNotice.version === patch.version);

const finalData = {
  snapshot: {
    season: "S19 棱彩音乐盛典",
    baseVersion: catalogMeta?.patchDisplay || "19.2",
    baseUpdated: catalogMeta?.checkedOn || "2026-12-19",
    latestVersion,
    latestEffective,
    compiledAt: compiledDate,
    patchPublished: displayPatch.published,
    catalogSource: catalogMeta?.catalogUrl || "https://jcc.aitft.com/jcc-s19.json",
    catalogPage: catalogMeta?.pageUrl || "https://jcc.aitft.com/jcc/database",
    catalogCheckedOn: catalogMeta?.checkedOn || "2026-12-19",
    catalogFetchedAt: catalogMeta?.fetchedAt || null,
    catalogSignature: catalogMeta?.signature || null,
    patchApplied,
    basePatchAdjustmentsApplied: patchValuesEffective,
    noticeAutoUpdated: officialHasSections,
    noticeVersion: officialHasSections ? officialNotice.version : null,
    noticeSource: officialHasSections
      ? officialNotice.sourceName || "腾讯游戏官方公告接口"
      : "人工整理（官方公告）",
    noticeFetchedAt: officialHasSections ? officialNotice.fetchedAt || null : null,
    noticeUrl: displayPatch.url,
    patchSource: displayPatch.source
  },
  report: { ...heroes.report, traits: traits.length },
  units,
  traits,
  equipmentCounts: equipment.counts,
  recipeMatrix: {
    components: [
      "暴风之剑",
      "反曲之弓",
      "无用大棒",
      "女神之泪",
      "锁子甲",
      "负极斗篷",
      "巨人腰带",
      "拳套"
    ],
    normal: normalRecipes.map(([one, two, result]) => ({ one, two, result })),
    crowns: crownRecipes.map(([one, two, result]) => ({ one, two, result }))
  },
  items,
  emblemRecommendations: {
    title: "【棱彩音乐盛典】赛季转职纹章搭配以及神器装备推荐",
    published: "2026-12-23",
    url: "https://www.taptap.cn/moment/884747823940110526",
    rows: [
      {
        unit: "莫德凯撒",
        emblem: "舞者纹章",
        advice: "莫德凯撒技能为大范围猛击，配合舞者纹章的残血增伤与舞者羁绊提供的攻速、吸血，残局可续航横扫收割。"
      },
      {
        unit: "娑娜",
        emblem: "经纪人纹章",
        advice: "娑娜蓝量只能随时间回复，适合3经纪人提供的回蓝效果，站在聚光灯格中可持续回蓝；配合纹章效果，可快速打出一发甚至第二发全屏大招。"
      },
      {
        unit: "阿木木",
        emblem: "天才纹章",
        advice: "阿木木技能自带回血，激活天才羁绊可更频繁释放技能回血；配合天才纹章的特殊效果，释放技能还能叠加最大生命值，配合EMO羁绊双叠加单顶前排。"
      },
      {
        unit: "萨勒芬妮",
        emblem: "海之歌纹章",
        advice: "海之歌提供高额攻速与法力回复，萨勒芬妮可持续触发技能输出；配合辛德拉、佐伊开5海之歌，可变身后排去质器，打击敌方后排。"
      },
      {
        unit: "拉克丝",
        emblem: "法师纹章",
        advice: "高法师提供全队与法师高额法术加成，提升阵容输出上限；拉克丝技能自带击败回蓝，配合法师纹章的击败回蓝，双重回能叠加，快速释放技能打爆发。"
      }
    ]
  },
  patch: displayPatch
};

fs.writeFileSync(
  "work/season_data_192d.json",
  JSON.stringify(finalData, null, 2) + "\n",
  "utf8"
);

console.log({
  units: heroes.units.length,
  traits: traits.length,
  items: items.length,
  recipes: recipeByResult.size,
  baseVersion: catalogMeta?.patchDisplay || null,
  latestVersion,
  patchValuesEffective,
  guardian6: guardianSixTier?.effect,
  disc: discTrait?.description,
  gambler: gamblerItem?.effect
});
