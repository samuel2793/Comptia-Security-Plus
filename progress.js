(function () {
  "use strict";

  const DOMAIN_WEIGHTS = {
    "dominio-1": 12,
    "dominio-2": 22,
    "dominio-3": 18,
    "dominio-4": 28,
    "dominio-5": 20
  };

  let deps = null;
  let isActive = false;
  let metaCache = null;

  function esc(v) { return deps.escapeHtml(String(v ?? "")); }

  function readJsonStorage(key, fallback) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "null");
      return raw && typeof raw === "object" ? raw : fallback;
    } catch {
      return fallback;
    }
  }

  async function ensureMeta() {
    if (metaCache) return metaCache;
    const [pbqManifestRes, bdRes, glRes] = await Promise.all([
      fetch(deps.siteUrl("pbqs/manifest.json")),
      fetch(deps.siteUrl("data/boundary-drill.json")),
      fetch(deps.siteUrl("data/glosario-sy0-701.json"))
    ]);

    const pbqByDomain = {};
    const pbqDomainMap = {};
    let pbqTotal = 0;
    if (pbqManifestRes.ok) {
      const manifest = await pbqManifestRes.json();
      const loaded = await Promise.all(
        (manifest.domains || []).map(async (d) => {
          const r = await fetch(deps.siteUrl(d.file));
          if (!r.ok) return [];
          const data = await r.json();
          return data.items || [];
        })
      );
      loaded.flat().forEach((item) => {
        pbqTotal += 1;
        pbqByDomain[item.dominio] = (pbqByDomain[item.dominio] || 0) + 1;
        pbqDomainMap[item.id] = item.dominio;
      });
    }

    const bdByDomain = {};
    const bdDomainMap = {};
    let bdTotal = 0;
    if (bdRes.ok) {
      const bd = await bdRes.json();
      (bd.items || []).forEach((item) => {
        bdTotal += 1;
        bdByDomain[item.dominio] = (bdByDomain[item.dominio] || 0) + 1;
        bdDomainMap[item.id] = item.dominio;
      });
    }

    let glTotal = 0;
    let glPortsTotal = 0;
    if (glRes.ok) {
      const gl = await glRes.json();
      glTotal = Array.isArray(gl.terms) ? gl.terms.length : 0;
      glPortsTotal = Array.isArray(gl.ports) ? gl.ports.length : 0;
    }

    metaCache = { pbqByDomain, pbqDomainMap, pbqTotal, bdByDomain, bdDomainMap, bdTotal, glTotal, glPortsTotal };
    return metaCache;
  }

  function readinessLabel(score) {
    if (score >= 85) return { text: "Listo para examen", cls: "ready" };
    if (score >= 65) return { text: "Casi listo", cls: "good" };
    if (score >= 30) return { text: "En progreso", cls: "progress" };
    return { text: "Inicial", cls: "initial" };
  }

  function computeSnapshot(meta) {
    const testProg = readJsonStorage("secplus_test_progress_v1", { byDomain: {}, missed: {} });
    const pbqProg = readJsonStorage("secplus_pbq_progress_v1", {});
    const glProg = readJsonStorage("secplus_glossary_progress_v1", { mastered: {}, bestStreak: 0, srs: {} });
    const bdProg = readJsonStorage("secplus_boundary_progress_v1", {});
    const mockHistoryRaw = readJsonStorage("secplus_mock_history_v1", []);
    const mockHistory = Array.isArray(mockHistoryRaw) ? mockHistoryRaw : [];
    const streak = window.SecPlusSRS?.getStreakSummary?.() || {
      currentStreak: 0,
      bestStreak: 0,
      todayCount: 0,
      activeLast7Days: [],
      totalActions: 0
    };

    const srs = window.SecPlusSRS;
    const boxes = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    // Tests missed SRS
    const missedEntries = Object.values(testProg.missed || {});
    let missedDue = 0;
    missedEntries.forEach((entry) => {
      const b = srs ? srs.boxOf(entry) : 1;
      boxes[b] += 1;
      if (!srs || srs.isDue(entry)) missedDue += 1;
    });

    // Boundary SRS
    const bdValues = Object.values(bdProg || {});
    let bdDue = 0;
    bdValues.forEach((entry) => {
      const b = srs ? srs.boxOf(entry) : 1;
      boxes[b] += 1;
      if (!srs || srs.isDue(entry)) bdDue += 1;
    });

    // Glossary SRS
    const glSrsValues = Object.values(glProg.srs || {});
    let glDue = 0;
    glSrsValues.forEach((entry) => {
      const b = srs ? srs.boxOf(entry) : 1;
      boxes[b] += 1;
      if (!srs || srs.isDue(entry)) glDue += 1;
    });

    // Domain metrics
    const domainRows = deps.DOMAINS.map((dom) => {
      const weight = DOMAIN_WEIGHTS[dom.id] || 20;

      // Test accuracy
      const td = testProg.byDomain?.[dom.id];
      const testAnswered = Number(td?.answered) || 0;
      const testCorrect = Number(td?.correct) || 0;
      const testPct = testAnswered > 0 ? Math.round((testCorrect / testAnswered) * 100) : null;

      // PBQ average score
      const pbqIds = Object.keys(pbqProg).filter((id) => meta.pbqDomainMap[id] === dom.id);
      const pbqTotalInDom = meta.pbqByDomain[dom.id] || 0;
      const pbqAvg = pbqIds.length > 0
        ? Math.round(pbqIds.reduce((sum, id) => sum + (Number(pbqProg[id]?.score) || 0), 0) / pbqIds.length)
        : null;

      // Boundary mastery
      const bdIds = Object.keys(bdProg).filter((id) => meta.bdDomainMap[id] === dom.id);
      const bdMastered = bdIds.filter((id) => bdProg[id]?.status === "mastered").length;
      const bdTotalInDom = meta.bdByDomain[dom.id] || 0;
      const bdPct = bdIds.length > 0 ? Math.round((bdMastered / bdIds.length) * 100) : null;

      // Mock exam average
      const mockPercents = [];
      mockHistory.forEach((h) => {
        const found = (h.byDomain || []).find((d) => d.id === dom.id);
        if (found && Number(found.total) > 0) mockPercents.push(Number(found.percent) || 0);
      });
      const mockAvg = mockPercents.length > 0
        ? Math.round(mockPercents.reduce((s, x) => s + x, 0) / mockPercents.length)
        : null;

      const available = [testPct, pbqAvg, bdPct, mockAvg].filter((x) => x !== null);
      const score = available.length > 0
        ? Math.round(available.reduce((s, x) => s + x, 0) / available.length)
        : 0;

      return {
        id: dom.id,
        number: dom.number,
        title: dom.title,
        weight,
        score,
        hasData: available.length > 0,
        testAnswered,
        testPct,
        pbqAttempted: pbqIds.length,
        pbqTotalInDom,
        pbqAvg,
        bdAttempted: bdIds.length,
        bdMastered,
        bdTotalInDom,
        bdPct,
        mockAvg
      };
    });

    const overallWeighted = Math.round(
      domainRows.reduce((sum, r) => sum + r.score * (r.weight / 100), 0)
    );
    const anyData = domainRows.some((r) => r.hasData);

    // Weakest domain (if none attempted yet, suggest D4 due to 28% weight)
    let weakest = domainRows.find((r) => r.id === "dominio-4") || domainRows[0];
    if (anyData) {
      weakest = [...domainRows].sort((a, b) => {
        if (a.score !== b.score) return a.score - b.score;
        return b.weight - a.weight;
      })[0];
    }

    const totalPbqSolved = Object.values(pbqProg).filter((p) => p?.status === "correct").length;
    const totalGlMastered = Object.keys(glProg.mastered || {}).length;
    const totalBdMastered = Object.values(bdProg).filter((p) => p?.status === "mastered").length;
    const totalTestAnswered = Object.values(testProg.byDomain || {}).reduce((s, d) => s + (Number(d?.answered) || 0), 0);
    const lastMock = mockHistory[0] || null;

    return {
      domainRows,
      overallWeighted,
      readiness: readinessLabel(overallWeighted),
      weakest,
      anyData,
      streak,
      boxes,
      srsDue: {
        tests: missedDue,
        testsTotal: missedEntries.length,
        boundary: bdDue,
        boundaryTotal: bdValues.length,
        glossary: glDue,
        glossaryTotal: glSrsValues.length
      },
      totals: {
        testAnswered: totalTestAnswered,
        pbqSolved: totalPbqSolved,
        pbqTotal: meta.pbqTotal,
        glMastered: totalGlMastered,
        glTotal: meta.glTotal + meta.glPortsTotal,
        bdMastered: totalBdMastered,
        bdTotal: meta.bdTotal,
        mockCount: mockHistory.length,
        lastMock
      }
    };
  }

  function render(meta) {
    if (!isActive || !deps) return;
    const snap = computeSnapshot(meta);
    const totalBoxItems = Object.values(snap.boxes).reduce((a, b) => a + b, 0);
    const totalDueToday = snap.srsDue.tests + snap.srsDue.boundary + snap.srsDue.glossary;

    deps.content.innerHTML = `
      <div class="prog-panel">
        <header class="pbq-topbar">
          <div class="pbq-heading">
            <span class="test-kicker">CompTIA Security+ (SY0-701)</span>
            <h1>Mi progreso y preparación</h1>
            <p>Vista unificada de tu nivel ponderado según los pesos oficiales del examen, tus cajas de repetición espaciada (Leitner SRS) y acciones directas para reforzar tu dominio más flojo.</p>
          </div>
          <div class="pbq-topbar-actions">
            <button type="button" id="progLaunchMockBtn" class="pbq-btn-primary">Simulacro oficial (90q)</button>
          </div>
        </header>

        <section class="prog-hero-grid">
          <article class="prog-readiness-card">
            <span class="prog-card-kicker">Preparación global ponderada</span>
            <div class="prog-readiness-row">
              <span class="prog-readiness-score">${snap.overallWeighted}%</span>
              <span class="prog-readiness-badge ${snap.readiness.cls}">${esc(snap.readiness.text)}</span>
            </div>
            <div class="prog-bar-track" aria-hidden="true">
              <div class="prog-bar-fill is-overall" style="width: ${snap.overallWeighted}%"></div>
            </div>
            <p class="prog-card-note">
              ${snap.totals.lastMock
                ? `Último simulacro: ${Number(snap.totals.lastMock.scaledScore) || 0}/900 (${Number(snap.totals.lastMock.percent) || 0}% · ${snap.totals.lastMock.passed ? "Apto" : "No apto"}).`
                : "Aún no has completado ningún simulacro oficial de 90 preguntas."}
            </p>
          </article>

          <article class="prog-streak-card">
            <span class="prog-card-kicker">Racha de estudio</span>
            <div class="prog-streak-stats">
              <div>
                <span class="prog-streak-val">${snap.streak.currentStreak}</span>
                <span class="prog-streak-lbl">días seguidos</span>
              </div>
              <div>
                <span class="prog-streak-val">${snap.streak.bestStreak}</span>
                <span class="prog-streak-lbl">récord</span>
              </div>
              <div>
                <span class="prog-streak-val">${snap.streak.todayCount}</span>
                <span class="prog-streak-lbl">acciones hoy</span>
              </div>
            </div>
            <div class="prog-week-grid" aria-label="Últimos 7 días de estudio">
              ${snap.streak.activeLast7Days.map((d) => `
                <div class="prog-day-cell${d.active ? " is-active" : ""}${d.isToday ? " is-today" : ""}" title="${esc(d.date)}: ${d.count}">
                  <span class="prog-day-dot"></span>
                  <span class="prog-day-lbl">${esc(d.label)}</span>
                </div>
              `).join("")}
            </div>
          </article>
        </section>

        <section class="test-dashboard">
          <div class="test-stat test-stat-emphasis">
            <span class="test-stat-value">${snap.totals.testAnswered}</span>
            <span class="test-stat-label">Preguntas respondidas</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${snap.totals.pbqSolved}/${snap.totals.pbqTotal}</span>
            <span class="test-stat-label">PBQs al 100%</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${snap.totals.bdMastered}/${snap.totals.bdTotal}</span>
            <span class="test-stat-label">Trampas dominadas</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${snap.totals.glMastered}</span>
            <span class="test-stat-label">Acrónimos / puertos</span>
          </div>
        </section>

        <section class="prog-weak-cta">
          <div>
            <span class="prog-card-kicker">${snap.anyData ? "Tu dominio más flojo" : "Sugerencia para empezar (mayor peso en examen)"}</span>
            <h2>${esc(snap.weakest.number)}: ${esc(snap.weakest.title)}</h2>
            <p>Peso oficial: <strong>${snap.weakest.weight}%</strong> · Nivel actual: <strong>${snap.weakest.score}%</strong></p>
          </div>
          <div class="prog-weak-actions">
            <button type="button" id="progTrainWeakTestsBtn" class="pbq-btn-primary" data-domain="${esc(snap.weakest.id)}">Tests ${esc(snap.weakest.number)}</button>
            <button type="button" id="progTrainWeakPbqsBtn" class="pbq-btn-secondary" data-domain="${esc(snap.weakest.id)}">PBQs ${esc(snap.weakest.number)}</button>
            <button type="button" id="progTrainWeakBoundaryBtn" class="pbq-btn-secondary" data-domain="${esc(snap.weakest.id)}">Trampas ${esc(snap.weakest.number)}</button>
          </div>
        </section>

        <section class="prog-section">
          <h2>Rendimiento por dominio oficial SY0-701</h2>
          <div class="prog-domain-list">
            ${snap.domainRows.map((r) => `
              <article class="prog-domain-row${r.id === snap.weakest.id ? " is-weakest" : ""}">
                <div class="prog-domain-head">
                  <div>
                    <strong>${esc(r.number)}: ${esc(r.title)}</strong>
                    <span class="prog-weight-chip">Peso ${r.weight}%</span>
                    ${r.id === snap.weakest.id ? '<span class="prog-weak-chip">Prioritario</span>' : ""}
                  </div>
                  <span class="prog-domain-score">${r.hasData ? `${r.score}%` : "Sin datos"}</span>
                </div>
                <div class="prog-bar-track" aria-hidden="true">
                  <div class="prog-bar-fill${r.score >= 75 ? " is-strong" : r.score >= 50 ? " is-mid" : " is-low"}" style="width: ${r.score}%"></div>
                </div>
                <div class="prog-domain-meta">
                  <span>Tests: <strong>${r.testPct !== null ? `${r.testPct}% (${r.testAnswered})` : "—"}</strong></span>
                  <span>PBQs: <strong>${r.pbqAvg !== null ? `${r.pbqAvg}% (${r.pbqAttempted}/${r.pbqTotalInDom})` : `0/${r.pbqTotalInDom}`}</strong></span>
                  <span>Trampas: <strong>${r.bdPct !== null ? `${r.bdPct}% (${r.bdMastered}/${r.bdTotalInDom})` : `0/${r.bdTotalInDom}`}</strong></span>
                  <span>Simulacros: <strong>${r.mockAvg !== null ? `${r.mockAvg}%` : "—"}</strong></span>
                </div>
              </article>
            `).join("")}
          </div>
        </section>

        <section class="prog-section">
          <div class="prog-section-head">
            <h2>Repaso espaciado hoy (Leitner SRS)</h2>
            <span class="prog-due-badge">${totalDueToday} pendientes hoy</span>
          </div>
          <div class="prog-srs-grid">
            <article class="prog-srs-card">
              <strong>Fallos de Tests</strong>
              <p class="prog-srs-num">${snap.srsDue.tests} <span>hoy / ${snap.srsDue.testsTotal}</span></p>
              <button type="button" id="progSrsTestsBtn" class="pbq-btn-secondary"${snap.srsDue.testsTotal === 0 ? " disabled" : ""}>Repasar fallos</button>
            </article>
            <article class="prog-srs-card">
              <strong>Trampas / Límites</strong>
              <p class="prog-srs-num">${snap.srsDue.boundary} <span>hoy / ${snap.srsDue.boundaryTotal} repasados</span></p>
              <button type="button" id="progSrsBoundaryBtn" class="pbq-btn-secondary">Entrenar SRS</button>
            </article>
            <article class="prog-srs-card">
              <strong>Glosario / Puertos</strong>
              <p class="prog-srs-num">${snap.srsDue.glossary} <span>hoy / ${snap.srsDue.glossaryTotal} en cajas</span></p>
              <button type="button" id="progSrsGlossaryBtn" class="pbq-btn-secondary">Practicar SRS</button>
            </article>
          </div>
          <div class="prog-boxes-row" aria-label="Distribución de cajas Leitner">
            ${[1, 2, 3, 4, 5].map((b) => {
              const cnt = snap.boxes[b];
              const pct = totalBoxItems > 0 ? Math.round((cnt / totalBoxItems) * 100) : 0;
              return `
                <div class="prog-box-item">
                  <span class="prog-box-lbl">Caja ${b}</span>
                  <div class="prog-bar-track"><div class="prog-bar-fill is-box-${b}" style="width: ${pct}%"></div></div>
                  <span class="prog-box-val">${cnt}</span>
                </div>
              `;
            }).join("")}
          </div>
        </section>
      </div>
    `;

    bindEvents(snap);
  }

  function bindEvents(snap) {
    const mount = deps.content;
    mount.querySelector("#progLaunchMockBtn")?.addEventListener("click", () => {
      deps.openMockExam?.();
    });
    mount.querySelector("#progTrainWeakTestsBtn")?.addEventListener("click", () => {
      deps.openTestsForDomain?.(snap.weakest.id);
    });
    mount.querySelector("#progTrainWeakPbqsBtn")?.addEventListener("click", () => {
      deps.openPbqsForDomain?.(snap.weakest.id);
    });
    mount.querySelector("#progTrainWeakBoundaryBtn")?.addEventListener("click", () => {
      deps.openBoundaryForDomain?.(snap.weakest.id);
    });
    mount.querySelector("#progSrsTestsBtn")?.addEventListener("click", () => {
      deps.openMissedTests?.();
    });
    mount.querySelector("#progSrsBoundaryBtn")?.addEventListener("click", () => {
      deps.openBoundaryDue?.();
    });
    mount.querySelector("#progSrsGlossaryBtn")?.addEventListener("click", () => {
      deps.openGlossaryDue?.();
    });
  }

  window.ProgressEngine = {
    init(sharedDeps) {
      deps = sharedDeps;
    },
    async open() {
      isActive = true;
      deps.content.innerHTML = '<div class="loading-state">Calculando tu progreso...</div>';
      try {
        const meta = await ensureMeta();
        if (!isActive) return;
        render(meta);
      } catch (err) {
        if (!isActive) return;
        deps.content.innerHTML = `<div class="error-state">${esc(err.message)}</div>`;
      }
    },
    close() {
      isActive = false;
    },
    isOpen() {
      return isActive;
    },
    refreshStorage() {
      if (isActive && metaCache) render(metaCache);
    }
  };
})();
