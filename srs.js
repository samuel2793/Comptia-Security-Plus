(function () {
  "use strict";

  const STREAK_KEY = "secplus_study_streak_v1";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const INTERVAL_DAYS = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 14 };
  const MAX_DAYS_STORED = 90;

  function localDateKey(ts = Date.now()) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function boxOf(entry) {
    const raw = Number(entry?.box);
    if (Number.isInteger(raw) && raw >= 1 && raw <= 5) return raw;
    if (entry?.status === "mastered") return 3;
    return 1;
  }

  function isDue(entry, now = Date.now()) {
    if (!entry || !entry.nextDue) return true;
    const ts = Date.parse(entry.nextDue);
    if (!Number.isFinite(ts)) return true;
    return ts <= now;
  }

  function advance(prevEntry, isCorrect, now = Date.now()) {
    const prevBox = prevEntry ? boxOf(prevEntry) : 1;
    const box = isCorrect ? Math.min(5, prevBox + 1) : 1;
    const days = INTERVAL_DAYS[box] ?? 0;
    const nextDue = new Date(now + days * DAY_MS).toISOString();
    return {
      box,
      nextDue,
      hits: (Number(prevEntry?.hits) || 0) + (isCorrect ? 1 : 0),
      misses: (Number(prevEntry?.misses) || 0) + (isCorrect ? 0 : 1),
      lastReviewedAt: new Date(now).toISOString()
    };
  }

  function formatNextDue(entry, lang = "es", now = Date.now()) {
    if (!entry?.nextDue) return lang === "en" ? "Today" : "Hoy";
    const ts = Date.parse(entry.nextDue);
    if (!Number.isFinite(ts) || ts <= now) return lang === "en" ? "Today" : "Hoy";
    const days = Math.max(1, Math.ceil((ts - now) / DAY_MS));
    if (lang === "en") return days === 1 ? "In 1 day" : `In ${days} days`;
    return days === 1 ? "En 1 día" : `En ${days} días`;
  }

  function boxLabel(box, lang = "es") {
    const b = Math.min(5, Math.max(1, Number(box) || 1));
    return lang === "en" ? `Box ${b}/5` : `Caja ${b}/5`;
  }

  function readStreakData() {
    try {
      const raw = JSON.parse(localStorage.getItem(STREAK_KEY) || "{}");
      if (!raw || typeof raw !== "object") {
        return { days: {}, lastActive: "", bestStreak: 0, totalActions: 0, byDomain: {} };
      }
      return {
        days: raw.days && typeof raw.days === "object" ? raw.days : {},
        lastActive: typeof raw.lastActive === "string" ? raw.lastActive : "",
        bestStreak: Number(raw.bestStreak) || 0,
        totalActions: Number(raw.totalActions) || 0,
        byDomain: raw.byDomain && typeof raw.byDomain === "object" ? raw.byDomain : {}
      };
    } catch {
      return { days: {}, lastActive: "", bestStreak: 0, totalActions: 0, byDomain: {} };
    }
  }

  function computeCurrentStreak(daysMap, now = Date.now()) {
    const cursor = new Date(now);
    cursor.setHours(12, 0, 0, 0);
    const todayKey = localDateKey(cursor.getTime());
    if (!daysMap[todayKey]) {
      cursor.setDate(cursor.getDate() - 1);
      if (!daysMap[localDateKey(cursor.getTime())]) return 0;
    }

    let streak = 0;
    while (daysMap[localDateKey(cursor.getTime())]) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function recordStudyActivity(domainId = null) {
    const now = Date.now();
    const data = readStreakData();
    const key = localDateKey(now);
    data.days[key] = (Number(data.days[key]) || 0) + 1;
    data.lastActive = key;
    data.totalActions += 1;
    if (domainId && /^dominio-[1-5]$/.test(domainId)) {
      data.byDomain[domainId] = (Number(data.byDomain[domainId]) || 0) + 1;
    }

    const sortedKeys = Object.keys(data.days).sort();
    while (sortedKeys.length > MAX_DAYS_STORED) {
      const oldest = sortedKeys.shift();
      delete data.days[oldest];
    }

    const current = computeCurrentStreak(data.days, now);
    if (current > data.bestStreak) data.bestStreak = current;

    try {
      localStorage.setItem(STREAK_KEY, JSON.stringify(data));
    } catch {}
    return current;
  }

  function getStreakSummary() {
    const now = Date.now();
    const data = readStreakData();
    const currentStreak = computeCurrentStreak(data.days, now);
    const bestStreak = Math.max(data.bestStreak, currentStreak);
    const todayKey = localDateKey(now);
    const weekdayNames = ["D", "L", "M", "X", "J", "V", "S"];
    const activeLast7Days = [];

    for (let i = 6; i >= 0; i -= 1) {
      const ts = now - i * DAY_MS;
      const d = new Date(ts);
      const key = localDateKey(ts);
      const count = Number(data.days[key]) || 0;
      activeLast7Days.push({
        date: key,
        label: weekdayNames[d.getDay()],
        count,
        active: count > 0,
        isToday: i === 0
      });
    }

    return {
      currentStreak,
      bestStreak,
      todayCount: Number(data.days[todayKey]) || 0,
      activeLast7Days,
      totalActions: data.totalActions
    };
  }

  window.SecPlusSRS = {
    INTERVAL_DAYS,
    boxOf,
    isDue,
    advance,
    formatNextDue,
    boxLabel,
    recordStudyActivity,
    getStreakSummary
  };
})();
