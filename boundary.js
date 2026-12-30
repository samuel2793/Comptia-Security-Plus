(function () {
  "use strict";

  const STORAGE_LANG_KEY = "secplus_boundary_lang";
  const STORAGE_PROGRESS_KEY = "secplus_boundary_progress_v1";

  let deps = null;
  let dataset = null;
  let boundaryMap = new Map();
  let isActive = false;
  let filtersOpen = false;
  let lang = readLang();
  let progress = readProgress();

  let filterDomain = "";
  let filterBoundary = "";
  let filterStatus = "";
  let searchQuery = "";
  let activeItemId = null;

  // Preserved across ES/EN toggles!
  const picks = new Map();
  const graded = new Set();

  function readLang() {
    try {
      return localStorage.getItem(STORAGE_LANG_KEY) === "en" ? "en" : "es";
    } catch {
      return "es";
    }
  }

  function writeLang(v) {
    try { localStorage.setItem(STORAGE_LANG_KEY, v); } catch {}
  }

  function readProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_PROGRESS_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }

  function writeProgress() {
    try { localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress)); } catch {}
  }

  function esc(v) { return deps.escapeHtml(String(v ?? "")); }
  function norm(v) { return deps.normalizeSearchText(String(v ?? "")); }
  function t(es, en) { return lang === "en" ? en : es; }

  function boundaryLoc(b) {
    return lang === "en" ? b.en : (b.es || b.en);
  }

  function itemLoc(it) {
    return lang === "en" ? it.en : (it.es || it.en);
  }

  function statusFor(itemId) {
    return progress[itemId]?.status || "pending";
  }

  function filteredItems() {
    const q = norm(searchQuery);
    const srs = window.SecPlusSRS;
    const list = (dataset?.items || []).filter((it) => {
      if (filterDomain && it.dominio !== filterDomain) return false;
      if (filterBoundary && it.boundaryId !== filterBoundary) return false;
      if (filterStatus) {
        const st = statusFor(it.id);
        const pr = progress[it.id];
        const keepVisibleForFeedback = it.id === activeItemId && graded.has(it.id);
        if (!keepVisibleForFeedback) {
          if (filterStatus === "pending" && st !== "pending") return false;
          if (filterStatus === "mastered" && st !== "mastered") return false;
          if (filterStatus === "missed" && st !== "missed") return false;
          if (filterStatus === "due" && (!pr || (srs && !srs.isDue(pr)))) return false;
        }
      }
      if (q) {
        const b = boundaryMap.get(it.boundaryId);
        const hay = norm(`${it.answer} ${it.en.scenario} ${it.en.why} ${it.es?.scenario || ""} ${it.es?.why || ""} ${b?.en.name || ""} ${b?.es?.name || ""}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filterStatus === "due" && srs) {
      list.sort((a, b) => {
        const pa = progress[a.id];
        const pb = progress[b.id];
        const rankA = pa ? 0 : 1;
        const rankB = pb ? 0 : 1;
        if (rankA !== rankB) return rankA - rankB;
        if (pa && pb) return srs.boxOf(pa) - srs.boxOf(pb);
        return 0;
      });
    }
    return list;
  }

  function ensureActiveItem(list) {
    if (!list.length) {
      activeItemId = null;
      return null;
    }
    const found = list.find((it) => it.id === activeItemId);
    if (found) return found;
    activeItemId = list[0].id;
    return list[0];
  }

  function render() {
    if (!isActive || !deps || !dataset) return;
    const list = filteredItems();
    const active = ensureActiveItem(list);
    const activeIdx = active ? list.findIndex((x) => x.id === active.id) : -1;

    const total = dataset.items.length;
    const srs = window.SecPlusSRS;
    let mastered = 0;
    let missed = 0;
    let dueCount = 0;
    let attempts = 0;
    let hits = 0;
    dataset.items.forEach((it) => {
      const pr = progress[it.id];
      if (pr && (!srs || srs.isDue(pr))) dueCount += 1;
      if (!pr) return;
      if (pr.status === "mastered") mastered += 1;
      else if (pr.status === "missed") missed += 1;
      attempts += pr.attempts || 0;
      hits += pr.hits || 0;
    });
    const accuracy = attempts > 0 ? `${Math.round((hits / attempts) * 100)}%` : "--";

    const domCounts = {};
    const bCounts = {};
    dataset.items.forEach((it) => {
      domCounts[it.dominio] = (domCounts[it.dominio] || 0) + 1;
      bCounts[it.boundaryId] = (bCounts[it.boundaryId] || 0) + 1;
    });
    const visibleBoundaries = dataset.boundaries.filter((b) => !filterDomain || b.dominio === filterDomain);

    const cardHtml = active ? (() => {
      const b = boundaryMap.get(active.boundaryId);
      const bLoc = boundaryLoc(b);
      const iLoc = itemLoc(active);
      const optionKeys = Object.keys(b.en.defs || {});
      const picked = picks.get(active.id) || "";
      const isGraded = graded.has(active.id);
      const isCorrect = isGraded && picked === active.answer;
      const domObj = deps.DOMAINS.find((d) => d.id === active.dominio);

      const prActive = progress[active.id];
      const srsBadge = prActive && srs
        ? `<span class="pbq-badge srs-box-badge box-${srs.boxOf(prActive)}">${esc(srs.boxLabel(srs.boxOf(prActive), lang))} · ${esc(srs.formatNextDue(prActive, lang))}</span>`
        : "";

      return `
        <article class="bd-card" data-bd-id="${esc(active.id)}">
          <header class="pbq-card-header">
            <div class="pbq-card-badges">
              <span class="pbq-badge pbq-badge-domain">${esc(domObj?.number || active.dominio)}</span>
              <span class="pbq-badge">${esc(bLoc.name)}</span>
              <span class="pbq-badge pbq-badge-status ${statusFor(active.id) === "mastered" ? "correct" : statusFor(active.id) === "missed" ? "incorrect" : ""}">
                ${esc(statusFor(active.id) === "mastered" ? t("Dominado", "Mastered") : statusFor(active.id) === "missed" ? t("Para repasar", "Review") : t("Pendiente", "Pending"))}
              </span>
              ${srsBadge}
            </div>
            <div class="pbq-inline-lang" role="group" aria-label="${esc(t("Idioma del escenario", "Scenario language"))}">
              <span class="pbq-inline-lang-label">${lang === "en" ? "Original (EN)" : "Español (ES)"}</span>
              <button type="button" class="pbq-lang-btn${lang === "es" ? " active" : ""}" data-bd-lang="es">ES</button>
              <button type="button" class="pbq-lang-btn${lang === "en" ? " active" : ""}" data-bd-lang="en">EN</button>
            </div>
          </header>

          <p class="bd-prompt">${esc(bLoc.prompt)}</p>
          <blockquote class="bd-scenario">${esc(iLoc.scenario)}</blockquote>

          <div class="bd-options">
            ${optionKeys.map((optKey) => {
              const isPicked = picked === optKey;
              let cls = "";
              if (isGraded) {
                if (optKey === active.answer) cls = " is-correct";
                else if (isPicked) cls = " is-incorrect";
              } else if (isPicked) {
                cls = " is-picked";
              }
              return `
                <button type="button" class="bd-option-btn${cls}" data-bd-pick="${esc(optKey)}"${isGraded ? " disabled" : ""}>
                  <strong>${esc(optKey)}</strong>
                </button>
              `;
            }).join("")}
          </div>

          ${isGraded ? `
            <div class="pbq-result-banner ${isCorrect ? "correct" : "incorrect"}" role="status">
              ${esc(isCorrect ? t("¡Correcto! Distinguiste bien el límite conceptual.", "Correct! You nailed the boundary.") : t(`Incorrecto. La respuesta correcta es "${active.answer}".`, `Incorrect. The correct answer is "${active.answer}".`))}
            </div>
            <div class="bd-contrast-box">
              <p><strong>${esc(t("Por qué aplica:", "Why it applies:"))}</strong> ${esc(iLoc.why)}</p>
              <p><strong>${esc(t("Regla discriminante:", "Discriminating rule:"))}</strong> ${esc(bLoc.rule)}</p>
              <div class="bd-def-compare">
                <div class="bd-def-item is-correct">
                  <span class="bd-def-tag">${esc(t("Correcta", "Correct"))}: ${esc(active.answer)}</span>
                  <p>${esc(bLoc.defs?.[active.answer] || "")}</p>
                </div>
                ${!isCorrect && picked ? `
                  <div class="bd-def-item is-incorrect">
                    <span class="bd-def-tag">${esc(t("Tu elección", "Your pick"))}: ${esc(picked)}</span>
                    <p>${esc(bLoc.defs?.[picked] || "")}</p>
                  </div>
                ` : ""}
              </div>
            </div>
          ` : ""}

          <footer class="pbq-card-actions">
            <button type="button" id="bdRetryBtn" class="pbq-btn-secondary">${esc(t("Reintentar", "Retry"))}</button>
            ${!isGraded ? `<button type="button" id="bdCheckBtn" class="pbq-btn-primary"${picked ? "" : " disabled"}>${esc(t("Comprobar", "Check"))}</button>` : `<button type="button" id="bdNextInlineBtn" class="pbq-btn-primary"${activeIdx >= list.length - 1 ? " disabled" : ""}>${esc(t("Siguiente →", "Next →"))}</button>`}
          </footer>
        </article>
      `;
    })() : `<div class="empty-state">${esc(t("No hay escenarios que coincidan con los filtros actuales.", "No scenarios match the current filters."))}</div>`;

    deps.content.innerHTML = `
      <div class="bd-panel">
        <header class="pbq-topbar">
          <div class="pbq-heading">
            <span class="test-kicker">CompTIA Security+ (SY0-701)</span>
            <h1>${esc(t("Trampas y Límites Conceptuales", "Boundary Drill & Exam Traps"))}</h1>
            <p>${esc(t("Entrena las 47 distinciones más confusas del examen (preventivo vs. disuasorio, due care vs. due diligence, SIEM vs. SOAR...) con contraste directo y botón ES / EN.", "Drill the 47 trickiest exam distinctions (preventive vs. deterrent, due care vs. due diligence, SIEM vs. SOAR...) with direct contrast feedback and ES / EN toggle."))}</p>
          </div>
          <div class="pbq-topbar-actions">
            <div class="pbq-lang-switch" role="group" aria-label="${esc(t("Cambiar idioma", "Switch language"))}">
              <button type="button" id="boundaryLangEs" class="pbq-lang-btn${lang === "es" ? " active" : ""}" data-bd-lang="es">ES</button>
              <button type="button" id="boundaryLangEn" class="pbq-lang-btn${lang === "en" ? " active" : ""}" data-bd-lang="en">EN</button>
            </div>
            <button type="button" id="bdResetBtn" class="pbq-btn-secondary">${esc(t("Reiniciar progreso", "Reset progress"))}</button>
          </div>
        </header>

        <section class="pbq-stats">
          <div class="test-stat test-stat-emphasis">
            <span class="test-stat-value">${total}</span>
            <span class="test-stat-label">${esc(t("Escenarios", "Scenarios"))}</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${dataset.boundaries.length}</span>
            <span class="test-stat-label">${esc(t("Límites", "Boundaries"))}</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${mastered}</span>
            <span class="test-stat-label">${esc(t("Dominados", "Mastered"))}</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${missed}</span>
            <span class="test-stat-label">${esc(t("Para repasar", "Review"))}</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${accuracy}</span>
            <span class="test-stat-label">${esc(t("Precisión", "Accuracy"))}</span>
          </div>
        </section>

        <details id="bdFiltersDrawer" class="filters-drawer"${filtersOpen ? " open" : ""}>
          <summary class="filters-drawer-summary">
            <span>${esc(t("Filtros", "Filters"))}</span>
            ${(() => {
              const activeCount = [filterDomain, filterBoundary, filterStatus].filter(Boolean).length;
              return activeCount > 0
                ? `<span class="filters-drawer-badge">${activeCount} ${esc(activeCount === 1 ? t("activo", "active") : t("activos", "active"))}</span>`
                : `<span class="filters-drawer-meta">${esc(t(`${list.length} de ${total}`, `${list.length} of ${total}`))}</span>`;
            })()}
          </summary>
          <section class="pbq-filters" style="grid-template-columns: repeat(3, minmax(0, 1fr));">
            <label class="field-label">
              ${esc(t("Dominio", "Domain"))}
              <select id="bdDomainFilter" class="pbq-filter-select">
                <option value="">${esc(t(`Todos (${total})`, `All (${total})`))}</option>
                ${deps.DOMAINS.map((d) => `<option value="${esc(d.id)}"${filterDomain === d.id ? " selected" : ""}>${esc(d.number)} (${domCounts[d.id] || 0})</option>`).join("")}
              </select>
            </label>
            <label class="field-label">
              ${esc(t("Límite conceptual", "Boundary"))}
              <select id="boundaryGroupFilter" class="pbq-filter-select">
                <option value="">${esc(t("Todos los límites", "All boundaries"))}</option>
                ${visibleBoundaries.map((b) => `<option value="${esc(b.id)}"${filterBoundary === b.id ? " selected" : ""}>${esc(boundaryLoc(b).name)} (${bCounts[b.id] || 0})</option>`).join("")}
              </select>
            </label>
            <label class="field-label">
              ${esc(t("Estado", "Status"))}
              <select id="bdStatusFilter" class="pbq-filter-select">
                <option value=""${filterStatus === "" ? " selected" : ""}>${esc(t("Todos", "All"))}</option>
                <option value="due"${filterStatus === "due" ? " selected" : ""}>${esc(t(`Pendientes hoy (SRS) (${dueCount})`, `Due today (SRS) (${dueCount})`))}</option>
                <option value="pending"${filterStatus === "pending" ? " selected" : ""}>${esc(t("Pendientes", "Pending"))}</option>
                <option value="mastered"${filterStatus === "mastered" ? " selected" : ""}>${esc(t("Dominados", "Mastered"))}</option>
                <option value="missed"${filterStatus === "missed" ? " selected" : ""}>${esc(t("Para repasar", "Review"))}</option>
              </select>
            </label>
          </section>
        </details>

        <section class="pbq-nav-bar">
          <div class="pbq-nav-buttons">
            <button type="button" id="bdPrevBtn" class="pbq-btn-secondary"${activeIdx <= 0 ? " disabled" : ""}>${esc(t("← Anterior", "← Prev"))}</button>
            <button type="button" id="bdNextBtn" class="pbq-btn-secondary"${activeIdx < 0 || activeIdx >= list.length - 1 ? " disabled" : ""}>${esc(t("Siguiente →", "Next →"))}</button>
            <button type="button" id="bdRandomBtn" class="pbq-btn-secondary"${list.length < 2 ? " disabled" : ""}>${esc(t("Aleatorio", "Random"))}</button>
          </div>
          <select id="boundaryPicker" class="pbq-picker"${list.length ? "" : " disabled"}>
            ${list.length
              ? list.map((it, i) => {
                  const mark = statusFor(it.id) === "mastered" ? "✓" : statusFor(it.id) === "missed" ? "✗" : " ";
                  const b = boundaryMap.get(it.boundaryId);
                  return `<option value="${esc(it.id)}"${it.id === active?.id ? " selected" : ""}>[${mark}] ${i + 1}/${list.length} · ${esc(it.dominio.replace("dominio-", "D"))} · ${esc(boundaryLoc(b).name)}</option>`;
                }).join("")
              : `<option value="">${esc(t("Sin resultados", "No results"))}</option>`}
          </select>
        </section>

        ${cardHtml}
      </div>
    `;

    bindEvents(list, active, activeIdx);
  }

  function bindEvents(list, active, activeIdx) {
    const mount = deps.content;
    mount.querySelector("#bdFiltersDrawer")?.addEventListener("toggle", (e) => {
      filtersOpen = e.currentTarget.open;
    });
    mount.querySelectorAll("[data-bd-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.bdLang === "en" ? "en" : "es";
        if (next === lang) return;
        lang = next;
        writeLang(lang);
        render();
      });
    });

    mount.querySelector("#bdResetBtn")?.addEventListener("click", () => {
      progress = {};
      picks.clear();
      graded.clear();
      writeProgress();
      render();
    });

    mount.querySelector("#bdDomainFilter")?.addEventListener("change", (e) => {
      filterDomain = e.target.value;
      filterBoundary = "";
      render();
    });
    mount.querySelector("#boundaryGroupFilter")?.addEventListener("change", (e) => {
      filterBoundary = e.target.value;
      render();
    });
    mount.querySelector("#bdStatusFilter")?.addEventListener("change", (e) => {
      filterStatus = e.target.value;
      render();
    });

    mount.querySelector("#bdPrevBtn")?.addEventListener("click", () => {
      if (activeIdx > 0) {
        activeItemId = list[activeIdx - 1].id;
        render();
      }
    });
    const goNext = () => {
      if (activeIdx >= 0 && activeIdx < list.length - 1) {
        activeItemId = list[activeIdx + 1].id;
        render();
      }
    };
    mount.querySelector("#bdNextBtn")?.addEventListener("click", goNext);
    mount.querySelector("#bdNextInlineBtn")?.addEventListener("click", goNext);
    mount.querySelector("#bdRandomBtn")?.addEventListener("click", () => {
      if (list.length < 2) return;
      const pool = list.filter((it) => it.id !== activeItemId);
      activeItemId = pool[Math.floor(Math.random() * pool.length)].id;
      render();
    });
    mount.querySelector("#boundaryPicker")?.addEventListener("change", (e) => {
      activeItemId = e.target.value;
      render();
    });

    if (!active) return;

    mount.querySelectorAll("[data-bd-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (graded.has(active.id)) return;
        picks.set(active.id, btn.dataset.bdPick);
        render();
      });
    });

    mount.querySelector("#bdCheckBtn")?.addEventListener("click", () => {
      const picked = picks.get(active.id);
      if (!picked) return;
      graded.add(active.id);
      const ok = picked === active.answer;
      const prev = progress[active.id] || { attempts: 0, hits: 0 };
      const srsUpdate = window.SecPlusSRS?.advance(prev, ok) || {
        box: ok ? 2 : 1,
        nextDue: new Date().toISOString(),
        hits: prev.hits + (ok ? 1 : 0),
        misses: ok ? 0 : 1,
        lastReviewedAt: new Date().toISOString()
      };
      progress[active.id] = {
        ...prev,
        ...srsUpdate,
        status: ok ? "mastered" : "missed",
        attempts: (prev.attempts || 0) + 1,
        updatedAt: new Date().toISOString()
      };
      window.SecPlusSRS?.recordStudyActivity(active.dominio);
      writeProgress();
      render();
    });

    mount.querySelector("#bdRetryBtn")?.addEventListener("click", () => {
      picks.delete(active.id);
      graded.delete(active.id);
      render();
    });
  }

  async function ensureLoaded() {
    if (dataset) return;
    const res = await fetch(deps.siteUrl("data/boundary-drill.json"));
    if (!res.ok) throw new Error(`No se pudo cargar data/boundary-drill.json (${res.status})`);
    dataset = await res.json();
    boundaryMap = new Map(dataset.boundaries.map((b) => [b.id, b]));
  }

  window.BoundaryEngine = {
    init(sharedDeps) {
      deps = sharedDeps;
    },
    async open() {
      isActive = true;
      searchQuery = "";
      deps.content.innerHTML = '<div class="loading-state">Cargando trampas y límites conceptuales...</div>';
      try {
        await ensureLoaded();
        if (!isActive) return;
        render();
      } catch (err) {
        if (!isActive) return;
        deps.content.innerHTML = `<div class="error-state">${esc(err.message)}</div>`;
      }
    },
    async openWithFilter(opts = {}) {
      filterDomain = opts.domain || "";
      filterBoundary = opts.boundary || "";
      filterStatus = opts.status || "";
      activeItemId = null;
      await this.open();
    },
    close() {
      isActive = false;
    },
    isOpen() {
      return isActive;
    },
    setSearchQuery(query) {
      searchQuery = String(query || "");
      if (isActive) render();
    },
    refreshStorage() {
      progress = readProgress();
      lang = readLang();
      picks.clear();
      graded.clear();
      if (isActive) render();
    }
  };
})();
