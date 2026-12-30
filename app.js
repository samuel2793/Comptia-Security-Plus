const DOMAINS = [
  {
    id: "dominio-1",
    number: "Dominio 1",
    title: "Conceptos generales de seguridad",
    path: "Dominio 1: Conceptos generales de seguridad",
    files: [
      "01.Controles de seguridad: comparar y contrastar distintos tipos de controles de seguridad.md",
      "02.Conceptos fundamentales de seguridad: resumir los conceptos fundamentales de seguridad.md",
      "03.Gestión de cambios: explicar la importancia de los procesos de gestión de cambios y su impacto en la seguridad.md",
      "04.Criptografía: explicar la importancia de utilizar soluciones criptográficas apropiadas.md"
    ]
  },
  {
    id: "dominio-2",
    number: "Dominio 2",
    title: "Amenazas, vulnerabilidades y mitigaciones",
    path: "Dominio 2: Amenazas, vulnerabilidades y mitigaciones",
    files: [
      "01.Actores de amenazas y motivaciones: comparar y contrastar actores de amenazas comunes y sus motivaciones.md",
      "02.Vectores de amenaza y superficies de ataque: explicar vectores de amenaza y superficies de ataque comunes.md",
      "03.Vulnerabilidades: explicar distintos tipos de vulnerabilidades.md",
      "04.Actividad maliciosa: dado un escenario, analizar indicadores de actividad maliciosa.md",
      "05.Técnicas de mitigación: explicar el propósito de las técnicas de mitigación utilizadas para proteger una organización.md"
    ]
  },
  {
    id: "dominio-3",
    number: "Dominio 3",
    title: "Arquitectura de seguridad",
    path: "Dominio 3: Arquitectura de seguridad",
    files: [
      "01.Modelos de arquitectura: comparar y contrastar las implicaciones de seguridad de distintos modelos de arquitectura.md",
      "02.Infraestructura empresarial segura: dado un escenario, aplicar principios de seguridad para proteger la infraestructura empresarial.md",
      "03.Protección de datos: comparar y contrastar conceptos y estrategias para proteger los datos.md",
      "04.Resiliencia y recuperación: explicar la importancia de la resiliencia y la recuperación dentro de la arquitectura de seguridad.md"
    ]
  },
  {
    id: "dominio-4",
    number: "Dominio 4",
    title: "Operaciones de seguridad",
    path: "Dominio 4: Operaciones de seguridad",
    files: [
      "01.Seguridad de recursos informáticos: dado un escenario, aplicar técnicas de seguridad comunes a recursos informáticos.md",
      "02.Gestión de activos: explicar las implicaciones de seguridad de una gestión adecuada de activos de hardware, software y datos.md",
      "03.Gestión de vulnerabilidades: explicar las distintas actividades asociadas con la gestión de vulnerabilidades.md",
      "04.Alertas y monitorización: explicar conceptos y herramientas de alertas y monitorización de seguridad.md",
      "05.Capacidades de seguridad empresarial: dado un escenario, modificar las capacidades de una organización para mejorar su seguridad.md",
      "06.Identity and Access Management (IAM): dado un escenario, implementar y mantener la gestión de identidades y accesos.md",
      "07.Automatización y orquestación: explicar la importancia de la automatización y la orquestación en las operaciones seguras.md",
      "08.Respuesta a incidentes: explicar las actividades apropiadas de respuesta a incidentes.md",
      "09.Investigación mediante fuentes de datos: dado un escenario, utilizar fuentes de datos para apoyar una investigación.md"
    ]
  },
  {
    id: "dominio-5",
    number: "Dominio 5",
    title: "Gestión y supervisión del programa de seguridad",
    path: "Dominio 5: Gestión y supervisión del programa de seguridad",
    files: [
      "01.Gobernanza de seguridad: resumir los elementos de una gobernanza de seguridad eficaz.md",
      "02.Gestión de riesgos: explicar los elementos del proceso de gestión de riesgos.md",
      "03.Riesgos de terceros: explicar los procesos relacionados con la evaluación y gestión de riesgos de terceros.md",
      "04.Cumplimiento: resumir los elementos de un cumplimiento de seguridad eficaz.md",
      "05.Auditorías y evaluaciones: explicar los distintos tipos de auditorías y evaluaciones.md",
      "06.Concienciación de seguridad: dado un escenario, implementar prácticas de concienciación en seguridad.md"
    ]
  }
];

const menu = document.querySelector("#domainMenu");
const tocList = document.querySelector("#tocList");
const content = document.querySelector("#content");
const searchInput = document.querySelector("#searchInput");
const globalSearchToggle = document.querySelector("#globalSearchToggle");
const toolsMenuButton = document.querySelector("#toolsMenuButton");
const toolsMenu = document.querySelector("#toolsMenu");
const themeToggleButton = document.querySelector("#themeToggleButton");
const shortcutsHelpButton = document.querySelector("#shortcutsHelpButton");
const shortcutsDialog = document.querySelector("#shortcutsDialog");
const closeShortcutsBtn = document.querySelector("#closeShortcutsBtn");
const epubButton = document.querySelector("#epubButton");
const printButton = document.querySelector("#printButton");
const exportProgressButton = document.querySelector("#exportProgressButton");
const importProgressButton = document.querySelector("#importProgressButton");
const importProgressInput = document.querySelector("#importProgressInput");
const summaryMenuButton = document.querySelector("#summaryMenuButton");
const testMenuButton = document.querySelector("#testMenuButton");
const pbqMenuButton = document.querySelector("#pbqMenuButton");
const glossaryMenuButton = document.querySelector("#glossaryMenuButton");
const boundaryMenuButton = document.querySelector("#boundaryMenuButton");
const progressMenuButton = document.querySelector("#progressMenuButton");
const menuToggle = document.querySelector("#menuToggle");
const menuBackdrop = document.querySelector("#menuBackdrop");

let activeDomain = null;
let activeLessons = [];
let activeSummary = null;
let testBatteries = [];
let currentTestRun = null;
let activeTestSelection = null;
let testDomainResizeHandler = null;
let viewRequestId = 0;
let activeMarks = [];
let activeMarkIndex = -1;
let globalSearchEnabled = false;
let globalSearchCorpus = null;
let globalSearchSeq = 0;
let pendingGlobalJump = null;
const textEncoder = new TextEncoder();
const baseUrl = new URL(".", document.baseURI);
const OFFICIAL_PASSING_SCORE = 750;
const OFFICIAL_SCORE_MIN = 100;
const OFFICIAL_SCORE_MAX = 900;
const EPUB_COVER_IMAGE = null;
const TEST_ORIGIN_ORDER = ["oficial", "gpt-2026", "udemy", "github", "piratebay", "otros"];
const TEST_PROGRESS_KEY = "secplus_test_progress_v1";
const TEST_SESSION_KEY = "secplus_test_session_v1";
const THEME_STORAGE_KEY = "secplus_theme";
let testLang = "es";

function readInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
}

function applyTheme(theme, persist = false) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", next === "dark" ? "#171316" : "#c43b43");
  if (themeToggleButton) {
    themeToggleButton.textContent = next === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
  }
  if (persist) {
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch {}
  }
}

function isEditableTarget(el) {
  if (!el || !(el instanceof Element)) return false;
  const tag = el.tagName?.toLowerCase();
  if (tag === "input") {
    const type = (el.getAttribute("type") || "text").toLowerCase();
    return type !== "radio" && type !== "checkbox" && type !== "button" && type !== "submit" && type !== "reset";
  }
  return tag === "textarea" || tag === "select" || el.isContentEditable;
}

function toggleActiveLanguageShortcut() {
  const switchPair = (esSel, enSel) => {
    const esBtn = document.querySelector(esSel);
    const enBtn = document.querySelector(enSel);
    if (!esBtn || !enBtn) return false;
    const isEnActive = enBtn.classList.contains("active");
    (isEnActive ? esBtn : enBtn).click();
    return true;
  };
  if (switchPair("#mockLangEs", "#mockLangEn")) return true;
  if (switchPair("#pbqLangEs", "#pbqLangEn")) return true;
  if (switchPair("#glossaryLangEs", "#glossaryLangEn")) return true;
  if (switchPair("#boundaryLangEs", "#boundaryLangEn")) return true;
  return switchPair('[data-test-lang="es"]', '[data-test-lang="en"]');
}

function nextViewRequest() {
  viewRequestId += 1;
  return viewRequestId;
}

function clearTestSession() {
  try { localStorage.removeItem(TEST_SESSION_KEY); } catch {}
}

function saveTestSession() {
  if (!currentTestRun || (currentTestRun.answers.length === 0 && currentTestRun.position === 0 && !currentTestRun.completed)) {
    clearTestSession();
    return;
  }
  const { battery, order, position, correct, currentAnswer, completed, answers } = currentTestRun;
  const orderRefs = order.map((idx) => {
    const q = battery.preguntas[idx];
    return q?.batteryId !== undefined ? `${q.batteryId}#${q.sourceIndex}` : null;
  });
  if (orderRefs.some((ref) => !ref)) return;
  const payload = {
    version: 1,
    savedAt: new Date().toISOString(),
    mode: battery.id === "missed-review" ? "missed-review" : "standard",
    selection: activeTestSelection,
    orderRefs,
    position,
    correct,
    currentAnswer,
    completed,
    answers: answers.map((a) => ({
      orderPos: Number.isInteger(a.orderPos) ? a.orderPos : 0,
      selected: a.selected,
      correct: Boolean(a.correct)
    }))
  };
  try { localStorage.setItem(TEST_SESSION_KEY, JSON.stringify(payload)); } catch {}
}

function restoreTestSession(batteries) {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(TEST_SESSION_KEY) || "null");
  } catch {
    clearTestSession();
    return false;
  }
  if (!saved || typeof saved !== "object" || !Array.isArray(saved.orderRefs) || !saved.orderRefs.length) {
    return false;
  }
  const qMap = new Map();
  batteries.forEach((b) => {
    b.preguntas.forEach((q, idx) => {
      qMap.set(`${q.batteryId ?? b.id}#${q.sourceIndex ?? idx}`, q);
    });
  });
  const preguntas = saved.orderRefs.map((ref) => qMap.get(ref)).filter(Boolean);
  if (!preguntas.length) {
    clearTestSession();
    return false;
  }
  const order = preguntas.map((_, idx) => idx);
  const pos = Math.min(Math.max(0, Number(saved.position) || 0), order.length - 1);
  const answers = (Array.isArray(saved.answers) ? saved.answers : [])
    .filter((a) => a && Number.isInteger(a.orderPos) && a.orderPos >= 0 && a.orderPos < order.length && Number.isInteger(a.selected))
    .map((a) => ({
      orderPos: a.orderPos,
      questionIndex: a.orderPos,
      selected: a.selected,
      correct: Boolean(a.correct)
    }));
  const correctCount = answers.filter((a) => a.correct).length;
  const isMissed = saved.mode === "missed-review";
  if (saved.selection && typeof saved.selection === "object") {
    activeTestSelection = saved.selection;
  }
  currentTestRun = {
    battery: {
      id: isMissed ? "missed-review" : "restored-session",
      titulo: isMissed ? `Repaso de fallos (${preguntas.length})` : `Sesión recuperada (${preguntas.length})`,
      descripcion: isMissed ? "Preguntas falladas anteriormente en Tests o Simulacros." : "Continuación de tu intento guardado.",
      procedencia: isMissed ? "Banco local de fallos" : "Sesión restaurada",
      preguntas
    },
    order,
    position: pos,
    correct: correctCount,
    answers,
    currentAnswer: Number.isInteger(saved.currentAnswer) ? saved.currentAnswer : null,
    completed: Boolean(saved.completed),
    restoredFromReload: true
  };
  return true;
}

function readTestProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(TEST_PROGRESS_KEY) || "{}");
    return {
      byDomain: raw.byDomain && typeof raw.byDomain === "object" ? raw.byDomain : {},
      missed: raw.missed && typeof raw.missed === "object" ? raw.missed : {}
    };
  } catch {
    return { byDomain: {}, missed: {} };
  }
}

function writeTestProgress(tp) {
  try { localStorage.setItem(TEST_PROGRESS_KEY, JSON.stringify(tp)); } catch {}
}

function missedStats(tp = readTestProgress()) {
  const entries = Object.values(tp.missed || {});
  const srs = window.SecPlusSRS;
  const due = entries.filter((e) => !srs || srs.isDue(e)).length;
  return { total: entries.length, due };
}

function missedButtonLabel(tp = readTestProgress()) {
  const { total, due } = missedStats(tp);
  return total === 0 ? "Repasar solo fallos (0)" : `Repasar fallos SRS (${due} hoy / ${total})`;
}

function sortedMissedKeys(tp = readTestProgress()) {
  const srs = window.SecPlusSRS;
  return Object.keys(tp.missed || {}).sort((ka, kb) => {
    const a = tp.missed[ka];
    const b = tp.missed[kb];
    const da = !srs || srs.isDue(a) ? 0 : 1;
    const db = !srs || srs.isDue(b) ? 0 : 1;
    if (da !== db) return da - db;
    const ba = srs ? srs.boxOf(a) : 1;
    const bb = srs ? srs.boxOf(b) : 1;
    return ba - bb;
  });
}

function recordTestAnswer(batteryId, qIdx, question, isCorrect) {
  if (!batteryId) return;
  const tp = readTestProgress();
  const dom = question.dominio || "unknown";
  if (!tp.byDomain[dom]) tp.byDomain[dom] = { answered: 0, correct: 0 };
  tp.byDomain[dom].answered += 1;
  if (isCorrect) tp.byDomain[dom].correct += 1;

  window.SecPlusSRS?.recordStudyActivity(dom);

  const key = `${batteryId}#${qIdx}`;
  const srs = window.SecPlusSRS;
  if (!isCorrect) {
    const prev = tp.missed[key] || { batteryId, index: qIdx, dominio: dom };
    const nextSrs = srs ? srs.advance(prev, false) : { box: 1, nextDue: new Date().toISOString() };
    tp.missed[key] = {
      ...prev,
      ...nextSrs,
      batteryId,
      index: qIdx,
      dominio: dom,
      missedAt: new Date().toISOString()
    };
  } else if (tp.missed[key]) {
    const prev = tp.missed[key];
    if (srs) {
      const nextSrs = srs.advance(prev, true);
      if (nextSrs.box >= 5) delete tp.missed[key];
      else tp.missed[key] = { ...prev, ...nextSrs };
    } else {
      delete tp.missed[key];
    }
  }
  writeTestProgress(tp);
}

const TEST_ORIGIN_LABELS = {
  oficial: "Oficial",
  "gpt-2026": "GPT · SY0-701",
  udemy: "Udemy",
  github: "GitHub · MIT",
  piratebay: "PirateBay",
  otros: "Otros"
};
const TEST_ORIGIN_ICONS = {
  oficial: "🛡️",
  "gpt-2026": "✦",
  udemy: "🎓",
  github: "⌘",
  piratebay: "🏴‍☠️",
  otros: "⋯"
};
const TEST_DOMAIN_OPTIONS = DOMAINS.map((domain, index) => ({
  id: domain.id,
  number: index + 1,
  shortLabel: domain.number,
  label: `${domain.number}: ${domain.title}`
}));

const SUMMARIES = [
  {
    id: "resumen-dominio-1",
    number: "Dominio 1",
    title: "Conceptos generales de seguridad",
    file: "Resumenes y chuletas/Dominio 1 - General Security Concepts.md",
    available: true
  },
  {
    id: "resumen-dominio-2",
    number: "Dominio 2",
    title: "Amenazas, vulnerabilidades y mitigaciones",
    file: "Resumenes y chuletas/Dominio 2 - Threats, Vulnerabilities, and Mitigations.md",
    available: true
  },
  {
    id: "resumen-dominio-3",
    number: "Dominio 3",
    title: "Arquitectura de seguridad",
    file: "Resumenes y chuletas/Dominio 3 - Security Architecture.md",
    available: true
  },
  {
    id: "resumen-dominio-4",
    number: "Dominio 4",
    title: "Operaciones de seguridad",
    file: "Resumenes y chuletas/Dominio 4 - Security Operations.md",
    available: true
  },
  {
    id: "resumen-dominio-5",
    number: "Dominio 5",
    title: "Gestión y supervisión del programa de seguridad",
    file: "Resumenes y chuletas/Dominio 5 - Security Program Management and Oversight.md",
    available: true
  }
];

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

function siteUrl(path) {
  return new URL(encodePath(path), baseUrl).href;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function parseInline(value, basePath, options = {}) {
  let html = escapeHtml(value);

  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const url = href.startsWith("http") || href.startsWith("#") ? href : siteUrl(`${basePath}/${href}`);
    const attributes = options.xhtml ? "" : ' target="_blank" rel="noopener noreferrer"';
    return `<a href="${url}"${attributes}>${label}</a>`;
  });

  return html;
}

function readHtmlAttribute(html, tag, attribute) {
  const tagMatch = html.match(new RegExp(`<${tag}\\b[^>]*>`, "i"));
  if (!tagMatch) return "";

  const attributeMatch = tagMatch[0].match(new RegExp(`${attribute}\\s*=\\s*(["'])(.*?)\\1`, "i"));
  return attributeMatch ? attributeMatch[2] : "";
}

function readTagAttribute(tagHtml, attribute) {
  const attributeMatch = tagHtml.match(new RegExp(`${attribute}\\s*=\\s*(["'])(.*?)\\1`, "i"));
  return attributeMatch ? attributeMatch[2] : "";
}

function readHtmlTags(html, tag) {
  return html.match(new RegExp(`<${tag}\\b[^>]*>`, "gi")) || [];
}

function renderVideoBlock(html, basePath, options = {}) {
  const src = readHtmlAttribute(html, "source", "src");
  if (!src) return `<p>${parseInline(html, basePath, options)}</p>`;

  const resolvedSrc = options.resolveMediaSrc
    ? options.resolveMediaSrc(src)
    : siteUrl(`${basePath}/${src}`);

  if (options.xhtml) {
    return `<p><a href="${resolvedSrc}">Ver video</a></p>`;
  }

  const type = readHtmlAttribute(html, "source", "type") || "video/mp4";
  const tracks = readHtmlTags(html, "track")
    .map((trackHtml) => {
      const trackSrc = readTagAttribute(trackHtml, "src");
      if (!trackSrc) return "";

      const kind = readTagAttribute(trackHtml, "kind") || "subtitles";
      const srclang = readTagAttribute(trackHtml, "srclang") || "es";
      const label = readTagAttribute(trackHtml, "label") || srclang;
      const isDefault = /\sdefault(?:\s|>|=)/i.test(trackHtml) ? " default" : "";
      return `\n  <track src="${siteUrl(`${basePath}/${trackSrc}`)}" kind="${escapeHtml(kind)}" srclang="${escapeHtml(srclang)}" label="${escapeHtml(label)}"${isDefault}>`;
    })
    .join("");

  return `<video class="lesson-video" controls preload="metadata">
  <source src="${resolvedSrc}" type="${escapeHtml(type)}">${tracks}
  Tu navegador no soporta la reproducción de video.
</video>`;
}

function getLineIndent(line) {
  let indent = 0;
  for (let i = 0; i < line.length; i += 1) {
    if (line[i] === " ") indent += 1;
    else if (line[i] === "\t") indent += 2;
    else break;
  }
  return indent;
}

function parseListBlock(lines, startIndex, baseIndent, listType, basePath, options = {}) {
  const itemRegex = listType === "ol" ? /^\d+\.\s+(.*)$/ : /^[-*]\s+(.*)$/;
  const anyListRegex = /^(?:[-*]|\d+\.)\s+/;
  const items = [];
  let index = startIndex;

  while (index < lines.length) {
    const raw = lines[index];
    const trimmed = raw.trim();
    if (!trimmed) {
      let lookahead = index + 1;
      while (lookahead < lines.length && !lines[lookahead].trim()) lookahead += 1;
      if (
        lookahead < lines.length &&
        getLineIndent(lines[lookahead]) === baseIndent &&
        itemRegex.test(lines[lookahead].trim())
      ) {
        index = lookahead;
        continue;
      }
      break;
    }

    const indent = getLineIndent(raw);
    if (indent !== baseIndent) break;

    const match = trimmed.match(itemRegex);
    if (!match) break;

    let itemHtml = parseInline(match[1], basePath, options);
    index += 1;

    while (index < lines.length) {
      let lookahead = index;
      while (lookahead < lines.length && !lines[lookahead].trim()) lookahead += 1;
      if (lookahead >= lines.length) {
        index = lookahead;
        break;
      }
      const nextRaw = lines[lookahead];
      const nextTrimmed = nextRaw.trim();
      const nextIndent = getLineIndent(nextRaw);

      if (nextIndent > baseIndent && anyListRegex.test(nextTrimmed)) {
        const subType = /^\d+\.\s+/.test(nextTrimmed) ? "ol" : "ul";
        const sub = parseListBlock(lines, lookahead, nextIndent, subType, basePath, options);
        itemHtml += sub.html;
        index = sub.nextIndex;
        continue;
      }
      break;
    }

    items.push(`<li>${itemHtml}</li>`);
  }

  return {
    html: `<${listType}>${items.join("")}</${listType}>`,
    nextIndex: index
  };
}

function renderMarkdown(markdown, basePath, options = {}) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (/^```/.test(trimmed)) {
      const codeLines = [];
      index += 1;
      while (index < lines.length && !/^```/.test(lines[index].trim())) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    if (/^<video\b/i.test(trimmed)) {
      const videoLines = [trimmed];
      index += 1;
      while (index < lines.length && !/<\/video>/i.test(lines[index])) {
        videoLines.push(lines[index].trim());
        index += 1;
      }
      if (index < lines.length) {
        videoLines.push(lines[index].trim());
        index += 1;
      }
      blocks.push(renderVideoBlock(videoLines.join("\n"), basePath, options));
      continue;
    }

    const badge = trimmed.match(/^\[!BADGE:\s*(.+)\]$/i);
    if (badge) {
      const label = badge[1].trim();
      let badgeType = "info";
      if (/^LEGADO\b/i.test(label)) badgeType = "legacy";
      if (/^REUBICADO\s+2026\b/i.test(label)) badgeType = "moved";
      if (/^NUEVO\s+2026\b/i.test(label)) badgeType = "new";
      blocks.push(`<span class="content-badge ${badgeType}">${parseInline(label, basePath, options)}</span>`);
      index += 1;
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quoteLines = [];
      while (index < lines.length && lines[index].trim().startsWith("> ")) {
        quoteLines.push(lines[index].trim().slice(2));
        index += 1;
      }
      blocks.push(`<blockquote>${parseInline(quoteLines.join(" "), basePath, options)}</blockquote>`);
      continue;
    }

    if (trimmed.startsWith("|") && index + 1 < lines.length && /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(lines[index + 1].trim())) {
      const parseRow = (row) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
      const headers = parseRow(trimmed);
      index += 2;
      const rows = [];
      while (index < lines.length && lines[index].trim().startsWith("|")) {
        rows.push(parseRow(lines[index].trim()));
        index += 1;
      }
      blocks.push(`<div class="table-wrap"><table><thead><tr>${headers.map((cell) => `<th>${parseInline(cell, basePath, options)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${headers.map((_, cellIndex) => `<td>${parseInline(row[cellIndex] || "", basePath, options)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }

    if (/^(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(trimmed)) {
      blocks.push(options.xhtml ? "<hr />" : "<hr>");
      index += 1;
      continue;
    }

    const image = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (image) {
      const alt = escapeHtml(image[1] || "imagen");
      const src = options.resolveMediaSrc
        ? options.resolveMediaSrc(image[2])
        : siteUrl(`${basePath}/${image[2]}`);
      const lazy = options.xhtml ? "" : ' loading="lazy"';
      const close = options.xhtml ? " />" : ">";
      blocks.push(`<img src="${src}" alt="${alt}"${lazy}${close}`);
      index += 1;
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = Math.min(heading[1].length, 5);
      blocks.push(`<h${level}>${parseInline(heading[2], basePath, options)}</h${level}>`);
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const list = parseListBlock(lines, index, getLineIndent(line), "ul", basePath, options);
      blocks.push(list.html);
      index = list.nextIndex;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const list = parseListBlock(lines, index, getLineIndent(line), "ol", basePath, options);
      blocks.push(list.html);
      index = list.nextIndex;
      continue;
    }

    const paragraphLines = [line];
    index += 1;
    while (index < lines.length) {
      const nextRaw = lines[index];
      const next = nextRaw.trim();
      if (
        !next ||
        next.startsWith("#") ||
        next.startsWith("> ") ||
        next.startsWith("|") ||
        /^```/.test(next) ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(next) ||
        next.startsWith("![") ||
        /^\[!BADGE:/i.test(next) ||
        /^<video\b/i.test(next)
      ) {
        break;
      }
      paragraphLines.push(nextRaw);
      index += 1;
    }
    const brTag = options.xhtml ? "<br />" : "<br>";
    const paragraphHtml = paragraphLines
      .map((rawLine, lineIdx) => {
        const rendered = parseInline(rawLine.trim(), basePath, options);
        if (lineIdx < paragraphLines.length - 1) {
          return rendered + (/ {2,}$/.test(rawLine) ? brTag : " ");
        }
        return rendered;
      })
      .join("");
    blocks.push(`<p>${paragraphHtml}</p>`);
  }

  return blocks.join("\n");
}

function titleFromFile(file) {
  return file.replace(/^\d+\./, "").replace(/\.md$/, "");
}

function lessonBadge(markdown = "") {
  const match = markdown.match(/^\[!BADGE:\s*(.+)\]$/im);
  if (!match) return null;

  const label = match[1].trim();
  if (/^NUEVO\s+2026\b/i.test(label)) return { text: "Nuevo", type: "new", label };
  if (/^REUBICADO\s+2026\b/i.test(label)) return { text: "Movido", type: "moved", label };
  if (/^LEGADO\b/i.test(label)) return { text: "Legado", type: "legacy", label };
  if (/^AMPLIACION\b/i.test(label)) return { text: "Extra", type: "extra", label };
  if (/^COMPARTIDO\s+2026\b/i.test(label)) return { text: "Compartido", type: "shared", label };
  return { text: "Nota", type: "info", label };
}

function lessonId(domainId, file) {
  return `${domainId}-${file.slice(0, 2)}`;
}

function domainFromHash(hash) {
  return DOMAINS.find((domain) => hash === domain.id || hash.startsWith(`${domain.id}-`));
}

function setMobileMenuOpen(isOpen) {
  document.body.classList.toggle("menu-open", isOpen);
  menuToggle?.setAttribute("aria-expanded", String(isOpen));
  menuToggle?.setAttribute("aria-label", isOpen ? "Cerrar menú" : "Abrir menú");
}

function closeMobileMenu() {
  setMobileMenuOpen(false);
}

function renderMenu() {
  menu.innerHTML = DOMAINS.map((domain) => `
    <button class="domain-button" type="button" data-domain="${domain.id}">
      <span class="domain-number">${domain.number}</span>
      <span class="domain-title">${domain.title}</span>
    </button>
  `).join("");

  menu.addEventListener("click", (event) => {
    const button = event.target.closest("[data-domain]");
    if (!button) return;
    loadDomain(button.dataset.domain);
    closeMobileMenu();
  });
}

function renderToc(domain, lessons = []) {
  const lessonsByFile = new Map(lessons.map((lesson) => [lesson.file, lesson]));

  tocList.innerHTML = domain.files.map((file) => {
    const badge = lessonBadge(lessonsByFile.get(file)?.markdown);
    const badgeHtml = badge
      ? `<span class="toc-badge ${badge.type}" title="${escapeHtml(badge.label)}">${escapeHtml(badge.text)}</span>`
      : "";

    return `
      <li>
        <a href="#${lessonId(domain.id, file)}">
          <span class="toc-item-title">${escapeHtml(titleFromFile(file))}</span>
          ${badgeHtml}
        </a>
      </li>
    `;
  }).join("");
}

function closeSecondaryEngines() {
  window.PBQEngine?.close();
  window.GlossaryEngine?.close();
  window.BoundaryEngine?.close();
  window.ProgressEngine?.close();
  window.MockExamEngine?.stop();
}

function clearSidebarActive() {
  document.querySelectorAll(".domain-button").forEach((button) => button.classList.remove("active"));
  summaryMenuButton.classList.remove("active");
  testMenuButton.classList.remove("active");
  pbqMenuButton?.classList.remove("active");
  glossaryMenuButton?.classList.remove("active");
  boundaryMenuButton?.classList.remove("active");
  progressMenuButton?.classList.remove("active");
}

function setActiveButton(domainId) {
  clearSidebarActive();
  document.querySelectorAll(".domain-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.domain === domainId);
  });
}

async function fetchLesson(domain, file) {
  const url = siteUrl(`${domain.path}/${file}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`No se pudo cargar ${file} (${response.status})`);
  }

  return {
    file,
    markdown: await response.text()
  };
}

function setToolsMenuOpen(isOpen) {
  if (!toolsMenu || !toolsMenuButton) return;
  toolsMenu.hidden = !isOpen;
  toolsMenuButton.setAttribute("aria-expanded", String(isOpen));
}

function closeToolsMenu() {
  setToolsMenuOpen(false);
}

function normalizeSearchText(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function cleanupTestListeners() {
  if (testDomainResizeHandler) {
    window.removeEventListener("resize", testDomainResizeHandler);
    testDomainResizeHandler = null;
  }
}

function clearActiveMarks() {
  activeMarks = [];
  activeMarkIndex = -1;
}

function setActiveMark(index, shouldScroll = true) {
  if (!activeMarks.length) return;
  const total = activeMarks.length;
  activeMarkIndex = ((index % total) + total) % total;
  activeMarks.forEach((mark, i) => {
    mark.classList.toggle("is-current-mark", i === activeMarkIndex);
  });
  const counter = document.querySelector("#searchMarkCounter");
  if (counter) counter.textContent = `${activeMarkIndex + 1}/${total}`;
  if (shouldScroll) {
    activeMarks[activeMarkIndex]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function renderSearchStatusHtml(statusText, marksCount) {
  const navHtml = marksCount > 0 ? `
    <span class="search-nav-controls">
      <button id="searchPrevMarkBtn" class="search-nav-btn" type="button" title="Coincidencia anterior (Shift+Enter)">↑ Anterior</button>
      <span id="searchMarkCounter" class="search-nav-counter">1/${marksCount}</span>
      <button id="searchNextMarkBtn" class="search-nav-btn" type="button" title="Siguiente coincidencia (Enter)">Siguiente ↓</button>
    </span>
  ` : "";
  return `<p class="summary-search-status" role="status"><span>${statusText}</span>${navHtml}</p>`;
}

function bindSearchMarkNav(scopeEl, initialIndex = 0) {
  activeMarks = scopeEl ? [...scopeEl.querySelectorAll("mark")] : [];
  activeMarkIndex = -1;
  if (!activeMarks.length) return;
  document.querySelector("#searchPrevMarkBtn")?.addEventListener("click", () => setActiveMark(activeMarkIndex - 1, true));
  document.querySelector("#searchNextMarkBtn")?.addEventListener("click", () => setActiveMark(activeMarkIndex + 1, true));
  setActiveMark(initialIndex, true);
}

function setGlobalSearchAvailable(available) {
  if (!globalSearchToggle) return;
  globalSearchToggle.hidden = !available;
  if (!available) {
    globalSearchEnabled = false;
    globalSearchToggle.setAttribute("aria-pressed", "false");
    globalSearchToggle.classList.remove("active");
  }
}

function setGlobalSearchEnabled(enabled) {
  globalSearchEnabled = Boolean(enabled);
  if (globalSearchToggle) {
    globalSearchToggle.setAttribute("aria-pressed", String(globalSearchEnabled));
    globalSearchToggle.classList.toggle("active", globalSearchEnabled);
  }
  if (globalSearchEnabled) {
    searchInput.disabled = false;
    searchInput.placeholder = "Buscar en los 5 dominios y las 5 chuletas";
    runGlobalSearch(searchInput.value);
  } else if (activeDomain) {
    searchInput.placeholder = "Buscar en el dominio actual";
    renderDomain(activeDomain, activeLessons);
    filterLessons();
  } else if (activeSummary) {
    searchInput.placeholder = "Buscar en la chuleta actual";
    filterSummary();
  }
}

function stripMarkdownForSearch(markdown) {
  return String(markdown || "")
    .replace(/```[^\n]*\n?/g, " ")
    .replace(/<video[\s\S]*?<\/video>/gi, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\[!BADGE:\s*([^\]]+)\]/gim, "$1")
    .replace(/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/gm, " ")
    .replace(/[|`*_>#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function loadGlobalSearchCorpus() {
  if (globalSearchCorpus) return globalSearchCorpus;
  const entries = [];
  for (const domain of DOMAINS) {
    const lessons = await Promise.all(domain.files.map((file) => fetchLesson(domain, file)));
    lessons.forEach((lesson) => {
      const title = titleFromFile(lesson.file);
      const plainText = stripMarkdownForSearch(lesson.markdown);
      entries.push({
        kind: "domain",
        domainId: domain.id,
        domainNumber: domain.number,
        lessonId: lessonId(domain.id, lesson.file),
        badge: domain.number,
        title,
        plainText,
        normText: normalizeSearchText(`${title} ${plainText}`)
      });
    });
  }
  const mdSummaries = SUMMARIES.filter((s) => s.available && s.type !== "exam");
  for (const summary of mdSummaries) {
    const response = await fetch(siteUrl(summary.file));
    if (!response.ok) continue;
    const markdown = await response.text();
    const title = `${summary.number}: ${summary.title}`;
    const plainText = stripMarkdownForSearch(markdown);
    entries.push({
      kind: "summary",
      summaryId: summary.id,
      badge: "Chuleta",
      title,
      plainText,
      normText: normalizeSearchText(`${title} ${plainText}`)
    });
  }
  globalSearchCorpus = entries;
  return entries;
}

function buildSnippetHtml(plainText, rawQuery) {
  const normQuery = normalizeSearchText(rawQuery);
  const { normalized, starts, ends } = normalizedTextWithMap(plainText);
  const pos = normalized.indexOf(normQuery);
  if (pos === -1) return escapeHtml(plainText.slice(0, 160));
  const origStart = starts[pos];
  const origEnd = ends[pos + normQuery.length - 1];
  const winStart = Math.max(0, origStart - 60);
  const winEnd = Math.min(plainText.length, origEnd + 110);
  const prefix = winStart > 0 ? "…" : "";
  const suffix = winEnd < plainText.length ? "…" : "";
  return `${prefix}${escapeHtml(plainText.slice(winStart, origStart))}<mark>${escapeHtml(plainText.slice(origStart, origEnd))}</mark>${escapeHtml(plainText.slice(origEnd, winEnd))}${suffix}`;
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count += 1;
    idx = haystack.indexOf(needle, idx + needle.length);
  }
  return count;
}

async function runGlobalSearch(rawInput) {
  const reqSeq = ++globalSearchSeq;
  const rawQuery = String(rawInput || "").trim();
  const normQuery = normalizeSearchText(rawQuery);
  clearActiveMarks();

  if (!normQuery) {
    content.innerHTML = `
      <section class="global-search-panel">
        <header class="global-search-header">
          <h1>Búsqueda global</h1>
          <p>Escribe un término para buscar en los 5 dominios (28 temas) y las 5 chuletas.</p>
        </header>
      </section>
    `;
    return;
  }

  content.innerHTML = '<div class="loading-state">Buscando en los 5 dominios y las 5 chuletas...</div>';
  try {
    const corpus = await loadGlobalSearchCorpus();
    if (!globalSearchEnabled || reqSeq !== globalSearchSeq) return;

    const results = [];
    let totalOccurrences = 0;
    corpus.forEach((entry) => {
      const count = countOccurrences(entry.normText, normQuery);
      if (count > 0) {
        totalOccurrences += count;
        results.push({ entry, count });
      }
    });

    if (!results.length) {
      content.innerHTML = `
        <section class="global-search-panel">
          <header class="global-search-header">
            <h1>Búsqueda global</h1>
            <p>Sin coincidencias para "${escapeHtml(rawQuery)}".</p>
          </header>
          <div class="empty-state">No se encontraron coincidencias para "${escapeHtml(rawQuery)}" en ningún dominio ni chuleta.</div>
        </section>
      `;
      return;
    }

    const cards = results.map(({ entry, count }, idx) => `
      <button class="global-result-card" type="button" data-global-result="${idx}">
        <div class="global-result-meta">
          <span class="global-result-badge${entry.kind === "summary" ? " is-summary" : ""}">${escapeHtml(entry.badge)}</span>
          <span class="global-result-count">${pluralize(count, "coincidencia", "coincidencias")}</span>
        </div>
        <span class="global-result-title">${escapeHtml(entry.title)}</span>
        <p class="global-result-snippet">${buildSnippetHtml(entry.plainText, rawQuery)}</p>
      </button>
    `).join("");

    content.innerHTML = `
      <section class="global-search-panel">
        <header class="global-search-header">
          <h1>Búsqueda global</h1>
          <p>${pluralize(totalOccurrences, "coincidencia", "coincidencias")} en ${pluralize(results.length, "sección", "secciones")} para "${escapeHtml(rawQuery)}".</p>
        </header>
        <div class="global-search-list">${cards}</div>
      </section>
    `;

    content.querySelectorAll("[data-global-result]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = results[Number(btn.dataset.globalResult)]?.entry;
        if (!picked) return;
        globalSearchEnabled = false;
        if (globalSearchToggle) {
          globalSearchToggle.setAttribute("aria-pressed", "false");
          globalSearchToggle.classList.remove("active");
        }
        pendingGlobalJump = {
          query: rawQuery,
          lessonId: picked.lessonId || null
        };
        if (picked.kind === "domain") {
          loadDomain(picked.domainId, true, picked.lessonId);
        } else {
          loadSummariesView(true, picked.summaryId);
        }
      });
    });
  } catch (error) {
    if (!globalSearchEnabled || reqSeq !== globalSearchSeq) return;
    content.innerHTML = `<div class="error-state">${escapeHtml(error.message)}</div>`;
  }
}

async function loadDomain(domainId, updateHash = true, scrollTarget = null) {
  const reqId = nextViewRequest();
  cleanupTestListeners();
  closeSecondaryEngines();
  activeSummary = null;
  clearActiveMarks();
  const domain = DOMAINS.find((item) => item.id === domainId) || DOMAINS[0];
  const jump = pendingGlobalJump;
  pendingGlobalJump = null;

  activeDomain = domain;
  activeLessons = [];
  setActiveButton(domain.id);
  setGlobalSearchAvailable(true);
  renderToc(domain);
  searchInput.value = jump ? jump.query : "";
  searchInput.disabled = false;
  searchInput.placeholder = "Buscar en el dominio actual";

  content.innerHTML = `<div class="loading-state">Cargando ${escapeHtml(domain.number)}...</div>`;

  try {
    const lessons = await Promise.all(domain.files.map((file) => fetchLesson(domain, file)));
    if (reqId !== viewRequestId) return;
    activeLessons = lessons;
    renderToc(domain, lessons);
    renderDomain(domain, lessons);

    if (updateHash) {
      history.replaceState(null, "", `#${domain.id}`);
    }

    if (jump?.query) {
      filterLessons(jump.lessonId || scrollTarget);
    } else if (scrollTarget) {
      requestAnimationFrame(() => {
        document.getElementById(scrollTarget)?.scrollIntoView();
      });
    }
  } catch (error) {
    if (reqId !== viewRequestId) return;
    content.innerHTML = `<div class="error-state">${escapeHtml(error.message)}</div>`;
  }
}

function renderDomain(domain, lessons) {
  const body = lessons.map((lesson) => `
    <article id="${lessonId(domain.id, lesson.file)}" class="lesson markdown" data-title-search="${escapeHtml(normalizeSearchText(titleFromFile(lesson.file)))}">
      ${renderMarkdown(lesson.markdown, domain.path)}
    </article>
  `).join("");

  content.innerHTML = `
    <header class="domain-header">
      <h1>${escapeHtml(domain.number)}: ${escapeHtml(domain.title)}</h1>
      <p class="domain-meta">${lessons.length} secciones unidas en una sola lectura.</p>
    </header>
    <div class="document">${body}</div>
  `;
}

function normalizedTextWithMap(text) {
  let normalized = "";
  const starts = [];
  const ends = [];

  for (let i = 0; i < text.length; ) {
    const codePoint = text.codePointAt(i);
    const char = String.fromCodePoint(codePoint);
    const nextIdx = i + char.length;
    const stripped = char.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    for (let j = 0; j < stripped.length; j += 1) {
      normalized += stripped[j];
      starts.push(i);
      ends.push(nextIdx);
    }
    i = nextIdx;
  }

  return { normalized, starts, ends };
}

function highlightText(container, query) {
  const normQuery = normalizeSearchText(query);
  if (!normQuery) return 0;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!normalizeSearchText(node.nodeValue).includes(normQuery)) return NodeFilter.FILTER_REJECT;
      if (node.parentElement.closest("script, style, mark")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  let matchCount = 0;
  nodes.forEach((node) => {
    const text = node.nodeValue;
    const { normalized, starts, ends } = normalizedTextWithMap(text);
    const fragment = document.createDocumentFragment();
    let origCursor = 0;
    let normPos = normalized.indexOf(normQuery);

    while (normPos !== -1) {
      const origStart = starts[normPos];
      const origEnd = ends[normPos + normQuery.length - 1];
      fragment.append(document.createTextNode(text.slice(origCursor, origStart)));
      const mark = document.createElement("mark");
      mark.textContent = text.slice(origStart, origEnd);
      fragment.append(mark);
      matchCount += 1;
      origCursor = origEnd;
      normPos = normalized.indexOf(normQuery, normPos + normQuery.length);
    }

    fragment.append(document.createTextNode(text.slice(origCursor)));
    node.parentNode.replaceChild(fragment, node);
  });

  return matchCount;
}

function filterLessons(focusLessonId = null) {
  if (!activeDomain || activeLessons.length === 0) return;

  renderDomain(activeDomain, activeLessons);
  clearActiveMarks();

  const rawQuery = searchInput.value.trim();
  const query = normalizeSearchText(rawQuery);
  if (!query) return;

  let visibleCount = 0;
  let totalMarks = 0;
  document.querySelectorAll(".lesson").forEach((lesson) => {
    const haystack = normalizeSearchText(`${lesson.dataset.titleSearch || ""} ${lesson.textContent || ""}`);
    const visible = haystack.includes(query);
    lesson.hidden = !visible;
    if (visible) {
      visibleCount += 1;
      totalMarks += highlightText(lesson, rawQuery);
    }
  });

  const doc = content.querySelector(".document");
  if (!doc) return;

  if (visibleCount === 0) {
    doc.insertAdjacentHTML("beforeend", `<div class="empty-state">No se encontraron coincidencias para "${escapeHtml(rawQuery)}" en este dominio.</div>`);
    return;
  }

  const statusText = totalMarks > 0
    ? `${pluralize(totalMarks, "coincidencia encontrada", "coincidencias encontradas")} en ${pluralize(visibleCount, "sección", "secciones")} para "${escapeHtml(rawQuery)}".`
    : `Coincidencia encontrada en ${pluralize(visibleCount, "sección", "secciones")} para "${escapeHtml(rawQuery)}".`;
  doc.insertAdjacentHTML("afterbegin", renderSearchStatusHtml(statusText, totalMarks));
  let initialIdx = 0;
  if (focusLessonId && totalMarks > 0) {
    const allMarks = [...doc.querySelectorAll("mark")];
    const targetLesson = document.getElementById(focusLessonId);
    if (targetLesson) {
      const idx = allMarks.findIndex((m) => targetLesson.contains(m));
      if (idx >= 0) initialIdx = idx;
    }
  }
  bindSearchMarkNav(doc, initialIdx);
}

function filterSummary() {
  if (!activeSummary) return;
  const mount = document.querySelector("#summaryDocument");
  if (!mount) return;

  clearActiveMarks();
  const rawQuery = searchInput.value.trim();
  const normQuery = normalizeSearchText(rawQuery);
  mount.innerHTML = `<article class="markdown">${renderMarkdown(activeSummary.markdown, "Resumenes y chuletas")}</article>`;

  if (!normQuery) return;

  const article = mount.querySelector("article");
  const matches = article ? highlightText(article, rawQuery) : 0;

  if (matches === 0) {
    const plainMatch = Boolean(article && normalizeSearchText(article.textContent || "").includes(normQuery));
    if (plainMatch) {
      mount.insertAdjacentHTML(
        "afterbegin",
        renderSearchStatusHtml(`Coincidencia encontrada en esta chuleta para "${escapeHtml(rawQuery)}".`, 0)
      );
      return;
    }
    mount.innerHTML = `<div class="empty-state">No se encontraron coincidencias para "${escapeHtml(rawQuery)}" en esta chuleta.</div>`;
    return;
  }

  mount.insertAdjacentHTML(
    "afterbegin",
    renderSearchStatusHtml(`${pluralize(matches, "coincidencia encontrada", "coincidencias encontradas")} para "${escapeHtml(rawQuery)}".`, matches)
  );
  bindSearchMarkNav(article, 0);
}

function handleSearchInput() {
  if (globalSearchEnabled && !globalSearchToggle?.hidden) {
    runGlobalSearch(searchInput.value);
  } else if (window.PBQEngine?.isOpen()) {
    window.PBQEngine.setSearchQuery(searchInput.value);
  } else if (window.GlossaryEngine?.isOpen()) {
    window.GlossaryEngine.setSearchQuery(searchInput.value);
  } else if (window.BoundaryEngine?.isOpen()) {
    window.BoundaryEngine.setSearchQuery(searchInput.value);
  } else if (activeDomain) {
    filterLessons();
  } else if (activeSummary) {
    filterSummary();
  }
}

function resolveTestPath(file) {
  return file.includes("/") ? file : `tests/${file}`;
}

function slugify(value, fallback = "grupo") {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || fallback;
}

function answerIndex(question) {
  const answer = question.respuesta ?? question.correcta;
  if (Number.isInteger(answer)) return answer;
  if (typeof answer === "string") return question.opciones.indexOf(answer);
  return -1;
}

function normalizeQuestionDomain(value) {
  if (value === undefined || value === null || value === "") return null;
  if (Number.isInteger(value) && value >= 1 && value <= DOMAINS.length) return `dominio-${value}`;
  if (typeof value === "string") {
    const normalized = value.toLowerCase().trim();
    const numericMatch = normalized.match(/\d+/);
    if (normalized.startsWith("dominio-")) {
      return DOMAINS.some((domain) => domain.id === normalized) ? normalized : null;
    }
    if (numericMatch) {
      const number = Number(numericMatch[0]);
      if (number >= 1 && number <= DOMAINS.length) return `dominio-${number}`;
    }
  }
  return null;
}

function testOriginFromPath(path) {
  const origin = path.split("/")[1];
  return TEST_ORIGIN_ORDER.includes(origin) ? origin : "otros";
}

function normalizeBattery(raw, sourceName, group = null, origin = "otros", domainMap = null) {
  if (!raw || typeof raw !== "object") {
    throw new Error(`${sourceName}: la batería no es un objeto JSON válido`);
  }

  if (!raw.procedencia || typeof raw.procedencia !== "string") {
    throw new Error(`${sourceName}: falta el atributo obligatorio "procedencia"`);
  }

  if (!Array.isArray(raw.preguntas) || raw.preguntas.length === 0) {
    throw new Error(`${sourceName}: falta un array "preguntas" con al menos una pregunta`);
  }

  const preguntas = raw.preguntas.map((question, index) => {
    if (!question || typeof question !== "object") {
      throw new Error(`${sourceName}: la pregunta ${index + 1} no es válida`);
    }

    const texto = question.pregunta || question.enunciado;
    const opciones = question.opciones || question.respuestas;

    if (!texto || typeof texto !== "string") {
      throw new Error(`${sourceName}: la pregunta ${index + 1} no tiene "pregunta"`);
    }

    if (!Array.isArray(opciones) || opciones.length < 2) {
      throw new Error(`${sourceName}: la pregunta ${index + 1} necesita al menos dos opciones`);
    }

    const normalized = {
      pregunta: texto,
      opciones: opciones.map(String),
      respuesta: question.respuesta ?? question.correcta,
      explicacion: question.explicacion ? String(question.explicacion) : "",
      dominio: normalizeQuestionDomain(
        question.dominio ?? question.domain ?? question.dominioId ?? question.domainId ?? domainMap?.[index]
      ),
      batteryId: sourceName,
      sourceIndex: index,
      ...(question.en && typeof question.en === "object" ? { en: question.en } : {})
    };

    const correct = answerIndex(normalized);
    if (correct < 0 || correct >= normalized.opciones.length) {
      throw new Error(`${sourceName}: la respuesta de la pregunta ${index + 1} no coincide con ninguna opción`);
    }

    return normalized;
  });

  const isLegacy601 = /sy0-?601/i.test(sourceName);

  return {
    id: sourceName,
    titulo: raw.titulo || sourceName.replace(/\.json$/i, ""),
    descripcion: raw.descripcion || "",
    procedencia: raw.procedencia,
    origen: origin,
    grupo: group,
    versionTag: isLegacy601 ? "Base 601" : "SY0-701",
    isLegacy601,
    preguntas
  };
}

async function fetchJson(path) {
  const response = await fetch(siteUrl(path));
  if (!response.ok) throw new Error(`No se pudo cargar ${path} (${response.status})`);
  return response.json();
}

async function tryFetchJson(path) {
  try {
    const response = await fetch(siteUrl(path));
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function loadTestBatteries() {
  const [manifest, domainIndex] = await Promise.all([
    fetchJson("tests/manifest.json"),
    tryFetchJson("tests/domain-index.json")
  ]);
  const entries = [];

  function pushEntry(file, group = null) {
    if (typeof file !== "string" || !file.trim()) {
      throw new Error('tests/manifest.json contiene una batería sin ruta válida');
    }
    entries.push({ file, group });
  }

  if (Array.isArray(manifest)) {
    manifest.forEach((file) => pushEntry(file, null));
  } else if (manifest && typeof manifest === "object") {
    if (Array.isArray(manifest.baterias)) {
      manifest.baterias.forEach((item) => {
        if (typeof item === "string") {
          pushEntry(item, null);
          return;
        }
        if (item && typeof item === "object" && typeof item.archivo === "string") {
          pushEntry(item.archivo, item.grupo || null);
          return;
        }
        throw new Error('tests/manifest.json contiene una entrada de bateria no valida');
      });
    }

    if (Array.isArray(manifest.grupos)) {
      manifest.grupos.forEach((group, groupIndex) => {
        if (!group || typeof group !== "object") {
          throw new Error(`tests/manifest.json: el grupo ${groupIndex + 1} no es valido`);
        }

        const groupName = group.titulo || group.nombre || group.id || `Grupo ${groupIndex + 1}`;
        if (!Array.isArray(group.baterias)) {
          throw new Error(`tests/manifest.json: el grupo "${groupName}" necesita un array "baterias"`);
        }

        group.baterias.forEach((item) => {
          if (typeof item === "string") {
            pushEntry(item, {
              id: group.id || slugify(groupName, `grupo-${groupIndex + 1}`),
              titulo: groupName
            });
            return;
          }
          if (item && typeof item === "object" && typeof item.archivo === "string") {
            pushEntry(item.archivo, {
              id: group.id || slugify(groupName, `grupo-${groupIndex + 1}`),
              titulo: item.grupo || groupName
            });
            return;
          }
          throw new Error(`tests/manifest.json: el grupo "${groupName}" contiene una bateria no valida`);
        });
      });
    }
  }

  if (!entries.length) {
    throw new Error('tests/manifest.json debe contener "baterias" o "grupos" con al menos una bateria');
  }

  const batteries = await Promise.all(entries.map(async ({ file, group }) => {
    const path = resolveTestPath(file);
    const raw = await fetchJson(path);
    const domainMap = domainIndex?.batteries?.[path] || null;
    return normalizeBattery(raw, path, group, testOriginFromPath(path), domainMap);
  }));

  return batteries;
}

function setTestViewActive(updateHash = true) {
  closeSecondaryEngines();
  clearActiveMarks();
  setGlobalSearchAvailable(false);
  activeDomain = null;
  activeLessons = [];
  activeSummary = null;
  clearSidebarActive();
  testMenuButton.classList.add("active");
  tocList.innerHTML = "";
  searchInput.value = "";
  searchInput.disabled = true;
  searchInput.placeholder = "Busca en dominios, chuletas, PBQs o glosario";

  if (updateHash) {
    history.replaceState(null, "", "#tests");
  }
}

function setSummaryViewActive(updateHash = true) {
  closeSecondaryEngines();
  clearActiveMarks();
  setGlobalSearchAvailable(true);
  activeDomain = null;
  activeLessons = [];
  clearSidebarActive();
  summaryMenuButton.classList.add("active");
  tocList.innerHTML = "";
  searchInput.value = "";
  searchInput.disabled = false;
  searchInput.placeholder = "Buscar en la chuleta actual";

  if (updateHash) history.replaceState(null, "", "#resumenes");
}

function setPbqViewActive(updateHash = true) {
  cleanupTestListeners();
  clearActiveMarks();
  setGlobalSearchAvailable(false);
  window.GlossaryEngine?.close();
  window.BoundaryEngine?.close();
  window.ProgressEngine?.close();
  window.MockExamEngine?.stop();
  activeDomain = null;
  activeLessons = [];
  activeSummary = null;
  clearSidebarActive();
  pbqMenuButton?.classList.add("active");
  tocList.innerHTML = "";
  searchInput.value = "";
  searchInput.disabled = false;
  searchInput.placeholder = "Buscar PBQ por título, tema o término";

  if (updateHash) history.replaceState(null, "", "#pbqs");
}

async function loadPbqsView(updateHash = true, filterOpts = null) {
  nextViewRequest();
  setPbqViewActive(updateHash);
  if (filterOpts) await window.PBQEngine?.openWithFilter(filterOpts);
  else await window.PBQEngine?.open();
}

function setGlossaryViewActive(updateHash = true) {
  cleanupTestListeners();
  clearActiveMarks();
  setGlobalSearchAvailable(false);
  window.PBQEngine?.close();
  window.BoundaryEngine?.close();
  window.ProgressEngine?.close();
  window.MockExamEngine?.stop();
  activeDomain = null;
  activeLessons = [];
  activeSummary = null;
  clearSidebarActive();
  glossaryMenuButton?.classList.add("active");
  tocList.innerHTML = "";
  searchInput.value = "";
  searchInput.disabled = false;
  searchInput.placeholder = "Buscar acrónimo, término o puerto";

  if (updateHash) history.replaceState(null, "", "#glosario");
}

async function loadGlossaryView(updateHash = true, filterOpts = null) {
  nextViewRequest();
  setGlossaryViewActive(updateHash);
  if (filterOpts) await window.GlossaryEngine?.openWithFilter(filterOpts);
  else await window.GlossaryEngine?.open();
}

function setBoundaryViewActive(updateHash = true) {
  cleanupTestListeners();
  clearActiveMarks();
  setGlobalSearchAvailable(false);
  window.PBQEngine?.close();
  window.GlossaryEngine?.close();
  window.ProgressEngine?.close();
  window.MockExamEngine?.stop();
  activeDomain = null;
  activeLessons = [];
  activeSummary = null;
  clearSidebarActive();
  boundaryMenuButton?.classList.add("active");
  tocList.innerHTML = "";
  searchInput.value = "";
  searchInput.disabled = false;
  searchInput.placeholder = "Buscar escenario o límite conceptual";

  if (updateHash) history.replaceState(null, "", "#limites");
}

async function loadBoundaryView(updateHash = true, filterOpts = null) {
  nextViewRequest();
  setBoundaryViewActive(updateHash);
  if (filterOpts) await window.BoundaryEngine?.openWithFilter(filterOpts);
  else await window.BoundaryEngine?.open();
}

function setProgressViewActive(updateHash = true) {
  cleanupTestListeners();
  clearActiveMarks();
  setGlobalSearchAvailable(false);
  window.PBQEngine?.close();
  window.GlossaryEngine?.close();
  window.BoundaryEngine?.close();
  window.MockExamEngine?.stop();
  activeDomain = null;
  activeLessons = [];
  activeSummary = null;
  clearSidebarActive();
  progressMenuButton?.classList.add("active");
  tocList.innerHTML = "";
  searchInput.value = "";
  searchInput.disabled = true;
  searchInput.placeholder = "Busca en dominios, chuletas, PBQs o glosario";

  if (updateHash) history.replaceState(null, "", "#progreso");
}

async function loadProgressView(updateHash = true) {
  nextViewRequest();
  setProgressViewActive(updateHash);
  await window.ProgressEngine?.open();
}

function renderSummaryHome(errorMessage = "", activeSummaryId = "resumen-dominio-1") {
  const cards = SUMMARIES.map((summary) => {
    const tag = summary.available ? "Disponible" : "Próximamente";
    const tagClass = summary.available ? "ready" : "pending";
    const tagHtml = summary.available
      ? `<button class="summary-card${summary.id === activeSummaryId ? " active" : ""}" type="button" data-summary="${summary.id}">`
      : `<div class="summary-card">`;

    return `${tagHtml}
      <span class="summary-card-number">${escapeHtml(summary.number)}</span>
      <span class="summary-card-title">${escapeHtml(summary.title)}</span>
      <span class="summary-card-status ${tagClass}">${tag}</span>
    ${summary.available ? "</button>" : "</div>"}`;
  }).join("");

  content.innerHTML = `
    <div class="summary-panel">
      <header class="summary-heading">
        <span class="summary-kicker">Repaso rápido para el examen</span>
        <h1>Resúmenes</h1>
        <p>Ideas clave, comparaciones y pistas de examen para repasar cada dominio sin volver a leer todo el temario.</p>
      </header>
      <div class="summary-grid">${cards}</div>
      ${errorMessage
        ? `<div class="error-state">${escapeHtml(errorMessage)}</div>`
        : `<div id="summaryDocument" class="summary-document"><div class="loading-state">Cargando chuleta...</div></div>`}
    </div>
  `;

  if (!errorMessage) {
    document.querySelectorAll("[data-summary]").forEach((button) => {
      button.addEventListener("click", () => loadSummary(button.dataset.summary));
    });
  }
}


async function loadOfficialMock(mount) {
  if (!window.MockExamEngine) {
    throw new Error("El motor del simulacro oficial no está disponible.");
  }
  window.MockExamEngine.renderIn(mount);
}

async function loadOfficialMockView(updateHash = true) {
  const reqId = nextViewRequest();
  cleanupTestListeners();
  setTestViewActive(false);
  searchInput.placeholder = "Búsqueda no disponible en modo simulacro";
  content.innerHTML = `
    <div class="mock-view-shell">
      <button id="returnToQuestionBanksBtn" class="pbq-btn-secondary" type="button">Volver a tests por curso</button>
      <div id="officialMockMount"></div>
    </div>
  `;
  if (updateHash) history.replaceState(null, "", "#simulacro");
  document.querySelector("#returnToQuestionBanksBtn")?.addEventListener("click", () => loadTestsView(true));
  const mount = document.querySelector("#officialMockMount");
  try {
    await loadOfficialMock(mount);
  } catch (error) {
    if (reqId === viewRequestId && mount) mount.innerHTML = `<div class="error-state">${escapeHtml(error.message)}</div>`;
  }
}

async function loadSummary(summaryId = "resumen-dominio-1", updateHash = true) {
  const reqId = nextViewRequest();
  const summary = SUMMARIES.find((item) => item.id === summaryId && item.available) || SUMMARIES[0];
  const jump = pendingGlobalJump;
  pendingGlobalJump = null;
  setSummaryViewActive(false);
  renderSummaryHome("", summary.id);
  document.querySelectorAll("[data-summary]").forEach((button) => {
    button.classList.toggle("active", button.dataset.summary === summary.id);
  });

  const mount = document.querySelector("#summaryDocument");
  try {
    setGlobalSearchAvailable(true);
    const response = await fetch(siteUrl(summary.file));
    if (!response.ok) throw new Error(`No se pudo cargar la chuleta (${response.status})`);
    const markdown = await response.text();
    if (reqId !== viewRequestId) return;
    activeSummary = { summary, markdown };
    if (jump?.query) {
      searchInput.value = jump.query;
      filterSummary();
    } else {
      mount.innerHTML = `<article class="markdown">${renderMarkdown(markdown, "Resumenes y chuletas")}</article>`;
    }
    if (updateHash) history.replaceState(null, "", `#${summary.id}`);
  } catch (error) {
    if (reqId !== viewRequestId) return;
    activeSummary = null;
    mount.innerHTML = `<div class="error-state">${escapeHtml(error.message)}</div>`;
  }
}

async function loadSummariesView(updateHash = true, summaryId = "resumen-dominio-1") {
  cleanupTestListeners();
  await loadSummary(summaryId, updateHash);
}

async function loadTestsView(updateHash = true) {
  const reqId = nextViewRequest();
  setTestViewActive(updateHash);
  content.innerHTML = '<div class="loading-state">Cargando baterías de test...</div>';

  try {
    const batteries = await loadTestBatteries();
    if (reqId !== viewRequestId) return;
    testBatteries = batteries;
    if (!currentTestRun) restoreTestSession(testBatteries);
    renderTestHome();
  } catch (error) {
    if (reqId !== viewRequestId) return;
    testBatteries = [];
    renderTestHome(error.message);
  }
}

function renderTestHome(errorMessage = "") {
  const totalQuestions = testBatteries.reduce((sum, battery) => sum + battery.preguntas.length, 0);
  const groupedByOrigin = testBatteries.reduce((origins, battery, index) => {
    const originId = battery.origen || "otros";
    if (!origins.has(originId)) {
      origins.set(originId, {
        id: originId,
        title: TEST_ORIGIN_LABELS[originId] || originId,
        icon: TEST_ORIGIN_ICONS[originId] || TEST_ORIGIN_ICONS.otros,
        items: [],
        groups: new Map(),
        questions: 0
      });
    }

    const origin = origins.get(originId);
    origin.items.push({ battery, index });
    origin.questions += battery.preguntas.length;

    const groupId = battery.grupo?.id || `${originId}-general`;
    const groupTitle = battery.grupo?.titulo || origin.title;
    if (!origin.groups.has(groupId)) {
      origin.groups.set(groupId, {
        id: groupId,
        title: groupTitle,
        originId,
        batteries: [],
        questions: 0,
        isLegacy601: false
      });
    }
    const groupEntry = origin.groups.get(groupId);
    groupEntry.batteries.push({ battery, index });
    groupEntry.questions += battery.preguntas.length;
    if (battery.isLegacy601) groupEntry.isLegacy601 = true;

    return origins;
  }, new Map());
  const orderedOrigins = [
    ...TEST_ORIGIN_ORDER.filter((origin) => groupedByOrigin.has(origin)).map((origin) => groupedByOrigin.get(origin)),
    ...[...groupedByOrigin.values()].filter((origin) => !TEST_ORIGIN_ORDER.includes(origin.id))
  ];
  const orderedGroups = orderedOrigins.flatMap((origin) => [...origin.groups.values()]);
  const hasGroupSelection = Array.isArray(activeTestSelection?.groupIds);
  const originControls = orderedOrigins.map((origin) => {
    const checked = hasGroupSelection
      ? [...origin.groups.values()].some((g) => activeTestSelection.groupIds.includes(g.id))
      : !activeTestSelection || activeTestSelection.originIds.includes(origin.id);
    return `
    <label class="origin-toggle${checked ? " active" : ""}" data-origin="${escapeHtml(origin.id)}">
      <input type="checkbox" name="testOriginOption" value="${escapeHtml(origin.id)}" ${checked ? "checked" : ""}>
      <span class="origin-toggle-icon" aria-hidden="true">${escapeHtml(origin.icon)}</span>
      <span class="origin-toggle-copy">
        <span class="origin-toggle-title">${escapeHtml(origin.title)}</span>
        <span class="origin-toggle-meta">${pluralize(origin.groups.size, "curso", "cursos")} · ${pluralize(origin.items.length, "batería", "baterías")} · ${origin.questions} preguntas</span>
      </span>
      <span class="origin-toggle-check" aria-hidden="true"></span>
    </label>
  `;
  }).join("");
  const groupControls = orderedGroups.map((group) => {
    const checked = hasGroupSelection
      ? activeTestSelection.groupIds.includes(group.id)
      : !activeTestSelection || activeTestSelection.originIds.includes(group.originId);
    const badgeLabel = group.isLegacy601 ? "Base 601" : "SY0-701";
    const badgeClass = group.isLegacy601 ? "group-version-badge legacy" : "group-version-badge";
    return `
    <label class="group-option${checked ? " active" : ""}" data-group-id="${escapeHtml(group.id)}" data-origin-id="${escapeHtml(group.originId)}" data-legacy="${group.isLegacy601}">
      <input type="checkbox" name="testGroupOption" value="${escapeHtml(group.id)}" data-origin-id="${escapeHtml(group.originId)}" data-legacy="${group.isLegacy601}" ${checked ? "checked" : ""}>
      <span class="group-option-copy">
        <span class="group-option-title">${escapeHtml(group.title)}</span>
        <span class="group-option-meta">${pluralize(group.batteries.length, "batería", "baterías")} · ${group.questions} preguntas</span>
      </span>
      <span class="${badgeClass}">${badgeLabel}</span>
    </label>
  `;
  }).join("");
  const hiddenBatteryInputs = orderedGroups.flatMap((group) => (
    group.batteries.map(({ battery, index }) => {
      const checked = hasGroupSelection
        ? activeTestSelection.groupIds.includes(group.id)
        : !activeTestSelection || activeTestSelection.batteryIds.includes(battery.id);
      return `<input type="checkbox" name="testBatteryOption" value="${index}" ${checked ? "checked" : ""} hidden data-origin-id="${escapeHtml(group.originId)}" data-group-id="${escapeHtml(group.id)}">`;
    })
  )).join("");
  const resumeText = currentTestRun
    ? (currentTestRun.completed
      ? `Resultado conservado: ${pluralize(currentTestRun.answers.length, "respuesta guardada", "respuestas guardadas")}. Pulsa Reiniciar test para empezar otro intento.`
      : `${currentTestRun.restoredFromReload ? "Sesión recuperada tras recarga" : "Sesión conservada"}: pregunta ${currentTestRun.position + 1}/${currentTestRun.order.length}, ${pluralize(currentTestRun.answers.length, "respuesta guardada", "respuestas guardadas")}. Pulsa Reiniciar test para empezar de nuevo.`)
    : "";
  const missedCount = Object.keys(readTestProgress().missed).length;

  content.innerHTML = `
    <div class="test-panel">
      <div class="test-shell">
        <section class="test-topbar">
          <div class="test-heading">
            <span class="test-kicker">Simulador CompTIA Security+</span>
            <h1>Tests</h1>
            <p>Responde, comprueba y revisa cada pregunta. El progreso se conserva entre secciones.</p>
          </div>
          <div class="test-quick-links">
            <button id="openOfficialMockBtn" class="pbq-btn-primary" type="button">Simulacro oficial · 90 preguntas / 90 min</button>
            <button id="reviewMissedTestsBtn" class="pbq-btn-secondary" type="button"${missedCount === 0 ? " disabled" : ""}>${escapeHtml(missedButtonLabel())}</button>
          </div>
        </section>

        ${errorMessage ? `<div class="error-state">${escapeHtml(errorMessage)}</div>` : ""}
        ${resumeText ? `<p class="test-resume-notice" role="status">${resumeText}</p>` : ""}

        <details id="testGroupPanel" class="group-picker-panel test-settings-panel">
          <summary class="group-picker-summary">
            <span>Ajustes de práctica</span>
            <span id="testGroupSummary" class="group-picker-count"></span>
          </summary>
          <div class="test-selector">
            <label class="field-label">
              Dominio
              <select id="testDomainFilter" class="test-domain-select"></select>
            </label>
            <div class="field-label">
              Orígenes activos
              <div id="testOriginPicker" class="origin-picker">
                ${originControls || '<p class="test-meta">No hay orígenes cargados.</p>'}
              </div>
              <div id="testBatteryPicker" class="hidden-battery-picker" aria-hidden="true">${hiddenBatteryInputs}</div>
            </div>
          </div>
          <div class="group-picker-actions">
            <button id="selectAllGroupsBtn" class="group-action-btn" type="button">Todos</button>
            <button id="selectNoneGroupsBtn" class="group-action-btn" type="button">Ninguno</button>
            <button id="selectOnly701Btn" class="group-action-btn" type="button">Solo SY0-701</button>
          </div>
          <div id="testGroupPicker" class="group-picker-list">
            ${groupControls}
          </div>
          <div class="test-dashboard" aria-label="Resumen de selección">
            <span class="test-stat"><strong id="statOriginsCount" class="test-stat-value">${orderedGroups.length}</strong><span class="test-stat-label"> cursos</span></span>
            <span class="test-stat"><strong id="statBatteriesCount" class="test-stat-value">${testBatteries.length}</strong><span class="test-stat-label"> baterías</span></span>
            <span class="test-stat"><strong id="statQuestionsCount" class="test-stat-value">${totalQuestions}</strong><span class="test-stat-label"> preguntas</span></span>
            <span class="test-stat"><span class="test-stat-label">Umbral oficial </span><strong class="test-stat-value">${OFFICIAL_PASSING_SCORE}/${OFFICIAL_SCORE_MAX}</strong></span>
          </div>
          <p class="test-official-note">CompTIA Security+ exige 750 puntos en la escala oficial de 100 a 900. La equivalencia de los tests de práctica es orientativa.</p>
        </details>

        <div id="testMount"></div>
      </div>
    </div>
  `;

  const originPicker = document.querySelector("#testOriginPicker");
  const groupPicker = document.querySelector("#testGroupPicker");
  const domainFilter = document.querySelector("#testDomainFilter");
  const selectAllBtn = document.querySelector("#selectAllGroupsBtn");
  const selectNoneBtn = document.querySelector("#selectNoneGroupsBtn");
  const selectOnly701Btn = document.querySelector("#selectOnly701Btn");

  cleanupTestListeners();

  function originInputs() {
    return [...document.querySelectorAll('input[name="testOriginOption"]')];
  }

  function groupInputs() {
    return [...document.querySelectorAll('input[name="testGroupOption"]')];
  }

  function syncGroupsFromOrigins() {
    const selectedOrigins = new Set(originInputs().filter((input) => input.checked).map((input) => input.value));
    groupInputs().forEach((input) => {
      input.checked = selectedOrigins.has(input.dataset.originId);
    });
  }

  function syncOriginsFromGroups() {
    const activeOrigins = new Set(groupInputs().filter((input) => input.checked).map((input) => input.dataset.originId));
    originInputs().forEach((input) => {
      input.checked = activeOrigins.has(input.value);
    });
  }

  function syncBatterySelectionsFromGroups() {
    const selectedGroups = new Set(groupInputs().filter((input) => input.checked).map((input) => input.value));
    batteryInputs().forEach((input) => {
      input.checked = selectedGroups.has(input.dataset.groupId);
    });
  }

  function selectedDomainCounts() {
    const selected = selectedBatteries();
    const counts = TEST_DOMAIN_OPTIONS.reduce((acc, domain) => {
      acc[domain.id] = 0;
      return acc;
    }, {});

    selected.forEach((battery) => {
      battery.preguntas.forEach((question) => {
        if (counts[question.dominio] !== undefined) counts[question.dominio] += 1;
      });
    });

    return counts;
  }

  function updateDomainOptions() {
    if (!domainFilter) return;

    const selectedValue = selectedTestDomain() || activeTestSelection?.domainId || "";
    const counts = selectedDomainCounts();
    const totalSelectedQuestions = selectedBatteries().reduce((sum, battery) => sum + battery.preguntas.length, 0);
    const useCompactLabels = window.matchMedia("(max-width: 560px)").matches;

    domainFilter.innerHTML = `
      <option value="">Todos los dominios (${totalSelectedQuestions})</option>
      ${TEST_DOMAIN_OPTIONS.map((domain) => {
        const count = counts[domain.id] || 0;
        return `<option value="${domain.id}"${count === 0 ? " disabled" : ""}>${escapeHtml(useCompactLabels ? domain.shortLabel : domain.label)} (${count})</option>`;
      }).join("")}
    `;
    domainFilter.value = selectedValue && (counts[selectedValue] || 0) > 0 ? selectedValue : "";
  }

  function updateSelectionVisuals() {
    originInputs().forEach((input) => {
      input.closest(".origin-toggle")?.classList.toggle("active", input.checked);
    });
    groupInputs().forEach((input) => {
      input.closest(".group-option")?.classList.toggle("active", input.checked);
    });
    const activeGroupsCount = groupInputs().filter((input) => input.checked).length;
    const selectedList = selectedBatteries();
    const selectedQuestionsCount = selectedList.reduce((sum, battery) => sum + battery.preguntas.length, 0);
    const summaryEl = document.querySelector("#testGroupSummary");
    if (summaryEl) {
      summaryEl.textContent = `${activeGroupsCount}/${orderedGroups.length} · ${selectedQuestionsCount} preguntas`;
    }
    const statBatteries = document.querySelector("#statBatteriesCount");
    const statQuestions = document.querySelector("#statQuestionsCount");
    if (statBatteries) statBatteries.textContent = String(selectedList.length);
    if (statQuestions) statQuestions.textContent = String(selectedQuestionsCount);
  }

  function applySelectionChange() {
    syncBatterySelectionsFromGroups();
    updateSelectionVisuals();
    updateDomainOptions();
    startSelectedBatteries();
  }

  originPicker?.addEventListener("change", () => {
    syncGroupsFromOrigins();
    applySelectionChange();
  });
  document.querySelector("#openOfficialMockBtn")?.addEventListener("click", () => {
    loadOfficialMockView(true);
  });
  document.querySelector("#reviewMissedTestsBtn")?.addEventListener("click", () => {
    const tp = readTestProgress();
    const missedKeys = sortedMissedKeys(tp);
    if (!missedKeys.length) return;
    const byId = new Map(testBatteries.map((b) => [b.id, b]));
    const srs = window.SecPlusSRS;
    const missedQuestions = [];
    missedKeys.forEach((k) => {
      const entry = tp.missed[k];
      const bat = byId.get(entry.batteryId);
      const q = bat?.preguntas?.[entry.index];
      if (q) {
        missedQuestions.push({
          ...q,
          srsBox: srs ? srs.boxOf(entry) : 1
        });
      }
    });
    if (!missedQuestions.length) return;
    startBattery({
      id: "missed-review",
      titulo: `Repaso de fallos SRS (${missedQuestions.length})`,
      descripcion: "Ordenado por cajas Leitner y vencimiento de hoy.",
      procedencia: "Banco local de fallos (SRS)",
      preguntas: missedQuestions
    });
  });
  groupPicker?.addEventListener("change", () => {
    syncOriginsFromGroups();
    applySelectionChange();
  });
  selectAllBtn?.addEventListener("click", () => {
    groupInputs().forEach((input) => {
      input.checked = true;
    });
    syncOriginsFromGroups();
    applySelectionChange();
  });
  selectNoneBtn?.addEventListener("click", () => {
    groupInputs().forEach((input) => {
      input.checked = false;
    });
    syncOriginsFromGroups();
    applySelectionChange();
  });
  selectOnly701Btn?.addEventListener("click", () => {
    groupInputs().forEach((input) => {
      input.checked = input.dataset.legacy !== "true";
    });
    syncOriginsFromGroups();
    applySelectionChange();
  });
  domainFilter?.addEventListener("change", startSelectedBatteries);
  testDomainResizeHandler = updateDomainOptions;
  window.addEventListener("resize", testDomainResizeHandler);

  if (testBatteries.length) {
    syncBatterySelectionsFromGroups();
    updateSelectionVisuals();
    updateDomainOptions();
    if (currentTestRun) {
      if (currentTestRun.completed) renderTestResult();
      else renderCurrentQuestion();
    } else {
      startSelectedBatteries();
    }
  }
}

function shuffle(items) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

function startBattery(battery) {
  currentTestRun = {
    battery,
    order: shuffle(battery.preguntas.map((_, index) => index)),
    position: 0,
    correct: 0,
    answers: [],
    currentAnswer: null,
    completed: false,
    restoredFromReload: false
  };
  clearTestSession();
  renderCurrentQuestion();
}

function selectedBatteries() {
  const checked = batteryInputs().filter((input) => input.checked);
  return checked.map((input) => testBatteries[Number(input.value)]).filter(Boolean);
}

function batteryInputs() {
  return [...document.querySelectorAll('input[name="testBatteryOption"]')];
}

function selectedTestDomain() {
  const domainFilter = document.querySelector("#testDomainFilter");
  const value = domainFilter ? domainFilter.value : activeTestSelection?.domainId || "";
  return TEST_DOMAIN_OPTIONS.some((domain) => domain.id === value) ? value : "";
}

function combineBatteries(batteries, domainId = "") {
  const questions = batteries.flatMap((battery) => battery.preguntas)
    .filter((question) => !domainId || question.dominio === domainId);
  const domainLabel = TEST_DOMAIN_OPTIONS.find((domain) => domain.id === domainId)?.label || "";

  return {
    id: batteries.map((battery) => battery.id).join("+"),
    titulo: batteries.length === 1 && !domainId ? batteries[0].titulo : `Batería combinada (${batteries.length})`,
    descripcion: domainLabel
      ? `Preguntas filtradas por ${domainLabel}.`
      : batteries.length === 1
      ? batteries[0].descripcion
      : "Unión de varias baterías seleccionadas.",
    procedencia: batteries.map((battery) => battery.procedencia).join(" | "),
    dominioFiltro: domainId || null,
    preguntas: questions
  };
}

function startSelectedBatteries() {
  const batteries = selectedBatteries();
  const domainId = selectedTestDomain();
  const domainLabel = TEST_DOMAIN_OPTIONS.find((domain) => domain.id === domainId)?.label || "";
  activeTestSelection = {
    originIds: [...document.querySelectorAll('input[name="testOriginOption"]:checked')].map((input) => input.value),
    groupIds: [...document.querySelectorAll('input[name="testGroupOption"]:checked')].map((input) => input.value),
    batteryIds: batteries.map((battery) => battery.id),
    domainId
  };

  if (!batteries.length) {
    const mount = document.querySelector("#testMount");
    if (mount) {
      mount.innerHTML = '<div class="empty-state">Selecciona al menos una batería para empezar el test.</div>';
    }
    currentTestRun = null;
    clearTestSession();
    return;
  }

  const combined = combineBatteries(batteries, domainId);
  if (!combined.preguntas.length) {
    const mount = document.querySelector("#testMount");
    if (mount) {
      mount.innerHTML = `<div class="empty-state">No hay preguntas etiquetadas para ${escapeHtml(domainLabel)} en las baterías seleccionadas.</div>`;
    }
    currentTestRun = null;
    clearTestSession();
    return;
  }

  startBattery(combined);
}

function currentQuestion() {
  if (!currentTestRun) return null;
  const questionIndex = currentTestRun.order[currentTestRun.position];
  return currentTestRun.battery.preguntas[questionIndex];
}

function scoreSnapshot(run) {
  const answered = run.answers.length;
  const incorrect = answered - run.correct;
  const percent = answered ? Math.round((run.correct / answered) * 100) : 0;
  const estimatedScaled = answered
    ? OFFICIAL_SCORE_MIN + Math.round((percent / 100) * (OFFICIAL_SCORE_MAX - OFFICIAL_SCORE_MIN))
    : null;
  const remaining = run.order.length - answered;

  return {
    answered,
    incorrect,
    percent,
    estimatedScaled,
    remaining,
    passStatus: estimatedScaled !== null && estimatedScaled >= OFFICIAL_PASSING_SCORE
  };
}

function renderAnswerHistory(run) {
  const entries = run.answers.map((answer, index) => {
    const question = run.battery.preguntas[answer.questionIndex];
    const selectedAnswer = question.opciones[answer.selected] || "Sin respuesta";
    const correctAnswer = question.opciones[answerIndex(question)];

    return `
      <li class="test-history-item ${answer.correct ? "correct" : "incorrect"}">
        <strong>Pregunta ${index + 1}: ${escapeHtml(question.pregunta)}</strong>
        <span>Tu respuesta: ${escapeHtml(selectedAnswer)}</span>
        ${answer.correct ? "" : `<span>Respuesta correcta: ${escapeHtml(correctAnswer)}</span>`}
      </li>
    `;
  }).join("");

  return `
    <details class="test-history">
      <summary>Historial de respuestas (${run.answers.length})</summary>
      ${entries ? `<ol>${entries}</ol>` : "<p>Aún no has respondido preguntas.</p>"}
    </details>
  `;
}

function renderCurrentQuestion() {
  const mount = document.querySelector("#testMount");
  if (!mount || !currentTestRun) return;

  const { battery, position, order, correct, currentAnswer } = currentTestRun;
  const question = currentQuestion();
  const correctIndex = answerIndex(question);
  const answered = currentAnswer !== null;
  const isCorrect = answered && currentAnswer === correctIndex;
  const progressPercent = Math.round(((position + (answered ? 1 : 0)) / order.length) * 100);
  const score = scoreSnapshot(currentTestRun);
  const questionDomainLabel = TEST_DOMAIN_OPTIONS.find((domain) => domain.id === question.dominio)?.label || "";

  const isEn = testLang === "en" && Boolean(question.en);
  const qText = isEn ? question.en.pregunta : question.pregunta;
  const qOptions = isEn ? question.en.opciones : question.opciones;
  const qExp = isEn ? question.en.explicacion : question.explicacion;

  const options = qOptions.map((option, optionIndex) => {
    let optionClass = "";
    if (answered && optionIndex === correctIndex) optionClass = " correct";
    if (answered && optionIndex === currentAnswer && optionIndex !== correctIndex) optionClass = " incorrect";
    const optionLetter = String.fromCharCode(65 + optionIndex);

    return `
      <label class="option-item${optionClass}">
        <input type="radio" name="currentQuestion" value="${optionIndex}" ${currentAnswer === optionIndex ? "checked" : ""} ${answered ? "disabled" : ""}>
        <span class="option-index">${optionLetter}</span>
        <span class="option-copy">${escapeHtml(option)}</span>
      </label>
    `;
  }).join("");

  const feedback = answered ? `
    <p class="question-feedback">
      <strong>${isCorrect ? "Correcto." : "Incorrecto."}</strong>
      La respuesta correcta es <strong>${escapeHtml(qOptions[correctIndex])}</strong>.
      ${qExp ? `<br>${escapeHtml(qExp)}` : ""}
    </p>
  ` : "";

  mount.innerHTML = `
    <section class="test-stage">
      <div class="test-statusbar">
        <span class="test-badge">Pregunta ${position + 1}/${order.length}</span>
        ${answered ? `<span class="test-badge ${isCorrect ? "success" : "error"}">${isCorrect ? "Correcta" : "Incorrecta"}</span>` : `<span class="test-badge">Pendiente</span>`}
      </div>

      <div class="test-progress">
        <span>Progreso</span>
        <div class="test-progress-meter" aria-hidden="true">
          <div class="test-progress-fill" style="width: ${progressPercent}%"></div>
        </div>
        <span>${progressPercent}%</span>
      </div>

      <div class="test-main">
        <article class="question-card${answered ? (isCorrect ? " correct" : " incorrect") : ""}">
          <div class="question-eyebrow">
            <span class="question-chip">Sesión activa</span>
            ${questionDomainLabel ? `<span class="question-chip muted">${escapeHtml(questionDomainLabel)}</span>` : ""}
            ${question.srsBox ? `<span class="question-chip srs-box-badge box-${question.srsBox}">Caja ${question.srsBox}/5</span>` : ""}
            ${battery.descripcion ? `<span class="question-chip muted">${escapeHtml(battery.descripcion)}</span>` : ""}
            ${question.en ? `<span class="pbq-inline-lang"><button type="button" class="pbq-lang-btn${testLang === "es" ? " active" : ""}" data-test-lang="es">ES</button><button type="button" class="pbq-lang-btn${testLang === "en" ? " active" : ""}" data-test-lang="en">EN</button></span>` : ""}
          </div>
          <p class="question-title">${escapeHtml(qText)}</p>
          <div class="option-list">${options}</div>
          ${feedback}
          <div class="test-actions">
            <button id="restartTestButton" class="action-button" type="button">Reiniciar test</button>
            ${answered ? `<button id="nextQuestionButton" class="action-button" type="button">${position + 1 === order.length ? "Ver resultado" : "Siguiente"}</button>` : ""}
          </div>
        </article>

        <aside class="test-score-panel">
          <p class="test-score-panel-title">Marcador actual</p>
          <div class="test-stat test-stat-inline">
            <span class="test-stat-value">${score.answered ? correct : 0}</span>
            <span class="test-stat-label">Correctas</span>
          </div>
          <div class="test-stat test-stat-inline">
            <span class="test-stat-value">${score.incorrect}</span>
            <span class="test-stat-label">Falladas</span>
          </div>
          <div class="test-stat test-stat-inline">
            <span class="test-stat-value">${score.percent}%</span>
            <span class="test-stat-label">Porcentaje de acierto</span>
          </div>
          <div class="test-stat test-stat-inline test-stat-highlight">
            <span class="test-stat-value">${score.estimatedScaled ?? "--"}/${OFFICIAL_SCORE_MAX}</span>
            <span class="test-stat-label">Equivalencia orientativa</span>
          </div>
          ${renderAnswerHistory(currentTestRun)}
          <p class="test-score-panel-copy">Umbral CompTIA Security+: ${OFFICIAL_PASSING_SCORE}/${OFFICIAL_SCORE_MAX}. La estimación lineal solo es una referencia; la puntuación oficial es escalada.</p>
        </aside>
      </div>
    </section>
  `;

  mount.querySelectorAll('input[name="currentQuestion"]').forEach((input) => {
    input.addEventListener("change", () => answerCurrentQuestion(Number(input.value)));
  });
  mount.querySelectorAll("[data-test-lang]").forEach((btn) => {
    btn.addEventListener("click", () => {
      testLang = btn.dataset.testLang === "en" ? "en" : "es";
      renderCurrentQuestion();
    });
  });
  mount.querySelector("#nextQuestionButton")?.addEventListener("click", nextQuestion);
  mount.querySelector("#restartTestButton")?.addEventListener("click", () => startBattery(battery));
}

function answerCurrentQuestion(optionIndex) {
  if (!currentTestRun || currentTestRun.currentAnswer !== null) return;

  const question = currentQuestion();
  const isCorrect = optionIndex === answerIndex(question);
  currentTestRun.currentAnswer = optionIndex;
  currentTestRun.answers.push({
    orderPos: currentTestRun.position,
    questionIndex: currentTestRun.order[currentTestRun.position],
    selected: optionIndex,
    correct: isCorrect
  });

  if (isCorrect) currentTestRun.correct += 1;
  recordTestAnswer(question.batteryId, question.sourceIndex, question, isCorrect);
  saveTestSession();
  const reviewBtn = document.querySelector("#reviewMissedTestsBtn");
  if (reviewBtn) {
    const tpNow = readTestProgress();
    reviewBtn.textContent = missedButtonLabel(tpNow);
    reviewBtn.disabled = missedStats(tpNow).total === 0;
  }
  renderCurrentQuestion();
}

function nextQuestion() {
  if (!currentTestRun) return;

  if (currentTestRun.position + 1 >= currentTestRun.order.length) {
    currentTestRun.completed = true;
    saveTestSession();
    renderTestResult();
    return;
  }

  currentTestRun.position += 1;
  currentTestRun.currentAnswer = null;
  saveTestSession();
  renderCurrentQuestion();
}

function renderTestResult() {
  const mount = document.querySelector("#testMount");
  if (!mount || !currentTestRun) return;

  const { battery, correct, order } = currentTestRun;
  const score = scoreSnapshot(currentTestRun);

  mount.innerHTML = `
    <section class="test-stage">
      <div class="test-statusbar">
        <span class="test-badge">Sesión completada</span>
        <span class="test-badge ${score.passStatus ? "success" : "error"}">${score.passStatus ? "Apto" : "No apto"}</span>
      </div>
      <div class="test-main">
        <section class="question-card question-card-result">
          <div class="question-eyebrow">
            <span class="question-chip">Resultado final</span>
            <span class="question-chip muted">${escapeHtml(battery.procedencia || battery.titulo)}</span>
          </div>
          <p class="question-title">${escapeHtml(battery.titulo)}</p>
          <p class="score-box">Resultado final: ${correct} / ${order.length} - ${score.percent}% - estimación ${score.estimatedScaled ?? "--"}/${OFFICIAL_SCORE_MAX}</p>
          <div class="test-actions">
            <button id="restartTestButton" class="action-button" type="button">Reiniciar test</button>
          </div>
        </section>
        <aside class="test-score-panel">
          <p class="test-score-panel-title">Resumen</p>
          <div class="test-stat test-stat-inline">
            <span class="test-stat-value">${correct}</span>
            <span class="test-stat-label">Correctas</span>
          </div>
          <div class="test-stat test-stat-inline">
            <span class="test-stat-value">${score.incorrect}</span>
            <span class="test-stat-label">Falladas</span>
          </div>
          <div class="test-stat test-stat-inline">
            <span class="test-stat-value">${score.percent}%</span>
            <span class="test-stat-label">Porcentaje</span>
          </div>
          <div class="test-stat test-stat-inline test-stat-highlight">
            <span class="test-stat-value">${score.estimatedScaled ?? "--"}/${OFFICIAL_SCORE_MAX}</span>
            <span class="test-stat-label">Equivalencia orientativa</span>
          </div>
            ${renderAnswerHistory(currentTestRun)}
            <p class="test-score-panel-copy">CompTIA Security+ utiliza una escala de 100 a 900; 750 es el umbral de aprobado. El porcentaje del test no permite calcular la puntuación oficial exacta.</p>
        </aside>
      </div>
    </section>
  `;

  mount.querySelector("#restartTestButton")?.addEventListener("click", () => startBattery(battery));
}

function bytes(value) {
  return typeof value === "string" ? textEncoder.encode(value) : value;
}

function concatBytes(chunks) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;

  chunks.forEach((chunk) => {
    output.set(chunk, offset);
    offset += chunk.length;
  });

  return output;
}

function makeCrcTable() {
  const table = new Uint32Array(256);

  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }

  return table;
}

const crcTable = makeCrcTable();

function crc32(data) {
  let crc = 0xffffffff;

  for (let i = 0; i < data.length; i += 1) {
    crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date = new Date()) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, date: dosDate };
}

function createZip(entries) {
  const chunks = [];
  const centralDirectory = [];
  const timestamp = dosDateTime();
  let offset = 0;

  entries.forEach((entry) => {
    const name = bytes(entry.name);
    const data = bytes(entry.data);
    const checksum = crc32(data);

    const localHeader = new Uint8Array(30 + name.length);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, timestamp.time, true);
    localView.setUint16(12, timestamp.date, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, name.length, true);
    localView.setUint16(28, 0, true);
    localHeader.set(name, 30);

    const centralHeader = new Uint8Array(46 + name.length);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, timestamp.time, true);
    centralView.setUint16(14, timestamp.date, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    centralHeader.set(name, 46);

    chunks.push(localHeader, data);
    centralDirectory.push(centralHeader);
    offset += localHeader.length + data.length;
  });

  const centralOffset = offset;
  const centralSize = centralDirectory.reduce((sum, chunk) => sum + chunk.length, 0);
  const endRecord = new Uint8Array(22);
  const endView = new DataView(endRecord.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, centralOffset, true);
  endView.setUint16(20, 0, true);

  return concatBytes([...chunks, ...centralDirectory, endRecord]);
}

function mediaTypeFor(path) {
  const extension = path.split(".").pop().toLowerCase();
  const types = {
    css: "text/css",
    gif: "image/gif",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    png: "image/png",
    svg: "image/svg+xml",
    webp: "image/webp",
    xhtml: "application/xhtml+xml"
  };

  return types[extension] || "application/octet-stream";
}

function extractImageRefs(markdown) {
  const refs = new Set();
  const regex = /!\[[^\]]*\]\(([^)]+)\)/g;
  let match = regex.exec(markdown);

  while (match) {
    if (!match[1].startsWith("http")) refs.add(match[1]);
    match = regex.exec(markdown);
  }

  return [...refs];
}

async function fetchBinary(path) {
  const response = await fetch(siteUrl(path));
  if (!response.ok) throw new Error(`No se pudo cargar ${path} (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

async function tryFetchBinary(path) {
  const response = await fetch(siteUrl(path));
  if (!response.ok) return null;
  return new Uint8Array(await response.arrayBuffer());
}

function epubDocument(title, body) {
  return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es" xml:lang="es">
  <head>
    <title>${escapeHtml(title)}</title>
    <meta charset="utf-8" />
    <link rel="stylesheet" type="text/css" href="styles.css" />
  </head>
  <body>
${body}
  </body>
</html>`;
}

function chapterName(index) {
  return `chapter-${String(index + 1).padStart(2, "0")}.xhtml`;
}

function buildNav(chapters) {
  const items = chapters.map((chapter) => {
    const lessonsList = Array.isArray(chapter.lessons) && chapter.lessons.length
      ? `<ol>${chapter.lessons.map((lesson) => (
        `<li><a href="${chapter.href}#${lesson.id}">${escapeHtml(lesson.title || titleFromFile(lesson.file))}</a></li>`
      )).join("")}</ol>`
      : "";

    return `<li><a href="${chapter.href}">${escapeHtml(chapter.title)}</a>${lessonsList}</li>`;
  }).join("");

  return epubDocument("Índice", `
    <nav epub:type="toc" id="toc">
      <h1>Índice</h1>
      <ol>
        <li><a href="cover.xhtml">Portada</a></li>
        ${items}
      </ol>
    </nav>`);
}

function buildNcx(chapters) {
  let order = 1;
  const navPoints = chapters.map((chapter) => {
    const chapterOrder = order;
    order += 1;
    const lessons = (chapter.lessons || []).map((lesson) => {
      const playOrder = order;
      order += 1;
      return `
    <navPoint id="${lesson.id}" playOrder="${playOrder}">
      <navLabel><text>${escapeHtml(lesson.title || titleFromFile(lesson.file))}</text></navLabel>
      <content src="${chapter.href}#${lesson.id}" />
    </navPoint>`;
    }).join("");

    return `
  <navPoint id="${chapter.id}" playOrder="${chapterOrder}">
    <navLabel><text>${escapeHtml(chapter.title)}</text></navLabel>
    <content src="${chapter.href}" />${lessons}
  </navPoint>`;
  }).join("");

  return `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:comptia-security-plus-es" />
    <meta name="dtb:depth" content="2" />
    <meta name="dtb:totalPageCount" content="0" />
    <meta name="dtb:maxPageNumber" content="0" />
  </head>
  <docTitle><text>CompTIA Security+ - Contenido completo</text></docTitle>
  <navMap>${navPoints}
  </navMap>
</ncx>`;
}

function buildOpf(chapters, imageItems, hasCoverImage = false) {
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const chapterItems = chapters.map((chapter) => (
    `<item id="${chapter.id}" href="${chapter.href}" media-type="application/xhtml+xml" />`
  )).join("\n    ");
  const manifestImages = imageItems.map((image) => (
    `<item id="${image.id}" href="${image.href}" media-type="${image.mediaType}" />`
  )).join("\n    ");
  const spineItems = chapters.map((chapter) => `<itemref idref="${chapter.id}" />`).join("\n    ");
  const coverItem = hasCoverImage
    ? '\n    <item id="cover-image" href="cover.jpg" media-type="image/jpeg" properties="cover-image" />'
    : "";

  return `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">urn:uuid:comptia-security-plus-es</dc:identifier>
    <dc:title>CompTIA Security+ - Contenido completo</dc:title>
    <dc:language>es</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml" />
    <item id="style" href="styles.css" media-type="text/css" />${coverItem}
    <item id="cover-page" href="cover.xhtml" media-type="application/xhtml+xml" />
    ${chapterItems}
    ${manifestImages}
  </manifest>
  <spine toc="ncx">
    <itemref idref="cover-page" />
    ${spineItems}
  </spine>
</package>`;
}

async function buildEpub() {
  const entries = [
    { name: "mimetype", data: "application/epub+zip" },
    {
      name: "META-INF/container.xml",
      data: `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>`
    }
  ];

  const cover = EPUB_COVER_IMAGE ? await tryFetchBinary(EPUB_COVER_IMAGE) : null;
  if (cover) {
    entries.push({ name: "OEBPS/cover.jpg", data: cover });
  }

  const imageItems = [];
  const imageData = new Map();
  const chapters = [];

  for (let domainIndex = 0; domainIndex < DOMAINS.length; domainIndex += 1) {
    const domain = DOMAINS[domainIndex];
    const lessons = await Promise.all(domain.files.map((file) => fetchLesson(domain, file)));
    const imageMap = new Map();

    for (const lesson of lessons) {
      for (const ref of extractImageRefs(lesson.markdown)) {
        const source = `${domain.path}/${ref}`;
        if (!imageMap.has(ref)) {
          const imageId = `img-${domain.id}-${imageMap.size + 1}`;
          const href = `images/${imageId}.${ref.split(".").pop().toLowerCase()}`;
          imageMap.set(ref, href);
          if (!imageData.has(source)) {
            imageData.set(source, { id: imageId, href, source });
          }
        }
      }
    }

    const body = `
    <section>
      <h1>${escapeHtml(domain.number)}: ${escapeHtml(domain.title)}</h1>
      ${lessons.map((lesson) => `
      <section id="${lessonId(domain.id, lesson.file)}">
        ${renderMarkdown(lesson.markdown, domain.path, {
          xhtml: true,
          resolveMediaSrc(ref) {
            return imageMap.get(ref) || ref;
          }
        })}
      </section>`).join("\n")}
    </section>`;

    const href = chapterName(domainIndex);
    entries.push({
      name: `OEBPS/${href}`,
      data: epubDocument(`${domain.number}: ${domain.title}`, body)
    });

    chapters.push({
      id: `chapter-${domainIndex + 1}`,
      href,
      title: `${domain.number}: ${domain.title}`,
      lessons: lessons.map((lesson) => ({
        id: lessonId(domain.id, lesson.file),
        file: lesson.file
      }))
    });
  }

  // Appendix A: Resúmenes y chuletas (Dominios 1–5)
  const summaryEntries = SUMMARIES.filter((s) => s.available && s.type !== "exam");
  const summarySections = [];
  const summaryNavLessons = [];
  for (const s of summaryEntries) {
    const mdRes = await fetch(siteUrl(s.file));
    if (!mdRes.ok) continue;
    const mdText = await mdRes.text();
    summarySections.push(`<section id="${escapeHtml(s.id)}">${renderMarkdown(mdText, "Resumenes y chuletas", { xhtml: true })}</section>`);
    summaryNavLessons.push({ id: s.id, title: `${s.number}: ${s.title}` });
  }
  if (summarySections.length) {
    const href = chapterName(chapters.length);
    entries.push({
      name: `OEBPS/${href}`,
      data: epubDocument("Apéndice A: Resúmenes y chuletas", `<section><h1>Apéndice A: Resúmenes y chuletas (SY0-701)</h1>${summarySections.join("\n")}</section>`)
    });
    chapters.push({
      id: `chapter-${chapters.length + 1}`,
      href,
      title: "Apéndice A: Resúmenes y chuletas",
      lessons: summaryNavLessons
    });
  }

  // Appendix B: Guía rápida y metodología PBQ
  const methodJson = await tryFetchJson("pbqs/metodologia.json");
  if (methodJson?.es) {
    const m = methodJson.es;
    const methodBody = `
      <section>
        <h1>Apéndice B: ${escapeHtml(m.title)}</h1>
        <p>${escapeHtml(m.intro)}</p>
        ${(m.sections || []).map((sec) => `
          <h2>${escapeHtml(sec.title)}</h2>
          <ul>${(sec.bullets || []).map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>
        `).join("\n")}
      </section>`;
    const href = chapterName(chapters.length);
    entries.push({
      name: `OEBPS/${href}`,
      data: epubDocument("Apéndice B: Metodología PBQ", methodBody)
    });
    chapters.push({
      id: `chapter-${chapters.length + 1}`,
      href,
      title: "Apéndice B: Metodología PBQ",
      lessons: []
    });
  }

  // Appendix C: Tabla de puertos y protocolos clave (SY0-701)
  const glossaryJson = await tryFetchJson("data/glosario-sy0-701.json");
  if (Array.isArray(glossaryJson?.ports) && glossaryJson.ports.length) {
    const portRows = glossaryJson.ports.map((p) => `
      <tr>
        <td><code>${escapeHtml(String(p.port))}</code></td>
        <td>${escapeHtml(p.transport)}</td>
        <td><strong>${escapeHtml(p.protocol)}</strong></td>
        <td>${escapeHtml(p.secure ? "Seguro / cifrable" : "Texto plano / riesgo")}</td>
        <td>${escapeHtml(p.es?.use || p.en?.use || "")}</td>
      </tr>`).join("");
    const portsBody = `
      <section>
        <h1>Apéndice C: Puertos y protocolos clave (SY0-701)</h1>
        <p>Referencia rápida de los ${glossaryJson.ports.length} puertos más preguntados en CompTIA Security+ (SY0-701).</p>
        <table>
          <thead><tr><th>Puerto</th><th>Transporte</th><th>Protocolo</th><th>Seguridad</th><th>Uso en SY0-701</th></tr></thead>
          <tbody>${portRows}</tbody>
        </table>
      </section>`;
    const href = chapterName(chapters.length);
    entries.push({
      name: `OEBPS/${href}`,
      data: epubDocument("Apéndice C: Puertos clave SY0-701", portsBody)
    });
    chapters.push({
      id: `chapter-${chapters.length + 1}`,
      href,
      title: "Apéndice C: Puertos clave SY0-701",
      lessons: []
    });
  }

  for (const image of imageData.values()) {
    const data = await fetchBinary(image.source);
    imageItems.push({
      id: image.id,
      href: image.href,
      mediaType: mediaTypeFor(image.href)
    });
    entries.push({ name: `OEBPS/${image.href}`, data });
  }

  entries.push({
    name: "OEBPS/cover.xhtml",
    data: epubDocument("Portada", cover
      ? `
    <section class="cover">
      <img src="cover.jpg" alt="Portada" />
    </section>`
      : `
    <section class="cover">
      <h1>CompTIA Security+</h1>
      <p>SY0-701 · Guía de estudio completa</p>
    </section>`)
  });
  entries.push({
    name: "OEBPS/nav.xhtml",
    data: buildNav(chapters)
  });
  entries.push({
    name: "OEBPS/toc.ncx",
    data: buildNcx(chapters)
  });
  entries.push({
    name: "OEBPS/styles.css",
    data: `body {
  color: #1c2430;
  font-family: serif;
  line-height: 1.55;
}

h1,
h2,
h3,
h4,
h5 {
  line-height: 1.25;
}

h1 {
  color: #8f2028;
}

blockquote {
  border-left: 3px solid #8f2028;
  margin: 1em 0;
  padding: 0.4em 0.9em;
  background: #f7eeee;
}

ol,
ul {
  margin: 0.5em 0 1em 1.4em;
  padding: 0;
}

li > ul,
li > ol {
  margin: 0.35em 0 0.45em 1.2em;
}

pre {
  background: #f3eaea;
  border: 1px solid #dfd7d6;
  overflow-x: auto;
  padding: 0.75em;
  font-size: 0.9em;
}

code {
  background: #f3eaea;
  padding: 0.08em 0.25em;
}

pre code {
  background: transparent;
  padding: 0;
}

table {
  border-collapse: collapse;
  margin: 1em 0;
  width: 100%;
}

th,
td {
  border: 1px solid #dfd7d6;
  padding: 0.4em 0.6em;
  text-align: left;
}

th {
  background: #f3eaea;
  color: #8f2028;
}

img {
  display: block;
  height: auto;
  margin: 1em auto;
  max-width: 100%;
}

.cover {
  margin-top: 25vh;
  text-align: center;
}

.cover img {
  max-height: 95vh;
}`
  });
  entries.push({
    name: "OEBPS/content.opf",
    data: buildOpf(chapters, imageItems, Boolean(cover))
  });

  return new Blob([createZip(entries)], { type: "application/epub+zip" });
}

async function downloadBlob(blob, filename) {
  const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
  if (isNative && typeof File === "function" && navigator.share) {
    try {
      const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return "shared";
      }
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
    }
  }
  if (isNative && (blob.type === "application/json" || filename.endsWith(".json")) && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(await blob.text());
      return "clipboard";
    } catch {}
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return "downloaded";
}

async function downloadEpub() {
  epubButton.disabled = true;
  epubButton.textContent = "Generando EPUB...";

  try {
    const epub = await buildEpub();
    await downloadBlob(epub, "comptia-security-plus-completo.epub");
  } catch (error) {
    content.innerHTML = `<div class="error-state">${escapeHtml(error.message)}</div>`;
  } finally {
    epubButton.disabled = false;
    epubButton.textContent = "Descargar EPUB completo";
    closeToolsMenu();
  }
}

function showToast(message, isError = false) {
  let toast = document.querySelector("#appToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "appToast";
    toast.className = "app-toast";
    toast.setAttribute("role", "status");
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.classList.toggle("is-error", isError);
  toast.classList.add("is-visible");
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => toast.classList.remove("is-visible"), 3500);
}

async function exportProgressJson() {
  const storage = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith("secplus_")) {
      storage[key] = localStorage.getItem(key);
    }
  }
  const payload = {
    app: "comptia-security-plus",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    storage
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const outcome = await downloadBlob(blob, "comptia-security-plus-progreso.json");
  closeToolsMenu();
  if (outcome === "clipboard") {
    showToast(`Progreso copiado al portapapeles (${Object.keys(storage).length} claves).`);
  } else if (outcome !== "cancelled") {
    showToast(`Progreso exportado (${Object.keys(storage).length} claves).`);
  }
}

async function importProgressFile(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || parsed.app !== "comptia-security-plus" || !parsed.storage || typeof parsed.storage !== "object") {
      throw new Error("El archivo no es una copia válida de progreso de CompTIA Security+.");
    }
    const existingKeys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith("secplus_")) existingKeys.push(key);
    }
    existingKeys.forEach((key) => localStorage.removeItem(key));

    let count = 0;
    for (const [k, v] of Object.entries(parsed.storage)) {
      if (k.startsWith("secplus_") && typeof v === "string") {
        localStorage.setItem(k, v);
        count += 1;
      }
    }
    currentTestRun = null;
    window.PBQEngine?.refreshStorage?.();
    window.GlossaryEngine?.refreshStorage?.();
    window.BoundaryEngine?.refreshStorage?.();
    window.MockExamEngine?.refreshStorage?.();
    window.ProgressEngine?.refreshStorage?.();
    applyTheme(readInitialTheme(), false);
    if (location.hash.slice(1) === "tests") {
      await loadTestsView(false);
    }
    const reviewBtn = document.querySelector("#reviewMissedTestsBtn");
    if (reviewBtn) {
      const tpNow = readTestProgress();
      reviewBtn.textContent = missedButtonLabel(tpNow);
      reviewBtn.disabled = missedStats(tpNow).total === 0;
    }
    showToast(`Progreso importado correctamente (${count} claves).`);
  } catch (err) {
    showToast(err.message || "Error al importar el archivo.", true);
  }
}

searchInput.addEventListener("input", handleSearchInput);
searchInput.addEventListener("search", () => {
  if (!searchInput.value) handleSearchInput();
});
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !globalSearchEnabled && activeMarks.length > 0) {
    event.preventDefault();
    setActiveMark(activeMarkIndex + (event.shiftKey ? -1 : 1), true);
  }
});
globalSearchToggle?.addEventListener("click", () => {
  if (globalSearchToggle.hidden) return;
  setGlobalSearchEnabled(!globalSearchEnabled);
  searchInput.focus();
});
toolsMenuButton?.addEventListener("click", (event) => {
  event.stopPropagation();
  const isOpen = toolsMenu?.hidden ?? true;
  setToolsMenuOpen(isOpen);
});
themeToggleButton?.addEventListener("click", () => {
  const isDark = document.documentElement.dataset.theme === "dark";
  applyTheme(isDark ? "light" : "dark", true);
  closeToolsMenu();
});
shortcutsHelpButton?.addEventListener("click", () => {
  closeToolsMenu();
  if (shortcutsDialog?.showModal && !shortcutsDialog.open) shortcutsDialog.showModal();
});
closeShortcutsBtn?.addEventListener("click", () => shortcutsDialog?.close());
shortcutsDialog?.addEventListener("click", (event) => {
  if (event.target === shortcutsDialog) shortcutsDialog.close();
});
epubButton.addEventListener("click", downloadEpub);
printButton.addEventListener("click", () => {
  closeToolsMenu();
  window.print();
});
exportProgressButton?.addEventListener("click", exportProgressJson);
importProgressButton?.addEventListener("click", () => {
  closeToolsMenu();
  importProgressInput?.click();
});
importProgressInput?.addEventListener("change", () => {
  const file = importProgressInput.files?.[0];
  importProgressInput.value = "";
  importProgressFile(file);
});
document.addEventListener("click", (event) => {
  if (toolsMenu && !toolsMenu.hidden && !event.target.closest(".toolbar-menu")) {
    closeToolsMenu();
  }
});
summaryMenuButton.addEventListener("click", () => {
  loadSummariesView();
  closeMobileMenu();
  closeToolsMenu();
});
testMenuButton.addEventListener("click", () => {
  loadTestsView();
  closeMobileMenu();
  closeToolsMenu();
});
pbqMenuButton?.addEventListener("click", () => {
  loadPbqsView();
  closeMobileMenu();
  closeToolsMenu();
});
glossaryMenuButton?.addEventListener("click", () => {
  loadGlossaryView();
  closeMobileMenu();
  closeToolsMenu();
});
boundaryMenuButton?.addEventListener("click", () => {
  loadBoundaryView();
  closeMobileMenu();
  closeToolsMenu();
});
progressMenuButton?.addEventListener("click", () => {
  loadProgressView();
  closeMobileMenu();
  closeToolsMenu();
});
menuToggle.addEventListener("click", () => {
  setMobileMenuOpen(!document.body.classList.contains("menu-open"));
});
menuBackdrop.addEventListener("click", closeMobileMenu);
tocList.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMobileMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (shortcutsDialog?.open) {
      shortcutsDialog.close();
      return;
    }
    if (document.activeElement === searchInput) {
      if (searchInput.value) {
        searchInput.value = "";
        handleSearchInput();
        return;
      }
      if (globalSearchEnabled) {
        setGlobalSearchEnabled(false);
        return;
      }
    }
    closeMobileMenu();
    closeToolsMenu();
    return;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (isEditableTarget(event.target)) return;

  const key = event.key;
  const lower = key.toLowerCase();

  if (key === "?") {
    if (shortcutsDialog?.showModal) {
      if (shortcutsDialog.open) shortcutsDialog.close();
      else shortcutsDialog.showModal();
    }
    return;
  }

  if (shortcutsDialog?.open) return;

  // 1-4 or A-D select option in Tests, Mock MCQ, Boundary, or Glossary Quiz
  const optionIdx = ["1", "2", "3", "4"].indexOf(key) !== -1
    ? Number(key) - 1
    : ["a", "b", "c", "d"].indexOf(lower);
  if (optionIdx >= 0) {
    const mockRadio = document.querySelectorAll('input[name="mockMcqAnswer"]')[optionIdx];
    if (mockRadio) { mockRadio.click(); return; }
    const testRadio = document.querySelectorAll('input[name="currentQuestion"]:not(:disabled)')[optionIdx];
    if (testRadio) { testRadio.click(); return; }
    const bdBtn = document.querySelectorAll(".bd-option-btn:not(:disabled)")[optionIdx];
    if (bdBtn) { bdBtn.click(); return; }
    const glQuizBtn = document.querySelectorAll(".gl-quiz-option:not(:disabled)")[optionIdx];
    if (glQuizBtn) { glQuizBtn.click(); return; }
  }

  if (lower === "f") {
    const flagBtn = document.querySelector("#flagMockQuestionBtn");
    if (flagBtn) { flagBtn.click(); return; }
  }

  if (lower === "l") {
    if (toggleActiveLanguageShortcut()) return;
  }

  if (key === " ") {
    const flipBtn = document.querySelector("#glFlipBtn");
    if (flipBtn) {
      event.preventDefault();
      flipBtn.click();
      return;
    }
  }

  if (key === "ArrowLeft") {
    const prev = document.querySelector("#mockPrevMcqBtn:not(:disabled), #mockPbqPrevBtn:not(:disabled), #pbqPrevBtn:not(:disabled), #bdPrevBtn:not(:disabled)");
    if (prev) { prev.click(); return; }
  }

  if (key === "ArrowRight" || key === "Enter") {
    const isInteractiveTarget = event.target instanceof Element && Boolean(event.target.closest("button, a, [role='button']"));
    if (key === "Enter" && !isInteractiveTarget) {
      const checkBtn = document.querySelector("#bdCheckBtn:not(:disabled), #pbqCheckBtn:not(:disabled)");
      if (checkBtn) { checkBtn.click(); return; }
    }
    const next = document.querySelector("#nextQuestionButton:not(:disabled), #mockNextMcqBtn:not(:disabled), #mockPbqNextBtn:not(:disabled), #mockStartMcqBtn:not(:disabled), #bdNextInlineBtn:not(:disabled), #bdNextBtn:not(:disabled), #glNextCardBtn:not(:disabled), #pbqNextBtn:not(:disabled)");
    if (next && (key === "ArrowRight" || !isInteractiveTarget)) {
      next.click();
    }
  }
});
window.addEventListener("resize", () => {
  if (window.innerWidth > 920) closeMobileMenu();
});
window.addEventListener("hashchange", () => {
  const hash = location.hash.slice(1);

  if (hash === "tests") {
    loadTestsView(false);
    return;
  }

  if (hash === "simulacro" || hash === "resumen-simulacro-sy0-701") {
    loadOfficialMockView(false);
    return;
  }

  if (hash === "pbqs") {
    loadPbqsView(false);
    return;
  }

  if (hash === "glosario") {
    loadGlossaryView(false);
    return;
  }

  if (hash === "limites") {
    loadBoundaryView(false);
    return;
  }

  if (hash === "progreso") {
    loadProgressView(false);
    return;
  }

  if (hash === "resumenes" || hash.startsWith("resumen-")) {
    loadSummariesView(false, hash === "resumenes" ? "resumen-dominio-1" : hash);
    return;
  }

  const domain = domainFromHash(hash);
  if (!domain) {
    loadDomain(DOMAINS[0].id, false);
    return;
  }

  if (hash !== domain.id && activeDomain?.id === domain.id && document.getElementById(hash)) {
    return;
  }

  loadDomain(domain.id, false, hash !== domain.id ? hash : null);
});

const sharedEngineDeps = {
  siteUrl,
  escapeHtml,
  normalizeSearchText,
  pluralize,
  DOMAINS,
  content,
  loadTestBatteries,
  recordTestAnswer,
  openMockExam() {
    loadOfficialMockView(true);
  },
  openTestsForDomain(domainId) {
    currentTestRun = null;
    clearTestSession();
    activeTestSelection = {
      originIds: [...TEST_ORIGIN_ORDER],
      groupIds: null,
      batteryIds: [],
      domainId: domainId || ""
    };
    loadTestsView(true);
  },
  async openMissedTests() {
    currentTestRun = null;
    clearTestSession();
    await loadTestsView(true);
    document.querySelector("#reviewMissedTestsBtn")?.click();
  },
  openPbqsForDomain(domainId) {
    loadPbqsView(true, { domain: domainId || "" });
  },
  openBoundaryForDomain(domainId) {
    loadBoundaryView(true, { domain: domainId || "" });
  },
  openBoundaryDue() {
    loadBoundaryView(true, { status: "due" });
  },
  openGlossaryDue() {
    loadGlossaryView(true, { tab: "practice", pool: "due" });
  }
};
window.PBQEngine?.init(sharedEngineDeps);
window.GlossaryEngine?.init(sharedEngineDeps);
window.BoundaryEngine?.init(sharedEngineDeps);
window.MockExamEngine?.init(sharedEngineDeps);
window.ProgressEngine?.init(sharedEngineDeps);

applyTheme(readInitialTheme(), false);
renderMenu();
const initialHash = location.hash.slice(1);
if (initialHash === "simulacro" || initialHash === "resumen-simulacro-sy0-701") {
  loadOfficialMockView(false);
} else if (initialHash === "tests") {
  loadTestsView(false);
} else if (initialHash === "pbqs") {
  loadPbqsView(false);
} else if (initialHash === "glosario") {
  loadGlossaryView(false);
} else if (initialHash === "limites") {
  loadBoundaryView(false);
} else if (initialHash === "progreso") {
  loadProgressView(false);
} else if (initialHash === "resumenes" || initialHash.startsWith("resumen-")) {
  loadSummariesView(false, initialHash === "resumenes" ? "resumen-dominio-1" : initialHash);
} else {
  const initialDomain = domainFromHash(initialHash);
  loadDomain(initialDomain?.id || DOMAINS[0].id, false, initialDomain && initialHash !== initialDomain.id ? initialHash : null);
}

if ("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.() && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}
