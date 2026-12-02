#!/usr/bin/env node
// Runs Invitely for development, or a production preview, without ever starting a second
// copy. Several dev servers at once filled this laptop's memory and swap and froze it, so:
//
//   npm run dev       Go API (built binary) + Next.js with Turbopack (compiles pages about twice
//                     as fast as webpack here), stopped together by Ctrl-C
//   npm run dev:web   only the web app
//   npm run dev:api   only the Go API
//   npm run preview   production build of the web app on port 3000 (for end-to-end tests);
//                     it needs the API running (npm run dev:api)
//
// Each command first checks its port. If something already listens there it names that
// process and stops, instead of piling up another server.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB_PORT = Number(process.env.WEB_PORT) || 3000;
const API_PORT = 8787;
fs.mkdirSync(path.join(root, "backend", "data"), { recursive: true });
// Caps Node's JavaScript heap. It does not limit Turbopack's own (native) memory, which
// peaked at about 1.3 GB in a full crawl, the same as webpack; one copy is fine, several are not.
const NODE_OPTIONS = [process.env.NODE_OPTIONS, "--max-old-space-size=1536"].filter(Boolean).join(" ");

const mode = process.argv[2] ?? "all";
const children = [];

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(port);
  });
}

// "next-server (pid 1234)" for whatever holds the port, when the system will say.
function holder(port) {
  try {
    const out = execFileSync("ss", ["-ltnpH", `sport = :${port}`], { encoding: "utf8" });
    const m = out.match(/users:\(\("([^"]+)",pid=(\d+)/);
    return m ? `${m[1].replace(/ \(.*$/, "")} (pid ${m[2]})` : "another program";
  } catch {
    return "another program";
  }
}

async function claim(port, what) {
  if (await portFree(port)) return;
  console.error(`\nPort ${port} (${what}) is already in use by ${holder(port)}.`);
  console.error(`Invitely is probably already running. Use that one, or stop it first, then run this again.\n`);
  process.exit(1);
}

function run(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { stdio: "inherit", cwd: root, ...opts });
  children.push(child);
  child.on("exit", (code, signal) => {
    // When one part stops, stop the rest, so nothing is left running in the background.
    if (!stopping) {
      console.error(`\n${path.basename(cmd)} stopped (${signal ?? `exit ${code}`}). Stopping the rest.`);
      stop(code ?? 1);
    }
  });
  return child;
}

let stopping = false;
function stop(code = 0) {
  stopping = true;
  for (const c of children) if (c.exitCode === null) c.kill("SIGTERM");
  setTimeout(() => process.exit(code), 1500).unref();
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

function buildApi() {
  // A built binary uses about 20 MB; `go run` keeps the Go toolchain around as well.
  console.log("Building the Go API ...");
  execFileSync("go", ["build", "-o", "bin/invitely-api", "./cmd/openrsvp"], { cwd: path.join(root, "backend"), stdio: "inherit" });
}

const next = path.join(root, "node_modules", ".bin", "next");

// A production build and server next to a running dev server more than double the memory
// use, so preview refuses while any Next server from this repository is running, on any port.
// (Dev builds into .next-dev, so a build elsewhere cannot break a running dev server.)
function runningNextServers() {
  const found = [];
  for (const pid of fs.readdirSync("/proc").filter((d) => /^\d+$/.test(d))) {
    try {
      const cmd = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8");
      if (/next-server|next (dev|start)/.test(cmd) && fs.readlinkSync(`/proc/${pid}/cwd`) === root) found.push(pid);
    } catch {
      // The process ended, or belongs to someone else.
    }
  }
  return found;
}
if (mode === "preview" && process.platform === "linux") {
  const pids = runningNextServers();
  if (pids.length) {
    console.error(`\nA Next.js server from this project is already running (pid ${pids.join(", ")}). Stop it before building a preview.\n`);
    process.exit(1);
  }
}

if (mode === "all" || mode === "api") await claim(API_PORT, "Go API");
if (mode === "all" || mode === "web" || mode === "preview") await claim(WEB_PORT, "web app");

if (mode === "all" || mode === "api") {
  buildApi();
  // The API's output goes to this terminal and to backend/data/api.log, where sign-in links
  // can be found later (and where the end-to-end tests read them).
  const log = fs.createWriteStream(path.join(root, "backend", "data", "api.log"), { flags: "a" });
  const api = run(path.join(root, "backend", "bin", "invitely-api"), [], { cwd: path.join(root, "backend"), stdio: ["ignore", "pipe", "pipe"] });
  for (const stream of [api.stdout, api.stderr]) {
    stream.on("data", (chunk) => {
      process.stdout.write(chunk);
      log.write(chunk);
    });
  }
}
if (mode === "all" || mode === "web") {
  run(next, ["dev", "--turbopack", "-p", String(WEB_PORT)], { env: { ...process.env, NODE_OPTIONS, NEXT_DIST_DIR: ".next-dev" } });
}
if (mode === "preview") {
  execFileSync(next, ["build"], { cwd: root, stdio: "inherit", env: { ...process.env, NODE_OPTIONS } });
  run(next, ["start", "-p", String(WEB_PORT)], { env: { ...process.env, NODE_OPTIONS } });
}
if (!["all", "web", "api", "preview"].includes(mode)) {
  console.error(`Unknown mode "${mode}". Use all, web, api or preview.`);
  process.exit(1);
}
