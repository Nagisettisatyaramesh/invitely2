// The public invitation page is cached; this checks a host's edit reaches guests at once,
// and that unpublishing hides it at once.
//
//   npm run e2e:cache
import { BASE, launch, signIn } from "./shared.mjs";

const browser = await launch();
const host = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p = await signIn(host, process.env.E2E_EMAIL || "admin@example.com");
const invites = await p.evaluate(async () => (await fetch("/api/v1/invitely/invites")).json());
const inv = invites.find((i) => i.published);
if (!inv) throw new Error("Needs a published invitation.");
const guestView = async () => {
  const res = await fetch(`${BASE}/s/${inv.slug}`);
  return { status: res.status, html: await res.text() };
};
await guestView(); // warm the cache
let problems = 0;
const check = (ok, what) => { console.log(`${ok ? "OK  " : "FAIL"} ${what}`); if (!ok) problems++; };

await p.goto(`${BASE}/dashboard/${inv.id}/edit`, { waitUntil: "networkidle" });
const field = p.locator('[data-field="names"]').first();
const original = await field.inputValue();
const marker = "Cachecheck" + Date.now().toString(36).slice(-4);
await field.fill(marker);
await p.getByText("Unsaved changes").waitFor({ timeout: 5000 }).catch(() => {});
await p.getByText("All changes saved").waitFor({ timeout: 15000 });
check((await guestView()).html.includes(marker), "an edit shows to guests straight away");

await p.getByRole("button", { name: "Unpublish", exact: true }).click();
await p.getByRole("button", { name: "Publish", exact: true }).waitFor({ timeout: 15000 });
check((await guestView()).status === 404, "unpublishing hides the page straight away");
await p.getByRole("button", { name: "Publish", exact: true }).click();
await p.getByRole("button", { name: "Unpublish", exact: true }).waitFor({ timeout: 15000 });
check((await guestView()).status === 200, "publishing again shows it straight away");

await field.fill(original);
await p.getByText("All changes saved").waitFor({ timeout: 15000 });
check(!(await guestView()).html.includes(marker), "restoring the name shows straight away");
await browser.close();
console.log(problems ? `\n${problems} problem(s)` : "\nNo problems found");
process.exit(problems ? 1 : 0);
