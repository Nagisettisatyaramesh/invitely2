// Opens the editor of the signed-in person's first invitation and visits every tab,
// checking that each one loads its controls without errors, and that a change made in a
// tab reaches the live preview.
//
//   npm run e2e:editor
import { BASE, launch, signIn, watchErrors } from "./shared.mjs";

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p = await signIn(ctx, process.env.E2E_EMAIL || "admin@example.com");
const invites = await p.evaluate(async () => (await fetch("/api/v1/invitely/invites")).json());
if (!invites?.[0]) throw new Error("This account has no invitation to edit.");
const issues = watchErrors(p);
await p.goto(`${BASE}/dashboard/${invites[0].id}/edit`, { waitUntil: "networkidle" });
let problems = 0;
const tabs = ["Basics", "Schedule", "Venue", "Design", "Photos", "Music", "RSVP", "Extras", "Wording"];
for (const name of tabs) {
  await p.locator("nav").getByRole("button", { name, exact: true }).click();
  // A tab is ready when its loading line is gone and it shows at least one control.
  await p.getByText("Loading", { exact: true }).waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  const controls = await p.locator(".field, input, select, textarea").count();
  const ok = controls > 0;
  if (!ok) problems++;
  console.log(`${ok ? "OK  " : "FAIL"} ${name} (${controls} controls)`);
}
// A change in the Basics tab shows up in the preview.
await p.locator("nav").getByRole("button", { name: "Basics", exact: true }).click();
const first = p.locator('[data-field="names"]').first();
const marker = "Preview" + Date.now().toString(36).slice(-4);
const before = await first.inputValue();
await first.fill(marker);
const frame = p.frameLocator('iframe[title="Invitation preview"]');
const reached = await frame.getByText(marker).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
console.log(`${reached ? "OK  " : "FAIL"} preview updates from the editor`);
if (!reached) problems++;
await first.fill(before);
await p.waitForTimeout(2500); // let autosave put the original name back
if (issues.length) {
  problems++;
  console.log("Errors:\n   " + [...new Set(issues)].join("\n   "));
}
await browser.close();
console.log(problems ? `\n${problems} problem(s)` : "\nNo problems found");
process.exit(problems ? 1 : 0);
