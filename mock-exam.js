(function () {
  "use strict";

  const STORAGE_HISTORY_KEY = "secplus_mock_history_v1";
  const STORAGE_SESSION_KEY = "secplus_mock_session_v1";
  const STORAGE_LANG_KEY = "secplus_mock_lang";
  const WEIGHTS = {
    "dominio-1": 11, // 12%
    "dominio-2": 20, // 22%
    "dominio-3": 16, // 18%
    "dominio-4": 25, // 28%
    "dominio-5": 18  // 20%
  }; // Total = 90 questions

  let deps = null;
  let timerId = null;
  let currentRun = null;
  let currentMount = null;
  let navFilter = "all"; // "all" | "flagged" | "unanswered"
  let tickCount = 0;

  function readLang() {
    try { return localStorage.getItem(STORAGE_LANG_KEY) === "en" ? "en" : "es"; } catch { return "es"; }
  }

  function writeLang(v) {
    try { localStorage.setItem(STORAGE_LANG_KEY, v); } catch {}
  }

  function readHistory() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_HISTORY_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function writeHistory(list) {
    try { localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(list.slice(0, 30))); } catch {}
  }

  function readSession() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_SESSION_KEY) || "null");
      if (!raw || typeof raw !== "object" || !Array.isArray(raw.questionRefs) || !raw.questionRefs.length) {
        return null;
      }
      if (!Number.isFinite(raw.remainingMs) || raw.remainingMs <= 0) return null;
      return raw;
    } catch {
      return null;
    }
  }

  function writeSession(run) {
    if (!run) return;
    const payload = {
      version: 1,
      savedAt: new Date().toISOString(),
      sourceMode: run.sourceMode,
      sourceLabel: run.sourceLabel,
      questionRefs: run.questions.map((q) => ({ batteryId: q.batteryId, questionIndex: q.questionIndex })),
      pbqIds: run.pbqs.map((p) => p.id),
      pbqAnswers: run.pbqAnswers,
      pbqIdx: run.pbqIdx,
      phase: run.phase,
      mcqIdx: run.mcqIdx,
      answers: run.answers,
      flagged: [...run.flagged],
      lang: run.lang || "es",
      remainingMs: Math.max(1000, run.endsAt - Date.now())
    };
    try { localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(payload)); } catch {}
  }

  function clearSession() {
    try { localStorage.removeItem(STORAGE_SESSION_KEY); } catch {}
  }

  function esc(v) { return deps.escapeHtml(String(v ?? "")); }

  function stopTimer() {
    if (timerId) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function shuffle(items) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatTime(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  async function loadAllPbqs() {
    const mRes = await fetch(deps.siteUrl("pbqs/manifest.json"));
    if (!mRes.ok) return [];
    const manifest = await mRes.json();
    const groups = await Promise.all(
      manifest.domains.map(async (d) => {
        const res = await fetch(deps.siteUrl(d.file));
        if (!res.ok) return [];
        const data = await res.json();
        return data.items || [];
      })
    );
    return groups.flat();
  }

  function pickWeightedQuestions(batteries, sourceMode) {
    let poolBatteries = batteries;
    if (sourceMode === "udemy") {
      poolBatteries = batteries.filter((b) => b.origen === "udemy" && !b.isLegacy601);
    } else if (sourceMode === "github") {
      poolBatteries = batteries.filter((b) => b.origen === "github");
    } else {
      poolBatteries = batteries.filter((b) => !b.isLegacy601);
    }

    const byDomain = {
      "dominio-1": [],
      "dominio-2": [],
      "dominio-3": [],
      "dominio-4": [],
      "dominio-5": []
    };
    poolBatteries.forEach((b) => {
      b.preguntas.forEach((q, idx) => {
        if (byDomain[q.dominio]) {
          byDomain[q.dominio].push({ ...q, batteryId: b.id, questionIndex: idx });
        }
      });
    });

    const chosen = [];
    for (const [domId, quota] of Object.entries(WEIGHTS)) {
      const shuffled = shuffle(byDomain[domId]);
      chosen.push(...shuffled.slice(0, quota));
    }

    // Backfill if any source has fewer than 90 in a domain
    if (chosen.length < 90) {
      const usedSet = new Set(chosen.map((q) => `${q.batteryId}#${q.questionIndex}`));
      const extras = shuffle(
        poolBatteries.flatMap((b) =>
          b.preguntas.map((q, idx) => ({ ...q, batteryId: b.id, questionIndex: idx }))
        ).filter((q) => !usedSet.has(`${q.batteryId}#${q.questionIndex}`))
      );
      chosen.push(...extras.slice(0, 90 - chosen.length));
    }

    return shuffle(chosen).slice(0, 90);
  }

  function answerIndex(q) {
    const ans = q.respuesta ?? q.correcta;
    if (Number.isInteger(ans)) return ans;
    if (typeof ans === "string") return q.opciones.indexOf(ans);
    return -1;
  }

  function renderIntro(mount) {
    stopTimer();
    currentRun = null;
    currentMount = mount;
    const history = readHistory();
    const pendingSession = readSession();
    const resumeBannerHtml = pendingSession ? `
      <div class="mock-resume-banner" role="status">
        <div>
          <strong>Simulacro en curso guardado</strong>
          <p class="mock-resume-meta">
            ${esc(pendingSession.sourceLabel || "Combinado")} ·
            Respondidas: ${Object.keys(pendingSession.answers || {}).length}/${pendingSession.questionRefs.length} ·
            Marcadas: ${(pendingSession.flagged || []).length} ·
            Tiempo restante: ${formatTime(pendingSession.remainingMs)}
          </p>
        </div>
        <div class="mock-resume-actions">
          <button id="resumeOfficialMockBtn" class="pbq-btn-primary" type="button">Reanudar simulacro</button>
          <button id="discardOfficialMockBtn" class="pbq-btn-secondary" type="button">Descartar intento</button>
        </div>
      </div>
    ` : "";

    mount.innerHTML = `
      <article class="mock-intro markdown">
        <h1>Simulacro oficial CompTIA Security+ (SY0-701)</h1>
        ${resumeBannerHtml}
        <blockquote>90 preguntas ponderadas según los pesos oficiales del examen y cronómetro de 90 minutos. Puedes añadir entre 3 y 5 PBQs al principio y marcar preguntas para revisar (Flag) antes de entregar.</blockquote>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Dominio</th><th>Peso oficial</th><th>Preguntas en este simulacro</th></tr></thead>
            <tbody>
              <tr><td>1. Conceptos generales de seguridad</td><td>12%</td><td>11</td></tr>
              <tr><td>2. Amenazas, vulnerabilidades y mitigaciones</td><td>22%</td><td>20</td></tr>
              <tr><td>3. Arquitectura de seguridad</td><td>18%</td><td>16</td></tr>
              <tr><td>4. Operaciones de seguridad</td><td>28%</td><td>25</td></tr>
              <tr><td>5. Gestión y supervisión del programa</td><td>20%</td><td>18</td></tr>
            </tbody>
          </table>
        </div>
        <div class="mock-setup-grid">
          <label class="field-label">
            Origen de las preguntas
            <select id="mockSourceSelect" class="pbq-filter-select">
              <option value="combined">Combinado (Udemy SY0-701 + GitHub MIT)</option>
              <option value="udemy">Solo Udemy (SY0-701)</option>
              <option value="github">Solo GitHub (MIT)</option>
            </select>
          </label>
          <label class="field-label">
            PBQs al inicio
            <select id="mockPbqCount" class="pbq-filter-select">
              <option value="0">Sin PBQs (solo 90 preguntas)</option>
              <option value="3" selected>3 PBQs + 90 preguntas</option>
              <option value="4">4 PBQs + 90 preguntas</option>
              <option value="5">5 PBQs + 90 preguntas</option>
            </select>
          </label>
        </div>
        <p class="mock-start-row">
          <button id="startOfficialMockButton" class="pbq-btn-primary" type="button">Comenzar simulacro (90 min)</button>
        </p>
        <p class="test-official-note">Escala orientativa 100–900 (umbral oficial: 750/900). No replica la ponderación psicométrica interna de CompTIA.</p>
        ${history.length ? `
          <h2>Historial de simulacros (${history.length})</h2>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Origen</th><th>Resultado</th><th>Escala est.</th><th>PBQs</th><th>Estado</th></tr></thead>
              <tbody>
                ${history.slice(0, 10).map((h) => {
                  const correct = Number(h.correct) || 0;
                  const total = Number(h.total) || 0;
                  const percent = Number(h.percent) || 0;
                  const scaledScore = Number(h.scaledScore) || 0;
                  const pbqEarned = Number(h.pbqEarned) || 0;
                  const pbqTotal = Number(h.pbqTotal) || 0;
                  return `
                  <tr>
                    <td>${esc(new Date(h.date).toLocaleString("es-ES"))}</td>
                    <td>${esc(h.sourceLabel)}</td>
                    <td>${correct}/${total} (${percent}%)</td>
                    <td>${scaledScore}/900</td>
                    <td>${pbqTotal ? `${pbqEarned}/${pbqTotal}` : "—"}</td>
                    <td>${h.passed ? "Apto" : "No apto"}</td>
                  </tr>
                `;
                }).join("")}
              </tbody>
            </table>
          </div>
        ` : ""}
      </article>
    `;

    mount.querySelector("#discardOfficialMockBtn")?.addEventListener("click", () => {
      clearSession();
      renderIntro(mount);
    });

    mount.querySelector("#resumeOfficialMockBtn")?.addEventListener("click", async () => {
      const btn = mount.querySelector("#resumeOfficialMockBtn");
      const saved = readSession();
      if (!saved) {
        renderIntro(mount);
        return;
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Reanudando...";
      }
      try {
        const batteries = await deps.loadTestBatteries();
        const qMap = new Map();
        batteries.forEach((b) => {
          b.preguntas.forEach((q, idx) => {
            qMap.set(`${b.id}#${idx}`, { ...q, batteryId: b.id, questionIndex: idx });
          });
        });
        const questions = saved.questionRefs
          .map((ref) => qMap.get(`${ref.batteryId}#${ref.questionIndex}`))
          .filter(Boolean);
        if (!questions.length) {
          clearSession();
          renderIntro(mount);
          return;
        }
        let pbqs = [];
        if (Array.isArray(saved.pbqIds) && saved.pbqIds.length) {
          const allPbqs = await loadAllPbqs();
          const pbqMap = new Map(allPbqs.map((p) => [p.id, p]));
          pbqs = saved.pbqIds.map((id) => pbqMap.get(id)).filter(Boolean);
        }
        currentRun = {
          mount,
          sourceMode: saved.sourceMode || "combined",
          sourceLabel: saved.sourceLabel || "Combinado",
          questions,
          pbqs,
          pbqAnswers: saved.pbqAnswers && typeof saved.pbqAnswers === "object" ? saved.pbqAnswers : {},
          pbqIdx: Math.min(Math.max(0, Number(saved.pbqIdx) || 0), Math.max(0, pbqs.length - 1)),
          phase: saved.phase === "pbq" && pbqs.length ? "pbq" : "mcq",
          mcqIdx: Math.min(Math.max(0, Number(saved.mcqIdx) || 0), questions.length - 1),
          answers: saved.answers && typeof saved.answers === "object" ? saved.answers : {},
          flagged: new Set(Array.isArray(saved.flagged) ? saved.flagged : []),
          lang: saved.lang === "en" ? "en" : readLang(),
          endsAt: Date.now() + Math.max(1000, Number(saved.remainingMs) || 1000)
        };
        navFilter = "all";
        startTimerLoop();
        renderActive();
      } catch (err) {
        mount.innerHTML = `<div class="error-state">${esc(err.message)}</div>`;
      }
    });

    mount.querySelector("#startOfficialMockButton")?.addEventListener("click", async () => {
      const btn = mount.querySelector("#startOfficialMockButton");
      const sourceMode = mount.querySelector("#mockSourceSelect")?.value || "combined";
      const pbqCount = Number(mount.querySelector("#mockPbqCount")?.value || 0);
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Preparando examen...";
      }
      try {
        clearSession();
        const batteries = await deps.loadTestBatteries();
        const questions = pickWeightedQuestions(batteries, sourceMode);
        let pbqs = [];
        if (pbqCount > 0) {
          const pool = await loadAllPbqs();
          // Select across ALL 10 PBQ types, favoring distinct exam-style types first
          const byType = new Map();
          shuffle(pool).forEach((p) => {
            if (!byType.has(p.tipo)) byType.set(p.tipo, []);
            byType.get(p.tipo).push(p);
          });
          const typeOrder = shuffle([...byType.keys()]);
          const chosenIds = new Set();
          for (const tp of typeOrder) {
            if (pbqs.length >= pbqCount) break;
            const pick = byType.get(tp)[0];
            if (pick && !chosenIds.has(pick.id)) {
              pbqs.push(pick);
              chosenIds.add(pick.id);
            }
          }
          if (pbqs.length < pbqCount) {
            for (const p of shuffle(pool)) {
              if (pbqs.length >= pbqCount) break;
              if (!chosenIds.has(p.id)) {
                pbqs.push(p);
                chosenIds.add(p.id);
              }
            }
          }
        }
        startExam(mount, questions, pbqs, sourceMode);
      } catch (err) {
        mount.innerHTML = `<div class="error-state">${esc(err.message)}</div>`;
      }
    });
  }

  function startTimerLoop() {
    stopTimer();
    tickCount = 0;
    timerId = window.setInterval(() => {
      if (!currentRun) return stopTimer();
      if (Date.now() >= currentRun.endsAt) {
        finishExam(true);
        return;
      }
      tickCount += 1;
      if (tickCount % 15 === 0) writeSession(currentRun);
      const el = document.querySelector("#officialMockTimer");
      if (el) el.textContent = formatTime(currentRun.endsAt - Date.now());
    }, 1000);
  }

  function startExam(mount, questions, pbqs, sourceMode) {
    const sourceLabels = {
      combined: "Combinado",
      udemy: "Udemy SY0-701",
      github: "GitHub MIT"
    };
    const pbqAnswers = {};
    pbqs.forEach((p) => {
      if (window.PBQEngine?.buildInitialDraft) {
        pbqAnswers[p.id] = window.PBQEngine.buildInitialDraft(p);
      } else {
        pbqAnswers[p.id] = {};
      }
    });

    currentRun = {
      mount,
      sourceMode,
      sourceLabel: sourceLabels[sourceMode] || sourceMode,
      questions,
      pbqs,
      pbqAnswers,
      pbqIdx: 0,
      phase: pbqs.length ? "pbq" : "mcq", // "pbq" | "mcq"
      mcqIdx: 0,
      answers: {}, // index -> optionIndex
      flagged: new Set(),
      lang: readLang(),
      endsAt: Date.now() + 90 * 60 * 1000
    };
    navFilter = "all";
    writeSession(currentRun);
    startTimerLoop();
    renderActive();
  }

  function mockLangSwitchHtml(activeLang) {
    return `
      <span class="pbq-lang-switch mock-lang-switch" role="group" aria-label="Idioma del simulacro">
        <button type="button" id="mockLangEs" class="pbq-lang-btn${activeLang === "es" ? " active" : ""}" data-mock-lang="es">ES</button>
        <button type="button" id="mockLangEn" class="pbq-lang-btn${activeLang === "en" ? " active" : ""}" data-mock-lang="en">EN</button>
      </span>
    `;
  }

  function bindLangSwitch(r) {
    r.mount.querySelectorAll("[data-mock-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.mockLang === "en" ? "en" : "es";
        if (next === r.lang) return;
        r.lang = next;
        writeLang(next);
        writeSession(r);
        renderActive();
      });
    });
  }

  function gradePbq(p, ans) {
    if (window.PBQEngine?.grade) {
      return window.PBQEngine.grade(p, ans);
    }
    return { earned: 0, total: 0, pct: 0 };
  }

  function renderPbqPhase() {
    const r = currentRun;
    const p = r.pbqs[r.pbqIdx];
    const pbqLang = r.lang === "en" ? "en" : "es";
    if (!r.pbqAnswers[p.id] && window.PBQEngine?.buildInitialDraft) {
      r.pbqAnswers[p.id] = window.PBQEngine.buildInitialDraft(p);
    }
    const ans = r.pbqAnswers[p.id];
    const txt = window.PBQEngine?.localize
      ? window.PBQEngine.localize(p, pbqLang)
      : (pbqLang === "en" ? p.en : (p.es || p.en));
    const typeLbl = window.PBQEngine?.typeLabel ? window.PBQEngine.typeLabel(p.tipo, pbqLang) : p.tipo;
    const body = window.PBQEngine?.renderInteractive
      ? window.PBQEngine.renderInteractive(p, ans, null, pbqLang)
      : "";

    r.mount.innerHTML = `
      <section class="mock-stage">
        <div class="mock-topbar">
          <span class="test-badge">PBQ ${r.pbqIdx + 1}/${r.pbqs.length}</span>
          <span class="test-badge">${esc(typeLbl)}</span>
          <span id="officialMockTimer" class="test-badge">${formatTime(r.endsAt - Date.now())}</span>
          ${mockLangSwitchHtml(pbqLang)}
          <button type="button" id="mockSwitchToMcqBtn" class="pbq-btn-secondary">Ir a preguntas tipo test (${r.questions.length})</button>
          <button type="button" id="finishMockExamBtn" class="pbq-btn-primary">Finalizar y entregar</button>
        </div>
        <article class="pbq-card">
          <h2 class="pbq-card-title">${esc(txt.title)}</h2>
          <p class="pbq-card-prompt">${esc(txt.prompt)}</p>
          ${txt.context ? `<pre class="pbq-card-context">${esc(txt.context)}</pre>` : ""}
          <div class="pbq-interactive-area">${body}</div>
          <footer class="pbq-card-actions">
            <button type="button" id="mockPbqPrevBtn" class="pbq-btn-secondary"${r.pbqIdx === 0 ? " disabled" : ""}>← PBQ anterior</button>
            ${r.pbqIdx + 1 < r.pbqs.length
              ? `<button type="button" id="mockPbqNextBtn" class="pbq-btn-primary">Siguiente PBQ →</button>`
              : `<button type="button" id="mockStartMcqBtn" class="pbq-btn-primary">Continuar al test (90 preguntas) →</button>`}
          </footer>
        </article>
      </section>
    `;

    bindLangSwitch(r);
    if (window.PBQEngine?.bindInteractive) {
      window.PBQEngine.bindInteractive(r.mount, p, ans, (needsRerender) => {
        writeSession(r);
        if (needsRerender) renderActive();
      }, false);
    }
    r.mount.querySelector("#mockPbqPrevBtn")?.addEventListener("click", () => { r.pbqIdx -= 1; writeSession(r); renderActive(); });
    r.mount.querySelector("#mockPbqNextBtn")?.addEventListener("click", () => { r.pbqIdx += 1; writeSession(r); renderActive(); });
    r.mount.querySelector("#mockStartMcqBtn")?.addEventListener("click", () => { r.phase = "mcq"; writeSession(r); renderActive(); });
    r.mount.querySelector("#mockSwitchToMcqBtn")?.addEventListener("click", () => { r.phase = "mcq"; writeSession(r); renderActive(); });
    r.mount.querySelector("#finishMockExamBtn")?.addEventListener("click", () => finishExam(false));
  }

  function renderMcqPhase() {
    const r = currentRun;
    const q = r.questions[r.mcqIdx];
    const picked = r.answers[r.mcqIdx];
    const isFlagged = r.flagged.has(r.mcqIdx);
    const activeLang = r.lang === "en" ? "en" : "es";
    const hasEn = Boolean(q.en?.pregunta && Array.isArray(q.en?.opciones));
    const useEn = activeLang === "en" && hasEn;
    const qText = useEn ? q.en.pregunta : q.pregunta;
    const qOptions = useEn ? q.en.opciones : q.opciones;
    const answeredCount = Object.keys(r.answers).length;
    const navItems = r.questions.map((_, i) => ({
      i,
      answered: r.answers[i] !== undefined,
      flagged: r.flagged.has(i)
    })).filter((it) => {
      if (navFilter === "flagged") return it.flagged;
      if (navFilter === "unanswered") return !it.answered;
      return true;
    });

    r.mount.innerHTML = `
      <section class="mock-stage">
        <div class="mock-topbar">
          <span class="test-badge">Pregunta ${r.mcqIdx + 1}/${r.questions.length}</span>
          <span class="test-badge">Respondidas: ${answeredCount}/${r.questions.length}</span>
          <span class="test-badge mock-flag-count">Marcadas: ${r.flagged.size}</span>
          <span id="officialMockTimer" class="test-badge">${formatTime(r.endsAt - Date.now())}</span>
          ${mockLangSwitchHtml(activeLang)}
          ${r.pbqs.length ? `<button type="button" id="mockBackToPbqsBtn" class="pbq-btn-secondary">PBQs (${r.pbqs.length})</button>` : ""}
          <button type="button" id="finishMockExamBtn" class="pbq-btn-primary">Finalizar y entregar</button>
        </div>

        <div class="mock-layout">
          <article class="question-card">
            <div class="question-eyebrow">
              <span class="question-chip">${esc(q.dominio.replace("dominio-", "Dominio "))}</span>
              ${activeLang === "en" && !hasEn ? `<span class="question-chip muted">Solo ES</span>` : ""}
              <button type="button" id="flagMockQuestionBtn" class="mock-flag-btn${isFlagged ? " active" : ""}">${isFlagged ? "⚑ Marcada para revisar" : "⚐ Marcar para revisar"}</button>
            </div>
            <p class="question-title">${esc(qText)}</p>
            <div class="option-list">
              ${qOptions.map((opt, oi) => `
                <label class="option-item${picked === oi ? " mock-selected" : ""}">
                  <input type="radio" name="mockMcqAnswer" value="${oi}"${picked === oi ? " checked" : ""}>
                  <span class="option-index">${String.fromCharCode(65 + oi)}</span>
                  <span class="option-copy">${esc(opt)}</span>
                </label>
              `).join("")}
            </div>
            <div class="test-actions">
              <button type="button" id="mockPrevMcqBtn" class="pbq-btn-secondary"${r.mcqIdx === 0 ? " disabled" : ""}>← Anterior</button>
              <button type="button" id="mockNextMcqBtn" class="pbq-btn-primary"${r.mcqIdx + 1 >= r.questions.length ? " disabled" : ""}>Siguiente →</button>
            </div>
          </article>

          <aside class="mock-nav-panel">
            <div class="mock-nav-filters">
              <button type="button" class="group-action-btn${navFilter === "all" ? " active" : ""}" data-mock-navfilter="all">Todas</button>
              <button type="button" class="group-action-btn${navFilter === "flagged" ? " active" : ""}" data-mock-navfilter="flagged">Marcadas (${r.flagged.size})</button>
              <button type="button" class="group-action-btn${navFilter === "unanswered" ? " active" : ""}" data-mock-navfilter="unanswered">Sin responder</button>
            </div>
            <div class="mock-nav-grid">
              ${navItems.map((it) => `
                <button type="button" class="mock-nav-cell${it.i === r.mcqIdx ? " is-current" : ""}${it.answered ? " is-answered" : ""}${it.flagged ? " is-flagged" : ""}" data-mock-jump="${it.i}">${it.i + 1}</button>
              `).join("")}
            </div>
          </aside>
        </div>
      </section>
    `;

    bindLangSwitch(r);
    r.mount.querySelectorAll('input[name="mockMcqAnswer"]').forEach((inp) => inp.addEventListener("change", () => {
      r.answers[r.mcqIdx] = Number(inp.value);
      writeSession(r);
      renderActive();
    }));
    r.mount.querySelector("#flagMockQuestionBtn")?.addEventListener("click", () => {
      if (r.flagged.has(r.mcqIdx)) r.flagged.delete(r.mcqIdx);
      else r.flagged.add(r.mcqIdx);
      writeSession(r);
      renderActive();
    });
    r.mount.querySelector("#mockPrevMcqBtn")?.addEventListener("click", () => { r.mcqIdx -= 1; writeSession(r); renderActive(); });
    r.mount.querySelector("#mockNextMcqBtn")?.addEventListener("click", () => { r.mcqIdx += 1; writeSession(r); renderActive(); });
    r.mount.querySelector("#mockBackToPbqsBtn")?.addEventListener("click", () => { r.phase = "pbq"; writeSession(r); renderActive(); });
    r.mount.querySelector("#finishMockExamBtn")?.addEventListener("click", () => finishExam(false));
    r.mount.querySelectorAll("[data-mock-navfilter]").forEach((b) => b.addEventListener("click", () => {
      navFilter = b.dataset.mockNavfilter;
      renderActive();
    }));
    r.mount.querySelectorAll("[data-mock-jump]").forEach((b) => b.addEventListener("click", () => {
      r.mcqIdx = Number(b.dataset.mockJump);
      writeSession(r);
      renderActive();
    }));
  }

  function renderActive() {
    if (!currentRun) return;
    if (currentRun.phase === "pbq" && currentRun.pbqs.length) renderPbqPhase();
    else renderMcqPhase();
  }

  function finishExam(timedOut) {
    const r = currentRun;
    if (!r) return;
    if (!timedOut) {
      const unanswered = r.questions.length - Object.keys(r.answers).length;
      if (unanswered > 0) {
        const confirmMsg = r.lang === "en"
          ? `You still have ${unanswered} unanswered question(s). Submit the mock exam anyway?`
          : `Aún te quedan ${unanswered} pregunta(s) sin responder. ¿Seguro que quieres finalizar y entregar el simulacro?`;
        if (!window.confirm(confirmMsg)) return;
      }
    }
    stopTimer();
    clearSession();

    const byDomain = deps.DOMAINS.map((d) => {
      const qs = r.questions.map((q, i) => ({ q, i })).filter(({ q }) => q.dominio === d.id);
      const correct = qs.filter(({ q, i }) => r.answers[i] === answerIndex(q)).length;
      const total = qs.length;
      const percent = total ? Math.round((correct / total) * 100) : 0;
      return { id: d.id, label: `${d.number}: ${d.title}`, correct, total, percent };
    });

    const correct = r.questions.filter((q, i) => r.answers[i] === answerIndex(q)).length;
    const total = r.questions.length;
    const percent = total ? Math.round((correct / total) * 100) : 0;

    let pbqEarned = 0;
    let pbqTotal = 0;
    const pbqBreakdown = r.pbqs.map((p) => {
      const res = gradePbq(p, r.pbqAnswers[p.id]);
      pbqEarned += res.earned;
      pbqTotal += res.total;
      const loc = window.PBQEngine?.localize ? window.PBQEngine.localize(p, r.lang || "es") : (p.es || p.en);
      const tLabel = window.PBQEngine?.typeLabel ? window.PBQEngine.typeLabel(p.tipo, r.lang || "es") : p.tipo;
      return {
        id: p.id,
        title: loc.title,
        explanation: loc.explanation,
        tipoLabel: tLabel,
        earned: res.earned,
        total: res.total
      };
    });

    const combinedEarned = correct + pbqEarned;
    const combinedTotal = total + pbqTotal;
    const combinedPct = combinedTotal ? (combinedEarned / combinedTotal) : 0;
    const scaledScore = 100 + Math.round(combinedPct * 800);
    const passed = scaledScore >= 750;

    window.SecPlusSRS?.recordStudyActivity();

    // Save only actually answered questions (both hits and misses) so unanswered blanks don't corrupt domain accuracy or SRS
    r.questions.forEach((q, i) => {
      if (r.answers[i] === undefined) return;
      const ok = r.answers[i] === answerIndex(q);
      deps.recordTestAnswer?.(q.batteryId, q.questionIndex, q, ok);
    });

    const history = readHistory();
    history.unshift({
      date: new Date().toISOString(),
      source: r.sourceMode,
      sourceLabel: r.sourceLabel,
      correct,
      total,
      percent,
      scaledScore,
      passed,
      pbqEarned,
      pbqTotal,
      byDomain
    });
    writeHistory(history);

    const missed = r.questions.map((q, i) => ({ q, picked: r.answers[i] }))
      .filter(({ q, picked }) => picked !== answerIndex(q));

    r.mount.innerHTML = `
      <article class="markdown mock-results">
        <h1>Resultado del simulacro SY0-701</h1>
        ${timedOut ? "<blockquote>Tiempo agotado: las preguntas sin responder se contabilizan como falladas.</blockquote>" : ""}
        <p class="score-box">${passed ? "Apto (estimación)" : "No apto (estimación)"}: ${correct}/${total} (${percent}%) · ${scaledScore}/900</p>
        ${pbqTotal ? `<p><strong>PBQs completados:</strong> ${pbqEarned}/${pbqTotal} puntos (${Math.round((pbqEarned / pbqTotal) * 100)}%).</p>` : ""}
        <div class="table-wrap">
          <table>
            <thead><tr><th>Dominio</th><th>Aciertos</th><th>%</th><th>Estado</th></tr></thead>
            <tbody>
              ${byDomain.map((d) => `<tr><td>${esc(d.label)}</td><td>${d.correct}/${d.total}</td><td>${d.percent}%</td><td>${d.percent >= 75 ? "Sólido" : "Reforzar"}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
        <p><button type="button" id="restartMockSetupBtn" class="pbq-btn-primary">Nuevo simulacro</button></p>
        ${pbqBreakdown.length ? `
          <h2>Revisión de PBQs (${pbqBreakdown.length})</h2>
          <div class="mock-pbq-review-list">
            ${pbqBreakdown.map((item, idx) => `
              <article class="question-card mock-review-card">
                <div class="question-eyebrow">
                  <span class="question-chip">PBQ ${idx + 1} · ${esc(item.tipoLabel)}</span>
                  <span class="question-chip muted">${item.earned}/${item.total} puntos</span>
                </div>
                <p class="question-title">${esc(item.title)}</p>
                ${item.explanation ? `<p>${esc(item.explanation)}</p>` : ""}
              </article>
            `).join("")}
          </div>
        ` : ""}
        <h2>Revisión de respuestas incorrectas (${missed.length})</h2>
        ${missed.length ? missed.map(({ q, picked }, idx) => {
          const useEn = r.lang === "en" && Boolean(q.en?.pregunta && Array.isArray(q.en?.opciones));
          const qText = useEn ? q.en.pregunta : q.pregunta;
          const qOpts = useEn ? q.en.opciones : q.opciones;
          const qExp = useEn && q.en.explicacion ? q.en.explicacion : q.explicacion;
          return `
          <article class="question-card mock-review-card">
            <div class="question-eyebrow"><span class="question-chip muted">Fallo ${idx + 1} · ${esc(q.dominio.replace("dominio-", "Dominio "))}</span></div>
            <p class="question-title">${esc(qText)}</p>
            <p><strong>Tu respuesta:</strong> ${esc(picked !== undefined ? qOpts[picked] : "Sin responder")}</p>
            <p><strong>Correcta:</strong> ${esc(qOpts[answerIndex(q)])}</p>
            ${qExp ? `<p>${esc(qExp)}</p>` : ""}
          </article>
        `;
        }).join("") : "<p>¡Perfecto! No hay respuestas incorrectas.</p>"}
      </article>
    `;

    r.mount.querySelector("#restartMockSetupBtn")?.addEventListener("click", () => renderIntro(r.mount));
    currentRun = null;
  }

  window.MockExamEngine = {
    init(sharedDeps) {
      deps = sharedDeps;
    },
    renderIn(mount) {
      renderIntro(mount);
    },
    stop() {
      if (currentRun) writeSession(currentRun);
      stopTimer();
      currentRun = null;
    },
    refreshStorage() {
      if (currentMount && !currentRun) renderIntro(currentMount);
    }
  };
})();
