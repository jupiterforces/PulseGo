// ----------------------
// Common utility functions
// ----------------------

import { db } from "../../firebase.js";
import { doc, getDoc, setDoc } from "../../firebase.js";
import {
  initTestStartModal,
  showTestStartModal,
  getAutoStartMode,
  getLastAttemptData,
  getAttemptCount,
} from "./testStartModal1.js";
import {
  initTestNotesDisplay,
  displayTestNotesInfo,
} from "./testNotesDisplay1.js";

// Arrayni aralashtirish
function shuffle(array) {
  return [...array]
    .map((value) => ({ value, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ value }) => value);
}

function pickQuestionPhoto(q) {
  if (!q || typeof q !== "object") return null;
  return q.photo || q.image || q.qImg || q.questionImg || null;
}

function pickExplanationImg(q) {
  if (!q || typeof q !== "object") return null;
  return (
    q.img ||
    q.explanationImg ||
    q.explanationImage ||
    q.expImg ||
    q.explainImg ||
    null
  );
}

function pulseQHash(qOrText) {
  const s = String(typeof qOrText === "string" ? qOrText : qOrText?.q || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return "q" + h.toString(36);
}

function isSameMistake(a, b) {
  if (!a || !b) return false;
  if (a.qHash && b.qHash) return a.qHash === b.qHash;
  return (
    pulseQHash(a.q || a) === pulseQHash(b.q || b) &&
    (a.testName || "") === (b.testName || "")
  );
}

function persistSessionMistakesToStore(sessionMistakes, testName) {
  if (!Array.isArray(sessionMistakes) || !sessionMistakes.length) return;
  try {
    const appData = getStoredAppData();
    appData.mistakes = Array.isArray(appData.mistakes) ? appData.mistakes : [];
    const baseName = testName || currentTestName || "unknown";
    const now = new Date().toISOString();

    sessionMistakes.forEach((m, i) => {
      const qHash = m.qHash || pulseQHash(m.q || m);
      const stored = Object.assign({}, m, {
        id: m.id || Date.now() + i,
        qHash,
        testName: m.testName || baseName,
        date: m.date || now,
        prepSessionId:
          m.prepSessionId || window.__prepContext?.sessionId || null,
        prepSessionName:
          m.prepSessionName || window.__prepContext?.sessionName || null,
        prepSubjectId:
          m.prepSubjectId || window.__prepContext?.subjectId || null,
      });
      if (!appData.mistakes.some((ex) => isSameMistake(ex, stored))) {
        appData.mistakes.push(stored);
      }
    });
    saveStoredAppData(appData);
  } catch (e) {
    console.error("persistSessionMistakesToStore failed:", e);
  }
}

function resolveMistakeByQuestion(qText) {
  if (!qText) return false;
  const hash = pulseQHash(qText);
  try {
    const raw = localStorage.getItem("pulsego_data_v1");
    const data = raw ? JSON.parse(raw) : {};
    data.mistakes = data.mistakes || [];
    data.resolvedMistakes = data.resolvedMistakes || [];

    const idx = data.mistakes.findIndex(
      (m) => (m.qHash && m.qHash === hash) || pulseQHash(m.q || m) === hash,
    );
    if (idx === -1) return false;

    const removed = data.mistakes.splice(idx, 1)[0];
    removed.resolvedAt = new Date().toISOString();
    removed.qHash = removed.qHash || hash;
    data.resolvedMistakes.push(removed);

    try {
      if (removed.prepSessionId && removed.prepSubjectId) {
        data.preparationSessions = data.preparationSessions || [];
        const sess = data.preparationSessions.find(
          (s) => s.id === removed.prepSessionId,
        );
        const ss = sess?.subjectStats?.[removed.prepSubjectId];
        if (ss && typeof ss.mistakesCount === "number") {
          ss.mistakesCount = Math.max(0, ss.mistakesCount - 1);
        }
      }
    } catch (er) {}

    localStorage.setItem("pulsego_data_v1", JSON.stringify(data));
    return true;
  } catch (e) {
    console.error("resolveMistakeByQuestion failed:", e);
    return false;
  }
}

// ================== GLOBAL FLAGS / NOTES (hash-based, shared by all tests) ==================
// ================== GLOBAL FLAGS / NOTES (per-test, hash-based) ==================
const GLOBAL_FLAGS_KEY = "pulsego_flagged_v1";
const GLOBAL_NOTES_KEY = "pulsego_notes_v1";

function readJsonKey(k) {
  try {
    const o = JSON.parse(localStorage.getItem(k) || "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  } catch (e) {
    return {};
  }
}
function writeJsonKey(k, o) {
  try {
    localStorage.setItem(k, JSON.stringify(o));
  } catch (e) {
    console.error("writeJsonKey failed", k, e);
  }
}

/** Migrate old flat structure { hash: ... } → { testName: { hash: ... } } once */
function ensureScopedStore(store) {
  if (!store || typeof store !== "object") return {};
  // Already scoped if first value is an object
  const first = Object.values(store)[0];
  if (first && typeof first === "object" && !Array.isArray(first)) {
    return store;
  }
  // Old format → put everything under "_legacy" (won't match real tests)
  return { _legacy: store };
}

function setGlobalFlag(testName, hash, on) {
  if (!hash) return;
  const key = normalizeTestKey(testName || currentTestName || "unknown");
  const o = ensureScopedStore(readJsonKey(GLOBAL_FLAGS_KEY));
  if (!o[key]) o[key] = {};
  if (on) o[key][hash] = Date.now();
  else delete o[key][hash];
  writeJsonKey(GLOBAL_FLAGS_KEY, o);
}

function setGlobalNote(testName, hash, text) {
  if (!hash) return;
  const key = normalizeTestKey(testName || currentTestName || "unknown");
  const o = ensureScopedStore(readJsonKey(GLOBAL_NOTES_KEY));
  if (!o[key]) o[key] = {};
  const t = String(text || "").trim();
  if (t) o[key][hash] = t;
  else delete o[key][hash];
  writeJsonKey(GLOBAL_NOTES_KEY, o);
}

/** Re-apply saved flags/notes ONLY for the current test */
function hydrateGlobalMarks() {
  const flagsRoot = ensureScopedStore(readJsonKey(GLOBAL_FLAGS_KEY));
  const notesRoot = ensureScopedStore(readJsonKey(GLOBAL_NOTES_KEY));
  const key = normalizeTestKey(currentTestName || "");
  const flags = flagsRoot[key] || {};
  const notes = notesRoot[key] || {};

  (currentTest || []).forEach((q, i) => {
    const h = pulseQHash(q?.q);
    if (flags[h]) examFlaggedQuestions.add(i);
    if (notes[h] && !String(examNotes[i] || "").trim()) {
      examNotes[i] = notes[h];
    }
  });
}

// ================== GLOBAL SESSION LEDGER ==================
// ONE key. ONE source of truth for every test run:
// name, result, stopped/continued status, flags, notes, mistakes, drafts.
const GLOBAL_SESSIONS_KEY = "pulsego_sessions_v1";
let sessionStartTime = null; // set in startTest()

function readGlobalSessions() {
  try {
    const raw = localStorage.getItem(GLOBAL_SESSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("readGlobalSessions failed:", e);
    return [];
  }
}

function writeGlobalSessions(list) {
  try {
    localStorage.setItem(GLOBAL_SESSIONS_KEY, JSON.stringify(list));
    return true;
  } catch (e) {
    // quota safety: keep newest 10
    try {
      const trimmed = list.slice(-10);
      localStorage.setItem(GLOBAL_SESSIONS_KEY, JSON.stringify(trimmed));
      return true;
    } catch (e2) {
      console.error("writeGlobalSessions hard fail:", e2);
      return false;
    }
  }
}

/** Snapshot everything about the CURRENT run into one object */
function buildGlobalSessionSnapshot(status = "running") {
  const qHashes = (currentTest || []).map((q) => pulseQHash(q?.q));

  return {
    id: sessionStartTime ? sessionStartTime.getTime() : Date.now(),
    testName: currentTestName || "unknown",
    mode: getExamSessionMode(), // "study" | "exam"
    status, // "running" | "completed" | "stopped"
    total: currentTest.length,
    currentIndex,
    score,
    stats: getSessionResultStats(), // {total, solved, correct, wrong, unsolved, percent, partial}
    // per-question map: index -> {status:'correct'|'wrong', selected}
    questionResults: { ...examQuestionResults },
    // flagged question indexes
    flagged: Array.from(examFlaggedQuestions || []),
    // hashes aligned by index — QBank flagged filter uses these
    qHashes,
    // notes per question index
    notes: { ...examNotes },
    // drafts (selected but not checked)
    draftSelections: { ...examDraftSelections },
    // full mistakes with answers + explanations (this is what other screens want)
    mistakes: (mistakes || []).map((m) => ({
      q: m.q,
      qHash: m.qHash || pulseQHash(m.q),
      photo: m.photo || null,
      img: m.img || null,
      a: m.a || [],
      correct: m.correct,
      selected: m.selected,
      explanation: m.explanation || null,
      uz: m.uz || null,
      testName: m.testName || currentTestName || "unknown",
    })),
    // so the other screen knows WHICH questions were skipped
    unsolvedIndexes: collectUnsolvedQuestions().map((u) => u.index),
    timeLeft,
    totalTestTime,
    prepContext: window.__prepContext || null,
    startedAt: sessionStartTime ? sessionStartTime.toISOString() : null,
    updatedAt: new Date().toISOString(),
  };
}

function syncGlobalSession(status = "running") {
  if (!currentTestName || !Array.isArray(currentTest) || !currentTest.length)
    return null;
  // after pause / stop / finish nothing may flip the session back to "running"
  if (examSessionEnded && status === "running") return null;
  try {
    const snap = buildGlobalSessionSnapshot(status);
    snap.pagePath = window.location.pathname;
    snap.returnTo = qbankReturnUrl || null; // where "Davom etish" should go
    if (status === "paused") {
      // full questions so the run can be restored exactly (same order, same shuffled answers)
      snap.questions = JSON.parse(JSON.stringify(currentTest));
    }
    const list = readGlobalSessions();
    const i = list.findIndex((s) => s.id === snap.id);
    if (i !== -1) list[i] = snap;
    else list.push(snap);
    const trimmed = list.length > 50 ? list.slice(-50) : list;
    writeGlobalSessions(trimmed);
    return snap;
  } catch (e) {
    console.error("syncGlobalSession failed:", e);
    return null;
  }
}

// ---------- Public API for ANY screen ----------
window.PulseSessions = {
  /** all sessions, newest last */
  list() {
    return readGlobalSessions();
  },
  /** latest session for a test name */
  latest(testName = null) {
    const list = readGlobalSessions();
    const filtered = testName
      ? list.filter((s) => s.testName === testName)
      : list;
    return filtered[filtered.length - 1] || null;
  },
  get(id) {
    return readGlobalSessions().find((s) => s.id === id) || null;
  },
  byTest(testName) {
    return readGlobalSessions().filter((s) => s.testName === testName);
  },
  /** only flagged/notes-bearing sessions — great for a review screen */
  flagged() {
    return readGlobalSessions().filter(
      (s) => (s.flagged || []).length || Object.keys(s.notes || {}).length,
    );
  },
  clear() {
    localStorage.removeItem(GLOBAL_SESSIONS_KEY);
  },
};

/** Keep relative paths for nested pages like /chemistry/cases.html */
function resolveMediaUrl(src) {
  if (!src || typeof src !== "string") return null;
  const s = src.trim();
  if (!s) return null;
  if (/^(https?:|data:|blob:|\/)/i.test(s)) return s;
  return s.replace(/^\.\//, "");
}

/* ---------- media: string | array ---------- */
function resolveMediaField(v) {
  if (Array.isArray(v)) {
    const list = v.map(resolveMediaUrl).filter(Boolean);
    return list.length ? list : null;
  }
  return resolveMediaUrl(v);
}
function explImgList(v) {
  if (!v) return [];
  return (Array.isArray(v) ? v : [v]).map(resolveMediaUrl).filter(Boolean);
}
/** make paths root-relative so other pages (xatolar, sessions) can show them */
function absMedia(src) {
  if (!src || typeof src !== "string") return null;
  if (/^(https?:|data:|blob:|\/)/i.test(src)) return src;
  try {
    return new URL(src, window.location.href).pathname;
  } catch (e) {
    return src;
  }
}
function absMediaField(v) {
  if (Array.isArray(v)) {
    const l = v.map(absMedia).filter(Boolean);
    return l.length ? l : null;
  }
  return absMedia(v);
}

/** explanation text + images: [[img:N]] tokens, leftovers appended */
function renderExplanationHtml(explanation, imgField) {
  const urls = explImgList(imgField);
  const used = new Set();
  const tag = (u) =>
    `<div class="mcq-explanation-img"><img src="${u}" alt="Izoh rasmi" loading="lazy" class="mcq-responsive-img" onerror="console.warn('Explanation img failed:', this.src)"></div>`;
  let html = String(explanation || "").replace(
    /\s*\[\[img:(\d+)\]\]\s*/g,
    (m, i) => {
      const u = urls[Number(i)];
      if (!u) return "";
      used.add(Number(i));
      return tag(u);
    },
  );
  urls.forEach((u, i) => {
    if (!used.has(i)) html += tag(u);
  });
  return html;
}

/* ---------- language (default: original English) ---------- */
const PULSE_LANG_KEY = "pulsego_lang_v1"; // sessionStorage (per tab)
function resolveLangInitial() {
  try {
    const s = (window.location.search || "").toLowerCase();
    if (/(^|[?&])lang=en\b/.test(s)) return "en";
    if (
      /(^|[?&])lang=uz\b/.test(s) ||
      /(^|[?&])uz(=1|=true)?(&|$)/.test(s) ||
      s.includes("?uz") // supports  ...?test=block1?uz
    )
      return "uz";
    return sessionStorage.getItem(PULSE_LANG_KEY) === "uz" ? "uz" : "en";
  } catch (e) {
    return "en";
  }
}
let currentLang = resolveLangInitial();

/** the question as it must be SHOWN right now (same indexes/correct as the original) */
function localizedQ(q) {
  const base = { q: q?.q, a: q?.a || [], explanation: q?.explanation || "" };
  const t = q?.uz;
  if (currentLang !== "uz" || !t || !t.q) return base;
  return {
    q: t.q,
    a: Array.isArray(t.a) && t.a.length === base.a.length ? t.a : base.a,
    explanation: t.explanation != null ? t.explanation : base.explanation,
  };
}

function rerenderCurrentQuestion() {
  if (!Array.isArray(currentTest) || !currentTest.length) return;
  if (currentIndex >= currentTest.length) return;
  const prev = examQuestionResults[currentIndex];
  if (prev) {
    answerChecked = true;
    selectedAnswerIndex = prev.selected;
    showQuestion(true);
  } else {
    showQuestion(false); // draft selection is restored from examDraftSelections
  }
}

function setPulseLang(lang, opts = {}) {
  currentLang = lang === "uz" ? "uz" : "en";
  try {
    sessionStorage.setItem(PULSE_LANG_KEY, currentLang);
  } catch (e) {}
  document.documentElement.lang = currentLang;
  try {
    const u = new URL(window.location.href);
    u.searchParams.set("lang", currentLang);
    history.replaceState({}, "", u.toString());
  } catch (e) {}
  ensureLangToggle();
  if (opts.render !== false) rerenderCurrentQuestion();
}
window.setPulseLang = setPulseLang;

function ensureLangStyles() {
  if (document.getElementById("pulse-lang-style")) return;
  const st = document.createElement("style");
  st.id = "pulse-lang-style";
  st.textContent = `
    #exam-lang-toggle { display:inline-flex; align-items:center; border-radius:999px;
      border:1px solid rgba(255,255,255,.18); overflow:hidden; flex-shrink:0; margin-left:.35rem; }
    #exam-lang-toggle button { border:none; background:transparent; color:rgba(240,253,250,.7);
      font-size:.68rem; font-weight:800; padding:.28rem .55rem; line-height:1; cursor:pointer; font-family:inherit; }
    #exam-lang-toggle button.active { background:rgba(16,185,129,.4); color:#fff; }
    #exam-lang-toggle button:hover:not(.active) { color:#fff; background:rgba(255,255,255,.08); }`;
  document.head.appendChild(st);
}

/** UZ | EN switch next to the Study/Exam switch — shown only if the test has translations */
function ensureLangToggle() {
  const has = (currentTest || []).some((q) => q && q.uz && q.uz.q);
  let wrap = document.getElementById("exam-lang-toggle");
  if (!has) {
    if (wrap) wrap.style.display = "none";
    return;
  }
  if (!wrap) {
    const anchor =
      document.getElementById("exam-mode-toggle") ||
      document.getElementById("timer");
    if (!anchor || !anchor.parentNode) return;
    ensureLangStyles();
    wrap = document.createElement("div");
    wrap.id = "exam-lang-toggle";
    wrap.title = "Til / Language";
    wrap.innerHTML = `
      <button type="button" data-lang="en">EN</button>
      <button type="button" data-lang="uz">UZ</button>`;
    anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
    wrap.querySelectorAll("button").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        setPulseLang(b.getAttribute("data-lang"));
      }),
    );
  }
  wrap.style.display = "inline-flex";
  wrap
    .querySelectorAll("button")
    .forEach((b) =>
      b.classList.toggle("active", b.getAttribute("data-lang") === currentLang),
    );
}

function getRandomTest(questions, n = "all") {
  const shuffledQuestions =
    n === "all" ? shuffle(questions) : shuffle(questions).slice(0, n);

  return shuffledQuestions.map((q) => {
    const order = shuffle(q.a.map((_, i) => i)); // permutation of indexes
    const shuffledAnswers = order.map((i) => q.a[i]);
    const photoRaw = pickQuestionPhoto(q);
    const imgRaw = pickExplanationImg(q);

    let uz = null;
    if (q.uz && q.uz.q) {
      const ua =
        Array.isArray(q.uz.a) && q.uz.a.length === q.a.length ? q.uz.a : null;
      uz = {
        q: q.uz.q,
        a: ua ? order.map((i) => ua[i]) : null,
        explanation: q.uz.explanation || null,
      };
    }

    return {
      q: q.q,
      photo: resolveMediaUrl(photoRaw),
      img: resolveMediaField(imgRaw), // string OR array
      a: shuffledAnswers,
      correct: order.indexOf(q.correct),
      explanation: q.explanation || null,
      uz,
    };
  });
}

/** Re-copy photo/img from window.tests if lost during mapping */
function reattachMediaFromBank(testName, items) {
  const bank = window.tests?.[testName];
  if (!Array.isArray(bank) || !Array.isArray(items)) return items;
  const byQ = new Map();
  bank.forEach((src) => {
    if (src && src.q) byQ.set(String(src.q).trim(), src);
  });
  return items.map((item) => {
    if (!item) return item;
    const src = byQ.get(String(item.q || "").trim());
    if (!src) return item;
    const photo = item.photo || resolveMediaUrl(pickQuestionPhoto(src));
    const img = item.img || resolveMediaField(pickExplanationImg(src));
    return Object.assign({}, item, {
      photo: photo || null,
      img: img || null,
      explanation: item.explanation || src.explanation || null,
      uz: item.uz || null,
    });
  });
}

window.getRandomTest = getRandomTest;
window.pickExplanationImg = pickExplanationImg;
window.resolveMediaUrl = resolveMediaUrl;
window.reattachMediaFromBank = reattachMediaFromBank;

// ========== PROGRESS (localStorage) ==========
const PROGRESS_KEY = "pulsego_test_progress_v1";

function readProgressStore() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      if (parsed.testName && parsed.currentIndex !== undefined) {
        const legacyKey = normalizeTestKey(parsed.testName);
        return { [legacyKey]: parsed };
      }
      return parsed;
    }
    return {};
  } catch (e) {
    return {};
  }
}

function estimateJsonBytes(obj) {
  try {
    return new Blob([JSON.stringify(obj)]).size;
  } catch (e) {
    return JSON.stringify(obj || {}).length;
  }
}

/** Drop oldest progress entries until under budget; keep `keepKey` if set */
function pruneProgressStore(store, keepKey = null, maxEntries = 8) {
  const next = store && typeof store === "object" ? { ...store } : {};
  const keys = Object.keys(next);
  if (keys.length <= maxEntries && keepKey && next[keepKey]) {
    // still may be too large per-entry; handled by caller
  }
  keys
    .map((k) => ({
      k,
      t: Date.parse(next[k]?.updatedAt || 0) || 0,
    }))
    .sort((a, b) => a.t - b.t)
    .forEach((row, idx, arr) => {
      if (arr.length - idx > maxEntries && row.k !== keepKey) {
        delete next[row.k];
      }
    });
  // If still many, force keep only keepKey + newest few
  const left = Object.keys(next);
  if (left.length > maxEntries) {
    left
      .map((k) => ({ k, t: Date.parse(next[k]?.updatedAt || 0) || 0 }))
      .sort((a, b) => b.t - a.t)
      .slice(maxEntries)
      .forEach(({ k }) => {
        if (k !== keepKey) delete next[k];
      });
  }
  return next;
}

function writeProgressStore(store) {
  const payload = store || {};
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(payload));
    return true;
  } catch (e) {
    console.warn("⚠️ writeProgressStore quota issue, pruning…", e?.name || e);
    try {
      // 1) prune other tests
      let pruned = pruneProgressStore(payload, null, 5);
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(pruned));
      return true;
    } catch (e2) {
      try {
        // 2) keep only newest 2 entries
        let pruned = pruneProgressStore(payload, null, 2);
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(pruned));
        return true;
      } catch (e3) {
        try {
          // 3) clear progress store entirely as last resort
          localStorage.removeItem(PROGRESS_KEY);
          localStorage.setItem(PROGRESS_KEY, JSON.stringify({}));
          console.error(
            "❌ writeProgressStore: cleared progress store after quota",
          );
        } catch (e4) {
          console.error("❌ writeProgressStore failed hard:", e4);
        }
        return false;
      }
    }
  }
}

function normalizeTestKey(name) {
  return String(name || "")
    .trim()
    .toLowerCase();
}

function resolveTestKey(requestedName, testsObj = null) {
  const normalizedRequested = normalizeTestKey(requestedName);
  const allTests = testsObj && typeof testsObj === "object" ? testsObj : {};
  const exactKey = Object.keys(allTests).find(
    (key) => normalizeTestKey(key) === normalizedRequested,
  );
  return exactKey || String(requestedName || "").trim();
}

/** Slim mistakes for progress only (full mistakes still in memory + results) */
function slimMistakesForProgress(list) {
  if (!Array.isArray(list)) return [];
  return list.map((m) => ({
    q: typeof m?.q === "string" ? m.q.slice(0, 400) : m?.q || "",
    correct: m?.correct,
    selected: m?.selected,
    testName: m?.testName || null,
    // omit photo/img/a/explanation from progress — huge & not needed to resume UI
  }));
}

/** Cap note text length per question in progress */
function slimExamNotes(notes) {
  if (!notes || typeof notes !== "object") return {};
  const out = {};
  Object.keys(notes).forEach((k) => {
    const v = notes[k];
    if (typeof v === "string") out[k] = v.slice(0, 2000);
    else if (v != null) out[k] = v;
  });
  return out;
}

function saveTestProgress() {
  try {
    if (examSessionEnded) {
      console.log("⏭ skip saveTestProgress: session ended");
      return;
    }
    if (
      !currentTestName ||
      !Array.isArray(currentTest) ||
      currentTest.length === 0
    ) {
      return;
    }
    const canonicalTestName = normalizeTestKey(currentTestName);
    console.log(
      `💾 Saving progress for test: "${currentTestName}" → "${canonicalTestName}"`,
    );
    const data = {
      testName: canonicalTestName,
      testNameRaw: currentTestName,
      hasStarted: true,
      currentIndex,
      score,
      // slim — full mistake objects blow localStorage quota
      mistakes: slimMistakesForProgress(mistakes),
      total: currentTest.length,
      timeLeft,
      totalTestTime,
      examQuestionResults: examQuestionResults || {},
      examDraftSelections: examDraftSelections || {},
      examFlagged: Array.from(examFlaggedQuestions || []),
      examNotes: slimExamNotes(examNotes),
      updatedAt: new Date().toISOString(),
    };
    syncGlobalSession("running"); // live mirror — other screen sees state in real time
    console.log(`📊 Progress data:`, {
      testName: data.testName,
      currentIndex: data.currentIndex,
      total: data.total,
      score: data.score,
      approxBytes: estimateJsonBytes(data),
    });
    let store = readProgressStore();
    // Prefer keeping current test; prune others if store already large
    if (estimateJsonBytes(store) > 1_500_000) {
      store = pruneProgressStore(store, canonicalTestName, 4);
    }
    store[canonicalTestName] = data;
    const ok = writeProgressStore(store);
    if (!ok) {
      // Last attempt: write only this test
      writeProgressStore({ [canonicalTestName]: data });
    }
    console.log(
      ok ? `✅ Progress saved to localStorage` : `⚠️ Progress save degraded`,
    );
  } catch (e) {
    console.error("❌ Progress save failed:", e);
  }
}

function loadTestProgress(testName) {
  try {
    const store = readProgressStore();
    if (!store || Object.keys(store).length === 0) {
      console.log("ℹ️  loadTestProgress: No saved progress in localStorage");
      return null;
    }
    const normalizedRequested = normalizeTestKey(testName);
    let data = store[normalizedRequested];
    if (!data) {
      const matchedKey = Object.keys(store).find(
        (key) => normalizeTestKey(key) === normalizedRequested,
      );
      data = matchedKey ? store[matchedKey] : null;
    }
    if (!data) {
      console.log("ℹ️  loadTestProgress: No saved progress for this test");
      return null;
    }
    console.log("loadTestProgress: Found saved progress:", {
      savedTestName: data.testName,
      requestedTestName: testName,
      normalizedSaved: normalizeTestKey(data.testName),
      normalizedRequested,
      currentIndex: data.currentIndex,
      total: data.total,
      score: data.score,
    });

    if (normalizeTestKey(data.testName) !== normalizedRequested) {
      console.log("❌ loadTestProgress: Test name mismatch!");
      return null;
    }

    if (data.updatedAt) {
      const age = Date.now() - new Date(data.updatedAt).getTime();
      if (age > 24 * 60 * 60 * 1000) {
        console.log("⏰ loadTestProgress: Progress too old (24h+), clearing");
        const nextStore = readProgressStore();
        delete nextStore[normalizedRequested];
        writeProgressStore(nextStore);
        return null;
      }
    }
    console.log("✅ loadTestProgress: Returning valid progress");
    return data;
  } catch (e) {
    console.error("❌ loadTestProgress error:", e);
    return null;
  }
}

function clearTestProgress() {
  try {
    const key = normalizeTestKey(currentTestName);
    if (!key) {
      localStorage.removeItem(PROGRESS_KEY);
      return;
    }
    const store = readProgressStore();
    delete store[key];
    writeProgressStore(store);
  } catch (e) {}
}

function saveProgressOnPageLeave(reason = "unknown") {
  try {
    if (examSessionEnded) return;
    if (
      !currentTestName ||
      !Array.isArray(currentTest) ||
      currentTest.length === 0
    )
      return;
    console.log(`💾 Auto-save on page leave (${reason})`);
    saveTestProgress();
  } catch (e) {
    console.warn("Auto-save on leave failed:", e);
  }
}

const SESSION_MODE_KEY = "pulsego_session_mode_v1";
let examSessionMode = "study"; // "study" | "exam"

function normalizeSessionMode(raw) {
  const m = String(raw || "")
    .toLowerCase()
    .trim();
  if (["exam", "exam_mode", "exam-mode", "imtihon"].includes(m)) return "exam";
  if (
    ["study", "study_mode", "study-mode", "o'rganish", "organish"].includes(m)
  )
    return "study";
  return null;
}

/** Read mode from URL ?mode=exam|study (global link support) */
function resolveSessionModeFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeSessionMode(params.get("mode"));
  } catch (e) {
    return null;
  }
}

function resolveSessionMode() {
  const fromUrl = resolveSessionModeFromUrl();
  if (fromUrl) return fromUrl;
  try {
    const saved = localStorage.getItem(SESSION_MODE_KEY);
    const n = normalizeSessionMode(saved);
    if (n) return n;
  } catch (e) {}
  return "study";
}

function setExamSessionMode(mode, opts = {}) {
  const updateUrl = opts.updateUrl !== false;
  const next = mode === "exam" ? "exam" : "study";
  examSessionMode = next;
  try {
    localStorage.setItem(SESSION_MODE_KEY, next);
  } catch (e) {}

  document.body.classList.toggle("pulse-exam-strict", next === "exam");
  document.body.classList.toggle("pulse-study-mode", next === "study");

  if (updateUrl) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("mode", next);
      history.replaceState({}, "", url.toString());
    } catch (e) {}
  }

  ensureExamModeToggle();
  updateExamModeToggleUI();
  updateExamHeader();
  syncTimerWithSessionMode();
  // Study = explanations; Exam = hide explanations + collapse right pane content
  try {
    if (document.getElementById("case-controls")) renderCaseControls();
    document.dispatchEvent(new CustomEvent("uw-split-refresh"));
  } catch (e) {}
}

/** Study mode: no time limit. Exam mode: countdown timer. */
function syncTimerWithSessionMode() {
  const timerEl = document.getElementById("timer");
  if (isExamStrictMode()) {
    if (timerEl) timerEl.style.display = "";
    if (
      document.body.classList.contains("exam-mode-active") &&
      currentTest.length &&
      !examTimerPaused
    ) {
      startCaseTimer();
    }
  } else {
    clearInterval(timer);
    if (timerEl) {
      timerEl.style.display = "none";
      timerEl.classList.remove("warning", "danger");
    }
  }
}

function getExamSessionMode() {
  return examSessionMode === "exam" ? "exam" : "study";
}

function isExamStrictMode() {
  return getExamSessionMode() === "exam";
}

function ensureExamModeToggle() {
  const timerEl = document.getElementById("timer");
  if (!timerEl) return;
  if (document.getElementById("exam-mode-toggle")) return;

  const wrap = document.createElement("div");
  wrap.id = "exam-mode-toggle";
  wrap.title = "Rejim: Study (izoh bilan) yoki Exam (imtihon)";
  wrap.innerHTML = `
    <button type="button" data-mode="study">Study</button>
    <button type="button" data-mode="exam">Exam</button>
  `;
  // Insert right after timer
  if (timerEl.parentNode) {
    timerEl.parentNode.insertBefore(wrap, timerEl.nextSibling);
  }

  wrap.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      setExamSessionMode(btn.getAttribute("data-mode"));
    });
  });
  updateExamModeToggleUI();
}

function updateExamModeToggleUI() {
  const wrap = document.getElementById("exam-mode-toggle");
  if (!wrap) return;
  wrap.querySelectorAll("button").forEach((btn) => {
    btn.classList.toggle(
      "active",
      btn.getAttribute("data-mode") === getExamSessionMode(),
    );
  });
}

function formatTime(sec) {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function loadFallbackResults() {
  try {
    const raw = localStorage.getItem("pulsego_test_results_v1");
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed.tests || [];
  } catch (e) {
    console.error("Failed to load fallback results", e);
    return [];
  }
}

function buildResultEntry(resultData) {
  const total = resultData.total || 0;
  const correct = resultData.correct || 0;
  const solved =
    resultData.solved != null
      ? resultData.solved
      : correct + (resultData.wrong || 0);
  const wrong =
    resultData.wrong != null ? resultData.wrong : Math.max(0, solved - correct);
  const unsolved =
    resultData.unsolved != null
      ? resultData.unsolved
      : Math.max(0, total - solved);
  const percent =
    resultData.percent != null
      ? resultData.percent
      : solved === 0
        ? 0
        : Math.round((correct / solved) * 100);

  return {
    id: Date.now(),
    testName: resultData.testName || "unknown",
    total,
    correct,
    solved,
    wrong,
    unsolved,
    percent,
    date: new Date().toISOString(),
    mistakesCount: resultData.mistakes?.length || wrong || 0,
    partial: !!resultData.partial,
  };
}

/**
 * ALWAYS write localStorage first (source of truth for page stats),
 * then sync to Data layer if available.
 */
function saveTestResult(resultData) {
  const entry = buildResultEntry(resultData);
  let localOk = false;

  // 1) Local durable store — never skip this
  try {
    const raw = localStorage.getItem("pulsego_test_results_v1");
    const obj = raw ? JSON.parse(raw) : { tests: [] };
    if (!Array.isArray(obj.tests)) obj.tests = [];
    obj.tests.push(entry);
    // keep last 200 runs
    if (obj.tests.length > 200) obj.tests = obj.tests.slice(-200);
    localStorage.setItem("pulsego_test_results_v1", JSON.stringify(obj));
    localOk = true;
  } catch (e) {
    console.error("Failed to save local test result", e);
  }

  // 2) Also mirror into pulsego_data_v1.results if present
  try {
    const raw = localStorage.getItem("pulsego_data_v1");
    const data = raw ? JSON.parse(raw) : {};
    data.results = Array.isArray(data.results) ? data.results : [];
    data.results.push(entry);
    if (data.results.length > 200) data.results = data.results.slice(-200);
    localStorage.setItem("pulsego_data_v1", JSON.stringify(data));
  } catch (e) {
    console.error("Failed to mirror result into pulsego_data_v1", e);
  }

  // 3) Cloud / Data layer (best effort, after local)
  if (window.Data?.recordTestResult) {
    try {
      Data.recordTestResult(resultData);
    } catch (e) {
      console.error("Data.recordTestResult failed", e);
    }
  }

  // 4) Notify listing pages
  try {
    window.dispatchEvent(
      new CustomEvent("pulse:result-saved", { detail: entry }),
    );
  } catch (e) {}

  return localOk ? entry : null;
}

/**
 * ONE Firestore write per finished/stopped test.
 * LocalStorage remains source of truth (sessions, results, flagged, notes, mistakes).
 * Cloud gets a single summary doc: title, stats, time spent, marks counts.
 */
async function writeTestRunToFirestoreOnce(payload) {
  try {
    // Prefer Data API, then pulsego_data_v1, then pulsego_user_v1
    let user = null;
    try {
      if (window.Data && typeof window.Data.getUser === "function") {
        user = window.Data.getUser();
      }
    } catch (e) {}
    if (!user || !user.uid) {
      try {
        const raw = localStorage.getItem("pulsego_data_v1");
        user = raw ? JSON.parse(raw).user || null : null;
      } catch (e) {}
    }
    if (!user || !user.uid) {
      try {
        const raw = localStorage.getItem("pulsego_user_v1");
        const cached = raw ? JSON.parse(raw) : null;
        if (cached && cached.uid) {
          user = {
            uid: cached.uid,
            name:
              cached.fullName ||
              `${cached.firstName || ""} ${cached.lastName || ""}`.trim() ||
              "User",
            email: cached.email || "",
            photoURL: cached.photoURL || "",
          };
        }
      } catch (e) {}
    }

    if (!user || !user.uid) {
      console.log("☁️ skip Firestore write: no user uid");
      return null;
    }

    const isAuthUser = !!(user.email || user.photoURL);
    const collectionName = isAuthUser ? "user" : "users";
    const runId = String(
      payload.id ||
        (typeof sessionStartTime !== "undefined" && sessionStartTime
          ? sessionStartTime.getTime()
          : Date.now()),
    );

    const docPayload = {
      id: runId,
      testName: payload.testName || "unknown",
      testTitle: payload.testTitle || payload.testName || "unknown",
      mode: payload.mode || "study",
      status: payload.status || "completed",
      partial: !!payload.partial,
      total: Number(payload.total) || 0,
      solved: Number(payload.solved) || 0,
      correct: Number(payload.correct) || 0,
      wrong: Number(payload.wrong) || 0,
      unsolved: Number(payload.unsolved) || 0,
      percent: Number(payload.percent) || 0,
      timeSpentSec: Number(payload.timeSpentSec) || 0,
      totalTestTime: Number(payload.totalTestTime) || 0,
      flaggedCount: Number(payload.flaggedCount) || 0,
      notesCount: Number(payload.notesCount) || 0,
      mistakesCount: Number(payload.mistakesCount) || 0,
      prepSessionId: payload.prepSessionId || null,
      prepSubjectId: payload.prepSubjectId || null,
      pagePath:
        payload.pagePath ||
        (typeof location !== "undefined" ? location.pathname : null),
      uid: user.uid,
      userName: user.name || user.fullName || "",
      userEmail: user.email || "",
      startedAt: payload.startedAt || null,
      finishedAt: payload.finishedAt || new Date().toISOString(),
      syncedAt: new Date().toISOString(),
    };

    let setDocFn = typeof setDoc === "function" ? setDoc : null;
    let docFn = typeof doc === "function" ? doc : null;
    let dbRef = typeof db !== "undefined" ? db : null;

    if (!setDocFn || !docFn || !dbRef) {
      const mod = await import("../../firebase.js");
      setDocFn = mod.setDoc;
      docFn = mod.doc;
      dbRef = mod.db;
    }

    if (!setDocFn || !docFn || !dbRef) {
      console.error("☁️ Firestore setDoc/doc/db unavailable");
      return null;
    }

    // Exactly ONE document write
    const ref = docFn(dbRef, collectionName, user.uid, "runs", runId);
    await setDocFn(ref, docPayload, { merge: true });
    console.log(
      `☁️ Firestore 1-write OK → ${collectionName}/${user.uid}/runs/${runId}`,
    );

    // Optional: notify Data layer so it can skip full multi-doc smartSync
    try {
      if (window.Data && typeof window.Data.markRunSynced === "function") {
        window.Data.markRunSynced(runId, docPayload);
      }
    } catch (e) {}

    return docPayload;
  } catch (e) {
    console.error("☁️ writeTestRunToFirestoreOnce failed:", e);
    return null;
  }
}

window.writeTestRunToFirestoreOnce = writeTestRunToFirestoreOnce;

/** Unified results for pages/stats (local first, then Data) */
function getUnifiedTestResults() {
  const map = new Map();
  const add = (list) => {
    if (!Array.isArray(list)) return;
    list.forEach((e) => {
      if (!e) return;
      const key = `${e.testName}|${e.date}|${e.correct}|${e.total}|${e.solved}`;
      if (!map.has(key)) map.set(key, e);
    });
  };
  try {
    const raw = localStorage.getItem("pulsego_test_results_v1");
    const obj = raw ? JSON.parse(raw) : {};
    add(obj.tests);
  } catch (e) {}
  try {
    const raw = localStorage.getItem("pulsego_data_v1");
    const data = raw ? JSON.parse(raw) : {};
    add(data.results);
    add(data.testResults);
  } catch (e) {}
  try {
    if (window.Data?.getResults) add(Data.getResults());
  } catch (e) {}
  return Array.from(map.values());
}

function getTestResults() {
  const unified = getUnifiedTestResults();
  if (unified.length) return unified;
  if (window.Data?.getResults) {
    try {
      const remote = Data.getResults();
      if (Array.isArray(remote) && remote.length) return remote;
    } catch (e) {
      console.error("Data.getResults failed", e);
    }
  }
  return loadFallbackResults();
}

function getStoredMistakes() {
  if (window.Data?.getPendingMistakes) {
    try {
      return Data.getPendingMistakes();
    } catch (e) {
      console.error("Data.getPendingMistakes failed", e);
    }
  }
  try {
    const raw = localStorage.getItem("pulsego_data_v1");
    const data = raw ? JSON.parse(raw) : {};
    return data.mistakes || [];
  } catch (e) {
    console.error("Failed to read stored mistakes", e);
    return [];
  }
}

function getResolvedMistakes() {
  if (window.Data?.getResolvedMistakes) {
    try {
      return Data.getResolvedMistakes();
    } catch (e) {
      console.error("Data.getResolvedMistakes failed", e);
    }
  }
  try {
    const raw = localStorage.getItem("pulsego_data_v1");
    const data = raw ? JSON.parse(raw) : {};
    return data.resolvedMistakes || [];
  } catch (e) {
    console.error("Failed to read resolved mistakes", e);
    return [];
  }
}

let currentXatolarSessionId = null;

function setXatolarSessionId(sessionId) {
  currentXatolarSessionId = sessionId || null;
}

function getStoredMistakesForSession() {
  const mistakes = getStoredMistakes();
  if (!currentXatolarSessionId) return mistakes;
  return mistakes.filter(
    (item) => item.prepSessionId === currentXatolarSessionId,
  );
}

function getResolvedMistakesForSession() {
  const resolved = getResolvedMistakes();
  if (!currentXatolarSessionId) return resolved;
  return resolved.filter(
    (item) => item.prepSessionId === currentXatolarSessionId,
  );
}

function getStoredAppData() {
  if (window.Data && typeof Data._getRawData === "function") {
    return Data._getRawData();
  }
  try {
    const raw = localStorage.getItem("pulsego_data_v1");
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error("Failed to read stored app data", e);
    return {};
  }
}

function saveStoredAppData(data) {
  if (window.Data && typeof Data._saveRawData === "function") {
    return Data._saveRawData(data);
  }
  try {
    localStorage.setItem("pulsego_data_v1", JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save stored app data", e);
  }
}

function getPrepSessionsData() {
  const data = getStoredAppData();
  return Array.isArray(data.preparationSessions)
    ? data.preparationSessions
    : [];
}

function savePrepSessionsData(sessions) {
  const data = getStoredAppData();
  data.preparationSessions = sessions;
  saveStoredAppData(data);
}

function getPrepSessionData(sessionId) {
  return getPrepSessionsData().find((item) => item.id === sessionId) || null;
}

function savePrepSessionData(session) {
  const sessions = getPrepSessionsData();
  const idx = sessions.findIndex((item) => item.id === session.id);
  if (idx !== -1) sessions[idx] = session;
  else sessions.push(session);
  savePrepSessionsData(sessions);
}

function recordPrepSessionResult(sessionId, subjectId, result) {
  if (!sessionId || !subjectId || !result) return;

  const session = getPrepSessionData(sessionId);
  if (!session) return;

  session.startedAt = session.startedAt || new Date().toISOString();
  session.lastActivityAt = new Date().toISOString();
  session.subjectStats = session.subjectStats || {};

  const subjectStat = session.subjectStats[subjectId] || {
    testsTaken: 0,
    totalQuestions: 0,
    solvedQuestions: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    unsolvedQuestions: 0,
    mistakesCount: 0,
    accuracy: 0,
  };

  const total = result.total || 0;
  const correct = result.correct || 0;
  const wrong =
    result.wrong != null
      ? result.wrong
      : Array.isArray(result.mistakes)
        ? result.mistakes.length
        : 0;
  const solved = result.solved != null ? result.solved : correct + wrong;
  const unsolved =
    result.unsolved != null ? result.unsolved : Math.max(0, total - solved);
  const mistakesCount = (result.mistakes || []).length;

  subjectStat.testsTaken += 1;
  subjectStat.totalQuestions += total;
  subjectStat.solvedQuestions = (subjectStat.solvedQuestions || 0) + solved;
  subjectStat.correctAnswers += correct;
  subjectStat.wrongAnswers += wrong;
  subjectStat.unsolvedQuestions =
    (subjectStat.unsolvedQuestions || 0) + unsolved;
  subjectStat.mistakesCount += mistakesCount;
  subjectStat.accuracy = subjectStat.solvedQuestions
    ? Math.round(
        (subjectStat.correctAnswers / subjectStat.solvedQuestions) * 100,
      )
    : 0;
  subjectStat.updatedAt = session.lastActivityAt;
  session.subjectStats[subjectId] = subjectStat;

  session.stats = session.stats || {
    totalQuestions: 0,
    solvedQuestions: 0,
    correctAnswers: 0,
    wrongAnswers: 0,
    unsolvedQuestions: 0,
    accuracy: 0,
    updatedAt: null,
  };

  session.stats.totalQuestions += total;
  session.stats.solvedQuestions += solved;
  session.stats.correctAnswers += correct;
  session.stats.wrongAnswers += wrong;
  session.stats.unsolvedQuestions =
    (session.stats.unsolvedQuestions || 0) + unsolved;
  session.stats.accuracy = session.stats.solvedQuestions
    ? Math.round(
        (session.stats.correctAnswers / session.stats.solvedQuestions) * 100,
      )
    : 0;
  session.stats.updatedAt = session.lastActivityAt;

  session.testResults = session.testResults || [];
  session.testResults.push({
    id: Date.now(),
    subjectId,
    testName: result.testName || "unknown",
    total,
    correct,
    wrong,
    solved,
    unsolved,
    percent: solved === 0 ? 0 : Math.round((correct / solved) * 100),
    mistakesCount,
    date: session.lastActivityAt,
    partial: unsolved > 0,
    prep: true,
  });

  savePrepSessionData(session);
  persistSessionMistakesToStore(result.mistakes || [], result.testName);
}

function getPrepContext() {
  const params = new URLSearchParams(window.location.search);
  const prepSessionId = params.get("prepSession");
  const prepSubjectId = params.get("prepSubject");
  if (!prepSessionId || !prepSubjectId) return null;
  return { sessionId: prepSessionId, subjectId: prepSubjectId };
}

function initPrepContext() {
  const prepContext = getPrepContext();
  if (!prepContext) return;

  const session = getPrepSessionData(prepContext.sessionId);
  if (session) {
    session.startedAt = session.startedAt || new Date().toISOString();
    session.lastActivityAt = new Date().toISOString();
    savePrepSessionData(session);
    prepContext.sessionName = session.examType || session.id;
  }

  window.__prepContext = prepContext;
  window.__prepSessionActive = prepContext;
}

function showPrepBanner() {
  return;
}

function resolveStoredMistakeById(mistakeId) {
  if (!mistakeId) return false;

  if (window.Data?.resolveMistake) {
    try {
      return Data.resolveMistake(mistakeId);
    } catch (e) {
      console.error("Data.resolveMistake failed", e);
    }
  }

  try {
    const raw = localStorage.getItem("pulsego_data_v1");
    const data = raw ? JSON.parse(raw) : {};
    data.mistakes = data.mistakes || [];
    data.resolvedMistakes = data.resolvedMistakes || [];

    const idx = data.mistakes.findIndex((m) => m.id === mistakeId);
    if (idx === -1) {
      localStorage.setItem("pulsego_data_v1", JSON.stringify(data));
      return false;
    }

    const removed = data.mistakes.splice(idx, 1)[0];
    removed.resolvedAt = new Date().toISOString();
    data.resolvedMistakes.push(removed);

    try {
      if (removed.prepSessionId) {
        data.preparationSessions = data.preparationSessions || [];
        const sess = data.preparationSessions.find(
          (s) => s.id === removed.prepSessionId,
        );
        if (sess && removed.prepSubjectId && sess.subjectStats) {
          const ss = sess.subjectStats[removed.prepSubjectId];
          if (ss && typeof ss.mistakesCount === "number") {
            ss.mistakesCount = Math.max(0, ss.mistakesCount - 1);
          }
        }
      }
    } catch (er) {
      console.error("Failed to update prep session on mistake resolve", er);
    }

    localStorage.setItem("pulsego_data_v1", JSON.stringify(data));
    return true;
  } catch (e) {
    console.error("Failed to resolve fallback stored mistake", e);
    return false;
  }
}

function getMistakeQuestion(item) {
  return item.question || item.q || "Savol yo‘q";
}

function getMistakeCorrectAnswer(item) {
  if (item.correctAnswer) return item.correctAnswer;
  if (item.a && typeof item.correct === "number")
    return item.a[item.correct] ?? "";
  return "";
}

function getMistakeUserAnswer(item) {
  if (item.userAnswer) return item.userAnswer;
  if (item.a && typeof item.selected === "number")
    return item.a[item.selected] ?? "";
  return "";
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-src="${src}"]`)) return resolve();

    const existing = Array.from(document.scripts).find(
      (s) => s.src === src || s.dataset.src === src,
    );
    if (existing) {
      if (existing.onload) existing.onload = () => resolve();
      else resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.dataset.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script ${src}`));
    document.head.appendChild(script);
  });
}

function waitForImagesInContainer(container) {
  const images = Array.from(container.querySelectorAll("img"));
  if (!images.length) return Promise.resolve();

  return Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth !== 0) return resolve();
          img.onload = () => resolve();
          img.onerror = () => resolve();
        }),
    ),
  );
}

function buildXatolarPdfPageHtml(item, index, total, groupName) {
  const answers = Array.isArray(item.a) ? item.a : [];
  const correctIndex = typeof item.correct === "number" ? item.correct : -1;
  const selectedIndex = typeof item.selected === "number" ? item.selected : -1;

  const imageHtml = item.photo
    ? `<div style="text-align:center;margin:20px 0;"><img src="${item.photo}" style="max-width:100%;border-radius:18px;box-shadow:0 16px 40px rgba(15,23,42,.12);" alt="Savol rasmi"/></div>`
    : "";

  const answerItems = answers
    .map((answer, idx) => {
      const isCorrect = idx === correctIndex;
      const isSelected = idx === selectedIndex;
      const badge = isCorrect
        ? `<span style="display:inline-block;margin-left:10px;padding:4px 10px;border-radius:999px;background:#198754;color:#fff;font-size:11px;">To'g'ri</span>`
        : isSelected
          ? `<span style="display:inline-block;margin-left:10px;padding:4px 10px;border-radius:999px;background:#dc3545;color:#fff;font-size:11px;">Siz tanlagan</span>`
          : "";
      const bg = isCorrect ? "#ecfdf5" : isSelected ? "#ffe4e6" : "#f8fafc";
      const border = isCorrect ? "#d1fae5" : isSelected ? "#f8d7da" : "#e2e8f0";
      return `<li style="list-style:none;margin-bottom:10px;padding:14px 16px;border-radius:16px;background:${bg};border:1px solid ${border};display:flex;justify-content:space-between;align-items:center;"><span>${answer}</span>${badge}</li>`;
    })
    .join("");

  const createdAt = new Date().toLocaleDateString("uz-UZ", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return `
    <div style="font-family:Inter,system-ui,sans-serif;box-sizing:border-box;width:595px;min-height:842px;padding:32px;background:#fff;color:#111827;display:flex;flex-direction:column;justify-content:space-between;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:24px;">
          <div>
            <div style="font-size:12px;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;color:#0f172a;margin-bottom:8px;">PulseGo</div>
            <div style="font-size:24px;font-weight:800;line-height:1.1;">Xatolar hisobot</div>
            <div style="font-size:13px;color:#475569;margin-top:10px;">${groupName} · ${index + 1}/${total} savol</div>
          </div>
          <div style="text-align:right;font-size:12px;color:#6b7280;">${createdAt}</div>
        </div>
        <div style="padding:24px;border:1px solid #e2e8f0;border-radius:24px;background:#f8fafc;">
          <div style="font-size:16px;font-weight:700;color:#111827;margin-bottom:18px;">${index + 1}. ${getMistakeQuestion(item)}</div>
          ${imageHtml}
          <div style="font-size:15px;font-weight:600;color:#111827;margin-bottom:14px;">Javoblar</div>
          <ul style="margin:0;padding:0;">${answerItems}</ul>
          <div style="margin-top:20px;display:grid;gap:10px;font-size:14px;color:#334155;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;"><span style="font-weight:700;">To‘g‘ri javob:</span><span>${getMistakeCorrectAnswer(item) || "-"}</span></div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;"><span style="font-weight:700;">Sizning javob:</span><span>${getMistakeUserAnswer(item) || "-"}</span></div>
          </div>
        </div>
      </div>
      <div style="margin-top:28px;padding-top:18px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#64748b;">
        <div>PulseGo • professional test platform</div>
        <div>Sahifa ${index + 1} / ${total}</div>
      </div>
    </div>`;
}

async function downloadXatolar() {
  let items = getStoredMistakesForSession();
  if (currentXatolarGroupName) {
    items = items.filter(
      (x) => (x.testName || "Noma'lum test") === currentXatolarGroupName,
    );
  }
  if (!items.length) {
    alert("Xatolar topilmadi.");
    return;
  }

  try {
    await loadScriptOnce(
      "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
    );
    await loadScriptOnce(
      "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
    );
  } catch (error) {
    console.error(error);
    alert("PDF kutubxonasi yuklanmadi.");
    return;
  }

  const groupName = currentXatolarGroupName || "PulseGo xatolar guruhi";
  const filename = `PulseGo-xatolar-${groupName.replace(/\s+/g, "-").toLowerCase()}-${new Date().toISOString().slice(0, 10)}.pdf`;
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const container = document.createElement("div");
  container.style.cssText = `position:fixed;left:-9999px;top:0;width:${pageWidth}px;min-height:${pageHeight}px;background:#fff;`;
  document.body.appendChild(container);

  for (let i = 0; i < items.length; i++) {
    container.innerHTML = buildXatolarPdfPageHtml(
      items[i],
      i,
      items.length,
      groupName,
    );
    await waitForImagesInContainer(container);
    const canvas = await window.html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
    });
    const imgData = canvas.toDataURL("image/jpeg", 1.0);
    if (i > 0) pdf.addPage();
    pdf.addImage(imgData, "JPEG", 0, 0, pageWidth, pageHeight);
  }
  pdf.save(filename);
  document.body.removeChild(container);
}

function createXatolarModal() {
  if (document.getElementById("xatolarModal")) return;

  const modalHtml = `
    <div class="modal fade" id="xatolarModal" tabindex="-1">
      <div class="modal-dialog modal-dialog-centered modal-xl">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Xatolar ro'yxati</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div id="xatolarSummary" class="mb-3"></div>
            <div id="xatolarList" class="row g-3"></div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-primary" onclick="downloadXatolar()">Yuklab olish</button>
            <button type="button" class="btn btn-success" onclick="startXatolarReview()">Xatolarni yechish</button>
          </div>
        </div>
      </div>
    </div>`;

  const container = document.createElement("div");
  container.innerHTML = modalHtml;
  document.body.appendChild(container.firstElementChild);
}

function openXatolarModal() {
  createXatolarModal();
  const list = document.getElementById("xatolarList");
  const summary = document.getElementById("xatolarSummary");
  const items = getStoredMistakesForSession();

  if (summary) {
    summary.innerHTML = `
      <strong>Saqlangan xatolar:</strong> ${items.length} ta |
      <strong>Tog'rilanganlar:</strong> ${getResolvedMistakesForSession().length} ta`;
  }

  currentXatolarGroupName = null;

  if (list) {
    if (!items.length) {
      list.innerHTML = `<div class="col-12"><div class="alert alert-info">Hozircha xatolar mavjud emas.</div></div>`;
    } else {
      const groups = {};
      items.forEach((item) => {
        const name = item.testName || "Noma'lum test";
        if (!groups[name]) groups[name] = [];
        groups[name].push(item);
      });

      if (!document.getElementById("mistake-card-style")) {
        const style = document.createElement("style");
        style.id = "mistake-card-style";
        style.textContent = `
          .mistake-card{border:none;border-radius:20px;overflow:hidden;transition:.25s ease;box-shadow:0 6px 18px rgba(0,0,0,.08);background:#fff}
          .mistake-card:hover{transform:translateY(-5px);box-shadow:0 12px 28px rgba(0,0,0,.15)}
          .mistake-icon{width:60px;height:60px;border-radius:50%;background:#e8f5e9;display:flex;align-items:center;justify-content:center;color:#198754;font-size:28px;flex-shrink:0}
          .mistake-badge{background:#ffe5e5;color:#dc3545;padding:6px 14px;border-radius:999px;font-size:13px;font-weight:600}
          .mistake-btn{border-radius:50px;padding:10px 24px;font-weight:600;transition:.2s}
          .mistake-btn:hover{transform:scale(1.05)}`;
        document.head.appendChild(style);
      }

      list.innerHTML = Object.entries(groups)
        .map(([testName, mistakes]) => {
          const lastDate = mistakes[0].date
            ? new Date(mistakes[0].date).toLocaleString("uz-UZ")
            : "Sana yo'q";
          return `
            <div class="col-12 mb-3">
              <div class="card mistake-card">
                <div class="card-body">
                  <div class="d-flex justify-content-between align-items-center flex-wrap gap-3">
                    <div class="d-flex align-items-center">
                      <div class="mistake-icon"><i class="bi bi-journal-medical"></i></div>
                      <div class="ms-3">
                        <h5 class="fw-bold mb-1">${testName}</h5>
                        <span class="mistake-badge">${mistakes.length} ta xato</span>
                        <div class="text-muted mt-2"><i class="bi bi-clock-history"></i> ${lastDate}</div>
                      </div>
                    </div>
                    <div class="d-flex gap-2 flex-wrap">
                      <button class="btn btn-success mistake-btn" onclick="startXatolarReview('${testName}')">
                        <i class="bi bi-play-fill"></i> Boshlash
                      </button>
                      <button class="btn btn-secondary mistake-btn" onclick="openGroupMistakes('${testName}')">
                        <i class="bi bi-eye"></i> Ko'rish
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>`;
        })
        .join("");
    }
  }

  const modalEl = document.getElementById("xatolarModal");
  if (modalEl) bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

function openGroupMistakes(testName) {
  currentXatolarGroupName = testName;
  const items = getStoredMistakesForSession().filter(
    (x) => (x.testName || "Noma'lum test") === testName,
  );
  const list = document.getElementById("xatolarList");

  list.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div>
        <h5 class="mb-0">${testName}</h5>
        <small class="text-muted">${items.length} ta savol</small>
      </div>
      <button class="btn btn-sm btn-secondary" onclick="openXatolarModal()">Orqaga</button>
    </div>`;

  items.forEach((q, index) => {
    const answers = Array.isArray(q.a) ? q.a : [];
    const correctIndex = typeof q.correct === "number" ? q.correct : -1;
    const selectedIndex = typeof q.selected === "number" ? q.selected : -1;

    const imageHtml = q.photo
      ? `<div class="text-center mb-3"><img src="${q.photo}" class="img-fluid rounded" alt="Savol rasmi"></div>`
      : "";

    const answerList = answers
      .map((answer, idx) => {
        const isCorrect = idx === correctIndex;
        const isSelected = idx === selectedIndex;
        const itemClass = isCorrect
          ? "list-group-item list-group-item-success"
          : isSelected
            ? "list-group-item list-group-item-danger"
            : "list-group-item";
        const badge = isCorrect
          ? `<span class="badge bg-success ms-2">To'g'ri</span>`
          : isSelected
            ? `<span class="badge bg-danger ms-2">Siz tanlagan</span>`
            : "";
        return `<li class="${itemClass} d-flex justify-content-between align-items-center">${answer}${badge}</li>`;
      })
      .join("");

    const card = document.createElement("div");
    card.className = "card shadow-sm p-4 mb-4 rounded-4";
    card.innerHTML = `
      <div class="d-flex flex-column gap-3">
        <div>
          <h6 class="fw-bold mb-2">${index + 1}. ${getMistakeQuestion(q)}</h6>
          ${imageHtml}
        </div>
        <div>
          <div class="fw-semibold mb-2">Javoblar</div>
          <ul class="list-group">${answerList}</ul>
        </div>
        <div class="text-muted small">
          <p class="mb-1"><strong>To‘g‘ri javob:</strong> ${getMistakeCorrectAnswer(q) || "-"}</p>
          <p class="mb-0"><strong>Sizning javob:</strong> ${getMistakeUserAnswer(q) || "-"}</p>
        </div>
        ${
          q.explanation || q.img
            ? `<div class="card border-0 bg-light"><div class="card-body"><div class="fw-semibold mb-2">Izoh</div>${
                q.explanation
                  ? `<div class="text-secondary">${q.explanation}</div>`
                  : ""
              } ${
                q.explanation || q.img
                  ? `<div class="card border-0 bg-light"><div class="card-body"><div class="fw-semibold mb-2">Izoh</div><div class="text-secondary">${renderExplanationHtml(localizedQ(q).explanation, q.img)}</div></div></div>`
                  : ""
              }</div></div>`
            : ""
        }
        <div class="d-flex gap-2 mt-3">
          <button class="btn btn-sm btn-outline-success" data-mistake-id="${q.id}">Belgilash</button>
          <button class="btn btn-sm btn-outline-secondary" onclick="openGroupMistakes('${testName}')">Orqaga</button>
        </div>
      </div>`;

    list.appendChild(card);

    const resolveBtn = card.querySelector("button[data-mistake-id]");
    if (resolveBtn) {
      resolveBtn.addEventListener("click", () => {
        if (!confirm("Xatoni to'g'irlashni tasdiqlaysizmi?")) return;
        const ok = resolveStoredMistakeById(q.id);
        if (ok) {
          alert("Xato belgilandi");
          if (document.body.dataset.page === "prep-detail") location.reload();
          else openGroupMistakes(testName);
        } else {
          alert("Xatoni belgilashda xato yuz berdi");
        }
      });
    }
  });
}

function viewMistake(testName, index) {
  const items = getStoredMistakes().filter(
    (x) => (x.testName || "Noma'lum test") === testName,
  );
  const q = items[index];
  const list = document.getElementById("xatolarList");
  if (!list) return;

  if (!q) {
    list.innerHTML = `
      <div class="alert alert-warning rounded-4 p-4">
        <h5>Savol topilmadi</h5>
        <p>Ushbu xato uchun ma'lumot topilmadi yoki noto'g'ri indeks berilgan.</p>
        <button class="btn btn-secondary mt-3" onclick="openGroupMistakes('${testName}')">Orqaga</button>
      </div>`;
    return;
  }

  const answers = Array.isArray(q.a) ? q.a : [];
  const correctIndex = typeof q.correct === "number" ? q.correct : -1;
  const selectedIndex = typeof q.selected === "number" ? q.selected : -1;

  list.innerHTML = `
    <div class="card p-4 rounded-4">
      <div class="d-flex flex-column gap-4">
        <div>
          <h5>Savol</h5>
          <p class="mb-3">${getMistakeQuestion(q)}</p>
          ${q.photo ? `<div class="text-center mb-3"><img src="${q.photo}" class="img-fluid rounded" alt="Savol rasmi"></div>` : ""}
        </div>
        <div>
          <h6 class="mb-3">Javoblar</h6>
          <div class="list-group">
            ${answers
              .map((answer, idx) => {
                const isCorrect = idx === correctIndex;
                const isSelected = idx === selectedIndex;
                const btnClass = isCorrect
                  ? "list-group-item list-group-item-action list-group-item-success"
                  : isSelected
                    ? "list-group-item list-group-item-action list-group-item-danger"
                    : "list-group-item list-group-item-action";
                const badge = isCorrect
                  ? `<span class="badge bg-success ms-2">To'g'ri</span>`
                  : isSelected
                    ? `<span class="badge bg-danger ms-2">Siz tanlagan</span>`
                    : "";
                return `<div class="${btnClass}">${answer}${badge}</div>`;
              })
              .join("")}
          </div>
        </div>
        <div>
          <h6 class="mt-3">Natijalar</h6>
          <p class="mb-1"><strong>To‘g‘ri javob:</strong> ${getMistakeCorrectAnswer(q) || "-"}</p>
          <p><strong>Sizning javob:</strong> ${getMistakeUserAnswer(q) || "-"}</p>
          ${
            q.explanation || q.img
              ? `<div class="card border-0 bg-light mt-3"><div class="card-body"><div class="fw-semibold mb-2">Izoh</div><div class="text-secondary">${renderExplanationHtml(localizedQ(q).explanation, q.img)}</div></div></div>`
              : ""
          }
        </div>
        <button class="btn btn-secondary align-self-start" onclick="openGroupMistakes('${testName}')">Orqaga</button>
      </div>
    </div>`;
}

function viewQuestion(testName, index) {
  return viewMistake(testName, index);
}

function startXatolarReview(testName = null) {
  const storedMistakes = getStoredMistakesForSession();
  let filteredMistakes = storedMistakes;
  if (testName)
    filteredMistakes = storedMistakes.filter((m) => m.testName === testName);

  if (!storedMistakes.length) {
    alert("Xatolar topilmadi.");
    return;
  }

  currentTest = filteredMistakes.map((m) => ({
    q: m.q,
    photo: m.photo || null,
    img: m.img || null,
    a: m.a || [],
    correct: m.correct,
    selected: m.selected,
    explanation: m.explanation || null,
    uz: m.uz || null,
    id: m.id,
    testName: m.testName,
  }));

  currentTestName = "xatolar";
  currentIndex = 0;
  score = 0;
  mistakes = [];
  isReviewingStoredMistakes = true;
  examSessionEnded = false;

  const selection = document.getElementById("test-selection");
  const screen = document.getElementById("test-screen");
  const result = document.getElementById("result");

  if (selection) selection.classList.add("d-none");
  if (screen) screen.classList.remove("d-none");
  if (result) result.classList.add("d-none");

  const title = document.getElementById("test-title");
  const question = document.getElementById("question-container");
  if (!title || !question) return;

  const activeModal = document.getElementById("xatolarModal");
  if (activeModal) {
    const modal = bootstrap.Modal.getInstance(activeModal);
    modal?.hide();
  }

  // xatolar review uchun ham umumiy timer
  totalTestTime = Math.max(currentTest.length * 180, 60);
  timeLeft = totalTestTime;

  showQuestion();
  startCaseTimer();
}

function setReviewModeOff() {
  isReviewingStoredMistakes = false;
}

function getXatolarSummaryData() {
  return {
    mistakesCount: getStoredMistakes().length,
    resolvedCount: getResolvedMistakes().length,
  };
}

function buildTestSummary() {
  const results = getTestResults();
  const summary = {
    byTest: {},
    overview: {
      totalRuns: 0,
      totalQuestions: 0,
      totalSolved: 0,
      totalCorrect: 0,
      overallPercent: 0,
    },
  };

  results.forEach((entry) => {
    const name = entry.testName || "unknown";
    const existing = summary.byTest[name] || {
      last: null,
      attempts: 0,
      totalCorrect: 0,
      totalSolved: 0,
      totalQuestions: 0,
    };
    const solved =
      entry.solved != null
        ? entry.solved
        : (entry.correct || 0) + (entry.wrong || 0);
    existing.attempts += 1;
    existing.totalCorrect += entry.correct || 0;
    existing.totalSolved += solved;
    existing.totalQuestions += entry.total || 0;
    if (!existing.last || new Date(entry.date) > new Date(existing.last.date)) {
      existing.last = entry;
    }
    summary.byTest[name] = existing;
    summary.overview.totalRuns += 1;
    summary.overview.totalQuestions += entry.total || 0;
    summary.overview.totalSolved = (summary.overview.totalSolved || 0) + solved;
    summary.overview.totalCorrect += entry.correct || 0;
  });

  const solvedAll = summary.overview.totalSolved || 0;
  summary.overview.overallPercent =
    solvedAll === 0
      ? 0
      : Math.round((summary.overview.totalCorrect / solvedAll) * 100);
  return summary;
}

function buildPrepSessionSummary(sessionId, subjectId = null) {
  const session = getPrepSessionData(sessionId);
  const results = (session?.testResults || []).filter((entry) => {
    if (!subjectId) return true;
    return entry.subjectId === subjectId;
  });

  const summary = {
    byTest: {},
    overview: {
      totalRuns: 0,
      totalQuestions: 0,
      totalSolved: 0,
      totalCorrect: 0,
      overallPercent: 0,
    },
  };

  results.forEach((entry) => {
    const name = entry.testName || "unknown";
    const existing = summary.byTest[name] || {
      last: null,
      attempts: 0,
      totalCorrect: 0,
      totalSolved: 0,
      totalQuestions: 0,
    };
    const solved =
      entry.solved != null
        ? entry.solved
        : (entry.correct || 0) + (entry.wrong || 0);
    existing.attempts += 1;
    existing.totalCorrect += entry.correct || 0;
    existing.totalSolved += solved;
    existing.totalQuestions += entry.total || 0;
    if (!existing.last || new Date(entry.date) > new Date(existing.last.date)) {
      existing.last = entry;
    }
    summary.byTest[name] = existing;
    summary.overview.totalRuns += 1;
    summary.overview.totalQuestions += entry.total || 0;
    summary.overview.totalSolved = (summary.overview.totalSolved || 0) + solved;
    summary.overview.totalCorrect += entry.correct || 0;
  });

  const solvedAll = summary.overview.totalSolved || 0;
  summary.overview.overallPercent =
    solvedAll === 0
      ? 0
      : Math.round((summary.overview.totalCorrect / solvedAll) * 100);
  return summary;
}

function parseTestNameFromCard(card) {
  if (!card) return null;
  if (card.dataset.testName) return card.dataset.testName;
  const onclick = card.getAttribute("onclick") || "";
  const startMatch = onclick.match(/startTest\(\s*['"]([^'"]+)['"]\s*\)/);
  if (startMatch) return startMatch[1];
  const hrefMatch = onclick.match(/\?test=([^'"&]+)/);
  if (hrefMatch) return hrefMatch[1];
  return null;
}

function buildTestCardHtml(options) {
  const testName = options.testName || options.id || "";
  const title = options.title || testName;
  const wrapperClass = options.wrapperClass || "col-6 col-md-3";
  const cardClass = options.cardClass || "test-card";
  const iconClass = options.iconClass || "bi bi-journal-medical fs-3";
  const themeClass = options.themeClass || "bg-success-subtle text-success";
  const footerText = options.footerText || "";
  const extraAttributes = options.extraAttributes || "";

  return `
    <div class="${wrapperClass}">
      <div class="${cardClass}" onclick="startTest('${testName}')" ${extraAttributes}>
        <div class="test-icon ${themeClass}"><i class="${iconClass}"></i></div>
        <div class="test-title fw-semibold">${title}</div>
        <div class="question-footer">${footerText}</div>
      </div>
    </div>`;
}

function renderTestCards(containerSelector, cards, options = {}) {
  const container = document.querySelector(containerSelector);
  if (!container) return;

  const html = cards
    .map((card) =>
      buildTestCardHtml(Object.assign({}, options.cardDefaults || {}, card)),
    )
    .join("");
  container.innerHTML = html;

  if (options.afterRender && typeof options.afterRender === "function") {
    options.afterRender();
  }
}

function getTestCardQuestionCount(testName) {
  if (!testName) return null;
  const availableTests = window.tests || {};
  if (Array.isArray(availableTests[testName]))
    return availableTests[testName].length;
  if (
    typeof window.TEST_QUESTIONS === "object" &&
    Array.isArray(window.TEST_QUESTIONS[testName])
  ) {
    return window.TEST_QUESTIONS[testName].length;
  }
  return null;
}

function renderTestStats() {
  const prepContext = getPrepContext();
  const summary = prepContext?.sessionId
    ? buildPrepSessionSummary(prepContext.sessionId, prepContext.subjectId)
    : buildTestSummary();

  const cards = document.querySelectorAll(".test-card, .collectioncard");
  cards.forEach((card) => {
    const testName = parseTestNameFromCard(card);
    if (!testName) return;
    card.dataset.testName = testName;

    const footer = card.querySelector(".question-footer");
    if (footer) {
      const questionCount = getTestCardQuestionCount(testName);
      footer.innerText =
        questionCount !== null ? `${questionCount} ta savol` : footer.innerText;
    }

    let statEl = card.querySelector(".test-card-stats");
    if (!statEl) {
      statEl = document.createElement("div");
      statEl.className = "test-card-stats text-secondary";
      statEl.style.fontSize = "0.85rem";
      statEl.style.marginTop = "0.65rem";
      statEl.style.lineHeight = "1.4";
      statEl.style.minHeight = "2.4rem";
      if (footer) footer.insertAdjacentElement("afterend", statEl);
      else card.appendChild(statEl);
    }

    const testResult = summary.byTest[testName];
    if (testResult && testResult.last) {
      const last = testResult.last;
      const attemptLabel =
        testResult.attempts > 1 ? `${testResult.attempts} ta` : "1 ta";
      const average = testResult.totalSolved
        ? Math.round((testResult.totalCorrect / testResult.totalSolved) * 100)
        : 0;
      const lastSolved =
        last.solved != null
          ? last.solved
          : (last.correct || 0) + (last.wrong || 0);

      statEl.innerHTML = `
        <div><strong>So'nggi:</strong> ${last.correct} / ${lastSolved} (${last.percent}%) · bank ${last.total}</div>
        <div class="text-muted">Umumiy: ${attemptLabel}, o'rtacha ${average}%</div>`;

      card.classList.remove("card-success", "card-warning", "card-danger");
      if (average >= 80) card.classList.add("card-success");
      else if (average >= 56) card.classList.add("card-warning");
      else card.classList.add("card-danger");
    } else {
      statEl.innerHTML = `<div class="text-muted">Hali ishlanmagan</div>`;
    }
  });
}

function initTestStats() {
  loadDataScript(() => renderTestStats());
}

// ----------------------
// Certificate
// ----------------------

function generateCertificate() {
  if (currentTest.length === 0) {
    alert("Avval testni tugating!");
    return;
  }

  const name = localStorage.getItem("userName") || "Ism Familiya";
  const percent = Math.round((score / currentTest.length) * 100);

  const certData = {
    name,
    score,
    total: currentTest.length,
    percent,
    testTitle:
      (typeof testTitleMap !== "undefined" && testTitleMap[currentTestName]) ||
      currentTestName,
    date: new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }),
  };

  localStorage.setItem("certificateData", JSON.stringify(certData));
  window.location.href = "../../assets/modals/certificate.html";
}

function updateCertificateFooter() {
  const today = new Date();
  const formattedDate = today.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const footer = document.getElementById("certificate-footer");
  const text = `Pulse Medical Online Tests • tg: @pulseimi • ${formattedDate}`;

  if (footer) {
    footer.innerText = text;
  } else {
    const footerEl = document.createElement("p");
    footerEl.id = "certificate-footer";
    footerEl.style.cssText =
      "position:absolute;bottom:40px;left:50%;transform:translateX(-50%);font-size:14px;color:#94a3b8";
    footerEl.innerText = text;
    const cert = document.getElementById("certificate");
    if (cert) cert.appendChild(footerEl);
  }
}

// ----------------------
// Global variables
// ----------------------

let currentTest = [];
let currentTestName = "";
let currentIndex = 0;
let score = 0;
let timer;
let timeLeft = 60;
let totalTestTime = 60;
let selectedAnswerIndex = null;
let answerChecked = false;
let isReviewingStoredMistakes = false;
let examTimerPaused = false;
let examHighlightMode = false;
let examFlaggedQuestions = new Set();
/** @type {Record<number, {status: 'correct'|'wrong', selected: number}>} */
let examQuestionResults = {};
let examDraftSelections = {};
let examNotes = {};
let examFontScale = 1;
let examSelectionRange = null;

let currentXatolarGroupName = null;
let mistakes = [];
/** true after result popup — blocks auto-save from rewriting cleared progress */
let examSessionEnded = false;
/** set only for QBank runs: page to return to after finish / pause */
let qbankReturnUrl = null;

function loadDataScript(callback) {
  if (window.Data) {
    if (callback) callback();
    return;
  }
  const script = document.createElement("script");
  script.src = "../../assets/js/data.js";
  script.onload = () => {
    if (callback) callback();
  };
  script.onerror = () => console.error("Failed to load data.js");
  document.head.appendChild(script);
}

// document.addEventListener("click", handleImageOpen);
// document.addEventListener("touchstart", handleImageOpen);

/* ============================================================
   UWORLD-STYLE CASE UI + EXAM MODE HEADER
============================================================ */

function ensureCaseStyles() {
  // Styles are now in your CSS file — nothing to inject
}

function ensureExamHeaderStyles() {
  if (document.getElementById("exam-header-style")) return;
  const style = document.createElement("style");
  style.id = "exam-header-style";
  style.textContent = `
    /* Hide site chrome while exam is running */
    body.exam-mode-active .top-navbar,
    body.exam-mode-active nav.top-navbar,
    body.exam-mode-active .navbar:not(#exam-bar),
    body.exam-mode-active .sidebar,
    body.exam-mode-active #sidebar,
    body.exam-mode-active .sidebar-overlay,
    body.exam-mode-active #sidebarOverlay {
      display: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }

    /* Fixed top + bottom bars: no gap from edges */
    html.exam-mode-active,
    body.exam-mode-active {
      overflow-x: hidden !important;
      max-width: 100% !important;
    }
    body.exam-mode-active {
      padding-top: 56px !important;
      padding-bottom: 62px !important;
      background: #e8edf5 !important;
      margin: 0 !important;
    }

    /* Result modal — percent perfectly centered in ring */
    /* Result ring — percent stays perfectly centered, never overflows */
.tg-circle-wrapper.tg-result-visual {
  position: relative;
  width: 160px;
  height: 160px;
  margin: 0.75rem auto 0.5rem;
}

.tg-circle-wrapper .progress-ring {
  display: block;
  width: 160px;
  height: 160px;
}

.tg-percent-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  line-height: 1;
  gap: 0;
}

.tg-percent-center #percent-text {
  font-size: 2.35rem;      /* was likely too large at 100 */
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
}

.tg-percent-center small {
  font-size: 0.85rem;
  font-weight: 700;
  color: #64748b;
  margin-top: 2px;
}

/* When 100, slightly tighter so it never touches the ring */
.tg-percent-center.is-perfect #percent-text {
  font-size: 2.15rem;
}

    /* TOP BAR — fixed flush to top (no 100vw — avoids horizontal scroll) */
    #exam-bar.exam-bar,
    #test-screen .tg-test-header.exam-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      width: auto;
      max-width: 100%;
      margin: 0;
      z-index: 1050;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      box-sizing: border-box;
      min-height: 52px;
      height: 52px;
      padding: 0 0.85rem;
      background: #1b3a3a;
      color: #e8f0f0;
      border: none;
      border-radius: 0;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
      font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
    }

    .exam-bar-left,
    .exam-bar-center,
    .exam-bar-right {
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }
    .exam-bar-left { flex: 0 0 auto; }
    .exam-bar-center { flex: 1 1 auto; justify-content: center; min-width: 0; gap: 0.65rem; }
    .exam-bar-right { flex: 0 0 auto; margin-left: auto; }

    #test-title.exam-progress,
    .exam-bar .exam-progress {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: #ffffff;
      white-space: nowrap;
      line-height: 1.1;
    }

    #timer.tg-timer,
    .exam-bar .tg-timer {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.3rem;
      min-width: 4.4rem;
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      font-size: 0.9rem;
      padding: 0.3rem 0.7rem;
      border-radius: 999px;
      background: transparent;
      color: #f0fdfa;
      border: 1px solid rgba(255, 255, 255, 0.18);
    }
    /* Mode switch near timer */
    #exam-mode-toggle {
      display: inline-flex;
      align-items: center;
      gap: 0;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.18);
      overflow: hidden;
      background: transparent;
      flex-shrink: 0;
    }
    #exam-mode-toggle button {
      border: none;
      background: transparent;
      color: rgba(240,253,250,0.7);
      font-size: 0.68rem;
      font-weight: 700;
      padding: 0.28rem 0.55rem;
      line-height: 1;
      cursor: pointer;
      font-family: inherit;
      letter-spacing: 0.01em;
    }
    #exam-mode-toggle button.active {
      background: rgba(255,255,255,0.16);
      color: #fff;
    }
    #exam-mode-toggle button:hover:not(.active) {
      color: #fff;
      background: rgba(255,255,255,0.08);
    }
    body.pulse-exam-strict #exam-mode-toggle button[data-mode="exam"].active {
      background: rgba(239,68,68,0.35);
    }
    body.pulse-study-mode #exam-mode-toggle button[data-mode="study"].active {
      background: rgba(37,99,235,0.4);
    }
    #timer.tg-timer.warning {
      background: rgba(251, 146, 60, 0.25);
      border-color: rgba(251, 146, 60, 0.45);
      color: #ffedd5;
    }
    #timer.tg-timer.danger {
      background: rgba(239, 68, 68, 0.3);
      border-color: rgba(248, 113, 113, 0.5);
      color: #fee2e2;
      animation: exam-pulse 1s ease infinite;
    }
    @keyframes exam-pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.7; }
    }

    .exam-bar .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.3rem;
      white-space: nowrap;
      font-weight: 600;
      font-size: 0.8rem;
      line-height: 1;
      padding: 0.4rem 0.65rem;
      border-radius: 10px;
      border: 1px solid transparent;
      transition: background 0.15s ease, transform 0.12s ease, opacity 0.15s ease;
      color: #e8f0f0;
      background: transparent;
    }
    .exam-bar .btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
    }
    .exam-bar .btn:active:not(:disabled) { transform: scale(0.96); }
    .exam-bar .btn:disabled { opacity: 0.35; cursor: not-allowed; }
    .exam-bar #exam-stop-btn { color: #fecaca; }
    .exam-bar #exam-stop-btn:hover:not(:disabled) {
      background: rgba(239, 68, 68, 0.25);
      color: #fff;
    }
    .exam-bar #exam-next-btn { color: #a7f3d0; }
    .exam-bar #exam-next-btn:hover:not(:disabled) {
      background: rgba(16, 185, 129, 0.22);
      color: #ecfdf5;
    }
    .exam-bar .btn i { font-size: 1.05rem; }

    /* BOTTOM BAR — fixed flush to bottom */
    #exam-bottom-bar {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      width: auto;
      max-width: 100%;
      z-index: 1050;
      display: none;
      align-items: center;
      justify-content: space-around;
      gap: 0.25rem;
      min-height: 56px;
      padding: 0.35rem 0.5rem calc(0.35rem + env(safe-area-inset-bottom, 0px));
      background: #1b3a3a;
      color: #e8f0f0;
      box-shadow: 0 -2px 12px rgba(0, 0, 0, 0.22);
      font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    body.exam-mode-active #exam-bottom-bar { display: flex; }

    #exam-bottom-bar .exam-tool {
      flex: 1 1 0;
      max-width: 5.5rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.15rem;
      padding: 0.35rem 0.25rem;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: #c8d9d9;
      font-size: 0.65rem;
      font-weight: 600;
      line-height: 1.15;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
      -webkit-tap-highlight-color: transparent;
      user-select: none;
    }
    #exam-bottom-bar .exam-tool i {
      font-size: 1.2rem;
      line-height: 1;
    }
    #exam-bottom-bar .exam-tool:hover,
    #exam-bottom-bar .exam-tool:focus {
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
      outline: none;
    }
    #exam-bottom-bar .exam-tool.active {
      background: rgba(255, 255, 255, 0.16);
      color: #a7f3d0;
    }
    #exam-bottom-bar .exam-tool.flagged {
      color: #fbbf24;
    }
    #exam-bottom-bar .exam-tool.danger-tool:hover {
      background: rgba(239, 68, 68, 0.22);
      color: #fecaca;
    }

    /* Content under fixed bars */
    #test-screen {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      width: 100%;
      max-width: 100%;
      margin: 0;
      background: transparent;
      padding-left: 0;
      padding-right: 0;
      box-sizing: border-box;
    }
    body.exam-mode-active #test-screen {
      max-width: 100% !important;
      width: 100% !important;
      margin: 0 !important;
      padding-left: 0 !important;
      padding-right: 0 !important;
    }
    body.exam-mode-active.uw-sidebar-open #test-screen {
      padding-left: 118px !important;
    }
    @media (max-width: 900px) {
      body.exam-mode-active.uw-sidebar-open #test-screen {
        padding-left: 0 !important;
      }
    }
    #test-screen > #question-container {
      position: relative;
      z-index: 1;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      box-sizing: border-box;
    }

    /* Helper modes — work with your existing option classes */
    body.exam-mode-active.exam-strike-mode .mcq-option,
    body.exam-mode-active.exam-strike-mode #answer-buttons button {
      cursor: crosshair;
    }
    body.exam-mode-active .mcq-option.exam-struck,
    body.exam-mode-active #answer-buttons button.exam-struck {
      opacity: 0.5;
    }
    body.exam-mode-active .mcq-option.exam-struck .mcq-option-text,
    body.exam-mode-active .mcq-option.exam-struck .mcq-option-letter {
      text-decoration: line-through;
      color: #94a3b8;
    }
    body.exam-mode-active .mcq-option {
      position: relative;
      padding-right: 2.5rem !important;
    }
    body.exam-mode-active .exam-option-x {
      position: absolute;
      right: 0.55rem;
      top: 50%;
      transform: translateY(-50%);
      width: 1.75rem;
      height: 1.75rem;
      border: 1px solid #cbd5e1;
      border-radius: 50%;
      background: #fff;
      color: #64748b;
      font-size: 0.8rem;
      display: inline-flex !important;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 6;
      padding: 0;
      line-height: 1;
      pointer-events: auto !important;
      transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }
    body.exam-mode-active .mcq-option .exam-option-x i {
      pointer-events: none;
    }
    body.exam-mode-active .exam-option-x:hover {
      background: #fee2e2;
      border-color: #fca5a5;
      color: #dc2626;
    }
    body.exam-mode-active .mcq-option.exam-struck .exam-option-x {
      background: #fee2e2;
      border-color: #f87171;
      color: #b91c1c;
    }
    body.exam-mode-active .mcq-option.exam-highlight,
    body.exam-mode-active #answer-buttons button.exam-highlight {
      background: #fef08a !important;
      box-shadow: inset 3px 0 0 #eab308;
    }
    body.exam-mode-active .mcq-question ::selection,
    body.exam-mode-active #question-container ::selection {
      background: #fde047;
    }
    /* Hide native browser/OS selection menus; only our toolbar */
    body.exam-mode-active #question-container,
    body.exam-mode-active #question-container * {
      -webkit-touch-callout: none !important;
    }
    body.exam-mode-active #question-container {
      -webkit-user-select: text;
      user-select: text;
    }
    body.exam-mode-active mark.exam-hl {
      background: var(--uw-hl, #fde047) !important;
      color: inherit !important;
      padding: 0 0.12em;
      border-radius: 2px;
      -webkit-box-decoration-break: clone;
      box-decoration-break: clone;
    }
    #uwMarkerPalette {
      display:none; position:fixed; z-index:11000;
      background:#fff; border-radius:10px; padding:8px 10px;
      box-shadow:0 10px 28px rgba(15,23,42,.28);
      gap:8px; align-items:center;
      font-family:Inter,system-ui,sans-serif;
    }
    #uwMarkerPalette.open { display:flex; }
    #uwMarkerPalette .uw-hl-swatch {
      width:26px; height:26px; border-radius:50%; border:2px solid #fff;
      box-shadow:0 0 0 1px #cbd5e1; cursor:pointer; padding:0;
    }
    #uwMarkerPalette .uw-hl-swatch.active {
      box-shadow:0 0 0 2px #3b5aa6;
    }
    #uwMarkerPalette .uw-hl-off {
      border:none; background:#f1f5f9; color:#334155; font-size:12px;
      font-weight:700; border-radius:6px; padding:4px 8px; cursor:pointer;
    }
    body.exam-mode-active .exam-flag-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      margin-bottom: 0.75rem;
      padding: 0.35rem 0.7rem;
      border-radius: 999px;
      background: #fef3c7;
      color: #92400e;
      font-size: 0.8rem;
      font-weight: 650;
    }
    body.exam-mode-active .exam-note-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      margin-bottom: 0.75rem;
      padding: 0.45rem 0.85rem;
      border-radius: 12px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: #1e40af;
      font-size: 0.85rem;
      font-weight: 600;
      width: 100%;
      max-width: 42rem;
      box-sizing: border-box;
    }
    body.exam-mode-active .exam-note-badge .exam-note-text {
      flex: 1;
      font-weight: 500;
      color: #334155;
      white-space: pre-wrap;
      word-break: break-word;
    }
    /* Motivational feedback after Tekshirish */
    body.exam-mode-active .exam-feedback {
      margin-top: 0.85rem;
      margin-bottom: 0.25rem;
      padding: 0.85rem 1rem;
      border-radius: 12px;
      font-size: 0.95rem;
      font-weight: 600;
      line-height: 1.45;
      animation: exam-feedback-in 0.35s ease;
      max-width: 42rem;
    }
    body.exam-mode-active .exam-feedback.correct {
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      border: 1px solid #6ee7b7;
      color: #065f46;
    }
    body.exam-mode-active .exam-feedback.wrong {
      background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%);
      border: 1px solid #fdba74;
      color: #9a3412;
    }
    @keyframes exam-feedback-in {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }
    body.exam-mode-active .mcq-check-btn,
    body.exam-mode-active .mcq-next-btn {
      appearance: none;
      border: none;
      border-radius: 12px;
      padding: 0.8rem 1.4rem;
      font-weight: 700;
      font-size: 0.95rem;
      letter-spacing: 0.01em;
      background: #1b3a3a;
      color: #fff;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(27, 58, 58, 0.25);
      transition: background 0.15s ease, transform 0.12s ease, box-shadow 0.15s ease, opacity 0.15s ease;
    }
    body.exam-mode-active .mcq-check-btn:hover:not(:disabled),
    body.exam-mode-active .mcq-next-btn:hover {
      background: #254848;
      box-shadow: 0 6px 16px rgba(27, 58, 58, 0.3);
    }
    body.exam-mode-active .mcq-check-btn:active:not(:disabled),
    body.exam-mode-active .mcq-next-btn:active {
      transform: scale(0.98);
    }
    body.exam-mode-active .mcq-check-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
      box-shadow: none;
    }
    body.exam-mode-active .mcq-check-btn.ready {
      background: #0f766e;
      box-shadow: 0 4px 14px rgba(15, 118, 110, 0.3);
    }
    /* Notes tool badge count */
    #exam-bottom-bar .exam-tool .exam-tool-badge {
      position: absolute;
      top: 2px;
      right: calc(50% - 18px);
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: 999px;
      background: #3b82f6;
      color: #fff;
      font-size: 0.65rem;
      font-weight: 700;
      line-height: 16px;
      text-align: center;
    }
    #exam-bottom-bar .exam-tool {
      position: relative;
    }
    /* Settings panel */
    #examSettingsModal .exam-setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.85rem 0;
      border-bottom: 1px solid #e2e8f0;
    }
    #examSettingsModal .exam-setting-row:last-child { border-bottom: none; }
    #examSettingsModal .exam-setting-label {
      font-weight: 650;
      color: #0f172a;
      font-size: 0.95rem;
    }
    #examSettingsModal .exam-setting-hint {
      font-size: 0.8rem;
      color: #64748b;
      margin-top: 0.15rem;
    }
    /* Text selection floating toolbar */
    #exam-sel-toolbar {
      position: absolute;
      z-index: 10050;
      display: none;
      align-items: center;
      gap: 2px;
      padding: 4px;
      background: #0f172a;
      border-radius: 10px;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.28);
      transform: none;
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
      pointer-events: auto;
    }
    #exam-sel-toolbar button {
      border: none;
      background: transparent;
      color: #e2e8f0;
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.4rem 0.55rem;
      border-radius: 8px;
      cursor: pointer;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      -webkit-user-select: none;
      user-select: none;
      touch-action: manipulation;
    }
    #exam-sel-toolbar button:hover { background: rgba(255,255,255,0.12); color: #fff; }
    #exam-sel-toolbar button.locked { opacity: 0.55; }
    #exam-sel-toolbar button i { font-size: 0.85rem; }

    /* Navigator colors */
    .exam-nav-btn { padding: 10px 0; border: none; border-radius: 10px; font-weight: 700; cursor: pointer; position: relative; }
    .exam-nav-btn.nav-current { outline: 2px solid #0f172a; outline-offset: 2px; }
    .exam-nav-btn.nav-correct { background: #16a34a; color: #fff; }
    .exam-nav-btn.nav-wrong { background: #dc2626; color: #fff; }
    .exam-nav-btn.nav-unsolved { background: #e2e8f0; color: #0f172a; }
    .exam-nav-btn.nav-flagged::after {
      content: "";
      position: absolute;
      top: 4px; right: 6px;
      width: 7px; height: 7px;
      border-radius: 50%;
      background: #fbbf24;
    }

    body.exam-mode-active #question-container,
    body.exam-mode-active #question-container .mcq-question,
    body.exam-mode-active #question-container .mcq-option,
    body.exam-mode-active #question-container .mcq-option-text {
      font-size: calc(1rem * var(--exam-font-scale, 1)) !important;
    }
    body.exam-mode-active #question-container .mcq-option-letter {
      font-size: calc(1rem * var(--exam-font-scale, 1)) !important;
    }

    /* Responsive question + explanation images (photo + img) */
    .mcq-photo,
    .mcq-explanation-img {
      text-align: center;
      margin: 0.85rem 0 1rem;
      width: 100%;
    }
    .mcq-responsive-img,
    .mcq-photo img,
    .mcq-explanation-img img {
      display: block;
      max-width: 100%;
      width: auto;
      height: auto;
      max-height: min(70vh, 520px);
      margin: 0 auto;
      border-radius: 12px;
      object-fit: contain;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.1);
    }
    /* Study mode: hide timer */
    body.pulse-study-mode #timer,
    body.pulse-study-mode .tg-timer {
      display: none !important;
    }
    body.pulse-exam-strict #timer,
    body.pulse-exam-strict .tg-timer {
      display: inline-flex !important;
    }

    @media (max-width: 576px) {
      .mcq-responsive-img,
      .mcq-photo img,
      .mcq-explanation-img img {
        max-height: min(50vh, 280px);
        border-radius: 10px;
      }
      body.exam-mode-active {
        padding-top: 48px !important;
        padding-bottom: 60px !important;
      }
      #exam-bar.exam-bar { min-height: 48px; height: 48px; padding: 0 0.55rem; }
      #test-title.exam-progress { font-size: 0.95rem; }
      #timer.tg-timer { font-size: 0.8rem; min-width: 4.4rem; padding: 0.25rem 0.5rem; }
      .exam-bar .exam-btn-label { display: none; }
      .exam-bar .btn { padding: 0.35rem 0.5rem; }
      #exam-bottom-bar .exam-tool span { font-size: 0.6rem; }
      #exam-bottom-bar .exam-tool i { font-size: 1.15rem; }
      #test-screen > #question-container { padding: 1rem 0.75rem 1.25rem; }
    }
  `;
  document.head.appendChild(style);
}

function bindExamBarSticky() {
  // Top bar is position:fixed — no sticky tracking needed
}

function setSiteChromeVisible(visible) {
  const selectors = [
    ".top-navbar",
    "nav.top-navbar",
    ".navbar:not(#exam-bar)",
    ".sidebar",
    "#sidebar",
    ".sidebar-overlay",
    "#sidebarOverlay",
  ];
  selectors.forEach((sel) => {
    document.querySelectorAll(sel).forEach((el) => {
      if (el.id === "exam-bar" || el.classList.contains("exam-bar")) return;
      if (visible) {
        el.style.removeProperty("display");
        el.style.removeProperty("visibility");
        el.style.removeProperty("pointer-events");
      } else {
        el.style.setProperty("display", "none", "important");
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("pointer-events", "none", "important");
      }
    });
  });
  if (!visible) {
    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarOverlay")?.classList.remove("show");
    document.body.style.overflow = "";
  }
}

function createExamBottomBar() {
  let bar = document.getElementById("exam-bottom-bar");
  if (bar) return bar;

  bar = document.createElement("div");
  bar.id = "exam-bottom-bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Test yordamchi paneli");
  bar.innerHTML = `
    <button type="button" class="exam-tool" id="exam-tool-flag" title="Belgilash">
      <i class="bi bi-flag"></i><span>Flag</span>
    </button>
    <button type="button" class="exam-tool" id="exam-tool-notes" title="Izoh / notes">
      <i class="bi bi-journal-text"></i><span>Notes</span>
    </button>
    <button type="button" class="exam-tool" id="exam-tool-nav" title="Savollar">
      <i class="bi bi-grid-3x3-gap"></i><span>Savollar</span>
    </button>
    <button type="button" class="exam-tool" id="exam-tool-pause" title="Taymerni to'xtatish / davom">
      <i class="bi bi-pause-circle"></i><span>Pause</span>
    </button>
    <button type="button" class="exam-tool" id="exam-tool-settings" title="Sozlamalar">
      <i class="bi bi-gear"></i><span>Sozlama</span>
    </button>
    <button type="button" class="exam-tool danger-tool" id="exam-tool-stop" title="Chiqish">
      <i class="bi bi-x-circle"></i><span>Chiqish</span>
    </button>
  `;
  document.body.appendChild(bar);

  document.getElementById("exam-tool-flag").onclick = () => toggleExamFlag();
  document.getElementById("exam-tool-notes").onclick = () => openExamNotes();
  document.getElementById("exam-tool-nav").onclick = () => openExamNavigator();
  document.getElementById("exam-tool-pause").onclick = () => pauseTest();
  document.getElementById("exam-tool-settings").onclick = () =>
    openExamSettings();
  document.getElementById("exam-tool-stop").onclick = () => stopTest();

  ensureExamSelectionToolbar();
  return bar;
}

function showExamBottomBar() {
  const bar = createExamBottomBar();
  bar.style.display = "flex";
  updateExamBottomBar();
  if (window.UWorldView) UWorldView.onQuestionRendered();
}

function hideExamBottomBar() {
  const bar = document.getElementById("exam-bottom-bar");
  if (bar) bar.style.display = "none";
  examHighlightMode = false;
  examTimerPaused = false;
  document.body.classList.remove("exam-highlight-mode");
  hideExamSelectionToolbar();
}

function updateExamBottomBar() {
  const flagBtn = document.getElementById("exam-tool-flag");
  const pauseBtn = document.getElementById("exam-tool-pause");
  const notesBtn = document.getElementById("exam-tool-notes");

  const flagged = examFlaggedQuestions.has(currentIndex);
  if (flagBtn) {
    flagBtn.classList.toggle("flagged", flagged);
    flagBtn.classList.toggle("active", flagged);
    flagBtn.innerHTML = flagged
      ? `<i class="bi bi-flag-fill"></i><span>Flag</span>`
      : `<i class="bi bi-flag"></i><span>Flag</span>`;
  }
  if (pauseBtn) {
    pauseBtn.classList.toggle("active", examTimerPaused);
    pauseBtn.innerHTML = examTimerPaused
      ? `<i class="bi bi-play-circle"></i><span>Davom</span>`
      : `<i class="bi bi-pause-circle"></i><span>Pause</span>`;
  }
  if (notesBtn) {
    const note = (examNotes[currentIndex] || "").trim();
    notesBtn.classList.toggle("active", !!note);
    notesBtn.innerHTML = note
      ? `<i class="bi bi-journal-text"></i><span>Notes</span><span class="exam-tool-badge">1</span>`
      : `<i class="bi bi-journal-text"></i><span>Notes</span>`;
  }
}

function toggleExamFlag() {
  const q = currentTest[currentIndex];
  let on;
  if (examFlaggedQuestions.has(currentIndex)) {
    examFlaggedQuestions.delete(currentIndex);
    on = false;
  } else {
    examFlaggedQuestions.add(currentIndex);
    on = true;
  }
  if (q) setGlobalFlag(currentTestName, pulseQHash(q.q), on);
  updateExamBottomBar();
  updateExamFlagBadge();
  saveTestProgress(); // mirrors into the session ledger
}

function updateExamFlagBadge() {
  const container = document.getElementById("question-container");
  if (!container) return;
  let badge = container.querySelector(".exam-flag-badge");
  const flagged = examFlaggedQuestions.has(currentIndex);
  if (flagged && !badge) {
    badge = document.createElement("div");
    badge.className = "exam-flag-badge";
    badge.innerHTML = `<i class="bi bi-flag-fill"></i> Belgilangan savol`;
    container.insertBefore(badge, container.firstChild);
  } else if (!flagged && badge) {
    badge.remove();
  }
}

function toggleExamTimerPause() {
  examTimerPaused = !examTimerPaused;
  updateExamBottomBar();
  if (examTimerPaused) clearInterval(timer);
  else startCaseTimer();
}

function applyExamFontScale() {
  // Prefer UWorld settings scale when present
  let scale = examFontScale || 1;
  try {
    if (typeof uwSet === "object" && uwSet && uwSet.fontScale) {
      scale = uwSet.fontScale;
      examFontScale = scale;
    }
  } catch (e) {}
  document.documentElement.style.setProperty(
    "--exam-font-scale",
    String(scale),
  );
  const container = document.getElementById("question-container");
  if (container) {
    // use CSS var via class, avoid hard-coding rem on every node
    container.style.fontSize = "";
    container
      .querySelectorAll(
        ".mcq-question, .mcq-option, .mcq-option-text, .mcq-option-letter, .mcq-explanation-body",
      )
      .forEach((el) => {
        el.style.fontSize = "";
      });
  }
  const label = document.getElementById("examFontScaleLabel");
  if (label) label.textContent = `${Math.round(scale * 100)}%`;
  if (typeof $ === "function" && $("uwFsVal")) {
    $("uwFsVal").textContent = Math.round(scale * 100) + "%";
  }
}

function cycleExamFontSize() {
  const steps = [0.9, 1, 1.12, 1.25];
  const i = steps.indexOf(examFontScale);
  examFontScale = steps[(i + 1) % steps.length];
  if (steps.indexOf(examFontScale) === -1) examFontScale = 1;
  applyExamFontScale();
}

const EXAM_MOTIVATE_CORRECT = [
  "Siz eng zo'risiz, uka.",
  "Ibn Sino qarindoshingiz emasmi o'zi?",
  "Iye, sizdan doktor chiqadi-ku.",
  "Gap yo'q, bunaqa javobni hamma ham topolmaydi.",
  "Barakallo",
  "Sizga bu savollar juda oson bo'lib qolyapti shekilli.",
  "Qoyil, ustozlar sizdan o'rganib qolmasin yana.",
  "Iye, bugun miyangiz yaxshi ishlayaptimi.",
  "Sizni imtihon emas, imtihonni siz qo'rqitadigan bo'libsiz.",
  "Shunaqa ketsangiz, diplomni hoziroq berish kerak.",
  "Qoyil, uka. Javobni ko'rib o'zim ham xursand bo'ldim.",
  "Sizda bir gap bor ekan.",
  "Barakalla, buni ham bilasizmi? Qoyil.",
  "Iye, siz hamma narsani biladigan bo'lib ketibsiz-ku.",
  "Mana, haqiqiy talaba qanday bo'ladi.",
  "Gap yo'q",
  "Shu zaylda ketsangiz, professorlar sizdan savol so'raydi.",
  "Qoyil, uka. Bu javobga faqat chapak yetishmayapti.",
  "Sizni biroz maqtayveraylik, haqqingiz bor.",
  "Barakalla. Bugun sizni to'xtatish qiyin ko'rinyapti.",
  "Ana, bilim degani shunaqa bo'ladi.",
  "Iye, bu savolni ham qo'yib yubormadingiz.",
];

const EXAM_MOTIVATE_WRONG = [
  "Iye, uka, miyangiz qayerga ketdi?",
  "Bu savolni ko'rib, javobni o'zingizcha to'qib yuboribsiz-ku.",
  "Hali odam bo'lib ketasiz.",
  "Iye, bunaqa oson savolda ham bizni xafa qildingiz-ku.",
  "Mayli, bu safar miyangiz ishlashdan bosh tortibdi.",
  "Xato qildingiz. Endi bahona qidirmaymiz, keyingisini olamiz.",
  "Siqilmang, hali xato qilishga imkoniyatlar ko'p.",
  "Bu safar savol sizni yeb qo'ydi. Keyingisida siz uni yeysiz.",
  "Iye, javobga qaraganda savolni umuman o'qimaganga o'xshaysiz.",
  "Mayli, siqilmang",
  "Bitta xato bilan doktorlikdan ayrilib qolmaysiz.",
  "Shoshmang, uka. Miya ham ba'zida dam oladi.",
  "Bu javobni ko'rib, bir daqiqa jim turamiz.",
  "Mayli, bu safar ko'rmaganday bo'lamiz. Keyingisini to'g'ri qilasiz.",
  "Iye, shu savol ham sizni aldab qo'yibdi-ku.",
  "ehheeeee",
  "Boshni tushirmang. Hali sizdan yaxshi natija kutyapmiz.",
  "Bu safar bo'lmadi. Lekin hali o'yin tugagani yo'q.",
  "Iye, uka, shunaqa javob bilan qayerga ketayapsiz?",
  "Siqilmang. Hali ko'p savol bor, hali ko'p xato qilasiz",
];
function pickExamMotivation(isCorrect) {
  const list = isCorrect ? EXAM_MOTIVATE_CORRECT : EXAM_MOTIVATE_WRONG;
  return list[Math.floor(Math.random() * list.length)];
}

function openExamSettings() {
  let modal = document.getElementById("examSettingsModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "examSettingsModal";
    modal.className = "modal fade";
    modal.tabIndex = -1;
    modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content border-0 rounded-4 shadow">
          <div class="modal-header border-0 pb-0">
            <h5 class="modal-title fw-bold">Sozlamalar</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body pt-2">
            <div class="exam-setting-row">
              <div>
                <div class="exam-setting-label">Matn o'lchami</div>
                <div class="exam-setting-hint">Savol matnini kattalashtirish / kichiklashtirish</div>
              </div>
              <div class="d-flex align-items-center gap-2">
                <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill" id="examFontDown">A−</button>
                <span id="examFontScaleLabel" class="fw-semibold" style="min-width:3rem;text-align:center">100%</span>
                <button type="button" class="btn btn-sm btn-outline-secondary rounded-pill" id="examFontUp">A+</button>
              </div>
            </div>
            <div class="exam-setting-row">
              <div>
                <div class="exam-setting-label">Lab qiymatlari</div>
                <div class="exam-setting-hint">Asosiy normalar va case yondashuv</div>
              </div>
              <button type="button" class="btn btn-sm btn-teal btn-success rounded-pill" id="examOpenLabs">Ochish</button>
            </div>
            <div class="exam-setting-row">
              <div>
                <div class="exam-setting-label">Taymer</div>
                <div class="exam-setting-hint">Vaqtni to'xtatish yoki davom ettirish</div>
              </div>
              <button type="button" class="btn btn-sm btn-outline-dark rounded-pill" id="examSettingsPause">Pause</button>
            </div>
            <div class="exam-setting-row">
              <div>
                <div class="exam-setting-label">Matnni belgilash</div>
                <div class="exam-setting-hint">Savolda so'z/gapni tanlang — Highlight, Copy</div>
              </div>
              <span class="badge text-bg-light border">Faol</span>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    document.getElementById("examFontDown").onclick = () => {
      const steps = [0.9, 1, 1.12, 1.25];
      let i = steps.indexOf(examFontScale);
      if (i < 0) i = 1;
      examFontScale = steps[Math.max(0, i - 1)];
      applyExamFontScale();
    };
    document.getElementById("examFontUp").onclick = () => {
      const steps = [0.9, 1, 1.12, 1.25];
      let i = steps.indexOf(examFontScale);
      if (i < 0) i = 1;
      examFontScale = steps[Math.min(steps.length - 1, i + 1)];
      applyExamFontScale();
    };
    document.getElementById("examOpenLabs").onclick = () => {
      bootstrap.Modal.getInstance(modal)?.hide();
      openExamLabHelper();
    };
    document.getElementById("examSettingsPause").onclick = () => {
      bootstrap.Modal.getInstance(modal)?.hide();
      pauseTest();
    };
  }
  applyExamFontScale();
  const pauseLbl = document.getElementById("examSettingsPause");
  if (pauseLbl) pauseLbl.textContent = examTimerPaused ? "Davom" : "Pause";
  bootstrap.Modal.getOrCreateInstance(modal).show();
}

function openExamNotes() {
  let modal = document.getElementById("examNotesModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "examNotesModal";
    modal.className = "modal fade";
    modal.tabIndex = -1;
    modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content border-0 rounded-4">
          <div class="modal-header border-0">
            <h5 class="modal-title fw-bold">Savol izohi</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <textarea id="examNotesInput" class="form-control" rows="6" placeholder="Bu savol bo'yicha eslatma..."></textarea>
          </div>
          <div class="modal-footer border-0">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Yopish</button>
            <button type="button" class="btn btn-success" id="examNotesSave">Saqlash</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    document.getElementById("examNotesSave").onclick = () => {
      const val = document.getElementById("examNotesInput")?.value || "";
      examNotes[currentIndex] = val;
      const cq = currentTest[currentIndex];
      if (cq) setGlobalNote(currentTestName, pulseQHash(cq.q), val);
      bootstrap.Modal.getInstance(modal)?.hide();
      updateExamBottomBar();
      updateExamNoteDisplay();
      saveTestProgress();
    };
  }
  document.getElementById("examNotesInput").value =
    examNotes[currentIndex] || "";
  bootstrap.Modal.getOrCreateInstance(modal).show();
}

function updateExamNoteDisplay() {
  const container = document.getElementById("question-container");
  if (!container) return;
  let badge = container.querySelector(".exam-note-badge");
  const note = (examNotes[currentIndex] || "").trim();
  if (note) {
    if (!badge) {
      badge = document.createElement("div");
      badge.className = "exam-note-badge";
      const flag = container.querySelector(".exam-flag-badge");
      if (flag) flag.insertAdjacentElement("afterend", badge);
      else container.insertBefore(badge, container.firstChild);
    }
    badge.innerHTML = `<i class="bi bi-journal-text"></i><span class="exam-note-text">${note.replace(/</g, "&lt;")}</span>`;
  } else if (badge) {
    badge.remove();
  }
}

function openExamLabHelper() {
  let modal = document.getElementById("examLabModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "examLabModal";
    modal.className = "modal fade";
    modal.tabIndex = -1;
    modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered modal-lg">
        <div class="modal-content border-0 rounded-4">
          <div class="modal-header border-0">
            <h5 class="modal-title fw-bold">Tezkor yordam</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="row g-3">
              <div class="col-md-6">
                <div class="card border-0 bg-light h-100">
                  <div class="card-body">
                    <h6 class="fw-bold">Asosiy lab qiymatlari</h6>
                    <ul class="small mb-0 text-secondary" style="line-height:1.7">
                      <li>Na⁺ 135–145 · K⁺ 3.5–5.0</li>
                      <li>Cl⁻ 98–106 · HCO₃⁻ 22–28</li>
                      <li>BUN 7–20 · Creatinine 0.6–1.2</li>
                      <li>Glucose 70–100 · HbA1c &lt;5.7%</li>
                      <li>Hb ♂ 13.5–17.5 · ♀ 12–16</li>
                      <li>WBC 4.5–11 · Platelets 150–450</li>
                      <li>pH 7.35–7.45 · PaCO₂ 35–45 · PaO₂ 80–100</li>
                    </ul>
                  </div>
                </div>
              </div>
              <div class="col-md-6">
                <div class="card border-0 bg-light h-100">
                  <div class="card-body">
                    <h6 class="fw-bold">Case yondashuv</h6>
                    <ol class="small mb-0 text-secondary" style="line-height:1.7">
                      <li>Asosiy shikoyat va vaqt oralig'i</li>
                      <li>Hayot uchun xavfli holatlarni chiqarish</li>
                      <li>Eng ehtimoliy tashxis (1–2 ta)</li>
                      <li>Keyingi eng yaxshi qadam (test / davolash)</li>
                      <li>Chalg'ituvchi variantlarni X bilan chiqarish</li>
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);
  }
  bootstrap.Modal.getOrCreateInstance(modal).show();
}

function openExamNavigator() {
  const total = currentTest.length || 0;
  if (!total) return;

  let solved = 0,
    correct = 0,
    wrong = 0;
  for (let i = 0; i < total; i++) {
    const r = examQuestionResults[i];
    if (!r) continue;
    solved++;
    if (r.status === "correct") correct++;
    else wrong++;
  }

  let html = `
    <div class="d-flex flex-wrap gap-2 justify-content-center mb-3 small">
      <span class="badge text-bg-success">To'g'ri: ${correct}</span>
      <span class="badge text-bg-danger">Xato: ${wrong}</span>
      <span class="badge text-bg-secondary">Yechilmagan: ${total - solved}</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:8px;max-width:360px;margin:0 auto;">`;

  for (let i = 0; i < total; i++) {
    const r = examQuestionResults[i];
    const isCurrent = i === currentIndex;
    const flagged = examFlaggedQuestions.has(i);
    let cls = "exam-nav-btn nav-unsolved";
    if (r?.status === "correct") cls = "exam-nav-btn nav-correct";
    else if (r?.status === "wrong") cls = "exam-nav-btn nav-wrong";
    if (isCurrent) cls += " nav-current";
    if (flagged) cls += " nav-flagged";
    html += `<button type="button" class="${cls}" data-nav-q="${i}">${i + 1}</button>`;
  }
  html += `</div>
    <p class="mb-0 mt-3 text-center text-muted small">
      Yashil = to'g'ri · Qizil = xato · Kulrang = yechilmagan · Nuqta = flag<br>
      Yechilgan savolni qayta yechib bo'lmaydi (faqat ko'rish).
    </p>`;

  let modal = document.getElementById("examNavModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "examNavModal";
    modal.className = "modal fade";
    modal.tabIndex = -1;
    modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content border-0 rounded-4">
          <div class="modal-header border-0">
            <h5 class="modal-title fw-bold">Savollar</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body" id="examNavBody"></div>
        </div>
      </div>`;
    document.body.appendChild(modal);
  }
  const body = document.getElementById("examNavBody");
  body.innerHTML = html;
  body.querySelectorAll("[data-nav-q]").forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.getAttribute("data-nav-q"));
      bootstrap.Modal.getInstance(modal)?.hide();
      jumpToExamQuestion(idx);
    };
  });
  bootstrap.Modal.getOrCreateInstance(modal).show();
}

function jumpToExamQuestion(idx) {
  if (idx < 0 || idx >= currentTest.length) return;
  saveTestProgress();
  currentIndex = idx;
  const prev = examQuestionResults[idx];
  if (prev) {
    // already solved — review only
    answerChecked = true;
    selectedAnswerIndex = prev.selected;
    showQuestion(true);
  } else {
    answerChecked = false;
    selectedAnswerIndex = null;
    showQuestion(false);
  }
}

function toggleOptionStrike(btn, e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation?.();
  }
  if (!btn) return;
  // Allow exclude even after answer is checked (UWorld does this for review)
  btn.classList.toggle("exam-struck");
  // Visual feedback on the X button itself
  const x = btn.querySelector(".exam-option-x");
  if (x) {
    x.setAttribute(
      "aria-pressed",
      btn.classList.contains("exam-struck") ? "true" : "false",
    );
  }
}

/* ---------- Text selection toolbar (highlight / copy / unhighlight) ---------- */
let __examSelToolbarBound = false;
let examSelectionText = "";
let examSelToolbarPinned = false; // true while interacting with toolbar

function ensureExamSelectionToolbar() {
  if (!document.getElementById("exam-sel-toolbar")) {
    const tip = document.createElement("div");
    tip.id = "exam-sel-toolbar";
    tip.setAttribute("role", "toolbar");
    tip.setAttribute("aria-label", "Matn vositalari");
    tip.innerHTML = `
      <button type="button" data-act="highlight"><i class="bi bi-highlighter"></i> Highlight</button>
      <button type="button" data-act="unhighlight"><i class="bi bi-eraser"></i> Unhighlight</button>
      <button type="button" data-act="copy"><i class="bi bi-clipboard"></i> Copy</button>
      <button type="button" class="locked" data-act="translate"><i class="bi bi-translate"></i> Translate · soon</button>
    `;
    document.body.appendChild(tip);

    // CRITICAL: keep browser from clearing selection when pressing toolbar (mobile + desktop)
    const pin = (e) => {
      examSelToolbarPinned = true;
      e.preventDefault();
      e.stopPropagation();
    };
    tip.addEventListener("pointerdown", pin, true);
    tip.addEventListener("mousedown", pin, true);
    tip.addEventListener("touchstart", pin, { capture: true, passive: false });

    tip.querySelectorAll("button").forEach((b) => {
      const run = (e) => {
        e.preventDefault();
        e.stopPropagation();
        examSelToolbarPinned = true;
        handleExamSelectionAction(b.getAttribute("data-act"));
        setTimeout(() => {
          examSelToolbarPinned = false;
        }, 300);
      };
      // pointerup works more reliably than click on mobile after preventDefault on touchstart
      b.addEventListener("pointerup", run);
      b.addEventListener("click", run);
    });
  }

  if (__examSelToolbarBound) return;
  __examSelToolbarBound = true;

  document.addEventListener("mouseup", onExamTextSelection);
  document.addEventListener("touchend", onExamTextSelection, { passive: true });
  document.addEventListener("selectionchange", onExamTextSelectionQuiet);

  // Don't hide toolbar on scroll if pinned
  document.addEventListener(
    "scroll",
    () => {
      if (!examSelToolbarPinned) hideExamSelectionToolbar(false);
    },
    true,
  );

  // Block native context menu in exam question area (PC + many mobiles)
  document.addEventListener(
    "contextmenu",
    (e) => {
      if (!document.body.classList.contains("exam-mode-active")) return;
      const container = document.getElementById("question-container");
      const tip = document.getElementById("exam-sel-toolbar");
      if (
        (container && container.contains(e.target)) ||
        (tip && tip.contains(e.target))
      ) {
        e.preventDefault();
        e.stopPropagation();
        captureExamSelection();
        positionExamSelectionToolbar();
      }
    },
    true,
  );

  // Extra: long-press selectstart noise
  document.addEventListener(
    "selectstart",
    (e) => {
      if (!document.body.classList.contains("exam-mode-active")) return;
      const tip = document.getElementById("exam-sel-toolbar");
      if (tip && tip.contains(e.target)) {
        e.preventDefault();
      }
    },
    true,
  );
}

function hideExamSelectionToolbar(clearRange = true) {
  const tip = document.getElementById("exam-sel-toolbar");
  if (tip) tip.style.display = "none";
  if (clearRange && !examSelToolbarPinned) {
    examSelectionRange = null;
    examSelectionText = "";
  }
}

function captureExamSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return false;
  const node = sel.anchorNode;
  const container = document.getElementById("question-container");
  if (!container || !node || !container.contains(node)) return false;
  const tip = document.getElementById("exam-sel-toolbar");
  if (tip && tip.contains(node)) return false;
  try {
    examSelectionRange = sel.getRangeAt(0).cloneRange();
    examSelectionText = sel.toString();
    return examSelectionText.length > 0;
  } catch (e) {
    return false;
  }
}

function positionExamSelectionToolbar() {
  if (!document.body.classList.contains("exam-mode-active")) return;

  // Prefer live selection; fall back to saved range
  const hasLive = captureExamSelection();
  if (!hasLive && !examSelectionRange) {
    if (!examSelToolbarPinned) hideExamSelectionToolbar(true);
    return;
  }

  const tip = document.getElementById("exam-sel-toolbar");
  if (!tip) return;

  let rect = null;
  try {
    rect = examSelectionRange.getBoundingClientRect();
  } catch (e) {}
  if (!rect || (rect.width === 0 && rect.height === 0)) {
    // fallback: use selection rects
    const sel = window.getSelection();
    if (sel && sel.rangeCount) {
      rect = sel.getRangeAt(0).getBoundingClientRect();
    }
  }
  if (!rect || (rect.width === 0 && rect.height === 0)) return;

  tip.style.display = "flex";
  const tipH = tip.offsetHeight || 44;
  const tipW = tip.offsetWidth || 280;
  let top = window.scrollY + rect.top - tipH - 12;
  if (rect.top < tipH + 20) {
    top = window.scrollY + rect.bottom + 12;
  }
  let left = window.scrollX + rect.left + rect.width / 2 - tipW / 2;
  left = Math.max(
    8,
    Math.min(left, window.scrollX + window.innerWidth - tipW - 8),
  );
  tip.style.top = `${Math.max(8, top)}px`;
  tip.style.left = `${left}px`;
  tip.style.transform = "none";
}

function onExamTextSelection(e) {
  if (!document.body.classList.contains("exam-mode-active")) return;
  // Ignore if ending on toolbar
  const tip = document.getElementById("exam-sel-toolbar");
  if (tip && e?.target && tip.contains(e.target)) return;
  // Mobile needs a longer settle time for selection handles
  const run = () => {
    if (!captureExamSelection()) return;
    // Marker mode ON → auto-highlight selection (UWorld-style)
    if (
      examHighlightMode &&
      examSelectionRange &&
      !examSelectionRange.collapsed
    ) {
      try {
        const range = examSelectionRange.cloneRange();
        applyExamHighlight(range);
        window.getSelection()?.removeAllRanges();
        hideExamSelectionToolbar(true);
        examSelectionRange = null;
        examSelectionText = "";
        return;
      } catch (err) {
        console.warn("auto-highlight failed", err);
      }
    }
    positionExamSelectionToolbar();
  };
  setTimeout(run, 40);
  setTimeout(run, 120);
}

function onExamTextSelectionQuiet() {
  if (!document.body.classList.contains("exam-mode-active")) return;
  if (examSelToolbarPinned) return;
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) return;
  const container = document.getElementById("question-container");
  if (!container || !sel.anchorNode || !container.contains(sel.anchorNode))
    return;
  // Auto-path is handled on mouseup/touchend; quiet only positions toolbar when marker OFF
  if (examHighlightMode) return;
  captureExamSelection();
  positionExamSelectionToolbar();
}

/** Robust highlight that works across element boundaries */
function applyExamHighlight(range) {
  if (!range || range.collapsed) return false;

  const color =
    (typeof uwSet !== "undefined" && uwSet.highlightColor) ||
    getComputedStyle(document.documentElement)
      .getPropertyValue("--uw-hl")
      .trim() ||
    "#fde047";

  // Preferred: browser hiliteColor (works across nodes)
  try {
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    let ok = false;
    try {
      ok = document.execCommand("hiliteColor", false, color);
    } catch (e1) {
      try {
        ok = document.execCommand("backColor", false, color);
      } catch (e2) {}
    }
    if (ok) {
      // normalize any font/span produced into mark.exam-hl
      const container = document.getElementById("question-container");
      if (container) {
        container
          .querySelectorAll(
            'span[style*="background"], font[style*="background"]',
          )
          .forEach((el) => {
            if (el.closest("mark.exam-hl")) return;
            const mark = document.createElement("mark");
            mark.className = "exam-hl";
            mark.style.background = color;
            while (el.firstChild) mark.appendChild(el.firstChild);
            el.parentNode?.replaceChild(mark, el);
          });
      }
      return true;
    }
  } catch (e) {
    /* fall through */
  }

  // Try simple path
  try {
    const mark = document.createElement("mark");
    mark.className = "exam-hl";
    mark.style.background = color;
    range.surroundContents(mark);
    return true;
  } catch (e) {
    /* fall through */
  }

  // Walk text nodes inside range
  try {
    const container = document.getElementById("question-container");
    if (!container) return false;

    const root =
      range.commonAncestorContainer.nodeType === 1
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim())
          return NodeFilter.FILTER_REJECT;
        if (!container.contains(node)) return NodeFilter.FILTER_REJECT;
        try {
          return range.intersectsNode(node)
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT;
        } catch (err) {
          return NodeFilter.FILTER_REJECT;
        }
      },
    });

    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    if (!nodes.length) {
      // last resort extract
      const frag = range.extractContents();
      const mark = document.createElement("mark");
      mark.className = "exam-hl";
      mark.appendChild(frag);
      range.insertNode(mark);
      return true;
    }

    nodes.forEach((textNode) => {
      let start = 0;
      let end = textNode.nodeValue.length;
      if (textNode === range.startContainer) start = range.startOffset;
      if (textNode === range.endContainer) end = range.endOffset;
      if (start >= end) return;

      const full = textNode.nodeValue;
      const before = full.slice(0, start);
      const mid = full.slice(start, end);
      const after = full.slice(end);

      const mark = document.createElement("mark");
      mark.className = "exam-hl";
      mark.style.background =
        (typeof uwSet !== "undefined" && uwSet.highlightColor) || "#fde047";
      mark.textContent = mid;

      const parent = textNode.parentNode;
      if (before)
        parent.insertBefore(document.createTextNode(before), textNode);
      parent.insertBefore(mark, textNode);
      if (after) parent.insertBefore(document.createTextNode(after), textNode);
      parent.removeChild(textNode);
    });
    return true;
  } catch (err) {
    console.warn("highlight failed", err);
    return false;
  }
}

function handleExamSelectionAction(act) {
  // Re-capture if still available
  captureExamSelection();
  if (!examSelectionRange && !examSelectionText) {
    console.warn("No selection saved");
    return;
  }

  if (act === "translate") {
    alert("Tarjima tez orada qo'shiladi (soon).");
    return;
  }

  if (act === "copy") {
    const text = examSelectionText || examSelectionRange?.toString() || "";
    const done = () => {
      hideExamSelectionToolbar(true);
      window.getSelection()?.removeAllRanges();
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(done)
        .catch(() => {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.left = "-9999px";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          done();
        });
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      done();
    }
    return;
  }

  if (act === "highlight") {
    // Restore range into live selection so DOM ops stay valid
    try {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(examSelectionRange);
    } catch (e) {}

    if (
      typeof window.persistExamHighlightsFromDom === "function" &&
      currentTestName
    ) {
      window.persistExamHighlightsFromDom(currentTestName, currentIndex);
    }

    const ok = applyExamHighlight(examSelectionRange);
    if (!ok) console.warn("Highlight could not apply");
    window.getSelection()?.removeAllRanges();
    examSelectionRange = null;
    examSelectionText = "";
    hideExamSelectionToolbar(true);
    return;
  }

  if (act === "unhighlight") {
    try {
      const container = document.getElementById("question-container");
      if (!container || !examSelectionRange) return;
      const marks = Array.from(container.querySelectorAll("mark.exam-hl"));
      marks.forEach((m) => {
        let hit = false;
        try {
          hit = examSelectionRange.intersectsNode(m);
        } catch (e) {
          hit = true;
        }
        if (!hit) return;
        const parent = m.parentNode;
        while (m.firstChild) parent.insertBefore(m.firstChild, m);
        parent.removeChild(m);
        parent.normalize();
      });
    } catch (e) {
      console.warn("unhighlight failed", e);
    }
    window.getSelection()?.removeAllRanges();
    examSelectionRange = null;
    examSelectionText = "";
    hideExamSelectionToolbar(true);
  }
}

/** Use the bar already in casesmodal (#exam-bar / .tg-test-header). No injected top navbar. */
function showExamHeader() {
  ensureExamHeaderStyles();
  document.documentElement.classList.add("exam-mode-active");
  document.body.classList.add("exam-mode-active");
  document.body.style.overflowX = "hidden";
  setSiteChromeVisible(false);

  const bar =
    document.getElementById("exam-bar") ||
    document.querySelector("#test-screen .tg-test-header");
  if (bar) {
    bar.classList.add("exam-bar");
    bar.style.display = "flex";
  }

  const prevBtn = document.getElementById("exam-prev-btn");
  const nextBtn = document.getElementById("exam-next-btn");
  const stopBtn = document.getElementById("exam-stop-btn");
  if (prevBtn) prevBtn.onclick = () => previousQuestion();
  if (nextBtn) nextBtn.onclick = () => nextQuestion();
  if (stopBtn) stopBtn.onclick = () => stopTest();

  showExamBottomBar();
  updateExamHeader();
}

function hideExamHeader() {
  document.documentElement.classList.remove("exam-mode-active");
  document.body.classList.remove(
    "exam-mode-active",
    "exam-strike-mode",
    "exam-highlight-mode",
  );
  document.body.style.overflowX = "";
  setSiteChromeVisible(true);
  hideExamBottomBar();
}

function updateExamHeader() {
  const titleEl = document.getElementById("test-title");
  const timerEl = document.getElementById("timer");
  const prevBtn = document.getElementById("exam-prev-btn");
  const nextBtn = document.getElementById("exam-next-btn");

  if (titleEl) {
    titleEl.innerText = `${Math.min(currentIndex + 1, currentTest.length)} / ${currentTest.length || 1}`;
  }

  if (timerEl) {
    if (!isExamStrictMode()) {
      timerEl.style.display = "none";
      timerEl.classList.remove("warning", "danger");
    } else {
      timerEl.style.display = "";
      timerEl.innerHTML = `⏱ ${formatTime(timeLeft)}`;
      timerEl.classList.remove("warning", "danger");
      if (timeLeft <= 60) timerEl.classList.add("danger");
      else if (timeLeft <= 180) timerEl.classList.add("warning");
    }
  }

  ensureExamModeToggle();
  ensureLangToggle();
  updateExamModeToggleUI();

  if (prevBtn) prevBtn.disabled = currentIndex <= 0;

  if (nextBtn) {
    const isLast = currentIndex >= currentTest.length - 1;
    nextBtn.innerHTML =
      isLast && answerChecked
        ? `<span class="exam-btn-label">Natija </span><i class="bi bi-flag-fill"></i>`
        : `<span class="exam-btn-label">Keyingi </span><i class="bi bi-chevron-right"></i>`;
  }

  updateExamBottomBar();
}

function previousQuestion() {
  if (currentIndex <= 0) return;
  saveTestProgress();
  currentIndex--;
  answerChecked = true;
  selectedAnswerIndex = null;
  showQuestion(true);
}

hydrateGlobalMarks();

function showQuestion(isNavigatingBack = false) {
  if (currentIndex >= currentTest.length) {
    clearInterval(timer);
    hideExamHeader();
    showResultPopup();
    return;
  }

  if (!isNavigatingBack) {
    selectedAnswerIndex = null;
    answerChecked = false;
  }

  const q = currentTest[currentIndex];
  const lq = localizedQ(q);

  showExamHeader();
  updateExamHeader();

  // Display test notes and flags if available
  if (typeof displayTestNotesInfo === "function") {
    displayTestNotesInfo(currentTestName);
  }

  const container = document.getElementById("question-container");
  if (!container) return;

  const questionImg = q.photo || null;
  const photoHtml = questionImg
    ? `<div class="mcq-photo"><img src="${questionImg}" alt="Savol rasmi" loading="eager" class="mcq-responsive-img"></div>`
    : "";

  container.innerHTML = `
<div class="mcq-question">${lq.q}</div>
    ${photoHtml}
    <div id="answer-buttons" class="mcq-options"></div>
    <div id="case-controls" class="mcq-controls"></div>`;

  const answerButtons = document.getElementById("answer-buttons");
  const letters = ["A", "B", "C", "D", "E", "F"];

  const locked = !!examQuestionResults[currentIndex];

  lq.a.forEach((ans, index) => {
    const btn = document.createElement("div");
    btn.setAttribute("role", "button");
    btn.tabIndex = 0;
    btn.className = "mcq-option";
    btn.dataset.optionIndex = String(index);
    btn.innerHTML = `
      <div class="mcq-radio"></div>
      <div class="mcq-option-letter">${letters[index] || ""}.</div>
      <div class="mcq-option-text">${ans}</div>
      <button type="button" class="exam-option-x" title="Exclude / Strike" aria-label="Exclude option"><i class="bi bi-x-lg"></i></button>
    `;
    const xBtn = btn.querySelector(".exam-option-x");
    if (xBtn) {
      xBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleOptionStrike(btn, e);
      });
      xBtn.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
      });
    }

    const pick = (e) => {
      if (e.target.closest(".exam-option-x")) return;
      if (locked || answerChecked || btn.classList.contains("exam-locked"))
        return;
      selectAnswer(index);
    };
    btn.addEventListener("click", pick);
    btn.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick(e);
      }
    });
    answerButtons.appendChild(btn);
  });

  if (!locked && !answerChecked) {
    const draftSelected = examDraftSelections[currentIndex];
    const buttons = document.querySelectorAll("#answer-buttons .mcq-option");
    if (
      typeof draftSelected === "number" &&
      draftSelected >= 0 &&
      buttons[draftSelected]
    ) {
      selectedAnswerIndex = draftSelected;
      buttons.forEach((btn, idx) => {
        btn.classList.toggle("active", idx === draftSelected);
      });
      const checkBtn = document.getElementById("check-answer-btn");
      if (checkBtn) {
        checkBtn.disabled = false;
        checkBtn.classList.add("ready");
      }
      console.log(
        `📝 Restored draft selection for Q${currentIndex + 1}: ${draftSelected}`,
      );
    }
  }

  // Restore result if already solved this session
  if (locked || (isNavigatingBack && answerChecked)) {
    const result = examQuestionResults[currentIndex];
    const buttons = document.querySelectorAll("#answer-buttons .mcq-option");
    buttons.forEach((btn) => {
      btn.classList.add("exam-locked");
      btn.setAttribute("aria-disabled", "true");
    });
    const correctIndex = q.correct;
    const selectedIndex = result?.selected ?? selectedAnswerIndex;

    console.log(
      `🔒 Showing answered question ${currentIndex + 1}: correct=${correctIndex}, selected=${selectedIndex}`,
    );

    if (typeof correctIndex === "number" && buttons[correctIndex]) {
      buttons[correctIndex].classList.add("correct");
      console.log(`🟩 Highlighted correct answer at index ${correctIndex}`);
    }
    if (
      typeof selectedIndex === "number" &&
      selectedIndex !== correctIndex &&
      buttons[selectedIndex]
    ) {
      buttons[selectedIndex].classList.add("wrong");
      console.log(`🟥 Highlighted wrong answer at index ${selectedIndex}`);
    }
    answerChecked = true;
    selectedAnswerIndex = selectedIndex;
  } else if (examQuestionResults[currentIndex]) {
    // Already answered but not locked yet - should lock it now
    const result = examQuestionResults[currentIndex];
    const buttons = document.querySelectorAll("#answer-buttons .mcq-option");
    buttons.forEach((btn) => {
      btn.classList.add("exam-locked");
      btn.setAttribute("aria-disabled", "true");
    });
    const correctIndex = q.correct;
    const selectedIndex = result?.selected ?? selectedAnswerIndex;

    console.log(
      `🔒 Re-displaying answered question ${currentIndex + 1} (was answered but not locked)`,
    );

    if (typeof correctIndex === "number" && buttons[correctIndex]) {
      buttons[correctIndex].classList.add("correct");
    }
    if (
      typeof selectedIndex === "number" &&
      selectedIndex !== correctIndex &&
      buttons[selectedIndex]
    ) {
      buttons[selectedIndex].classList.add("wrong");
    }
    answerChecked = true;
    selectedAnswerIndex = selectedIndex;
  }

  renderCaseControls();
  updateExamHeader();
  updateExamFlagBadge();
  updateExamNoteDisplay();
  applyExamFontScale();
}

function selectAnswer(selectedIndex) {
  if (answerChecked || examQuestionResults[currentIndex]) return;

  const buttons = document.querySelectorAll("#answer-buttons .mcq-option");
  if (!buttons[selectedIndex]) return;

  selectedAnswerIndex = selectedIndex;
  examDraftSelections[currentIndex] = selectedIndex;

  buttons.forEach((btn, index) => {
    btn.classList.toggle("active", index === selectedIndex);
  });

  const checkBtn = document.getElementById("check-answer-btn");
  if (checkBtn) {
    checkBtn.disabled = false;
    checkBtn.classList.add("ready");
  }

  saveTestProgress();
}

/** Single place that records an answered question */
function applyAnswerResult(q, selectedIndex) {
  const correctIndex = q.correct;
  const qHash = pulseQHash(q.q);

  // "used" in QBank = actually answered (not merely shown)
  if (window.QBank?.markSeen) QBank.markSeen([q]);

  if (selectedIndex !== correctIndex) {
    const entry = {
      q: q.q,
      qHash,
      photo: absMedia(q.photo),
      img: absMediaField(q.img),
      a: q.a,
      correct: correctIndex,
      selected: selectedIndex,
      explanation: q.explanation || null,
      uz: q.uz || null,
      testName: currentTestName || "unknown",
      prepSessionId: window.__prepContext?.sessionId || null,
      prepSessionName: window.__prepContext?.sessionName || null,
      prepSubjectId: window.__prepContext?.subjectId || null,
    };
    if (!(mistakes || []).some((m) => (m.qHash || pulseQHash(m.q)) === qHash)) {
      mistakes.push(entry);
    }
    // written to the global store NOW, deduped by qHash (never twice)
    persistSessionMistakesToStore([entry], currentTestName);
    examQuestionResults[currentIndex] = {
      status: "wrong",
      selected: selectedIndex,
    };
  } else {
    score++;
    examQuestionResults[currentIndex] = {
      status: "correct",
      selected: selectedIndex,
    };
    // corrected → removed from the global mistakes store
    if (isReviewingStoredMistakes && q?.id) resolveStoredMistakeById(q.id);
    resolveMistakeByQuestion(q.q);
    mistakes = (mistakes || []).filter(
      (m) => (m.qHash || pulseQHash(m.q)) !== qHash,
    );
  }
}

function checkCurrentAnswer() {
  if (answerChecked || selectedAnswerIndex === null) return;

  answerChecked = true;
  const q = currentTest[currentIndex];
  const buttons = document.querySelectorAll("#answer-buttons .mcq-option");
  const correctIndex = q.correct;
  const selectedIndex = selectedAnswerIndex;

  buttons.forEach((btn) => {
    btn.classList.add("exam-locked");
    btn.setAttribute("aria-disabled", "true");
    btn.classList.remove("active");
  });
  if (buttons[correctIndex]) buttons[correctIndex].classList.add("correct");
  if (selectedIndex !== correctIndex && buttons[selectedIndex])
    buttons[selectedIndex].classList.add("wrong");

  applyAnswerResult(q, selectedIndex);

  delete examDraftSelections[currentIndex];
  saveTestProgress();
  renderCaseControls();
  updateExamHeader();
}
function renderCaseControls() {
  // Always target the live controls node (may live inside split left)
  let controls = document.getElementById("case-controls");
  if (!controls) return;

  // Remove orphaned check/next buttons left outside controls (mode-switch bug)
  document
    .querySelectorAll(
      "#question-container .mcq-check-btn, #question-container .mcq-next-btn",
    )
    .forEach((btn) => {
      if (!controls.contains(btn)) btn.remove();
    });
  document
    .querySelectorAll("#question-container .exam-feedback")
    .forEach((el) => {
      if (!controls.contains(el)) el.remove();
    });
  // Extra case-controls nodes (should never happen)
  document.querySelectorAll("#case-controls").forEach((el, i) => {
    if (i > 0) el.remove();
  });
  controls = document.getElementById("case-controls");
  if (!controls) return;

  const q = currentTest[currentIndex];
  const lq = localizedQ(q);
  const explanationText =
    typeof lq.explanation === "string" ? lq.explanation.trim() : "";
  const imgField = q?.img || pickExplanationImg(q);
  const hasImgs = explImgList(imgField).length > 0;
  const showExplanationBlock =
    !isExamStrictMode() && answerChecked && (!!explanationText || hasImgs);

  if (!answerChecked) {
    controls.innerHTML = `
      <button type="button" id="check-answer-btn" class="mcq-check-btn${selectedAnswerIndex !== null ? " ready" : ""}" ${selectedAnswerIndex === null ? "disabled" : ""}>
        <i class="bi bi-check2-circle"></i> Tekshirish
      </button>`;
    const checkBtn = document.getElementById("check-answer-btn");
    if (checkBtn) checkBtn.onclick = checkCurrentAnswer;
    try {
      document.dispatchEvent(new CustomEvent("uw-split-refresh"));
    } catch (e) {}
    return;
  }

  const result = examQuestionResults[currentIndex];
  const isCorrect = result?.status === "correct";
  const motivation = pickExamMotivation(!!isCorrect);
  const feedbackClass = isCorrect ? "correct" : "wrong";
  const feedbackIcon = isCorrect ? "bi-emoji-smile" : "bi-emoji-neutral";

  const explanationHtml = showExplanationBlock
    ? renderExplanationHtml(lq.explanation, imgField)
    : "";

  controls.innerHTML = `
    <div class="exam-feedback ${feedbackClass}" id="exam-feedback-msg">
      <i class="bi ${feedbackIcon}"></i> ${motivation}
    </div>
    <button type="button" id="next-question-btn" class="mcq-next-btn">
      ${currentIndex + 1 >= currentTest.length ? "Natijani ko'rish" : "Keyingi savol"}
      <i class="bi bi-arrow-right"></i>
    </button>
    ${
      showExplanationBlock
        ? `<div class="mcq-explanation">
            <div class="mcq-explanation-title"><i class="bi bi-lightbulb"></i> Izoh</div>
            <div class="mcq-explanation-body">${explanationHtml}</div>
          </div>`
        : ""
    }`;

  const nextBtn = document.getElementById("next-question-btn");
  if (nextBtn) nextBtn.onclick = nextQuestion;
  try {
    document.dispatchEvent(new CustomEvent("uw-split-refresh"));
  } catch (e) {}
}

function finishCaseByTime() {
  if (currentIndex >= currentTest.length) return;
  if (answerChecked || examQuestionResults[currentIndex]) return;

  const q = currentTest[currentIndex];
  const selectedIndex =
    typeof selectedAnswerIndex === "number" ? selectedAnswerIndex : -1;

  // nothing chosen → stays UNSOLVED (not counted as solved/wrong)
  if (selectedIndex < 0) {
    saveTestProgress();
    return;
  }
  applyAnswerResult(q, selectedIndex);
  answerChecked = true;
  saveTestProgress();
  renderCaseControls();
}

/* ============================================================
   IMAGE OPEN — deliberate long-press (professional, low sensitivity)
============================================================ */
const IV_LONGPRESS_MS = 450; // how long to hold before viewer opens
const IV_LONGPRESS_CANCEL_MS = 700; // ignore the synthetic click after a long-press
let __ivPressTimer = null;
let __ivPressStart = null;
let __ivLongPressOpenedAt = 0;

function ivCandidateImage(e) {
  const img = e.target?.closest?.("img");
  if (!img || !img.src) return null;
  if (img.id === "modalImage") return null; // already in viewer
  if (img.closest(".iv-stage")) return null; // inside the viewer stage
  if (img.closest(".iv-toolbar")) return null;
  const viewerModal = document.getElementById("imageModal");
  if (viewerModal && viewerModal.classList.contains("show")) return null;
  // ignore tiny icons/logos — only real content images
  const w = img.naturalWidth || img.width || 0;
  if (w && w < 90) return null;
  return img;
}

function ivVisualPressFeedback(img, on) {
  img.style.transition = "transform .15s ease, filter .15s ease";
  img.style.transform = on ? "scale(.985)" : "";
  img.style.filter = on ? "brightness(.92)" : "";
}

function openImageViewer(img) {
  const modalImg = document.getElementById("modalImage");
  const modalEl = document.getElementById("imageModal");
  if (!modalImg || !modalEl || !img?.src) return;
  modalImg.src = img.src;
  __ivLongPressOpenedAt = Date.now();
  try {
    navigator.vibrate?.(12);
  } catch (err) {}
  bootstrap.Modal.getOrCreateInstance(modalEl, {
    backdrop: false, // no grey backdrop at all
    keyboard: false, // Esc won't close it either — only the X button
  }).show();
  ivVisualPressFeedback(img, false);
}

function handleImagePressStart(e) {
  if (e.pointerType === "mouse") return; // desktop handled by click
  const img = ivCandidateImage(e);
  if (!img) return;
  __ivPressStart = { x: e.clientX, y: e.clientY };
  ivVisualPressFeedback(img, true);
  clearTimeout(__ivPressTimer);
  __ivPressTimer = setTimeout(() => {
    __ivPressTimer = null;
    openImageViewer(img);
  }, IV_LONGPRESS_MS);
}

function handleImagePressMove(e) {
  if (!__ivPressTimer || !__ivPressStart) return;
  const dx = Math.abs(e.clientX - __ivPressStart.x);
  const dy = Math.abs(e.clientY - __ivPressStart.y);
  if (dx > 10 || dy > 10) {
    // finger moved → user is scrolling, cancel
    clearTimeout(__ivPressTimer);
    __ivPressTimer = null;
    const img = ivCandidateImage(e);
    if (img) ivVisualPressFeedback(img, false);
  }
}

function handleImagePressEnd(e) {
  if (__ivPressTimer) {
    clearTimeout(__ivPressTimer);
    __ivPressTimer = null;
    const img = ivCandidateImage(e);
    if (img) ivVisualPressFeedback(img, false);
  }
}

function handleImageClick(e) {
  // Desktop: one deliberate click opens it.
  // Mobile: a synthetic click fires right after touchend — ignore it if we just long-pressed.
  if (Date.now() - __ivLongPressOpenedAt < IV_LONGPRESS_CANCEL_MS) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  const img = ivCandidateImage(e);
  if (!img) return;
  openImageViewer(img);
}

document.addEventListener("pointerdown", handleImagePressStart, {
  passive: true,
});
document.addEventListener("pointermove", handleImagePressMove, {
  passive: true,
});
document.addEventListener("pointerup", handleImagePressEnd, { passive: true });
document.addEventListener("pointercancel", handleImagePressEnd, {
  passive: true,
});
document.addEventListener("click", handleImageClick, true);

/* ============================================================
   PRO IMAGE VIEWER (zoom / rotate / pen draw / share / fullscreen)
============================================================ */
(function initImageViewer() {
  if (!document.getElementById("imageModal")) {
    // modals are fetched async — retry briefly
    const t = setInterval(() => {
      if (document.getElementById("imageModal")) {
        clearInterval(t);
        initImageViewer();
      }
    }, 150);
    setTimeout(() => clearInterval(t), 10000);
    return;
  }

  const modalEl = document.getElementById("imageModal");
  const stage = document.getElementById("ivStage");
  const img = document.getElementById("modalImage");
  const canvas = document.getElementById("ivDrawCanvas");
  const ctx = canvas.getContext("2d");
  const zoomLabel = document.getElementById("ivZoomLabel");
  const penBtn = document.getElementById("ivPen");
  const colorsWrap = document.getElementById("ivColors");

  const iv = {
    scale: 1,
    rot: 0,
    pan: { x: 0, y: 0 },
    pen: false,
    color: "#ef4444",
    strokes: [],
    cur: null,
  };
  let mode = null,
    panStart = null;

  /* ---------- rendering ---------- */
  function applyTransform() {
    img.style.transform = `translate(${iv.pan.x}px, ${iv.pan.y}px) scale(${iv.scale}) rotate(${iv.rot}deg)`;
    zoomLabel.textContent = Math.round(iv.scale * 100) + "%";
  }

  function render() {
    const r = stage.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    const w = img.clientWidth,
      h = img.clientHeight;
    if (!w || !h) return;
    ctx.save();
    ctx.translate(r.width / 2 + iv.pan.x, r.height / 2 + iv.pan.y);
    ctx.rotate((iv.rot * Math.PI) / 180);
    ctx.scale(iv.scale, iv.scale);
    ctx.translate(-w / 2, -h / 2);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    iv.strokes.concat(iv.cur ? [iv.cur] : []).forEach((s) => {
      if (s.pts.length < 2) return;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      s.pts.forEach((p, i) =>
        i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y),
      );
      ctx.stroke();
    });
    ctx.restore();
  }

  function fitCanvas() {
    const r = stage.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render();
  }

  /* ---------- coordinate mapping (screen -> logical image) ---------- */
  function toLogical(e) {
    const r = stage.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2) - iv.pan.x;
    const dy = e.clientY - (r.top + r.height / 2) - iv.pan.y;
    const rad = (-iv.rot * Math.PI) / 180;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
    return {
      x: rx / iv.scale + img.clientWidth / 2,
      y: ry / iv.scale + img.clientHeight / 2,
    };
  }

  /* ---------- toolbar actions ---------- */
  const zoom = (d) => {
    iv.scale = Math.min(5, Math.max(0.25, iv.scale * d));
    applyTransform();
    render();
  };
  document.getElementById("ivZoomIn").onclick = () => zoom(1.25);
  document.getElementById("ivZoomOut").onclick = () => zoom(1 / 1.25);
  document.getElementById("ivRotate").onclick = () => {
    iv.rot = (iv.rot + 90) % 360;
    render();
  };
  document.getElementById("ivReset").onclick = () => {
    iv.scale = 1;
    iv.rot = 0;
    iv.pan = { x: 0, y: 0 };
    applyTransform();
    render();
  };

  penBtn.onclick = () => {
    iv.pen = !iv.pen;
    penBtn.classList.toggle("active", iv.pen);
    colorsWrap.classList.toggle("show", iv.pen);
    canvas.style.cursor = iv.pen ? "crosshair" : "grab";
  };
  colorsWrap.querySelectorAll("button").forEach(
    (b) =>
      (b.onclick = () => {
        iv.color = b.dataset.c;
        colorsWrap
          .querySelectorAll("button")
          .forEach((x) => x.classList.toggle("active", x === b));
      }),
  );
  document.getElementById("ivUndo").onclick = () => {
    iv.strokes.pop();
    render();
  };
  document.getElementById("ivClear").onclick = () => {
    iv.strokes = [];
    render();
  };

  /* ---------- pointer: draw with pen, drag to pan when zoomed ---------- */
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    if (iv.pen) {
      mode = "draw";
      iv.cur = { color: iv.color, width: 3.5, pts: [toLogical(e)] };
      render();
    } else if (iv.scale > 1) {
      mode = "pan";
      panStart = { x: e.clientX - iv.pan.x, y: e.clientY - iv.pan.y };
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!mode) return;
    if (mode === "draw" && iv.cur) {
      iv.cur.pts.push(toLogical(e));
      render();
    } else if (mode === "pan") {
      iv.pan.x = e.clientX - panStart.x;
      iv.pan.y = e.clientY - panStart.y;
      applyTransform();
      render();
    }
  });
  const endStroke = () => {
    if (mode === "draw" && iv.cur) {
      iv.strokes.push(iv.cur);
      iv.cur = null;
    }
    mode = null;
  };
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);

  stage.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12);
    },
    { passive: false },
  );

  /* ---------- download PNG (image + ink, honors rotation) ---------- */
  document.getElementById("ivDownload").onclick = () => {
    if (!img.src) return;
    try {
      const rot = (iv.rot * Math.PI) / 180;
      const nw = img.naturalWidth,
        nh = img.naturalHeight;
      const bw = Math.abs(nw * Math.cos(rot)) + Math.abs(nh * Math.sin(rot));
      const bh = Math.abs(nw * Math.sin(rot)) + Math.abs(nh * Math.cos(rot));
      const c = document.createElement("canvas");
      c.width = bw;
      c.height = bh;
      const x = c.getContext("2d");
      x.translate(bw / 2, bh / 2);
      x.rotate(rot);
      x.drawImage(img, -nw / 2, -nh / 2);
      const sx = nw / img.clientWidth,
        sy = nh / img.clientHeight,
        off = [(bw - nw) / 2, (bh - nh) / 2];
      x.lineCap = "round";
      x.lineJoin = "round";
      iv.strokes.forEach((s) => {
        x.strokeStyle = s.color;
        x.lineWidth = s.width * sx;
        x.beginPath();
        s.pts.forEach((p, i) => {
          let px = p.x * sx,
            py = p.y * sy; // logical -> natural
          const qx =
            nw / 2 +
            (px - nw / 2) * Math.cos(rot) -
            (py - nh / 2) * Math.sin(rot) +
            off[0];
          const qy =
            nh / 2 +
            (px - nh / 2) * Math.sin(rot) +
            (py - nh / 2) * Math.cos(rot) +
            off[1];
          i ? x.lineTo(qx, qy) : x.moveTo(qx, qy);
        });
        x.stroke();
      });
      const a = document.createElement("a");
      a.download = "pulsego-image.png";
      a.href = c.toDataURL("image/png");
      a.click();
    } catch (err) {
      console.warn("Download failed (CORS?):", err);
    }
  };

  /* ---------- share ---------- */
  document.getElementById("ivShare").onclick = async () => {
    const text = "PulseGo — savol rasmi";
    try {
      const blob = await (await fetch(img.src)).blob();
      const file = new File([blob], "image.png", {
        type: blob.type || "image/png",
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch (e) {
      /* fall through to link share */
    }
    window.open(
      "https://t.me/share/url?url=" +
        encodeURIComponent(location.href) +
        "&text=" +
        encodeURIComponent(text),
      "_blank",
    );
  };

  /* ---------- fullscreen ---------- */
  const fsBtn = document.getElementById("ivFull");
  fsBtn.onclick = () => {
    const shell = modalEl.querySelector(".iv-shell");
    if (!document.fullscreenElement)
      (shell.requestFullscreen || shell.webkitRequestFullscreen).call(shell);
    else document.exitFullscreen();
  };
  document.addEventListener("fullscreenchange", () => {
    fsBtn.querySelector("i").className = document.fullscreenElement
      ? "bi bi-arrows-angle-collapse"
      : "bi bi-arrows-angle-expand";
    setTimeout(fitCanvas, 250);
  });

  /* ---------- lifecycle ---------- */
  img.addEventListener("load", () => {
    applyTransform();
    render();
  });
  modalEl.addEventListener("shown.bs.modal", () => {
    iv.scale = 1;
    iv.rot = 0;
    iv.pan = { x: 0, y: 0 };
    iv.strokes = [];
    iv.cur = null;
    fitCanvas();
    applyTransform();
  });
  window.addEventListener("resize", fitCanvas);
})();

// function selectAnswer(selectedIndex) {
//   if (answerChecked) return;

//   const buttons = document.querySelectorAll("#answer-buttons button");
//   if (!buttons[selectedIndex]) return;

//   selectedAnswerIndex = selectedIndex;

//   buttons.forEach((btn, index) => {
//     btn.classList.remove("active");
//     btn.innerHTML = `<i class="bi bi-circle"></i><span>${currentTest[currentIndex].a[index]}</span>`;
//     if (index === selectedIndex) {
//       btn.classList.add("active");
//       btn.innerHTML = `<i class="bi bi-check-circle-fill"></i><span>${currentTest[currentIndex].a[index]}</span>`;
//     }
//   });

//   const checkBtn = document.getElementById("check-answer-btn");
//   if (checkBtn) checkBtn.disabled = false;
// }

// function checkCurrentAnswer() {
//   if (answerChecked || selectedAnswerIndex === null) return;

//   answerChecked = true;
//   const q = currentTest[currentIndex];
//   const buttons = document.querySelectorAll("#answer-buttons button");
//   const correctIndex = q.correct;
//   const selectedIndex = selectedAnswerIndex;

//   buttons.forEach((btn) => (btn.disabled = true));

//   if (buttons[correctIndex]) {
//     buttons[correctIndex].classList.remove("active");
//     buttons[correctIndex].classList.add("btn-success");
//     buttons[correctIndex].innerHTML =
//       `<i class="bi bi-check-circle-fill"></i><span>${q.a[correctIndex]}</span>`;
//   }

//   if (selectedIndex !== correctIndex && buttons[selectedIndex]) {
//     buttons[selectedIndex].classList.remove("active");
//     buttons[selectedIndex].classList.add("btn-danger");
//     buttons[selectedIndex].innerHTML =
//       `<i class="bi bi-x-circle-fill"></i><span>${q.a[selectedIndex]}</span>`;

//     mistakes.push({
//       q: q.q,
//       photo: q.photo,
//       a: q.a,
//       correct: correctIndex,
//       selected: selectedIndex,
//       explanation: q.explanation || null,
//       testName: currentTestName || "unknown",
//       prepSessionId: window.__prepContext?.sessionId || null,
//       prepSessionName: window.__prepContext?.sessionName || null,
//       prepSubjectId: window.__prepContext?.subjectId || null,
//     });
//   }

//   if (selectedIndex === correctIndex) {
//     score++;
//     if (isReviewingStoredMistakes && q?.id) {
//       resolveStoredMistakeById(q.id);
//     }
//   }

//   // HAR BIR JAVOBDAN KEYIN PROGRESS
//   saveTestProgress();

//   renderCaseControls();
// }

function nextQuestion() {
  if (!answerChecked) return;
  currentIndex++;
  showQuestion();
}

function startCaseTimer() {
  clearInterval(timer);
  examTimerPaused = false;
  updateExamHeader();

  // Study mode: no time limit — do not start countdown
  if (!isExamStrictMode()) {
    const timerEl = document.getElementById("timer");
    if (timerEl) {
      timerEl.style.display = "none";
      timerEl.classList.remove("warning", "danger");
    }
    return;
  }

  const timerEl = document.getElementById("timer");
  if (timerEl) timerEl.style.display = "";

  timer = setInterval(() => {
    if (examTimerPaused) return;
    if (!isExamStrictMode()) {
      clearInterval(timer);
      return;
    }

    timeLeft--;
    updateExamHeader();

    if (timeLeft % 15 === 0) saveTestProgress();

    if (timeLeft <= 0) {
      clearInterval(timer);
      finishCaseByTime();
      hideExamHeader();
      showResultPopup();
    }
  }, 1000);
}

// function finishCaseByTime() {
//   if (currentIndex >= currentTest.length) return;

//   if (!answerChecked) {
//     const q = currentTest[currentIndex];
//     const correctIndex = q.correct;
//     const selectedIndex =
//       typeof selectedAnswerIndex === "number" ? selectedAnswerIndex : -1;
//     const buttons = document.querySelectorAll("#answer-buttons button");

//     buttons.forEach((btn) => (btn.disabled = true));

//     if (buttons[correctIndex]) {
//       buttons[correctIndex].classList.remove("active");
//       buttons[correctIndex].classList.add("btn-success");
//       buttons[correctIndex].innerHTML =
//         `<i class="bi bi-check-circle-fill"></i><span>${q.a[correctIndex]}</span>`;
//     }

//     if (selectedIndex !== correctIndex) {
//       mistakes.push({
//         q: q.q,
//         photo: q.photo,
//         a: q.a,
//         correct: correctIndex,
//         selected: selectedIndex,
//         explanation: q.explanation || null,
//         testName: currentTestName || "unknown",
//         prepSessionId: window.__prepContext?.sessionId || null,
//         prepSessionName: window.__prepContext?.sessionName || null,
//         prepSubjectId: window.__prepContext?.subjectId || null,
//       });
//     } else {
//       score++;
//     }

//     answerChecked = true;
//     saveTestProgress();
//     renderCaseControls();
//   }
// }

function getSessionResultStats() {
  const total = currentTest.length || 0;
  let correct = 0;
  let wrong = 0;
  const map = examQuestionResults || {};

  // ONLY trust per-question results — never invent solves from total/score
  Object.keys(map).forEach((key) => {
    const r = map[key];
    if (!r || !r.status) return;
    if (r.status === "correct") correct++;
    else if (r.status === "wrong") wrong++;
  });

  const solved = correct + wrong;
  const unsolved = Math.max(0, total - solved);
  const percent = solved === 0 ? 0 : Math.round((correct / solved) * 100);
  return {
    total,
    solved,
    correct,
    wrong,
    unsolved,
    percent,
    partial: unsolved > 0 || solved < total,
  };
}

function collectUnsolvedQuestions() {
  const items = [];
  (currentTest || []).forEach((q, index) => {
    if (examQuestionResults[index]) return;
    items.push({
      index,
      q: q.q,
      photo: q.photo || null,
      img: q.img || null,
      a: q.a || [],
      correct: q.correct,
      explanation: q.explanation || null,
      testName: currentTestName || "unknown",
    });
  });
  return items;
}

function saveUnsolvedQuestions(unsolvedItems, meta = {}) {
  try {
    const key = "pulsego_unsolved_v1";
    const raw = localStorage.getItem(key);
    const obj = raw ? JSON.parse(raw) : { sessions: [] };
    if (!Array.isArray(obj.sessions)) obj.sessions = [];

    const entry = {
      id: Date.now(),
      testName: meta.testName || currentTestName || "unknown",
      date: new Date().toISOString(),
      total: meta.total || currentTest.length || 0,
      unsolvedCount: unsolvedItems.length,
      questions: unsolvedItems,
      partial: true,
    };
    obj.sessions.push(entry);
    // keep last 30 sessions
    if (obj.sessions.length > 30) obj.sessions = obj.sessions.slice(-30);
    localStorage.setItem(key, JSON.stringify(obj));
    return entry;
  } catch (e) {
    console.error("Failed to save unsolved questions", e);
    return null;
  }
}

function getUnsolvedSessions() {
  try {
    const raw = localStorage.getItem("pulsego_unsolved_v1");
    const obj = raw ? JSON.parse(raw) : { sessions: [] };
    return Array.isArray(obj.sessions) ? obj.sessions : [];
  } catch (e) {
    return [];
  }
}

function stopTest() {
  const modalEl = document.getElementById("exitTestModal");
  if (!modalEl) {
    showResultPopup({ partial: true, fromExit: true });
    return;
  }

  // Fill live stats so user sees real numbers (not 0/0)
  const stats = getSessionResultStats();
  const elSolved = document.getElementById("exit-stat-solved");
  const elCorrect = document.getElementById("exit-stat-correct");
  const elLeft = document.getElementById("exit-stat-left");
  if (elSolved) elSolved.textContent = String(stats.solved);
  if (elCorrect) elCorrect.textContent = String(stats.correct);
  if (elLeft) elLeft.textContent = String(stats.unsolved);
  const msg = document.getElementById("exitTestMessage");
  if (msg) {
    msg.textContent =
      stats.solved === 0
        ? "Hali savol yechilmagan. Chiqsangiz natija 0% bo'ladi."
        : `Hozircha ${stats.solved}/${stats.total} yechilgan · ${stats.correct} to'g'ri · ${stats.wrong} xato · ${stats.unsolved} qolgan. Natija saqlanadi.`;
  }

  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  modal.show();

  const confirmBtn = document.getElementById("confirmExitTest");
  if (!confirmBtn) return;

  confirmBtn.onclick = function () {
    modal.hide();
    showResultPopup({ partial: true, fromExit: true });
  };
}
window.stopTest = stopTest;
window.getUnsolvedSessions = getUnsolvedSessions;
window.getSessionResultStats = getSessionResultStats;

function pauseTest() {
  if (!currentTest.length || examSessionEnded) return;

  const stats = getSessionResultStats();
  let modal = document.getElementById("examPauseModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "examPauseModal";
    modal.className = "modal fade";
    modal.tabIndex = -1;
    modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content border-0 rounded-4">
          <div class="modal-header border-0 pb-0">
            <h5 class="modal-title fw-bold"><i class="bi bi-pause-circle-fill text-warning me-1"></i> Testni pauzaga qo'yish</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <p class="mb-2" id="examPauseInfo"></p>
            <p class="small text-muted mb-0">Jarayon saqlanadi. Istalgan vaqtda "Mening sessiyalarim" yoki Question Bank sahifasidan davom ettirishingiz mumkin.</p>
          </div>
          <div class="modal-footer border-0">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Testni davom ettirish</button>
            <button type="button" class="btn btn-dark" id="examPauseConfirm"><i class="bi bi-pause-fill"></i> Pauza va chiqish</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(modal);
    document.getElementById("examPauseConfirm").onclick = () => {
      bootstrap.Modal.getInstance(modal)?.hide();
      performPause();
    };
  }
  document.getElementById("examPauseInfo").textContent =
    `${stats.solved}/${stats.total} yechilgan · ${stats.correct} to'g'ri · ${stats.wrong} xato · ${stats.unsolved} qolgan`;
  bootstrap.Modal.getOrCreateInstance(modal).show();
}

function performPause() {
  clearInterval(timer);
  hideExamSelectionToolbar(true);

  // keep a selected-but-not-checked option
  if (
    typeof selectedAnswerIndex === "number" &&
    !answerChecked &&
    !examQuestionResults[currentIndex]
  ) {
    examDraftSelections[currentIndex] = selectedAnswerIndex;
  }

  syncGlobalSession("paused"); // full snapshot incl. questions
  examSessionEnded = true; // blocks auto-save from overwriting the paused state
  clearTestProgress();

  const prep = getPrepContext();
  hideExamHeader();

  if (qbankReturnUrl) {
    const back = qbankReturnUrl;
    qbankReturnUrl = null;
    window.location.href = back;
    return;
  }
  document.getElementById("test-screen")?.classList.add("d-none");

  if (window.PULSE_SESSIONS_URL) {
    window.location.href = window.PULSE_SESSIONS_URL;
    return;
  }
  if (prep) {
    window.location.href = `/preparation/prep.html?id=${prep.sessionId}`;
    return;
  }

  document.getElementById("test-selection")?.classList.remove("d-none");
  isReviewingStoredMistakes = false;
  currentTest = [];
  currentTestName = "";
  currentIndex = 0;
  score = 0;
  selectedAnswerIndex = null;
  answerChecked = false;
  examQuestionResults = {};
  examDraftSelections = {};
  examFlaggedQuestions = new Set();
  examNotes = {};
  mistakes = [];
  renderTestStats();
}
window.pauseTest = pauseTest;

/* ============================================================
   PROFESSIONAL RESULT POPUP
============================================================ */

function ensureResultStyles() {
  if (document.getElementById("pulse-result-style")) return;
  const st = document.createElement("style");
  st.id = "pulse-result-style";
  st.textContent = `
    #resultModal .modal-dialog { max-width: 440px; }
    #resultModal .pr-card {
      border: none; border-radius: 24px; overflow: hidden;
      font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
      box-shadow: 0 24px 60px rgba(15, 23, 42, .35);
    }
    .pr-head {
      background: linear-gradient(135deg, #1b3a3a 0%, #254848 100%);
      color: #e8f0f0; padding: 1.1rem 1.25rem 4.8rem; text-align: left;
    }
    .pr-brand { font-size: .66rem; font-weight: 800; letter-spacing: .22em; text-transform: uppercase; opacity: .65; }
    .pr-chip { display: inline-flex; align-items: center; gap: .35rem; font-size: .72rem; font-weight: 700;
      padding: .28rem .7rem; border-radius: 999px; margin-top: .6rem; }
    .pr-chip.ok { background: #dcfce7; color: #166534; }
    .pr-chip.part { background: #ffedd5; color: #9a3412; }
    .pr-name { font-size: 1.15rem; font-weight: 800; margin-top: .55rem; line-height: 1.25; word-break: break-word; color: #fff; }
    .pr-meta { display: flex; flex-wrap: wrap; gap: .3rem .9rem; font-size: .76rem; opacity: .8; margin-top: .45rem; }
    .pr-meta i { margin-right: .25rem; }

    .pr-body { background: #fff; padding: 0 1.25rem 1rem; text-align: center; }
    .pr-ring { position: relative; z-index: 2; width: 164px; height: 164px; margin: -4.2rem auto .6rem;
      background: #fff; border-radius: 50%; box-shadow: 0 10px 28px rgba(15, 23, 42, .16); }
    .pr-ring svg { display: block; width: 100%; height: 100%; transform: rotate(-90deg); }
    .pr-ring .trk { fill: none; stroke: #eef2f6; stroke-width: 10; }
    .pr-ring .fg { fill: none; stroke-width: 10; stroke-linecap: round; }
    .pr-pct { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      font-size: 2.5rem; font-weight: 800; color: #0f172a; letter-spacing: -.5px; line-height: 1; }
    .pr-pct small { font-size: 1rem; font-weight: 700; margin-left: 2px; color: #64748b; }

    .pr-grade { font-size: 1.2rem; font-weight: 800; color: #0f172a; margin-top: .2rem; }
    .pr-sub { font-size: .85rem; color: #64748b; margin: .25rem auto 1rem; max-width: 330px; line-height: 1.45; }

    .pr-bar { display: flex; height: 8px; border-radius: 99px; overflow: hidden; background: #e2e8f0; margin-bottom: 1rem; }
    .pr-bar > span { display: block; height: 100%; width: 0; transition: width 1.2s cubic-bezier(.2,.8,.2,1); }
    .pr-bar .b-ok { background: #16a34a; } .pr-bar .b-bad { background: #dc2626; }

    .pr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; text-align: left; }
    .pr-tile { border-radius: 14px; padding: .7rem .85rem; border: 1px solid; }
    .pr-tile .l { font-size: .72rem; font-weight: 700; display: flex; align-items: center; gap: .35rem; }
    .pr-tile .v { font-size: 1.3rem; font-weight: 800; margin-top: .1rem; }
    .pr-tile .v small { font-size: .8rem; font-weight: 700; opacity: .7; }
    .pr-tile.t-ok { background: #f0fdf4; border-color: #bbf7d0; color: #15803d; } .pr-tile.t-ok .v { color: #14532d; }
    .pr-tile.t-bad { background: #fef2f2; border-color: #fecaca; color: #b91c1c; } .pr-tile.t-bad .v { color: #7f1d1d; }
    .pr-tile.t-info { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; } .pr-tile.t-info .v { color: #1e3a8a; }
    .pr-tile.t-none { background: #f8fafc; border-color: #e2e8f0; color: #475569; } .pr-tile.t-none .v { color: #0f172a; }

    .pr-note { display: flex; gap: .55rem; text-align: left; font-size: .8rem; line-height: 1.4;
      border-radius: 12px; padding: .65rem .8rem; margin-top: .6rem; }
    .pr-note i { margin-top: .1rem; }
    .pr-note.n-blue { background: #eff6ff; color: #1e40af; } .pr-note.n-amber { background: #fffbeb; color: #92400e; }

    .pr-foot { background: #fff; padding: .6rem 1.25rem 1.25rem; display: flex; flex-direction: column; gap: .55rem; }
    .pr-btn { appearance: none; border: 1.5px solid transparent; border-radius: 14px; padding: .8rem 1rem;
      font-weight: 700; font-size: .92rem; cursor: pointer; display: inline-flex; align-items: center;
      justify-content: center; gap: .45rem; transition: .15s; font-family: inherit; text-decoration: none; }
    .pr-btn.primary { background: #1b3a3a; color: #fff; box-shadow: 0 6px 16px rgba(27, 58, 58, .28); }
    .pr-btn.primary:hover { background: #254848; }
    .pr-btn.warn { background: #fff7ed; color: #9a3412; border-color: #fed7aa; }
    .pr-btn.warn:hover { background: #ffedd5; }
    .pr-btn.ghost { background: #fff; color: #334155; border-color: #e2e8f0; }
    .pr-btn.ghost:hover { background: #f8fafc; }
    .pr-row { display: flex; gap: .55rem; } .pr-row .pr-btn { flex: 1; padding: .65rem .5rem; font-size: .84rem; }

    @media (max-width: 480px) {
      #resultModal .modal-dialog { margin: .6rem; }
      .pr-ring { width: 144px; height: 144px; margin-top: -3.8rem; }
      .pr-pct { font-size: 2.1rem; }
      .pr-head { padding-bottom: 4.3rem; }
    }`;
  document.head.appendChild(st);
}

function prettyTestName(n) {
  const map = typeof testTitleMap !== "undefined" ? testTitleMap : {};
  if (map[n]) return map[n];
  if (String(n).startsWith("qbank:")) return "QBank · " + String(n).slice(6);
  if (n === "xatolar") return "Xatolar tahlili";
  if (n === "weak-path") return "Zaif yo'l";
  return n || "Test";
}

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getResultHistoryForTest(testName, currentPercent) {
  try {
    const data = JSON.parse(localStorage.getItem("pulsego_data_v1") || "{}");

    const normalize = (value) =>
      String(value || "")
        .trim()
        .toLowerCase();

    const key = normalize(testName);

    const results = (Array.isArray(data.tests) ? data.tests : [])
      .filter((item) => normalize(item.testName) === key)
      .map((item) => ({
        percent: Math.max(0, Math.min(100, Number(item.percent) || 0)),
        date: item.date || null,
        id: item.id,
      }))
      .sort((a, b) => {
        const da = new Date(a.date || Number(a.id) || 0).getTime();
        const db = new Date(b.date || Number(b.id) || 0).getTime();
        return da - db;
      });

    // Identify the current attempt
    const last = results[results.length - 1];

    const lastTime = last
      ? new Date(last.date || Number(last.id) || 0).getTime()
      : 0;

    const isCurrentAlreadySaved =
      last &&
      Number.isFinite(lastTime) &&
      Math.abs(Date.now() - lastTime) < 120000 &&
      Math.abs(last.percent - currentPercent) < 0.001;

    if (isCurrentAlreadySaved) {
      last.current = true;
    } else {
      results.push({
        percent: currentPercent,
        date: new Date().toISOString(),
        current: true,
      });
    }

    return results.slice(-10);
  } catch (error) {
    console.error("Result history error:", error);
    return [{ percent: currentPercent, current: true }];
  }
}
function getResultColor(percent) {
  if (percent >= 80) return "#16a34a";
  if (percent >= 50) return "#ca8a04";
  return "#dc2626";
}

function buildResultTrendChart(history) {
  const W = 560;
  const H = 112;
  const left = 8;
  const right = 552;
  const top = 12;
  const bottom = 88;

  const count = history.length;
  const x = (i) =>
    count === 1 ? W / 2 : left + (i / (count - 1)) * (right - left);

  const y = (value) =>
    bottom - (Math.max(0, Math.min(100, value)) / 100) * (bottom - top);

  const points = history.map((item, i) => ({
    x: x(i),
    y: y(item.percent),
    percent: item.percent,
    current: !!item.current,
  }));

  const grid = [0, 50, 100]
    .map((value) => {
      const yy = y(value);
      return `
      <line x1="${left}" y1="${yy}" x2="${right}" y2="${yy}"
        stroke="currentColor" opacity=".13"
        stroke-dasharray="3 5"/>
      <text x="0" y="${yy + 3}" font-size="9"
        fill="currentColor" opacity=".5">${value}</text>
    `;
    })
    .join("");

  const lines = points
    .slice(1)
    .map((p, i) => {
      const previous = points[i];
      return `
      <line x1="${previous.x}" y1="${previous.y}"
        x2="${p.x}" y2="${p.y}"
        stroke="${getResultColor(p.percent)}"
        stroke-width="${p.current ? 3.5 : 2.2}"
        stroke-linecap="round"/>
    `;
    })
    .join("");

  const dots = points
    .map(
      (p, i) => `
    ${
      p.current
        ? `
      <circle cx="${p.x}" cy="${p.y}" r="8"
        fill="${getResultColor(p.percent)}" opacity=".17"/>
    `
        : ""
    }
    <circle cx="${p.x}" cy="${p.y}"
      r="${p.current ? 4.5 : 3}"
      fill="${getResultColor(p.percent)}"
      stroke="${p.current ? "#ffffff" : "none"}"
      stroke-width="2"/>
  `,
    )
    .join("");

  const current = points[points.length - 1];

  return `
    <div class="pr-chart-wrap">
      <div class="pr-chart-label">
        <span>Last ${count} attempts</span>
        <strong style="color:${getResultColor(current.percent)}">
          ${Math.round(current.percent)}% · Current
        </strong>
      </div>
      <svg class="pr-trend" viewBox="0 0 ${W} ${H}"
        preserveAspectRatio="none" role="img"
        aria-label="Performance trend over the last ${count} attempts">
        ${grid}
        ${lines}
        ${dots}
      </svg>
      <div class="pr-chart-axis">
        <span>Oldest</span>
        <span>Latest attempt</span>
      </div>
    </div>
  `;
}

function ensureCompactResultStyles() {
  if (document.getElementById("prCompactStyles")) return;

  const style = document.createElement("style");
  style.id = "prCompactStyles";

  style.textContent = `
    #resultModal {
      --pr-green: #16a34a;
      --pr-red: #dc2626;
      --pr-yellow: #ca8a04;
    }

    #resultModal .modal-dialog {
      width: calc(100% - 24px);
      max-width: 660px;
      margin: 12px auto;
    }

    #resultModal .pr-card {
      max-height: calc(100dvh - 24px);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      border: 1px solid rgba(128,128,128,.15);
      border-radius: 18px;
    }

    #resultModal .pr-head {
      padding: 15px 22px 10px;
      flex-shrink: 0;
    }

    #resultModal .pr-name {
      font-size: clamp(17px, 3vw, 21px);
      font-weight: 750;
      line-height: 1.25;
    }

    #resultModal .pr-body {
      padding: 10px 22px;
      overflow: hidden;
      flex: 1;
    }

    #resultModal .pr-summary {
      display: grid;
      grid-template-columns: 116px 1fr;
      align-items: center;
      gap: 18px;
      margin-bottom: 12px;
    }

    #resultModal .pr-ring {
      width: 112px;
      height: 112px;
      margin: 0 auto;
    }

    #resultModal .pr-ring svg {
      width: 100%;
      height: 100%;
    }

    #resultModal .pr-metrics {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    #resultModal .pr-metric {
      min-width: 0;
      padding: 9px 11px;
      border: 1px solid rgba(128,128,128,.15);
      border-radius: 11px;
      background: var(--bs-tertiary-bg, #f8fafc);
    }

    #resultModal .pr-metric-label {
      font-size: 11px;
      color: var(--bs-secondary-color);
      display: flex;
      align-items: center;
      gap: 5px;
    }

    #resultModal .pr-metric-value {
      font-size: 21px;
      line-height: 1.3;
      font-weight: 750;
      font-variant-numeric: tabular-nums;
    }

    #resultModal .pr-chart-wrap {
      padding: 11px 13px 7px;
      border: 1px solid rgba(128,128,128,.16);
      border-radius: 12px;
      margin-top: 12px;
    }

    #resultModal .pr-chart-label,
    #resultModal .pr-chart-axis {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 11px;
    }

    #resultModal .pr-chart-label {
      margin-bottom: 7px;
      font-weight: 600;
    }

    #resultModal .pr-chart-axis {
      color: var(--bs-secondary-color);
    }

    #resultModal .pr-trend {
      width: 100%;
      height: 92px;
      display: block;
      overflow: visible;
    }

    #resultModal .pr-foot {
      flex-shrink: 0;
      padding: 10px 22px 15px;
    }

    #resultModal .pr-foot .pr-btn {
      min-height: 40px;
    }

    @media(max-width: 480px) {
      #resultModal .modal-dialog {
        width: calc(100% - 16px);
        margin: 8px auto;
      }

      #resultModal .pr-card {
        max-height: calc(100dvh - 16px);
        border-radius: 14px;
      }

      #resultModal .pr-head {
        padding: 11px 14px 7px;
      }

      #resultModal .pr-body {
        padding: 7px 14px;
      }

      #resultModal .pr-summary {
        grid-template-columns: 92px 1fr;
        gap: 10px;
      }

      #resultModal .pr-ring {
        width: 90px;
        height: 90px;
      }

      #resultModal .pr-metric {
        padding: 7px 8px;
      }

      #resultModal .pr-metric-value {
        font-size: 18px;
      }

      #resultModal .pr-chart-wrap {
        margin-top: 8px;
        padding: 8px 9px 5px;
      }

      #resultModal .pr-trend {
        height: 76px;
      }

      #resultModal .pr-foot {
        padding: 8px 14px 11px;
      }
    }

    @media(max-height: 650px) {
      #resultModal .pr-head {
        padding-top: 7px;
        padding-bottom: 5px;
      }

      #resultModal .pr-body {
        padding-top: 5px;
        padding-bottom: 5px;
      }

      #resultModal .pr-ring {
        width: 82px;
        height: 82px;
      }

      #resultModal .pr-summary {
        grid-template-columns: 86px 1fr;
        margin-bottom: 5px;
      }

      #resultModal .pr-chart-wrap {
        margin-top: 5px;
      }

      #resultModal .pr-trend {
        height: 55px;
      }

      #resultModal .pr-foot {
        padding-top: 5px;
        padding-bottom: 7px;
      }
    }
  `;

  document.head.appendChild(style);
}

function showResultPopup(options = {}) {
  clearInterval(timer);
  hideExamHeader();
  document.getElementById("test-screen")?.classList.add("d-none");

  const stats = getSessionResultStats();
  const unsolvedItems = collectUnsolvedQuestions();
  const isPartial = !!(stats.partial || options.partial);

  if (unsolvedItems.length) {
    saveUnsolvedQuestions(unsolvedItems, {
      testName: currentTestName || "unknown",
      total: stats.total,
    });
  }

  // ---- persist: localStorage first, then ONE Firestore write ----
  try {
    persistSessionMistakesToStore(mistakes || [], currentTestName);
    saveTestResult({
      testName: currentTestName || "unknown",
      total: stats.total,
      correct: stats.correct,
      solved: stats.solved,
      wrong: stats.wrong,
      unsolved: stats.unsolved,
      percent: stats.percent,
      mistakes: mistakes ? mistakes.slice() : [],
      partial: isPartial,
    });
    const prepContext = getPrepContext();
    if (prepContext) {
      recordPrepSessionResult(prepContext.sessionId, prepContext.subjectId, {
        testName: currentTestName || "unknown",
        total: stats.total,
        correct: stats.correct,
        wrong: stats.wrong,
        solved: stats.solved,
        unsolved: stats.unsolved,
        mistakes: mistakes ? mistakes.slice() : [],
        partial: !!stats.partial,
      });
    }

    // Single cloud write (title + user stats + time spent + mark counts)
    const timeSpentSec = Math.max(0, (totalTestTime || 0) - (timeLeft || 0));
    const notesObj = examNotes || {};
    const notesCount = Object.keys(notesObj).filter((k) =>
      String(notesObj[k] || "").trim(),
    ).length;

    writeTestRunToFirestoreOnce({
      id: sessionStartTime ? sessionStartTime.getTime() : Date.now(),
      testName: currentTestName || "unknown",
      testTitle:
        (typeof prettyTestName === "function"
          ? prettyTestName(currentTestName)
          : null) ||
        currentTestName ||
        "unknown",
      mode: getExamSessionMode(),
      status: isPartial ? "stopped" : "completed",
      partial: isPartial,
      total: stats.total,
      solved: stats.solved,
      correct: stats.correct,
      wrong: stats.wrong,
      unsolved: stats.unsolved,
      percent: stats.percent,
      timeSpentSec,
      totalTestTime: totalTestTime || 0,
      flaggedCount: (examFlaggedQuestions && examFlaggedQuestions.size) || 0,
      notesCount,
      mistakesCount: (mistakes || []).length,
      prepSessionId:
        prepContext?.sessionId || window.__prepContext?.sessionId || null,
      prepSubjectId:
        prepContext?.subjectId || window.__prepContext?.subjectId || null,
      startedAt: sessionStartTime ? sessionStartTime.toISOString() : null,
      finishedAt: new Date().toISOString(),
    }).catch((err) => console.error("Firestore run write:", err));
  } catch (e) {
    console.error("Error saving test result:", e);
  }

  examSessionEnded = true;
  syncGlobalSession(isPartial ? "stopped" : "completed");
  clearTestProgress();
  renderTestStats();

  // ---- build popup ----
  ensureResultStyles();
  ensureCompactResultStyles();
  document.getElementById("resultModal")?.remove();

  const pct = stats.percent || 0;
  const ringColor = pct >= 80 ? "#16a34a" : pct >= 50 ? "#ca8a04" : "#dc2626";
  const grade =
    stats.solved === 0
      ? "Test to'xtatildi"
      : isPartial
        ? "Qisman natija"
        : pct >= 90
          ? "Mukammal natija!"
          : pct >= 80
            ? "Ajoyib natija!"
            : pct >= 60
              ? "Yaxshi natija"
              : pct >= 50
                ? "Yomon emas"
                : "Ko'proq mashq kerak";
  const sub =
    stats.solved === 0
      ? "Hali birorta savol yechilmagan."
      : isPartial
        ? `${stats.total} ta savoldan ${stats.solved}`
        : pct >= 80
          ? "Bilimingiz mustahkam — shu tempda davom eting."
          : pct >= 50
            ? "Xatolaringizni ko'rib chiqing — keyingi safar natija yanada yaxshi bo'ladi."
            : "Xatolar ustida ishlang va qayta urinib ko'ring — o'sish albatta bo'ladi.";

  const exam = getExamSessionMode() === "exam";
  const usedSec = Math.max(0, (totalTestTime || 0) - (timeLeft || 0));
  const dateStr = new Date().toLocaleDateString("uz-UZ", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const mCount = (mistakes || []).length;
  const closeLabel = qbankReturnUrl ? "Question Bank'ga qaytish" : "Yopish";

  const okW = stats.total ? (stats.correct / stats.total) * 100 : 0;
  const badW = stats.total ? (stats.wrong / stats.total) * 100 : 0;
  const C = 2 * Math.PI * 68;

  const history = getResultHistoryForTest(currentTestName, pct);

  const trendHTML = buildResultTrendChart(history);

  const modalEl = document.createElement("div");
  modalEl.className = "modal fade";
  modalEl.id = "resultModal";
  modalEl.tabIndex = -1;
  modalEl.setAttribute("aria-hidden", "true");

  const testTitle =
    (typeof prettyTestName === "function"
      ? prettyTestName(currentTestName)
      : null) ||
    currentTestName ||
    "Test natijasi";

  modalEl.innerHTML = `
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content pr-card">

      <div class="pr-head">
        <div class="pr-name">${testTitle || "Test natijasi"}</div>
      </div>

      <div class="pr-body">

        <div class="pr-summary">

          <div class="pr-ring">
            <svg viewBox="0 0 164 164">
              <circle class="trk" cx="82" cy="82" r="68"></circle>
              <circle class="fg" id="prRingFg"
                cx="82" cy="82" r="68"
                stroke="${ringColor}"
                stroke-dasharray="${C}"
                stroke-dashoffset="${C}">
              </circle>
            </svg>
            <div class="pr-pct">
              <span id="prPct">0</span><small>%</small>
            </div>
          </div>

          <div class="pr-metrics">

            <div class="pr-metric">
              <div class="pr-metric-label">
                <i class="bi bi-check-circle-fill text-success"></i>
                Correct
              </div>
              <div class="pr-metric-value text-success"
                data-count="${stats.correct}">0</div>
            </div>

            <div class="pr-metric">
              <div class="pr-metric-label">
                <i class="bi bi-x-circle-fill text-danger"></i>
                Wrong
              </div>
              <div class="pr-metric-value text-danger"
                data-count="${stats.wrong}">0</div>
            </div>

            <div class="pr-metric">
              <div class="pr-metric-label">
                <i class="bi bi-list-check"></i>
                Solved
              </div>
              <div class="pr-metric-value">
                <span data-count="${stats.solved}">0</span>
                <small>/ ${stats.total}</small>
              </div>
            </div>

            <div class="pr-metric">
              <div class="pr-metric-label">
                <i class="bi bi-dash-circle"></i>
                Remaining
              </div>
              <div class="pr-metric-value"
                data-count="${stats.unsolved}">0</div>
            </div>

          </div>
        </div>

        <div class="pr-grade">${grade}</div>
        <div class="pr-sub">${sub}</div>

        ${trendHTML}

        ${
          stats.unsolved > 0
            ? `<div class="pr-note n-blue">
                <i class="bi bi-info-circle-fill"></i>
                <span>${stats.unsolved} unanswered questions saved.</span>
              </div>`
            : ""
        }

        ${
          mCount > 0
            ? `<div class="pr-note n-amber">
                <i class="bi bi-bookmark-star-fill"></i>
                <span>${mCount} mistakes saved for review.</span>
              </div>`
            : ""
        }

      </div>

      <div class="pr-foot">
        <button type="button" class="pr-btn primary" id="prClose">
          <i class="bi bi-arrow-left-circle"></i>${closeLabel}
        </button>

        ${
          mCount > 0
            ? `
          <button type="button" class="pr-btn warn" id="prReview">
            <i class="bi bi-arrow-repeat"></i>
            Xatolarni qayta yechish (${mCount})
          </button>
        `
            : ""
        }

        <div class="pr-row">
          <button type="button" class="pr-btn ghost" id="prShare">
            <i class="bi bi-telegram"></i>Ulashish
          </button>

          ${
            !isPartial && stats.solved > 0
              ? `
            <button type="button" class="pr-btn ghost" id="prCert">
              <i class="bi bi-award"></i>Sertifikat
            </button>
          `
              : ""
          }

          ${
            window.PULSE_SESSIONS_URL
              ? `
            <a class="pr-btn ghost" href="${window.PULSE_SESSIONS_URL}">
              <i class="bi bi-clock-history"></i>Sessiyalar
            </a>
          `
              : ""
          }
        </div>
      </div>

    </div>
  </div>
`;

  document.body.appendChild(modalEl);

  const modal = new bootstrap.Modal(modalEl, {
    backdrop: "static",
    keyboard: false,
  });
  const on = (id, fn) =>
    modalEl.querySelector("#" + id)?.addEventListener("click", fn);
  on("prClose", () => closeResult());
  on("prReview", () => {
    modal.hide();
    setTimeout(reviewMistakes, 250);
  });
  on("prShare", () => shareResult());
  on("prCert", () => generateCertificate());
  modalEl.addEventListener("hidden.bs.modal", () => modalEl.remove());

  let started = false;
  const go = () => {
    if (started) return;
    started = true;
    animateResultPopup(modalEl, pct, C);
  };
  modalEl.addEventListener("shown.bs.modal", go);
  setTimeout(go, 500);
  modal.show();
}

function animateResultPopup(root, targetPct, C) {
  const ring = root.querySelector("#prRingFg");
  const pctEl = root.querySelector("#prPct");
  const counters = root.querySelectorAll("[data-count]");
  requestAnimationFrame(() => {
    root
      .querySelectorAll(".pr-bar > span")
      .forEach((s) => (s.style.width = s.dataset.w + "%"));
  });
  const dur = 1400;
  let t0 = null;
  function frame(ts) {
    if (!t0) t0 = ts;
    const p = Math.min((ts - t0) / dur, 1);
    const e = 1 - Math.pow(1 - p, 3);
    const cur = Math.round(e * targetPct);
    if (ring) ring.style.strokeDashoffset = C - (cur / 100) * C;
    if (pctEl) pctEl.textContent = cur;
    counters.forEach(
      (el) => (el.textContent = Math.round(e * Number(el.dataset.count))),
    );
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function startResultAnimation(stats) {
  const {
    percent: targetPercent = 0,
    correct = 0,
    total = 0,
    solved = 0,
    wrong = 0,
    unsolved = 0,
    partial = false,
  } = stats || {};

  const circle = document.querySelector(".progress-ring__circle");
  const percentText = document.getElementById("percent-text");
  const resultText = document.getElementById("final-score");

  // Ensure a professional stats block exists
  let statsBox = document.getElementById("result-stats-box");
  if (!statsBox && resultText?.parentElement) {
    statsBox = document.createElement("div");
    statsBox.id = "result-stats-box";
    resultText.parentElement.insertBefore(statsBox, resultText.nextSibling);
  } else if (!statsBox && percentText?.parentElement) {
    statsBox = document.createElement("div");
    statsBox.id = "result-stats-box";
    percentText.parentElement.parentElement?.appendChild(statsBox);
  }

  if (statsBox) {
    statsBox.innerHTML = `
      <div style="margin-top:1rem;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0.6rem;text-align:left;max-width:320px;margin-left:auto;margin-right:auto;">
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:0.65rem 0.75rem;">
          <div style="font-size:0.75rem;color:#15803d;font-weight:600;">To'g'ri</div>
          <div style="font-size:1.15rem;font-weight:800;color:#14532d;">${correct}</div>
        </div>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:0.65rem 0.75rem;">
          <div style="font-size:0.75rem;color:#b91c1c;font-weight:600;">Xato</div>
          <div style="font-size:1.15rem;font-weight:800;color:#7f1d1d;">${wrong}</div>
        </div>
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:0.65rem 0.75rem;">
          <div style="font-size:0.75rem;color:#1d4ed8;font-weight:600;">Yechilgan</div>
          <div style="font-size:1.15rem;font-weight:800;color:#1e3a8a;">${solved} / ${total}</div>
        </div>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:0.65rem 0.75rem;">
          <div style="font-size:0.75rem;color:#475569;font-weight:600;">Yechilmagan</div>
          <div style="font-size:1.15rem;font-weight:800;color:#0f172a;">${unsolved}</div>
        </div>
      </div>
      <p style="margin:0.85rem 0 0;font-size:0.85rem;color:#64748b;">
        Aniqlik (yechilganlar ichida): <strong style="color:#0f172a;">${targetPercent}%</strong>
        ${partial ? " · Qisman yakunlangan" : ""}
      </p>
      ${
        unsolved > 0
          ? `<p style="margin:0.35rem 0 0;font-size:0.8rem;color:#0369a1;">Yechilmagan savollar saqlandi — keyinroq davom ettirish mumkin.</p>`
          : ""
      }
    `;
  }

  if (!circle || !percentText) {
    if (resultText) {
      resultText.innerHTML = `<div class="tg-final-result">${correct} to'g'ri · ${solved} yechilgan</div>`;
    }
    return;
  }

  // Force percent dead-center in the ring (overrides conflicting page CSS)
  const visual = percentText.closest(".tg-circle-wrapper, .tg-result-visual");
  const center = percentText.closest(".tg-percent-center");
  if (visual) {
    visual.style.position = "relative";
    visual.style.width = "160px";
    visual.style.height = "160px";
    visual.style.marginLeft = "auto";
    visual.style.marginRight = "auto";
  }
  if (center) {
    center.style.position = "absolute";
    center.style.inset = "0";
    center.style.top = "0";
    center.style.left = "0";
    center.style.transform = "none";
    center.style.display = "flex";
    center.style.alignItems = "center";
    center.style.justifyContent = "center";
  }

  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  circle.style.strokeDasharray = circumference;
  circle.style.strokeDashoffset = circumference;

  // Color ring by performance
  if (targetPercent >= 80) circle.style.stroke = "#16a34a";
  else if (targetPercent >= 50) circle.style.stroke = "#ca8a04";
  else circle.style.stroke = "#dc2626";

  let start = null;
  const duration = 2200;

  function animate(timestamp) {
    if (!start) start = timestamp;
    const progress = Math.min((timestamp - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const currentPercent = Math.floor(eased * targetPercent);
    const offset = circumference - (currentPercent / 100) * circumference;
    circle.style.strokeDashoffset = offset;
    percentText.innerText = currentPercent;

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else if (resultText) {
      resultText.innerHTML = `<div class="tg-final-result">${correct} to'g'ri / ${solved} yechilgan</div>`;
    }
  }
  requestAnimationFrame(animate);
}

function closeResult() {
  ["pulseResultModal", "resultModal"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) bootstrap.Modal.getInstance(el)?.hide();
  });
  isReviewingStoredMistakes = false;
  examSessionEnded = true;
  clearTestProgress();

  const prepContext = getPrepContext();
  if (prepContext) {
    window.location.href = `/preparation/prep.html?id=${prepContext.sessionId}`;
    return;
  }

  if (qbankReturnUrl) {
    const back = qbankReturnUrl;
    qbankReturnUrl = null;
    window.location.href = back; // back to Question Bank
    return;
  }

  document.getElementById("test-screen")?.classList.add("d-none");
  document.getElementById("test-selection")?.classList.remove("d-none");
  renderTestStats();

  currentTest = [];
  currentTestName = "";
  currentIndex = 0;
  score = 0;
  selectedAnswerIndex = null;
  answerChecked = false;
  examQuestionResults = {};
  examDraftSelections = {};
  examFlaggedQuestions = new Set();
  examNotes = {};
  mistakes = [];
  clearInterval(timer);

  hideExamHeader();
}

window.closeResult = closeResult;

function shareResult() {
  const name = currentTestName || "";
  const title =
    (window.testTitleMap && window.testTitleMap[name]) || name || "Test";

  // https://pulseimi.qzz.io/current/path?test=umurtqaPogonasi21
  const shareUrl = new URL(window.location.origin + window.location.pathname);
  if (name) shareUrl.searchParams.set("test", name);

  const stats =
    typeof getSessionResultStats === "function"
      ? getSessionResultStats()
      : { correct: score, total: currentTest?.length || 0, percent: 0 };

  const text =
    `Pulse Medical — ${title}\n` +
    `Natija: ${stats.correct || score} / ${stats.total || currentTest?.length || 0}` +
    (stats.percent != null ? ` (${stats.percent}%)` : "") +
    `\n\n${shareUrl.toString()}`;

  const tg = `https://t.me/share/url?url=${encodeURIComponent(shareUrl.toString())}&text=${encodeURIComponent(text)}`;

  // Prefer Web Share API on mobile
  if (navigator.share) {
    navigator
      .share({ title: `Pulse — ${title}`, text, url: shareUrl.toString() })
      .catch(() => window.open(tg, "_blank"));
  } else {
    window.open(tg, "_blank");
  }
}
/* ============================================================
   START TEST
============================================================ */

async function startTest(testName) {
  initPrepContext();
  isReviewingStoredMistakes = false;
  examSessionEnded = false;
  // Mode from ?mode=exam|study (or saved preference)
  examSessionMode = resolveSessionMode();
  setExamSessionMode(examSessionMode, { updateUrl: true });
  window.Data?.smartSync?.();

  if (window.showAdModal) {
    await window.showAdModal();
  }

  const availableTests = window.tests || {};
  const resolvedTestName = resolveTestKey(testName, availableTests);
  const selectedTest = availableTests[resolvedTestName];
  console.log("🔑 Test key resolve:", {
    requested: testName,
    resolved: resolvedTestName,
  });

  if (
    selectedTest &&
    typeof selectedTest === "object" &&
    selectedTest.pro === true
  ) {
    const allowed = await checkProAccess();
    if (!allowed) return;

    try {
      const testRef = doc(db, "testSets", "anatomy_tests");
      const snapshot = await getDoc(testRef);
      if (!snapshot.exists()) return;

      const firestoreData = snapshot.data();
      const firestoreTest = firestoreData?.[resolvedTestName];
      if (!firestoreTest) return;

      let convertedTest = null;
      if (Array.isArray(firestoreTest)) convertedTest = firestoreTest;
      else if (Array.isArray(firestoreTest.questions))
        convertedTest = firestoreTest.questions;
      else if (Array.isArray(firestoreTest.data))
        convertedTest = firestoreTest.data;

      if (!convertedTest) return;
      currentTest = getRandomTest(convertedTest);
    } catch (error) {
      console.error("PRO test error:", error);
      return;
    }
  } else {
    let bank = [];
    if (Array.isArray(selectedTest)) bank = selectedTest;
    else if (selectedTest && Array.isArray(selectedTest.questions))
      bank = selectedTest.questions;
    else if (selectedTest && Array.isArray(selectedTest.data))
      bank = selectedTest.data;
    currentTest = getRandomTest(bank);
  }

  // Re-copy img/photo from window.tests if mapping lost them
  currentTest = reattachMediaFromBank(resolvedTestName, currentTest);

  currentTestName = resolvedTestName;
  currentIndex = 0;
  score = 0;
  mistakes = [];
  answerChecked = false;
  selectedAnswerIndex = null;
  examQuestionResults = {};
  examDraftSelections = {};
  examFlaggedQuestions = new Set();
  examNotes = {};
  examFontScale = 1;
  document.documentElement.style.setProperty("--exam-font-scale", "1");

  // UMUMIY TIMER: har bir savolga 3 daqiqa
  totalTestTime = Math.max(currentTest.length * 180, 60);
  sessionStartTime = new Date();
  syncGlobalSession("running"); // register the run immediately
  timeLeft = totalTestTime;

  // Progress dan davom ettirish
  const saved = loadTestProgress(resolvedTestName);
  const autoStartMode = getAutoStartMode(); // Check query params
  let shouldContinue = false;
  const savedAnsweredCount = saved
    ? Object.keys(saved.examQuestionResults || {}).length
    : 0;
  const savedDraftCount = saved
    ? Object.keys(saved.examDraftSelections || {}).length
    : 0;
  const hasSavedResumeData =
    !!saved &&
    ((saved.currentIndex || 0) > 0 ||
      savedAnsweredCount > 0 ||
      savedDraftCount > 0 ||
      saved.hasStarted === true) &&
    (saved.currentIndex || 0) < currentTest.length;

  console.log("=== START TEST ===", {
    testName,
    resolvedTestName,
    saved,
    autoStartMode,
    savedAnsweredCount,
    savedDraftCount,
    hasSavedResumeData,
  });
  console.log("📊 Test info: currentTest.length =", currentTest.length);

  if (autoStartMode === null) {
    // No query param - show modal and wait for user decision
    if (hasSavedResumeData) {
      console.log(
        "✅ Progress found - saved.currentIndex=",
        saved.currentIndex,
        "total=",
        currentTest.length,
      );
      console.log("🎯 Showing modal with continue option");
      const modalResult = await showTestStartModal(
        resolvedTestName,
        currentTest.length,
      );

      console.log("👤 Modal result - action:", modalResult.action);

      // User closed the modal → do nothing
      if (modalResult.action === "cancel") {
        return;
      }

      shouldContinue = modalResult.action === "continue";
    } else {
      // No previous progress, just show info modal
      console.log("ℹ️  No progress found, showing start modal");

      const modalResult = await showTestStartModal(
        resolvedTestName,
        currentTest.length,
      );

      console.log("👤 Modal result - action:", modalResult.action);

      // User closed the modal → do nothing
      if (modalResult.action === "cancel") {
        return;
      }

      shouldContinue = false;
    }
  } else {
    // Query param set - use it directly
    shouldContinue = autoStartMode && hasSavedResumeData;
    console.log("⚙️  Auto-start mode:", { autoStartMode, shouldContinue });
  }

  // Apply the decision
  if (shouldContinue && saved) {
    // DAVOM ETISH - resume from last position
    console.log(
      "▶️  RESUMING from question",
      saved.currentIndex + 1,
      "of",
      currentTest.length,
    );
    currentIndex = saved.currentIndex;
    score = saved.score || 0;
    mistakes = saved.mistakes || [];
    timeLeft = saved.timeLeft > 0 ? saved.timeLeft : totalTestTime;
    // Restore per-question status (lock + navigator colors)
    examQuestionResults =
      saved.examQuestionResults && typeof saved.examQuestionResults === "object"
        ? { ...saved.examQuestionResults }
        : {};
    examDraftSelections =
      saved.examDraftSelections && typeof saved.examDraftSelections === "object"
        ? { ...saved.examDraftSelections }
        : {};
    examFlaggedQuestions = new Set(
      Array.isArray(saved.examFlagged) ? saved.examFlagged : [],
    );
    examNotes =
      saved.examNotes && typeof saved.examNotes === "object"
        ? { ...saved.examNotes }
        : {};
    // If landing on already-answered question, mark checked
    if (examQuestionResults[currentIndex]) {
      answerChecked = true;
      selectedAnswerIndex = examQuestionResults[currentIndex].selected ?? null;
      console.log(
        "🔒 Current question already answered - marking as checked, selected index:",
        selectedAnswerIndex,
      );
    } else if (typeof examDraftSelections[currentIndex] === "number") {
      answerChecked = false;
      selectedAnswerIndex = examDraftSelections[currentIndex];
      console.log(
        "📝 Current question has draft selection - restoring selected index:",
        selectedAnswerIndex,
      );
    }
    console.log(
      "📈 Restored state: score=",
      score,
      "mistakes=",
      mistakes.length,
      "answeredQuestions=",
      Object.keys(examQuestionResults).length,
    );
  } else {
    // YANGIDAN BOSHLASH - start fresh
    console.log("🔄 FRESH START - clearing progress");
    clearTestProgress();
  }

  hydrateGlobalMarks();

  const selection = document.getElementById("test-selection");
  const screen = document.getElementById("test-screen");
  const result = document.getElementById("result");

  if (selection) selection.classList.add("d-none");
  if (screen) screen.classList.remove("d-none");
  if (result) result.classList.add("d-none");

  const title = document.getElementById("test-title");
  const question = document.getElementById("question-container");

  if (!title || !question) {
    console.error("Test screen elementlari topilmadi");
    return;
  }

  showQuestion();
  startCaseTimer();
  saveTestProgress();
}

window.startTest = startTest;

/** Continue a paused session from the ledger */
async function resumePausedSession(id) {
  const s = readGlobalSessions().find((x) => String(x.id) === String(id));
  if (
    !s ||
    s.status !== "paused" ||
    !Array.isArray(s.questions) ||
    !s.questions.length
  ) {
    alert("Pauzadagi sessiya topilmadi.");
    return false;
  }

  isReviewingStoredMistakes = false;
  examSessionEnded = false;
  examSessionMode = normalizeSessionMode(s.mode) || "study";
  setExamSessionMode(examSessionMode, { updateUrl: false });

  currentTest = s.questions;
  currentTestName = s.testName || "unknown";
  currentIndex = Math.min(
    Math.max(s.currentIndex || 0, 0),
    currentTest.length - 1,
  );
  score = s.score || 0;
  mistakes = Array.isArray(s.mistakes) ? s.mistakes.slice() : [];
  examQuestionResults = { ...(s.questionResults || {}) };
  examDraftSelections = { ...(s.draftSelections || {}) };
  examFlaggedQuestions = new Set(Array.isArray(s.flagged) ? s.flagged : []);
  examNotes = { ...(s.notes || {}) };
  examFontScale = 1;
  document.documentElement.style.setProperty("--exam-font-scale", "1");

  totalTestTime = s.totalTestTime || Math.max(currentTest.length * 180, 60);
  timeLeft = s.timeLeft > 0 ? s.timeLeft : totalTestTime;
  sessionStartTime = new Date(Number(s.id));
  qbankReturnUrl = s.returnTo || null; // same id → same ledger entry gets updated
  if (s.prepContext) window.__prepContext = s.prepContext;

  const r = examQuestionResults[currentIndex];
  answerChecked = !!r;
  selectedAnswerIndex = r
    ? (r.selected ?? null)
    : typeof examDraftSelections[currentIndex] === "number"
      ? examDraftSelections[currentIndex]
      : null;

  // so a page refresh doesn't resume again
  try {
    const u = new URL(window.location.href);
    u.searchParams.delete("resume");
    history.replaceState({}, "", u.toString());
  } catch (e) {}

  document.getElementById("test-selection")?.classList.add("d-none");
  document.getElementById("test-screen")?.classList.remove("d-none");
  document.getElementById("result")?.classList.add("d-none");

  syncGlobalSession("running");
  showQuestion();
  startCaseTimer();
  saveTestProgress();
  return true;
}
window.resumePausedSession = resumePausedSession;

/** Start a test built by QBank (sessionStorage pending selection) */

/** Start a test built by QBank (sessionStorage pending selection) */
async function startQBankTest() {
  const key = window.QBank?.config?.PENDING_KEY || "pulsego_qbank_pending";
  const raw = sessionStorage.getItem(key);
  if (!raw || !window.QBank?.buildTest) return false;
  sessionStorage.removeItem(key);

  let sel;
  try {
    sel = JSON.parse(raw);
  } catch (e) {
    console.error("Invalid pending QBank selection", e);
    return false;
  }

  qbankReturnUrl = sel.returnTo || null;
  if (!qbankReturnUrl && document.referrer) {
    try {
      const r = new URL(document.referrer);
      if (r.origin === location.origin) qbankReturnUrl = r.pathname + r.search;
    } catch (e) {}
  }

  const built = await QBank.buildTest(sel);

  if (!built || !Array.isArray(built.questions) || !built.questions.length) {
    alert("Tanlangan filterda savol topilmadi.");
    return false;
  }

  isReviewingStoredMistakes = false;
  examSessionEnded = false;
  examSessionMode = resolveSessionMode();
  setExamSessionMode(examSessionMode, { updateUrl: true });

  currentTest = getRandomTest(built.questions);
  if (!Array.isArray(currentTest) || !currentTest.length) {
    alert("Tanlangan filterda savol topilmadi.");
    return false;
  }

  currentTestName = built.testName || "qbank";
  currentIndex = 0;
  score = 0;
  mistakes = [];
  answerChecked = false;
  selectedAnswerIndex = null;
  examQuestionResults = {};
  examDraftSelections = {};
  examFlaggedQuestions = new Set();
  examNotes = {};
  examFontScale = 1;
  document.documentElement.style.setProperty("--exam-font-scale", "1");

  totalTestTime = Math.max(currentTest.length * 180, 60);
  sessionStartTime = new Date();
  timeLeft = totalTestTime;
  syncGlobalSession("running");
  clearTestProgress();

  document.getElementById("test-selection")?.classList.add("d-none");
  document.getElementById("test-screen")?.classList.remove("d-none");
  document.getElementById("result")?.classList.add("d-none");

  showQuestion();
  startCaseTimer();
  saveTestProgress();
  return true;
}

window.startQBankTest = startQBankTest;
hydrateGlobalMarks();

/**
 * Build a short path from weakest tests among given ids (or all known results).
 * Unique tutor-style entry: one tap → practice what hurts.
 */
function startWeakPath(testIds = null, maxQuestions = 15) {
  const ids =
    Array.isArray(testIds) && testIds.length
      ? testIds
      : Object.keys(window.tests || {});

  const results = getUnifiedTestResults();
  const byTest = {};
  results.forEach((e) => {
    const name = e.testName;
    if (!ids.includes(name)) return;
    if (!byTest[name])
      byTest[name] = { correct: 0, solved: 0, lastPercent: 100 };
    const solved =
      e.solved != null ? e.solved : (e.correct || 0) + (e.wrong || 0);
    byTest[name].correct += e.correct || 0;
    byTest[name].solved += solved;
    const pct =
      e.percent != null
        ? e.percent
        : solved
          ? Math.round(((e.correct || 0) / solved) * 100)
          : 100;
    byTest[name].lastPercent = Math.min(byTest[name].lastPercent, pct);
  });

  // Rank weakest first; unattempted get mild priority after weak
  const ranked = ids
    .map((name) => {
      const st = byTest[name];
      if (!st) return { name, score: 40, unattempted: true }; // unattempted middle priority
      const avg = st.solved
        ? Math.round((st.correct / st.solved) * 100)
        : st.lastPercent;
      return { name, score: avg, unattempted: false };
    })
    .sort((a, b) => a.score - b.score);

  const pool = [];
  for (const item of ranked) {
    const bank = window.tests?.[item.name];
    if (!Array.isArray(bank) || !bank.length) continue;
    // Prefer full bank questions (already shuffled sets ok)
    bank.forEach((q) => {
      pool.push({
        q: q.q,
        photo: q.photo || null,
        img: q.img || null,
        a: q.a,
        correct: q.correct,
        explanation: q.explanation || null,
        uz: q.uz || null,
        _fromTest: item.name,
      });
    });
    if (pool.length >= maxQuestions * 2) break;
  }

  if (!pool.length) {
    alert("Zaif yo'l uchun savol topilmadi. Avval kamida 1 ta test ishlang.");
    return;
  }

  // Shuffle and cut
  const selected = shuffle(pool).slice(0, Math.min(maxQuestions, pool.length));

  currentTest = selected;
  currentTestName = "weak-path";
  currentIndex = 0;
  score = 0;
  mistakes = [];
  answerChecked = false;
  selectedAnswerIndex = null;
  examQuestionResults = {};
  examFlaggedQuestions = new Set();
  examNotes = {};
  examFontScale = 1;
  document.documentElement.style.setProperty("--exam-font-scale", "1");
  totalTestTime = Math.max(currentTest.length * 180, 60);
  timeLeft = totalTestTime;
  examSessionEnded = false;
  clearTestProgress();

  document.getElementById("test-selection")?.classList.add("d-none");
  document.getElementById("test-screen")?.classList.remove("d-none");
  document.getElementById("result")?.classList.add("d-none");

  showQuestion();
  startCaseTimer();
}

window.startWeakPath = startWeakPath;

function reviewMistakes() {
  if (!mistakes || !mistakes.length) {
    alert("Xatolar yo'q — ajoyib natija!");
    return;
  }
  const items = mistakes.map((m) => ({
    q: m.q,
    photo: m.photo || null,
    img: m.img || null,
    a: m.a || [],
    correct: m.correct,
    explanation: m.explanation || null,
    uz: m.uz || null,
  }));
  const base = currentTestName || "test";

  currentTest = items;
  currentTestName = base.endsWith(" (xatolar)") ? base : base + " (xatolar)";
  currentIndex = 0;
  score = 0;
  mistakes = [];
  answerChecked = false;
  selectedAnswerIndex = null;
  examQuestionResults = {};
  examDraftSelections = {};
  examFlaggedQuestions = new Set();
  examNotes = {};
  isReviewingStoredMistakes = false;
  examSessionEnded = false;

  totalTestTime = Math.max(currentTest.length * 180, 60);
  timeLeft = totalTestTime;
  sessionStartTime = new Date();
  hydrateGlobalMarks();

  ["pulseResultModal", "resultModal"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) bootstrap.Modal.getInstance(el)?.hide();
  });
  document.getElementById("test-screen")?.classList.remove("d-none");

  syncGlobalSession("running");
  showQuestion();
  startCaseTimer();
  saveTestProgress();
}

// ============================================================
// COMMON MODALS
// ============================================================

function getTestShareUrl(testName) {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set("test", testName || currentTestName || "");
  return url.toString();
}

async function shareTestLink(testName = currentTestName) {
  const link = getTestShareUrl(testName);

  try {
    await navigator.clipboard.writeText(link);
    showToast("Test link copied!");
  } catch (error) {
    // Fallback for browsers that block clipboard access
    const input = document.createElement("textarea");
    input.value = link;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
    showToast("Test link copied!");
  }
}

fetch("/assets/modals/casesmodal.html")
  .then((r) => r.text())
  .then((html) => {
    const el = document.getElementById("common-modals");
    if (el) el.innerHTML = html;
    setTimeout(() => initAutoTest(), 0);
  });

async function initAutoTest() {
  loadDataScript(async () => {
    await waitForModal();
    try {
      if (window.Data?.ensureUser) await Data.ensureUser();
    } catch (e) {
      console.error(e);
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("qbank") === "1") {
      await startQBankTest();
      return;
    }

    const resumeId = params.get("resume");
    if (resumeId) {
      await resumePausedSession(resumeId);
      return;
    }
    // ... existing test / prepTest logic
    // "block1?uz" (second ?) is tolerated: the language flag is stripped from the name
    const testName = (params.get("test") || "").split("?")[0] || null;
    const prepTest = (params.get("prepTest") || "").split("?")[0] || null;
    const isQBank = params.get("qbank") === "1";

    if (isQBank) {
      // Ensure QBank is on the page (script tag or dynamic load)
      if (!window.QBank) {
        await loadScriptOnce("/1sem/globalqbank.js"); // ← your real path
      }
      await startQBankTest();
    } else if (testName && window.tests?.[testName]) {
      startTest(testName);
    } else if (prepTest && window.tests?.[prepTest]) {
      startTest(prepTest);
    }
  });
}

function waitForModal() {
  return new Promise((resolve) => {
    const check = () => {
      const modal = document.getElementById("userModal");
      const form = document.getElementById("pg-form");
      if (modal && form) return resolve(true);
      setTimeout(check, 20);
    };
    check();
  });
}

async function maybeShowFeedback() {
  if (!window.Data) return;
  const user = Data.getUser();
  if (!user) return;
  if (Data.hasSubmittedFeedback()) return;
  const results = Data.getResults();
  if (results.length < 1) return;
  const modalEl = document.getElementById("feedbackModal");
  if (!modalEl) return;
  new bootstrap.Modal(modalEl).show();
}

function openSidebar() {
  document.getElementById("sidebar")?.classList.add("open");
  document.getElementById("sidebarOverlay")?.classList.add("show");
  document.body.style.overflow = "hidden";
}

function closeSidebar() {
  document.getElementById("sidebar")?.classList.remove("open");
  document.getElementById("sidebarOverlay")?.classList.remove("show");
  document.body.style.overflow = "";
}

window.addEventListener("DOMContentLoaded", () => {
  console.log("DOM ready");
  examSessionMode = resolveSessionMode();
  document.body.classList.toggle(
    "pulse-exam-strict",
    examSessionMode === "exam",
  );
  document.body.classList.toggle(
    "pulse-study-mode",
    examSessionMode === "study",
  );
  initTestStats();
  initPrepContext();
  initTestStartModal(); // Initialize test start modal system
  initTestNotesDisplay(); // Initialize test notes display system
  showPrepBanner();

  // DEBUG: Make progress functions globally accessible
  window.saveTestProgress = saveTestProgress;
  window.loadTestProgress = loadTestProgress;
  window.clearTestProgress = clearTestProgress;

  // DEBUG: Make test state accessible for console diagnostics
  Object.defineProperty(window, "DEBUG_testState", {
    get: () => ({
      currentTestName,
      currentIndex,
      score,
      total: currentTest?.length,
      mistakesCount: mistakes.length,
      questionsAnswered: Object.keys(examQuestionResults).length,
    }),
  });

  console.log("✅ Debug functions available:");
  console.log("   - window.DEBUG_testState (current test state)");
  console.log("   - window.saveTestProgress() (manual save)");
  console.log("   - window.loadTestProgress(testName) (load progress)");
  console.log("   - window.clearTestProgress() (clear progress)");

  window.addEventListener("beforeunload", () =>
    saveProgressOnPageLeave("beforeunload"),
  );
  window.addEventListener("pagehide", () =>
    saveProgressOnPageLeave("pagehide"),
  );
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      saveProgressOnPageLeave("visibilitychange:hidden");
    }
  });

  setTimeout(() => {
    const form = document.getElementById("feedbackForm");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const liked = document.getElementById("fb-liked")?.value;
      const advantages = document
        .getElementById("fb-advantages")
        ?.value?.trim();
      const disadvantages = document
        .getElementById("fb-disadvantages")
        ?.value?.trim();

      if (!liked || !advantages || !disadvantages) {
        alert("Barcha maydonlarni to'ldiring!");
        return;
      }

      try {
        await Data.submitFeedback({
          liked,
          advantages,
          disadvantages,
          createdAt: new Date().toISOString(),
        });
        const modal = bootstrap.Modal.getInstance(
          document.getElementById("feedbackModal"),
        );
        modal?.hide();
        form.reset();
        alert("Rahmat");
      } catch (err) {
        console.error("submit error:", err);
      }
    });
  }, 300);
});

window.closeResult = closeResult;
window.reviewMistakes = reviewMistakes;
window.generateCertificate = generateCertificate;
window.shareResult = shareResult;
window.nextQuestion = nextQuestion;
window.previousQuestion = previousQuestion;
window.toggleExamFlag = toggleExamFlag;
window.toggleExamTimerPause = toggleExamTimerPause;
window.openExamNavigator = openExamNavigator;
window.openExamNotes = openExamNotes;
window.openExamSettings = openExamSettings;
window.openExamLabHelper = openExamLabHelper;
window.cycleExamFontSize = cycleExamFontSize;
window.selectAnswer = selectAnswer;
window.checkCurrentAnswer = checkCurrentAnswer;
window.stopTest = stopTest;
window.startTest = startTest;
window.startWeakPath = startWeakPath;
window.getUnifiedTestResults = getUnifiedTestResults;
window.openXatolarModal = openXatolarModal;
window.downloadXatolar = downloadXatolar;
window.startXatolarReview = startXatolarReview;
window.openGroupMistakes = openGroupMistakes;
window.viewMistake = viewMistake;
window.viewQuestion = viewQuestion;
window.showExamHeader = showExamHeader;
window.hideExamHeader = hideExamHeader;
window.setExamSessionMode = setExamSessionMode;
window.getExamSessionMode = getExamSessionMode;
window.isExamStrictMode = isExamStrictMode;
window.getPulseTestDebug = function () {
  const q = currentTest[currentIndex];
  const name = currentTestName;
  const bank = window.tests?.[name];
  let bankImg = null;
  let bankKeys = null;
  if (Array.isArray(bank) && q?.q) {
    const src = bank.find(
      (x) => x && String(x.q).trim() === String(q.q).trim(),
    );
    if (src) {
      bankImg = pickExplanationImg(src);
      bankKeys = Object.keys(src);
    }
  }
  return {
    mode: getExamSessionMode(),
    answerChecked,
    index: currentIndex,
    total: currentTest.length,
    testName: name,
    photo: q?.photo || null,
    img: q?.img || null,
    bankImg,
    bankKeys,
    hasExplanation: !!(q?.explanation && String(q.explanation).trim()),
    questionPreview: (q?.q || "").slice(0, 80),
  };
};
Object.defineProperty(window, "currentTest", {
  get() {
    return currentTest;
  },
  configurable: true,
});
Object.defineProperty(window, "currentIndex", {
  get() {
    return currentIndex;
  },
  configurable: true,
});
Object.defineProperty(window, "answerChecked", {
  get() {
    return answerChecked;
  },
  configurable: true,
});

/* ============================================================================
   UWORLD-STYLE UI — PASTE THIS AT THE VERY END OF YOUR TEST SCRIPT FILE
   (must stay in the same file/module so it can reuse your existing logic)
============================================================================ */
(function UWorldUI() {
  "use strict";

  /* ---------------- lazy singletons ---------------- */
  let __uwBuilt = false;
  let __uwStylesDone = false;
  let __splitObs = null;
  let __splitApplying = false;

  const UW_SET_KEY = "pulsego_uw_settings_v2";
  const uwSet = Object.assign(
    {
      fontScale: 1,
      fontWeight: 500,
      theme: "light",
      split: true,
      showUnsubmitted: true,
      showTimer: true,
      stopOnBlur: false,
      lineWidth: 100,
      textAlign: "left",
      imgAlign: "center",
      sidebarSpace: true,
      sidebarAuto: true,
      sidebarHover: false,
      highlightColor: "#fde047",
    },
    (() => {
      try {
        return JSON.parse(localStorage.getItem(UW_SET_KEY) || "{}");
      } catch (e) {
        return {};
      }
    })(),
  );
  const saveUwSet = () => {
    try {
      localStorage.setItem(UW_SET_KEY, JSON.stringify(uwSet));
    } catch (e) {}
  };

  const $ = (id) => document.getElementById(id);

  function uwToast(msg) {
    let t = $("uwToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "uwToast";
      t.style.cssText =
        "position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:20000;" +
        "background:#1f2937;color:#fff;padding:9px 18px;border-radius:999px;font-size:13px;" +
        "font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.3);opacity:0;transition:opacity .2s;pointer-events:none;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t.__h);
    t.__h = setTimeout(() => (t.style.opacity = "0"), 1800);
  }

  /* ---------------- CSS ---------------- */
  function injectUWStyles() {
    // v3: always replace stylesheet so layout fixes apply after deploy
    const old =
      document.getElementById("uw-ui-style") ||
      document.getElementById("uw-ui-style-v4");
    if (old) old.remove();
    __uwStylesDone = true;
    const st = document.createElement("style");
    st.id = "uw-ui-style-v4";
    st.textContent = `
/* ===== page background ===== */
body.exam-mode-active { background:#e8edf5 !important; padding-top:48px !important; padding-bottom:52px !important; }
body.exam-mode-active #test-screen { max-width:100% !important; width:100% !important; margin:0 !important; }
body.exam-mode-active #question-container {
  max-width:100% !important; margin:0 !important; width:100% !important;
  box-sizing:border-box; padding:0 !important;
}
body.exam-mode-active #test-screen {
  padding-left:0 !important; padding-right:0 !important;
}

/* hide the old casesmodal bar completely */
#exam-bar, .tg-test-header { display:none !important; }

/* ===== TOP BAR (taller, UWorld-like) ===== */
#uw-topbar {
  position:fixed; top:0; left:0; right:0; height:48px; z-index:1060;
  display:flex; align-items:center; gap:4px; padding:0 8px 0 6px;
  background:#3d5cbf;
  color:#fff; box-shadow:0 1px 4px rgba(20,35,80,.25);
  font-family:Inter,system-ui,-apple-system,sans-serif;
}
#uw-topbar button { background:transparent; border:none; color:#fff; cursor:pointer; font-family:inherit; }
.uw-tb-left { display:flex; align-items:center; gap:8px; min-width:0; flex:1; }
#uwMenuBtn { font-size:22px; line-height:1; padding:4px 8px; border-radius:6px; }
#uwMenuBtn:hover { background:rgba(255,255,255,.14); }
.uw-item-info { line-height:1.15; white-space:nowrap; }
.uw-item-top { font-size:14px; font-weight:700; }
.uw-item-sub { font-size:11px; opacity:.85; }
#uwMarkBtn {
  display:inline-flex; align-items:center; gap:5px; font-size:13px; font-weight:600;
  padding:5px 10px; border-radius:6px; margin-left:2px;
}
#uwMarkBtn:hover { background:rgba(255,255,255,.14); }
#uwMarkBtn.flagged { color:#ffd54f; }
#uwMarkBtn.flagged i { color:#ffd54f; }
.uw-tb-center {
  display:flex; align-items:center; gap:2px;
  position:absolute; left:50%; transform:translateX(-50%);
}
.uw-nav {
  display:flex; flex-direction:column; align-items:center; gap:1px;
  padding:3px 10px; border-radius:6px; min-width:52px;
}
.uw-nav i { font-size:18px; line-height:1; }
.uw-nav span { font-size:10px; opacity:.9; font-weight:600; }
.uw-nav:hover:not(:disabled) { background:rgba(255,255,255,.14); }
.uw-nav:disabled { opacity:.35; cursor:default; }
.uw-tb-right { display:flex; align-items:center; gap:0; margin-left:auto; flex:1; justify-content:flex-end; }
.uw-tb-right .uw-tool {
  display:flex; flex-direction:column; align-items:center; gap:1px;
  padding:3px 8px; border-radius:6px; min-width:48px;
}
.uw-tb-right .uw-tool i { font-size:18px; line-height:1; }
.uw-tb-right .uw-tool span { font-size:9.5px; opacity:.9; white-space:nowrap; font-weight:600; }
.uw-tb-right .uw-tool:hover { background:rgba(255,255,255,.14); }
.uw-tb-right .uw-tool.active { background:rgba(255,255,255,.2); }
.uw-tb-right .uw-tool.active i { color:#c8f57a; }
/* More menu (mobile) */
#uwMoreBtn { display:none; }
#uwMoreMenu {
  display:none; position:absolute; top:48px; right:8px; z-index:1070;
  background:#fff; color:#1e293b; border-radius:10px; min-width:200px;
  box-shadow:0 12px 32px rgba(15,23,42,.25); padding:6px 0;
  font-family:Inter,system-ui,sans-serif;
}
#uwMoreMenu.open { display:block; }
#uwMoreMenu button {
  display:flex; align-items:center; gap:10px; width:100%;
  padding:10px 14px; border:none; background:transparent; color:#1e293b;
  font-size:14px; font-weight:600; cursor:pointer; text-align:left;
}
#uwMoreMenu button:hover { background:#eef2ff; }
#uwMoreMenu button i { font-size:18px; width:22px; text-align:center; color:#3b5aa6; }
@media(max-width:900px){
  .uw-tb-right .uw-tool span, .uw-nav span { display:none; }
  .uw-item-sub { display:none; }
  .uw-tb-right .uw-tool { min-width:40px; padding:6px 8px; }
}
@media(max-width:700px){
  /* phone: only essential icons on bar; rest in More menu */
  .uw-tool-desktop { display:none !important; }
  #uwMoreBtn { display:flex !important; }
  .uw-nav { min-width:40px; padding:6px 8px; }
  #uwMarkBtn span { display:none; }
  .uw-item-top { font-size:14px; }
}

/* ===== LEFT SIDEBAR ===== */
#uwSidebar {
  position:fixed; top:48px; bottom:52px; left:0; width:118px; z-index:1055;
  background:#f7f9fd; border-right:1px solid #dbe2ef; overflow-y:auto;
  padding:6px 0; transition:transform .18s ease; font-family:Inter,system-ui,sans-serif;
}
body:not(.uw-sidebar-open) #uwSidebar { transform:translateX(-118px); }
#uwSidebar .uw-sb-item {
  display:flex; align-items:center; justify-content:space-between;
  padding:7px 12px; font-size:14px; color:#33415c; cursor:pointer; position:relative;
}
#uwSidebar .uw-sb-item:hover { background:#e8eefb; }
#uwSidebar .uw-sb-item.current { background:#3b5aa6; color:#fff; font-weight:700; }
#uwSidebar .uw-sb-item.current .uw-dot { border-color:#fff; }
.uw-status { display:flex; align-items:center; gap:5px; }
.uw-dot { width:9px; height:9px; border-radius:50%; border:2px solid #b6c2d9; display:inline-block; }
.uw-dot.seen { background:#4a90e2; border-color:#4a90e2; }
.uw-dot.unsubmitted { background:#f5a623; border-color:#f5a623; }
.uw-x { color:#e03131; font-weight:800; font-size:13px; line-height:1; }
.uw-flagdot { position:absolute; right:4px; top:50%; transform:translateY(-50%);
  width:8px; height:8px; border-radius:50%; background:#e03131; }

/* ===== BOTTOM BAR (exact UWorld layout) ===== */
#uw-bottombar {
  position:fixed; bottom:0; left:0; right:0; height:52px; z-index:1060;
  display:flex; align-items:center; justify-content:space-between;
  background:#2c4aa0;
  box-shadow:0 -1px 6px rgba(20,35,80,.35);
  font-family:Inter,system-ui,-apple-system,sans-serif;
  padding:0 10px env(safe-area-inset-bottom,0);
  color:#fff;
}
#uw-bottombar .uw-bb-left {
  display:flex; align-items:center; gap:10px; flex-shrink:0;
  font-size:13px; font-weight:600; padding-left:4px; min-width:0;
}
#uw-bottombar .uw-bb-left .uw-elapsed-label { opacity:.9; white-space:nowrap; }
#uw-bottombar .uw-bb-left #uwElapsedTime {
  font-variant-numeric:tabular-nums; letter-spacing:.02em; font-weight:700;
}
#uw-bottombar .uw-bb-left .uw-lock {
  display:inline-flex; align-items:center; gap:6px; opacity:.85; margin-left:6px;
}
#uw-bottombar .uw-bb-left .uw-lock i { font-size:14px; }
#uw-bottombar .uw-bb-right {
  display:flex; align-items:stretch; height:100%; margin-left:auto;
}
#uw-bottombar .uw-bbtn {
  display:flex; flex-direction:column; align-items:center;
  justify-content:center; gap:2px; background:transparent; border:none; color:#fff;
  font-size:10.5px; font-weight:600; cursor:pointer; font-family:inherit;
  padding:0 12px; min-width:72px; height:100%;
}
#uw-bottombar .uw-bbtn i { font-size:18px; line-height:1; }
#uw-bottombar .uw-bbtn:hover { background:rgba(255,255,255,.12); }
#uwEndBlock i { color:#ff4d4d; }
#uwEndBlock:hover { background:rgba(220,38,38,.28) !important; }
@media(max-width:900px){
  #uw-bottombar .uw-bbtn span { display:none; }
  #uw-bottombar .uw-bbtn { min-width:44px; padding:0 8px; }
  #uw-bottombar .uw-bbtn i { font-size:20px; }
  #uw-bottombar .uw-bb-left .uw-elapsed-label { font-size:12px; }
}
@media(max-width:560px){
  #uw-bottombar .uw-bb-left .uw-elapsed-label { display:none; }
  #uw-bottombar .uw-bb-left #uwElapsedTime { font-size:13px; }
}
#uw-bottombar .uw-bb-left {
  cursor:pointer; border-radius:6px; padding:4px 8px;
  transition:background .15s;
}
#uw-bottombar .uw-bb-left:hover { background:rgba(255,255,255,.1); }
#uw-bottombar .uw-bb-signal { font-size:16px; opacity:.95; margin-right:2px; }
.uw-mode-pop {
  display:none; position:fixed; left:10px; bottom:58px; z-index:12050;
  background:#fff; color:#1e293b; border-radius:12px; min-width:240px;
  box-shadow:0 14px 40px rgba(15,23,42,.28); padding:10px 0;
  font-family:Inter,system-ui,sans-serif;
}
.uw-mode-pop.open { display:block; }
.uw-mode-pop .uw-mode-title {
  font-size:12px; font-weight:700; color:#64748b; text-transform:uppercase;
  letter-spacing:.04em; padding:4px 14px 8px;
}
.uw-mode-pop .uw-mode-opt {
  display:flex; flex-direction:column; gap:2px; padding:10px 14px;
  cursor:pointer; margin:0;
}
.uw-mode-pop .uw-mode-opt:hover { background:#eef2ff; }
.uw-mode-pop .uw-mode-opt span { font-weight:700; font-size:14px; color:#1e293b; }
.uw-mode-pop .uw-mode-opt small { color:#64748b; font-size:12px; }
.uw-mode-pop .uw-mode-opt input { margin-right:8px; accent-color:#3b5bdb; }
.uw-mode-pop .uw-mode-opt { flex-direction:row; flex-wrap:wrap; align-items:flex-start; gap:6px 8px; }
.uw-mode-pop .uw-mode-opt span, .uw-mode-pop .uw-mode-opt small { flex:1 1 100%; margin-left:22px; margin-top:-20px; }
.uw-mode-pop .uw-mode-opt span { margin-top:-2px; }


/* ===== QUESTION CARD (UWorld look) ===== */
body.exam-mode-active #question-container {
  background:#eef2f8; border-radius:0; padding:0 !important;
  box-shadow:none; margin:0 !important; min-height:calc(100vh - 100px);
  width:100% !important; max-width:100% !important;
}
body.exam-mode-active #question-container:not(.uw-splitting) {
  background:#fff; padding:20px 24px 28px !important;
}
body.exam-mode-active .mcq-question {
  font-weight:var(--uw-fw,500); text-align:var(--uw-ta,left);
  font-size:calc(15.5px * var(--exam-font-scale,1));
  line-height:1.55; color:#1e293b; margin:0 0 16px;
}
body.exam-mode-active .uw-split-left .mcq-question {
  font-size:calc(15.5px * var(--exam-font-scale,1));
}
body.exam-mode-active .uw-split-right .mcq-explanation-body {
  font-size:calc(14.5px * var(--exam-font-scale,1));
  line-height:1.6; color:#1e293b;
}
body.exam-mode-active .mcq-options { margin-top:8px; }
body.exam-mode-active .mcq-photo, body.exam-mode-active .mcq-explanation-img { text-align:var(--uw-ia,center); }
body.exam-mode-active .mcq-option {
  display:flex; align-items:flex-start; gap:12px; width:100%; text-align:left;
  background:#fff; border:1px solid #d5dce8; border-radius:8px;
  padding:12px 14px; margin-bottom:8px; cursor:pointer;
  transition:border-color .12s ease, background .12s ease; position:relative;
  font-size:calc(14.5px * var(--exam-font-scale,1));
  line-height:1.45; color:#1e293b;
}
body.exam-mode-active .mcq-option-letter { font-weight:700; color:#334155; min-width:1.4em; }
body.exam-mode-active .mcq-option-text { flex:1; min-width:0; }
body.exam-mode-active .mcq-option:hover:not(:disabled) { border-color:#7a99d9; background:#f5f8ff; }
body.exam-mode-active .mcq-radio {
  width:19px; height:19px; border-radius:50%; border:2px solid #9aa7bd;
  flex-shrink:0; margin-top:1px; transition:.12s;
}
body.exam-mode-active .mcq-option.active { border-color:#2f6fed; background:#eef4ff; }
body.exam-mode-active .mcq-option.active .mcq-radio { border-color:#2f6fed;
  background:radial-gradient(circle,#2f6fed 42%,transparent 46%); }
body.exam-mode-active .mcq-option.correct { border-color:#2e9e5b; background:#eafaf0; }
body.exam-mode-active .mcq-option.correct .mcq-radio { border-color:#2e9e5b;
  background:radial-gradient(circle,#2e9e5b 42%,transparent 46%); }
body.exam-mode-active .mcq-option.wrong { border-color:#d64545; background:#fdeeee; }
body.exam-mode-active .mcq-option.wrong .mcq-radio { border-color:#d64545;
  background:radial-gradient(circle,#d64545 42%,transparent 46%); }
body.exam-mode-active .mcq-option:disabled { cursor:default; }
body.exam-mode-active .mcq-option:disabled .exam-option-x,
body.exam-mode-active .mcq-option .exam-option-x {
  pointer-events:auto !important; cursor:pointer !important; opacity:1 !important;
}
body.exam-mode-active .exam-option-x {
  position:absolute !important;
  right:0.5rem !important;
  top:50% !important;
  transform:translateY(-50%) !important;
  width:1.7rem !important;
  height:1.7rem !important;
  border:1px solid #cbd5e1 !important;
  border-radius:50% !important;
  background:#fff !important;
  color:#64748b !important;
  font-size:0.85rem !important;
  display:inline-flex !important;
  align-items:center !important;
  justify-content:center !important;
  z-index:20 !important;
  padding:0 !important;
  line-height:1 !important;
  pointer-events:auto !important;
  flex-shrink:0 !important;
}
body.exam-mode-active .exam-option-x:hover {
  background:#fee2e2 !important; border-color:#f87171 !important; color:#b91c1c !important;
}
body.exam-mode-active .mcq-option.exam-struck {
  opacity:0.55 !important;
}
body.exam-mode-active .mcq-option.exam-struck .mcq-option-text,
body.exam-mode-active .mcq-option.exam-struck .mcq-option-letter {
  text-decoration:line-through !important;
  color:#94a3b8 !important;
}
body.exam-mode-active .mcq-option.exam-struck .exam-option-x {
  background:#fee2e2 !important; border-color:#f87171 !important; color:#b91c1c !important;
}
body.exam-mode-active .mcq-option { padding-right:2.6rem !important; }
body.exam-mode-active .mcq-check-btn, body.exam-mode-active .mcq-next-btn {
  background:#3b5aa6; border-radius:6px; font-weight:700; letter-spacing:.02em;
  box-shadow:0 2px 6px rgba(59,90,166,.35);
}
body.exam-mode-active .mcq-check-btn.ready { background:#2f6fed; }
body.exam-mode-active .mcq-feedback, body.exam-mode-active .exam-feedback { border-radius:8px; }

/* themes */
body.uw-theme-dark #question-container,
body.uw-theme-dark .uw-split-left,
body.uw-theme-dark .uw-split-right,
body.uw-theme-dark .mcq-option {
  background:#1e2430 !important; color:#e2e8f0 !important; border-color:#374151 !important;
}
body.uw-theme-dark #question-container .mcq-question,
body.uw-theme-dark .mcq-option-text,
body.uw-theme-dark .mcq-explanation-body { color:#e2e8f0 !important; }
body.uw-theme-dark #question-container.uw-splitting { background:#0f1420 !important; }
body.uw-theme-sepia #question-container,
body.uw-theme-sepia .uw-split-left,
body.uw-theme-sepia .uw-split-right,
body.uw-theme-sepia .mcq-option {
  background:#f4ecd8 !important; color:#4b3a1e !important; border-color:#d9c9a3 !important;
}
body.uw-theme-sepia .mcq-explanation-body { color:#4b3a1e !important; }

/* split view — left question, right explanation (desktop) */
#question-container.uw-splitting {
  background:#eef2f8 !important; box-shadow:none !important; padding:0 !important;
  height:calc(100vh - 100px); min-height:calc(100vh - 100px);
  max-height:calc(100vh - 100px); overflow:hidden !important;
}
.uw-split-wrap {
  display:flex; gap:0; align-items:stretch; width:100%;
  height:100%; min-height:0; max-height:100%;
  overflow:hidden;
}
.uw-split-left {
  flex:1.05; background:#fff; border-radius:0; padding:18px 22px 24px;
  box-shadow:none; min-width:0; border-right:1px solid #cfd8ea;
  overflow-x:hidden; overflow-y:auto;
  height:100%; max-height:100%;
  -webkit-overflow-scrolling:touch;
}
.uw-split-right {
  flex:1; background:#fff; border-radius:0; padding:14px 18px 24px;
  box-shadow:none; min-width:0;
  overflow-x:hidden; overflow-y:auto;
  height:100%; max-height:100%;
  -webkit-overflow-scrolling:touch;
}
/* explanation: plain white, no green tint */
body.exam-mode-active .mcq-explanation,
body.exam-mode-active .uw-split-right .mcq-explanation {
  background:transparent !important;
  border:none !important;
  box-shadow:none !important;
  padding:0 !important;
  margin:0 !important;
}
body.exam-mode-active .mcq-explanation-title { display:none !important; }
body.exam-mode-active .mcq-explanation-body {
  background:transparent !important;
  color:#1e293b !important;
  padding:4px 0 12px !important;
}
.uw-expl-head {
  display:flex; align-items:center; justify-content:space-between;
  gap:12px; margin-bottom:12px; padding-bottom:10px;
  border-bottom:1px solid #dbe2ef;
}
.uw-expl-head > span {
  font-weight:700; font-size:15px; color:#1e293b;
  border:1px solid #cbd5e1; border-radius:6px; padding:6px 12px; background:#fff;
}
.uw-ai-tutor {
  border:none; background:#3b5bdb; color:#fff; font-weight:700;
  font-size:13px; border-radius:8px; padding:8px 14px; cursor:pointer;
  white-space:nowrap;
}
.uw-ai-tutor:hover { background:#2f4ab8; }
.uw-expl-placeholder { color:#94a3b8; font-size:14px; padding:24px 8px; }
@media(max-width:900px){
  .uw-split-wrap{ flex-direction:column; min-height:0; }
  .uw-split-left { border-right:none; border-bottom:1px solid #cfd8ea; }
}

/* marker color palette — always on top */
#uwMarkerPalette {
  display:none !important; position:fixed !important; z-index:30000 !important;
  background:#fff !important; border-radius:12px !important; padding:10px 12px !important;
  box-shadow:0 12px 32px rgba(15,23,42,.35) !important;
  gap:8px !important; align-items:center !important;
  font-family:Inter,system-ui,sans-serif !important;
  border:1px solid #e2e8f0 !important;
}
#uwMarkerPalette.open { display:flex !important; }
#uwMarkerPalette .uw-hl-swatch {
  width:28px !important; height:28px !important; border-radius:50% !important;
  border:2px solid #fff !important; box-shadow:0 0 0 1px #cbd5e1 !important;
  cursor:pointer !important; padding:0 !important;
}
#uwMarkerPalette .uw-hl-swatch.active { box-shadow:0 0 0 2px #3b5bdb !important; }
#uwMarkerPalette .uw-hl-off {
  border:none !important; background:#f1f5f9 !important; color:#334155 !important;
  font-size:12px !important; font-weight:700 !important; border-radius:6px !important;
  padding:5px 10px !important; cursor:pointer !important;
}

/* ===== NOTES MODAL ===== */
#uwNotesModal .modal-content { border-radius:12px; overflow:hidden; border:none; box-shadow:0 24px 60px rgba(0,0,0,.35); }
#uwNotesModal .uw-notes-head {
  background:linear-gradient(180deg,#4160a8,#35549c); color:#fff;
  display:flex; align-items:center; gap:10px; padding:10px 14px; cursor:move; user-select:none;
}
#uwNotesModal .uw-notes-head .t { flex:1; text-align:center; font-weight:700; font-size:15px; }
#uwNotesModal .uw-notes-head button { background:transparent; border:none; color:#fff; font-size:16px; padding:2px 6px; }
#uwNotesModal .uw-notes-head .uw-x-btn { background:#e03131; border-radius:5px; width:26px; height:26px; line-height:1; font-weight:800; }
#uwNotesModal .uw-notes-tools { display:flex; gap:2px; padding:8px 10px; border-bottom:1px solid #e5e9f2; flex-wrap:wrap; }
#uwNotesModal .uw-notes-tools button {
  border:1px solid #dbe2ef; background:#fff; border-radius:5px; width:32px; height:30px; color:#475569;
}
#uwNotesModal .uw-notes-tools button:hover { background:#eef4ff; color:#2f6fed; }
#uwNotesModal .uw-notes-body { min-height:170px; max-height:44vh; overflow-y:auto; padding:14px 16px; outline:none; font-size:14.5px; color:#1f2937; }
#uwNotesModal .uw-notes-body:empty:before { content:attr(data-ph); color:#9aa4b8; }
#uwNotesModal .uw-notes-foot { display:flex; gap:10px; padding:12px 14px; background:#f3f6fc; }
#uwNotesModal .uw-notes-foot .btn { flex:1; font-weight:700; border-radius:6px; }
#uwNotesModal .uw-notes-foot .btn-primary { background:#3b5aa6; border-color:#3b5aa6; }

/* ===== SETTINGS PANEL ===== */
#uwSettingsPanel {
  position:fixed; top:48px; right:0; bottom:52px; width:330px; max-width:92vw; z-index:12000;
  background:#fff; box-shadow:-6px 0 24px rgba(16,24,40,.18); overflow-y:auto;
  font-family:Inter,system-ui,sans-serif; transform:translateX(105%); transition:transform .2s ease;
  border-left:1px solid #e5e9f2;
}
#uwSettingsPanel.open { transform:none; }
#uwSettingsPanel .uw-sp-head {
  display:flex; align-items:center; justify-content:space-between;
  padding:14px 16px; border-bottom:1px solid #e5e9f2; font-weight:800; font-size:16px;
}
#uwSettingsPanel .uw-sp-head button { background:#3b5aa6; color:#fff; border:none; border-radius:50%; width:26px; height:26px; }
#uwSettingsPanel .uw-row { padding:12px 16px; border-bottom:1px solid #eef1f7; }
#uwSettingsPanel .uw-row label { font-size:13px; font-weight:600; color:#33415c; display:block; margin-bottom:6px; }
#uwSettingsPanel .uw-row .uw-ctl { display:flex; align-items:center; gap:8px; }
#uwSettingsPanel .uw-row .uw-ctl input[type=range] { flex:1; accent-color:#3b5aa6; }
#uwSettingsPanel .uw-pill {
  border:1px solid #d5dce8; background:#fff; border-radius:999px; padding:5px 12px;
  font-size:12px; font-weight:700; color:#475569; cursor:pointer;
}
#uwSettingsPanel .uw-pill.active { background:#3b5aa6; border-color:#3b5aa6; color:#fff; }
#uwSettingsPanel .uw-theme-dot { width:26px; height:26px; border-radius:50%; border:2px solid #cbd5e1; cursor:pointer; }
#uwSettingsPanel .uw-theme-dot.active { border-color:#3b5aa6; box-shadow:0 0 0 3px rgba(59,90,166,.25); }
.uw-switch { position:relative; width:40px; height:22px; flex-shrink:0; }
.uw-switch input { opacity:0; width:0; height:0; }
.uw-switch .sl { position:absolute; inset:0; background:#cbd5e1; border-radius:999px; transition:.15s; cursor:pointer; }
.uw-switch .sl:before { content:""; position:absolute; width:16px; height:16px; left:3px; top:3px; background:#fff; border-radius:50%; transition:.15s; }
.uw-switch input:checked + .sl { background:#3b5aa6; }
.uw-switch input:checked + .sl:before { transform:translateX(18px); }
.uw-align-btn { border:1px solid #dbe2ef; background:#fff; border-radius:6px; width:34px; height:30px; color:#475569; }
.uw-align-btn.active { background:#3b5aa6; color:#fff; border-color:#3b5aa6; }

/* generic center modal */
.uw-modal-mask { position:fixed; inset:0; background:rgba(15,23,42,.45); z-index:11900; display:flex; align-items:center; justify-content:center; padding:16px; }
.uw-modal-box { background:#fff; border-radius:12px; width:100%; max-width:420px; max-height:80vh; overflow-y:auto; box-shadow:0 24px 60px rgba(0,0,0,.35); }
.uw-modal-box.wide { max-width:680px; }
.uw-modal-head { display:flex; align-items:center; justify-content:space-between; padding:12px 16px; border-bottom:1px solid #e5e9f2; font-weight:800; }
.uw-modal-head .uw-x2 { background:#e03131; color:#fff; border:none; border-radius:5px; width:24px; height:24px; font-weight:800; line-height:1; }
.uw-modal-body { padding:14px 16px; }
.uw-kbd { display:inline-block; border:1px solid #cbd5e1; border-bottom-width:2px; background:#f8fafc; border-radius:5px; padding:1px 7px; font-size:12px; font-weight:700; color:#334155; }

/* calculator */
#uwCalcDisplay { width:100%; border:1px solid #dbe2ef; border-radius:8px; padding:12px; font-size:22px; text-align:right; font-weight:700; margin-bottom:10px; background:#f8fafc; }
.uw-calc-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
.uw-calc-grid button { padding:12px 0; border-radius:8px; border:1px solid #dbe2ef; background:#fff; font-weight:700; font-size:16px; }
.uw-calc-grid button:hover { background:#eef4ff; }
.uw-calc-grid .op { background:#f3f6fc; }
.uw-calc-grid .eq { background:#3b5aa6; color:#fff; border-color:#3b5aa6; }
`;
    document.head.appendChild(st);
  }

  /* ---------------- build DOM ---------------- */
  function buildUW() {
    if (__uwBuilt) return;
    __uwBuilt = true;

    /* top bar */
    const top = document.createElement("div");
    top.id = "uw-topbar";
    top.innerHTML = `
      <div class="uw-tb-left">
        <button id="uwMenuBtn" title="Savollar ro'yxati"><i class="bi bi-list"></i></button>
        <div class="uw-item-info">
          <div class="uw-item-top">Item <span id="uwItemNum">1</span> of <span id="uwItemTotal">1</span></div>
          <div class="uw-item-sub">Question Id: <span id="uwQid">—</span></div>
        </div>
        <button id="uwMarkBtn" title="Belgilash (F)"><i class="bi bi-flag"></i><span>Mark</span></button>
      </div>
      <div class="uw-tb-center">
        <button class="uw-nav" id="uwPrevBtn"><i class="bi bi-skip-start-fill"></i><span>Previous</span></button>
        <button class="uw-nav" id="uwNextBtn"><i class="bi bi-skip-end-fill"></i><span>Next</span></button>
      </div>
      <div class="uw-tb-right">
        <button class="uw-tool uw-tool-desktop" id="uwShortcutsBtn" title="Klaviatura buyruqlari"><i class="bi bi-keyboard"></i><span>Shortcuts</span></button>
        <button class="uw-tool uw-tool-desktop" id="uwFsBtn" title="Full Screen"><i class="bi bi-arrows-fullscreen"></i><span>Full Screen</span></button>
        <button class="uw-tool" id="uwMarkerBtn" title="Marker (H)"><i class="bi bi-highlighter"></i><span>Marker</span></button>
        <button class="uw-tool uw-tool-desktop" id="uwLabsBtn" title="Lab Values"><i class="bi bi-flask"></i><span>Lab Values</span></button>
        <button class="uw-tool" id="uwNotesBtn" title="Notes (N)"><i class="bi bi-clipboard2"></i><span>Notes</span></button>
        <button class="uw-tool uw-tool-desktop" id="uwCalcBtn" title="Calculator"><i class="bi bi-calculator"></i><span>Calculator</span></button>
        <button class="uw-tool uw-tool-desktop" id="uwSettingsBtn" title="Settings"><i class="bi bi-gear"></i><span>Settings</span></button>
        <button class="uw-tool" id="uwMoreBtn" title="More"><i class="bi bi-three-dots-vertical"></i><span>More</span></button>
      </div>
      <div id="uwMoreMenu" role="menu">
        <button type="button" data-more="shortcuts"><i class="bi bi-keyboard"></i> Shortcuts</button>
        <button type="button" data-more="fs"><i class="bi bi-arrows-fullscreen"></i> Full Screen</button>
        <button type="button" data-more="labs"><i class="bi bi-flask"></i> Lab Values</button>
        <button type="button" data-more="calc"><i class="bi bi-calculator"></i> Calculator</button>
        <button type="button" data-more="settings"><i class="bi bi-gear"></i> Settings</button>
      </div>`;
    document.body.appendChild(top);

    /* sidebar */
    const sb = document.createElement("aside");
    sb.id = "uwSidebar";
    document.body.appendChild(sb);

    /* bottom bar */
    const bb = document.createElement("div");
    bb.id = "uw-bottombar";
    bb.innerHTML = `
      <div class="uw-bb-left" id="uwElapsedBtn" title="Change mode (Study / Exam)" role="button" tabindex="0">
        <i class="bi bi-broadcast-pin uw-bb-signal"></i>
        <span class="uw-elapsed-label">Block Time Elapsed:</span>
        <span id="uwElapsedTime">00:00:00</span>
        <span class="uw-lock" title="Session locks"><i class="bi bi-lock-fill"></i><i class="bi bi-lock-fill"></i></span>
      </div>
      <div id="uwModePopover" class="uw-mode-pop" role="dialog" aria-label="Session mode">
        <div class="uw-mode-title">Session mode</div>
        <label class="uw-mode-opt"><input type="radio" name="uwMode" value="study"><span>Study</span><small>Show explanations, no countdown</small></label>
        <label class="uw-mode-opt"><input type="radio" name="uwMode" value="exam"><span>Exam</span><small>Timed, exam-style</small></label>
      </div>
      <div class="uw-bb-right">
        <button class="uw-bbtn" id="uwLibrary"><i class="bi bi-journal-bookmark-fill"></i><span>Medical Library</span></button>
        <button class="uw-bbtn" id="uwNotebook"><i class="bi bi-journal-text"></i><span>Notebook</span></button>
        <button class="uw-bbtn" id="uwFlash"><i class="bi bi-lightning-charge-fill"></i><span>Flashcards</span></button>
        <button class="uw-bbtn" id="uwFeedback"><i class="bi bi-chat-left-text-fill"></i><span>Feedback</span></button>
        <button class="uw-bbtn" id="uwSupport"><i class="bi bi-headset"></i><span>Support</span></button>
        <button class="uw-bbtn" id="uwSuspend"><i class="bi bi-pause-circle-fill"></i><span>Suspend</span></button>
        <button class="uw-bbtn" id="uwEndBlock"><i class="bi bi-power"></i><span>End Block</span></button>
      </div>`;
    document.body.appendChild(bb);

    /* mode popover on Block Time Elapsed click */
    const elapsedBtn = $("uwElapsedBtn");
    const modePop = $("uwModePopover");
    const syncModeRadios = () => {
      const cur = getExamSessionMode();
      modePop?.querySelectorAll('input[name="uwMode"]').forEach((inp) => {
        inp.checked = inp.value === cur;
      });
    };
    elapsedBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      syncModeRadios();
      modePop?.classList.toggle("open");
    });
    modePop?.querySelectorAll('input[name="uwMode"]').forEach((inp) => {
      inp.addEventListener("change", () => {
        setExamSessionMode(inp.value);
        modePop.classList.remove("open");
        uwToast(inp.value === "exam" ? "Exam mode" : "Study mode");
      });
    });
    document.addEventListener("click", (e) => {
      if (
        modePop &&
        !modePop.contains(e.target) &&
        e.target !== elapsedBtn &&
        !elapsedBtn?.contains(e.target)
      ) {
        modePop.classList.remove("open");
      }
    });

    /* wire top bar */
    $("uwMenuBtn").onclick = () =>
      document.body.classList.toggle("uw-sidebar-open");
    $("uwMarkBtn").onclick = () => {
      toggleExamFlag();
      renderUWSidebar();
      refreshUWHeader();
    };
    $("uwPrevBtn").onclick = uwPrev;
    $("uwNextBtn").onclick = uwNext;
    $("uwShortcutsBtn").onclick = openUWShortcuts;
    $("uwFsBtn").onclick = toggleUWFullscreen;
    $("uwMarkerBtn").onclick = (e) => toggleUWMarker(e);
    $("uwLabsBtn").onclick = openUWLabs;
    $("uwNotesBtn").onclick = () => openExamNotes();
    $("uwCalcBtn").onclick = openUWCalculator;
    $("uwSettingsBtn").onclick = toggleUWSettings;

    /* More menu (phone) */
    const moreBtn = $("uwMoreBtn");
    const moreMenu = $("uwMoreMenu");
    if (moreBtn && moreMenu) {
      moreBtn.onclick = (e) => {
        e.stopPropagation();
        moreMenu.classList.toggle("open");
      };
      moreMenu.querySelectorAll("[data-more]").forEach((b) => {
        b.onclick = () => {
          moreMenu.classList.remove("open");
          const k = b.getAttribute("data-more");
          if (k === "shortcuts") openUWShortcuts();
          else if (k === "fs") toggleUWFullscreen();
          else if (k === "labs") openUWLabs();
          else if (k === "calc") openUWCalculator();
          else if (k === "settings") toggleUWSettings();
        };
      });
      document.addEventListener("click", (e) => {
        if (
          !moreMenu.contains(e.target) &&
          e.target !== moreBtn &&
          !moreBtn.contains(e.target)
        ) {
          moreMenu.classList.remove("open");
        }
      });
    }

    /* wire bottom bar */
    $("uwLibrary").onclick = openUWLabs;
    $("uwNotebook").onclick = () => openExamNotes();
    $("uwFlash").onclick = openUWFlashcards;
    $("uwFeedback").onclick = () => {
      const m = $("feedbackModal");
      if (m) bootstrap.Modal.getOrCreateInstance(m).show();
      else uwToast("Feedback formasi topilmadi");
    };
    $("uwSupport").onclick = () =>
      window.open("https://t.me/pulseimi", "_blank");
    $("uwSuspend").onclick = () => pauseTest();
    $("uwEndBlock").onclick = () => stopTest();

    /* sidebar default state */
    document.body.classList.toggle("uw-sidebar-open", uwSet.sidebarAuto);
    if (uwSet.sidebarHover) document.body.classList.add("uw-sidebar-hover");

    /* keyboard shortcuts */
    document.addEventListener("keydown", uwKeyHandler);

    /* stop-timer-on-blur */
    document.addEventListener("visibilitychange", () => {
      if (!uwSet.stopOnBlur || !isExamStrictMode() || examSessionEnded) return;
      if (document.visibilityState === "hidden") clearInterval(timer);
      else if (!examTimerPaused) startCaseTimer();
    });

    buildUWSettingsPanel();
    initSplitObserver();
    applyUWSettings();
    // Always tick Block Time Elapsed (study + exam)
    if (!window.__uwElapsedTimer) {
      window.__uwElapsedTimer = setInterval(() => {
        try {
          refreshUWElapsed();
        } catch (e) {}
      }, 1000);
    }
    refreshUWElapsed();
    document.addEventListener("uw-split-refresh", () => {
      try {
        applySplitNow();
      } catch (e) {}
    });
    window.applyUWSplit = applySplitNow;
  }

  /* ---------------- header refresh ---------------- */
  function refreshUWHeader() {
    if (!$("uwItemNum")) return;
    $("uwItemNum").textContent = Math.min(
      currentIndex + 1,
      currentTest.length || 1,
    );
    $("uwItemTotal").textContent = currentTest.length || 1;
    const q = currentTest[currentIndex];
    $("uwQid").textContent = q
      ? pulseQHash(q.q).slice(1, 8).toUpperCase()
      : "—";
    const flagged = examFlaggedQuestions.has(currentIndex);
    const mb = $("uwMarkBtn");
    mb.classList.toggle("flagged", flagged);
    mb.innerHTML = flagged
      ? `<i class="bi bi-flag-fill"></i><span>Mark</span>`
      : `<i class="bi bi-flag"></i><span>Mark</span>`;
    $("uwPrevBtn").disabled = currentIndex <= 0;
  }

  /* ---------------- sidebar ---------------- */
  function renderUWSidebar() {
    const sb = $("uwSidebar");
    if (!sb) return;
    let html = "";
    for (let i = 0; i < currentTest.length; i++) {
      const r = examQuestionResults[i];
      const flagged = examFlaggedQuestions.has(i);
      const draft = typeof examDraftSelections[i] === "number";
      let status;
      if (r?.status === "wrong") status = `<span class="uw-x">✕</span>`;
      else if (r) status = `<span class="uw-dot seen"></span>`;
      else if (draft && uwSet.showUnsubmitted)
        status = `<span class="uw-dot unsubmitted"></span>`;
      else status = `<span class="uw-dot"></span>`;
      html += `<div class="uw-sb-item ${i === currentIndex ? "current" : ""}" data-i="${i}">
        <span>${i + 1}</span><span class="uw-status">${status}</span>
        ${flagged ? '<span class="uw-flagdot"></span>' : ""}
      </div>`;
    }
    sb.innerHTML = html;
    sb.querySelectorAll(".uw-sb-item").forEach((el) => {
      el.onclick = () => {
        jumpToExamQuestion(Number(el.dataset.i));
        renderUWSidebar();
        refreshUWHeader();
        if (uwSet.sidebarAutoHide)
          document.body.classList.remove("uw-sidebar-open");
      };
    });
  }

  /* ---------------- navigation ---------------- */
  function uwNext() {
    if (currentIndex >= currentTest.length - 1) return;
    saveTestProgress();
    if (answerChecked) {
      nextQuestion();
    } else {
      currentIndex++;
      showQuestion(false);
    }
    renderUWSidebar();
    refreshUWHeader();
  }
  function uwPrev() {
    if (currentIndex <= 0) return;
    saveTestProgress();
    currentIndex--;
    const r = examQuestionResults[currentIndex];
    if (r) {
      answerChecked = true;
      selectedAnswerIndex = r.selected ?? null;
      showQuestion(true);
    } else {
      answerChecked = false;
      selectedAnswerIndex = null;
      showQuestion(true);
    }
    renderUWSidebar();
    refreshUWHeader();
  }

  /* ---------------- marker ---------------- */
  const UW_HL_COLORS = [
    { c: "#fde047", n: "Yellow" },
    { c: "#86efac", n: "Green" },
    { c: "#93c5fd", n: "Blue" },
    { c: "#f9a8d4", n: "Pink" },
    { c: "#fdba74", n: "Orange" },
  ];

  function ensureMarkerPalette() {
    let pal = $("uwMarkerPalette");
    if (pal) return pal;
    pal = document.createElement("div");
    pal.id = "uwMarkerPalette";
    pal.innerHTML =
      UW_HL_COLORS.map(
        ({ c, n }) =>
          `<button type="button" class="uw-hl-swatch" data-c="${c}" title="${n}" style="background:${c}"></button>`,
      ).join("") +
      `<button type="button" class="uw-hl-off" data-off="1">Off</button>`;
    document.body.appendChild(pal);

    pal.querySelectorAll(".uw-hl-swatch").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        uwSet.highlightColor = b.getAttribute("data-c");
        saveUwSet();
        document.documentElement.style.setProperty(
          "--uw-hl",
          uwSet.highlightColor,
        );
        examHighlightMode = true;
        document.body.classList.add("exam-highlight-mode");
        $("uwMarkerBtn")?.classList.add("active");
        pal
          .querySelectorAll(".uw-hl-swatch")
          .forEach((x) => x.classList.toggle("active", x === b));
        ensureExamSelectionToolbar();
        // keep palette open briefly then close
        setTimeout(() => pal.classList.remove("open"), 180);
      });
    });
    pal.querySelector("[data-off]")?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      examHighlightMode = false;
      document.body.classList.remove("exam-highlight-mode");
      $("uwMarkerBtn")?.classList.remove("active");
      pal.classList.remove("open");
    });
    // close only on outside clicks; ignore the same-tick open click
    document.addEventListener("click", (e) => {
      if (pal.dataset.ignoreClick === "1") return;
      if (
        !pal.contains(e.target) &&
        e.target !== $("uwMarkerBtn") &&
        !$("uwMarkerBtn")?.contains?.(e.target)
      ) {
        pal.classList.remove("open");
      }
    });
    return pal;
  }

  function positionMarkerPalette() {
    const pal = ensureMarkerPalette();
    const btn = $("uwMarkerBtn");
    const r = btn?.getBoundingClientRect();
    if (!r) return;
    const w = 220;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    pal.style.position = "fixed";
    pal.style.top = r.bottom + 8 + "px";
    pal.style.left = left + "px";
    pal.style.zIndex = "30000";
  }

  function toggleUWMarker(ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (ev && ev.preventDefault) ev.preventDefault();
    const pal = ensureMarkerPalette();
    document.documentElement.style.setProperty(
      "--uw-hl",
      uwSet.highlightColor || "#fde047",
    );
    // Always position under the Marker button
    positionMarkerPalette();
    if (!examHighlightMode) {
      examHighlightMode = true;
      document.body.classList.add("exam-highlight-mode");
      $("uwMarkerBtn")?.classList.add("active");
      ensureExamSelectionToolbar();
      pal
        .querySelectorAll(".uw-hl-swatch")
        .forEach((x) =>
          x.classList.toggle(
            "active",
            x.getAttribute("data-c") === (uwSet.highlightColor || "#fde047"),
          ),
        );
      // open after current click so document click handler does not close it
      pal.dataset.ignoreClick = "1";
      setTimeout(() => {
        positionMarkerPalette();
        pal.classList.add("open");
        setTimeout(() => {
          pal.dataset.ignoreClick = "0";
        }, 50);
      }, 0);
      uwToast("Marker on — pick a color, then select text");
    } else if (!pal.classList.contains("open")) {
      pal.dataset.ignoreClick = "1";
      setTimeout(() => {
        positionMarkerPalette();
        pal.classList.add("open");
        setTimeout(() => {
          pal.dataset.ignoreClick = "0";
        }, 50);
      }, 0);
    } else {
      examHighlightMode = false;
      document.body.classList.remove("exam-highlight-mode");
      $("uwMarkerBtn")?.classList.remove("active");
      pal.classList.remove("open");
      uwToast("Marker off");
    }
  }

  function toggleUWFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  }

  /* ---------------- generic modal helper ---------------- */
  function uwModal(html, wide = false) {
    document.querySelectorAll(".uw-modal-mask").forEach((m) => m.remove());
    const mask = document.createElement("div");
    mask.className = "uw-modal-mask";
    mask.innerHTML = `<div class="uw-modal-box${wide ? " wide" : ""}">${html}</div>`;
    mask.addEventListener("click", (e) => {
      if (e.target === mask) mask.remove();
    });
    mask
      .querySelectorAll("[data-close]")
      .forEach((b) => (b.onclick = () => mask.remove()));
    document.body.appendChild(mask);
    return mask;
  }

  /* ---------------- shortcuts ---------------- */
  function openUWShortcuts() {
    uwModal(`
      <div class="uw-modal-head">Shortcuts <button class="uw-x2" data-close>✕</button></div>
      <div class="uw-modal-body" style="font-size:13.5px;line-height:2.1;color:#334155">
        <div><span class="uw-kbd">A</span>–<span class="uw-kbd">E</span> Javobni tanlash</div>
        <div><span class="uw-kbd">1</span>–<span class="uw-kbd">5</span> Javobni tanlash</div>
        <div><span class="uw-kbd">Enter</span> Tekshirish / Keyingi</div>
        <div><span class="uw-kbd">←</span> <span class="uw-kbd">→</span> Previous / Next</div>
        <div><span class="uw-kbd">F</span> Flag (belgilash)</div>
        <div><span class="uw-kbd">N</span> Notes</div>
        <div><span class="uw-kbd">H</span> Marker</div>
        <div><span class="uw-kbd">Esc</span> Yopish</div>
      </div>`);
  }

  /* ---------------- lab values ---------------- */
  function openUWLabs() {
    uwModal(
      `
      <div class="uw-modal-head">Lab Values <button class="uw-x2" data-close>✕</button></div>
      <div class="uw-modal-body">
        <div class="row g-2" style="font-size:13px;color:#334155">
          <div class="col-6">
            <div class="p-2 rounded" style="background:#f3f6fc"><strong>Na⁺</strong> 135–145<br><strong>K⁺</strong> 3.5–5.0<br><strong>Cl⁻</strong> 98–106<br><strong>HCO₃⁻</strong> 22–28</div>
          </div>
          <div class="col-6">
            <div class="p-2 rounded" style="background:#f3f6fc"><strong>BUN</strong> 7–20<br><strong>Cr</strong> 0.6–1.2<br><strong>Glucose</strong> 70–100<br><strong>HbA1c</strong> &lt;5.7%</div>
          </div>
          <div class="col-6">
            <div class="p-2 rounded" style="background:#f3f6fc"><strong>Hb ♂</strong> 13.5–17.5<br><strong>Hb ♀</strong> 12–16<br><strong>WBC</strong> 4.5–11<br><strong>Plt</strong> 150–450</div>
          </div>
          <div class="col-6">
            <div class="p-2 rounded" style="background:#f3f6fc"><strong>pH</strong> 7.35–7.45<br><strong>PaCO₂</strong> 35–45<br><strong>PaO₂</strong> 80–100<br><strong>HCO₃</strong> 22–26</div>
          </div>
        </div>
      </div>`,
      true,
    );
  }

  /* ---------------- calculator ---------------- */
  function openUWCalculator() {
    const m = uwModal(`
      <div class="uw-modal-head">Calculator <button class="uw-x2" data-close>✕</button></div>
      <div class="uw-modal-body">
        <input id="uwCalcDisplay" readonly value="0">
        <div class="uw-calc-grid">
          ${[
            "C",
            "⌫",
            "%",
            "÷",
            "7",
            "8",
            "9",
            "×",
            "4",
            "5",
            "6",
            "−",
            "1",
            "2",
            "3",
            "+",
            "±",
            "0",
            ".",
            "=",
          ]
            .map(
              (k) =>
                `<button class="${"÷×−+".includes(k) ? "op" : k === "=" ? "eq" : ""}" data-k="${k}">${k}</button>`,
            )
            .join("")}
        </div>
      </div>`);
    let expr = "";
    const disp = m.querySelector("#uwCalcDisplay");
    m.querySelectorAll("[data-k]").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.k;
        if (k === "C") expr = "";
        else if (k === "⌫") expr = expr.slice(0, -1);
        else if (k === "±")
          expr = expr.startsWith("-") ? expr.slice(1) : "-" + expr;
        else if (k === "=") {
          try {
            const clean = expr
              .replace(/×/g, "*")
              .replace(/÷/g, "/")
              .replace(/%/g, "/100");
            if (!/^[0-9+\-*/.() ]+$/.test(clean)) throw 0;
            expr = String(Math.round(eval(clean) * 1e6) / 1e6);
          } catch (e) {
            expr = "";
            disp.value = "Xato";
            return;
          }
        } else expr += k;
        disp.value = expr || "0";
      };
    });
  }

  /* ---------------- flashcards ---------------- */
  const UW_FLASH_KEY = "pulsego_flashcards_v1";
  const readFlash = () => {
    try {
      return JSON.parse(localStorage.getItem(UW_FLASH_KEY) || "[]");
    } catch (e) {
      return [];
    }
  };
  function openUWFlashcards() {
    const cards = readFlash();
    const m = uwModal(`
      <div class="uw-modal-head">Flashcards <button class="uw-x2" data-close>✕</button></div>
      <div class="uw-modal-body">
        <button class="btn btn-sm btn-primary mb-3" id="uwFlashAdd">+ Joriy savolni qo'shish</button>
        <div id="uwFlashList" style="max-height:45vh;overflow-y:auto"></div>
      </div>`);
    const list = m.querySelector("#uwFlashList");
    const draw = () => {
      const cs = readFlash();
      list.innerHTML = cs.length
        ? cs
            .map(
              (c, i) => `
          <div class="d-flex justify-content-between align-items-start gap-2 p-2 mb-2 rounded" style="background:#f3f6fc">
            <div style="font-size:13px"><strong>${i + 1}.</strong> ${String(c.q).slice(0, 140)}${String(c.q).length > 140 ? "…" : ""}
              <div class="text-muted mt-1" style="font-size:12px">✅ ${c.answer}</div></div>
            <button class="btn btn-sm btn-outline-danger" data-del="${i}">✕</button>
          </div>`,
            )
            .join("")
        : `<div class="text-muted small">Hozircha flashcard yo'q</div>`;
      list.querySelectorAll("[data-del]").forEach(
        (b) =>
          (b.onclick = () => {
            const cs2 = readFlash();
            cs2.splice(Number(b.dataset.del), 1);
            localStorage.setItem(UW_FLASH_KEY, JSON.stringify(cs2));
            draw();
          }),
      );
    };
    draw();
    m.querySelector("#uwFlashAdd").onclick = () => {
      const q = currentTest[currentIndex];
      if (!q) return;
      const cs2 = readFlash();
      cs2.push({
        q: q.q,
        answer: q.a[q.correct],
        testName: currentTestName,
        date: Date.now(),
      });
      localStorage.setItem(UW_FLASH_KEY, JSON.stringify(cs2));
      uwToast("Flashcard qo'shildi");
      draw();
    };
  }

  /* ================= NOTES MODAL (UWorld style) ================= */
  function openUWNotesImpl() {
    let modal = $("uwNotesModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.className = "modal fade";
      modal.id = "uwNotesModal";
      modal.tabIndex = -1;
      modal.innerHTML = `
      <div class="modal-dialog modal-dialog-centered" id="uwNotesDialog" style="max-width:480px">
        <div class="modal-content">
          <div class="uw-notes-head" id="uwNotesDrag">
            <i class="bi bi-arrows-move" style="cursor:move"></i>
            <i class="bi bi-arrows-angle-expand" id="uwNotesFs" style="cursor:pointer" title="Kattalashtirish"></i>
            <div class="t">Question Notes</div>
            <button class="uw-x-btn" data-bs-dismiss="modal" title="Yopish">✕</button>
          </div>
          <div class="uw-notes-tools">
            <button data-cmd="bold" title="Bold"><i class="bi bi-type-bold"></i></button>
            <button data-cmd="italic" title="Italic"><i class="bi bi-type-italic"></i></button>
            <button data-cmd="underline" title="Underline"><i class="bi bi-type-underline"></i></button>
            <button data-cmd="insertUnorderedList" title="Bullet list"><i class="bi bi-list-ul"></i></button>
            <button data-cmd="insertOrderedList" title="Numbered list"><i class="bi bi-list-ol"></i></button>
            <button id="uwNotesImg" title="Rasm qo'shish"><i class="bi bi-image"></i></button>
            <span style="flex:1"></span>
            <button data-cmd="undo"><i class="bi bi-arrow-counterclockwise"></i></button>
            <button data-cmd="redo"><i class="bi bi-arrow-clockwise"></i></button>
          </div>
          <div class="uw-notes-body" id="uwNotesBody" contenteditable="true" data-ph="Type your note, or paste, drop or add an image."></div>
          <div class="uw-notes-foot">
            <button class="btn btn-primary" id="uwNotesSave">Save</button>
            <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
            <button class="btn btn-outline-danger" id="uwNotesDel">Delete Note</button>
          </div>
        </div>
      </div>`;
      document.body.appendChild(modal);

      modal.querySelectorAll("[data-cmd]").forEach((b) => {
        b.addEventListener("mousedown", (e) => e.preventDefault());
        b.onclick = () => {
          $("uwNotesBody").focus();
          document.execCommand(b.dataset.cmd, false, null);
        };
      });
      $("uwNotesImg").onclick = () => {
        const inp = document.createElement("input");
        inp.type = "file";
        inp.accept = "image/*";
        inp.onchange = () => {
          const f = inp.files[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => document.execCommand("insertImage", false, r.result);
          r.readAsDataURL(f);
        };
        inp.click();
      };
      $("uwNotesSave").onclick = () => {
        const html = $("uwNotesBody").innerHTML;
        const text = $("uwNotesBody").innerText.trim();
        examNotes[currentIndex] = text ? html : "";
        const cq = currentTest[currentIndex];
        if (cq)
          setGlobalNote(
            currentTestName,
            pulseQHash(cq.q),
            examNotes[currentIndex],
          );
        bootstrap.Modal.getInstance(modal)?.hide();
        updateExamNoteDisplay();
        saveTestProgress();
        uwToast(text ? "Izoh saqlandi" : "Izoh o'chirildi");
      };
      $("uwNotesDel").onclick = () => {
        $("uwNotesBody").innerHTML = "";
        examNotes[currentIndex] = "";
        const cq = currentTest[currentIndex];
        if (cq) setGlobalNote(currentTestName, pulseQHash(cq.q), "");
        bootstrap.Modal.getInstance(modal)?.hide();
        updateExamNoteDisplay();
        saveTestProgress();
        uwToast("Izoh o'chirildi");
      };

      /* drag + expand */
      let dragOff = null;
      const head = $("uwNotesDrag");
      head.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button") || e.target.id === "uwNotesFs") return;
        const dlg = $("uwNotesDialog");
        const r = dlg.getBoundingClientRect();
        dragOff = { x: e.clientX - r.left, y: e.clientY - r.top };
        dlg.style.position = "fixed";
        dlg.style.left = r.left + "px";
        dlg.style.top = r.top + "px";
        dlg.style.margin = "0";
        dlg.style.maxWidth = "92vw";
        const move = (ev) => {
          if (!dragOff) return;
          dlg.style.left = ev.clientX - dragOff.x + "px";
          dlg.style.top = Math.max(60, ev.clientY - dragOff.y) + "px";
        };
        const up = () => {
          dragOff = null;
          document.removeEventListener("pointermove", move);
          document.removeEventListener("pointerup", up);
        };
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", up);
      });
      $("uwNotesFs").onclick = () => {
        const dlg = $("uwNotesDialog");
        const big = dlg.style.maxWidth === "92vw" && dlg.dataset.big === "1";
        if (big) {
          dlg.style.maxWidth = "480px";
          dlg.style.inset = "";
          dlg.dataset.big = "";
        } else {
          dlg.style.maxWidth = "92vw";
          dlg.style.inset = "60px 3vw 70px 3vw";
          dlg.style.width = "auto";
          dlg.dataset.big = "1";
        }
      };
    }
    $("uwNotesBody").innerHTML = examNotes[currentIndex] || "";
    bootstrap.Modal.getOrCreateInstance(modal).show();
  }

  /* ================= SETTINGS PANEL ================= */
  function swRow(id, label, on) {
    return `<div class="uw-row"><div class="d-flex justify-content-between align-items-center">
      <label style="margin:0">${label}</label>
      <span class="uw-switch"><input type="checkbox" id="${id}" ${on ? "checked" : ""}><span class="sl"></span></span>
    </div></div>`;
  }

  function buildUWSettingsPanel() {
    const p = document.createElement("div");
    p.id = "uwSettingsPanel";
    p.innerHTML = `
      <div class="uw-sp-head">Settings <button id="uwSpClose">✕</button></div>
      <div class="uw-row"><label>Font Size</label>
        <div class="uw-ctl">
          <button class="uw-pill" id="uwFsMinus">A−</button>
          <span id="uwFsVal" style="flex:1;text-align:center;font-weight:700;color:#33415c">100%</span>
          <button class="uw-pill" id="uwFsPlus">A+</button>
        </div></div>
      <div class="uw-row"><label>Font weight</label>
        <div class="uw-ctl"><span style="font-size:11px;color:#94a3b8">A</span>
          <input type="range" id="uwFw" min="300" max="800" step="50">
          <button class="uw-pill" id="uwFwReset">Reset</button><span style="font-weight:800">A</span>
        </div></div>
      <div class="uw-row"><label>Color Theme</label>
        <div class="uw-ctl">
          <span class="uw-theme-dot" data-th="light" style="background:#fff"></span>
          <span class="uw-theme-dot" data-th="dark" style="background:#1e2430"></span>
          <span class="uw-theme-dot" data-th="sepia" style="background:#f4ecd8"></span>
        </div></div>
      ${swRow("uwSwSplit", "Split view")}
      ${swRow("uwSwUnsub", "Show unsubmitted question indicator", true)}
      ${swRow("uwSwTimer", "Show Timer", true)}
      ${swRow("uwSwBlur", "Stop time when browser is not in focus")}
      <div class="uw-row"><label>Line Width</label>
        <div class="uw-ctl"><input type="range" id="uwLw" min="50" max="100" value="100">
          <button class="uw-pill" id="uwLwReset">Reset</button><span id="uwLwVal" style="font-size:12px;font-weight:700;color:#33415c;width:38px">100%</span></div></div>
      <div class="uw-row"><label>Text Alignment</label>
        <div class="uw-ctl" id="uwTaWrap">
          ${["left", "center", "right", "justify"].map((a) => `<button class="uw-align-btn" data-ta="${a}" title="${a}"><i class="bi bi-align-${a === "justify" ? "justify" : a}"></i></button>`).join("")}
        </div></div>
      <div class="uw-row"><label>Image Alignment</label>
        <div class="uw-ctl" id="uwIaWrap">
          ${["left", "center", "right"].map((a) => `<button class="uw-align-btn" data-ia="${a}" title="${a}"><i class="bi bi-align-${a === "center" ? "center" : a}"></i></button>`).join("")}
        </div></div>
      ${swRow("uwSwSbSpace", "Save Space for Sidebar", true)}
      ${swRow("uwSwSbAuto", "Show Sidebar Automatically", true)}
      ${swRow("uwSwSbHover", "Show Sidebar by hovering over screen edge")}
    `;
    document.body.appendChild(p);
    $("uwSpClose").onclick = () => p.classList.remove("open");

    const steps = [0.9, 1, 1.12, 1.25];
    $("uwFsMinus").onclick = () => {
      let i = steps.indexOf(uwSet.fontScale);
      if (i < 0) i = 1;
      uwSet.fontScale = steps[Math.max(0, i - 1)];
      applyUWSettings();
    };
    $("uwFsPlus").onclick = () => {
      let i = steps.indexOf(uwSet.fontScale);
      if (i < 0) i = 1;
      uwSet.fontScale = steps[Math.min(steps.length - 1, i + 1)];
      applyUWSettings();
    };
    $("uwFw").oninput = (e) => {
      uwSet.fontWeight = Number(e.target.value);
      applyUWSettings();
    };
    $("uwFwReset").onclick = () => {
      uwSet.fontWeight = 500;
      applyUWSettings();
    };
    p.querySelectorAll("[data-th]").forEach(
      (d) =>
        (d.onclick = () => {
          uwSet.theme = d.dataset.th;
          applyUWSettings();
        }),
    );
    $("uwSwSplit").onchange = (e) => {
      uwSet.split = e.target.checked;
      applyUWSettings();
    };
    $("uwSwUnsub").onchange = (e) => {
      uwSet.showUnsubmitted = e.target.checked;
      saveUwSet();
      renderUWSidebar();
    };
    $("uwSwTimer").onchange = (e) => {
      uwSet.showTimer = e.target.checked;
      applyUWSettings();
    };
    $("uwSwBlur").onchange = (e) => {
      uwSet.stopOnBlur = e.target.checked;
      saveUwSet();
    };
    $("uwLw").oninput = (e) => {
      uwSet.lineWidth = Number(e.target.value);
      applyUWSettings();
    };
    $("uwLwReset").onclick = () => {
      uwSet.lineWidth = 100;
      applyUWSettings();
    };
    $("uwTaWrap")
      .querySelectorAll("[data-ta]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            uwSet.textAlign = b.dataset.ta;
            applyUWSettings();
          }),
      );
    $("uwIaWrap")
      .querySelectorAll("[data-ia]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            uwSet.imgAlign = b.dataset.ia;
            applyUWSettings();
          }),
      );
    $("uwSwSbSpace").onchange = (e) => {
      uwSet.sidebarSpace = e.target.checked;
      applyUWSettings();
    };
    $("uwSwSbAuto").onchange = (e) => {
      uwSet.sidebarAuto = e.target.checked;
      saveUwSet();
      document.body.classList.toggle("uw-sidebar-open", uwSet.sidebarAuto);
    };
    $("uwSwSbHover").onchange = (e) => {
      uwSet.sidebarHover = e.target.checked;
      saveUwSet();
      document.body.classList.toggle("uw-sidebar-hover", uwSet.sidebarHover);
    };

    /* edge hover */
    const edge = document.createElement("div");
    edge.style.cssText =
      "position:fixed;left:0;top:52px;bottom:58px;width:8px;z-index:1054;";
    document.body.appendChild(edge);
    edge.addEventListener("mouseenter", () => {
      if (uwSet.sidebarHover) document.body.classList.add("uw-sidebar-open");
    });
    $("uwSidebar").addEventListener("mouseleave", () => {
      if (uwSet.sidebarHover && !uwSet.sidebarAuto)
        document.body.classList.remove("uw-sidebar-open");
    });
  }

  function applyUWSettings() {
    saveUwSet();
    examFontScale = uwSet.fontScale || 1;
    document.documentElement.style.setProperty(
      "--uw-hl",
      uwSet.highlightColor || "#fde047",
    );
    document.documentElement.style.setProperty(
      "--exam-font-scale",
      String(uwSet.fontScale || 1),
    );
    document.documentElement.style.setProperty(
      "--uw-fw",
      String(uwSet.fontWeight || 500),
    );
    document.documentElement.style.setProperty(
      "--uw-line",
      (uwSet.lineWidth || 100) + "%",
    );
    document.documentElement.style.setProperty(
      "--uw-ta",
      uwSet.textAlign || "left",
    );
    document.documentElement.style.setProperty(
      "--uw-ia",
      uwSet.imgAlign || "center",
    );

    document.body.classList.remove(
      "uw-theme-dark",
      "uw-theme-sepia",
      "uw-theme-light",
    );
    if (uwSet.theme === "dark") document.body.classList.add("uw-theme-dark");
    else if (uwSet.theme === "sepia")
      document.body.classList.add("uw-theme-sepia");
    else document.body.classList.add("uw-theme-light");

    document.body.classList.toggle("uw-split", !!uwSet.split);

    // Apply theme to split panes + question container
    const themeBg =
      uwSet.theme === "dark"
        ? "#1e2430"
        : uwSet.theme === "sepia"
          ? "#f4ecd8"
          : "#ffffff";
    const themeFg =
      uwSet.theme === "dark"
        ? "#e2e8f0"
        : uwSet.theme === "sepia"
          ? "#4b3a1e"
          : "#1e293b";
    document
      .querySelectorAll(
        "#question-container, .uw-split-left, .uw-split-right, body.exam-mode-active .mcq-option",
      )
      .forEach((el) => {
        if (!el) return;
        if (el.classList.contains("mcq-option")) {
          el.style.background = themeBg;
          el.style.color = themeFg;
        } else if (
          el.id === "question-container" &&
          el.classList.contains("uw-splitting")
        ) {
          el.style.background = uwSet.theme === "dark" ? "#0f1420" : "#eef2f8";
        } else {
          el.style.background = themeBg;
          el.style.color = themeFg;
        }
      });

    const t = $("timer");
    if (t) t.style.visibility = uwSet.showTimer ? "" : "hidden";

    if ($("uwFsVal"))
      $("uwFsVal").textContent = Math.round((uwSet.fontScale || 1) * 100) + "%";
    if ($("uwFw")) $("uwFw").value = uwSet.fontWeight || 500;
    if ($("uwLw")) {
      $("uwLw").value = uwSet.lineWidth || 100;
      $("uwLwVal").textContent = (uwSet.lineWidth || 100) + "%";
    }
    document
      .querySelectorAll(".uw-theme-dot")
      .forEach((d) =>
        d.classList.toggle("active", d.dataset.th === uwSet.theme),
      );
    document
      .querySelectorAll("#uwTaWrap [data-ta]")
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.ta === uwSet.textAlign),
      );
    document
      .querySelectorAll("#uwIaWrap [data-ia]")
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.ia === uwSet.imgAlign),
      );
    if ($("uwSwSplit")) $("uwSwSplit").checked = !!uwSet.split;
    if ($("uwSwTimer")) $("uwSwTimer").checked = !!uwSet.showTimer;
    if ($("uwSwUnsub")) $("uwSwUnsub").checked = !!uwSet.showUnsubmitted;
    if ($("uwSwBlur")) $("uwSwBlur").checked = !!uwSet.stopOnBlur;
    if ($("uwSwSbSpace")) $("uwSwSbSpace").checked = !!uwSet.sidebarSpace;
    if ($("uwSwSbAuto")) $("uwSwSbAuto").checked = !!uwSet.sidebarAuto;
    if ($("uwSwSbHover")) $("uwSwSbHover").checked = !!uwSet.sidebarHover;

    try {
      applyExamFontScale();
    } catch (e) {}
    applySplitNow();
  }

  function toggleUWSettings() {
    $("uwSettingsPanel")?.classList.toggle("open");
  }

  /* ---------------- split view ---------------- */
  function initSplitObserver() {
    const container = $("question-container");
    if (!container || __splitObs) return;
    __splitObs = new MutationObserver(() => {
      if (!__splitApplying) applySplitNow();
    });
    __splitObs.observe(container, { childList: true, subtree: true });
  }

  function applySplitNow() {
    const container = $("question-container");
    if (!container) return;
    __splitApplying = true;
    try {
      const expl = container.querySelector(".mcq-explanation");
      // Auto-enable split in Study mode when an explanation exists
      const wantSplit =
        !!uwSet.split ||
        (!isExamStrictMode() && !!expl) ||
        (!isExamStrictMode() && answerChecked);

      if (!wantSplit) {
        // tear down if present
        const wrap0 = container.querySelector(".uw-split-wrap");
        if (wrap0) {
          const left0 = wrap0.querySelector(".uw-split-left");
          const right0 = wrap0.querySelector(".uw-split-right");
          while (left0 && left0.firstChild)
            container.appendChild(left0.firstChild);
          if (right0) {
            right0
              .querySelectorAll(".mcq-explanation")
              .forEach((n) => container.appendChild(n));
          }
          wrap0.remove();
          container.classList.remove("uw-splitting");
        }
        return;
      }

      let wrap = container.querySelector(".uw-split-wrap");
      if (!wrap) {
        container.classList.add("uw-splitting");
        wrap = document.createElement("div");
        wrap.className = "uw-split-wrap";
        const left = document.createElement("div");
        left.className = "uw-split-left";
        const right = document.createElement("div");
        right.className = "uw-split-right";
        const head = document.createElement("div");
        head.className = "uw-expl-head";
        head.innerHTML =
          '<span>Explanation:</span><button type="button" class="uw-ai-tutor" id="uwAiTutorBtn">Consult AI Tutor</button>';
        right.appendChild(head);
        const ph = document.createElement("div");
        ph.className = "uw-expl-placeholder";
        ph.textContent = isExamStrictMode()
          ? "Explanations are hidden in Exam mode."
          : "Answer the question to see the explanation.";
        right.appendChild(ph);
        wrap.appendChild(left);
        wrap.appendChild(right);
        while (container.firstChild) left.appendChild(container.firstChild);
        container.appendChild(wrap);
        head.querySelector("#uwAiTutorBtn")?.addEventListener("click", () => {
          uwToast("AI Tutor — tez orada");
        });
      }

      const right = wrap.querySelector(".uw-split-right");
      const left = wrap.querySelector(".uw-split-left");
      const explNow = container.querySelector(".mcq-explanation");
      if (right && explNow && !right.contains(explNow)) {
        right.querySelector(".uw-expl-placeholder")?.remove();
        // hide the "Izoh" title inside explanation — right pane already has header
        const t = explNow.querySelector(".mcq-explanation-title");
        if (t) t.style.display = "none";
        right.appendChild(explNow);
      }
      // keep controls on left
      if (left) {
        left
          .querySelectorAll(
            ".exam-feedback, .mcq-next-btn, .mcq-check-btn, #case-controls",
          )
          .forEach((n) => {
            if (n.parentNode !== left) left.appendChild(n);
          });
      }
      // exam mode: never keep explanation visible on the right
      if (isExamStrictMode() && right) {
        right.querySelectorAll(".mcq-explanation").forEach((n) => n.remove());
        if (!right.querySelector(".uw-expl-placeholder")) {
          const ph = document.createElement("div");
          ph.className = "uw-expl-placeholder";
          ph.textContent = "Explanations are hidden in Exam mode.";
          right.appendChild(ph);
        }
      }
    } finally {
      setTimeout(() => (__splitApplying = false), 0);
    }
  }

  /* ---------------- keyboard ---------------- */
  function uwKeyHandler(e) {
    if (!document.body.classList.contains("exam-mode-active")) return;
    if (e.target.matches("input, textarea, [contenteditable]")) return;
    if ($("uwNotesModal")?.classList.contains("show")) return;
    const k = e.key.toLowerCase();
    const letters = ["a", "b", "c", "d", "e", "f"];
    const q = currentTest[currentIndex];
    if (letters.includes(k) || ["1", "2", "3", "4", "5", "6"].includes(k)) {
      if (q && !answerChecked && !examQuestionResults[currentIndex]) {
        const idx = letters.includes(k) ? letters.indexOf(k) : Number(k) - 1;
        if (idx < q.a.length) selectAnswer(idx);
        e.preventDefault();
      }
      return;
    }
    switch (k) {
      case "enter":
        if (!answerChecked && selectedAnswerIndex !== null)
          checkCurrentAnswer();
        else if (answerChecked) uwNext();
        e.preventDefault();
        break;
      case "arrowright":
        uwNext();
        e.preventDefault();
        break;
      case "arrowleft":
        uwPrev();
        e.preventDefault();
        break;
      case "f":
        toggleExamFlag();
        renderUWSidebar();
        refreshUWHeader();
        break;
      case "n":
        openUWNotesImpl();
        break;
      case "h":
        toggleUWMarker();
        break;
      case "escape":
        document.body.classList.remove("uw-sidebar-open");
        $("uwSettingsPanel")?.classList.remove("open");
        break;
    }
  }

  /* ============================================================================
     OVERRIDES — replace your old header/bottom-bar/notes/settings functions
  ============================================================================ */
  showExamHeader = function () {
    injectUWStyles();
    buildUW();
    document.documentElement.classList.add("exam-mode-active");
    document.body.classList.add("exam-mode-active");
    document.body.style.overflowX = "hidden";
    setSiteChromeVisible(false);
    const old =
      $("exam-bar") || document.querySelector("#test-screen .tg-test-header");
    if (old) old.style.display = "none";
    $("uw-topbar").style.display = "flex";
    $("uw-bottombar").style.display = "flex";
    $("uwSidebar").style.display = "block";
    ensureExamSelectionToolbar();
    refreshUWHeader();
    renderUWSidebar();
    ensureExamModeToggle();
    ensureLangToggle();
  };

  hideExamHeader = function () {
    document.documentElement.classList.remove("exam-mode-active");
    document.body.classList.remove("exam-mode-active", "exam-highlight-mode");
    document.body.style.overflowX = "";
    setSiteChromeVisible(true);
    ["uw-topbar", "uw-bottombar", "uwSidebar"].forEach((id) => {
      const el = $(id);
      if (el) el.style.display = "none";
    });
    $("uwSettingsPanel")?.classList.remove("open");
    hideExamSelectionToolbar(true);
  };

  function refreshUWElapsed() {
    const el = $("uwElapsedTime");
    if (!el) return;
    let elapsed = 0;
    if (sessionStartTime) {
      elapsed = Math.max(
        0,
        Math.floor((Date.now() - sessionStartTime.getTime()) / 1000),
      );
    } else if (
      typeof totalTestTime === "number" &&
      typeof timeLeft === "number"
    ) {
      elapsed = Math.max(0, totalTestTime - timeLeft);
    }
    const h = Math.floor(elapsed / 3600);
    const m = Math.floor((elapsed % 3600) / 60);
    const s = elapsed % 60;
    el.textContent =
      String(h).padStart(2, "0") +
      ":" +
      String(m).padStart(2, "0") +
      ":" +
      String(s).padStart(2, "0");
  }

  updateExamHeader = function () {
    refreshUWHeader();
    refreshUWElapsed();
    const timerEl = $("timer");
    if (timerEl) {
      // UWorld puts elapsed on the bottom bar; hide the old top timer chip
      timerEl.style.display = "none";
    }
    ensureExamModeToggle();
    ensureLangToggle();
    updateExamModeToggleUI();
    renderUWSidebar();
  };

  updateExamBottomBar = function () {
    /* replaced by refreshUWHeader */ refreshUWHeader();
  };

  openExamNotes = function () {
    openUWNotesImpl();
  };

  openExamSettings = function () {
    buildUWOnceAndOpen();
    function buildUWOnceAndOpen() {
      buildUW();
      toggleUWSettings();
    }
  };

  openExamNavigator = function () {
    buildUW();
    document.body.classList.toggle("uw-sidebar-open");
  };
})();
