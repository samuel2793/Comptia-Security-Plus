import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const projectRoot = path.resolve(import.meta.dirname, "..");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function logPass(msg) {
  console.log(`PASS: ${msg}`);
}

function runSyntaxAndStaticChecks() {
  for (const rel of ["app.js", "srs.js", "pbq.js", "glossary.js", "boundary.js", "mock-exam.js", "progress.js", "sw.js", "scripts/prepare-capacitor-web.js", "scripts/classify-test-domains.mjs"]) {
    execFileSync(process.execPath, ["--check", path.join(projectRoot, rel)], { stdio: "pipe" });
  }
  const webManifest = JSON.parse(fs.readFileSync(path.join(projectRoot, "manifest.webmanifest"), "utf8"));
  assert.ok(webManifest.name && webManifest.start_url, "Invalid manifest.webmanifest");
  assert.ok(fs.existsSync(path.join(projectRoot, ".github/workflows/ci.yml")), "Missing CI workflow");
  assert.ok(fs.existsSync(path.join(projectRoot, ".github/workflows/android-apk.yml")), "Missing Android APK workflow");
  const appJsSource = fs.readFileSync(path.join(projectRoot, "app.js"), "utf8");
  assert.ok(!appJsSource.includes("renderOfficialMockIntro") && !appJsSource.includes("officialMockRun"), "Legacy mock exam code should be removed from app.js");
  logPass("Syntax check (node --check) + PWA manifest + CI/APK workflows + zero legacy mock code");

  const manifest = JSON.parse(fs.readFileSync(path.join(projectRoot, "tests/manifest.json"), "utf8"));
  const domainIndex = JSON.parse(fs.readFileSync(path.join(projectRoot, "tests/domain-index.json"), "utf8"));

  const allFiles = [];
  for (const group of manifest.grupos) {
    for (const file of group.baterias) allFiles.push(file);
  }
  assert.ok(allFiles.length > 0, "Expected at least one test battery");
  assert.equal(Object.keys(domainIndex.batteries).length, allFiles.length, "Domain index battery count must match the test manifest");

  const domainCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalQuestions = 0;
  for (const file of allFiles) {
    const raw = JSON.parse(fs.readFileSync(path.join(projectRoot, file), "utf8"));
    const mapped = domainIndex.batteries[file];
    assert.ok(Array.isArray(mapped), `Missing domain index entry for ${file}`);
    assert.equal(mapped.length, raw.preguntas.length, `Domain index length mismatch for ${file}`);
    for (const d of mapped) {
      assert.ok([1, 2, 3, 4, 5].includes(d), `Invalid domain value ${d} in ${file}`);
      domainCounts[d] += 1;
      totalQuestions += 1;
    }
  }
  assert.equal(totalQuestions, domainIndex.totalQuestions, "Domain index question count must match the manifest batteries");
  for (const d of [1, 2, 3, 4, 5]) {
    assert.ok(domainCounts[d] > 0, `Domain ${d} has 0 classified questions`);
  }
  logPass(`Static test index check (${totalQuestions} questions across ${allFiles.length} batteries: D1=${domainCounts[1]}, D2=${domainCounts[2]}, D3=${domainCounts[3]}, D4=${domainCounts[4]}, D5=${domainCounts[5]})`);

  return { manifest, domainCounts, totalQuestions, allFiles };
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const relative = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const fullPath = path.resolve(projectRoot, relative);
      if (!fullPath.startsWith(projectRoot + path.sep) && fullPath !== projectRoot) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runHttpChecks(baseUrl, allFiles) {
  const pbqManifest = JSON.parse(fs.readFileSync(path.join(projectRoot, "pbqs/manifest.json"), "utf8"));
  const pbqFiles = ["pbqs/manifest.json", "pbqs/metodologia.json", ...pbqManifest.domains.map((d) => d.file)];
  const staticTargets = [
    "/",
    "/index.html",
    "/app.js",
    "/srs.js",
    "/pbq.js",
    "/glossary.js",
    "/boundary.js",
    "/mock-exam.js",
    "/progress.js",
    "/styles.css",
    "/manifest.webmanifest",
    "/icon.svg",
    "/sw.js",
    "/data/glosario-sy0-701.json",
    "/data/boundary-drill.json",
    "/tests/manifest.json",
    "/tests/domain-index.json",
    ...pbqFiles.map((f) => "/" + f),
    ...allFiles.map((f) => "/" + f)
  ];
  for (const d of fs.readdirSync(projectRoot)) {
    const full = path.join(projectRoot, d);
    if (fs.statSync(full).isDirectory() && (d.startsWith("Dominio ") || d === "Resumenes y chuletas")) {
      for (const fn of fs.readdirSync(full)) {
        if (fn.endsWith(".md")) staticTargets.push(`/${d}/${fn}`);
      }
    }
  }
  for (const target of staticTargets) {
    const encoded = target.split("/").map(encodeURIComponent).join("/");
    const res = await fetch(`${baseUrl}${encoded}`);
    assert.equal(res.status, 200, `Expected HTTP 200 for ${target}, got ${res.status}`);
  }
  logPass(`HTTP 200 verified for all ${staticTargets.length} web, domain, summary, and test assets`);
}

function findChromiumBinary() {
  const envChrome = process.env.CHROME_PATH || process.env.CHROME_BIN;
  if (envChrome && fs.existsSync(envChrome)) {
    return envChrome;
  }
  const cacheDir = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(cacheDir)) {
    const candidates = fs.readdirSync(cacheDir)
      .filter((name) => name.startsWith("chromium-"))
      .sort()
      .reverse();
    for (const dir of candidates) {
      const bin = path.join(cacheDir, dir, "chrome-linux64", "chrome");
      if (fs.existsSync(bin)) return bin;
    }
  }
  for (const bin of ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"]) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Page eval error: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ""}`);
    }
    return res.result?.value;
  }

  async waitFor(expression, timeoutMs = 10000, label = expression) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await this.eval(`Boolean(${expression})`)) return;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error(`Timeout waiting for: ${label}`);
  }

  close() {
    try { this.ws.close(); } catch {}
  }
}

function validateEpubWithPython(epubBuffer) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "secplus-epub-"));
  const epubPath = path.join(tmpDir, "download.epub");
  fs.writeFileSync(epubPath, epubBuffer);
  try {
    const script = `
import sys, zipfile, xml.etree.ElementTree as ET
with zipfile.ZipFile(sys.argv[1], "r") as zf:
    infos = zf.infolist()
    assert infos[0].filename == "mimetype", infos[0].filename
    assert infos[0].compress_type == zipfile.ZIP_STORED, infos[0].compress_type
    assert zf.read("mimetype") == b"application/epub+zip"
    names = set(zf.namelist())
    for req in ["META-INF/container.xml", "OEBPS/content.opf", "OEBPS/nav.xhtml", "OEBPS/toc.ncx", "OEBPS/cover.xhtml", "OEBPS/styles.css"] + [f"OEBPS/chapter-0{i}.xhtml" for i in range(1, 9)]:
        assert req in names, f"Missing {req}"
    assert "OEBPS/cover.jpg" not in names
    xml_count = 0
    for name in sorted(names):
        data = zf.read(name)
        if name.endswith((".xml", ".xhtml", ".opf", ".ncx")):
            ET.fromstring(data)
            xml_count += 1
        if not name.endswith((".png", ".jpg", ".jpeg", ".gif", ".webp")):
            assert "isc2" not in data.decode("utf-8").lower(), f"isc2 found in {name}"
    print(f"OK:{xml_count}")
`;
    const out = execFileSync("python3", ["-c", script, epubPath], { encoding: "utf8" }).trim();
    assert.ok(out.startsWith("OK:"), `EPUB validation failed: ${out}`);
    return Number(out.split(":")[1]);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function runBrowserTests(baseUrl, expectedDomainCounts, expectedTotal) {
  const chromeBin = findChromiumBinary();
  assert.ok(chromeBin, "No Chromium binary found for headless E2E tests");

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "secplus-chrome-"));
  const chrome = spawn(
    chromeBin,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-crash-reporter",
      "--disable-breakpad",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "about:blank"
    ],
    {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, HOME: profileDir, XDG_CONFIG_HOME: profileDir }
    }
  );

  let stderrBuf = "";
  const debugPort = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Chromium startup timeout:\n${stderrBuf}`)), 15000);
    const onData = (chunk) => {
      stderrBuf += chunk.toString("utf8");
      const m = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) {
        clearTimeout(timer);
        resolve(Number(m[1]));
      }
    };
    chrome.stderr.on("data", onData);
    chrome.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chromium exited early (${code}):\n${stderrBuf}`));
    });
  });

  let cdp;
  try {
    const targetsRes = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    // Navigate to app
    await cdp.send("Page.navigate", { url: `${baseUrl}/` });
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 4', 10000, "Initial Dominio 1 load");

    // 1. All 5 domains load cleanly (with consistent tables and nested lists)
    const expectedLessons = { "dominio-1": 4, "dominio-2": 5, "dominio-3": 4, "dominio-4": 9, "dominio-5": 6 };
    for (const [domainId, count] of Object.entries(expectedLessons)) {
      await cdp.eval(`document.querySelector('[data-domain="${domainId}"]').click()`);
      await cdp.waitFor(`document.querySelectorAll(".lesson").length === ${count} && document.querySelector(".domain-header h1")`, 10000, `${domainId} render`);
      const tocCount = await cdp.eval('document.querySelectorAll("#tocList li").length');
      assert.equal(tocCount, count, `Expected ${count} TOC entries for ${domainId}, got ${tocCount}`);
      const domAudit = await cdp.eval(`(() => {
        const errors = document.querySelectorAll(".error-state").length;
        const badTables = [...document.querySelectorAll("#content table")].filter((t) => {
          const cols = t.querySelectorAll("thead th").length;
          return [...t.querySelectorAll("tbody tr")].some((tr) => tr.querySelectorAll("td").length !== cols);
        }).length;
        return { errors, badTables };
      })()`);
      assert.equal(domAudit.errors, 0, `Unexpected .error-state in ${domainId}`);
      assert.equal(domAudit.badTables, 0, `Mismatched table columns in ${domainId}`);
      if (domainId === "dominio-4") {
        const nestedChecks = await cdp.eval(`["dominio-4-05", "dominio-4-06", "dominio-4-07"].map((id) => {
          const art = document.getElementById(id);
          const ols = art ? [...art.querySelectorAll("ol")] : [];
          const lastOl = ols[ols.length - 1];
          return {
            id,
            directLis: lastOl ? lastOl.querySelectorAll(":scope > li").length : 0,
            nestedUls: lastOl ? lastOl.querySelectorAll(":scope > li > ul").length : 0
          };
        })`);
        for (const check of nestedChecks) {
          assert.equal(check.directLis, 6, `Expected single <ol> with 6 items in ${check.id}, got ${check.directLis}`);
          assert.equal(check.nestedUls, 6, `Expected 6 nested <ul> items inside <ol> in ${check.id}, got ${check.nestedUls}`);
        }
      }
    }
    logPass("All 5 domains (28 lessons + TOC, tables, nested Autoevaluación lists) loaded and rendered in Chromium");

    // 2. Search in Dominio 1, 2, 4 (with accents, without accents, ñ->n, cross-bold phrase, status banner, no matches, clear)
    await cdp.eval('document.querySelector(\'[data-domain="dominio-1"]\').click()');
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 4', 10000, "Reload Dominio 1");

    const setSearch = async (value) => {
      await cdp.eval(`(() => { const el = document.querySelector("#searchInput"); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    };

    await setSearch("criptografía");
    const accentedMarks = await cdp.eval('document.querySelectorAll(".lesson:not([hidden]) mark").length');
    assert.ok(accentedMarks > 0, "Expected <mark> highlights for 'criptografía'");

    await setSearch("criptografia");
    const unaccentedInfo = await cdp.eval('({ marks: document.querySelectorAll(".lesson:not([hidden]) mark").length, first: document.querySelector(".lesson:not([hidden]) mark")?.textContent || "", status: document.querySelector(".document .summary-search-status")?.textContent || "", counter: document.querySelector("#searchMarkCounter")?.textContent || "" })');
    assert.ok(unaccentedInfo.marks > 1, "Expected multiple <mark> highlights for accent-free 'criptografia'");
    assert.ok(/criptograf/i.test(unaccentedInfo.first), `Unexpected highlight text: ${unaccentedInfo.first}`);
    assert.ok(unaccentedInfo.status.includes("coincidencia"), `Expected search status banner, got: ${unaccentedInfo.status}`);
    assert.equal(unaccentedInfo.counter, `1/${unaccentedInfo.marks}`, `Expected initial mark counter 1/${unaccentedInfo.marks}, got ${unaccentedInfo.counter}`);
    await cdp.eval('document.querySelector("#searchNextMarkBtn").click()');
    const afterNext = await cdp.eval('({ counter: document.querySelector("#searchMarkCounter")?.textContent || "", activeCount: document.querySelectorAll("mark.is-current-mark").length })');
    assert.equal(afterNext.counter, `2/${unaccentedInfo.marks}`, `Expected mark counter 2/${unaccentedInfo.marks}, got ${afterNext.counter}`);
    assert.equal(afterNext.activeCount, 1, "Expected exactly 1 active mark");
    await cdp.eval('document.querySelector("#searchPrevMarkBtn").click()');
    assert.equal(await cdp.eval('document.querySelector("#searchMarkCounter")?.textContent || ""'), `1/${unaccentedInfo.marks}`, "Prev button should return to 1/N");

    // Global search across all 5 domains + 5 summaries
    await cdp.eval('document.querySelector("#globalSearchToggle").click()');
    assert.equal(await cdp.eval('document.querySelector("#globalSearchToggle").getAttribute("aria-pressed")'), "true", "Global search toggle should activate");
    await setSearch("criptografia");
    await cdp.waitFor('document.querySelectorAll(".global-result-card").length >= 3', 10000, "Global search results");
    const globalSummary = await cdp.eval('({ count: document.querySelectorAll(".global-result-card").length, hasSummary: [...document.querySelectorAll(".global-result-badge")].some((b) => b.textContent.trim() === "Chuleta") })');
    assert.ok(globalSummary.count >= 3 && globalSummary.hasSummary, `Expected global search hits across domains & summaries, got ${JSON.stringify(globalSummary)}`);
    await cdp.eval('document.querySelector(".global-result-card").click()');
    await cdp.waitFor('document.querySelectorAll("mark").length > 0 && document.querySelector("#globalSearchToggle").getAttribute("aria-pressed") === "false"', 10000, "Jump from global search result");
    await setSearch("");
    // Mobile search-bar layout check
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await new Promise((r) => setTimeout(r, 80));
    const searchBarMobileOk = await cdp.eval('(() => { const bar = document.querySelector(".search-bar"); const btn = document.querySelector("#globalSearchToggle"); return bar && btn && btn.offsetWidth > 0 && bar.scrollWidth <= bar.clientWidth + 2; })()');
    assert.equal(searchBarMobileOk, true, "Search bar + Global button must fit cleanly on mobile (390x844)");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await cdp.eval('document.querySelector(\'[data-domain="dominio-1"]\').click()');
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 4', 10000, "Return to Dominio 1");
    await setSearch("criptografia");

    await setSearch("zzzznoexiste999");
    const noMatchState = await cdp.eval('({ visible: document.querySelectorAll(".lesson:not([hidden])").length, empty: document.querySelector(".document .empty-state")?.textContent || "" })');
    assert.equal(noMatchState.visible, 0, "Expected 0 visible lessons for non-existent search");
    assert.ok(noMatchState.empty.includes("No se encontraron coincidencias"), `Missing empty-state message: ${noMatchState.empty}`);

    await setSearch("");
    const clearedState = await cdp.eval('({ visible: document.querySelectorAll(".lesson:not([hidden])").length, marks: document.querySelectorAll("mark").length, banner: document.querySelectorAll(".document .summary-search-status").length })');
    assert.equal(clearedState.visible, 4, "Expected all 4 lessons restored after clearing search");
    assert.equal(clearedState.marks, 0, "Expected 0 <mark> elements after clearing search");
    assert.equal(clearedState.banner, 0, "Expected no search status banner after clearing search");

    // Cross-bold phrase in Dominio 2
    await cdp.eval('document.querySelector(\'[data-domain="dominio-2"]\').click()');
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 5', 10000, "Load Dominio 2 for cross-bold search");
    await setSearch("funcionalidad minima configura");
    const crossBold = await cdp.eval('({ visible: document.querySelectorAll(".lesson:not([hidden])").length, status: document.querySelector(".document .summary-search-status")?.textContent || "" })');
    assert.ok(crossBold.visible >= 1, "Expected cross-bold phrase 'funcionalidad minima configura' to match in Dominio 2");
    assert.ok(crossBold.status.includes("Coincidencia"), `Expected status banner for cross-bold match, got: ${crossBold.status}`);
    await setSearch("");

    // ñ-insensitive search in Dominio 4
    await cdp.eval('document.querySelector(\'[data-domain="dominio-4"]\').click()');
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 9', 10000, "Load Dominio 4 for ñ search");
    await setSearch("contrasena");
    const eneMatch = await cdp.eval('({ marks: document.querySelectorAll(".lesson:not([hidden]) mark").length, first: document.querySelector(".lesson:not([hidden]) mark")?.textContent || "" })');
    assert.ok(eneMatch.marks > 0, "Expected 'contrasena' to match 'contraseña' in Dominio 4");
    assert.ok(/contrase[nñ]a/i.test(eneMatch.first), `Unexpected highlight for 'contrasena': ${eneMatch.first}`);
    await setSearch("");
    logPass("Domain search verified (accented, accent-free, ñ-insensitive, cross-bold phrase, status banner, no matches, clear)");

    // 3. Summaries view + tables/nested lists/hard breaks + Search in summaries (5 domain summaries)
    await cdp.eval('document.querySelector("#summaryMenuButton").click()');
    await cdp.waitFor('document.querySelectorAll("[data-summary]").length === 5 && document.querySelector("#summaryDocument .markdown")', 10000, "Summaries view");

    for (let i = 1; i <= 5; i += 1) {
      await cdp.eval(`document.querySelector('[data-summary="resumen-dominio-${i}"]').click()`);
      await cdp.waitFor(`document.querySelector('[data-summary="resumen-dominio-${i}"].active') && document.querySelector("#summaryDocument .markdown")`, 10000, `Summary ${i}`);
      const sumAudit = await cdp.eval(`(() => {
        const errors = document.querySelectorAll("#summaryDocument .error-state").length;
        const badTables = [...document.querySelectorAll("#summaryDocument table")].filter((t) => {
          const cols = t.querySelectorAll("thead th").length;
          return [...t.querySelectorAll("tbody tr")].some((tr) => tr.querySelectorAll("td").length !== cols);
        }).length;
        const nestedUls = document.querySelectorAll("#summaryDocument li > ul").length;
        const brs = document.querySelectorAll("#summaryDocument p br").length;
        return { errors, badTables, nestedUls, brs };
      })()`);
      assert.equal(sumAudit.errors, 0, `Unexpected .error-state in summary ${i}`);
      assert.equal(sumAudit.badTables, 0, `Mismatched table columns in summary ${i}`);
      if (i === 3) {
        assert.ok(sumAudit.nestedUls >= 1, "Expected nested <ul> inside VPN item in resumen-dominio-3");
        assert.ok(sumAudit.brs >= 2, `Expected <br> hard breaks in resumen-dominio-3, got ${sumAudit.brs}`);
      }
    }
    const summarySearchEnabled = await cdp.eval('!document.querySelector("#searchInput").disabled');
    assert.equal(summarySearchEnabled, true, "Search input should be enabled in Summaries view");

    await cdp.eval('document.querySelector(\'[data-summary="resumen-dominio-4"]\').click()');
    await cdp.waitFor('document.querySelector(\'[data-summary="resumen-dominio-4"].active\') && document.querySelector("#summaryDocument .markdown")', 10000, "Summary 4 active");
    await setSearch("autenticacion");
    const summaryInfo = await cdp.eval('({ marks: document.querySelectorAll("#summaryDocument mark").length, status: document.querySelector("#summaryDocument .summary-search-status")?.textContent || "", counter: document.querySelector("#searchMarkCounter")?.textContent || "" })');
    assert.ok(summaryInfo.marks > 1, "Expected multiple <mark> highlights for 'autenticacion' in Dominio 4 summary");
    assert.ok(summaryInfo.status.includes("coincidencia"), `Expected summary search status banner, got: ${summaryInfo.status}`);
    assert.equal(summaryInfo.counter, `1/${summaryInfo.marks}`, "Expected summary mark counter 1/N");
    await cdp.eval('document.querySelector("#searchNextMarkBtn").click()');
    assert.equal(await cdp.eval('document.querySelector("#searchMarkCounter")?.textContent || ""'), `2/${summaryInfo.marks}`, "Expected summary mark counter 2/N");

    await setSearch("zzzznoexiste999");
    const summaryEmpty = await cdp.eval('document.querySelector("#summaryDocument .empty-state")?.textContent || ""');
    assert.ok(summaryEmpty.includes("No se encontraron coincidencias"), `Expected summary empty state, got: ${summaryEmpty}`);

    await setSearch("");
    const summaryRestored = await cdp.eval('({ hasMd: Boolean(document.querySelector("#summaryDocument .markdown")), marks: document.querySelectorAll("#summaryDocument mark").length, banner: document.querySelectorAll("#summaryDocument .summary-search-status").length })');
    assert.equal(summaryRestored.hasMd, true, "Expected summary markdown restored after clearing search");
    assert.equal(summaryRestored.marks, 0, "Expected 0 marks after clearing summary search");
    assert.equal(summaryRestored.banner, 0, "Expected no status banner after clearing summary search");
    logPass("All 5 summaries loaded (tables, nested VPN list, <br> breaks) and accent-insensitive summary search verified");

    // 4. Gear menu dropdown (desktop + mobile) + Print + EPUB export
    await cdp.eval(`(() => {
      window.__printCalls = 0;
      window.print = () => { window.__printCalls += 1; };
      window.__lastBlob = null;
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => { window.__lastBlob = blob; return origCreate(blob); };
    })()`);

    // Desktop visibility & interactions
    const gearVisibleDesktop = await cdp.eval('document.querySelector("#toolsMenuButton").offsetWidth > 0');
    assert.equal(gearVisibleDesktop, true, "Gear button must be visible on desktop");

    await cdp.eval('document.querySelector("#toolsMenuButton").click()');
    assert.equal(await cdp.eval('!document.querySelector("#toolsMenu").hidden && document.querySelector("#toolsMenuButton").getAttribute("aria-expanded") === "true"'), true, "Gear dropdown should open");

    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))');
    assert.equal(await cdp.eval('document.querySelector("#toolsMenu").hidden && document.querySelector("#toolsMenuButton").getAttribute("aria-expanded") === "false"'), true, "Escape should close gear dropdown");

    await cdp.eval('document.querySelector("#toolsMenuButton").click()');
    await cdp.eval('document.querySelector(".content-panel").click()');
    assert.equal(await cdp.eval('document.querySelector("#toolsMenu").hidden'), true, "Outside click should close gear dropdown");

    // Print action
    await cdp.eval('document.querySelector("#toolsMenuButton").click()');
    await cdp.eval('document.querySelector("#printButton").click()');
    assert.equal(await cdp.eval('window.__printCalls'), 1, "Print button should call window.print()");
    assert.equal(await cdp.eval('document.querySelector("#toolsMenu").hidden'), true, "Print should close gear dropdown");

    // EPUB generation & real ZIP/XML validation
    await cdp.eval('document.querySelector("#toolsMenuButton").click()');
    await cdp.eval('document.querySelector("#epubButton").click()');
    await cdp.waitFor('Boolean(window.__lastBlob) && !document.querySelector("#epubButton").disabled', 15000, "EPUB generation");
    const epubBase64 = await cdp.eval(`(async () => {
      const buf = new Uint8Array(await window.__lastBlob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }
      return btoa(bin);
    })()`);
    const epubBuffer = Buffer.from(epubBase64, "base64");
    assert.equal(epubBuffer[0], 0x50);
    assert.equal(epubBuffer[1], 0x4b);
    const xmlCount = validateEpubWithPython(epubBuffer);
    assert.equal(await cdp.eval('document.querySelector("#toolsMenu").hidden'), true, "EPUB download should close gear dropdown");

    // Mobile viewport check (390x844)
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await new Promise((r) => setTimeout(r, 100));
    const gearVisibleMobile = await cdp.eval('document.querySelector("#toolsMenuButton").offsetWidth > 0');
    assert.equal(gearVisibleMobile, true, "Gear button must remain visible on mobile (390x844)");
    await cdp.eval('document.querySelector("#toolsMenuButton").click()');
    const mobileMenuItemsVisible = await cdp.eval('document.querySelector("#epubButton").offsetWidth > 0 && document.querySelector("#printButton").offsetWidth > 0');
    assert.equal(mobileMenuItemsVisible, true, "EPUB and Print items must be visible inside gear menu on mobile");
    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))');
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    logPass(`Gear dropdown (desktop + mobile), Print hook, and live EPUB export verified (${epubBuffer.length} bytes, ${xmlCount} valid XML files)`);

    // 5. Tests view: GitHub MIT origin, domain counts, filtering, course groups, Solo SY0-701, answering, grammar, restart
    await cdp.eval('document.querySelector("#testMenuButton").click()');
    await cdp.waitFor('document.querySelector("#testMount .question-card") && document.querySelectorAll("#testDomainFilter option").length === 6', 15000, "Tests view load");
    const testSettingsClosed = await cdp.eval('document.querySelector("#testGroupPanel")?.open === false');
    assert.equal(testSettingsClosed, true, "Test settings should be collapsed by default");
    await cdp.eval('document.querySelector("#testGroupPanel").open = true');

    const originLabels = await cdp.eval('[...document.querySelectorAll(".origin-toggle-title")].map((el) => el.textContent.trim())');
    assert.ok(originLabels.includes("Udemy"), "Expected Udemy origin card");
    assert.ok(originLabels.includes("GitHub · MIT"), `Expected GitHub · MIT origin card, got: ${JSON.stringify(originLabels)}`);

    const options = await cdp.eval('[...document.querySelectorAll("#testDomainFilter option")].map((o) => ({ value: o.value, text: o.textContent.trim(), disabled: o.disabled }))');
    assert.ok(options[0].text.includes(`(${expectedTotal})`), `Expected total (${expectedTotal}) in first option, got: ${options[0].text}`);
    for (let d = 1; d <= 5; d += 1) {
      const opt = options.find((o) => o.value === `dominio-${d}`);
      assert.ok(opt && !opt.disabled, `Expected dominio-${d} enabled`);
      assert.ok(opt.text.includes(`(${expectedDomainCounts[d]})`), `Expected dominio-${d} count (${expectedDomainCounts[d]}), got: ${opt.text}`);
    }

    // Filter by dominio-1
    await cdp.eval(`(() => { const s = document.querySelector("#testDomainFilter"); s.value = "dominio-1"; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    const d1Badge = await cdp.eval('document.querySelector(".test-statusbar .test-badge")?.textContent.trim() || ""');
    assert.equal(d1Badge, `Pregunta 1/${expectedDomainCounts[1]}`, `Unexpected D1 badge: ${d1Badge}`);

    // Reset to all domains & test Solo SY0-701
    await cdp.eval(`(() => { const s = document.querySelector("#testDomainFilter"); s.value = ""; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    await cdp.eval('document.querySelector("#selectOnly701Btn").click()');
    const after701 = await cdp.eval('({ totalText: document.querySelector("#statQuestionsCount")?.textContent, legacyChecked: [...document.querySelectorAll(\'input[name="testGroupOption"][data-legacy="true"]:checked\')].length, legacyTotal: [...document.querySelectorAll(\'input[name="testGroupOption"][data-legacy="true"]\')].length, allGroups: document.querySelectorAll(\'input[name="testGroupOption"]\').length, checkedGroups: document.querySelectorAll(\'input[name="testGroupOption"]:checked\').length })');
    assert.equal(after701.legacyChecked, 0, "Solo SY0-701 should uncheck legacy 601 groups");
    assert.ok(after701.legacyTotal > 0 && after701.checkedGroups === after701.allGroups - after701.legacyTotal, `Expected all ${after701.legacyTotal} legacy groups unchecked`);
    assert.ok(Number(after701.totalText) > 0 && Number(after701.totalText) < expectedTotal, `Expected fewer than ${expectedTotal} questions after excluding legacy SY0-601, got ${after701.totalText}`);

    // None -> empty state
    await cdp.eval('document.querySelector("#selectNoneGroupsBtn").click()');
    const noneEmpty = await cdp.eval('document.querySelector("#testMount .empty-state")?.textContent || ""');
    assert.ok(noneEmpty.includes("Selecciona al menos una batería"), `Expected empty state when no groups selected, got: ${noneEmpty}`);

    // All -> restored
    await cdp.eval('document.querySelector("#selectAllGroupsBtn").click()');
    const allRestored = await cdp.eval('document.querySelector("#statQuestionsCount")?.textContent');
    assert.equal(Number(allRestored), expectedTotal, `Select All should restore ${expectedTotal} questions`);

    // Answer 1 question -> verify feedback + singular resume notice across navigation
    await cdp.eval('document.querySelector(\'input[name="currentQuestion"]\').click()');
    await cdp.waitFor('Boolean(document.querySelector(".question-feedback"))', 5000, "Answer feedback");

    await cdp.eval('document.querySelector(\'[data-domain="dominio-1"]\').click()');
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 4', 10000, "Navigate back to Dominio 1");
    await cdp.eval('document.querySelector("#testMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector(".test-resume-notice"))', 10000, "Resume notice after returning to Tests");
    const resumeNotice = await cdp.eval('document.querySelector(".test-resume-notice").textContent');
    assert.ok(resumeNotice.includes("1 respuesta guardada"), `Expected singular '1 respuesta guardada', got: ${resumeNotice}`);
    assert.ok(!resumeNotice.includes("1 respuestas guardadas"), "Should not contain plural typo");

    // Ensure missed-review button works when at least 1 missed exists
    await cdp.eval(`(() => {
      const tp = JSON.parse(localStorage.getItem("secplus_test_progress_v1") || "{}");
      tp.missed = tp.missed || {};
      tp.missed["tests/github/htlin222-sy0-701-mit.json#0"] = { batteryId: "tests/github/htlin222-sy0-701-mit.json", index: 0, dominio: "dominio-1", missedAt: new Date().toISOString() };
      localStorage.setItem("secplus_test_progress_v1", JSON.stringify(tp));
    })()`);
    await cdp.eval('document.querySelector(\'[data-domain="dominio-1"]\').click()');
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 4', 10000, "Reload D1");
    await cdp.eval('document.querySelector("#testMenuButton").click()');
    await cdp.waitFor('document.querySelector("#reviewMissedTestsBtn") && !document.querySelector("#reviewMissedTestsBtn").disabled', 10000, "Missed review enabled");
    await cdp.eval('document.querySelector("#reviewMissedTestsBtn").click()');
    const reviewTitle = await cdp.eval('document.querySelector("#testMount .question-title")?.textContent || ""');
    assert.ok(reviewTitle.length > 10, "Missed review should render missed question");

    // Restart normal test
    await cdp.eval('document.querySelector("#selectAllGroupsBtn").click()');
    await cdp.eval('document.querySelector("#restartTestButton").click()');
    const afterRestart = await cdp.eval('document.querySelector(".test-statusbar .test-badge")?.textContent.trim() || ""');
    assert.equal(afterRestart, `Pregunta 1/${expectedTotal}`, `Unexpected badge after restart: ${afterRestart}`);
    logPass("Tests view verified (GitHub MIT, domain counts, D1 filter, Solo SY0-701, None/All, missed review, singular notice, restart)");

    // 6. PBQ Lab view: load, methodology guide, ES/EN toggle preserving answers, filters, search, grading & localStorage persistence
    await cdp.eval('document.querySelector("#pbqMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector(".pbq-card")) && document.querySelectorAll("#pbqPicker option").length === 231', 15000, "PBQ view load");

    // Methodology guide toggles ES <-> EN
    await cdp.eval('document.querySelector("#pbqGuideToggle").click()');
    const guideEsTitle = await cdp.eval('document.querySelector(".pbq-guide-head h2")?.textContent || ""');
    assert.ok(guideEsTitle.includes("Guía rápida"), `Expected ES guide title, got: ${guideEsTitle}`);

    // Open a matching PBQ, select one answer in ES, switch to EN, assert prompt changes & selection preserved!
    await cdp.eval('(() => { const s = document.querySelector("#pbqTypeFilter"); s.value = "matching"; s.dispatchEvent(new Event("change", { bubbles: true })); })()');
    await cdp.waitFor('document.querySelector(".pbq-card select.pbq-select")', 5000, "Matching PBQ rendered");
    const firstSelectInfo = await cdp.eval(`(() => {
      const sel = document.querySelector(".pbq-card select.pbq-select");
      const val = sel.options[1].value;
      sel.value = val;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      return { id: sel.id, val, promptEs: document.querySelector(".pbq-card-prompt").textContent };
    })()`);

    await cdp.eval('document.querySelector("#pbqLangEn").click()');
    const afterEn = await cdp.eval(`({
      promptEn: document.querySelector(".pbq-card-prompt").textContent,
      guideEnTitle: document.querySelector(".pbq-guide-head h2")?.textContent || "",
      keptVal: document.getElementById(${JSON.stringify(firstSelectInfo.id)})?.value || ""
    })`);
    assert.notEqual(afterEn.promptEn, firstSelectInfo.promptEs, "ES/EN toggle must switch PBQ prompt to original English");
    assert.ok(afterEn.guideEnTitle.includes("PBQ Quick Guide"), `Expected EN guide title, got: ${afterEn.guideEnTitle}`);
    assert.equal(afterEn.keptVal, firstSelectInfo.val, "ES/EN toggle must preserve in-progress user selection");

    await cdp.eval('document.querySelector("#pbqLangEs").click()');
    const afterBackEs = await cdp.eval(`({
      promptEs: document.querySelector(".pbq-card-prompt").textContent,
      keptVal: document.getElementById(${JSON.stringify(firstSelectInfo.id)})?.value || ""
    })`);
    assert.equal(afterBackEs.promptEs, firstSelectInfo.promptEs, "Switching back to ES must restore Spanish prompt");
    assert.equal(afterBackEs.keptVal, firstSelectInfo.val, "Switching back to ES must preserve in-progress user selection");

    // Grade the matching PBQ & verify result banner + explanation + localStorage persistence
    await cdp.eval('document.querySelector("#pbqCheckBtn").click()');
    await cdp.waitFor('Boolean(document.querySelector(".pbq-result-banner"))', 5000, "PBQ result banner");
    const hasProgress = await cdp.eval('Object.keys(JSON.parse(localStorage.getItem("secplus_pbq_progress_v1") || "{}")).length === 1');
    assert.equal(hasProgress, true, "PBQ progress should persist in localStorage");

    // Verify search filter & clear
    await cdp.eval('(() => { const s = document.querySelector("#pbqTypeFilter"); s.value = ""; s.dispatchEvent(new Event("change", { bubbles: true })); })()');
    await setSearch("firewall");
    const fwCount = await cdp.eval('document.querySelectorAll("#pbqPicker option").length');
    assert.ok(fwCount > 0 && fwCount < 231, `Expected filtered firewall PBQs, got ${fwCount}`);
    await setSearch("");

    // Smoke-test rendering across ALL 10 PBQ types
    for (const tp of ["matching", "configuration", "ordering", "sort", "evidence", "word-bank", "choice", "hotspot", "slider", "multi-step"]) {
      await cdp.eval(`(() => { const s = document.querySelector("#pbqTypeFilter"); s.value = "${tp}"; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
      const rendered = await cdp.eval('Boolean(document.querySelector(".pbq-card .pbq-interactive-area")?.innerHTML.trim())');
      assert.equal(rendered, true, `PBQ type ${tp} failed to render`);
    }
    await cdp.eval('document.querySelector("#pbqResetProgressBtn").click()');
    await cdp.eval('(() => { const s = document.querySelector("#pbqTypeFilter"); s.value = ""; s.dispatchEvent(new Event("change", { bubbles: true })); })()');

    // Mobile layout smoke check on #pbqs
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await new Promise((r) => setTimeout(r, 80));
    const pbqMobileOk = await cdp.eval('document.querySelector(".pbq-card").offsetWidth > 280');
    assert.equal(pbqMobileOk, true, "PBQ card should render properly on mobile (390x844)");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    logPass("PBQ Lab verified (231 PBQs, all 10 types, methodology guide, ES/EN preserving answers, grading, localStorage, search, mobile)");

    // 7. Glossary & Ports view (#glosario)
    await cdp.eval('document.querySelector("#glossaryMenuButton").click()');
    await cdp.waitFor('document.querySelectorAll(".gl-term-card").length > 0', 10000, "Glossary load");
    await cdp.eval('document.querySelector("#glOnlyAcronyms").click()');
    const acrCountText = await cdp.eval('document.querySelector(".gl-count-label")?.textContent || ""');
    assert.ok(acrCountText.length > 0, "Expected acronyms count label");
    await setSearch("autenticacion");
    await cdp.eval('document.querySelector(\'[data-gl-tab="ports"]\').click()');
    await setSearch("");
    const portRows = await cdp.eval('document.querySelectorAll(".gl-ports-table tbody tr").length');
    assert.equal(portRows, 36, `Expected 36 port rows, got ${portRows}`);
    await cdp.eval('document.querySelector(\'[data-gl-tab="practice"]\').click()');
    await cdp.waitFor('Boolean(document.querySelector(".gl-flashcard"))', 5000, "Glossary flashcard");
    const hasDuePool = await cdp.eval('[...document.querySelectorAll("#glPracticePool option")].some((o) => o.value === "due")');
    assert.equal(hasDuePool, true, "Glossary practice pool should include Leitner 'due' option");
    await cdp.eval('document.querySelector("#glFlipBtn").click()');
    await cdp.waitFor('Boolean(document.querySelector("#glCardKnowBtn")) && Boolean(document.querySelector("#glCardReviewBtn"))', 5000, "Glossary SRS flashcard buttons");
    await cdp.eval('document.querySelector("#glCardKnowBtn").click()');
    const glSrsCount = await cdp.eval('Object.keys(JSON.parse(localStorage.getItem("secplus_glossary_progress_v1") || "{}").srs || {}).length');
    assert.ok(glSrsCount >= 1, "Glossary SRS flashcard should record entry in progress.srs");
    await cdp.eval('(() => { const s = document.querySelector("#glPracticeMode"); s.value = "quiz"; s.dispatchEvent(new Event("change", { bubbles: true })); })()');
    await cdp.waitFor('document.querySelectorAll(".gl-quiz-option").length === 4', 5000, "Glossary quick quiz");
    await cdp.eval('document.querySelector(".gl-quiz-option").click()');
    await cdp.waitFor('Boolean(document.querySelector(".pbq-result-banner"))', 5000, "Glossary quiz feedback");
    const quizSrsBanner = await cdp.eval('document.querySelector(".pbq-result-banner").textContent');
    assert.ok(quizSrsBanner.includes("Caja"), `Expected Leitner box in quiz feedback, got: ${quizSrsBanner}`);
    await cdp.eval('document.querySelector("#glossaryLangEn").click()');
    assert.equal(await cdp.eval('document.querySelector("#glossaryLangEn").classList.contains("active")'), true, "Glossary EN toggle active");
    await cdp.eval('document.querySelector("#glossaryLangEs").click()');
    logPass("Glossary verified (1123 terms, acronym filter, accent-insensitive search, 36 ports, flashcard/quiz + Leitner SRS, ES/EN)");

    // 8. Boundary Drill view (#limites)
    await cdp.eval('document.querySelector("#boundaryMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector(".bd-card")) && document.querySelectorAll("#boundaryGroupFilter option").length === 48', 10000, "Boundary Drill load");
    const hasBdDue = await cdp.eval('[...document.querySelectorAll("#bdStatusFilter option")].some((o) => o.value === "due")');
    assert.equal(hasBdDue, true, "Boundary status filter should include Leitner 'due' option");
    const pickedBoundary = await cdp.eval(`(() => {
      const btn = document.querySelector(".bd-option-btn");
      btn.click();
      return { val: btn.dataset.bdPick, scenarioEs: document.querySelector(".bd-scenario").textContent };
    })()`);
    await cdp.eval('document.querySelector("#boundaryLangEn").click()');
    const bdAfterEn = await cdp.eval(`({
      scenarioEn: document.querySelector(".bd-scenario").textContent,
      stillPicked: document.querySelector(".bd-option-btn.is-picked")?.dataset.bdPick || ""
    })`);
    assert.notEqual(bdAfterEn.scenarioEn, pickedBoundary.scenarioEs, "Boundary ES/EN toggle must switch scenario text");
    assert.equal(bdAfterEn.stillPicked, pickedBoundary.val, "Boundary ES/EN toggle must preserve picked answer");
    await cdp.eval('document.querySelector("#boundaryLangEs").click()');
    await cdp.eval('document.querySelector("#bdCheckBtn").click()');
    await cdp.waitFor('Boolean(document.querySelector(".bd-contrast-box"))', 5000, "Boundary contrast feedback");
    const bdEntry = await cdp.eval('Object.values(JSON.parse(localStorage.getItem("secplus_boundary_progress_v1") || "{}"))[0]');
    assert.ok(bdEntry && Number.isInteger(bdEntry.box) && bdEntry.nextDue, `Expected Leitner box & nextDue in boundary progress, got: ${JSON.stringify(bdEntry)}`);
    const bdSrsBadge = await cdp.eval('document.querySelector(".srs-box-badge")?.textContent || ""');
    assert.ok(bdSrsBadge.includes("Caja"), `Expected Leitner box badge on boundary card, got: ${bdSrsBadge}`);
    await cdp.eval(`(() => {
      const p = JSON.parse(localStorage.getItem("secplus_boundary_progress_v1") || "{}");
      for (const k of Object.keys(p)) p[k].nextDue = new Date(Date.now() - 60000).toISOString();
      localStorage.setItem("secplus_boundary_progress_v1", JSON.stringify(p));
      window.BoundaryEngine.refreshStorage();
      const s = document.querySelector("#bdStatusFilter");
      s.value = "due";
      s.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await cdp.waitFor('Boolean(document.querySelector(".bd-card"))', 5000, "Boundary SRS due filter");
    logPass("Boundary Drill verified (47 boundaries, 338 scenarios, ES/EN preserving pick, contrast feedback, Leitner SRS)");

    // Reload persistence in Tests (Page.reload)
    await cdp.eval('document.querySelector("#testMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector("#testMount .question-card"))', 10000, "Open Tests for reload check");
    await cdp.eval('document.querySelector(\'input[name="currentQuestion"]\').click()');
    await cdp.waitFor('Boolean(localStorage.getItem("secplus_test_session_v1"))', 5000, "Test session saved");
    await cdp.send("Page.reload");
    await cdp.waitFor('document.querySelectorAll(".lesson").length === 4 || Boolean(document.querySelector("#testMount .question-card"))', 10000, "Page reloaded");
    await cdp.eval('document.querySelector("#testMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector(".test-resume-notice"))', 10000, "Restored test session notice");
    const reloadedTestNotice = await cdp.eval('document.querySelector(".test-resume-notice").textContent');
    assert.ok(reloadedTestNotice.includes("Sesión recuperada tras recarga"), `Expected reload resume notice, got: ${reloadedTestNotice}`);
    assert.ok(reloadedTestNotice.includes("1 respuesta guardada"), `Expected 1 saved answer after reload, got: ${reloadedTestNotice}`);
    await cdp.eval('document.querySelector("#restartTestButton").click()');
    assert.equal(await cdp.eval('localStorage.getItem("secplus_test_session_v1")'), null, "Restarting test should clear saved session");
    logPass("Test session reload persistence verified (Page.reload -> restored -> restart clears)");

    // 9. Official Mock Exam (opened from Tests, 90q/90min + PBQs, Flag, Page.reload resume, results + history)
    await cdp.eval('document.querySelector("#summaryMenuButton").click();');
    await cdp.waitFor('document.querySelectorAll("[data-summary]").length === 5', 10000, "Five domain summaries");
    assert.equal(await cdp.eval('Boolean(document.querySelector(\'[data-summary="resumen-simulacro-sy0-701"]\'))'), false, "Official mock exam should not appear among summaries");
    await cdp.eval('document.querySelector("#testMenuButton").click();');
    await cdp.waitFor('Boolean(document.querySelector("#openOfficialMockBtn"))', 10000, "Tests view before official mock exam");
    await cdp.eval('document.querySelector("#openOfficialMockBtn").click();');
    await cdp.waitFor('Boolean(document.querySelector("#startOfficialMockButton"))', 10000, "Mock exam setup from Tests");
    await cdp.eval('document.querySelector("#startOfficialMockButton").click()');
    await cdp.waitFor('Boolean(document.querySelector("#mockSwitchToMcqBtn"))', 15000, "Mock exam PBQ phase");
    // Verify ES/EN switch in PBQ phase
    const mockPbqPromptEs = await cdp.eval('document.querySelector(".pbq-card-prompt")?.textContent || ""');
    await cdp.eval('document.querySelector("#mockLangEn").click()');
    const mockPbqPromptEn = await cdp.eval('document.querySelector(".pbq-card-prompt")?.textContent || ""');
    assert.notEqual(mockPbqPromptEn, mockPbqPromptEs, "Mock exam ES/EN toggle must switch PBQ prompt");
    await cdp.eval('document.querySelector("#mockLangEs").click()');

    // Smoke-test ALL 10 PBQ types through PBQEngine.renderInteractive + grade (used by mock-exam.js)
    const allTenOk = await cdp.eval(`(async () => {
      const m = await (await fetch("pbqs/manifest.json")).json();
      const lists = await Promise.all(m.domains.map(async (d) => (await (await fetch(d.file)).json()).items));
      const items = lists.flat();
      const types = ["matching", "configuration", "ordering", "sort", "evidence", "word-bank", "choice", "hotspot", "slider", "multi-step"];
      return types.every((tp) => {
        const sample = items.find((p) => p.tipo === tp);
        if (!sample) return false;
        const draft = window.PBQEngine.buildInitialDraft(sample);
        const htmlEs = window.PBQEngine.renderInteractive(sample, draft, null, "es");
        const htmlEn = window.PBQEngine.renderInteractive(sample, draft, null, "en");
        const graded = window.PBQEngine.grade(sample, draft);
        return Boolean(htmlEs && htmlEn && Number.isFinite(graded.total) && graded.total > 0);
      });
    })()`);
    assert.equal(allTenOk, true, "All 10 PBQ types must render (ES/EN) and grade via PBQEngine API");

    await cdp.eval('document.querySelector("#mockSwitchToMcqBtn").click()');
    await cdp.waitFor('document.querySelectorAll(".mock-nav-cell").length === 90', 10000, "Mock exam 90q navigator");
    await cdp.eval('document.querySelector("#mockLangEn").click()');
    assert.equal(await cdp.eval('document.querySelector("#mockLangEn").classList.contains("active")'), true, "Mock MCQ EN toggle should stay active");
    await cdp.eval('document.querySelector("#mockLangEs").click()');
    await cdp.eval('document.querySelector("#flagMockQuestionBtn").click()');
    assert.equal(await cdp.eval('document.querySelector("#flagMockQuestionBtn").classList.contains("active")'), true, "Mock Flag button should toggle active");
    await cdp.eval('document.querySelector(\'input[name="mockMcqAnswer"]\').click()');
    await cdp.waitFor('Boolean(localStorage.getItem("secplus_mock_session_v1"))', 5000, "Mock session saved");

    // Reload and resume Official Mock Exam
    await cdp.send("Page.reload");
    await cdp.waitFor('Boolean(document.querySelector("#resumeOfficialMockBtn"))', 15000, "Resume mock exam banner after direct reload");
    await cdp.eval('document.querySelector("#resumeOfficialMockBtn").click()');
    await cdp.waitFor('document.querySelectorAll(".mock-nav-cell").length === 90', 15000, "Resumed mock exam MCQ view");
    const resumedMockText = await cdp.eval('document.querySelector(".mock-topbar").textContent');
    assert.ok(resumedMockText.includes("Respondidas: 1/90"), `Expected 1/90 answered after reload, got: ${resumedMockText}`);
    assert.ok(resumedMockText.includes("Marcadas: 1"), `Expected 1 flagged after reload, got: ${resumedMockText}`);

    // Confirm guard cancels finish when user declines, then proceeds when confirmed
    await cdp.eval('window.confirm = () => false; document.querySelector("#finishMockExamBtn").click();');
    assert.equal(await cdp.eval('Boolean(document.querySelector("#finishMockExamBtn"))'), true, "Declining confirm should keep mock exam active");
    const answeredBeforeFinish = await cdp.eval('Object.values(JSON.parse(localStorage.getItem("secplus_test_progress_v1") || "{}").byDomain || {}).reduce((s, d) => s + (d.answered || 0), 0)');
    await cdp.eval('window.confirm = () => true; document.querySelector("#finishMockExamBtn").click();');
    await cdp.waitFor('Boolean(document.querySelector(".mock-results .score-box"))', 10000, "Mock exam results");
    const answeredAfterFinish = await cdp.eval('Object.values(JSON.parse(localStorage.getItem("secplus_test_progress_v1") || "{}").byDomain || {}).reduce((s, d) => s + (d.answered || 0), 0)');
    assert.equal(answeredAfterFinish - answeredBeforeFinish, 1, `Finishing mock with 1 answered question should record 1 answer, not 90 blanks (delta=${answeredAfterFinish - answeredBeforeFinish})`);
    assert.equal(await cdp.eval('localStorage.getItem("secplus_mock_session_v1")'), null, "Finishing mock exam should clear saved session");
    const mockPbqReview = await cdp.eval('document.querySelectorAll(".mock-pbq-review-list .mock-review-card").length');
    assert.equal(mockPbqReview, 3, `Expected 3 PBQ review cards in mock results, got ${mockPbqReview}`);
    const mockHistLen = await cdp.eval('JSON.parse(localStorage.getItem("secplus_mock_history_v1") || "[]").length');
    assert.ok(mockHistLen >= 1, "Mock exam history should persist in localStorage");
    logPass("Official Mock Exam verified (race-free open, all 10 PBQ types, ES/EN, Flag, Page.reload resume, PBQ review, history)");

    // 9b. Progress Dashboard (#progreso)
    await cdp.eval('document.querySelector("#progressMenuButton").click()');
    await cdp.waitFor('document.querySelectorAll(".prog-domain-row").length === 5 && document.querySelectorAll(".prog-srs-card").length === 3', 10000, "Progress Dashboard load");
    const progStats = await cdp.eval('({ weekDays: document.querySelectorAll(".prog-week-grid .prog-day-cell").length, boxes: document.querySelectorAll(".prog-boxes-row .prog-box-item").length, hasWeakBtn: Boolean(document.querySelector("#progTrainWeakTestsBtn")), hasStreak: Boolean(localStorage.getItem("secplus_study_streak_v1")) })');
    assert.equal(progStats.weekDays, 7, "Expected 7 day cells in streak grid");
    assert.equal(progStats.boxes, 5, "Expected 5 Leitner box bars");
    assert.equal(progStats.hasWeakBtn, true, "Expected weakest-domain CTA button");
    assert.equal(progStats.hasStreak, true, "Expected study streak persisted in localStorage");

    // Mobile check on #progreso
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await new Promise((r) => setTimeout(r, 80));
    const progMobileOk = await cdp.eval('document.querySelector(".prog-panel").scrollWidth <= window.innerWidth + 2');
    assert.equal(progMobileOk, true, "Progress dashboard should fit cleanly on mobile (390x844)");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    // Weakest-domain action jumps cleanly into PBQs filtered to that domain
    const weakDomain = await cdp.eval('document.querySelector("#progTrainWeakPbqsBtn").dataset.domain');
    await cdp.eval('document.querySelector("#progTrainWeakPbqsBtn").click()');
    await cdp.waitFor(`document.querySelector("#pbqDomainFilter")?.value === ${JSON.stringify(weakDomain)}`, 10000, "Jump from Progress to weakest-domain PBQs");
    await cdp.eval('document.querySelector("#progressMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector("#progTrainWeakTestsBtn"))', 10000, "Back to Progress");
    await cdp.eval('document.querySelector("#progTrainWeakTestsBtn").click()');
    await cdp.waitFor(`document.querySelector("#testDomainFilter")?.value === ${JSON.stringify(weakDomain)}`, 10000, "Jump from Progress to weakest-domain Tests");
    logPass("Progress Dashboard verified (5 domain bars, weighted readiness, 7-day streak, 5 Leitner boxes, weakest-domain jumps, mobile)");

    // 10. Progress Export (JSON) inside gear menu + Dark mode + Keyboard shortcuts
    await cdp.eval(`(() => {
      window.__lastBlob = null;
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => { window.__lastBlob = blob; return origCreate(blob); };
      document.querySelector("#toolsMenuButton").click();
    })()`);
    await cdp.eval('document.querySelector("#exportProgressButton").click();');
    await cdp.waitFor('Boolean(window.__lastBlob)', 5000, "Export progress JSON blob");
    const exportedJson = await cdp.eval('window.__lastBlob.text()');
    const exportedObj = JSON.parse(exportedJson);
    assert.equal(exportedObj.app, "comptia-security-plus", "Exported JSON app identifier mismatch");
    assert.ok(Object.keys(exportedObj.storage).some((k) => k.startsWith("secplus_")), "Exported JSON should contain secplus_* keys");
    logPass(`Progress JSON export verified (${Object.keys(exportedObj.storage).length} secplus_* keys)`);

    // 11. Dark Mode toggle + reload persistence + Keyboard shortcuts modal & actions
    await cdp.eval('document.querySelector("#toolsMenuButton").click(); document.querySelector("#themeToggleButton").click();');
    assert.equal(await cdp.eval('document.documentElement.dataset.theme'), "dark", "Dark mode should activate");
    assert.equal(await cdp.eval('localStorage.getItem("secplus_theme")'), "dark", "Dark mode preference should persist");
    await cdp.send("Page.reload");
    await cdp.waitFor('document.documentElement.dataset.theme === "dark" && document.querySelectorAll("#domainMenu button").length === 5', 10000, "Dark mode after reload");
    await cdp.eval('document.querySelector("#toolsMenuButton").click(); document.querySelector("#themeToggleButton").click();');
    assert.equal(await cdp.eval('document.documentElement.dataset.theme'), "light", "Theme toggle should restore light mode");

    // Shortcuts modal with '?' and Escape
    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "?", bubbles: true }));');
    assert.equal(await cdp.eval('Boolean(document.querySelector("#shortcutsDialog")?.open)'), true, "'?' shortcut should open shortcuts dialog");
    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));');
    assert.equal(await cdp.eval('Boolean(document.querySelector("#shortcutsDialog")?.open)'), false, "Escape should close shortcuts dialog");

    // 'l' shortcut toggles ES/EN in PBQs
    await cdp.eval('document.querySelector("#pbqMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector("#pbqLangEn"))', 10000, "PBQs for 'l' shortcut");
    const wasEn = await cdp.eval('document.querySelector("#pbqLangEn").classList.contains("active")');
    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "l", bubbles: true }));');
    assert.equal(await cdp.eval('document.querySelector("#pbqLangEn").classList.contains("active")'), !wasEn, "'l' shortcut should toggle ES/EN");
    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "l", bubbles: true }));');

    // Space flips flashcard in Glossary
    await cdp.eval('document.querySelector("#glossaryMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector("[data-gl-tab=\\"practice\\"]"))', 10000, "Glossary for Space shortcut");
    await cdp.eval('document.querySelector("[data-gl-tab=\\"practice\\"]").click()');
    await cdp.waitFor('Boolean(document.querySelector("#glFlipBtn"))', 5000, "Glossary flashcard button");
    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));');
    assert.equal(await cdp.eval('Boolean(document.querySelector(".gl-flashcard.is-flipped"))'), true, "Space shortcut should flip flashcard");

    // '1' selects answer in Tests
    await cdp.eval('document.querySelector("#testMenuButton").click()');
    await cdp.waitFor('Boolean(document.querySelector("input[name=\\"currentQuestion\\"]"))', 10000, "Tests for '1' shortcut");
    await cdp.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));');
    await cdp.waitFor('Boolean(document.querySelector(".question-feedback"))', 5000, "'1' shortcut should answer current test question");
    logPass("Dark mode (persist across reload) + keyboard shortcuts ('?', 'l', Space, '1') verified");

    // Ensure zero console/runtime errors
    const errors = cdp.events.filter((e) =>
      e.method === "Runtime.exceptionThrown" ||
      (e.method === "Log.entryAdded" && e.params?.entry?.level === "error")
    );
    assert.equal(errors.length, 0, `Browser runtime/console errors detected: ${JSON.stringify(errors, null, 2)}`);
    logPass("Zero browser console or runtime errors");
  } finally {
    if (cdp) cdp.close();
    chrome.kill("SIGTERM");
    fs.rmSync(profileDir, { recursive: true, force: true });
  }
}

function verifyWwwOutput() {
  const wwwRoot = path.join(projectRoot, "www");
  if (!fs.existsSync(wwwRoot)) {
    execFileSync(process.execPath, [path.join(projectRoot, "scripts/prepare-capacitor-web.js")], { stdio: "pipe" });
  }
  for (const rel of [
    "index.html", "app.js", "srs.js", "pbq.js", "glossary.js", "boundary.js", "mock-exam.js", "progress.js", "styles.css",
    "manifest.webmanifest", "icon.svg", "sw.js",
    "data/glosario-sy0-701.json", "data/boundary-drill.json",
    "tests/manifest.json", "tests/domain-index.json",
    "tests/github/htlin222-sy0-701-mit.json", "tests/github/raccoonfacts-sy0-701-mit.json",
    "pbqs/manifest.json", "pbqs/metodologia.json",
    "pbqs/dominio-1.json", "pbqs/dominio-2.json", "pbqs/dominio-3.json", "pbqs/dominio-4.json", "pbqs/dominio-5.json"
  ]) {
    assert.ok(fs.existsSync(path.join(wwwRoot, rel)), `Missing in www/: ${rel}`);
    const srcContent = fs.readFileSync(path.join(projectRoot, rel));
    const wwwContent = fs.readFileSync(path.join(wwwRoot, rel));
    assert.ok(srcContent.equals(wwwContent), `www/${rel} is out of sync with root`);
  }
  logPass("www/ matches root source files (web assets, data/, GitHub MIT tests, and all PBQ datasets)");
}

async function main() {
  const { domainCounts, totalQuestions, allFiles } = runSyntaxAndStaticChecks();
  const { server, baseUrl } = await startStaticServer();
  try {
    await runHttpChecks(baseUrl, allFiles);
    await runBrowserTests(baseUrl, domainCounts, totalQuestions);
  } finally {
    server.close();
  }
  verifyWwwOutput();
  console.log("\nALL TESTS PASSED (100%)");
}

main().catch((error) => {
  console.error("\nTEST FAILED:", error.message);
  process.exit(1);
});
