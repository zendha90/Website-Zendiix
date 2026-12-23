// Supplier configuration interfaces and defaults

export interface ExportRule {
  id: string;
  namePattern: string;
  isDefault: boolean;
  unit: string;
  minusStockQtyType: "fixed" | "formula";
  minusStockFixedQty: number;
  minusStockFormulaTarget: number;
  stockZeroQty: number;
  stockOneQty: number;
  stockTwoQty: number;
}

export interface SupplierExportConfig {
  supplier: string;
  formatTemplate:
    | "qty-unit-tab-code"
    | "qty-tab-code"
    | "code-tab-qty"
    | "code-tab-qty-unit"
    | "code-x-qty";
  rules: ExportRule[];
}

export interface ExportPreset {
  id: string;
  name: string;
  selectedSuppliers: string[];
  supplierConfigs: SupplierExportConfig[];
}

export const DEFAULT_SUPPLIER_EXPORT_CONFIGS: SupplierExportConfig[] = [
  {
    supplier: "S-KIM",
    formatTemplate: "qty-unit-tab-code",
    rules: [
      {
        id: "kim-clear",
        namePattern: "Clear",
        isDefault: false,
        unit: "botol",
        minusStockQtyType: "formula",
        minusStockFixedQty: 1,
        minusStockFormulaTarget: 4,
        stockZeroQty: 1,
        stockOneQty: 3,
        stockTwoQty: 4,
      },
      {
        id: "kim-normal",
        namePattern: "Normal",
        isDefault: false,
        unit: "pasang",
        minusStockQtyType: "fixed",
        minusStockFixedQty: 3,
        minusStockFormulaTarget: 3,
        stockZeroQty: 3,
        stockOneQty: 2,
        stockTwoQty: 0,
      },
      {
        id: "kim-default",
        namePattern: "Default",
        isDefault: true,
        unit: "pasang",
        minusStockQtyType: "fixed",
        minusStockFixedQty: 1,
        minusStockFormulaTarget: 4,
        stockZeroQty: 1,
        stockOneQty: 0,
        stockTwoQty: 0,
      },
    ],
  },
];

export type IncomingPasteFormatType =
  | "qty-unit-name"
  | "name-qty-unit"
  | "tab-qty-name"
  | "normal-minus-sisse"
  | "kim-multiline"
  | "shopee-invoice";

export type DoubleQtyRuleMode =
  | "off"
  | "unit_and_keyword"
  | "unit_or_keyword"
  | "unit_only"
  | "keyword_only"
  | "always";

export interface SupplierTextReplacement {
  old: string;
  new: string;
}

export interface SupplierConfig {
  id?: string;
  name?: string;
  description?: string;
  defaultSupplierTag?: string;
  pasteFormat?: IncomingPasteFormatType;
  samplePlaceholder?: string;
  doubleQtyMode?: DoubleQtyRuleMode;
  doubleMultiplier?: number;
  doubleUnits: string[];
  doubleKeywords: string[];
  unwantedWords?: string[];
  skipLineKeywords?: string[];
  stripPriceAtEnd?: boolean;
  stripCheckmarks?: boolean;
  productLineKeywords?: string[];
  replacements?: SupplierTextReplacement[];
  isBuiltIn?: boolean;
}

export interface SupplierIncomingProfile extends SupplierConfig {
  id: string;
  name: string;
  description: string;
  defaultSupplierTag: string;
  pasteFormat: IncomingPasteFormatType;
  samplePlaceholder: string;
  doubleQtyMode: DoubleQtyRuleMode;
  doubleMultiplier: number;
  doubleUnits: string[];
  doubleKeywords: string[];
  unwantedWords: string[];
  skipLineKeywords: string[];
  stripPriceAtEnd: boolean;
  stripCheckmarks: boolean;
  productLineKeywords: string[];
  replacements: SupplierTextReplacement[];
  isBuiltIn: boolean;
}

export const PASTE_FORMAT_OPTIONS: {
  value: IncomingPasteFormatType;
  label: string;
  shortLabel: string;
  example: string;
}[] = [
  {
    value: "qty-unit-name",
    label: "Qty + Satuan di Awal Baris",
    shortLabel: "1psg Nama",
    example: "2 psg Maki Gray -1.00\n1 btl X2 Comfort 60ml",
  },
  {
    value: "name-qty-unit",
    label: "Nama Produk + Qty di Akhir",
    shortLabel: "Nama x2 / 2psg",
    example: "Maki Gray -1.00 2psg\nX2 Comfort 60ml x3\nNew More Dubai (2)",
  },
  {
    value: "tab-qty-name",
    label: "Tabel / Spreadsheet (Tab / Koma)",
    shortLabel: "Qty [TAB] Nama",
    example: "2\tMaki Gray -1.00\nMaki Brown Normal\t3",
  },
  {
    value: "normal-minus-sisse",
    label: "Format Sisse (NORMAL / MINUS + Langsung)",
    shortLabel: "NORMAL/MINUS Sisse",
    example:
      "1psg Softlens JISSEO Idol Desire Ocean Blue -3.50\nNORMAL sisse gray 10 Rp50000\nMINUS sisse blue 350 5 Rp60000",
  },
  {
    value: "kim-multiline",
    label: "Multi-Baris KIM (Nama lalu Qty X Rp...)",
    shortLabel: "KIM Multi-baris",
    example: "KIM TRAPZ GRAY\n1 X Rp50000\nITEM LAIN\n-2",
  },
  {
    value: "shopee-invoice",
    label: "Invoice Shopee (Nama / Variasi / xQty / Rp)",
    shortLabel: "Invoice Shopee",
    example: "MSBS Softlens Maki\nVariasi: Gray -1.00\nx1\nRp45.000",
  },
];

export const DOUBLE_QTY_MODE_OPTIONS: {
  value: DoubleQtyRuleMode;
  label: string;
  desc: string;
}[] = [
  {
    value: "off",
    label: "Nonaktif (1x)",
    desc: "Qty tidak pernah dikalikan otomatis",
  },
  {
    value: "unit_and_keyword",
    label: "Satuan & Kata Kunci Cocok",
    desc: "Kalikan qty jika satuan DAN kata kunci produk sama-sama cocok",
  },
  {
    value: "unit_or_keyword",
    label: "Satuan ATAU Kata Kunci Cocok",
    desc: "Kalikan qty jika salah satu satuan atau kata kunci cocok",
  },
  {
    value: "unit_only",
    label: "Hanya Berdasarkan Satuan",
    desc: "Kalikan qty setiap kali satuan cocok (misal: pasang/psg)",
  },
  {
    value: "keyword_only",
    label: "Hanya Berdasarkan Kata Kunci",
    desc: "Kalikan qty setiap kali nama produk mengandung kata kunci",
  },
  {
    value: "always",
    label: "Selalu Kalikan Semua Baris",
    desc: "Semua baris dari supplier ini otomatis dikalikan faktor pengali",
  },
];

export const DEFAULT_SHOPEE_PRODUCT_KEYWORDS = [
  "MSBS",
  "Softlens Case",
  "Kotak",
  "Tempat Softlens",
  "Softlens",
  "FREE",
  "Case Softlens",
];

export interface AllSupplierConfigs {
  akumaucantik: SupplierConfig;
  anna: SupplierConfig;
  shopee: SupplierConfig;
  sisse: SupplierConfig;
  kim: SupplierConfig;
}

export const DEFAULT_SUPPLIER_CONFIGS: AllSupplierConfigs = {
  akumaucantik: {
    id: "akumaucantik",
    name: "akumaucantik",
    description: "1psg Maki Gray",
    defaultSupplierTag: "S-akumaucantik",
    pasteFormat: "qty-unit-name",
    samplePlaceholder:
      "Contoh:\n2 psg maki\n1 psg matake\n❌ 1 psg emma (ini diskip karena silang)",
    doubleQtyMode: "unit_and_keyword",
    doubleMultiplier: 2,
    doubleUnits: ["pasang", "psg"],
    doubleKeywords: ["maki", "matake", "emma", "veronica", "clear"],
    unwantedWords: [],
    skipLineKeywords: ["❌"],
    stripPriceAtEnd: true,
    stripCheckmarks: true,
    productLineKeywords: [],
    replacements: [],
    isBuiltIn: true,
  },
  anna: {
    id: "anna",
    name: "anna",
    description: "1psg / 1btl Anna",
    defaultSupplierTag: "S-ANNA",
    pasteFormat: "qty-unit-name",
    samplePlaceholder:
      "Contoh:\n2 pasang anna black -0.00\n1 botol anna gray -1.50",
    doubleQtyMode: "unit_only",
    doubleMultiplier: 2,
    doubleUnits: ["pasang"],
    doubleKeywords: [],
    unwantedWords: [],
    skipLineKeywords: ["❌"],
    stripPriceAtEnd: true,
    stripCheckmarks: true,
    productLineKeywords: [],
    replacements: [],
    isBuiltIn: true,
  },
  shopee: {
    id: "shopee",
    name: "shopee",
    description: "Format Invoice Shopee",
    defaultSupplierTag: "",
    pasteFormat: "shopee-invoice",
    samplePlaceholder:
      "Contoh:\nMSBS Softlens Maki\nVariasi: Gray -1.00\nx1\nRp45.000",
    doubleQtyMode: "keyword_only",
    doubleMultiplier: 2,
    doubleUnits: [],
    doubleKeywords: ["Matake", "Maki", "Mini Emma", "Trapezium"],
    unwantedWords: [
      "-1 LENS/BTL/BOX",
      "-1 LENS/BTL/BO",
      "|",
      "X2 CLEAR 12 BULAN,",
      "( ½ Pasang )",
      "( ½ pasang )",
    ],
    skipLineKeywords: ["❌"],
    stripPriceAtEnd: false,
    stripCheckmarks: true,
    productLineKeywords: [...DEFAULT_SHOPEE_PRODUCT_KEYWORDS],
    replacements: [],
    isBuiltIn: true,
  },
  sisse: {
    id: "sisse",
    name: "sisse",
    description: "NORMAL/MINUS Sisse",
    defaultSupplierTag: "S-SISSE",
    pasteFormat: "normal-minus-sisse",
    samplePlaceholder:
      "Contoh:\n1psg Softlens JISSEO Idol Desire Ocean Blue -3.50\n5psg Softlens JISSEO Idol Desire Amber Gray -0.00\nNORMAL sisse gray 10 Rp50000\nMINUS sisse blue 350 5 Rp60000",
    doubleQtyMode: "unit_and_keyword",
    doubleMultiplier: 2,
    doubleUnits: [],
    doubleKeywords: [],
    unwantedWords: [],
    skipLineKeywords: ["❌"],
    stripPriceAtEnd: true,
    stripCheckmarks: true,
    productLineKeywords: [],
    replacements: [],
    isBuiltIn: true,
  },
  kim: {
    id: "kim",
    name: "kim",
    description: "KIM TRAPZ / 1 X Rp...",
    defaultSupplierTag: "S-KIM",
    pasteFormat: "kim-multiline",
    samplePlaceholder: "Contoh:\nKIM TRAPZ GRAY\n1 X Rp50000\nITEM LAIN\n-2",
    doubleQtyMode: "keyword_only",
    doubleMultiplier: 2,
    doubleUnits: [],
    doubleKeywords: ["TRAPZ"],
    unwantedWords: [],
    skipLineKeywords: ["❌"],
    stripPriceAtEnd: false,
    stripCheckmarks: true,
    productLineKeywords: [],
    replacements: [],
    isBuiltIn: true,
  },
};

export const INCOMING_PROFILES_STORAGE_KEY = "incomingSupplierProfiles_v2";

export function normalizeSupplierProfile(
  raw: Partial<SupplierConfig>,
  fallback?: SupplierConfig
): SupplierIncomingProfile {
  const base = fallback || {
    id: raw.id || `supplier-${Date.now()}`,
    name: raw.name || "Supplier Baru",
    description: raw.description || "Format Kustom",
    defaultSupplierTag: "",
    pasteFormat: "qty-unit-name" as IncomingPasteFormatType,
    samplePlaceholder: "Contoh:\n2 psg Nama Produk -0.00",
    doubleQtyMode: "unit_and_keyword" as DoubleQtyRuleMode,
    doubleMultiplier: 2,
    doubleUnits: [],
    doubleKeywords: [],
    unwantedWords: [],
    skipLineKeywords: ["❌"],
    stripPriceAtEnd: true,
    stripCheckmarks: true,
    productLineKeywords: [...DEFAULT_SHOPEE_PRODUCT_KEYWORDS],
    replacements: [],
    isBuiltIn: false,
  };

  const mergedUnits = Array.isArray(raw.doubleUnits)
    ? raw.doubleUnits
    : base.doubleUnits || [];
  const mergedKeywords = Array.isArray(raw.doubleKeywords)
    ? raw.doubleKeywords
    : base.doubleKeywords || [];

  return {
    id: raw.id || base.id || `supplier-${Date.now()}`,
    name: raw.name ?? base.name ?? "Supplier",
    description: raw.description ?? base.description ?? "",
    defaultSupplierTag: raw.defaultSupplierTag ?? base.defaultSupplierTag ?? "",
    pasteFormat: raw.pasteFormat || base.pasteFormat || "qty-unit-name",
    samplePlaceholder: raw.samplePlaceholder ?? base.samplePlaceholder ?? "",
    doubleQtyMode: raw.doubleQtyMode || base.doubleQtyMode || "off",
    doubleMultiplier:
      typeof raw.doubleMultiplier === "number" && raw.doubleMultiplier >= 1
        ? raw.doubleMultiplier
        : base.doubleMultiplier || 2,
    doubleUnits: [...mergedUnits],
    doubleKeywords: [...mergedKeywords],
    unwantedWords: Array.isArray(raw.unwantedWords)
      ? [...raw.unwantedWords]
      : [...(base.unwantedWords || [])],
    skipLineKeywords: Array.isArray(raw.skipLineKeywords)
      ? [...raw.skipLineKeywords]
      : [...(base.skipLineKeywords || ["❌"])],
    stripPriceAtEnd:
      raw.stripPriceAtEnd !== undefined
        ? raw.stripPriceAtEnd
        : base.stripPriceAtEnd !== false,
    stripCheckmarks:
      raw.stripCheckmarks !== undefined
        ? raw.stripCheckmarks
        : base.stripCheckmarks !== false,
    productLineKeywords: Array.isArray(raw.productLineKeywords)
      ? [...raw.productLineKeywords]
      : [...(base.productLineKeywords || DEFAULT_SHOPEE_PRODUCT_KEYWORDS)],
    replacements: Array.isArray(raw.replacements)
      ? raw.replacements.map((r) => ({ old: String(r.old || ""), new: String(r.new || "") }))
      : [...(base.replacements || [])],
    isBuiltIn: raw.isBuiltIn !== undefined ? raw.isBuiltIn : Boolean(base.isBuiltIn),
  };
}

export function getDefaultSupplierProfiles(): SupplierIncomingProfile[] {
  const keys: (keyof AllSupplierConfigs)[] = [
    "akumaucantik",
    "anna",
    "shopee",
    "sisse",
    "kim",
  ];
  return keys.map((k) =>
    normalizeSupplierProfile(DEFAULT_SUPPLIER_CONFIGS[k], DEFAULT_SUPPLIER_CONFIGS[k])
  );
}

export function loadSupplierProfilesFromStorage(): SupplierIncomingProfile[] {
  const defaults = getDefaultSupplierProfiles();
  try {
    const savedV2 = localStorage.getItem(INCOMING_PROFILES_STORAGE_KEY);
    if (savedV2) {
      const parsed = JSON.parse(savedV2);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const byId = new Map<string, SupplierIncomingProfile>();
        for (const item of parsed) {
          if (!item || !item.id) continue;
          const builtInDefault = (
            DEFAULT_SUPPLIER_CONFIGS as unknown as Record<string, SupplierConfig | undefined>
          )[item.id];
          byId.set(item.id, normalizeSupplierProfile(item, builtInDefault));
        }
        // Ensure all 5 built-in profiles still exist if missing
        for (const def of defaults) {
          if (!byId.has(def.id)) {
            byId.set(def.id, def);
          }
        }
        return Array.from(byId.values());
      }
    }

    // Legacy migration from supplierDoubleConfigs & replacementKim
    const legacySaved = localStorage.getItem("supplierDoubleConfigs");
    const legacyKimRepsRaw = localStorage.getItem("replacementKim");
    let legacyKimReps: SupplierTextReplacement[] = [];
    if (legacyKimRepsRaw) {
      try {
        const parsedReps = JSON.parse(legacyKimRepsRaw);
        if (Array.isArray(parsedReps)) legacyKimReps = parsedReps;
      } catch {}
    }

    if (legacySaved) {
      const parsedLegacy = JSON.parse(legacySaved);
      return defaults.map((def) => {
        const override = parsedLegacy?.[def.id] || {};
        const merged = normalizeSupplierProfile(
          {
            ...override,
            id: def.id,
            replacements:
              def.id === "kim" && legacyKimReps.length > 0
                ? legacyKimReps
                : override.replacements,
          },
          def
        );
        return merged;
      });
    }

    if (legacyKimReps.length > 0) {
      return defaults.map((def) =>
        def.id === "kim" ? { ...def, replacements: legacyKimReps } : def
      );
    }
  } catch {
    // Fall back to defaults cleanly
  }
  return defaults;
}

export function saveSupplierProfilesToStorage(profiles: SupplierIncomingProfile[]) {
  try {
    localStorage.setItem(INCOMING_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    // Also mirror built-ins to legacy keys for backwards compatibility
    const legacyMap: Record<string, SupplierConfig> = {};
    for (const key of ["akumaucantik", "anna", "shopee", "sisse", "kim"] as const) {
      const found = profiles.find((p) => p.id === key);
      if (found) {
        legacyMap[key] = found;
        if (key === "kim") {
          localStorage.setItem("replacementKim", JSON.stringify(found.replacements || []));
        }
      }
    }
    if (Object.keys(legacyMap).length > 0) {
      localStorage.setItem("supplierDoubleConfigs", JSON.stringify(legacyMap));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface WeekDef {
  month: number;
  monthName: string;
  week: number;
  startDay: number;
  endDay: number;
}

export const WEEKS_DEFINITION: WeekDef[] = [
  { month: 1, monthName: "JANUARY", week: 1, startDay: 1, endDay: 10 }, // adjusted so Jan 1-3 is not neglected
  { month: 1, monthName: "JANUARY", week: 2, startDay: 11, endDay: 17 },
  { month: 1, monthName: "JANUARY", week: 3, startDay: 18, endDay: 24 },
  { month: 1, monthName: "JANUARY", week: 4, startDay: 25, endDay: 31 },

  { month: 2, monthName: "FEBRUARY", week: 1, startDay: 1, endDay: 7 },
  { month: 2, monthName: "FEBRUARY", week: 2, startDay: 8, endDay: 14 },
  { month: 2, monthName: "FEBRUARY", week: 3, startDay: 15, endDay: 21 },
  { month: 2, monthName: "FEBRUARY", week: 4, startDay: 22, endDay: 28 },

  { month: 3, monthName: "MARCH", week: 1, startDay: 1, endDay: 7 },
  { month: 3, monthName: "MARCH", week: 2, startDay: 8, endDay: 14 },
  { month: 3, monthName: "MARCH", week: 3, startDay: 15, endDay: 21 },
  { month: 3, monthName: "MARCH", week: 4, startDay: 22, endDay: 31 },

  { month: 4, monthName: "APRIL", week: 1, startDay: 1, endDay: 7 },
  { month: 4, monthName: "APRIL", week: 2, startDay: 8, endDay: 14 },
  { month: 4, monthName: "APRIL", week: 3, startDay: 15, endDay: 21 },
  { month: 4, monthName: "APRIL", week: 4, startDay: 22, endDay: 30 },

  { month: 5, monthName: "MAY", week: 1, startDay: 1, endDay: 7 },
  { month: 5, monthName: "MAY", week: 2, startDay: 8, endDay: 14 },
  { month: 5, monthName: "MAY", week: 3, startDay: 15, endDay: 21 },
  { month: 5, monthName: "MAY", week: 4, startDay: 22, endDay: 31 },

  { month: 6, monthName: "JUNE", week: 1, startDay: 1, endDay: 7 },
  { month: 6, monthName: "JUNE", week: 2, startDay: 8, endDay: 14 },
  { month: 6, monthName: "JUNE", week: 3, startDay: 15, endDay: 21 },
  { month: 6, monthName: "JUNE", week: 4, startDay: 22, endDay: 30 },

  { month: 7, monthName: "JULY", week: 1, startDay: 1, endDay: 7 },
  { month: 7, monthName: "JULY", week: 2, startDay: 8, endDay: 14 },
  { month: 7, monthName: "JULY", week: 3, startDay: 15, endDay: 21 },
  { month: 7, monthName: "JULY", week: 4, startDay: 22, endDay: 31 },

  { month: 8, monthName: "AUGUST", week: 1, startDay: 1, endDay: 7 },
  { month: 8, monthName: "AUGUST", week: 2, startDay: 8, endDay: 14 },
  { month: 8, monthName: "AUGUST", week: 3, startDay: 15, endDay: 21 },
  { month: 8, monthName: "AUGUST", week: 4, startDay: 22, endDay: 31 },

  { month: 9, monthName: "SEPTEMBER", week: 1, startDay: 1, endDay: 7 },
  { month: 9, monthName: "SEPTEMBER", week: 2, startDay: 8, endDay: 14 },
  { month: 9, monthName: "SEPTEMBER", week: 3, startDay: 15, endDay: 21 },
  { month: 9, monthName: "SEPTEMBER", week: 4, startDay: 22, endDay: 30 },

  { month: 10, monthName: "OCTOBER", week: 1, startDay: 1, endDay: 7 },
  { month: 10, monthName: "OCTOBER", week: 2, startDay: 8, endDay: 14 },
  { month: 10, monthName: "OCTOBER", week: 3, startDay: 15, endDay: 21 },
  { month: 10, monthName: "OCTOBER", week: 4, startDay: 22, endDay: 31 },

  { month: 11, monthName: "NOVEMBER", week: 1, startDay: 1, endDay: 7 },
  { month: 11, monthName: "NOVEMBER", week: 2, startDay: 8, endDay: 14 },
  { month: 11, monthName: "NOVEMBER", week: 3, startDay: 15, endDay: 21 },
  { month: 11, monthName: "NOVEMBER", week: 4, startDay: 22, endDay: 30 },

  { month: 12, monthName: "DECEMBER", week: 1, startDay: 1, endDay: 7 },
  { month: 12, monthName: "DECEMBER", week: 2, startDay: 8, endDay: 14 },
  { month: 12, monthName: "DECEMBER", week: 3, startDay: 15, endDay: 21 },
  { month: 12, monthName: "DECEMBER", week: 4, startDay: 22, endDay: 31 },
];

export const DROPSHIP_SUPPLIERS = ["S-KIM", "S-akumaucantik", "S-LINA"];
