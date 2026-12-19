/* ============================================================
   qbank_sources.js  —  PulseGo multi-source topic system
   Hierarchy: Source → Subject → Topic
   Selection keys remain "sourceId::topicId" (subjects are UI grouping only)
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

/* Topic catalogs – keys are the IDs you put inside questions.
   Structure: sourceId → subjectId → { title, topics: { topicId: { title } } }
*/
window.QBANK_TOPIC_CATALOG = {
  brs: {
    biochemistry: {
      title: "Biochemistry",
      topics: {
        amino_acid_metabolism: { title: "Amino Acid Metabolism" },
        urea_cycle: { title: "Urea Cycle" },
        lysosomal_storage: { title: "Lysosomal Storage Diseases" },
        vitamin_deficiencies: { title: "Vitamin Deficiencies" },
        nucleotide_metabolism: { title: "Nucleotide Metabolism" },
      },
    },
    molecular: {
      title: "Molecular Biology",
      topics: {
        dna_replication: { title: "DNA Replication" },
        transcription: { title: "Transcription" },
        translation: { title: "Translation" },
      },
    },
  },

  bnb: {
    biochemistry: {
      title: "Biochemistry",
      topics: {
        // DNA / nucleotides
        zinc_fingers: { title: "Zinc / Zinc Fingers" },
        pyrimidine_synthesis: {
          title: "Pyrimidine Synthesis (Orotic Aciduria)",
        },
        folate_and_vitamin_b12: { title: "Folate (B9) and Vitamin B12" },
        // Carbohydrates
        glucose_entry_into_cells: { title: "Glucose Entry into Cells (GLUT)" },
        glycolysis: {
          title: "Glycolysis (Lactic Acidosis, Muscle Cramps, LDH)",
        },
        gluconeogenesis: { title: "Gluconeogenesis" },
        glycogen_regulation: {
          title: "Glycogen Regulation (Muscle Contraction / Ca2+)",
        },
        glycogen_storage_diseases: { title: "Glycogen Storage Diseases" },
        hmp_shunt: { title: "HMP Shunt / Pentose Phosphate Pathway" },
        g6pd_deficiency: { title: "G6PD Deficiency" },
        fructose_metabolism: {
          title: "Fructose Metabolism (Fructosuria, HFI)",
        },
        galactose_metabolism: { title: "Galactose Metabolism (Galactosemia)" },
        // Pyruvate / TCA / ETC
        pdh_complex: { title: "Pyruvate Dehydrogenase Complex" },
        tca_cycle: { title: "TCA Cycle" },
        mitochondrial_disorders: { title: "Mitochondrial Disorders / mtDNA" },
        // Lipids / ketones / ethanol / fasting
        fatty_acid_synthesis: { title: "Fatty Acid Synthesis" },
        carnitine_shuttle: { title: "Carnitine Shuttle and Deficiencies" },
        fatty_acid_oxidation_disorders: {
          title: "Fatty Acid Oxidation Disorders (MCAD)",
        },
        ethanol_metabolism: { title: "Ethanol Metabolism" },
        fasting_starvation: { title: "Fasting / Starvation" },
        organic_acidemias: {
          title: "Organic Acidemias (Propionic / Methylmalonic)",
        },
        // Amino acids
        phenylketonuria: { title: "Phenylalanine / Phenylketonuria" },
        tetrahydrobiopterin_bh4: { title: "Tetrahydrobiopterin (BH4)" },
        neutral_aa_transport: { title: "Neutral AA Transport (Hartnup)" },
        homocysteine_metabolism: { title: "Homocysteine / Homocystinuria" },
        transamination_alanine_cycle: {
          title: "Aminotransferases / Alanine Cycle",
        },
        urea_cycle_disorders: { title: "Urea Cycle and Disorders" },
        // Vitamins
        thiamine_b1: { title: "Thiamine (B1)" },
        riboflavin_b2: { title: "Riboflavin (B2)" },
        niacin_metabolism: { title: "Niacin / NAD Metabolism" },
        vitamin_b6: { title: "Vitamin B6 (Pyridoxine)" },
        vitamin_c_collagen: { title: "Vitamin C / Collagen Synthesis" },
        // Lysosomal
        mucopolysaccharidoses: {
          title: "Mucopolysaccharidoses (Hurler / Hunter)",
        },
        i_cell_disease: { title: "I-cell Disease" },
        not_related_to_any: { title: "Not related to any BnB slide topic" },
      },
    },
    molecular: {
      title: "Molecular Biology",
      topics: {
        dna_structure_replication: { title: "DNA Structure & Replication" },
        gene_expression: { title: "Gene Expression" },
      },
    },
  },

  firstaid: {
    biochemistry: {
      title: "Biochemistry",
      topics: {
        hartnup: { title: "Hartnup Disease" },
        otc_deficiency: { title: "OTC Deficiency" },
        hurler_syndrome: { title: "Hurler Syndrome" },
        vitamin_b3: { title: "Vitamin B3 (Niacin)" },
      },
    },
    molecular: {
      title: "Molecular Biology",
      topics: {
        dna_replication: { title: "DNA Replication" },
      },
    },
  },

  physio: {
    physiology: {
      title: "Physiology",
      topics: {
        acid_base: { title: "Acid-Base Physiology" },
        membrane_transport: { title: "Membrane Transport" },
      },
    },
  },
};
