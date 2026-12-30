(function () {
  "use strict";

  const STORAGE_LANG_KEY = "secplus_glossary_lang";
  const STORAGE_PROGRESS_KEY = "secplus_glossary_progress_v1";
  const PAGE_SIZE = 60;

  let deps = null;
  let dataset = null;
  let isActive = false;
  let lang = readLang();
  let progress = readProgress();

  // View state
  let activeTab = "browse"; // "browse" | "ports" | "practice"
  let filterDomain = "";
  let filterLetter = "";
  let onlyAcronyms = false;
  let searchQuery = "";
  let visibleLimit = PAGE_SIZE;

  // Practice state
  let practiceMode = "flashcard"; // "flashcard" | "quiz"
  let practicePool = "acronyms"; // "acronyms" | "ports" | "all"
  let currentCard = null;
  let cardFlipped = false;
  let quizChoices = [];
  let quizPicked = "";
  let quizStreak = 0;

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
      if (!raw || typeof raw !== "object") return { mastered: {}, bestStreak: 0, srs: {} };
      return {
        mastered: raw.mastered && typeof raw.mastered === "object" ? raw.mastered : {},
        bestStreak: Number(raw.bestStreak) || 0,
        srs: raw.srs && typeof raw.srs === "object" ? raw.srs : {}
      };
    } catch {
      return { mastered: {}, bestStreak: 0, srs: {} };
    }
  }

  function writeProgress() {
    try { localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress)); } catch {}
  }

  function esc(v) { return deps.escapeHtml(String(v ?? "")); }
  function norm(v) { return deps.normalizeSearchText(String(v ?? "")); }
  function t(es, en) { return lang === "en" ? en : es; }

  function termDisplay(term) {
    return lang === "en" ? term.en : (term.es || term.en);
  }

  function portUse(port) {
    return lang === "en" ? port.en.use : (port.es?.use || port.en.use);
  }

  function firstLetter(term) {
    const src = (term.acronym || termDisplay(term).term || "").trim().toUpperCase();
    const ch = src.normalize("NFD").replace(/[\u0300-\u036f]/g, "")[0] || "#";
    return /[A-Z]/.test(ch) ? ch : "#";
  }

  function filteredTerms() {
    const q = norm(searchQuery);
    return (dataset?.terms || []).filter((item) => {
      if (filterDomain && item.dominio !== filterDomain) return false;
      if (onlyAcronyms && !item.acronym) return false;
      if (filterLetter && firstLetter(item) !== filterLetter) return false;
      if (q) {
        const hay = norm(`${item.acronym} ${item.en.term} ${item.en.definition} ${item.es?.term || ""} ${item.es?.definition || ""} ${item.objetivo}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function filteredPorts() {
    const q = norm(searchQuery);
    return (dataset?.ports || []).filter((p) => {
      if (filterDomain && p.dominio !== filterDomain) return false;
      if (q) {
        const hay = norm(`${p.port} ${p.transport} ${p.protocol} ${p.en.use} ${p.es?.use || ""}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function buildPracticePool() {
    if (!dataset) return [];
    const srs = window.SecPlusSRS;
    const makePortCard = (p) => ({
      id: `port-${p.port}`,
      label: `${p.port} (${p.transport})`,
      sub: p.protocol,
      answer: `${p.protocol} — ${portUse(p)}`,
      dominio: p.dominio,
      isPort: true
    });
    const makeTermCard = (x) => {
      const loc = termDisplay(x);
      return {
        id: x.id,
        label: x.acronym || loc.term,
        sub: x.acronym ? loc.term : "",
        answer: loc.definition,
        dominio: x.dominio,
        isPort: false
      };
    };

    if (practicePool === "ports") return dataset.ports.map(makePortCard);
    if (practicePool === "due") {
      const all = [
        ...dataset.terms.filter((x) => x.acronym).map(makeTermCard),
        ...dataset.ports.map(makePortCard)
      ];
      const due = all.filter((c) => {
        const st = progress.srs?.[c.id];
        return st ? (!srs || srs.isDue(st)) : !progress.mastered[c.id];
      });
      return due.length ? due : all;
    }
    const base = practicePool === "acronyms"
      ? dataset.terms.filter((x) => x.acronym)
      : dataset.terms;
    return base.map(makeTermCard);
  }

  function pickNextCard() {
    const pool = buildPracticePool();
    if (!pool.length) {
      currentCard = null;
      quizChoices = [];
      return;
    }
    const srs = window.SecPlusSRS;
    const dueFirst = pool.filter((c) => {
      const st = progress.srs?.[c.id];
      return st ? (!srs || srs.isDue(st)) : !progress.mastered[c.id];
    });
    const source = dueFirst.length ? dueFirst : pool;
    const candidates = source.length > 1 && currentCard ? source.filter((c) => c.id !== currentCard.id) : source;
    if (srs && candidates.some((c) => progress.srs?.[c.id])) {
      candidates.sort((a, b) => {
        const sa = progress.srs?.[a.id];
        const sb = progress.srs?.[b.id];
        if (sa && sb) return srs.boxOf(sa) - srs.boxOf(sb);
        return sa ? -1 : 1;
      });
      const sliceTop = candidates.slice(0, Math.min(8, candidates.length));
      currentCard = sliceTop[Math.floor(Math.random() * sliceTop.length)];
    } else {
      currentCard = candidates[Math.floor(Math.random() * candidates.length)];
    }
    cardFlipped = false;
    quizPicked = "";

    const distractors = pool.filter((c) => c.id !== currentCard.id);
    for (let i = distractors.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
    }
    quizChoices = [currentCard, ...distractors.slice(0, 3)];
    for (let i = quizChoices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [quizChoices[i], quizChoices[j]] = [quizChoices[j], quizChoices[i]];
    }
  }

  function renderBrowse() {
    const list = filteredTerms();
    const shown = list.slice(0, visibleLimit);
    const letters = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
    const hasMore = list.length > visibleLimit;

    return `
      <div class="gl-controls">
        <label class="field-label">
          ${esc(t("Dominio", "Domain"))}
          <select id="glDomainFilter" class="pbq-filter-select">
            <option value="">${esc(t("Todos los dominios", "All domains"))}</option>
            ${deps.DOMAINS.map((d) => `<option value="${esc(d.id)}"${filterDomain === d.id ? " selected" : ""}>${esc(d.number)}</option>`).join("")}
          </select>
        </label>
        <label class="gl-toggle-pill">
          <input type="checkbox" id="glOnlyAcronyms"${onlyAcronyms ? " checked" : ""}>
          <span>${esc(t("Solo acrónimos", "Acronyms only"))}</span>
        </label>
        <span class="gl-count-label">${esc(deps.pluralize(list.length, t("término", "term"), t("términos", "terms")))}</span>
      </div>

      <div class="gl-letters" role="group" aria-label="${esc(t("Filtrar por letra", "Filter by letter"))}">
        <button type="button" class="gl-letter-btn${filterLetter === "" ? " active" : ""}" data-gl-letter="">${esc(t("Todas", "All"))}</button>
        ${letters.map((l) => `<button type="button" class="gl-letter-btn${filterLetter === l ? " active" : ""}" data-gl-letter="${l}">${l}</button>`).join("")}
      </div>

      ${shown.length ? `
        <div class="gl-term-grid">
          ${shown.map((item) => {
            const loc = termDisplay(item);
            const domObj = deps.DOMAINS.find((d) => d.id === item.dominio);
            const mastered = Boolean(progress.mastered[item.id]);
            return `
              <article class="gl-term-card${mastered ? " is-mastered" : ""}">
                <div class="gl-term-head">
                  <div>
                    ${item.acronym ? `<span class="gl-acronym-badge">${esc(item.acronym)}</span>` : ""}
                    <strong class="gl-term-name">${esc(loc.term)}</strong>
                  </div>
                  <button type="button" class="gl-master-btn${mastered ? " active" : ""}" data-gl-master="${esc(item.id)}" aria-label="${esc(t("Marcar como dominado", "Mark mastered"))}">${mastered ? "✓" : "○"}</button>
                </div>
                <p class="gl-term-def">${esc(loc.definition)}</p>
                <div class="gl-term-meta">
                  <span>${esc(domObj?.number || item.dominio)}${item.objetivo ? ` · ${esc(item.objetivo)}` : ""}</span>
                </div>
              </article>
            `;
          }).join("")}
        </div>
        ${hasMore ? `<div class="gl-load-more"><button type="button" id="glLoadMoreBtn" class="pbq-btn-secondary">${esc(t(`Mostrar más (${list.length - visibleLimit} restantes)`, `Show more (${list.length - visibleLimit} left)`))}</button></div>` : ""}
      ` : `<div class="empty-state">${esc(t("No se encontraron términos que coincidan con el filtro actual.", "No terms match the current filter."))}</div>`}
    `;
  }

  function renderPorts() {
    const list = filteredPorts();
    return `
      <div class="gl-controls">
        <label class="field-label">
          ${esc(t("Dominio", "Domain"))}
          <select id="glDomainFilter" class="pbq-filter-select">
            <option value="">${esc(t("Todos los dominios", "All domains"))}</option>
            ${deps.DOMAINS.map((d) => `<option value="${esc(d.id)}"${filterDomain === d.id ? " selected" : ""}>${esc(d.number)}</option>`).join("")}
          </select>
        </label>
        <span class="gl-count-label">${esc(deps.pluralize(list.length, t("puerto", "port"), t("puertos", "ports")))}</span>
      </div>
      ${list.length ? `
        <div class="table-wrap">
          <table class="gl-ports-table">
            <thead>
              <tr>
                <th>${esc(t("Puerto", "Port"))}</th>
                <th>${esc(t("Transporte", "Transport"))}</th>
                <th>${esc(t("Protocolo", "Protocol"))}</th>
                <th>${esc(t("Estado", "Security"))}</th>
                <th>${esc(t("Dominio", "Domain"))}</th>
                <th>${esc(t("Uso en SY0-701", "SY0-701 Use"))}</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((p) => {
                const domObj = deps.DOMAINS.find((d) => d.id === p.dominio);
                return `
                  <tr>
                    <td><code>${esc(p.port)}</code></td>
                    <td>${esc(p.transport)}</td>
                    <td><strong>${esc(p.protocol)}</strong></td>
                    <td><span class="gl-sec-badge ${p.secure ? "secure" : "insecure"}">${esc(p.secure ? t("Seguro / cifrable", "Secure") : t("Texto plano / riesgo", "Plaintext / risk"))}</span></td>
                    <td>${esc(domObj?.number || p.dominio)}</td>
                    <td>${esc(portUse(p))}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty-state">${esc(t("No hay puertos que coincidan con la búsqueda.", "No ports match the search."))}</div>`}
    `;
  }

  function renderPractice() {
    if (!currentCard) pickNextCard();
    if (!currentCard) return `<div class="empty-state">${esc(t("No hay elementos para practicar.", "No items available to practice."))}</div>`;

    const srs = window.SecPlusSRS;
    const cardSrs = progress.srs?.[currentCard.id];
    const cardBox = srs ? srs.boxOf(cardSrs || (progress.mastered[currentCard.id] ? { status: "mastered" } : null)) : 1;
    const srsPillHtml = srs
      ? `<span class="pbq-badge srs-box-badge box-${cardBox}">${esc(srs.boxLabel(cardBox, lang))} · ${esc(cardSrs ? srs.formatNextDue(cardSrs, lang) : t("Nueva", "New"))}</span>`
      : "";
    const isMastered = Boolean(progress.mastered[currentCard.id]);
    const bodyHtml = practiceMode === "flashcard"
      ? `
        <div class="gl-flashcard${cardFlipped ? " is-flipped" : ""}">
          <div class="gl-flashcard-front">
            <div class="gl-card-badges-row">
              <span class="gl-flashcard-kicker">${esc(currentCard.isPort ? t("Puerto y transporte", "Port & transport") : t("Término / acrónimo", "Term / acronym"))}</span>
              ${srsPillHtml}
            </div>
            <p class="gl-flashcard-title">${esc(currentCard.label)}</p>
            ${cardFlipped ? `
              <hr class="gl-flashcard-sep">
              ${currentCard.sub ? `<p class="gl-flashcard-sub"><strong>${esc(currentCard.sub)}</strong></p>` : ""}
              <p class="gl-flashcard-def">${esc(currentCard.answer)}</p>
            ` : `<p class="gl-flashcard-hint">${esc(t("Pulsa el botón para ver la definición.", "Click below to reveal the definition."))}</p>`}
          </div>
          <div class="gl-flashcard-actions">
            <button type="button" id="glFlipBtn" class="pbq-btn-primary">${esc(cardFlipped ? t("Ocultar respuesta", "Hide answer") : t("Mostrar respuesta", "Reveal answer"))}</button>
            ${cardFlipped ? `
              <button type="button" id="glCardReviewBtn" class="pbq-btn-secondary">${esc(t("Repasar hoy (Caja 1)", "Review today (Box 1)"))}</button>
              <button type="button" id="glCardKnowBtn" class="pbq-btn-primary">${esc(t("Lo sé (subir caja)", "I know it (box +1)"))}</button>
            ` : `
              <button type="button" id="glCardMasterBtn" class="pbq-btn-secondary">${esc(isMastered ? t("Quitar dominado", "Unmark mastered") : t("Marcar dominado", "Mark mastered"))}</button>
            `}
            <button type="button" id="glNextCardBtn" class="pbq-btn-secondary">${esc(t("Siguiente →", "Next →"))}</button>
          </div>
        </div>
      `
      : `
        <div class="gl-quiz-card">
          <div class="gl-card-badges-row">
            <span class="gl-flashcard-kicker">${esc(currentCard.isPort ? t("¿A qué protocolo corresponde este puerto?", "Which protocol uses this port?") : t("Selecciona la definición correcta para:", "Select the correct definition for:"))}</span>
            ${srsPillHtml}
          </div>
          <p class="gl-flashcard-title">${esc(currentCard.label)}</p>
          <div class="pbq-choice-list">
            ${quizChoices.map((opt) => {
              const isPicked = quizPicked === opt.id;
              let cls = "";
              if (quizPicked) {
                if (opt.id === currentCard.id) cls = " is-correct";
                else if (isPicked) cls = " is-incorrect";
              }
              return `
                <button type="button" class="gl-quiz-option${cls}" data-gl-quiz="${esc(opt.id)}"${quizPicked ? " disabled" : ""}>
                  ${esc(opt.answer)}
                </button>
              `;
            }).join("")}
          </div>
          ${quizPicked ? `
            <div class="pbq-result-banner ${quizPicked === currentCard.id ? "correct" : "incorrect"}">
              ${esc(quizPicked === currentCard.id ? t(`¡Correcto! Racha: ${quizStreak} · ${srs ? srs.boxLabel(cardBox, lang) : ""}`, `Correct! Streak: ${quizStreak} · ${srs ? srs.boxLabel(cardBox, lang) : ""}`) : t("Incorrecto (vuelve a Caja 1). Revisa la opción resaltada.", "Incorrect (back to Box 1). Review the highlighted answer."))}
            </div>
            <div class="gl-flashcard-actions">
              <button type="button" id="glNextCardBtn" class="pbq-btn-primary">${esc(t("Siguiente pregunta →", "Next question →"))}</button>
            </div>
          ` : ""}
        </div>
      `;

    return `
      <div class="gl-controls">
        <label class="field-label">
          ${esc(t("Modo", "Mode"))}
          <select id="glPracticeMode" class="pbq-filter-select">
            <option value="flashcard"${practiceMode === "flashcard" ? " selected" : ""}>${esc(t("Flashcards", "Flashcards"))}</option>
            <option value="quiz"${practiceMode === "quiz" ? " selected" : ""}>${esc(t("Quiz rápido (4 opciones)", "Quick quiz (4 options)"))}</option>
          </select>
        </label>
        <label class="field-label">
          ${esc(t("Conjunto", "Pool"))}
          <select id="glPracticePool" class="pbq-filter-select">
            <option value="due"${practicePool === "due" ? " selected" : ""}>${esc(t("Pendientes hoy (SRS)", "Due today (SRS)"))}</option>
            <option value="acronyms"${practicePool === "acronyms" ? " selected" : ""}>${esc(t("Acrónimos", "Acronyms"))}</option>
            <option value="ports"${practicePool === "ports" ? " selected" : ""}>${esc(t("Puertos y protocolos", "Ports & protocols"))}</option>
            <option value="all"${practicePool === "all" ? " selected" : ""}>${esc(t("Todo el glosario", "Full glossary"))}</option>
          </select>
        </label>
        <span class="gl-count-label">${esc(t(`Mejor racha: ${progress.bestStreak}`, `Best streak: ${progress.bestStreak}`))}</span>
      </div>
      ${bodyHtml}
    `;
  }

  function render() {
    if (!isActive || !deps || !dataset) return;
    const masteredCount = Object.keys(progress.mastered).length;
    const totalTerms = dataset.terms.length;
    const totalPorts = dataset.ports.length;
    const acronymCount = dataset.terms.filter((x) => x.acronym).length;

    const tabContent = activeTab === "ports"
      ? renderPorts()
      : activeTab === "practice"
        ? renderPractice()
        : renderBrowse();

    deps.content.innerHTML = `
      <div class="gl-panel">
        <header class="pbq-topbar">
          <div class="pbq-heading">
            <span class="test-kicker">CompTIA Security+ (SY0-701) · MIT</span>
            <h1>${esc(t("Glosario, Acrónimos y Puertos", "Glossary, Acronyms & Ports"))}</h1>
            <p>${esc(t("Consulta rápida por dominio o letra, tabla de puertos clave y práctica tipo flashcard o quiz. Fuentes MIT: sec-le, heraclescap y htlin222.", "Quick lookup by domain or letter, essential ports table, and flashcard/quiz practice. MIT sources: sec-le, heraclescap & htlin222."))}</p>
          </div>
          <div class="pbq-topbar-actions">
            <div class="pbq-lang-switch" role="group" aria-label="${esc(t("Idioma del glosario", "Glossary language"))}">
              <button type="button" id="glossaryLangEs" class="pbq-lang-btn${lang === "es" ? " active" : ""}" data-gl-lang="es">ES</button>
              <button type="button" id="glossaryLangEn" class="pbq-lang-btn${lang === "en" ? " active" : ""}" data-gl-lang="en">EN</button>
            </div>
          </div>
        </header>

        <section class="test-dashboard">
          <div class="test-stat test-stat-emphasis">
            <span class="test-stat-value">${totalTerms}</span>
            <span class="test-stat-label">${esc(t("Términos totales", "Total terms"))}</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${acronymCount}</span>
            <span class="test-stat-label">${esc(t("Acrónimos", "Acronyms"))}</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${totalPorts}</span>
            <span class="test-stat-label">${esc(t("Puertos clave", "Key ports"))}</span>
          </div>
          <div class="test-stat">
            <span class="test-stat-value">${masteredCount}</span>
            <span class="test-stat-label">${esc(t("Dominados", "Mastered"))}</span>
          </div>
        </section>

        <div class="gl-tabs" role="tablist">
          <button type="button" id="glTabBrowse" class="gl-tab${activeTab === "browse" ? " active" : ""}" data-gl-tab="browse" role="tab" aria-selected="${activeTab === "browse"}" aria-controls="glTabPanel">${esc(t("Consulta", "Browse"))}</button>
          <button type="button" id="glTabPorts" class="gl-tab${activeTab === "ports" ? " active" : ""}" data-gl-tab="ports" role="tab" aria-selected="${activeTab === "ports"}" aria-controls="glTabPanel">${esc(t("Puertos y protocolos", "Ports & protocols"))}</button>
          <button type="button" id="glTabPractice" class="gl-tab${activeTab === "practice" ? " active" : ""}" data-gl-tab="practice" role="tab" aria-selected="${activeTab === "practice"}" aria-controls="glTabPanel">${esc(t("Flashcard / Quiz rápido", "Flashcard / Quick quiz"))}</button>
        </div>

        <section id="glTabPanel" class="gl-body" role="tabpanel" aria-labelledby="${activeTab === "ports" ? "glTabPorts" : activeTab === "practice" ? "glTabPractice" : "glTabBrowse"}">${tabContent}</section>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    const mount = deps.content;
    mount.querySelectorAll("[data-gl-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.glLang === "en" ? "en" : "es";
        if (next === lang) return;
        lang = next;
        writeLang(lang);
        if (currentCard) {
          const updated = buildPracticePool().find((c) => c.id === currentCard.id);
          if (updated) currentCard = updated;
          quizChoices = quizChoices.map((ch) => buildPracticePool().find((c) => c.id === ch.id) || ch);
        }
        render();
      });
    });

    mount.querySelectorAll("[data-gl-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.glTab;
        if (activeTab === "practice" && !currentCard) pickNextCard();
        render();
      });
    });

    mount.querySelector("#glDomainFilter")?.addEventListener("change", (e) => {
      filterDomain = e.target.value;
      visibleLimit = PAGE_SIZE;
      render();
    });

    mount.querySelector("#glOnlyAcronyms")?.addEventListener("change", (e) => {
      onlyAcronyms = e.target.checked;
      visibleLimit = PAGE_SIZE;
      render();
    });

    mount.querySelectorAll("[data-gl-letter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        filterLetter = btn.dataset.glLetter;
        visibleLimit = PAGE_SIZE;
        render();
      });
    });

    mount.querySelector("#glLoadMoreBtn")?.addEventListener("click", () => {
      visibleLimit += PAGE_SIZE;
      render();
    });

    mount.querySelectorAll("[data-gl-master]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.glMaster;
        if (progress.mastered[id]) delete progress.mastered[id];
        else progress.mastered[id] = true;
        writeProgress();
        render();
      });
    });

    mount.querySelector("#glPracticeMode")?.addEventListener("change", (e) => {
      practiceMode = e.target.value;
      pickNextCard();
      render();
    });

    mount.querySelector("#glPracticePool")?.addEventListener("change", (e) => {
      practicePool = e.target.value;
      pickNextCard();
      render();
    });

    mount.querySelector("#glFlipBtn")?.addEventListener("click", () => {
      cardFlipped = !cardFlipped;
      render();
    });

    mount.querySelector("#glCardMasterBtn")?.addEventListener("click", () => {
      if (!currentCard) return;
      if (progress.mastered[currentCard.id]) delete progress.mastered[currentCard.id];
      else progress.mastered[currentCard.id] = true;
      writeProgress();
      render();
    });

    mount.querySelector("#glCardKnowBtn")?.addEventListener("click", () => {
      if (!currentCard) return;
      if (!progress.srs) progress.srs = {};
      const next = window.SecPlusSRS?.advance(progress.srs[currentCard.id], true);
      if (next) progress.srs[currentCard.id] = next;
      progress.mastered[currentCard.id] = true;
      window.SecPlusSRS?.recordStudyActivity(currentCard.dominio);
      writeProgress();
      pickNextCard();
      render();
    });

    mount.querySelector("#glCardReviewBtn")?.addEventListener("click", () => {
      if (!currentCard) return;
      if (!progress.srs) progress.srs = {};
      const next = window.SecPlusSRS?.advance(progress.srs[currentCard.id], false);
      if (next) progress.srs[currentCard.id] = next;
      delete progress.mastered[currentCard.id];
      window.SecPlusSRS?.recordStudyActivity(currentCard.dominio);
      writeProgress();
      pickNextCard();
      render();
    });

    mount.querySelector("#glNextCardBtn")?.addEventListener("click", () => {
      pickNextCard();
      render();
    });

    mount.querySelectorAll("[data-gl-quiz]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (quizPicked || !currentCard) return;
        quizPicked = btn.dataset.glQuiz;
        const ok = quizPicked === currentCard.id;
        if (!progress.srs) progress.srs = {};
        const next = window.SecPlusSRS?.advance(progress.srs[currentCard.id], ok);
        if (next) progress.srs[currentCard.id] = next;
        window.SecPlusSRS?.recordStudyActivity(currentCard.dominio);
        if (ok) {
          quizStreak += 1;
          if (quizStreak > progress.bestStreak) progress.bestStreak = quizStreak;
          progress.mastered[currentCard.id] = true;
        } else {
          quizStreak = 0;
        }
        writeProgress();
        render();
      });
    });
  }

  async function ensureLoaded() {
    if (dataset) return;
    const res = await fetch(deps.siteUrl("data/glosario-sy0-701.json"));
    if (!res.ok) throw new Error(`No se pudo cargar data/glosario-sy0-701.json (${res.status})`);
    dataset = await res.json();
  }

  window.GlossaryEngine = {
    init(sharedDeps) {
      deps = sharedDeps;
    },
    async open() {
      isActive = true;
      searchQuery = "";
      deps.content.innerHTML = '<div class="loading-state">Cargando glosario y puertos...</div>';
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
      if (opts.tab) activeTab = opts.tab;
      if (opts.pool) practicePool = opts.pool;
      if (opts.domain !== undefined) filterDomain = opts.domain;
      currentCard = null;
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
      visibleLimit = PAGE_SIZE;
      if (isActive) render();
    },
    refreshStorage() {
      progress = readProgress();
      lang = readLang();
      if (isActive) render();
    }
  };
})();
