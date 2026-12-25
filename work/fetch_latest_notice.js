const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const LIST_URL =
  "https://apps.game.qq.com/cmc/cross?serviceId=283&source=JK_gw&tagids=116054&typeids=1,2&logic=and&start=0&limit=20";
const DETAIL_BASE = "https://apps.game.qq.com/cmc/complexDetail";
const NEWS_CENTER_URL = "https://jcc.qq.com/news.html";
const REQUEST_TIMEOUT_MS = 20000;
const VERSION_TITLE_RE = /《金铲铲之战》\s*(\d+\.\d+[a-z]?)\s*版本[^《]{0,30}更新公告/;

const NAMED_ENTITIES = {
  nbsp: " ",
  rArr: "→",
  lArr: "←",
  hArr: "⇔",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
  middot: "·",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  times: "×",
  divide: "÷",
  plusmn: "±",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'"
};

function pad2(value) {
  return String(value).padStart(2, "0");
}

function decodeEntities(value) {
  return String(value || "").replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, body) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X"
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch (error) {
          return match;
        }
      }
      return match;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, body)
      ? NAMED_ENTITIES[body]
      : match;
  });
}

function normalizeSpace(value) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/[\t\r]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

function htmlToLines(html) {
  let markup = String(html || "");
  markup = markup.replace(/<\s*br\s*\/?\s*>/gi, "\n");
  markup = markup.replace(/<\/\s*(p|div|h[1-6]|li|tr|section|blockquote|table)\s*>/gi, "\n");
  const lines = [];
  for (const rawLine of markup.split("\n")) {
    const stripped = rawLine.replace(/<[^>]*>/g, "");
    const text = normalizeSpace(decodeEntities(stripped));
    if (!text) continue;
    const hasBold = /<\s*(strong|b)\b[^>]*>/i.test(rawLine);
    const outsideBold = rawLine
      .replace(/<\s*(strong|b)\b[^>]*>[\s\S]*?<\/\s*(strong|b)\s*>/gi, "")
      .replace(/<[^>]*>/g, "");
    const bold = hasBold && normalizeSpace(decodeEntities(outsideBold)) === "";
    lines.push({ text, bold });
  }
  return lines;
}

function versionFromTitle(title) {
  const match = String(title || "").match(VERSION_TITLE_RE);
  return match ? match[1] : "";
}

function normalizePublished(value) {
  const text = normalizeSpace(value);
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/);
  if (!match) return text;
  return `${match[1]}-${pad2(match[2])}-${pad2(match[3])} ${pad2(match[4])}:${match[5]}`;
}

function parseEffective(metaLines, published) {
  for (const line of metaLines) {
    const match = line.match(
      /(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2})\s*[：:时点]\s*(\d{1,2})?/
    );
    if (match) {
      return `${match[1]}-${pad2(match[2])}-${pad2(match[3])} ${pad2(match[4])}:${pad2(match[5] || 0)}`;
    }
  }
  const fallback = String(published || "").slice(0, 16);
  return fallback || "";
}

function truncate(value, limit) {
  const text = normalizeSpace(value);
  if (text.length <= limit) return text;
  return `${text.slice(0, limit - 1)}…`;
}

function parseNoticeHtml(html, fallbackTitle) {
  const lines = htmlToLines(html);
  const metaLines = [];
  const introLines = [];
  const sections = [];
  let begun = false;
  let parentTitle = "";
  let current = null;
  let pendingLabel = null;
  let pendingDetails = [];

  function flushLabel() {
    if (pendingLabel === null) return;
    if (current) {
      current.rows.push([pendingLabel, pendingDetails.join("\n")]);
    }
    pendingLabel = null;
    pendingDetails = [];
  }

  function startSection(title) {
    flushLabel();
    current = { title, rows: [] };
    sections.push(current);
  }

  for (const { text, bold } of lines) {
    if (/^更新(时间|方式|范围|内容|奖励|须知)[：:]/.test(text) || /^维护(时间|方式|范围)[：:]/.test(text)) {
      metaLines.push(text);
      continue;
    }

    const bracket = text.match(/^【([^】]{2,40})】$/);
    const isMainHeading = Boolean(bracket) && text.length <= 30 && !/[。；;]/.test(text);
    const subMatch = text.match(/^(?:——|—|--|－)\s*(.+)$/);
    const isSubHeading = Boolean(subMatch) && text.length <= 22 && bold;

    if (isMainHeading && (bold || text.length <= 24)) {
      flushLabel();
      parentTitle = bracket[1].trim();
      begun = true;
      startSection(parentTitle);
      continue;
    }
    if (isSubHeading) {
      begun = true;
      const sub = subMatch[1].trim();
      startSection(parentTitle ? `${parentTitle} · ${sub}` : sub);
      continue;
    }

    if (!begun) {
      introLines.push(text);
      continue;
    }

    const looksLikeLabel =
      bold &&
      text.length <= 20 &&
      !/[。；;：:!！?？，,]$/.test(text);
    if (looksLikeLabel) {
      flushLabel();
      pendingLabel = text;
      pendingDetails = [];
      continue;
    }

    if (pendingLabel !== null) {
      pendingDetails.push(text);
      continue;
    }

    if (!current) startSection(parentTitle || "公告内容");
    current.rows.push([text]);
  }
  flushLabel();

  const cleanedSections = sections
    .map((section) => ({
      title: section.title,
      rows: section.rows.filter((row) => Array.isArray(row) && row.length && String(row[0] || "").trim())
    }))
    .filter((section) => section.rows.length > 0);

  if (!cleanedSections.length && introLines.length) {
    cleanedSections.push({
      title: String(fallbackTitle || "公告内容").replace(/^《金铲铲之战》\s*/, ""),
      rows: introLines.map((line) => [line])
    });
  }

  const meaningfulIntro = introLines.filter(
    (line) =>
      !/^各位弈士/.test(line) &&
      !/^亲爱的弈士/.test(line) &&
      !/^更新时间/.test(line) &&
      line.length >= 12
  );
  const summary = meaningfulIntro.length
    ? truncate(meaningfulIntro[0], 170)
    : `《${fallbackTitle || "更新公告"}》已同步，共 ${cleanedSections.length} 个章节。`;

  return {
    metaLines,
    introLines,
    summary,
    sections: cleanedSections
  };
}

function selectNotice(items) {
  const list = (Array.isArray(items) ? items : []).filter(
    (item) => item && item.iDocID && item.sTitle && /公告/.test(String(item.sTitle))
  );
  const versioned = list.filter((item) => versionFromTitle(item.sTitle));
  const pool = versioned.length ? versioned : list.filter((item) => /更新/.test(String(item.sTitle)));
  const candidates = pool.length ? pool : list;
  candidates.sort((a, b) => String(b.sIdxTime || "").localeCompare(String(a.sIdxTime || "")));
  return candidates[0] || null;
}

function detailSignature(t) {
  return crypto.createHash("md5").update(`JK_gwJK_gw283${t}`).digest("hex").toLowerCase();
}

function detailUrl(docId, t) {
  const params = new URLSearchParams({
    sign: detailSignature(t),
    ibiz: "283",
    source: "JK_gw",
    subBiz: "0",
    t: String(t),
    id: String(docId),
    detailFlag: "1"
  });
  return `${DETAIL_BASE}?${params.toString()}`;
}

async function requestJson(url, referer) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
          Referer: referer,
          Accept: "application/json,text/plain,*/*"
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch (error) {
        throw new Error(`返回内容不是合法 JSON：${text.slice(0, 120)}`);
      }
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 700));
      }
    }
  }
  throw new Error(`公告接口请求失败：${lastError?.message || lastError}`);
}

function noticeSignature(notice) {
  const payload = {
    title: notice.title,
    version: notice.version,
    published: notice.published,
    effective: notice.effective,
    summary: notice.summary,
    url: notice.url,
    sections: notice.sections
  };
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function buildNotice(item, detail) {
  const title = normalizeSpace(detail.sTitle || item.sTitle);
  const version = versionFromTitle(title);
  const published = normalizePublished(item.sIdxTime || detail.sIdxTime);
  const html = String(detail.sContent || "");
  if (html.replace(/<[^>]*>/g, "").trim().length < 10) {
    throw new Error("公告详情正文为空，放弃写入以免覆盖已有公告。");
  }
  const parsed = parseNoticeHtml(html, title);
  const notice = {
    source: "jcc-qq-cmc",
    sourceName: "腾讯游戏官方公告接口",
    title,
    version,
    published,
    effective: parseEffective(parsed.metaLines, published),
    summary: parsed.summary,
    url: NEWS_CENTER_URL,
    docId: String(item.iDocID || detail.iDocID || ""),
    newsId: item.iNewsId ? Number(item.iNewsId) : null,
    author: normalizeSpace(item.sAuthor || detail.sAuthor || "金铲铲之战"),
    sections: parsed.sections
  };
  notice.signature = noticeSignature(notice);
  return notice;
}

async function fetchLatestNotice(options = {}) {
  const workDir = options.workDir || __dirname;
  const outPath = path.join(workDir, "official_notice.json");
  const existing = fs.existsSync(outPath)
    ? JSON.parse(fs.readFileSync(outPath, "utf8"))
    : null;

  let item;
  let detail;
  const listFile = options.listFile || process.env.JCC_NOTICE_LIST_FILE;
  const detailFile = options.noticeFile || process.env.JCC_NOTICE_FILE;
  if (listFile && detailFile) {
    const listRaw = JSON.parse(fs.readFileSync(listFile, "utf8"));
    item = selectNotice((listRaw.data && listRaw.data.items) || listRaw.items || []);
    if (!item) throw new Error("公告列表样例中没有可用条目。");
    const detailRaw = JSON.parse(fs.readFileSync(detailFile, "utf8"));
    detail = Array.isArray(detailRaw.data) ? detailRaw.data[0] : detailRaw.data;
  } else if (options.docIdOverride || process.env.JCC_NOTICE_DOC_ID) {
    const docId = String(options.docIdOverride || process.env.JCC_NOTICE_DOC_ID);
    const t = Math.floor(Date.now() / 1000);
    const detailRaw = await requestJson(detailUrl(docId, t), "https://jcc.qq.com/news.html");
    detail = Array.isArray(detailRaw.data) ? detailRaw.data[0] : detailRaw.data;
    if (!detail) throw new Error("指定公告详情为空。");
    item = {
      iDocID: docId,
      sTitle: detail.sTitle,
      sIdxTime: detail.sIdxTime,
      sAuthor: detail.sAuthor
    };
  } else {
    const listRaw = await requestJson(LIST_URL, "https://jcc.qq.com/news.html");
    if (Number(listRaw.status) !== 0 || !listRaw.data) {
      throw new Error(`公告列表接口返回异常：${JSON.stringify(listRaw).slice(0, 160)}`);
    }
    item = selectNotice(listRaw.data.items || []);
    if (!item) throw new Error("公告列表接口没有返回可用公告。");
    const t = Math.floor(Date.now() / 1000);
    const detailRaw = await requestJson(detailUrl(item.iDocID, t), "https://jcc.qq.com/news.html");
    if (Number(detailRaw.status) !== 0) {
      throw new Error(`公告详情接口返回异常：${JSON.stringify(detailRaw).slice(0, 160)}`);
    }
    detail = Array.isArray(detailRaw.data) ? detailRaw.data[0] : detailRaw.data;
    if (!detail) throw new Error("公告详情接口没有返回正文。");
  }

  const notice = buildNotice(item, detail);
  const changed = !existing || existing.signature !== notice.signature;
  let written = false;
  if (options.write !== false && changed) {
    notice.fetchedAt = new Date().toISOString();
    fs.writeFileSync(outPath, `${JSON.stringify(notice, null, 2)}\n`, "utf8");
    written = true;
  } else if (!changed) {
    notice.fetchedAt = existing.fetchedAt || null;
  }

  return {
    changed,
    written,
    notice,
    existing,
    paths: { outPath }
  };
}

module.exports = {
  LIST_URL,
  NEWS_CENTER_URL,
  buildNotice,
  decodeEntities,
  detailSignature,
  detailUrl,
  fetchLatestNotice,
  htmlToLines,
  normalizePublished,
  parseEffective,
  parseNoticeHtml,
  selectNotice,
  versionFromTitle
};

if (require.main === module) {
  fetchLatestNotice({ write: process.argv.includes("--write") })
    .then((result) => {
      const { notice } = result;
      console.log(
        JSON.stringify(
          {
            changed: result.changed,
            written: result.written,
            version: notice.version,
            title: notice.title,
            published: notice.published,
            effective: notice.effective,
            docId: notice.docId,
            sections: notice.sections.length,
            rows: notice.sections.reduce((sum, section) => sum + section.rows.length, 0),
            summary: notice.summary,
            fetchedAt: notice.fetchedAt || null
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
