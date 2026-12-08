// Render scripts/shots/og.html to public/og.png (1200x630) with system Firefox.
const { firefox } = require("playwright-core");
const path = require("path");

const FIREFOX = path.join(
  process.env.HOME,
  ".cache/ms-playwright/firefox-1572/firefox/firefox"
);

(async () => {
  const browser = await firefox.launch({ executablePath: FIREFOX });
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
  });
  await page.goto("file://" + path.join(__dirname, "og.html"));
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(__dirname, "..", "..", "public", "og.png"),
  });
  await browser.close();
  console.log("og.png written");
})();
