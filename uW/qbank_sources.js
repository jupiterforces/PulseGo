/* ============================================================
   qbank_sources.js  —  PulseGo multi-source topic system
   ============================================================ */

window.QBANK_SOURCES = {
  brs: {
    id: "brs",
    title: "BRS",
    short: "BRS",
    color: "#3b82f6",
  },
  bnb: {
    id: "bnb",
    title: "Boards & Beyond",
    short: "BnB",
    color: "#10b981",
  },
  firstaid: {
    id: "firstaid",
    title: "First Aid",
    short: "FA",
    color: "#f59e0b",
  },
  physio: {
    id: "physio",
    title: "Costanzo Physiology",
    short: "Physio",
    color: "#8b5cf6",
  },
  // easy to add later:
  // pathoma: { id: "pathoma", title: "Pathoma", short: "Pathoma", color: "#ef4444" },
};

/* Topic catalogs – keys are the IDs you put inside questions */
window.QBANK_TOPIC_CATALOG = {
  brs: {
    amino_acid_metabolism: { title: "Amino Acid Metabolism" },
    urea_cycle: { title: "Urea Cycle" },
    lysosomal_storage: { title: "Lysosomal Storage Diseases" },
    vitamin_deficiencies: { title: "Vitamin Deficiencies" },
    nucleotide_metabolism: { title: "Nucleotide Metabolism" },
    dna_replication: { title: "DNA Replication" },
    transcription: { title: "Transcription" },
    translation: { title: "Translation" },
  },
  bnb: {
    neutral_aa_transport: { title: "Neutral AA Transport (Hartnup)" },
    urea_cycle_disorders: { title: "Urea Cycle Disorders" },
    mucopolysaccharidoses: { title: "Mucopolysaccharidoses" },
    niacin_metabolism: { title: "Niacin / NAD Metabolism" },
    dna_structure_replication: { title: "DNA Structure & Replication" },
    gene_expression: { title: "Gene Expression" },
  },
  firstaid: {
    hartnup: { title: "Hartnup Disease" },
    otc_deficiency: { title: "OTC Deficiency" },
    hurler_syndrome: { title: "Hurler Syndrome" },
    dna_replication: { title: "DNA Replication" },
    vitamin_b3: { title: "Vitamin B3 (Niacin)" },
  },
  physio: {
    acid_base: { title: "Acid-Base Physiology" },
    membrane_transport: { title: "Membrane Transport" },
    // add more as needed
  },
};
