// GistMarkets screenshot verifier (Node, playwright-core + system Firefox).
// Serves nothing itself — point BASE at a running server (python http.server
// on out/ or `npm run dev`). Captures home + market detail at desktop and
// mobile widths, and reports console errors + failed requests.
//
// Usage: BASE=http://localhost:4173 node scripts/shots/shots.cjs [outdir]

const { firefox } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE || "http://localhost:4173";
const OUT = process.argv[2] || path.join(__dirname, "out");
fs.mkdirSync(OUT, { recursive: true });

const FIREFOX = path.join(
  process.env.HOME,
  ".cache/ms-playwright/firefox-1572/firefox/firefox"
);

const SHOTS = [
  { name: "home-desktop", url: "/", width: 1440, height: 900 },
  { name: "home-mobile", url: "/", width: 390, height: 844 },
  { name: "detail-desktop", url: "/market/man-city-chelsea/", width: 1440, height: 1000 },
  { name: "detail-mobile", url: "/market/man-city-chelsea/", width: 390, height: 844 },
  { name: "create-mobile", url: "/create/", width: 390, height: 844 },
];

(async () => {
  const browser = await firefox.launch({
    executablePath: FIREFOX,
    args: ["--no-sandbox"],
  });
  const problems = [];
  for (const s of SHOTS) {
    const ctx = await browser.newContext({
      viewport: { width: s.width, height: s.height },
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console: ${m.text()}`);
    });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) =>
      errors.push(`reqfail: ${r.url()} ${r.failure()?.errorText || ""}`)
    );
    const url = BASE.replace(/\/$/, "") + s.url;
    try {
      await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: path.join(OUT, `${s.name}.png`) });
      console.log(`${s.name}: OK ${errors.length ? "| ISSUES: " + errors.join(" ; ") : "| clean"}`);
      if (errors.length) problems.push({ shot: s.name, errors });
    } catch (e) {
      console.log(`${s.name}: FAILED ${e.message.slice(0, 200)}`);
      problems.push({ shot: s.name, errors: [String(e.message).slice(0, 300)] });
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(
    path.join(OUT, "problems.json"),
    JSON.stringify(problems, null, 2)
  );
  console.log(problems.length ? `PROBLEMS in ${problems.length} shot(s)` : "ALL CLEAN");
})();
