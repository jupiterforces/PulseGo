/* ============================================================================
   GLOBAL QBANK SYSTEM — PulseGo
   ----------------------------------------------------------------------------
   1) GLOBAL_QBANK  — EDIT THIS: subjects → topics → question file links
   2) QBank engine  — loads files, counts questions, filters, builds tests
   ----------------------------------------------------------------------------
   HOW TO LINK A QUESTION FILE:
     Your file (e.g. /anatomy/js/vertebra.js) just needs ONE line at the end:
         QBank.register("anatomy", "vertebra", VERTEBRA_QUESTIONS);
     Or expose a global array named after the topic — auto-registered on load.
   QUESTION FORMAT (same as your app):
     { q: "...", a: ["opt1","opt2",...], correct: 0,
       photo?: "img.png", img?: "exp.png", explanation?: "..." }
============================================================================ */

// const { title } = require("node:process");

// const { count } = require("node:console");

/* ============================ 1) DATABASE ================================= */
window.GLOBAL_QBANK = {
  anatomyuw: {
    title: "Anatomy",
    icon: "bi-person-standing",
    topics: {
      rheumatology_orthopedics_sports: {
        title: "Rheumatology / Orthopedics / Sports",
        source:
          "/anatomyuw/rheumatology_orthopedics_sports/rheumatology_orthopedics_sports.js",
        count: null,
      },
    },
  },
  behavioral: {
    title: "Behavioral Science",
    icon: "bi-person-badge",
  },
  embryology: {
    title: "Embryology",
    icon: "bi-person-standing",
    topics: {
      GI: {
        title: "Gastrointestinal system",
        source: "/embriology/embryology_gi/embryology_gi.js",
        count: null,
      },
      CV: {
        title: "Cardiovascular system",
        source: "/embriology/embryology_cv/embryology_cv.js",
        count: null,
      },
      EMBRYOLOGY_DERM: {
        title: "Dermatology",
        source: "/embriology/embryology_derm/embryology_derm.js",
        count: null,
      },
      EMBRYOLOGY_ENDO: {
        title: "Endocrine",
        source: "/embriology/embryology_endo/embryology_endo.js",
        count: null,
      },
      EMBRYOLOGY_ENT: {
        title: "Enteral Nutrition",
        source: "/embriology/embryology_ent/embryology_ent.js",
        count: null,
      },
      EMBRYOLOGY_FEMALE: {
        title: "Female Reproductive System",
        source: "/embriology/embryology_female/embryology_female.js",
        count: null,
      },
      EMBRYOLOGY_MALE: {
        title: "Male Reproductive System",
        source: "/embriology/embryology_male/embryology_male.js",
        count: null,
      },
      EMBRYOLOGY_MISC: {
        title: "Miscellaneous",

        source: "/embriology/embryology_misc/embryology_misc.js",
        count: null,
      },
      EMBRYOLOGY_NERV: {
        title: "Nervous System",
        source: "/embriology/embryology_nerv/embryology_nerv.js",
        count: null,
      },
      EMBRYOLOGY_RENAL: {
        title: "Renal System",
        source: "/embriology/embryology_renal/embryology_renal.js",
        count: null,
      },
      EMBRYOLOGY_PREG: {
        title: "Pregnancy",
        source: "/embriology/embryology_preg/embryology_preg.js",
        count: null,
      },
      EMBRYOLOGY_PULM: {
        title: "Pulmonary System",
        source: "/embriology/embryology_pulm/embryology_pulm.js",
        count: null,
      },
      EMBRYOLOGY_RHEUM: {
        title: "Rheumatology",
        source: "/embriology/embryology_rheum/embryology_rheum.js",
        count: null,
      },
      // heart:      { title: "Heart",       source: "/anatomy/js/heart.js",        count: 120 },
    },
  },
  genetics: {
    title: "Genetics",
    icon: "bi-dna",
    topics: {
      GENETICS_BIOCHEM: {
        title: "Genetics: Biochemistry (General Principles)",
        source: "/genetics/genetics_biochem_v2/genetics_biochem.js",
        count: null,
      },
      genetics_general_principles: {
        title: "Genetics: General Principles",
        source:
          "/genetics/genetics_general_principles/genetics_general_principles.js",
        count: null,
      },
      biostatistics_epidemiology: {
        title: "Biostatistics / Epidemiology",
        source:
          "/genetics/biostatistics_epidemiology/biostatistics_epidemiology.js",
        count: null,
      },
      cardiovascular_system: {
        title: "Cardiovascular System",
        source: "/genetics/cardiovascular_system/cardiovascular_system.js",
        count: null,
      },
      dermatology: {
        title: "Dermatology",
        source: "/genetics/dermatology/dermatology.js",
        count: null,
      },
      ear_nose_throat_ent: {
        title: "Ear, Nose, and Throat / Ent",
        source: "/genetics/ear_nose_throat_ent/ear_nose_throat_ent.js",
        count: null,
      },
      endocrine_diabetes_metabolism: {
        title: "Endocrine / Diabetes / Metabolism",
        source:
          "/genetics/endocrine_diabetes_metabolism/endocrine_diabetes_metabolism.js",
        count: null,
      },
      female_reproductive_system_breast: {
        title: "Female Reproductive System / Breast",
        source:
          "/genetics/female_reproductive_system_breast/female_reproductive_system_breast.js",
        count: null,
      },
      gastrointestinal_nutrition: {
        title: "Gastrointestinal / Nutrition",
        source:
          "/genetics/gastrointestinal_nutrition/gastrointestinal_nutrition.js",
        count: null,
      },
      hematology_oncology: {
        title: "Hematology / Oncology",
        source: "/genetics/hematology_oncology/hematology_oncology.js",
        count: null,
      },
      infectious_diseases: {
        title: "Infectious Diseases",
        source: "/genetics/infectious_diseases/infectious_diseases.js",
        count: null,
      },
      male_reproductive_system: {
        title: "Male Reproductive System",
        source:
          "/genetics/male_reproductive_system/male_reproductive_system.js",
        count: null,
      },
      miscellaneous_multisystem: {
        title: "Miscellaneous / Multisystem",
        source:
          "/genetics/miscellaneous_multisystem/miscellaneous_multisystem.js",
        count: null,
      },
      nervous_system: {
        title: "Nervous System",
        source: "/genetics/nervous_system/nervous_system.js",
        count: null,
      },
      pregnancy_childbirth_puerperium: {
        title: "Pregnancy / Childbirth / Puerperium",
        source:
          "/genetics/pregnancy_childbirth_puerperium/pregnancy_childbirth_puerperium.js",
        count: null,
      },
      pulmonary_critical_care: {
        title: "Pulmonary / Critical Care",
        source: "/genetics/pulmonary_critical_care/pulmonary_critical_care.js",
        count: null,
      },
      renal_urinary_system_electrolytes: {
        title: "Renal / Urinary System / Electrolytes",
        source:
          "/genetics/renal_urinary_system_electrolytes/renal_urinary_system_electrolytes.js",
        count: null,
      },
      rheumatology_orthopedics_sports: {
        title: "Rheumatology / Orthopedics / Sports",
        source:
          "/genetics/rheumatology_orthopedics_sports/rheumatology_orthopedics_sports.js",
        count: null,
      },
    },
  },
  physeology: {
    title: "Physiology",
    icon: "bi-activity",
    topics: {
      cardiovascular_system: {
        title: "Cardiovascular System",
        source: "/physeouw/cardiovascular_system/cardiovascular_system.js",
        count: null,
      },
      ear_nose_throat_ent: {
        title: "Ear, Nose, and Throat / ENT",
        source: "/physeouw/ear_nose_throat_ent/ear_nose_throat_ent.js",
        count: null,
      },
      female_reproductive_system_breast: {
        title: "Female Reproductive System / Breast",
        source:
          "/physeouw/female_reproductive_system_breast/female_reproductive_system_breast.js",
        count: null,
      },
      hematology_oncology: {
        title: "Hematology / Oncology",
        source: "/physeouw/hematology_oncology/hematology_oncology.js",
        count: null,
      },
      male_reproductive_system: {
        title: "Male Reproductive System",
        source:
          "/physeouw/male_reproductive_system/male_reproductive_system.js",
        count: null,
      },
      miscellaneous_multisystem: {
        title: "Miscellaneous / Multisystem",
        source:
          "/physeouw/miscellaneous_multisystem/miscellaneous_multisystem.js",
        count: null,
      },
      poisoning_environmental_exposure: {
        title: "Poisoning / Environmental Exposure",
        source:
          "/physeouw/poisoning_environmental_exposure/poisoning_environmental_exposure.js",
        count: null,
      },
      pregnancy_childbirth_puerperium: {
        title: "Pregnancy / Childbirth / Puerperium",
        source:
          "/physeouw/pregnancy_childbirth_puerperium/pregnancy_childbirth_puerperium.js",
        count: null,
      },
    },
  },
  biology: {
    title: "Biology",
    icon: "bi-dna",
    topics: {
      // genetics:  { title: "Genetics",    source: "/biology/js/genetics.js",     count: null },
    },
  },
  biochemistryuw: {
    title: "Biochemistry",
    icon: "bi-eyedropper",
    topics: {
      biochemistry_general_principles: {
        title: "Biochemistry: General Principles",
        source:
          "/biochemistryuw/biochemistry_general_principles/biochemistry_general_principles.js",
        count: null,
      },
      cardiovascular_system: {
        title: "Cardiovascular System",
        source:
          "/biochemistryuw/cardiovascular_system/cardiovascular_system.js",
        count: null,
      },
      endocrine_diabetes_metabolism: {
        title: "Endocrine / Diabetes / Metabolism",
        source:
          "/biochemistryuw/endocrine_diabetes_metabolism/endocrine_diabetes_metabolism.js",
        count: null,
      },
      gastrointestinal_nutrition: {
        title: "Gastrointestinal / Nutrition",
        source:
          "/biochemistryuw/gastrointestinal_nutrition/gastrointestinal_nutrition.js",
        count: null,
      },
      genetics_general_principles: {
        title: "Genetics: General Principles",
        source:
          "/biochemistryuw/genetics_general_principles/genetics_general_principles.js",
        count: null,
      },
      hematology_oncology: {
        title: "Hematology / Oncology",
        source: "/biochemistryuw/hematology_oncology/hematology_oncology.js",
        count: null,
      },
      infectious_diseases: {
        title: "Infectious Diseases",
        source: "/biochemistryuw/infectious_diseases/infectious_diseases.js",
        count: null,
      },
      miscellaneous_multisystem: {
        title: "Miscellaneous / Multisystem",
        source:
          "/biochemistryuw/miscellaneous_multisystem/miscellaneous_multisystem.js",
        count: null,
      },
      nervous_system: {
        title: "Nervous System",
        source: "/biochemistryuw/nervous_system/nervous_system.js",
        count: null,
      },
      poisoning_environmental_exposure: {
        title: "Poisoning / Environmental Exposure",
        source:
          "/biochemistryuw/poisoning_environmental_exposure/poisoning_environmental_exposure.js",
        count: null,
      },
      psychiatric_behavioral_substance_use_disorder: {
        title: "Psychiatric / Behavioral / Substance Use Disorder",
        source:
          "/biochemistryuw/psychiatric_behavioral_substance_use_disorder/psychiatric_behavioral_substance_use_disorder.js",
        count: null,
      },
      pulmonary_critical_care: {
        title: "Pulmonary / Critical Care",
        source:
          "/biochemistryuw/pulmonary_critical_care/pulmonary_critical_care.js",
        count: null,
      },
      renal_urinary_systems_electrolytes: {
        title: "Renal / Urinary Systems / Electrolytes",
        source:
          "/biochemistryuw/renal_urinary_systems_electrolytes/renal_urinary_systems_electrolytes.js",
        count: null,
      },
      rheumatology_orthopedics_sports: {
        title: "Rheumatology / Orthopedics / Sports",
        source:
          "/biochemistryuw/rheumatology_orthopedics_sports/rheumatology_orthopedics_sports.js",
        count: null,
      },
    },
  },
};

const QBANK_CONFIG = {
  MAX_QUESTIONS: 20, // hard cap for "number of questions"
  SEEN_KEY: "pulsego_qbank_seen_v1", // hashes of already-shown questions
  PENDING_KEY: "pulsego_qbank_pending", // selection handed to test page
  SESSIONS_KEY: "pulsego_sessions_v1", // global session ledger
  DATA_KEY: "pulsego_data_v1", // mistakes mirror
  FLAGS_KEY: "pulsego_flagged_v1", // NEW  { qHash: timestamp }
  NOTES_KEY: "pulsego_notes_v1",
};

/* ============================ 2) ENGINE =================================== */
window.QBank = (() => {
  const registry = {}; // subjectId -> topicId -> questions[]
  const scriptPromises = {}; // src -> Promise

  /* ---------- utils ---------- */
  function shuffle(arr) {
    return [...arr]
      .map((v) => ({ v, s: Math.random() }))
      .sort((a, b) => a.s - b.s)
      .map((x) => x.v);
  }
  function normText(s) {
    return String(s || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  }
  /** stable question hash — used for used/unused/mistakes/flagged matching */
  function qh(q) {
    const s = normText(typeof q === "string" ? q : q?.q);
    let h = 5381;
    for (let i = 0; i < s.length; i++)
      h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return "q" + h.toString(36);
  }
  function normalize(q) {
    return {
      q: q.q,
      a: Array.isArray(q.a) ? [...q.a] : [],
      correct: q.correct,
      photo: q.photo || q.image || q.qImg || null,
      img: q.img || q.explanationImg || q.explainImg || null,
      explanation: q.explanation || null,
      uz: q.uz || null,
      topics: q.topics && typeof q.topics === "object" ? { ...q.topics } : {}, // optional
    };
  }

  function questionsBySourceTopic(questions, sourceId, topicId) {
    return questions.filter((q) => q.topics?.[sourceId] === topicId);
  }

  /* ---------- registration ---------- */
  function register(subjectId, topicId, questions) {
    if (!Array.isArray(questions)) return;
    registry[subjectId] = registry[subjectId] || {};
    registry[subjectId][topicId] = questions.map(normalize);
  }
  /** auto-register from a global array named `topicId` (case-insensitive) */
  function autoRegister(subjectId, topicId) {
    for (const g of Object.keys(window)) {
      if (
        g.toLowerCase() === topicId.toLowerCase() &&
        Array.isArray(window[g])
      ) {
        register(subjectId, topicId, window[g]);
        return true;
      }
    }
    return false;
  }

  /* ---------- loading ---------- */
  function loadScript(src) {
    if (scriptPromises[src]) return scriptPromises[src];
    scriptPromises[src] = new Promise((resolve) => {
      if (document.querySelector(`script[data-qbank="${src}"]`))
        return resolve();
      const s = document.createElement("script");
      s.src = src;
      s.dataset.qbank = src;
      s.onload = () => resolve();
      s.onerror = () => {
        console.error("QBank: failed to load", src);
        resolve();
      };
      document.head.appendChild(s);
    });
    return scriptPromises[src];
  }
  async function loadTopic(subjectId, topicId) {
    if (registry[subjectId]?.[topicId]) return registry[subjectId][topicId];
    const def = GLOBAL_QBANK[subjectId]?.topics?.[topicId];
    if (!def) return null;
    if (def.source) await loadScript(def.source);
    if (!registry[subjectId]?.[topicId]) autoRegister(subjectId, topicId);
    return registry[subjectId]?.[topicId] || null;
  }
  async function loadSubject(subjectId) {
    const topics = GLOBAL_QBANK[subjectId]?.topics || {};
    await Promise.all(Object.keys(topics).map((t) => loadTopic(subjectId, t)));
    return allSubjectQuestions(subjectId);
  }
  function allSubjectQuestions(subjectId) {
    const topics = registry[subjectId] || {};
    return Object.values(topics).flat();
  }

  /* ---------- counts ---------- */
  function topicCount(subjectId, topicId) {
    return (
      registry[subjectId]?.[topicId]?.length ??
      GLOBAL_QBANK[subjectId]?.topics?.[topicId]?.count ??
      null
    );
  }
  function subjectCount(subjectId) {
    const t = registry[subjectId];
    if (t) return Object.values(t).flat().length;
    const manual = Object.values(GLOBAL_QBANK[subjectId]?.topics || {}).reduce(
      (a, x) => a + (x.count || 0),
      0,
    );
    return manual || null;
  }

  /* ---------- history pools (used / mistakes / flagged) ---------- */
  function getSeenSet() {
    try {
      return new Set(
        JSON.parse(localStorage.getItem(QBANK_CONFIG.SEEN_KEY) || "[]"),
      );
    } catch {
      return new Set();
    }
  }
  function markSeen(questions) {
    const set = getSeenSet();
    questions.forEach((q) => set.add(qh(q)));
    try {
      localStorage.setItem(
        QBANK_CONFIG.SEEN_KEY,
        JSON.stringify([...set].slice(-20000)),
      );
    } catch {}
  }
  function getMistakeSet() {
    const set = new Set();
    try {
      const d = JSON.parse(localStorage.getItem(QBANK_CONFIG.DATA_KEY) || "{}");
      (d.mistakes || []).forEach((m) => set.add(m.qHash || qh(m.q || m)));
    } catch {}
    return set;
  }
  function getFlaggedSet() {
    try {
      return new Set(
        Object.keys(
          JSON.parse(localStorage.getItem(QBANK_CONFIG.FLAGS_KEY) || "{}"),
        ),
      );
    } catch {
      return new Set();
    }
  }

  function getSkippedSet() {
    const set = new Set();
    try {
      const o = JSON.parse(localStorage.getItem("pulsego_unsolved_v1") || "{}");
      (o.sessions || []).forEach((s) =>
        (s.questions || []).forEach((u) => set.add(qh(u.q))),
      );
    } catch {}
    getSeenSet().forEach((h) => set.delete(h));
    return set;
  }

  function filterCounts(questions) {
    const seen = getSeenSet(),
      mis = getMistakeSet(),
      flg = getFlaggedSet(),
      skp = getSkippedSet();
    const c = {
      all: questions.length,
      unused: 0,
      used: 0,
      mistakes: 0,
      flagged: 0,
      skipped: 0,
      correct: 0,
    };
    questions.forEach((q) => {
      const h = qh(q),
        s = seen.has(h);
      if (s) c.used++;
      else c.unused++;
      if (mis.has(h)) c.mistakes++;
      if (flg.has(h)) c.flagged++;
      if (skp.has(h)) c.skipped++;
      if (s && !mis.has(h)) c.correct++;
    });
    return c;
  }

  /* ---------- THE BUILDER (multi subject/topic) ---------- */
  /**
   * @param {object} sel
   *   - Legacy: { subjectId, topicId|null, mode, count }
   *   - Multi:  { items: [{ subjectId, topicId|null }, ...], mode, count }
   * @returns { questions, available, mode, testName }
   */
  async function buildTest(sel) {
    const mode = sel.mode || "all";
    let questions = [];
    const labels = [];

    // ---------- NEW path (only when bytopicqbank sends this) ----------
    if (
      sel.bySourceTopics === true &&
      Array.isArray(sel.sourceTopics) &&
      sel.sourceTopics.length
    ) {
      const subjectIds = Object.keys(GLOBAL_QBANK || {});
      const all = [];

      for (const sid of subjectIds) {
        const topics = GLOBAL_QBANK[sid]?.topics || {};
        for (const tid of Object.keys(topics)) {
          const qs = (await loadTopic(sid, tid)) || [];
          all.push(...qs);
        }
      }

      // dedupe
      const seen = new Set();
      const unique = all.filter((q) => {
        const h = qh(q);
        if (seen.has(h)) return false;
        seen.add(h);
        return true;
      });

      // only questions that actually have matching topics
      questions = unique.filter((q) => {
        if (!q.topics || typeof q.topics !== "object") return false;
        return sel.sourceTopics.some((key) => {
          const [src, tid] = String(key).split("::");
          return src && tid && q.topics[src] === tid;
        });
      });

      labels.push("by-topic");
    }
    // ---------- OLD path (unchanged – your normal cases) ----------
    else {
      const items =
        Array.isArray(sel.items) && sel.items.length
          ? sel.items
          : sel.subjectId
            ? [{ subjectId: sel.subjectId, topicId: sel.topicId ?? null }]
            : [];

      if (!items.length) {
        return { questions: [], available: 0, mode, testName: "qbank" };
      }

      const seenHash = new Set();

      for (const it of items) {
        const qs = it.topicId
          ? (await loadTopic(it.subjectId, it.topicId)) || []
          : await loadSubject(it.subjectId);

        const subjTitle = GLOBAL_QBANK[it.subjectId]?.title || it.subjectId;
        const topicTitle = it.topicId
          ? GLOBAL_QBANK[it.subjectId]?.topics?.[it.topicId]?.title ||
            it.topicId
          : "butun fan";
        labels.push(`${subjTitle}/${topicTitle}`);

        qs.forEach((q) => {
          const h = qh(q);
          if (seenHash.has(h)) return;
          seenHash.add(h);
          questions.push(q);
        });
      }
    }

    // mode filter (same as before)
    const seenS = getSeenSet();
    const misS = getMistakeSet();
    const flgS = getFlaggedSet();
    const skpS = getSkippedSet();

    const filters = {
      all: () => true,
      unused: (h) => !seenS.has(h),
      used: (h) => seenS.has(h),
      mistakes: (h) => misS.has(h),
      flagged: (h) => flgS.has(h),
      skipped: (h) => skpS.has(h),
      correct: (h) => seenS.has(h) && !misS.has(h),
    };
    const keep = filters[mode] || filters.all;

    const pool = questions.filter((q) => keep(qh(q)));
    const available = pool.length;

    const n = Math.max(
      1,
      Math.min(
        Number(sel.count) || QBANK_CONFIG.MAX_QUESTIONS,
        QBANK_CONFIG.MAX_QUESTIONS,
        available || 1,
      ),
    );

    const picked = shuffle(pool)
      .slice(0, Math.min(n, pool.length))
      .map((q) => ({ ...q }));

    const testName = sel.name
      ? `qbank:${sel.name}`
      : labels.length === 1
        ? `qbank:${labels[0]}`
        : `qbank:${labels.length} pools`;

    return { questions: picked, available, mode, testName };
  }

  return {
    register,
    loadTopic,
    loadSubject,
    topicCount,
    subjectCount,
    filterCounts,
    buildTest,
    markSeen,
    qh,
    config: QBANK_CONFIG,
  };
})();
