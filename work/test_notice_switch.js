const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const notice = JSON.parse(fs.readFileSync(path.join(ROOT, "work", "official_notice.json"), "utf8"));
const seasonPath = path.join(ROOT, "work", "season_data_192d.json");
const backup = fs.readFileSync(seasonPath, "utf8");
const tempPath = path.join(os.tmpdir(), `jcc-notice-sim-${Date.now()}.json`);

const simulated = {
  ...notice,
  version: "19.2e",
  title: "《金铲铲之战》19.2e版本 12月31日更新公告",
  published: "2026-12-30 19:00",
  effective: "2026-12-31 12:00",
  summary: "模拟新公告：用于验证自动切换逻辑。",
  sections: [
    {
      title: "模拟新版本 · 英雄调整",
      rows: [["艾希", "每支箭矢伤害：33/50/76 → 30/46/70"]]
    }
  ]
};

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail });
}

try {
  fs.writeFileSync(tempPath, `${JSON.stringify(simulated, null, 2)}\n`, "utf8");
  execFileSync(process.execPath, ["work/build_season_data.js"], {
    cwd: ROOT,
    env: { ...process.env, JCC_NOTICE_PATH: tempPath },
    stdio: "pipe"
  });
  const data = JSON.parse(fs.readFileSync(seasonPath, "utf8"));
  const guardian = data.traits.find((trait) => trait.name === "护卫");
  const guardianSix = guardian.tiers.find((tier) => tier.countLabel === "6 人");
  const gambler = data.items.find((item) => item.name === "投机者之刃");

  check("新版本公告替换 latestVersion", data.snapshot.latestVersion === "19.2e", data.snapshot.latestVersion);
  check("新版本生效时间同步", data.snapshot.latestEffective === "2026-12-31 12:00", data.snapshot.latestEffective);
  check("未误标为已合并新版本数值", data.snapshot.patchApplied === false, data.snapshot.patchApplied);
  check("19.2d 基础修正仍保留", data.snapshot.basePatchAdjustmentsApplied === true, data.snapshot.basePatchAdjustmentsApplied);
  check("公告标记为官方自动内容", data.patch.source === "official-auto", data.patch.source);
  check("未混用 19.2d 精编章节", data.patch.curatedSectionsUsed === false, data.patch.curatedSectionsUsed);
  check(
    "展示新公告解析章节",
    data.patch.sections.length === 1 &&
      data.patch.sections[0].rows[0][0] === "艾希" &&
      data.patch.title === simulated.title,
    data.patch.sections
  );
  check("页面已带自动同步标记", data.snapshot.noticeAutoUpdated === true, data.snapshot.noticeAutoUpdated);
  check("护卫 6 人口保留 100 修正", guardianSix.effect.includes("100"), guardianSix.effect);
  check("投机者之刃保留 5% 修正", gambler.effect.includes("5%"), gambler.effect.slice(0, 80));
} finally {
  fs.writeFileSync(seasonPath, backup, "utf8");
  try {
    fs.unlinkSync(tempPath);
  } catch (error) {
    // Ignore temp cleanup failures.
  }
  execFileSync(process.execPath, ["work/build_season_data.js"], { cwd: ROOT, stdio: "pipe" });
}

const failed = results.filter((entry) => !entry.pass);
for (const entry of results) {
  console.log(`${entry.pass ? "PASS" : "FAIL"} ${entry.name}`);
}
if (failed.length) {
  console.error(JSON.stringify(failed, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({ ok: true, total: results.length }, null, 2));
}
