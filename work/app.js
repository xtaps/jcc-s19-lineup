window.startJccApp = function (D) {
  "use strict";
  if (window.__JCC_APP_STARTED__) return;
  window.__JCC_APP_STARTED__ = true;
  window.__JCC_APP_DATA__ = D;

  const UNIT_BY_ID = new Map(D.units.map((unit) => [String(unit.id), unit]));
  const UNIT_BY_NAME = new Map(D.units.map((unit) => [unit.name, unit]));
  const TRAIT_BY_NAME = new Map(D.traits.map((trait) => [trait.name, trait]));
  const ITEM_BY_ID = new Map(D.items.map((item) => [String(item.id), item]));
  const ITEM_BY_NAME = new Map(D.items.map((item) => [item.name, item]));
  const STORAGE_KEY = "jcc_s19_workshop_v1";
  const ITEM_CATEGORIES = ["全部", "成型装备", "光明武器", "神器装备", "转职纹章", "辅助装备", "特殊装备", "基础装备"];
  const COST_OPTIONS = ["all", 1, 2, 3, 4, 5, 7];
  const $ = (id) => document.getElementById(id);

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));

  const nl = (value) => esc(value).replace(/\n/g, "<br>");

  function hashHue(text) {
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) {
      hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    }
    return hash % 360;
  }

  const traitHue = (name) => hashHue(`trait:${name}`);
  const unitHue = (unit) => traitHue(unit.traits[0] || unit.name);
  const itemHue = (item) => traitHue(`item:${item.category}:${item.name}`);

  function cloneLineup(lineup) {
    return lineup.map((slot) => ({
      unitId: String(slot.unitId),
      items: Array.isArray(slot.items) ? slot.items.map(String) : []
    }));
  }

  function resolveUnitId(name) {
    const unit = UNIT_BY_NAME.get(name);
    return unit ? String(unit.id) : null;
  }

  function resolveItemId(name) {
    const item = ITEM_BY_NAME.get(name);
    return item ? String(item.id) : null;
  }

  const PRESET_DEFS = [
    {
      id: "ionic",
      name: "离子火花 7",
      tag: "7 离子火花 · 主唱 / 法师 / 迅击鼓手",
      units: [
        { name: "伊莉丝" },
        { name: "芸阿娜" },
        { name: "安妮", items: ["蓝霸符", "珠光护手", "纳什之牙"] },
        { name: "拉克丝" },
        { name: "提伯斯", items: ["狂徒铠甲", "石像鬼石板甲", "离子火花"] },
        { name: "阿萝拉", items: ["班克斯的魔法帽", "珠光护手", "大天使之杖"] },
        { name: "金克丝", items: ["无尽之刃", "最后的轻语", "红霸符"] },
        { name: "瑟提" },
        { name: "吉格斯" }
      ],
      phases: [
        {
          key: "early",
          label: "前期",
          stage: "2-1 ~ 2-5",
          level: "4~5 级",
          headline: "低费过渡，先保经济",
          summary: "用离子火花与高能流行低费卡打工，装备先合蓝霸符给后排法系，前排靠伊莉丝与二星护卫稳住血量。",
          units: [
            { name: "伊莉丝" },
            { name: "芸阿娜" },
            { name: "吉格斯", items: ["蓝霸符"] },
            { name: "拉克丝" }
          ],
          priorities: ["蓝霸符", "无用大棒", "女神之泪", "锁子甲"],
          tips: [
            "2-1 升 4 级，优先凑离子火花与法师/迅击鼓手过渡。",
            "3-1 前尽量保住 50 金币利息，不提前 D 牌。",
            "装备散件先放备战席，优先保证蓝霸符的合成件。"
          ]
        },
        {
          key: "mid",
          label: "中期",
          stage: "3-2 ~ 4-5",
          level: "6~7 级",
          headline: "小 D 提质量，找四费双核",
          summary: "3-2 升 6 级补安妮、提伯斯与阿萝拉，凑高离子火花；4-1 升 7 级小 D，优先找金克丝与二星前排。",
          units: [
            { name: "伊莉丝" },
            { name: "芸阿娜" },
            { name: "安妮", items: ["蓝霸符", "珠光护手"] },
            { name: "拉克丝" },
            { name: "提伯斯", items: ["石像鬼石板甲"] },
            { name: "阿萝拉", items: ["班克斯的魔法帽"] },
            { name: "金克丝", items: ["无尽之刃"] }
          ],
          priorities: ["蓝霸符", "珠光护手", "石像鬼石板甲", "无尽之刃"],
          tips: [
            "3-2 升 6 级，先凑 5/6 离子火花稳住战力。",
            "4-1 升 7 级小 D 20~30 金，找金克丝和阿萝拉。",
            "安妮带启动装，提伯斯带肉装，物理装预留给金克丝。"
          ]
        },
        {
          key: "late",
          label: "后期",
          stage: "5-1 之后",
          level: "8~9 级",
          headline: "双 C 成型，7 离子火花收官",
          summary: "8 级大 D 找齐安妮、提伯斯、阿萝拉、金克丝二星，再拉 9 补瑟提与吉格斯，完整开出 7 离子火花。",
          units: [
            { name: "伊莉丝" },
            { name: "芸阿娜" },
            { name: "安妮", items: ["蓝霸符", "珠光护手", "纳什之牙"] },
            { name: "拉克丝" },
            { name: "提伯斯", items: ["狂徒铠甲", "石像鬼石板甲", "离子火花"] },
            { name: "阿萝拉", items: ["班克斯的魔法帽", "珠光护手", "大天使之杖"] },
            { name: "金克丝", items: ["无尽之刃", "最后的轻语", "红霸符"] },
            { name: "瑟提" },
            { name: "吉格斯" }
          ],
          priorities: ["蓝霸符", "珠光护手", "无尽之刃", "石像鬼石板甲"],
          tips: [
            "8 级先保证金克丝、阿萝拉与提伯斯二星。",
            "9 级补瑟提、吉格斯，完整开出 7 离子火花。",
            "法抗多补最后的轻语，爆发高给前排补狂徒铠甲。"
          ]
        }
      ]
    },
    {
      id: "pentakill",
      name: "五杀乐队 7",
      tag: "7 五杀乐队 · 主宰 / 花式射手 / 法师",
      units: [
        { name: "纳尔" },
        { name: "奥拉夫" },
        { name: "卡尔萨斯", items: ["蓝霸符", "班克斯的魔法帽", "珠光护手"] },
        { name: "佛耶戈" },
        { name: "约里克" },
        { name: "凯尔", items: ["鬼索的狂暴之刃", "无尽之刃", "红霸符"] },
        { name: "莫德凯撒", items: ["冕卫", "珠光护手", "坚定之心"] },
        { name: "莎弥拉", items: ["无尽之刃", "最后的轻语", "汲取剑"] },
        { name: "安妮" }
      ],
      phases: [
        {
          key: "early",
          label: "前期",
          stage: "2-1 ~ 2-5",
          level: "4~5 级",
          headline: "五杀低费开局，物理装打工",
          summary: "纳尔、奥拉夫先开 2 五杀，莎弥拉暂带物理装备打工，补安妮撑前排并衔接法师羁绊过渡。",
          units: [
            { name: "纳尔" },
            { name: "奥拉夫" },
            { name: "莎弥拉", items: ["无尽之刃"] },
            { name: "安妮" }
          ],
          priorities: ["无尽之刃", "暴风之剑", "拳套", "锁子甲"],
          tips: [
            "2-1 升 4 级，用纳尔、奥拉夫与莎弥拉稳血。",
            "物理装备先合无尽之刃，由莎弥拉打工。",
            "留安妮与法师牌，为中期卡尔萨斯与五杀转型做准备。"
          ]
        },
        {
          key: "mid",
          label: "中期",
          stage: "3-2 ~ 4-5",
          level: "6~7 级",
          headline: "开 5 五杀，法系先启动",
          summary: "6 级补佛耶戈与安妮，7 级找到凯尔后转 5 五杀；蓝霸符先给卡尔萨斯，物理装继续由莎弥拉过渡。",
          units: [
            { name: "纳尔" },
            { name: "奥拉夫" },
            { name: "卡尔萨斯", items: ["蓝霸符"] },
            { name: "佛耶戈" },
            { name: "凯尔", items: ["鬼索的狂暴之刃"] },
            { name: "莎弥拉", items: ["无尽之刃"] },
            { name: "安妮" }
          ],
          priorities: ["蓝霸符", "鬼索的狂暴之刃", "无尽之刃", "冕卫"],
          tips: [
            "3-2 升 6 级，先找到佛耶戈开 4 五杀。",
            "4-1 升 7 级找凯尔，开出 5 五杀后停手存钱。",
            "卡尔萨斯带蓝霸符启动，凯尔的攻速装可先给莎弥拉。"
          ]
        },
        {
          key: "late",
          label: "后期",
          stage: "5-1 之后",
          level: "8~9 级",
          headline: "7 五杀成型，双 C 接管后期",
          summary: "8 级 D 约里克、凯尔、佛耶戈二星，拉 9 补莫德凯撒开 7 五杀；卡尔萨斯与凯尔双 C，安妮与莫德凯撒撑前排。",
          units: [
            { name: "纳尔" },
            { name: "奥拉夫" },
            { name: "卡尔萨斯", items: ["蓝霸符", "班克斯的魔法帽", "珠光护手"] },
            { name: "佛耶戈" },
            { name: "约里克" },
            { name: "凯尔", items: ["鬼索的狂暴之刃", "无尽之刃", "红霸符"] },
            { name: "莫德凯撒", items: ["冕卫", "珠光护手", "坚定之心"] },
            { name: "莎弥拉", items: ["无尽之刃", "最后的轻语", "汲取剑"] },
            { name: "安妮" }
          ],
          priorities: ["蓝霸符", "珠光护手", "鬼索的狂暴之刃", "无尽之刃", "冕卫"],
          tips: [
            "8 级优先把凯尔、卡尔萨斯、约里克 D 到二星。",
            "拉 9 补莫德凯撒，开满 7 五杀并顶住敌方前排。",
            "莎弥拉负责破甲与收割，物理装不要全部堆给凯尔。"
          ]
        }
      ]
    },
    {
      id: "heartsteel",
      name: "心之钢 7",
      tag: "7 心之钢 · 舞者 / 编舞师",
      units: [
        { name: "凯隐", items: ["泰坦的坚决", "汲取剑", "斯特拉克的挑战护手"] },
        { name: "瑟提", items: ["狂徒铠甲", "石像鬼石板甲", "坚定之心"] },
        { name: "伊泽瑞尔", items: ["无尽之刃", "最后的轻语", "蓝霸符"] },
        { name: "奎桑提" },
        { name: "拉露恩" },
        { name: "永恩", items: ["鬼索的狂暴之刃", "汲取剑", "泰坦的坚决"] },
        { name: "厄斐琉斯", items: ["鬼索的狂暴之刃", "无尽之刃", "红霸符"] },
        { name: "洛" },
        { name: "佛耶戈" }
      ],
      phases: [
        {
          key: "early",
          label: "前期",
          stage: "2-1 ~ 2-5",
          level: "4~5 级",
          headline: "3 心之钢开局，选本命滚经济",
          summary: "凯隐、瑟提、伊泽瑞尔直接开 3 心之钢并选择第一个本命；卡特琳娜补舞者，输出装先给伊泽瑞尔、战士装给凯隐。",
          units: [
            { name: "凯隐", items: ["泰坦的坚决"] },
            { name: "瑟提" },
            { name: "伊泽瑞尔", items: ["无尽之刃"] },
            { name: "卡特琳娜" }
          ],
          priorities: ["无尽之刃", "泰坦的坚决", "暴风之剑", "拳套"],
          tips: [
            "2-1 即可上 3 心之钢，围绕本命弈子打工。",
            "优先合无尽之刃与泰坦的坚决，保证换怪能力。",
            "吃本命与经济收益尽快升人口，低费卡不追三星。"
          ]
        },
        {
          key: "mid",
          label: "中期",
          stage: "3-2 ~ 4-5",
          level: "6~7 级",
          headline: "补 5 心之钢，拿第二个本命",
          summary: "6 级补奎桑提与拉露恩，7 级开 5 心之钢并选择第二个本命；永恩/凯隐带战士装，伊泽瑞尔带物理输出装过渡。",
          units: [
            { name: "凯隐", items: ["泰坦的坚决", "汲取剑"] },
            { name: "瑟提", items: ["狂徒铠甲", "石像鬼石板甲"] },
            { name: "伊泽瑞尔", items: ["无尽之刃", "蓝霸符"] },
            { name: "奎桑提", items: ["坚定之心"] },
            { name: "拉露恩", items: ["班克斯的魔法帽"] },
            { name: "永恩", items: ["鬼索的狂暴之刃", "汲取剑"] },
            { name: "佛耶戈" }
          ],
          priorities: ["无尽之刃", "汲取剑", "鬼索的狂暴之刃", "狂徒铠甲"],
          tips: [
            "3-2 升 6 级补奎桑提、拉露恩，先稳血量。",
            "4-1 升 7 级找永恩并开出 5 心之钢，选择第二个本命。",
            "瑟提先拿肉装，永恩与凯隐共用战士装备。"
          ]
        },
        {
          key: "late",
          label: "后期",
          stage: "5-1 之后",
          level: "8~9 级",
          headline: "7 心之钢大成，双核拉满",
          summary: "8 级 D 厄斐琉斯、永恩、拉露恩二星，拉 9 补洛与佛耶戈开出 7 心之钢；厄斐琉斯/永恩双核，瑟提与奎桑提顶前排。",
          units: [
            { name: "凯隐", items: ["泰坦的坚决", "汲取剑", "斯特拉克的挑战护手"] },
            { name: "瑟提", items: ["狂徒铠甲", "石像鬼石板甲", "坚定之心"] },
            { name: "伊泽瑞尔", items: ["无尽之刃", "最后的轻语", "蓝霸符"] },
            { name: "奎桑提" },
            { name: "拉露恩" },
            { name: "永恩", items: ["鬼索的狂暴之刃", "汲取剑", "泰坦的坚决"] },
            { name: "厄斐琉斯", items: ["鬼索的狂暴之刃", "无尽之刃", "红霸符"] },
            { name: "洛" },
            { name: "佛耶戈" }
          ],
          priorities: ["鬼索的狂暴之刃", "无尽之刃", "汲取剑", "狂徒铠甲", "石像鬼石板甲"],
          tips: [
            "8 级优先找厄斐琉斯，并把永恩、拉露恩补到二星。",
            "9 级补洛与佛耶戈，完整开出 7 心之钢。",
            "厄斐琉斯主远程输出，永恩侧翼切入，瑟提站主坦位。"
          ]
        }
      ]
    }
  ];

  function resolveSlots(entries) {
    return (entries || [])
      .map((entry) => {
        const unitId = resolveUnitId(entry.name);
        if (!unitId) return null;
        const items = (entry.items || []).map(resolveItemId).filter(Boolean);
        return { unitId, items };
      })
      .filter(Boolean);
  }

  const PRESETS = PRESET_DEFS.map((preset) => ({
    id: preset.id,
    name: preset.name,
    tag: preset.tag,
    slots: resolveSlots(preset.units),
    phases: (preset.phases || []).map((phase) => ({
      key: phase.key,
      label: phase.label,
      stage: phase.stage,
      level: phase.level,
      headline: phase.headline,
      summary: phase.summary,
      tips: phase.tips || [],
      slots: resolveSlots(phase.units),
      priorities: (phase.priorities || []).map(resolveItemId).filter(Boolean)
    }))
  }));
  const PRESET_BY_ID = new Map(PRESETS.map((preset) => [preset.id, preset]));

  function defaultState() {
    return {
      name: "我的棱彩阵容",
      capacity: 9,
      lineup: [],
      saved: [],
      guidePreset: PRESETS[0]?.id || "ionic",
      activePhase: "early"
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const cleanLineup = Array.isArray(parsed.lineup)
        ? parsed.lineup
            .filter((slot) => slot && UNIT_BY_ID.has(String(slot.unitId)))
            .map((slot) => ({
              unitId: String(slot.unitId),
              items: Array.isArray(slot.items)
                ? slot.items.map(String).filter((id) => ITEM_BY_ID.has(id)).slice(0, 3)
                : []
            }))
            .filter((slot, index, array) => array.findIndex((x) => x.unitId === slot.unitId) === index)
        : [];
      const capacity = Math.min(10, Math.max(4, Number(parsed.capacity) || 9));
      const saved = Array.isArray(parsed.saved)
        ? parsed.saved
            .filter((item) => item && typeof item.name === "string" && Array.isArray(item.lineup))
            .map((item) => ({
              id: String(item.id || Date.now() + Math.random()),
              name: item.name.slice(0, 28) || "未命名阵容",
              capacity: Math.min(10, Math.max(4, Number(item.capacity) || 9)),
              lineup: Array.isArray(item.lineup)
                ? item.lineup
                    .filter((slot) => slot && UNIT_BY_ID.has(String(slot.unitId)))
                    .map((slot) => ({
                      unitId: String(slot.unitId),
                      items: Array.isArray(slot.items)
                        ? slot.items.map(String).filter((id) => ITEM_BY_ID.has(id)).slice(0, 3)
                        : []
                    }))
                : []
            }))
            .slice(0, 10)
        : [];
      return {
        name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.slice(0, 28) : "我的棱彩阵容",
        capacity,
        lineup: cleanLineup,
        saved,
        guidePreset: PRESET_BY_ID.has(parsed.guidePreset) ? parsed.guidePreset : PRESETS[0]?.id || "ionic",
        activePhase: ["early", "mid", "late"].includes(parsed.activePhase) ? parsed.activePhase : null
      };
    } catch (error) {
      return defaultState();
    }
  }

  const state = loadState();
  if (state.lineup.length > state.capacity) state.capacity = Math.min(10, state.lineup.length);
  if (!state.lineup.length && !state.saved.length) {
    state.lineup = [];
  }

  const heroUi = { q: "", cost: "all", trait: "", lockedOnly: false };
  const codexHeroUi = { q: "", cost: "all", trait: "" };
  const traitCodexUi = { q: "", group: "all" };
  const itemCodexUi = { q: "", category: "全部" };
  const modalState = { unitId: null, q: "", category: "全部" };
  let toastTimer = null;

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          name: state.name,
          capacity: state.capacity,
          lineup: state.lineup,
          saved: state.saved,
          guidePreset: state.guidePreset,
          activePhase: state.activePhase
        })
      );
    } catch (error) {
      // file:// or privacy mode can disable localStorage; the page remains usable.
    }
  }

  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2100);
  }

  function unitSlots() {
    return state.lineup
      .map((slot) => ({ slot, unit: UNIT_BY_ID.get(slot.unitId) }))
      .filter((entry) => entry.unit);
  }

  function traitCounts() {
    const counts = new Map();
    for (const { unit } of unitSlots()) {
      for (const traitName of unit.traits) {
        counts.set(traitName, (counts.get(traitName) || 0) + 1);
      }
    }
    return counts;
  }

  function traitStates() {
    const counts = traitCounts();
    const rows = [];
    counts.forEach((count, traitName) => {
      const trait = TRAIT_BY_NAME.get(traitName);
      if (!trait) return;
      let activeIndex = -1;
      trait.breakpoints.forEach((breakpoint, index) => {
        if (count >= breakpoint) activeIndex = index;
      });
      const nextIndex = activeIndex + 1 < trait.breakpoints.length ? activeIndex + 1 : null;
      rows.push({ trait, count, activeIndex, nextIndex });
    });
    rows.sort((a, b) => {
      const aActive = a.activeIndex >= 0 ? 1 : 0;
      const bActive = b.activeIndex >= 0 ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      if (aActive && bActive) {
        if (a.activeIndex !== b.activeIndex) return b.activeIndex - a.activeIndex;
        return b.count - a.count;
      }
      const aNext = a.nextIndex === null ? 99 : a.trait.breakpoints[a.nextIndex] - a.count;
      const bNext = b.nextIndex === null ? 99 : b.trait.breakpoints[b.nextIndex] - b.count;
      return aNext - bNext || b.count - a.count;
    });
    return rows;
  }

  function traitEffectText(trait, index) {
    if (index === null || index < 0) return "";
    if (trait.tiers && trait.tiers[index]) return trait.tiers[index].effect || trait.description;
    if (trait.breakpoints.length === 1) return trait.description;
    return trait.description;
  }

  const ICON_ORIGIN = "https://jcc.aitft.com";

  function iconSourceUrl(entity) {
    const relative = String((entity && entity.icon) || "").trim();
    if (relative) {
      if (/^(?:data:|https?:\/\/)/i.test(relative)) return relative;
      const embedded = window.__JCC_ICON_DATA__;
      if (embedded && typeof embedded[relative] === "string") return embedded[relative];
      return relative;
    }
    const source = String((entity && entity.iconSource) || "").trim();
    if (!source) return "";
    if (/^(?:data:|https?:\/\/)/i.test(source)) return source;
    if (source.startsWith("/")) return `${ICON_ORIGIN}${source}`;
    return source;
  }

  function iconFallbackUrl(entity) {
    const source = String((entity && entity.iconSource) || "").trim();
    if (!source) return "";
    if (/^https?:\/\//i.test(source)) return source;
    return `${ICON_ORIGIN}${source.startsWith("/") ? "" : "/"}${source}`;
  }

  function realIconHtml(entity, className, alt) {
    const source = iconSourceUrl(entity);
    if (!source) return "";
    const fallback = iconFallbackUrl(entity);
    return `<img class="${esc(className || "real-icon")}" src="${esc(source)}" alt="${esc(alt || "")}" loading="lazy" decoding="async"${fallback ? ` data-fallback="${esc(fallback)}"` : ""} onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback}else{this.hidden=true}">`;
  }

  function avatarHtml(unit, sizeClass) {
    const first = Array.from(unit.name)[0] || "?";
    const icon = realIconHtml(unit, "avatar-img", "");
    return `<span class="avatar ${sizeClass || ""}" style="--hue:${unitHue(unit)}" aria-hidden="true"><span class="avatar-fallback">${esc(first)}</span>${icon}</span>`;
  }

  function traitMiniHtml(name) {
    const trait = TRAIT_BY_NAME.get(name);
    const icon = trait ? realIconHtml(trait, "trait-mini-icon", "") : "";
    return `<span class="trait-mini" style="--hue:${traitHue(name)}">${icon}<span>${esc(name)}</span></span>`;
  }

  function traitIconHtml(trait, className) {
    const icon = trait ? realIconHtml(trait, "trait-icon", "") : "";
    const first = trait ? Array.from(trait.name)[0] || "羁" : "羁";
    return `<span class="trait-icon-box ${className || ""}" style="--hue:${trait ? traitHue(trait.name) : 260}" aria-hidden="true"><span class="icon-fallback">${esc(first)}</span>${icon}</span>`;
  }

  function itemIconHtml(item, className, fallbackText) {
    const glyph = fallbackText || itemGlyph(item);
    return `<span class="${className || "item-icon-box"}" style="--hue:${itemHue(item)}" aria-hidden="true"><span class="item-icon-fallback">${esc(glyph)}</span>${realIconHtml(item, "item-icon", "")}</span>`;
  }

  function costBadgeHtml(unit) {
    return `<span class="cost-badge" data-cost="${unit.cost}">${unit.cost} 费</span>`;
  }

  function activeTraitText(entry) {
    if (entry.activeIndex >= 0) return `当前生效：${traitEffectText(entry.trait, entry.activeIndex)}`;
    const nextCount = entry.trait.breakpoints[entry.nextIndex];
    return `下一档 ${nextCount} 人：${traitEffectText(entry.trait, entry.nextIndex)}`;
  }

  function renderPresetButtons() {
    $("presetButtons").innerHTML = PRESETS.map(
      (preset) =>
        `<button class="preset-chip ${state.guidePreset === preset.id ? "active" : ""}" data-action="preset" data-preset="${preset.id}" title="${esc(preset.tag)}">${esc(preset.name)}</button>`
    ).join("");
  }

  function markCustomized() {
    state.activePhase = null;
  }

  function phaseRows(phase) {
    return phase.slots
      .map((slot) => ({
        unit: UNIT_BY_ID.get(slot.unitId),
        items: slot.items.map((id) => ITEM_BY_ID.get(id)).filter(Boolean)
      }))
      .filter((entry) => entry.unit);
  }

  function phaseItemTag(item) {
    return `<span class="phase-item-tag" title="${esc(item.name)} · ${esc(item.role || item.category || "")}">${itemIconHtml(item, "item-icon-box mini")}<span>${esc(item.name)}</span></span>`;
  }

  function renderPhaseGuide() {
    const container = $("phaseGuide");
    if (!container) return;
    const preset = PRESET_BY_ID.get(state.guidePreset) || PRESETS[0];
    if (!preset) {
      container.innerHTML = "";
      return;
    }
    const cards = preset.phases
      .map((phase, index) => {
        const rows = phaseRows(phase);
        const unitChips = rows
          .map(
            ({ unit }) => `
              <span class="phase-unit" data-cost="${unit.cost}" title="${esc(unit.name)} · ${esc(unit.traits.join(" / "))}">
                ${avatarHtml(unit)}
                <span class="phase-unit-name">${esc(unit.name)}</span>
                <span class="phase-unit-cost">${unit.cost} 费</span>
              </span>`
          )
          .join("");
        const gearLines = rows
          .filter((entry) => entry.items.length)
          .map(
            ({ unit, items }) => `
              <div class="phase-gear-line">
                <span class="phase-gear-owner">${esc(unit.name)}</span>
                <span class="phase-gear-arrow">→</span>
                <span class="phase-gear-items">${items.map(phaseItemTag).join("")}</span>
              </div>`
          )
          .join("");
        const priorities = phase.priorities.map((id) => ITEM_BY_ID.get(id)).filter(Boolean);
        const tips = phase.tips.map((tip) => `<li>${esc(tip)}</li>`).join("");
        const active = state.activePhase === phase.key;
        return `
          <article class="phase-card ${active ? "active" : ""}" data-phase-key="${phase.key}">
            <div class="phase-top">
              <span class="phase-step"><b>${String(index + 1).padStart(2, "0")}</b><span>${esc(phase.label)}</span></span>
              <span class="phase-stage">${esc(phase.stage)} · ${esc(phase.level)}</span>
            </div>
            <h3>${esc(phase.headline)}</h3>
            <p class="phase-summary">${esc(phase.summary)}</p>
            <div class="phase-label">推荐弈子 <span>${rows.length} 名</span></div>
            <div class="phase-units">${unitChips}</div>
            ${gearLines ? `<div class="phase-label">带装思路</div><div class="phase-gear-list">${gearLines}</div>` : ""}
            ${priorities.length ? `<div class="phase-label">装备优先级</div><div class="phase-priorities">${priorities.map(phaseItemTag).join("")}</div>` : ""}
            <div class="phase-label">节奏要点</div>
            <ul class="phase-tips">${tips}</ul>
            <div class="phase-card-foot">
              <button class="btn phase-apply-btn ${active ? "is-active" : ""}" data-action="apply-phase" data-preset="${preset.id}" data-phase="${phase.key}">${active ? "已载入 · 可继续调整" : `载入${esc(phase.label)}阵容`}</button>
            </div>
          </article>`;
      })
      .join("");
    container.innerHTML = `
      <div class="phase-guide-head">
        <div>
          <span class="phase-eyebrow">运营节奏 · 前期 / 中期 / 后期</span>
          <h2>${esc(preset.name)} <span>三阶段过渡路线</span></h2>
          <p>${esc(preset.tag)} · 点击任一阶段可载入对应弈子与装备，载入后仍可自由调整。</p>
        </div>
        <div class="phase-guide-actions">
          <span class="phase-legend"><i class="legend-dot early"></i>前期<i class="legend-dot mid"></i>中期<i class="legend-dot late"></i>后期</span>
          <button class="btn btn-small" data-action="preset" data-preset="${preset.id}">载入完整成型阵容</button>
        </div>
      </div>
      <div class="phase-grid">${cards}</div>`;
  }

  function renderCostPills(containerId, selected, dataName) {
    const labels = { all: "全部" };
    $(containerId).innerHTML = COST_OPTIONS.map((cost) => {
      const text = cost === "all" ? labels.all : `${cost} 费`;
      return `<button class="pill ${selected === cost ? "active" : ""}" data-${dataName}="${cost}" aria-pressed="${selected === cost}">${text}</button>`;
    }).join("");
  }

  function fillTraitSelect(selectId, current) {
    const select = $(selectId);
    const makeGroup = (group, label) =>
      `<optgroup label="${label}">${D.traits
        .filter((trait) => trait.group === group)
        .map((trait) => `<option value="${esc(trait.name)}" ${current === trait.name ? "selected" : ""}>${esc(trait.name)}</option>`)
        .join("")}</optgroup>`;
    select.innerHTML =
      `<option value="">全部羁绊</option>` +
      makeGroup("种族羁绊", "种族羁绊") +
      makeGroup("职业羁绊", "职业羁绊");
  }

  function filteredPickerHeroes() {
    const query = heroUi.q.trim().toLowerCase();
    return D.units.filter((unit) => {
      if (heroUi.cost !== "all" && unit.cost !== heroUi.cost) return false;
      if (heroUi.trait && !unit.traits.includes(heroUi.trait)) return false;
      if (heroUi.lockedOnly && !unit.requiresUnlock) return false;
      if (query) {
        const haystack = `${unit.name} ${unit.traits.join(" ")}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }

  function renderHeroPicker() {
    const list = filteredPickerHeroes();
    const selectedIds = new Set(state.lineup.map((slot) => slot.unitId));
    $("heroCount").textContent = `${list.length} / ${D.units.length}`;
    $("heroCountInline").textContent = `当前 ${list.length} 项`;
    if (!list.length) {
      $("heroPicker").innerHTML = `<div class="empty-note" style="grid-column:1/-1">没有符合条件的弈子。<br>试试清除搜索或放宽筛选项。</div>`;
      return;
    }
    $("heroPicker").innerHTML = list
      .map((unit) => {
        const picked = selectedIds.has(String(unit.id));
        return `
          <article class="hero-card ${picked ? "in-lineup" : ""}" data-cost="${unit.cost}" data-action="open-hero" data-id="${unit.id}" title="查看 ${esc(unit.name)} 详情">
            ${avatarHtml(unit)}
            <div class="hero-card-main">
              <div class="hero-name">${esc(unit.name)}</div>
              <div class="hero-traits">${unit.traits.map(traitMiniHtml).join("")}</div>
            </div>
            <button class="icon-btn card-add" data-action="add-unit" data-id="${unit.id}" ${picked ? "disabled" : ""} aria-label="${picked ? "已上阵" : `上阵 ${esc(unit.name)}`}" title="${picked ? "已上阵" : "加入阵容"}">${picked ? "✓" : "+"}</button>
          </article>`;
      })
      .join("");
  }

  function renderBoard() {
    const slots = [];
    for (let index = 0; index < state.capacity; index += 1) {
      const slot = state.lineup[index];
      if (!slot) {
        slots.push(`
          <button class="board-slot empty" data-action="focus-hero" aria-label="添加第 ${index + 1} 名弈子">
            <span class="empty-plus">+</span>
            <span>空位 ${index + 1}</span>
            <span style="font-size:9px">点击选择弈子</span>
          </button>`);
        continue;
      }
      const unit = UNIT_BY_ID.get(slot.unitId);
      if (!unit) continue;
      const equipMini = [0, 1, 2]
        .map((itemIndex) => {
          const item = slot.items[itemIndex] ? ITEM_BY_ID.get(slot.items[itemIndex]) : null;
          return item
            ? `<span class="equip-mini filled" title="${esc(item.name)} · ${esc(item.role || "")}">${itemIconHtml(item, "item-icon-box mini")}<span class="equip-mini-name">${esc(item.name)}</span></span>`
            : `<span class="equip-mini">装备 ${itemIndex + 1}</span>`;
        })
        .join("");
      slots.push(`
        <article class="board-slot filled" data-cost="${unit.cost}" data-action="open-hero" data-id="${unit.id}" title="点击为 ${esc(unit.name)} 配置装备">
          <div class="slot-top">
            <div style="display:flex;align-items:center;gap:5px">
              ${costBadgeHtml(unit)}
              ${unit.requiresUnlock ? '<span class="lock-dot">需解锁</span>' : ""}
            </div>
            <button class="slot-remove" data-action="remove-unit" data-id="${unit.id}" aria-label="移除 ${esc(unit.name)}" title="移出阵容">×</button>
          </div>
          <div class="slot-identity">
            ${avatarHtml(unit, "avatar-small")}
            <div class="hero-name">${esc(unit.name)}</div>
          </div>
          <div class="slot-traits">${unit.traits.map(traitMiniHtml).join("")}</div>
          <div class="equip-strip">${equipMini}</div>
        </article>`);
    }
    $("boardGrid").innerHTML = slots.join("");
    const totalCost = unitSlots().reduce((sum, entry) => sum + entry.unit.cost, 0);
    $("boardMeta").innerHTML = `<span>${state.lineup.length} / ${state.capacity} 人口</span><span>·</span><span>总费用 ${totalCost}</span>`;
  }

  function renderMetrics() {
    const rows = unitSlots();
    const totalCost = rows.reduce((sum, entry) => sum + entry.unit.cost, 0);
    const activeCount = traitStates().filter((entry) => entry.activeIndex >= 0).length;
    const lockedCount = rows.filter((entry) => entry.unit.requiresUnlock).length;
    $("lineupMetrics").innerHTML = `
      <div class="metric"><strong>${state.lineup.length}/${state.capacity}</strong><span>上场人口</span></div>
      <div class="metric"><strong>${totalCost}</strong><span>总费用</span></div>
      <div class="metric"><strong>${activeCount}</strong><span>已激活羁绊</span></div>
      <div class="metric"><strong>${lockedCount}</strong><span>需解锁弈子</span></div>`;
  }

  function renderTraitProgress() {
    const states = traitStates();
    if (!states.length) {
      $("traitProgress").innerHTML = `<div class="empty-note">先从左侧加入弈子，<br>这里会自动计算羁绊档位与下一目标。</div>`;
      return;
    }
    $("traitProgress").innerHTML = states
      .map((entry) => {
        const { trait, count, activeIndex, nextIndex } = entry;
        const active = activeIndex >= 0;
        const nextCount = nextIndex === null ? null : trait.breakpoints[nextIndex];
        const nextText = nextCount === null ? "已达最高档" : `下一档 ${nextCount} 人`;
        const pips = trait.breakpoints
          .map((breakpoint) => `<span class="pip ${count >= breakpoint ? "on" : ""}" title="${breakpoint} 人"></span>`)
          .join("");
        const tierRows = trait.breakpoints
          .map((breakpoint, index) => {
            const reached = index <= activeIndex;
            const current = index === activeIndex;
            return `<div class="tier-item ${reached ? "reached" : ""} ${current ? "current" : ""}"><strong>${breakpoint} 人</strong>${nl(traitEffectText(trait, index))}</div>`;
          })
          .join("");
        return `
          <details class="trait-row ${active ? "active" : ""}" style="--hue:${traitHue(trait.name)}">
            <summary>
              <div class="trait-summary-top">
                <span class="trait-summary-title">${traitIconHtml(trait)}<span class="trait-summary-name">${esc(trait.name)}</span></span>
                <span class="trait-count">${count} 人${active ? " · 已激活" : " · 未激活"}</span>
              </div>
              <div class="trait-pips">${pips}<span class="trait-next">${nextText}</span></div>
              <div class="trait-preview">${nl(activeTraitText(entry))}</div>
            </summary>
            <div class="trait-detail">
              <div class="trait-base">${nl(trait.description)}</div>
              ${tierRows}
            </div>
          </details>`;
      })
      .join("");
  }

  function candidateScore(unit, counts) {
    let score = -unit.cost * 1.25;
    if (unit.requiresUnlock) score -= 16;
    const reasons = [];
    let linkedTraits = 0;
    for (const traitName of unit.traits) {
      const trait = TRAIT_BY_NAME.get(traitName);
      if (!trait) continue;
      const current = counts.get(traitName) || 0;
      const next = current + 1;
      if (current > 0) linkedTraits += 1;
      if (trait.breakpoints.includes(next)) {
        score += current > 0 ? 155 + next * 2 : 125;
        reasons.push(current > 0 ? `${trait.name} ${current}→${next}` : `激活 ${trait.name}`);
      } else if (current > 0) {
        score += 4;
        const breakpoint = trait.breakpoints.find((value) => value > next);
        if (breakpoint) {
          const distance = breakpoint - next;
          score += Math.max(0, 18 - distance * 5);
          if (distance <= 1) reasons.push(`${trait.name} 接近 ${breakpoint}`);
        }
      } else {
        const first = trait.breakpoints[0];
        if (first > next && first - next <= 1) score += 7;
      }
    }
    if (!linkedTraits && counts.size > 0) score -= 42;
    return { score, reasons };
  }

  function rankedCandidates(limit) {
    const counts = traitCounts();
    const selectedIds = new Set(state.lineup.map((slot) => slot.unitId));
    return D.units
      .filter((unit) => !selectedIds.has(String(unit.id)))
      .map((unit) => {
        const scored = candidateScore(unit, counts);
        return { unit, ...scored };
      })
      .sort((a, b) => b.score - a.score || a.unit.cost - b.unit.cost || a.unit.id.localeCompare(b.unit.id))
      .slice(0, limit);
  }

  function renderCandidates() {
    const full = state.lineup.length >= state.capacity;
    const candidates = rankedCandidates(5);
    if (!candidates.length) {
      $("candidates").innerHTML = `<div class="empty-note">暂时没有可补强的弈子。</div>`;
      return;
    }
    const header = full
      ? `<div class="trait-base" style="margin:0 0 6px">阵容已达目标人口，可先移除再加入。</div>`
      : "";
    $("candidates").innerHTML =
      header +
      candidates
        .map(({ unit, reasons }) => `
          <div class="candidate">
            ${avatarHtml(unit, "avatar-small")}
            <div class="candidate-main">
              <div class="candidate-name">${esc(unit.name)} <span style="color:var(--faint);font-weight:500">· ${unit.cost} 费</span></div>
              <div class="candidate-reason">${esc(reasons.slice(0, 2).join(" · ") || `${unit.traits.join(" / ")} 拼图`)}</div>
            </div>
            <button class="icon-btn card-add" data-action="add-unit" data-id="${unit.id}" ${full ? "disabled" : ""} aria-label="加入 ${esc(unit.name)}" title="加入阵容">+</button>
          </div>`)
        .join("");
  }

  function renderSaved() {
    const strip = $("savedStrip");
    if (!state.saved.length) {
      strip.classList.remove("show");
      $("savedChips").innerHTML = "";
      return;
    }
    strip.classList.add("show");
    $("savedChips").innerHTML = state.saved
      .map(
        (saved) => `
          <span class="saved-chip">
            <button class="saved-load" data-action="load-saved" data-id="${esc(saved.id)}">${esc(saved.name)} · ${saved.lineup.length}人</button>
            <button class="saved-delete" data-action="delete-saved" data-id="${esc(saved.id)}" aria-label="删除方案 ${esc(saved.name)}" title="删除">×</button>
          </span>`
      )
      .join("");
  }

  function syncTopControls() {
    if (document.activeElement !== $("lineupName")) $("lineupName").value = state.name;
    $("capacitySelect").value = String(state.capacity);
  }

  function renderWorkspace() {
    syncTopControls();
    renderPresetButtons();
    renderPhaseGuide();
    renderHeroPicker();
    renderBoard();
    renderMetrics();
    renderTraitProgress();
    renderCandidates();
    renderSaved();
  }

  function addUnit(unitId) {
    const id = String(unitId);
    const unit = UNIT_BY_ID.get(id);
    if (!unit) return false;
    if (state.lineup.some((slot) => slot.unitId === id)) {
      showToast(`${unit.name} 已在阵容中`);
      return false;
    }
    if (state.lineup.length >= state.capacity) {
      showToast(`已达 ${state.capacity} 人口上限，先移除一名弈子`);
      return false;
    }
    markCustomized();
    state.lineup.push({ unitId: id, items: [] });
    persist();
    renderWorkspace();
    showToast(`已加入 ${unit.name}`);
    return true;
  }

  function removeUnit(unitId) {
    const id = String(unitId);
    const unit = UNIT_BY_ID.get(id);
    markCustomized();
    state.lineup = state.lineup.filter((slot) => slot.unitId !== id);
    persist();
    renderWorkspace();
    if (modalState.unitId === id) renderModal();
    if (unit) showToast(`已移除 ${unit.name}`);
  }

  function clearLineup() {
    if (!state.lineup.length) {
      showToast("阵容已经是空的");
      return;
    }
    markCustomized();
    state.lineup = [];
    persist();
    renderWorkspace();
    if (modalState.unitId) renderModal();
    showToast("已清空阵容");
  }

  function applyPreset(presetId) {
    const preset = PRESET_BY_ID.get(presetId);
    if (!preset) return;
    state.guidePreset = preset.id;
    state.activePhase = "late";
    state.name = preset.name;
    state.lineup = cloneLineup(preset.slots);
    state.capacity = Math.min(10, Math.max(9, state.lineup.length));
    persist();
    renderWorkspace();
    if (modalState.unitId) renderModal();
    showToast(`已载入示例：${preset.name}`);
  }

  function applyPhase(presetId, phaseKey) {
    const preset = PRESET_BY_ID.get(presetId);
    const phase = preset && preset.phases.find((entry) => entry.key === phaseKey);
    if (!preset || !phase || !phase.slots.length) return;
    state.guidePreset = preset.id;
    state.activePhase = phase.key;
    state.name = `${preset.name} · ${phase.label}`;
    state.lineup = cloneLineup(phase.slots);
    state.capacity = Math.max(4, Math.min(10, state.lineup.length));
    persist();
    renderWorkspace();
    if (modalState.unitId) renderModal();
    showToast(`已载入 ${preset.name} 的${phase.label}阵容`);
  }

  function autoComplete() {
    if (state.lineup.length >= state.capacity) {
      showToast("阵容已满；可提高目标人口或先替换弈子");
      return;
    }
    if (!state.lineup.length) {
      applyPreset(PRESETS[0].id);
      if (state.lineup.length >= state.capacity) return;
    }
    let guard = 0;
    while (state.lineup.length < state.capacity && guard < 12) {
      guard += 1;
      const best = rankedCandidates(1)[0];
      if (!best) break;
      state.lineup.push({ unitId: String(best.unit.id), items: [] });
    }
    markCustomized();
    persist();
    renderWorkspace();
    if (modalState.unitId) renderModal();
    showToast(`已按羁绊触发评分补全至 ${state.lineup.length} 人`);
  }

  function saveLineup() {
    if (!state.lineup.length) {
      showToast("空阵容不需要保存");
      return;
    }
    const name = (state.name || "").trim().slice(0, 28) || "未命名阵容";
    state.name = name;
    const entry = {
      id: String(Date.now()),
      name,
      capacity: state.capacity,
      lineup: cloneLineup(state.lineup),
      savedAt: new Date().toISOString()
    };
    const existing = state.saved.findIndex((item) => item.name === name);
    if (existing >= 0) state.saved.splice(existing, 1, { ...entry, id: state.saved[existing].id });
    else state.saved.unshift(entry);
    state.saved = state.saved.slice(0, 8);
    persist();
    renderSaved();
    showToast(existing >= 0 ? `已更新方案「${name}」` : `已保存方案「${name}」`);
  }

  function loadSaved(id) {
    const item = state.saved.find((entry) => entry.id === String(id));
    if (!item) return;
    markCustomized();
    state.name = item.name;
    state.capacity = Math.max(item.capacity, item.lineup.length);
    state.lineup = cloneLineup(item.lineup);
    persist();
    renderWorkspace();
    if (modalState.unitId) renderModal();
    showToast(`已载入方案「${item.name}」`);
  }

  function deleteSaved(id) {
    state.saved = state.saved.filter((entry) => entry.id !== String(id));
    persist();
    renderSaved();
    showToast("已删除保存的方案");
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (error) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  function summaryText() {
    const rows = unitSlots();
    const states = traitStates();
    const active = states.filter((entry) => entry.activeIndex >= 0);
    const totalCost = rows.reduce((sum, entry) => sum + entry.unit.cost, 0);
    const lines = [
      `【金铲铲之战 S19 · ${D.snapshot.latestVersion}】`,
      `阵容：${state.name || "未命名阵容"}（${state.lineup.length}/${state.capacity} 人口，总费用 ${totalCost}）`,
      "",
      "弈子与装备："
    ];
    rows.forEach(({ slot, unit }) => {
      const items = slot.items.map((id) => ITEM_BY_ID.get(id)?.name).filter(Boolean);
      lines.push(`- ${unit.name}（${unit.cost}费）｜${unit.traits.join(" / ")}${items.length ? `｜${items.join(" + ")}` : "｜未配装"}`);
    });
    lines.push("", "已激活羁绊：");
    if (!active.length) lines.push("- 暂无激活羁绊");
    active.forEach((entry) => {
      lines.push(`- ${entry.trait.name}（${entry.count}）：${traitEffectText(entry.trait, entry.activeIndex)}`);
    });
    const guide = PRESET_BY_ID.get(state.guidePreset) || PRESETS[0];
    if (guide && guide.phases.length) {
      lines.push("", `运营节奏参考（${guide.name} · 非强度榜）：`);
      guide.phases.forEach((phase) => {
        const names = phaseRows(phase).map((entry) => entry.unit.name).join("、");
        lines.push(`- ${phase.label}（${phase.stage}，${phase.level}）${phase.headline}：${names}`);
      });
    }
    const scope = D.snapshot.patchApplied
      ? `已合并官方 ${D.snapshot.latestVersion} 调整（${D.snapshot.latestEffective} 生效）`
      : D.snapshot.noticeAutoUpdated && D.snapshot.latestVersion !== D.snapshot.baseVersion
        ? `官方公告已自动同步至 ${D.snapshot.latestVersion}，基础资料为 ${D.snapshot.baseVersion}（数值以基础资料为准）`
        : `基础资料已自动更新（核对日 ${D.snapshot.baseUpdated}）`;
    lines.push("", `数据口径：基础资料 ${D.snapshot.baseVersion}，${scope}`);
    return lines.join("\n");
  }

  async function copySummary() {
    const ok = await copyText(summaryText());
    showToast(ok ? "阵容摘要已复制到剪贴板" : "复制失败，请手动选择文本");
  }

  function exportJson() {
    const payload = {
      game: "金铲铲之战",
      season: "S19 棱彩音乐盛典",
      dataVersion: D.snapshot.latestVersion,
      name: state.name,
      capacity: state.capacity,
      guidePresetId: state.guidePreset,
      guidePresetName: (PRESET_BY_ID.get(state.guidePreset) || PRESETS[0])?.name || "",
      lineup: unitSlots().map(({ slot, unit }) => ({
        id: unit.id,
        name: unit.name,
        cost: unit.cost,
        traits: unit.traits,
        requiresUnlock: unit.requiresUnlock,
        items: slot.items.map((id) => ITEM_BY_ID.get(id)).filter(Boolean).map((item) => ({
          id: item.id,
          name: item.name,
          category: item.category
        }))
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(state.name || "我的阵容").replace(/[\\/:*?"<>|]/g, "_")}_S19.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    showToast("已导出 JSON 方案");
  }

  function renderHeroCodex() {
    const query = codexHeroUi.q.trim().toLowerCase();
    const list = D.units.filter((unit) => {
      if (codexHeroUi.cost !== "all" && unit.cost !== codexHeroUi.cost) return false;
      if (codexHeroUi.trait && !unit.traits.includes(codexHeroUi.trait)) return false;
      if (query && !`${unit.name} ${unit.traits.join(" ")}`.toLowerCase().includes(query)) return false;
      return true;
    });
    $("codexHeroCount").textContent = `${list.length} 项`;
    $("heroCodexGrid").innerHTML = list
      .map((unit) => `
        <article class="codex-hero" data-cost="${unit.cost}" data-action="open-hero" data-id="${unit.id}" tabindex="0">
          <div class="codex-hero-top">
            ${avatarHtml(unit)}
            <div style="min-width:0;flex:1">
              <h3>${esc(unit.name)}</h3>
              <div class="codex-meta">${costBadgeHtml(unit)}${unit.requiresUnlock ? '<span class="lock-dot">需解锁</span>' : "<span>可直接刷新</span>"}</div>
            </div>
          </div>
          <div class="hero-traits">${unit.traits.map(traitMiniHtml).join("")}</div>
          <div class="codex-hero-foot"><span>${unit.traits.length} 项羁绊</span><span>查看详情与配装 →</span></div>
        </article>`)
      .join("");
  }

  function traitIntro(trait) {
    const description = String(trait.description || "").trim();
    if (!description || !trait.tiers.length) return description;
    const beforeTiers = description.split(/\s*\(\d+\)(?=.)/)[0].trim();
    if (beforeTiers && beforeTiers.length < description.length) return beforeTiers;
    const repeatsTierText = trait.tiers.some((tier) => {
      const probe = String(tier.effect || "").replace(/\s+/g, "").slice(0, 14);
      return probe && description.replace(/\s+/g, "").includes(probe);
    });
    return repeatsTierText ? "" : description;
  }

  function renderTraitCodex() {
    const query = traitCodexUi.q.trim().toLowerCase();
    const list = D.traits.filter((trait) => {
      if (traitCodexUi.group !== "all" && trait.group !== traitCodexUi.group) return false;
      if (!query) return true;
      return `${trait.name} ${trait.description} ${trait.tiers.map((tier) => tier.effect).join(" ")} ${trait.members.map((member) => member.name).join(" ")}`
        .toLowerCase()
        .includes(query);
    });
    $("traitCodexCount").textContent = `${list.length} / ${D.traits.length} 项`;
    $("traitCodexGrid").innerHTML = list
      .map((trait) => {
        const members = trait.members.length
          ? trait.members
              .map(
                (member) => `
                  <button class="member-chip" data-cost="${member.cost}" data-action="open-hero" data-id="${member.id}" title="查看 ${esc(member.name)} 详情">
                    <span class="member-name">${esc(member.name)}</span>
                    <span class="member-cost">${member.cost} 费</span>
                  </button>`
              )
              .join("")
          : `<span class="member-empty">衍生羁绊，无直接对应弈子</span>`;
        const tiers = trait.tiers.length
          ? `<div class="trait-tier-list">${trait.tiers
              .map((tier) => {
                const count = esc(tier.countLabel).replace(/\s*人$/, "");
                return `
                  <div class="trait-tier-row">
                    <span class="trait-tier-count"><strong>${count}</strong> 人</span>
                    <span class="trait-tier-effect">${nl(tier.effect)}</span>
                  </div>`;
              })
              .join("")}</div>`
          : `<div class="trait-unique-note">单档特质：满足羁绊条件即可生效，无需叠加人数档位。</div>`;
        const intro = traitIntro(trait);
        const thresholdPills = trait.breakpoints
          .map((bp) => `<span class="trait-pill">${bp} 人</span>`)
          .join("");
        return `
          <article class="trait-codex-card ${trait.unique ? "is-unique" : ""}" style="--hue:${traitHue(trait.name)}">
            <div class="trait-card-head">
              ${traitIconHtml(trait, "trait-card-icon")}
              <div class="trait-title-block">
                <div class="trait-title-row">
                  <h3>${esc(trait.name)}</h3>
                  <span class="group-tag">${esc(trait.group.replace("羁绊", ""))}</span>
                </div>
                <div class="trait-card-pills">
                  ${thresholdPills}
                  ${trait.hasEmblem ? '<span class="trait-pill emblem">带转职纹章</span>' : ""}
                </div>
              </div>
            </div>
            ${intro ? `<p class="trait-codex-desc">${nl(intro)}</p>` : ""}
            ${tiers}
            <div class="trait-card-foot">
              <div class="trait-members-head"><span>相关弈子</span><span>${trait.members.length} 名</span></div>
              <div class="member-chips">${members}</div>
            </div>
          </article>`;
      })
      .join("");
    if (!list.length) {
      $("traitCodexGrid").innerHTML = `<div class="empty-note" style="grid-column:1/-1">没有符合条件的羁绊，试试清除搜索或切换分类。</div>`;
    }
  }

  function itemGlyph(item) {
    const map = {
      "基础装备": "基",
      "成型装备": "装",
      "光明武器": "光",
      "特殊装备": "特",
      "辅助装备": "辅",
      "神器装备": "神",
      "转职纹章": "纹"
    };
    return map[item.category] || "装";
  }

  function itemCardHtml(item) {
    return `
      <article class="item-card" style="--hue:${itemHue(item)}">
        <div class="item-card-head">
          ${itemIconHtml(item, "item-icon-box")}
          <div class="item-card-title">
            <h3>${esc(item.name)}</h3>
            <div class="item-category">${esc(item.category)}</div>
          </div>
          <div class="item-role">${esc(item.role)}</div>
        </div>
        ${item.stats ? `<div class="item-stats">${nl(item.stats)}</div>` : ""}
        ${item.effect ? `<div class="item-effect">${nl(item.effect)}</div>` : ""}
        <div class="item-recipe">来源 / 合成：${esc(item.recipe)}</div>
      </article>`;
  }

  function filteredCodexItems() {
    const query = itemCodexUi.q.trim().toLowerCase();
    return D.items.filter((item) => {
      if (itemCodexUi.category !== "全部" && item.category !== itemCodexUi.category) return false;
      if (!query) return true;
      return `${item.name} ${item.category} ${item.stats} ${item.effect} ${item.role} ${item.recipe}`.toLowerCase().includes(query);
    });
  }

  function renderItemCodex() {
    const list = filteredCodexItems();
    $("itemCount").textContent = `${list.length} / ${D.items.length}`;
    $("itemCodexGrid").innerHTML = list.length
      ? list.map(itemCardHtml).join("")
      : `<div class="empty-note" style="grid-column:1/-1">没有符合条件的装备。</div>`;
  }

  function renderItemCategoryPills() {
    $("itemCategoryPills").innerHTML = ITEM_CATEGORIES.map((category) => {
      const count = category === "全部" ? D.items.length : D.items.filter((item) => item.category === category).length;
      return `<button class="pill ${itemCodexUi.category === category ? "active" : ""}" data-item-cat="${esc(category)}" aria-pressed="${itemCodexUi.category === category}">${esc(category)} ${count}</button>`;
    }).join("");
  }

  function renderOfficialBox(containerId) {
    const rec = D.emblemRecommendations;
    $(containerId).innerHTML = `
      <div class="official-box">
        <h3>官方推荐｜转职纹章搭配</h3>
        <p>${esc(rec.title)} · ${esc(rec.published)} · <a href="${esc(rec.url)}" target="_blank" rel="noopener noreferrer">查看官方原图</a></p>
        <div class="official-list">
          ${rec.rows
            .map((row) => `<div class="official-item"><strong>${esc(row.unit)} + ${esc(row.emblem)}</strong><br><span>${esc(row.advice)}</span></div>`)
            .join("")}
        </div>
      </div>`;
  }

  function renderPatchView() {
    const patch = D.patch;
    const snap = D.snapshot;
    const sections = Array.isArray(patch.sections) ? patch.sections : [];
    const effectiveLabel = patch.effective ? ` · ${patch.effective} 生效` : "";
    $("patchSubtitle").textContent = `${patch.title} · 发布 ${patch.published || "以官方为准"}${effectiveLabel}`;
    const noticeFetchedLabel = snap.noticeFetchedAt
      ? new Date(snap.noticeFetchedAt).toLocaleString("zh-CN", { hour12: false })
      : "随站点构建";
    const summaryTag = snap.noticeAutoUpdated
      ? snap.patchApplied
        ? "官方自动同步 · 数值已合并"
        : snap.latestVersion === snap.baseVersion
          ? "官方自动同步 · 基础资料已是最新"
          : "官方自动同步 · 数值以基础资料为准"
      : snap.patchApplied
        ? "已合并数值调整"
        : "历史公告";
    const metaLine = snap.noticeAutoUpdated
      ? `来源：${esc(snap.noticeSource || "腾讯游戏官方公告接口")} · 最近同步：${esc(noticeFetchedLabel)}`
      : "来源：人工整理官方公告";
    $("patchSummary").innerHTML = `
      <h3>${esc(patch.version)} 版本摘要 <span class="patch-tag">${esc(summaryTag)}</span></h3>
      <p style="margin:0;font-size:13px;line-height:1.8;color:var(--text)">${esc(patch.summary)}</p>
      <p class="patch-meta">${metaLine}</p>
      <p style="margin:8px 0 0"><a href="${esc(patch.url)}" target="_blank" rel="noopener noreferrer">打开腾讯官方更新公告 / 新闻中心</a></p>`;
    $("patchGrid").innerHTML = sections
      .map((section) => `
        <article class="patch-card">
          <h3>${esc(section.title)}</h3>
          ${(section.rows || [])
            .map((row) =>
              Array.isArray(row) && row.length >= 2
                ? `<div class="change-row"><div class="change-target">${esc(row[0])}</div><div class="change-text">${nl(row[1])}</div></div>`
                : `<div class="change-note">${nl(Array.isArray(row) ? row[0] : row)}</div>`
            )
            .join("")}
        </article>`)
      .join("");
    renderOfficialBox("patchOfficialBox");
    const catalogFetchedLabel = snap.catalogFetchedAt
      ? new Date(snap.catalogFetchedAt).toLocaleString("zh-CN", { hour12: false })
      : "随静态站构建";
    let patchNote;
    if (snap.patchApplied) {
      patchNote = `已合并官方 ${esc(patch.version)} 调整（${esc(snap.latestEffective)} 生效）。`;
    } else if (snap.noticeAutoUpdated && snap.latestVersion === snap.baseVersion) {
      patchNote = `基础资料已更新至 ${esc(snap.baseVersion)}（核对日 ${esc(snap.baseUpdated)}），官方 ${esc(patch.version)} 公告内容已同步。`;
    } else if (snap.noticeAutoUpdated) {
      patchNote = `官方公告已自动同步至 ${esc(patch.version)}（${esc(snap.latestEffective)} 生效）；基础资料源当前标注版本 ${esc(snap.baseVersion)}（核对日 ${esc(snap.baseUpdated)}）。页面弈子/羁绊/装备数值以基础资料与实际抓取结果为准；若官方公告中的数值调整尚未被资料源收录，将在资料源更新后自动生效。`;
    } else {
      patchNote = `基础资料已更新至 ${esc(snap.baseVersion)}（核对日 ${esc(snap.baseUpdated)}）；上方 ${esc(patch.version)} 公告仅作为历史调整记录。`;
    }
    $("sourceStrip").innerHTML = `
      <strong>数据与来源</strong><br>
      官方 ${esc(patch.version)} 更新公告：<a href="${esc(patch.url)}" target="_blank" rel="noopener noreferrer">${esc(patch.url)}</a>（${esc(snap.noticeSource || "人工整理")}，最近同步：${esc(noticeFetchedLabel)}）<br>
      官方 TapTap 纹章与神器推荐：<a href="${esc(D.emblemRecommendations.url)}" target="_blank" rel="noopener noreferrer">${esc(D.emblemRecommendations.url)}</a><br>
      基础资料：<a href="${esc(snap.catalogPage || "https://jcc.aitft.com/jcc/database")}" target="_blank" rel="noopener noreferrer">AITFT 金铲铲赛季资料页</a>（页面标注 ${esc(snap.baseVersion)}，资料核对日 ${esc(snap.baseUpdated)}，最近抓取：${esc(catalogFetchedLabel)}）。${patchNote}<br>
      自动更新：静态站由 GitHub Actions 定时抓取官方最新公告与基础资料、下载真实图标并重建 data.json；浏览器启动时优先读取同源 data.json，失败时自动回退内嵌资料。<br>
      本页为第三方整理与阵容规划工具，不是腾讯官方页面；具体对局数值与阵容强度以游戏内实战为准。`;
  }

  function modalItemListHtml(slot) {
    const query = modalState.q.trim().toLowerCase();
    const order = new Map(ITEM_CATEGORIES.slice(1).map((category, index) => [category, index]));
    const capacityFull = slot.items.length >= 3;
    const list = (modalState.category === "全部"
      ? D.items
      : D.items.filter((item) => item.category === modalState.category)
    )
      .filter((item) => {
        if (!query) return true;
        return `${item.name} ${item.category} ${item.stats} ${item.effect} ${item.role} ${item.recipe}`.toLowerCase().includes(query);
      })
      .sort((a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || String(a.id).localeCompare(String(b.id)));
    if (!list.length) return `<div class="empty-note">没有匹配的装备。</div>`;
    return list
      .map((item) => {
        const equipped = slot.items.includes(String(item.id));
        const disabled = equipped || capacityFull;
        return `
          <div class="picker-item">
            ${itemIconHtml(item, "item-icon-box compact")}
            <div class="picker-item-main">
              <div class="picker-item-name">${esc(item.name)}</div>
              <div class="picker-item-meta">${esc(item.category)} · ${esc(item.role)} · ${esc(item.recipe)}</div>
              <div class="picker-item-effect">${esc(item.stats || "")}${item.stats && item.effect ? " ｜ " : ""}${esc(item.effect || "")}</div>
            </div>
            <button class="btn btn-small ${equipped ? "" : "btn-primary"}" data-action="equip-item" data-id="${item.id}" ${disabled ? "disabled" : ""}>${equipped ? "已装备" : capacityFull ? "栏已满" : "+ 装备"}</button>
          </div>`;
      })
      .join("");
  }

  function modalItemCategoriesHtml() {
    return ITEM_CATEGORIES.map((category) => `<option value="${esc(category)}" ${modalState.category === category ? "selected" : ""}>${esc(category)}</option>`).join("");
  }

  function renderModal() {
    if (!modalState.unitId) return;
    const unit = UNIT_BY_ID.get(modalState.unitId);
    if (!unit) return;
    const slot = state.lineup.find((entry) => entry.unitId === modalState.unitId);
    const counts = traitCounts();
    const traitCards = unit.traits
      .map((name) => {
        const trait = TRAIT_BY_NAME.get(name);
        if (!trait) return "";
        const count = counts.get(name) || 0;
        let activeIndex = -1;
        trait.breakpoints.forEach((bp, index) => {
          if (count >= bp) activeIndex = index;
        });
        const nextIndex = activeIndex + 1 < trait.breakpoints.length ? activeIndex + 1 : null;
        const active = activeIndex >= 0;
        const progress = active ? `已激活 ${count} 人` : nextIndex !== null ? `${count}/${trait.breakpoints[nextIndex]} 人` : `${count} 人`;
        const effect = active ? traitEffectText(trait, activeIndex) : nextIndex !== null ? `下一档 ${trait.breakpoints[nextIndex]} 人：${traitEffectText(trait, nextIndex)}` : trait.description;
        return `
          <div class="modal-trait ${active ? "active" : ""}" style="--hue:${traitHue(name)}">
            <div class="modal-trait-top"><span class="modal-trait-name">${traitIconHtml(trait, "mini")}<span>${esc(name)}</span></span><span>${progress}${active ? " · 生效" : ""}</span></div>
            <div class="modal-trait-desc">${nl(effect)}</div>
          </div>`;
      })
      .join("");

    let equipmentHtml = "";
    let pickerHtml = "";
    if (!slot) {
      pickerHtml = `
        <div class="notice">
          该弈子尚未加入阵容。<br>加入后即可在这里记录最多 3 件装备。
          <div style="margin-top:12px"><button class="btn btn-primary" data-action="add-unit" data-id="${unit.id}">＋ 加入阵容</button></div>
        </div>`;
    } else {
      const slots = [0, 1, 2]
        .map((index) => {
          const item = slot.items[index] ? ITEM_BY_ID.get(slot.items[index]) : null;
          return item
            ? `<div class="equip-slot filled" title="${esc(item.name)} · ${esc(item.role || "")}">${itemIconHtml(item, "item-icon-box compact")}<span class="equip-slot-name">${esc(item.name)}</span><button class="equip-remove" data-action="remove-equip" data-index="${index}" aria-label="卸下 ${esc(item.name)}">×</button></div>`
            : `<div class="equip-slot">装备槽 ${index + 1}</div>`;
        })
        .join("");
      const equippedDetails = slot.items
        .map((id) => ITEM_BY_ID.get(id))
        .filter(Boolean)
        .map((item) => `<div class="equipped-detail">${itemIconHtml(item, "item-icon-box mini")}<div><strong>${esc(item.name)}</strong> · ${esc(item.category)} · ${esc(item.role)}${item.stats ? ` <br>${nl(item.stats)}` : ""}${item.effect ? ` <br>${nl(item.effect)}` : ""}</div></div>`)
        .join("");
      equipmentHtml = `
        <div class="equip-slots">${slots}</div>
        ${equippedDetails ? `<div class="equipped-details">${equippedDetails}</div>` : ""}`;
      pickerHtml = `
        <div class="modal-picker-head">
          <input id="modalItemSearch" type="search" value="${esc(modalState.q)}" placeholder="搜索装备或效果…" autocomplete="off">
          <select id="modalItemCategory" aria-label="装备分类">${modalItemCategoriesHtml()}</select>
        </div>
        <div id="modalItemList" class="modal-item-list">${modalItemListHtml(slot)}</div>`;
    }

    $("modalContent").innerHTML = `
      <div class="modal-hero-grid">
        <div>
          <div class="modal-hero-head">
            ${avatarHtml(unit, "avatar-large")}
            <div>
              <h2>${esc(unit.name)}</h2>
              <p><span class="cost-badge" data-cost="${unit.cost}">${unit.cost} 费</span> ${unit.requiresUnlock ? '<span class="lock-dot">需解锁</span>' : "可直接刷新"}</p>
            </div>
          </div>
          <div class="modal-section-title">羁绊与当前阵容进度</div>
          <div class="modal-trait-list">${traitCards}</div>
          <div class="modal-section-title">装备方案 ${slot ? `（${slot.items.length}/3）` : ""}</div>
          ${slot ? equipmentHtml : '<div class="notice">加入阵容后可配置装备。</div>'}
        </div>
        <div class="modal-right">
          <div class="modal-section-title" style="margin-top:0">${slot ? "选择装备" : "操作"}</div>
          ${pickerHtml}
        </div>
      </div>`;
  }

  function openHeroModal(unitId) {
    const id = String(unitId);
    if (!UNIT_BY_ID.has(id)) return;
    modalState.unitId = id;
    modalState.q = "";
    modalState.category = "全部";
    renderModal();
    $("modal").classList.add("open");
    $("modal").setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    setTimeout(() => {
      const close = document.querySelector(".modal-close");
      if (close) close.focus();
    }, 0);
  }

  function closeModal() {
    $("modal").classList.remove("open");
    $("modal").setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    modalState.unitId = null;
  }

  function equipItem(itemId) {
    if (!modalState.unitId) return;
    const slot = state.lineup.find((entry) => entry.unitId === modalState.unitId);
    if (!slot) return;
    const id = String(itemId);
    const item = ITEM_BY_ID.get(id);
    if (!item) return;
    if (slot.items.length >= 3) {
      showToast("每名弈子最多记录 3 件装备");
      return;
    }
    if (slot.items.includes(id)) {
      showToast("这件装备已经在该弈子身上");
      return;
    }
    markCustomized();
    slot.items.push(id);
    persist();
    renderWorkspace();
    renderModal();
    showToast(`已为 ${UNIT_BY_ID.get(modalState.unitId).name} 装备 ${item.name}`);
  }

  function removeEquip(index) {
    if (!modalState.unitId) return;
    const slot = state.lineup.find((entry) => entry.unitId === modalState.unitId);
    if (!slot || !slot.items[index]) return;
    const name = ITEM_BY_ID.get(slot.items[index])?.name || "装备";
    markCustomized();
    slot.items.splice(index, 1);
    persist();
    renderWorkspace();
    renderModal();
    showToast(`已卸下 ${name}`);
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-tab").forEach((button) => {
      button.setAttribute("aria-selected", String(button.dataset.tab === tabName));
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `panel-${tabName}`);
    });
    if (window.scrollY > 120) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function focusHeroSearch() {
    switchTab("workspace");
    const panel = document.querySelector(".hero-panel");
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => $("heroSearch").focus(), 180);
  }

  const versionBadge = $("versionBadge");
  if (versionBadge) {
    const badgeState = D.snapshot.patchApplied
      ? "已合并最新公告"
      : D.snapshot.noticeAutoUpdated
        ? D.snapshot.latestVersion === D.snapshot.baseVersion
          ? "资料已是最新"
          : "公告已自动同步"
        : "基础资料已更新";
    versionBadge.textContent = `${D.snapshot.latestVersion} · ${badgeState}`;
  }

  fillTraitSelect("traitFilter", "");
  fillTraitSelect("codexTraitFilter", "");
  renderPresetButtons();
  renderCostPills("costPills", heroUi.cost, "hero-cost");
  renderCostPills("codexCostPills", codexHeroUi.cost, "codex-cost");
  renderItemCategoryPills();
  renderWorkspace();
  renderHeroCodex();
  renderTraitCodex();
  renderItemCodex();
  renderOfficialBox("itemOfficialBox");
  renderPatchView();

  document.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-tab]");
    if (tab) {
      switchTab(tab.dataset.tab);
      return;
    }

    const pickerCost = event.target.closest("[data-hero-cost]");
    if (pickerCost) {
      heroUi.cost = pickerCost.dataset.heroCost === "all" ? "all" : Number(pickerCost.dataset.heroCost);
      renderCostPills("costPills", heroUi.cost, "hero-cost");
      renderHeroPicker();
      return;
    }

    const codexCost = event.target.closest("[data-codex-cost]");
    if (codexCost) {
      codexHeroUi.cost = codexCost.dataset.codexCost === "all" ? "all" : Number(codexCost.dataset.codexCost);
      renderCostPills("codexCostPills", codexHeroUi.cost, "codex-cost");
      renderHeroCodex();
      return;
    }

    const traitGroup = event.target.closest("[data-trait-group]");
    if (traitGroup) {
      traitCodexUi.group = traitGroup.dataset.traitGroup;
      document.querySelectorAll("[data-trait-group]").forEach((button) => {
        button.classList.toggle("active", button.dataset.traitGroup === traitCodexUi.group);
      });
      renderTraitCodex();
      return;
    }

    const itemCat = event.target.closest("[data-item-cat]");
    if (itemCat) {
      itemCodexUi.category = itemCat.dataset.itemCat;
      renderItemCategoryPills();
      renderItemCodex();
      return;
    }

    const actionEl = event.target.closest("[data-action]");
    if (!actionEl || actionEl.disabled) return;
    const action = actionEl.dataset.action;
    switch (action) {
      case "add-unit":
        addUnit(actionEl.dataset.id);
        if (modalState.unitId === String(actionEl.dataset.id)) renderModal();
        break;
      case "remove-unit":
        removeUnit(actionEl.dataset.id);
        break;
      case "clear-lineup":
        clearLineup();
        break;
      case "focus-hero":
        focusHeroSearch();
        break;
      case "preset":
        applyPreset(actionEl.dataset.preset);
        break;
      case "apply-phase":
        applyPhase(actionEl.dataset.preset, actionEl.dataset.phase);
        break;
      case "auto-complete":
        autoComplete();
        break;
      case "save-lineup":
        saveLineup();
        break;
      case "load-saved":
        loadSaved(actionEl.dataset.id);
        break;
      case "delete-saved":
        deleteSaved(actionEl.dataset.id);
        break;
      case "copy-summary":
        copySummary();
        break;
      case "export-json":
        exportJson();
        break;
      case "open-hero":
        openHeroModal(actionEl.dataset.id);
        break;
      case "close-modal":
        closeModal();
        break;
      case "equip-item":
        equipItem(actionEl.dataset.id);
        break;
      case "remove-equip":
        removeEquip(Number(actionEl.dataset.index));
        break;
      default:
        break;
    }
  });

  document.addEventListener("input", (event) => {
    const target = event.target;
    switch (target.id) {
      case "lineupName":
        state.name = target.value.slice(0, 28);
        persist();
        break;
      case "heroSearch":
        heroUi.q = target.value;
        renderHeroPicker();
        break;
      case "codexHeroSearch":
        codexHeroUi.q = target.value;
        renderHeroCodex();
        break;
      case "traitCodexSearch":
        traitCodexUi.q = target.value;
        renderTraitCodex();
        break;
      case "itemSearch":
        itemCodexUi.q = target.value;
        renderItemCodex();
        break;
      case "modalItemSearch": {
        modalState.q = target.value;
        const slot = state.lineup.find((entry) => entry.unitId === modalState.unitId);
        if (slot && $("modalItemList")) $("modalItemList").innerHTML = modalItemListHtml(slot);
        break;
      }
      default:
        break;
    }
  });

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (target.id === "capacitySelect") {
      const next = Number(target.value);
      if (next < state.lineup.length) {
        showToast(`已有 ${state.lineup.length} 名弈子，目标人口不能低于人数`);
        target.value = String(state.capacity);
        return;
      }
      state.capacity = next;
      markCustomized();
      persist();
      renderWorkspace();
      if (modalState.unitId) renderModal();
      return;
    }
    if (target.id === "traitFilter") {
      heroUi.trait = target.value;
      renderHeroPicker();
      return;
    }
    if (target.id === "lockedOnly") {
      heroUi.lockedOnly = target.checked;
      renderHeroPicker();
      return;
    }
    if (target.id === "codexTraitFilter") {
      codexHeroUi.trait = target.value;
      renderHeroCodex();
      return;
    }
    if (target.id === "modalItemCategory") {
      modalState.category = target.value;
      const slot = state.lineup.find((entry) => entry.unitId === modalState.unitId);
      if (slot && $("modalItemList")) $("modalItemList").innerHTML = modalItemListHtml(slot);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("modal").classList.contains("open")) closeModal();
    if (event.key === "Enter" && event.target.classList.contains("codex-hero")) {
      event.target.click();
    }
  });
};
