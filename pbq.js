(function () {
  "use strict";

  const STORAGE_PROGRESS_KEY = "secplus_pbq_progress_v1";
  const STORAGE_LANG_KEY = "secplus_pbq_lang";

  const TYPE_LABELS = {
    matching: { es: "Emparejamiento", en: "Matching" },
    configuration: { es: "Configuración / ACL", en: "Configuration / ACL" },
    ordering: { es: "Ordenación / Firewall", en: "Ordering / Firewall" },
    sort: { es: "Clasificación", en: "Categorization" },
    evidence: { es: "Análisis de logs", en: "Log / Evidence" },
    "word-bank": { es: "Banco de palabras", en: "Word Bank" },
    choice: { es: "Selección de escenario", en: "Scenario Choice" },
    hotspot: { es: "Diagrama interactivo", en: "Topology Hotspot" },
    slider: { es: "Cálculo numérico", en: "Numeric Slider" },
    "multi-step": { es: "Multipaso", en: "Multi-step" }
  };

  let deps = null;
  let manifest = null;
  let metodologia = null;
  let allPbqs = [];
  let isActive = false;
  let guideOpen = false;
  let filtersOpen = false;
  let lang = readStoredLang();
  let progress = readStoredProgress();

  // Filter & selection state
  let filterDomain = "";
  let filterType = "";
  let filterOrigin = "";
  let filterStatus = "";
  let searchQuery = "";
  let activePbqId = null;

  // Per-PBQ interactive state (preserved across ES/EN toggle!)
  const draftState = new Map();
  const hintOpenSet = new Set();
  const gradedState = new Map();

  function readStoredLang() {
    try {
      const val = localStorage.getItem(STORAGE_LANG_KEY);
      return val === "en" ? "en" : "es";
    } catch {
      return "es";
    }
  }

  function writeStoredLang(value) {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, value);
    } catch {}
  }

  function readStoredProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeStoredProgress() {
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(progress));
    } catch {}
  }

  function esc(value) {
    return deps.escapeHtml(String(value ?? ""));
  }

  function norm(value) {
    return deps.normalizeSearchText(String(value ?? ""));
  }

  function t(esText, enText) {
    return lang === "en" ? enText : esText;
  }

  function seededShuffle(list, seedStr) {
    const arr = [...list];
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i += 1) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (let i = arr.length - 1; i > 0; i -= 1) {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      const j = (h >>> 0) % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function ensureDraft(pbq) {
    if (!draftState.has(pbq.id)) {
      draftState.set(pbq.id, buildInitialDraft(pbq, pbq.id));
    }
    return draftState.get(pbq.id);
  }

  function buildInitialDraft(item, seedPrefix) {
    if (item.tipo === "matching") return { matches: {} };
    if (item.tipo === "configuration") return { fields: {} };
    if (item.tipo === "ordering") {
      let order = seededShuffle(item.items.map((it) => it.id), `${seedPrefix}-ord`);
      if (order.length > 1 && order.every((id, idx) => id === item.correctOrder[idx])) {
        [order[0], order[1]] = [order[1], order[0]];
      }
      return { order };
    }
    if (item.tipo === "sort") return { buckets: {} };
    if (item.tipo === "evidence") return { lines: [] };
    if (item.tipo === "word-bank") return { blanks: {} };
    if (item.tipo === "choice") return { options: [] };
    if (item.tipo === "hotspot") return { regionId: "" };
    if (item.tipo === "slider") {
      const mid = Math.round(((item.min + item.max) / 2) / (item.step || 1)) * (item.step || 1);
      return { value: mid };
    }
    if (item.tipo === "multi-step") {
      const steps = {};
      item.steps.forEach((st, idx) => {
        steps[st.id || `s${idx}`] = buildInitialDraft(st, `${seedPrefix}-${st.id || idx}`);
      });
      return { steps };
    }
    return {};
  }

  function resetDraft(pbq) {
    draftState.set(pbq.id, buildInitialDraft(pbq, `${pbq.id}-${Date.now()}`));
    gradedState.delete(pbq.id);
  }

  function localizedText(pbq, targetLang = lang) {
    const src = targetLang === "en" ? pbq.en : (pbq.es || pbq.en);
    return {
      title: src?.title || pbq.en?.title || pbq.id,
      prompt: src?.prompt || pbq.en?.prompt || "",
      context: src?.context || "",
      hint: src?.hint || "",
      explanation: src?.explanation || ""
    };
  }

  function typeLabel(tipo, targetLang = lang) {
    const entry = TYPE_LABELS[tipo];
    if (!entry) return tipo;
    return targetLang === "en" ? entry.en : entry.es;
  }

  function statusFor(pbqId) {
    return progress[pbqId]?.status || "pending";
  }

  function statusMarker(pbqId) {
    const st = statusFor(pbqId);
    if (st === "correct") return "✓";
    if (st === "partial") return "~";
    if (st === "incorrect") return "✗";
    return " ";
  }

  function filteredPbqs() {
    const q = norm(searchQuery);
    return allPbqs.filter((pbq) => {
      if (filterDomain && pbq.dominio !== filterDomain) return false;
      if (filterType && pbq.tipo !== filterType) return false;
      if (filterOrigin && pbq.origen !== filterOrigin) return false;
      if (filterStatus) {
        const st = statusFor(pbq.id);
        if (filterStatus === "pending" && st !== "pending") return false;
        if (filterStatus === "correct" && st !== "correct") return false;
        if (filterStatus === "review" && st !== "partial" && st !== "incorrect") return false;
      }
      if (q) {
        const hay = norm(
          `${pbq.id} ${pbq.objetivo} ${pbq.en?.title} ${pbq.en?.prompt} ${pbq.en?.context} ${pbq.es?.title} ${pbq.es?.prompt} ${pbq.es?.context} ${pbq.origenLabel}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function ensureActivePbq(list) {
    if (!list.length) {
      activePbqId = null;
      return null;
    }
    const found = list.find((p) => p.id === activePbqId);
    if (found) return found;
    activePbqId = list[0].id;
    return list[0];
  }

  function gradeUnit(item, draft) {
    if (item.tipo === "matching") {
      let earned = 0;
      const details = {};
      item.rows.forEach((r) => {
        const picked = draft.matches?.[r.id] || "";
        const ok = picked === r.correctOptionId;
        if (ok) earned += 1;
        details[r.id] = { ok, picked, expected: r.correctOptionId };
      });
      return { earned, total: item.rows.length, details };
    }
    if (item.tipo === "configuration") {
      let earned = 0;
      const details = {};
      item.fields.forEach((f) => {
        const picked = draft.fields?.[f.id] || "";
        const ok = picked === f.correctOptionId;
        if (ok) earned += 1;
        details[f.id] = { ok, picked, expected: f.correctOptionId };
      });
      return { earned, total: item.fields.length, details };
    }
    if (item.tipo === "ordering") {
      let earned = 0;
      const details = {};
      const order = Array.isArray(draft.order) ? draft.order : [];
      item.correctOrder.forEach((expectedId, idx) => {
        const pickedId = order[idx] || "";
        const ok = pickedId === expectedId;
        if (ok) earned += 1;
        details[idx] = { ok, picked: pickedId, expected: expectedId };
      });
      return { earned, total: item.correctOrder.length, details };
    }
    if (item.tipo === "sort") {
      let earned = 0;
      const details = {};
      item.items.forEach((it) => {
        const picked = draft.buckets?.[it.id] || "";
        const ok = picked === it.correctBucketId;
        if (ok) earned += 1;
        details[it.id] = { ok, picked, expected: it.correctBucketId };
      });
      return { earned, total: item.items.length, details };
    }
    if (item.tipo === "evidence") {
      const pickedSet = new Set(draft.lines || []);
      const correctSet = new Set(item.correctLineIds);
      let hits = 0;
      let wrongPicks = 0;
      const details = {};
      item.artifact.lines.forEach((line) => {
        const picked = pickedSet.has(line.id);
        const shouldPick = correctSet.has(line.id);
        if (picked && shouldPick) {
          hits += 1;
          details[line.id] = "hit";
        } else if (picked && !shouldPick) {
          wrongPicks += 1;
          details[line.id] = "wrong";
        } else if (!picked && shouldPick) {
          details[line.id] = "missed";
        } else {
          details[line.id] = "neutral";
        }
      });
      const earned = Math.max(0, hits - wrongPicks);
      return { earned, total: correctSet.size, details };
    }
    if (item.tipo === "word-bank") {
      let earned = 0;
      const details = {};
      item.blanks.forEach((b) => {
        const picked = draft.blanks?.[b.id] || "";
        const ok = picked === b.correctOptionId;
        if (ok) earned += 1;
        details[b.id] = { ok, picked, expected: b.correctOptionId };
      });
      return { earned, total: item.blanks.length, details };
    }
    if (item.tipo === "choice") {
      const pickedSet = new Set(draft.options || []);
      const correctSet = new Set(item.correctOptionIds);
      const isSingle = correctSet.size === 1;
      if (isSingle) {
        const ok = pickedSet.size === 1 && [...pickedSet][0] === [...correctSet][0];
        return { earned: ok ? 1 : 0, total: 1, details: { pickedSet, correctSet } };
      }
      let hits = 0;
      let wrong = 0;
      pickedSet.forEach((id) => {
        if (correctSet.has(id)) hits += 1;
        else wrong += 1;
      });
      const earned = Math.max(0, hits - wrong);
      return { earned, total: correctSet.size, details: { pickedSet, correctSet } };
    }
    if (item.tipo === "hotspot") {
      const region = item.regions.find((r) => r.id === draft.regionId);
      const ok = Boolean(region?.correct);
      return { earned: ok ? 1 : 0, total: 1, details: { picked: draft.regionId || "" } };
    }
    if (item.tipo === "slider") {
      const val = Number(draft.value);
      const tol = Number(item.tolerance || 0);
      const ok = Number.isFinite(val) && Math.abs(val - item.correctValue) <= tol;
      return { earned: ok ? 1 : 0, total: 1, details: { picked: val, expected: item.correctValue, tolerance: tol } };
    }
    if (item.tipo === "multi-step") {
      let earned = 0;
      let total = 0;
      const stepResults = {};
      item.steps.forEach((st, idx) => {
        const key = st.id || `s${idx}`;
        const res = gradeUnit(st, draft.steps?.[key] || buildInitialDraft(st, key));
        earned += res.earned;
        total += res.total;
        stepResults[key] = res;
      });
      return { earned, total, details: stepResults };
    }
    return { earned: 0, total: 1, details: {} };
  }

  function submitPbq(pbq) {
    const draft = ensureDraft(pbq);
    const result = gradeUnit(pbq, draft);
    const pct = result.total > 0 ? Math.round((result.earned / result.total) * 100) : 0;
    const status = pct === 100 ? "correct" : pct > 0 ? "partial" : "incorrect";
    gradedState.set(pbq.id, { ...result, pct, status });

    const prev = progress[pbq.id];
    progress[pbq.id] = {
      status,
      score: pct,
      earned: result.earned,
      total: result.total,
      attempts: (prev?.attempts || 0) + 1,
      updatedAt: new Date().toISOString()
    };
    window.SecPlusSRS?.recordStudyActivity(pbq.dominio);
    writeStoredProgress();
    render();
  }

  function renderMethodologyHtml() {
    if (!metodologia) return "";
    const content = lang === "en" ? metodologia.en : metodologia.es;
    if (!content) return "";
    return `
      <section class="pbq-guide-panel" aria-label="${esc(content.title)}">
        <div class="pbq-guide-head">
          <h2>${esc(content.title)}</h2>
          <span class="pbq-lang-pill">${lang === "en" ? "Original (EN)" : "Español (ES)"}</span>
        </div>
        <p class="pbq-guide-intro">${esc(content.intro)}</p>
        <div class="pbq-guide-grid">
          ${content.sections.map((sec) => `
            <article class="pbq-guide-card">
              <h3>${esc(sec.title)}</h3>
              <ul>
                ${sec.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}
              </ul>
            </article>
          `).join("")}
        </div>
      </section>
    `;
  }

  function renderArtifact(artifact, lt = t) {
    if (!artifact?.lines?.length) return "";
    return `
      <div class="pbq-artifact">
        <div class="pbq-artifact-label">${esc(artifact.label || lt("Evidencia / Escenario", "Evidence / Scenario"))}</div>
        <pre class="pbq-artifact-pre">${artifact.lines.map((l) => esc(l.text)).join("\n")}</pre>
      </div>
    `;
  }

  function renderUnitInteractive(item, draft, graded, pathPrefix, options = {}) {
    const disabledAttr = graded ? " disabled" : "";
    const activeLang = options.lang || lang;
    const lt = (esText, enText) => (activeLang === "en" ? enText : esText);

    if (item.tipo === "matching") {
      const optList = seededShuffle(item.options, `${pathPrefix}-opts`);
      const optMap = new Map(item.options.map((o) => [o.id, o.text]));
      return `
        <div class="pbq-matching-list">
          ${item.rows.map((r) => {
            const val = draft.matches?.[r.id] || "";
            const det = graded?.details?.[r.id];
            const rowClass = det ? (det.ok ? " is-correct" : " is-incorrect") : "";
            return `
              <div class="pbq-matching-row${rowClass}">
                <label class="pbq-row-label" for="pbq-${esc(pathPrefix)}-${esc(r.id)}">${esc(r.label)}</label>
                <select id="pbq-${esc(pathPrefix)}-${esc(r.id)}" class="pbq-select" data-pbq-path="${esc(pathPrefix)}" data-kind="matching" data-row-id="${esc(r.id)}"${disabledAttr}>
                  <option value="">${esc(lt("Selecciona una opción...", "Select an option..."))}</option>
                  ${optList.map((o) => `<option value="${esc(o.id)}"${val === o.id ? " selected" : ""}>${esc(o.text)}</option>`).join("")}
                </select>
                ${det && !det.ok ? `<div class="pbq-field-feedback">${esc(lt("Correcta:", "Correct:"))} <strong>${esc(optMap.get(det.expected) || "")}</strong></div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    if (item.tipo === "configuration") {
      return `
        ${renderArtifact(item.artifact, lt)}
        <div class="pbq-config-list">
          ${item.fields.map((f) => {
            const val = draft.fields?.[f.id] || "";
            const det = graded?.details?.[f.id];
            const optMap = new Map(f.options.map((o) => [o.id, o.text]));
            const rowClass = det ? (det.ok ? " is-correct" : " is-incorrect") : "";
            return `
              <div class="pbq-config-row${rowClass}">
                <label class="pbq-row-label" for="pbq-${esc(pathPrefix)}-${esc(f.id)}">${esc(f.label)}</label>
                <select id="pbq-${esc(pathPrefix)}-${esc(f.id)}" class="pbq-select" data-pbq-path="${esc(pathPrefix)}" data-kind="configuration" data-field-id="${esc(f.id)}"${disabledAttr}>
                  <option value="">${esc(lt("Selecciona...", "Select..."))}</option>
                  ${f.options.map((o) => `<option value="${esc(o.id)}"${val === o.id ? " selected" : ""}>${esc(o.text)}</option>`).join("")}
                </select>
                ${det && !det.ok ? `<div class="pbq-field-feedback">${esc(lt("Correcta:", "Correct:"))} <strong>${esc(optMap.get(det.expected) || "")}</strong></div>` : ""}
                ${graded && f.explanation ? `<div class="pbq-field-explain">${esc(f.explanation)}</div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    if (item.tipo === "ordering") {
      const itemMap = new Map(item.items.map((it) => [it.id, it.text]));
      const order = Array.isArray(draft.order) ? draft.order : item.items.map((it) => it.id);
      const policyList = !options.hidePolicy && Array.isArray(item.policy) && item.policy.length
        ? `<div class="pbq-policy-box"><strong>${esc(lt("Requisitos de política", "Policy requirements"))}</strong><ul>${item.policy.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
        : "";
      return `
        ${policyList}
        <p class="pbq-helper-note">${esc(lt("Ordena de arriba hacia abajo usando las flechas ▲ / ▼ o arrastrando las filas.", "Order from top to bottom using ▲ / ▼ buttons or dragging rows."))}</p>
        <ol class="pbq-order-list" data-pbq-path="${esc(pathPrefix)}" data-kind="ordering">
          ${order.map((id, idx) => {
            const det = graded?.details?.[idx];
            const cls = det ? (det.ok ? " is-correct" : " is-incorrect") : "";
            const expectedText = det && !det.ok ? itemMap.get(det.expected) || "" : "";
            return `
              <li class="pbq-order-item${cls}" draggable="${graded ? "false" : "true"}" data-pbq-path="${esc(pathPrefix)}" data-index="${idx}" data-item-id="${esc(id)}">
                <span class="pbq-order-pos">${idx + 1}</span>
                <span class="pbq-order-text">${esc(itemMap.get(id) || id)}</span>
                <span class="pbq-order-controls">
                  <button type="button" class="pbq-move-btn" data-move="up" data-pbq-path="${esc(pathPrefix)}" data-index="${idx}" aria-label="${esc(lt("Subir", "Move up"))}"${graded || idx === 0 ? " disabled" : ""}>▲</button>
                  <button type="button" class="pbq-move-btn" data-move="down" data-pbq-path="${esc(pathPrefix)}" data-index="${idx}" aria-label="${esc(lt("Bajar", "Move down"))}"${graded || idx === order.length - 1 ? " disabled" : ""}>▼</button>
                </span>
                ${expectedText ? `<div class="pbq-field-feedback pbq-order-feedback">${esc(lt("En esta posición debería ir:", "Expected in this position:"))} <strong>${esc(expectedText)}</strong></div>` : ""}
              </li>
            `;
          }).join("")}
        </ol>
      `;
    }

    if (item.tipo === "sort") {
      const bucketMap = new Map(item.buckets.map((b) => [b.id, b.label]));
      return `
        <div class="pbq-bucket-chips">
          <span class="pbq-chips-label">${esc(lt("Categorías:", "Categories:"))}</span>
          ${item.buckets.map((b) => `<span class="pbq-chip">${esc(b.label)}</span>`).join("")}
        </div>
        <div class="pbq-sort-list">
          ${item.items.map((it) => {
            const val = draft.buckets?.[it.id] || "";
            const det = graded?.details?.[it.id];
            const cls = det ? (det.ok ? " is-correct" : " is-incorrect") : "";
            return `
              <div class="pbq-sort-row${cls}">
                <label class="pbq-row-label" for="pbq-${esc(pathPrefix)}-${esc(it.id)}">${esc(it.text)}</label>
                <select id="pbq-${esc(pathPrefix)}-${esc(it.id)}" class="pbq-select" data-pbq-path="${esc(pathPrefix)}" data-kind="sort" data-item-id="${esc(it.id)}"${disabledAttr}>
                  <option value="">${esc(lt("Asignar categoría...", "Assign category..."))}</option>
                  ${item.buckets.map((b) => `<option value="${esc(b.id)}"${val === b.id ? " selected" : ""}>${esc(b.label)}</option>`).join("")}
                </select>
                ${det && !det.ok ? `<div class="pbq-field-feedback">${esc(lt("Correcta:", "Correct:"))} <strong>${esc(bucketMap.get(det.expected) || "")}</strong></div>` : ""}
                ${graded && it.rationale ? `<div class="pbq-field-explain">${esc(it.rationale)}</div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    if (item.tipo === "evidence") {
      const selected = new Set(draft.lines || []);
      const countLabel = `${lt("Seleccionadas:", "Selected:")} ${selected.size}/${item.selectCount}`;
      return `
        <div class="pbq-artifact">
          <div class="pbq-artifact-head">
            <span class="pbq-artifact-label">${esc(item.artifact.label || lt("Registros / Evidencia", "Logs / Evidence"))}</span>
            <span class="pbq-select-counter">${esc(countLabel)}</span>
          </div>
          <div class="pbq-evidence-list">
            ${item.artifact.lines.map((line, idx) => {
              const isPicked = selected.has(line.id);
              const state = graded?.details?.[line.id] || "";
              const cls = [
                isPicked ? "is-picked" : "",
                state === "hit" ? "is-correct" : "",
                state === "wrong" ? "is-incorrect" : "",
                state === "missed" ? "is-missed" : ""
              ].filter(Boolean).join(" ");
              const badge = state === "hit"
                ? lt("Correcta", "Hit")
                : state === "wrong"
                  ? lt("Incorrecta", "Wrong")
                  : state === "missed"
                    ? lt("Faltó marcar", "Missed")
                    : "";
              return `
                <button type="button" class="pbq-evidence-line ${cls}" data-pbq-path="${esc(pathPrefix)}" data-kind="evidence" data-line-id="${esc(line.id)}" aria-pressed="${isPicked}"${disabledAttr}>
                  <span class="pbq-line-num">${idx + 1}</span>
                  <code class="pbq-line-text">${esc(line.text)}</code>
                  ${badge ? `<span class="pbq-line-badge">${esc(badge)}</span>` : ""}
                </button>
                ${graded && line.rationale ? `<div class="pbq-line-rationale">${esc(line.rationale)}</div>` : ""}
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    if (item.tipo === "word-bank") {
      const bankMap = new Map(item.bank.map((w) => [w.id, w.text]));
      const usedSet = new Set(Object.values(draft.blanks || {}).filter(Boolean));
      return `
        <div class="pbq-bucket-chips">
          <span class="pbq-chips-label">${esc(lt("Banco de palabras:", "Word bank:"))}</span>
          ${item.bank.map((w) => `<span class="pbq-chip${usedSet.has(w.id) ? " is-used" : ""}">${esc(w.text)}</span>`).join("")}
        </div>
        <div class="pbq-config-list">
          ${item.blanks.map((b, idx) => {
            const val = draft.blanks?.[b.id] || "";
            const det = graded?.details?.[b.id];
            const cls = det ? (det.ok ? " is-correct" : " is-incorrect") : "";
            return `
              <div class="pbq-config-row${cls}">
                <label class="pbq-row-label" for="pbq-${esc(pathPrefix)}-${esc(b.id)}">${idx + 1}. ${esc(b.label)}</label>
                <select id="pbq-${esc(pathPrefix)}-${esc(b.id)}" class="pbq-select" data-pbq-path="${esc(pathPrefix)}" data-kind="word-bank" data-blank-id="${esc(b.id)}"${disabledAttr}>
                  <option value="">${esc(lt("Elegir término...", "Choose term..."))}</option>
                  ${item.bank.map((w) => `<option value="${esc(w.id)}"${val === w.id ? " selected" : ""}>${esc(w.text)}</option>`).join("")}
                </select>
                ${det && !det.ok ? `<div class="pbq-field-feedback">${esc(lt("Correcta:", "Correct:"))} <strong>${esc(bankMap.get(det.expected) || "")}</strong></div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    if (item.tipo === "choice") {
      const isMulti = item.correctOptionIds.length > 1;
      const inputType = isMulti ? "checkbox" : "radio";
      const pickedSet = new Set(draft.options || []);
      const correctSet = new Set(item.correctOptionIds);
      return `
        ${isMulti ? `<p class="pbq-helper-note">${esc(lt(`Selecciona ${item.correctOptionIds.length} opciones.`, `Select ${item.correctOptionIds.length} options.`))}</p>` : ""}
        <div class="pbq-choice-list">
          ${item.options.map((o) => {
            const checked = pickedSet.has(o.id);
            let cls = "";
            if (graded) {
              if (correctSet.has(o.id)) cls = " is-correct";
              else if (checked && !correctSet.has(o.id)) cls = " is-incorrect";
            }
            return `
              <label class="pbq-choice-item${cls}">
                <input type="${inputType}" name="pbq-choice-${esc(pathPrefix)}" value="${esc(o.id)}" data-pbq-path="${esc(pathPrefix)}" data-kind="choice" data-multi="${isMulti}"${checked ? " checked" : ""}${disabledAttr}>
                <span class="pbq-choice-text">${esc(o.text)}</span>
                ${graded && o.rationale ? `<span class="pbq-choice-rationale">${esc(o.rationale)}</span>` : ""}
              </label>
            `;
          }).join("")}
        </div>
      `;
    }

    if (item.tipo === "hotspot") {
      const picked = draft.regionId || "";
      return `
        <div class="pbq-hotspot-wrap">
          <svg class="pbq-hotspot-svg" viewBox="0 0 100 100" role="group" aria-label="${esc(lt("Diagrama de topología interactivo", "Interactive topology diagram"))}">
            <rect x="0" y="0" width="100" height="100" rx="3" class="pbq-hotspot-bg" />
            ${item.regions.map((r) => {
              const isPicked = picked === r.id;
              let cls = "pbq-hotspot-region";
              if (isPicked) cls += " is-picked";
              if (graded) {
                if (r.correct) cls += " is-correct";
                else if (isPicked && !r.correct) cls += " is-incorrect";
              }
              const w = Math.max(4, r.x2 - r.x1);
              const h = Math.max(4, r.y2 - r.y1);
              const cx = r.x1 + w / 2;
              const cy = r.y1 + h / 2;
              return `
                <g class="${cls}" data-pbq-path="${esc(pathPrefix)}" data-kind="hotspot" data-region-id="${esc(r.id)}" role="button" tabindex="0" aria-pressed="${isPicked}" aria-label="${esc(r.label)}">
                  <rect x="${r.x1}" y="${r.y1}" width="${w}" height="${h}" rx="2.5" />
                  <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle">${esc(r.label)}</text>
                </g>
              `;
            }).join("")}
          </svg>
          <div class="pbq-hotspot-buttons">
            ${item.regions.map((r) => {
              const isPicked = picked === r.id;
              let cls = "pbq-hotspot-btn";
              if (isPicked) cls += " is-picked";
              if (graded) {
                if (r.correct) cls += " is-correct";
                else if (isPicked && !r.correct) cls += " is-incorrect";
              }
              return `<button type="button" class="${cls}" data-pbq-path="${esc(pathPrefix)}" data-kind="hotspot" data-region-id="${esc(r.id)}"${disabledAttr}>${esc(r.label)}</button>`;
            }).join("")}
          </div>
          ${graded ? item.regions.filter((r) => r.rationale && (r.correct || r.id === picked)).map((r) => `<div class="pbq-field-explain"><strong>${esc(r.label)}:</strong> ${esc(r.rationale)}</div>`).join("") : ""}
        </div>
      `;
    }

    if (item.tipo === "slider") {
      const val = Number(draft.value ?? item.min);
      const det = graded?.details;
      const cls = det ? (Math.abs(val - item.correctValue) <= (item.tolerance || 0) ? " is-correct" : " is-incorrect") : "";
      return `
        <div class="pbq-slider-wrap${cls}">
          <div class="pbq-slider-readout">
            <span id="pbq-slider-val-${esc(pathPrefix)}" class="pbq-slider-value">${esc(val)} ${esc(item.unit || "")}</span>
            <span class="pbq-slider-range">${esc(item.min)} – ${esc(item.max)} ${esc(item.unit || "")}</span>
          </div>
          <input type="range" class="pbq-slider-input" min="${esc(item.min)}" max="${esc(item.max)}" step="${esc(item.step || 1)}" value="${esc(val)}" data-pbq-path="${esc(pathPrefix)}" data-kind="slider"${disabledAttr}>
          ${det ? `<div class="pbq-field-feedback">${esc(lt("Valor correcto:", "Correct value:"))} <strong>${esc(item.correctValue)} ${esc(item.unit || "")}</strong>${item.tolerance ? ` (±${esc(item.tolerance)})` : ""}</div>` : ""}
        </div>
      `;
    }

    if (item.tipo === "multi-step") {
      const policyList = Array.isArray(item.policy) && item.policy.length
        ? `<div class="pbq-policy-box"><strong>${esc(lt("Requisitos de política", "Policy requirements"))}</strong><ul>${item.policy.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`
        : "";
      return `
        ${policyList}
        <div class="pbq-steps">
          ${item.steps.map((st, idx) => {
            const key = st.id || `s${idx}`;
            const stDraft = draft.steps?.[key] || buildInitialDraft(st, key);
            const stGraded = graded?.details?.[key] || null;
            const badge = stGraded
              ? `<span class="pbq-step-score ${stGraded.earned === stGraded.total ? "ok" : stGraded.earned > 0 ? "partial" : "bad"}">${stGraded.earned}/${stGraded.total}</span>`
              : "";
            return `
              <section class="pbq-step-card">
                <div class="pbq-step-head">
                  <span class="pbq-step-label">${esc(lt(`Paso ${idx + 1}`, `Step ${idx + 1}`))}</span>
                  ${badge}
                </div>
                <p class="pbq-step-prompt">${esc(st.prompt)}</p>
                ${renderUnitInteractive(st, stDraft, stGraded, `${pathPrefix}::${key}`, { hidePolicy: true, lang: activeLang })}
                ${graded && st.explanation ? `<p class="pbq-step-explain"><strong>${esc(lt("Explicación:", "Explanation:"))}</strong> ${esc(st.explanation)}</p>` : ""}
              </section>
            `;
          }).join("")}
        </div>
      `;
    }

    return "";
  }

  function resolveTargetInDraft(rootPbq, rootDraft, pathStr) {
    const parts = pathStr.split("::");
    let item = rootPbq;
    let draft = rootDraft;
    for (let i = 1; i < parts.length; i += 1) {
      const key = parts[i];
      const nextItem = item.steps.find((st, idx) => (st.id || `s${idx}`) === key);
      if (!nextItem) return null;
      item = nextItem;
      if (!draft.steps) draft.steps = {};
      if (!draft.steps[key]) draft.steps[key] = buildInitialDraft(item, key);
      draft = draft.steps[key];
    }
    return { item, draft };
  }

  function resolveTarget(pbq, pathStr) {
    return resolveTargetInDraft(pbq, ensureDraft(pbq), pathStr);
  }

  function bindUnitInteractive(container, rootPbq, rootDraft, onChange, isGraded = false) {
    const notify = (needsRerender) => {
      if (typeof onChange === "function") onChange(needsRerender);
    };

    container.querySelectorAll("select[data-pbq-path]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const target = resolveTargetInDraft(rootPbq, rootDraft, sel.dataset.pbqPath);
        if (!target) return;
        const kind = sel.dataset.kind;
        if (kind === "matching") {
          target.draft.matches[sel.dataset.rowId] = sel.value;
          notify(false);
        } else if (kind === "configuration") {
          target.draft.fields[sel.dataset.fieldId] = sel.value;
          notify(false);
        } else if (kind === "sort") {
          target.draft.buckets[sel.dataset.itemId] = sel.value;
          notify(false);
        } else if (kind === "word-bank") {
          target.draft.blanks[sel.dataset.blankId] = sel.value;
          notify(true);
        }
      });
    });

    container.querySelectorAll('input[data-kind="choice"]').forEach((input) => {
      input.addEventListener("change", () => {
        const target = resolveTargetInDraft(rootPbq, rootDraft, input.dataset.pbqPath);
        if (!target) return;
        const isMulti = input.dataset.multi === "true";
        if (isMulti) {
          const set = new Set(target.draft.options || []);
          if (input.checked) set.add(input.value);
          else set.delete(input.value);
          target.draft.options = [...set];
        } else {
          target.draft.options = [input.value];
        }
        notify(false);
      });
    });

    container.querySelectorAll('button[data-kind="evidence"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = resolveTargetInDraft(rootPbq, rootDraft, btn.dataset.pbqPath);
        if (!target) return;
        const set = new Set(target.draft.lines || []);
        const lid = btn.dataset.lineId;
        if (set.has(lid)) set.delete(lid);
        else set.add(lid);
        target.draft.lines = [...set];
        notify(true);
      });
    });

    container.querySelectorAll('[data-kind="hotspot"]').forEach((el) => {
      const activate = () => {
        if (isGraded) return;
        const target = resolveTargetInDraft(rootPbq, rootDraft, el.dataset.pbqPath);
        if (!target) return;
        target.draft.regionId = el.dataset.regionId;
        notify(true);
      };
      el.addEventListener("click", activate);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          activate();
        }
      });
    });

    container.querySelectorAll('input[data-kind="slider"]').forEach((input) => {
      input.addEventListener("input", () => {
        const target = resolveTargetInDraft(rootPbq, rootDraft, input.dataset.pbqPath);
        if (!target) return;
        target.draft.value = Number(input.value);
        const readout = container.querySelector(`#pbq-slider-val-${CSS.escape(input.dataset.pbqPath)}`);
        if (readout) {
          readout.textContent = `${input.value} ${target.item.unit || ""}`.trim();
        }
        notify(false);
      });
    });

    container.querySelectorAll(".pbq-move-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = resolveTargetInDraft(rootPbq, rootDraft, btn.dataset.pbqPath);
        if (!target) return;
        const idx = Number(btn.dataset.index);
        const ord = target.draft.order;
        const swap = btn.dataset.move === "up" ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= ord.length) return;
        [ord[idx], ord[swap]] = [ord[swap], ord[idx]];
        notify(true);
      });
    });

    let dragInfo = null;
    container.querySelectorAll('.pbq-order-item[draggable="true"]').forEach((li) => {
      li.addEventListener("dragstart", () => {
        dragInfo = { path: li.dataset.pbqPath, index: Number(li.dataset.index) };
        li.classList.add("is-dragging");
      });
      li.addEventListener("dragend", () => {
        li.classList.remove("is-dragging");
        dragInfo = null;
      });
      li.addEventListener("dragover", (e) => {
        if (dragInfo && dragInfo.path === li.dataset.pbqPath) e.preventDefault();
      });
      li.addEventListener("drop", (e) => {
        if (!dragInfo || dragInfo.path !== li.dataset.pbqPath) return;
        e.preventDefault();
        const toIdx = Number(li.dataset.index);
        const fromIdx = dragInfo.index;
        if (fromIdx === toIdx) return;
        const target = resolveTargetInDraft(rootPbq, rootDraft, dragInfo.path);
        if (!target) return;
        const [moved] = target.draft.order.splice(fromIdx, 1);
        target.draft.order.splice(toIdx, 0, moved);
        notify(true);
      });
    });
  }

  function renderStats() {
    const total = allPbqs.length;
    let solved = 0;
    let review = 0;
    let scoreSum = 0;
    let attempted = 0;
    allPbqs.forEach((p) => {
      const pr = progress[p.id];
      if (!pr) return;
      attempted += 1;
      scoreSum += pr.score || 0;
      if (pr.status === "correct") solved += 1;
      else review += 1;
    });
    const pending = total - attempted;
    const avg = attempted > 0 ? `${Math.round(scoreSum / attempted)}%` : "--";
    return `
      <section class="pbq-stats">
        <div class="test-stat test-stat-emphasis">
          <span class="test-stat-value">${total}</span>
          <span class="test-stat-label">${esc(t("PBQs disponibles", "Available PBQs"))}</span>
        </div>
        <div class="test-stat">
          <span class="test-stat-value">${solved}</span>
          <span class="test-stat-label">${esc(t("Resueltos (100%)", "Solved (100%)"))}</span>
        </div>
        <div class="test-stat">
          <span class="test-stat-value">${review}</span>
          <span class="test-stat-label">${esc(t("Parciales / fallados", "Partial / missed"))}</span>
        </div>
        <div class="test-stat">
          <span class="test-stat-value">${pending}</span>
          <span class="test-stat-label">${esc(t("Pendientes", "Pending"))}</span>
        </div>
        <div class="test-stat">
          <span class="test-stat-value">${avg}</span>
          <span class="test-stat-label">${esc(t("Media intentos", "Average score"))}</span>
        </div>
      </section>
    `;
  }

  function render() {
    if (!isActive || !deps) return;
    const mount = deps.content;

    const list = filteredPbqs();
    const active = ensureActivePbq(list);
    const activeIdx = active ? list.findIndex((p) => p.id === active.id) : -1;

    const domainCounts = {};
    const typeCounts = {};
    const originCounts = {};
    const originLabels = {};
    allPbqs.forEach((p) => {
      domainCounts[p.dominio] = (domainCounts[p.dominio] || 0) + 1;
      typeCounts[p.tipo] = (typeCounts[p.tipo] || 0) + 1;
      originCounts[p.origen] = (originCounts[p.origen] || 0) + 1;
      originLabels[p.origen] = p.origenLabel;
    });

    const cardHtml = active ? (() => {
      const txt = localizedText(active);
      const draft = ensureDraft(active);
      const graded = gradedState.get(active.id) || null;
      const showHint = hintOpenSet.has(active.id);
      const domObj = deps.DOMAINS.find((d) => d.id === active.dominio);
      const status = statusFor(active.id);
      const statusText = status === "correct"
        ? t("Resuelto", "Solved")
        : status === "partial"
          ? t("Parcial", "Partial")
          : status === "incorrect"
            ? t("Revisar", "Needs review")
            : t("Pendiente", "Pending");

      return `
        <article class="pbq-card" data-pbq-id="${esc(active.id)}">
          <header class="pbq-card-header">
            <div class="pbq-card-badges">
              <span class="pbq-badge pbq-badge-domain">${esc(domObj?.number || active.dominio)}${active.objetivo ? ` · ${esc(active.objetivo)}` : ""}</span>
              <span class="pbq-badge">${esc(typeLabel(active.tipo))}</span>
              <span class="pbq-badge pbq-badge-muted">${esc(active.origenLabel)}</span>
              <span class="pbq-badge pbq-badge-status ${status}">${esc(statusText)}</span>
            </div>
            <div class="pbq-inline-lang" role="group" aria-label="${esc(t("Idioma del enunciado", "Prompt language"))}">
              <span class="pbq-inline-lang-label">${lang === "en" ? "Enunciado original (EN)" : "Español (ES)"}</span>
              <button type="button" class="pbq-lang-btn${lang === "es" ? " active" : ""}" data-pbq-lang="es">ES</button>
              <button type="button" class="pbq-lang-btn${lang === "en" ? " active" : ""}" data-pbq-lang="en">EN</button>
            </div>
          </header>

          <h2 class="pbq-card-title">${esc(txt.title)}</h2>
          <p class="pbq-card-prompt">${esc(txt.prompt)}</p>
          ${txt.context ? `<pre class="pbq-card-context">${esc(txt.context)}</pre>` : ""}

          ${showHint && txt.hint ? `<div class="pbq-hint-box"><strong>${esc(t("Pista:", "Hint:"))}</strong> ${esc(txt.hint)}</div>` : ""}

          <div class="pbq-interactive-area">
            ${renderUnitInteractive(active, draft, graded, active.id)}
          </div>

          ${graded ? `
            <div class="pbq-result-banner ${graded.status}" role="status">
              <strong>${graded.status === "correct" ? t("¡Excelente!", "Excellent!") : graded.status === "partial" ? t("Puntuación parcial:", "Partial credit:") : t("Necesita repaso:", "Needs review:")}</strong>
              ${graded.earned}/${graded.total} (${graded.pct}%)
            </div>
            ${txt.explanation ? `<div class="pbq-explanation"><strong>${esc(t("Explicación:", "Explanation:"))}</strong><p>${esc(txt.explanation)}</p></div>` : ""}
          ` : ""}

          <footer class="pbq-card-actions">
            ${txt.hint ? `<button type="button" id="pbqHintToggle" class="pbq-btn-secondary">${esc(showHint ? t("Ocultar pista", "Hide hint") : t("Ver pista", "Show hint"))}</button>` : ""}
            <button type="button" id="pbqRetryBtn" class="pbq-btn-secondary">${esc(t("Reintentar", "Retry"))}</button>
            ${!graded ? `<button type="button" id="pbqCheckBtn" class="pbq-btn-primary">${esc(t("Comprobar respuesta", "Check answer"))}</button>` : ""}
          </footer>
        </article>
      `;
    })() : `<div class="empty-state">${esc(t("No hay PBQs que coincidan con los filtros actuales.", "No PBQs match the current filters."))}</div>`;

    mount.innerHTML = `
      <div class="pbq-panel">
        <header class="pbq-topbar">
          <div class="pbq-heading">
            <span class="test-kicker">CompTIA Security+ (SY0-701)</span>
            <h1>${esc(t("Laboratorio de PBQs", "PBQ Practice Lab"))}</h1>
            <p>${esc(t("Practica ejercicios de rendimiento reales con corrección campo por campo, puntuación parcial y alternancia ES / EN sin perder tus respuestas.", "Practice realistic performance-based questions with per-field grading, partial credit, and instant ES / EN toggling without losing your answers."))}</p>
          </div>
          <div class="pbq-topbar-actions">
            <div class="pbq-lang-switch" role="group" aria-label="${esc(t("Cambiar idioma de los PBQs", "Switch PBQ language"))}">
              <button type="button" id="pbqLangEs" class="pbq-lang-btn${lang === "es" ? " active" : ""}" data-pbq-lang="es">ES</button>
              <button type="button" id="pbqLangEn" class="pbq-lang-btn${lang === "en" ? " active" : ""}" data-pbq-lang="en">EN</button>
            </div>
            <button type="button" id="pbqGuideToggle" class="pbq-btn-secondary">${esc(guideOpen ? t("Ocultar guía", "Hide guide") : t("Guía metodológica PBQ", "PBQ method guide"))}</button>
            <button type="button" id="pbqResetProgressBtn" class="pbq-btn-secondary">${esc(t("Reiniciar progreso", "Reset progress"))}</button>
          </div>
        </header>

        ${renderStats()}
        ${guideOpen ? renderMethodologyHtml() : ""}

        <details id="pbqFiltersDrawer" class="filters-drawer"${filtersOpen ? " open" : ""}>
          <summary class="filters-drawer-summary">
            <span>${esc(t("Filtros", "Filters"))}</span>
            ${(() => {
              const activeCount = [filterDomain, filterType, filterOrigin, filterStatus].filter(Boolean).length;
              return activeCount > 0
                ? `<span class="filters-drawer-badge">${activeCount} ${esc(activeCount === 1 ? t("activo", "active") : t("activos", "active"))}</span>`
                : `<span class="filters-drawer-meta">${esc(t(`${list.length} de ${allPbqs.length}`, `${list.length} of ${allPbqs.length}`))}</span>`;
            })()}
          </summary>
          <section class="pbq-filters" aria-label="${esc(t("Filtros de PBQ", "PBQ filters"))}">
            <label class="field-label">
              ${esc(t("Dominio", "Domain"))}
              <select id="pbqDomainFilter" class="pbq-filter-select">
                <option value="">${esc(t(`Todos (${allPbqs.length})`, `All (${allPbqs.length})`))}</option>
                ${deps.DOMAINS.map((d) => `<option value="${esc(d.id)}"${filterDomain === d.id ? " selected" : ""}>${esc(d.number)} (${domainCounts[d.id] || 0})</option>`).join("")}
              </select>
            </label>
            <label class="field-label">
              ${esc(t("Tipo de PBQ", "PBQ Type"))}
              <select id="pbqTypeFilter" class="pbq-filter-select">
                <option value="">${esc(t("Todos los tipos", "All types"))}</option>
                ${Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).map(([tp, cnt]) => `<option value="${esc(tp)}"${filterType === tp ? " selected" : ""}>${esc(typeLabel(tp))} (${cnt})</option>`).join("")}
              </select>
            </label>
            <label class="field-label">
              ${esc(t("Origen", "Source"))}
              <select id="pbqOriginFilter" class="pbq-filter-select">
                <option value="">${esc(t("Todos los orígenes", "All sources"))}</option>
                ${Object.entries(originCounts).sort((a, b) => b[1] - a[1]).map(([org, cnt]) => `<option value="${esc(org)}"${filterOrigin === org ? " selected" : ""}>${esc(originLabels[org] || org)} (${cnt})</option>`).join("")}
              </select>
            </label>
            <label class="field-label">
              ${esc(t("Estado", "Status"))}
              <select id="pbqStatusFilter" class="pbq-filter-select">
                <option value=""${filterStatus === "" ? " selected" : ""}>${esc(t("Todos", "All"))}</option>
                <option value="pending"${filterStatus === "pending" ? " selected" : ""}>${esc(t("Pendientes", "Pending"))}</option>
                <option value="correct"${filterStatus === "correct" ? " selected" : ""}>${esc(t("Resueltos (100%)", "Solved (100%)"))}</option>
                <option value="review"${filterStatus === "review" ? " selected" : ""}>${esc(t("Parciales / fallados", "Partial / missed"))}</option>
              </select>
            </label>
          </section>
        </details>

        <section class="pbq-nav-bar">
          <div class="pbq-nav-buttons">
            <button type="button" id="pbqPrevBtn" class="pbq-btn-secondary"${activeIdx <= 0 ? " disabled" : ""}>${esc(t("← Anterior", "← Prev"))}</button>
            <button type="button" id="pbqNextBtn" class="pbq-btn-secondary"${activeIdx < 0 || activeIdx >= list.length - 1 ? " disabled" : ""}>${esc(t("Siguiente →", "Next →"))}</button>
            <button type="button" id="pbqRandomBtn" class="pbq-btn-secondary"${list.length < 2 ? " disabled" : ""}>${esc(t("Aleatorio", "Random"))}</button>
          </div>
          <select id="pbqPicker" class="pbq-picker" aria-label="${esc(t("Seleccionar PBQ", "Select PBQ"))}"${list.length ? "" : " disabled"}>
            ${list.length
              ? list.map((p, i) => `<option value="${esc(p.id)}"${p.id === active?.id ? " selected" : ""}>[${statusMarker(p.id)}] ${i + 1}/${list.length} · ${esc(p.dominio.replace("dominio-", "D"))} · ${esc(localizedText(p).title)}</option>`).join("")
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

    mount.querySelectorAll("[data-pbq-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextLang = btn.dataset.pbqLang === "en" ? "en" : "es";
        if (nextLang === lang) return;
        lang = nextLang;
        writeStoredLang(lang);
        render();
      });
    });

    mount.querySelector("#pbqGuideToggle")?.addEventListener("click", () => {
      guideOpen = !guideOpen;
      render();
    });

    mount.querySelector("#pbqFiltersDrawer")?.addEventListener("toggle", (e) => {
      filtersOpen = e.currentTarget.open;
    });

    mount.querySelector("#pbqResetProgressBtn")?.addEventListener("click", () => {
      progress = {};
      gradedState.clear();
      draftState.clear();
      writeStoredProgress();
      render();
    });

    mount.querySelector("#pbqDomainFilter")?.addEventListener("change", (e) => {
      filterDomain = e.target.value;
      render();
    });
    mount.querySelector("#pbqTypeFilter")?.addEventListener("change", (e) => {
      filterType = e.target.value;
      render();
    });
    mount.querySelector("#pbqOriginFilter")?.addEventListener("change", (e) => {
      filterOrigin = e.target.value;
      render();
    });
    mount.querySelector("#pbqStatusFilter")?.addEventListener("change", (e) => {
      filterStatus = e.target.value;
      render();
    });

    mount.querySelector("#pbqPrevBtn")?.addEventListener("click", () => {
      if (activeIdx > 0) {
        activePbqId = list[activeIdx - 1].id;
        render();
      }
    });
    mount.querySelector("#pbqNextBtn")?.addEventListener("click", () => {
      if (activeIdx >= 0 && activeIdx < list.length - 1) {
        activePbqId = list[activeIdx + 1].id;
        render();
      }
    });
    mount.querySelector("#pbqRandomBtn")?.addEventListener("click", () => {
      if (list.length < 2) return;
      const pool = list.filter((p) => p.id !== activePbqId);
      activePbqId = pool[Math.floor(Math.random() * pool.length)].id;
      render();
    });
    mount.querySelector("#pbqPicker")?.addEventListener("change", (e) => {
      activePbqId = e.target.value;
      render();
    });

    if (!active) return;

    mount.querySelector("#pbqHintToggle")?.addEventListener("click", () => {
      if (hintOpenSet.has(active.id)) hintOpenSet.delete(active.id);
      else hintOpenSet.add(active.id);
      render();
    });
    mount.querySelector("#pbqRetryBtn")?.addEventListener("click", () => {
      resetDraft(active);
      render();
    });
    mount.querySelector("#pbqCheckBtn")?.addEventListener("click", () => {
      submitPbq(active);
    });

    bindUnitInteractive(mount, active, ensureDraft(active), (needsRerender) => {
      if (needsRerender) render();
    }, gradedState.has(active.id));
  }

  async function ensureLoaded() {
    if (manifest && allPbqs.length) return;
    const [mRes, gRes] = await Promise.all([
      fetch(deps.siteUrl("pbqs/manifest.json")),
      fetch(deps.siteUrl("pbqs/metodologia.json"))
    ]);
    if (!mRes.ok) throw new Error(`No se pudo cargar pbqs/manifest.json (${mRes.status})`);
    manifest = await mRes.json();
    metodologia = gRes.ok ? await gRes.json() : null;

    const loaded = await Promise.all(
      manifest.domains.map(async (dom) => {
        const res = await fetch(deps.siteUrl(dom.file));
        if (!res.ok) throw new Error(`No se pudo cargar ${dom.file} (${res.status})`);
        const data = await res.json();
        return data.items || [];
      })
    );
    allPbqs = loaded.flat();
  }

  window.PBQEngine = {
    init(sharedDeps) {
      deps = sharedDeps;
    },
    async open() {
      isActive = true;
      searchQuery = "";
      deps.content.innerHTML = '<div class="loading-state">Cargando banco de PBQs...</div>';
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
      filterType = opts.type || "";
      filterOrigin = opts.origin || "";
      filterStatus = opts.status || "";
      activePbqId = null;
      await this.open();
    },
    buildInitialDraft(pbq) {
      return buildInitialDraft(pbq, pbq.id);
    },
    renderInteractive(pbq, draft, gradedResult = null, targetLang = lang) {
      return renderUnitInteractive(pbq, draft, gradedResult, pbq.id, { lang: targetLang });
    },
    bindInteractive(container, pbq, draft, onChange, isGraded = false) {
      bindUnitInteractive(container, pbq, draft, onChange, isGraded);
    },
    grade(pbq, draft) {
      const res = gradeUnit(pbq, draft || buildInitialDraft(pbq, pbq.id));
      const pct = res.total > 0 ? Math.round((res.earned / res.total) * 100) : 0;
      return { ...res, pct };
    },
    localize(pbq, targetLang = lang) {
      return localizedText(pbq, targetLang);
    },
    typeLabel(tipo, targetLang = lang) {
      return typeLabel(tipo, targetLang);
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
      progress = readStoredProgress();
      lang = readStoredLang();
      draftState.clear();
      gradedState.clear();
      hintOpenSet.clear();
      if (isActive) render();
    }
  };
})();
