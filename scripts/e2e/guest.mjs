// Opens each template preview the way a guest opens an invitation: through the seal,
// curtain, scratch card or candles, then every chapter. Checks the opening clears, and
// that nothing overflows, breaks or overlaps.
//
//   npm run e2e:guest [-- <output dir> [<widths, e.g. 390,1440>]]
import { appendFileSync, writeFileSync } from "node:fs";
import { BASE, launch, outDir, scrollThrough, templateKeys, watchErrors } from "./shared.mjs";

const OUT = outDir("guest");
const widths = (process.argv[3] || "390,1440").split(",").map(Number);
const paths = [...templateKeys().map((k) => `/templates/${k}`), ...(process.env.E2E_SLUGS || "").split(",").filter(Boolean).map((s) => `/s/${s}`)];

const browser = await launch();
let problems = 0;
writeFileSync(`${OUT}/progress.txt`, "");
for (const width of widths) {
  for (const path of paths) {
    // Reduced motion: the layout and overlap checks look at the settled page, not text caught
    // mid-animation. The motion itself is checked separately (filmstrips).
    const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    const issues = watchErrors(p);
    try {
      await p.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 });
      await p.waitForTimeout(1200);
      const candles = p.getByRole("button", { name: /Blow them all out/ });
      const scratch = p.getByRole("button", { name: /Reveal without scratching/ });
      const opener = p.locator("[data-invite-opening]").first();
      if (await candles.count()) await candles.click();
      else if (await scratch.count()) await scratch.click();
      else if (await opener.count()) await opener.click({ timeout: 5000 });
      await p.waitForTimeout(3500);
      const full = p.getByRole("button", { name: /show full invitation/i });
      if (await full.count()) {
        await full.first().click();
        await p.waitForTimeout(1500);
      }
      await scrollThrough(p, 600);
      await p.waitForTimeout(800);
      if (await p.locator("[data-invite-opening]").count()) issues.push("OPENING still covers the page after opening it");
      issues.push(
        ...(await p.evaluate(() => {
          const out = [];
          const w = document.documentElement.clientWidth;
          if (document.documentElement.scrollWidth > w + 1) out.push(`OVERFLOW-X ${document.documentElement.scrollWidth}>${w}`);
          for (const img of document.querySelectorAll("img")) if (img.complete && img.naturalWidth === 0 && img.src) out.push("BROKEN-IMG " + img.src.slice(0, 90));
          // Two separate text blocks whose boxes intersect.
          const texts = [...document.querySelectorAll("h1,h2,h3,p,li,dt,dd")].filter((el) => el.offsetParent && el.textContent.trim() && getComputedStyle(el).visibility !== "hidden");
          const ex = [];
          let overlaps = 0;
          for (let i = 0; i < texts.length; i++) {
            for (let j = i + 1; j < Math.min(texts.length, i + 25); j++) {
              const a = texts[i];
              const c = texts[j];
              if (a.contains(c) || c.contains(a)) continue;
              const r1 = a.getBoundingClientRect();
              const r2 = c.getBoundingClientRect();
              const ix = Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left);
              const iy = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
              if (ix > 6 && iy > 6) {
                overlaps++;
                if (ex.length < 3) ex.push(`"${a.textContent.trim().slice(0, 25)}" x "${c.textContent.trim().slice(0, 25)}"`);
              }
            }
          }
          if (overlaps) out.push(`TEXT-OVERLAP ${overlaps}: ${ex.join(" | ")}`);
          return out;
        })),
      );
    } catch (e) {
      issues.push("FAIL " + e.message.slice(0, 160));
    }
    const name = path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") + "-" + width;
    await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }).catch(() => {});
    await ctx.close();
    const unique = [...new Set(issues)];
    if (unique.length) problems++;
    const line = unique.length ? `${width} ${path}\n   ${unique.join("\n   ")}` : `OK ${width} ${path}`;
    console.log(line);
    appendFileSync(`${OUT}/progress.txt`, line + "\n");
  }
}
await browser.close();
console.log(`\n${problems ? `${problems} view(s) with problems` : "No problems found"}. Screenshots in ${OUT}`);
process.exit(problems ? 1 : 0);
