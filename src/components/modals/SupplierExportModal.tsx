import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  Layers,
  ListChecks,
  Package,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  Settings2,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Product } from "../../services";
import {
  DEFAULT_SUPPLIER_EXPORT_CONFIGS,
  DROPSHIP_SUPPLIERS,
  ExportPreset,
  ExportRule,
  SupplierExportConfig,
} from "../../utils/supplierConfigs";

export interface SupplierExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  productStats: { incoming: Map<string, number>; sales: Map<string, number> };
  draftStockUsageMap?: Record<string, number>;
}

interface ComputedExportRow {
  product: Product;
  stokDb: number;
  draftUsed: number;
  stokUsed: number;
  matchedRuleName: string;
  isDefaultRule: boolean;
  qty: number;
  unit: string;
  formattedLine: string;
}

const FORMAT_OPTIONS: {
  value: SupplierExportConfig["formatTemplate"];
  label: string;
  example: string;
}[] = [
  { value: "qty-unit-tab-code", label: "Qty Satuan + Kode", example: "2 pasang  KODE" },
  { value: "qty-tab-code", label: "Qty + Kode", example: "2  KODE" },
  { value: "code-tab-qty", label: "Kode + Qty", example: "KODE  2" },
  { value: "code-tab-qty-unit", label: "Kode + Qty Satuan", example: "KODE  2 pasang" },
  { value: "code-x-qty", label: "Kode xQty", example: "KODE  x2" },
];

function createDefaultRule(supplierName: string): ExportRule {
  return {
    id: `${supplierName}-default`,
    namePattern: "Default",
    isDefault: true,
    unit: "pasang",
    minusStockQtyType: "fixed",
    minusStockFixedQty: 1,
    minusStockFormulaTarget: 4,
    stockZeroQty: 1,
    stockOneQty: 0,
    stockTwoQty: 0,
  };
}

function doesProductMatchCustomRule(product: Product, rule: ExportRule): boolean {
  if (rule.isDefault) return false;
  const pattern = rule.namePattern.toLowerCase().trim();
  if (!pattern) return false;
  const pName = (product.namaBarang || "").toLowerCase();
  const pCode = (product.kodeBarang || "").toLowerCase();

  if (pattern === "normal") {
    const hasZeroPower = (str: string) => /(?:^|[^1-9])0[.,]00/.test(str);
    return (
      pName.includes("normal") ||
      hasZeroPower(pName) ||
      hasZeroPower(pCode) ||
      pName.includes("plano") ||
      pName.includes("pln") ||
      pCode.includes("plano") ||
      pCode.includes("pln")
    );
  }
  return pName.includes(pattern) || pCode.includes(pattern);
}

function computeOrderQtyForStock(stokSaatIni: number, rule: ExportRule): number {
  if (stokSaatIni < 0) {
    if (rule.minusStockQtyType === "formula") {
      return Math.max(0, rule.minusStockFormulaTarget - stokSaatIni);
    }
    return Math.max(0, rule.minusStockFixedQty);
  }
  if (stokSaatIni === 0) return Math.max(0, rule.stockZeroQty);
  if (stokSaatIni === 1) return Math.max(0, rule.stockOneQty);
  if (stokSaatIni === 2) return Math.max(0, rule.stockTwoQty);
  return 0;
}

function formatExportLine(
  kodeBarang: string,
  qty: number,
  unit: string,
  template: SupplierExportConfig["formatTemplate"],
  separatorType: "tab" | "space"
): string {
  const unitStr = unit ? ` ${unit}` : "";
  const isTab = separatorType === "tab";

  switch (template) {
    case "qty-tab-code": {
      const left = `${qty}`;
      return isTab ? `${left}\t${kodeBarang}` : `${left.padEnd(8)}${kodeBarang}`;
    }
    case "code-tab-qty":
      return isTab ? `${kodeBarang}\t${qty}` : `${kodeBarang.padEnd(40)}${qty}`;
    case "code-tab-qty-unit":
      return isTab
        ? `${kodeBarang}\t${qty}${unitStr}`
        : `${kodeBarang.padEnd(40)}${qty}${unitStr}`;
    case "code-x-qty":
      return isTab ? `${kodeBarang}\tx${qty}` : `${kodeBarang.padEnd(40)}x${qty}`;
    case "qty-unit-tab-code":
    default: {
      const left = `${qty}${unitStr}`;
      return isTab ? `${left}\t${kodeBarang}` : `${left.padEnd(16)}${kodeBarang}`;
    }
  }
}

export function SupplierExportModal({
  isOpen,
  onClose,
  products,
  productStats,
  draftStockUsageMap = {},
}: SupplierExportModalProps) {
  const [selectedSupplierForExport, setSelectedSupplierForExport] = useState("S-KIM");
  const [copiedToast, setCopiedToast] = useState(false);
  const [exportMode, setExportMode] = useState<"single" | "preset">("preset");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    const saved = localStorage.getItem("selectedPresetId");
    if (saved === "preset-kim-combined") return "preset-all-dropship";
    return saved || "preset-all-dropship";
  });
  const [presetActiveSupplierEdit, setPresetActiveSupplierEdit] = useState<string>("S-KIM");
  const [separatorType, setSeparatorType] = useState<"tab" | "space">("tab");
  const [previewTab, setPreviewTab] = useState<"text" | "breakdown">("text");
  const [includeDraftStock, setIncludeDraftStock] = useState<boolean>(true);
  const [confirmResetRules, setConfirmResetRules] = useState(false);

  const [exportPresets, setExportPresets] = useState<ExportPreset[]>(() => {
    const saved = localStorage.getItem("supplierExportPresets");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ExportPreset[];
        const filtered = parsed.filter(
          (p) => p.id !== "preset-kim-combined" && !p.selectedSuppliers.includes("KIM")
        );
        if (filtered.length > 0) return filtered;
      } catch (e) {
        console.error("Error parsing supplierExportPresets", e);
      }
    }
    return [
      {
        id: "preset-all-dropship",
        name: "Semua Dropship",
        selectedSuppliers: ["S-KIM", "S-akumaucantik", "S-LINA"],
        supplierConfigs: JSON.parse(
          JSON.stringify(
            DEFAULT_SUPPLIER_EXPORT_CONFIGS.filter((c) =>
              ["S-KIM", "S-akumaucantik", "S-LINA"].includes(c.supplier)
            )
          )
        ),
      },
    ];
  });

  const [activePresetAction, setActivePresetAction] = useState<
    null | "create" | "rename" | "delete"
  >(null);
  const [presetActionValue, setPresetActionValue] = useState<string>("");

  useEffect(() => {
    localStorage.setItem("supplierExportPresets", JSON.stringify(exportPresets));
  }, [exportPresets]);

  useEffect(() => {
    localStorage.setItem("selectedPresetId", selectedPresetId);
  }, [selectedPresetId]);

  const [supplierExportConfigs, setSupplierExportConfigs] = useState<SupplierExportConfig[]>(
    () => {
      const saved = localStorage.getItem("supplierExportConfigs");
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as SupplierExportConfig[];
          const merged = DEFAULT_SUPPLIER_EXPORT_CONFIGS.map((def) => {
            const userSup = parsed.find(
              (p) => p.supplier.trim().toLowerCase() === def.supplier.trim().toLowerCase()
            );
            if (userSup) {
              const mergedRules = [...userSup.rules];
              def.rules.forEach((defRule) => {
                const ruleExists = mergedRules.some(
                  (r) =>
                    r.id === defRule.id ||
                    r.namePattern.toLowerCase() === defRule.namePattern.toLowerCase()
                );
                if (!ruleExists) mergedRules.push(defRule);
              });
              return { ...userSup, rules: mergedRules };
            }
            return def;
          });

          parsed.forEach((userSup) => {
            const inDefaults = DEFAULT_SUPPLIER_EXPORT_CONFIGS.some(
              (def) =>
                def.supplier.trim().toLowerCase() === userSup.supplier.trim().toLowerCase()
            );
            if (!inDefaults) merged.push(userSup);
          });
          return merged;
        } catch (e) {
          console.error("Error parsing supplierExportConfigs", e);
        }
      }
      return DEFAULT_SUPPLIER_EXPORT_CONFIGS;
    }
  );

  useEffect(() => {
    localStorage.setItem("supplierExportConfigs", JSON.stringify(supplierExportConfigs));
  }, [supplierExportConfigs]);

  const totalDraftItemsCount = useMemo(() => {
    return products.reduce((sum, p) => {
      const used =
        (p.id ? draftStockUsageMap[p.id] : undefined) ??
        (p.kodeBarang ? draftStockUsageMap[p.kodeBarang.trim().toLowerCase()] : undefined) ??
        0;
      return sum + used;
    }, 0);
  }, [products, draftStockUsageMap]);

  const getActiveConfig = (supplierName: string): SupplierExportConfig => {
    const existing = supplierExportConfigs.find(
      (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
    );
    if (existing) return existing;
    return {
      supplier: supplierName,
      formatTemplate: "qty-unit-tab-code",
      rules: [createDefaultRule(supplierName)],
    };
  };

  const updateTemplate = (
    supplierName: string,
    template: SupplierExportConfig["formatTemplate"]
  ) => {
    setSupplierExportConfigs((prev) => {
      const existing = prev.find(
        (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
      );
      if (existing) {
        return prev.map((c) =>
          c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
            ? { ...c, formatTemplate: template }
            : c
        );
      }
      return [
        ...prev,
        {
          supplier: supplierName,
          formatTemplate: template,
          rules: [createDefaultRule(supplierName)],
        },
      ];
    });
  };

  const updateRuleField = (
    supplierName: string,
    ruleId: string,
    field: keyof ExportRule,
    value: any
  ) => {
    setSupplierExportConfigs((prev) => {
      const existing = prev.find(
        (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
      );
      if (existing) {
        return prev.map((c) =>
          c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
            ? {
                ...c,
                rules: c.rules.map((r) => (r.id === ruleId ? { ...r, [field]: value } : r)),
              }
            : c
        );
      }
      const defaultConfig = getActiveConfig(supplierName);
      return [
        ...prev,
        {
          ...defaultConfig,
          rules: defaultConfig.rules.map((r) =>
            r.id === ruleId ? { ...r, [field]: value } : r
          ),
        },
      ];
    });
  };

  const addCustomRule = (supplierName: string) => {
    const newRule: ExportRule = {
      id: `rule-${Math.random().toString(36).substring(2, 9)}`,
      namePattern: "",
      isDefault: false,
      unit: "pasang",
      minusStockQtyType: "fixed",
      minusStockFixedQty: 1,
      minusStockFormulaTarget: 4,
      stockZeroQty: 1,
      stockOneQty: 0,
      stockTwoQty: 0,
    };

    setSupplierExportConfigs((prev) => {
      const existing = prev.find(
        (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
      );
      if (existing) {
        return prev.map((c) =>
          c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
            ? { ...c, rules: [newRule, ...c.rules] }
            : c
        );
      }
      const defaultConfig = getActiveConfig(supplierName);
      return [...prev, { ...defaultConfig, rules: [newRule, ...defaultConfig.rules] }];
    });
  };

  const deleteRule = (supplierName: string, ruleId: string) => {
    setSupplierExportConfigs((prev) =>
      prev.map((c) =>
        c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
          ? { ...c, rules: c.rules.filter((r) => r.id !== ruleId) }
          : c
      )
    );
  };

  const resetSupplierConfig = (supplierName: string) => {
    const defaultConf = DEFAULT_SUPPLIER_EXPORT_CONFIGS.find(
      (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
    );
    const fallbackConf = defaultConf || {
      supplier: supplierName,
      formatTemplate: "qty-unit-tab-code" as const,
      rules: [createDefaultRule(supplierName)],
    };
    setSupplierExportConfigs((prev) => {
      const filtered = prev.filter(
        (c) => c.supplier.trim().toLowerCase() !== supplierName.trim().toLowerCase()
      );
      return [...filtered, JSON.parse(JSON.stringify(fallbackConf))];
    });
  };

  const getActiveConfigForEdit = (supplierName: string): SupplierExportConfig => {
    if (exportMode === "preset") {
      const activePreset = exportPresets.find((p) => p.id === selectedPresetId);
      if (activePreset) {
        const found = activePreset.supplierConfigs.find(
          (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
        );
        if (found) return found;
      }
    }
    return getActiveConfig(supplierName);
  };

  const updateTemplatePresetOrGlobal = (
    supplierName: string,
    template: SupplierExportConfig["formatTemplate"]
  ) => {
    if (exportMode === "preset") {
      setExportPresets((prev) =>
        prev.map((preset) => {
          if (preset.id !== selectedPresetId) return preset;
          const exists = preset.supplierConfigs.some(
            (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
          );
          const updatedConfigs = exists
            ? preset.supplierConfigs.map((c) =>
                c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
                  ? { ...c, formatTemplate: template }
                  : c
              )
            : [
                ...preset.supplierConfigs,
                { ...getActiveConfig(supplierName), formatTemplate: template },
              ];
          return { ...preset, supplierConfigs: updatedConfigs };
        })
      );
    } else {
      updateTemplate(supplierName, template);
    }
  };

  const updateRuleFieldPresetOrGlobal = (
    supplierName: string,
    ruleId: string,
    field: keyof ExportRule,
    value: any
  ) => {
    if (exportMode === "preset") {
      setExportPresets((prev) =>
        prev.map((preset) => {
          if (preset.id !== selectedPresetId) return preset;
          const exists = preset.supplierConfigs.some(
            (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
          );
          const updatedConfigs = exists
            ? preset.supplierConfigs.map((c) =>
                c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
                  ? {
                      ...c,
                      rules: c.rules.map((r) =>
                        r.id === ruleId ? { ...r, [field]: value } : r
                      ),
                    }
                  : c
              )
            : [
                ...preset.supplierConfigs,
                {
                  ...getActiveConfig(supplierName),
                  rules: getActiveConfig(supplierName).rules.map((r) =>
                    r.id === ruleId ? { ...r, [field]: value } : r
                  ),
                },
              ];
          return { ...preset, supplierConfigs: updatedConfigs };
        })
      );
    } else {
      updateRuleField(supplierName, ruleId, field, value);
    }
  };

  const addCustomRulePresetOrGlobal = (supplierName: string) => {
    const newRule: ExportRule = {
      id: `rule-${Math.random().toString(36).substring(2, 9)}`,
      namePattern: "",
      isDefault: false,
      unit: "pasang",
      minusStockQtyType: "fixed",
      minusStockFixedQty: 1,
      minusStockFormulaTarget: 4,
      stockZeroQty: 1,
      stockOneQty: 0,
      stockTwoQty: 0,
    };

    if (exportMode === "preset") {
      setExportPresets((prev) =>
        prev.map((preset) => {
          if (preset.id !== selectedPresetId) return preset;
          const exists = preset.supplierConfigs.some(
            (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
          );
          const updatedConfigs = exists
            ? preset.supplierConfigs.map((c) =>
                c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
                  ? { ...c, rules: [newRule, ...c.rules] }
                  : c
              )
            : [
                ...preset.supplierConfigs,
                {
                  ...getActiveConfig(supplierName),
                  rules: [newRule, ...getActiveConfig(supplierName).rules],
                },
              ];
          return { ...preset, supplierConfigs: updatedConfigs };
        })
      );
    } else {
      addCustomRule(supplierName);
    }
  };

  const deleteRulePresetOrGlobal = (supplierName: string, ruleId: string) => {
    if (exportMode === "preset") {
      setExportPresets((prev) =>
        prev.map((preset) => {
          if (preset.id !== selectedPresetId) return preset;
          return {
            ...preset,
            supplierConfigs: preset.supplierConfigs.map((c) =>
              c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
                ? { ...c, rules: c.rules.filter((r) => r.id !== ruleId) }
                : c
            ),
          };
        })
      );
    } else {
      deleteRule(supplierName, ruleId);
    }
  };

  const resetSupplierConfigPresetOrGlobal = (supplierName: string) => {
    const defaultConf = DEFAULT_SUPPLIER_EXPORT_CONFIGS.find(
      (c) => c.supplier.trim().toLowerCase() === supplierName.trim().toLowerCase()
    );
    const fallbackConf = defaultConf || {
      supplier: supplierName,
      formatTemplate: "qty-unit-tab-code" as const,
      rules: [createDefaultRule(supplierName)],
    };

    if (exportMode === "preset") {
      setExportPresets((prev) =>
        prev.map((preset) => {
          if (preset.id !== selectedPresetId) return preset;
          const filtered = preset.supplierConfigs.filter(
            (c) => c.supplier.trim().toLowerCase() !== supplierName.trim().toLowerCase()
          );
          return {
            ...preset,
            supplierConfigs: [...filtered, JSON.parse(JSON.stringify(fallbackConf))],
          };
        })
      );
    } else {
      resetSupplierConfig(supplierName);
    }
  };

  const activePreset =
    exportPresets.find((p) => p.id === selectedPresetId) || exportPresets[0];

  const activeSuppliers = useMemo(() => {
    if (exportMode === "preset") {
      return activePreset ? activePreset.selectedSuppliers : [];
    }
    return [selectedSupplierForExport];
  }, [exportMode, activePreset, selectedSupplierForExport]);

  const computedExport = useMemo(() => {
    const { incoming, sales: salesMap } = productStats;
    if (activeSuppliers.length === 0) {
      return {
        totalCatalogProducts: 0,
        rows: [] as ComputedExportRow[],
        previewText: "",
        totalUnits: 0,
        minusCount: 0,
        zeroCount: 0,
        lowCount: 0,
      };
    }

    const matchedProducts = products.filter((p) => {
      if (!p.supplier) return false;
      const psup = p.supplier.trim().toLowerCase();
      return activeSuppliers.some((s) => s.trim().toLowerCase() === psup);
    });

    const sortedProducts = [...matchedProducts].sort((a, b) => {
      const codeA = (a.kodeBarang || "").trim().toUpperCase();
      const codeB = (b.kodeBarang || "").trim().toUpperCase();
      if (codeA !== codeB) return codeA.localeCompare(codeB);
      return (a.namaBarang || "")
        .trim()
        .toUpperCase()
        .localeCompare((b.namaBarang || "").trim().toUpperCase());
    });

    const rows: ComputedExportRow[] = [];
    let minusCount = 0;
    let zeroCount = 0;
    let lowCount = 0;
    let totalUnits = 0;

    for (const p of sortedProducts) {
      const pSupplier = (p.supplier || "").trim();
      let config: SupplierExportConfig;
      if (exportMode === "preset") {
        const presetSupConf = activePreset?.supplierConfigs.find(
          (c) => c.supplier.trim().toLowerCase() === pSupplier.toLowerCase()
        );
        config = presetSupConf || getActiveConfig(pSupplier);
      } else {
        config = getActiveConfig(pSupplier);
      }

      const tt = p.id ? salesMap.get(p.id) || 0 : 0;
      const tm = p.id ? incoming.get(p.id) || 0 : 0;
      const stokDb = p.stokAwal + tm - tt;
      const draftUsed = includeDraftStock
        ? (p.id ? draftStockUsageMap[p.id] : undefined) ??
          (p.kodeBarang
            ? draftStockUsageMap[p.kodeBarang.trim().toLowerCase()]
            : undefined) ??
          0
        : 0;
      const stokUsed = stokDb - draftUsed;

      // Evaluate custom rules top-to-bottom first, then fallback to default rule
      const customRules = config.rules.filter((r) => !r.isDefault);
      const defaultRule =
        config.rules.find((r) => r.isDefault) || createDefaultRule(pSupplier);
      const matchedCustom = customRules.find((r) => doesProductMatchCustomRule(p, r));
      const matchedRule = matchedCustom || defaultRule;

      const qty = computeOrderQtyForStock(stokUsed, matchedRule);
      if (qty <= 0) continue;

      if (stokUsed < 0) minusCount++;
      else if (stokUsed === 0) zeroCount++;
      else lowCount++;
      totalUnits += qty;

      const kb = p.kodeBarang || "";
      const formattedLine = formatExportLine(
        kb,
        qty,
        matchedRule.unit || "",
        config.formatTemplate,
        separatorType
      );

      rows.push({
        product: p,
        stokDb,
        draftUsed,
        stokUsed,
        matchedRuleName: matchedCustom
          ? matchedCustom.namePattern || "Aturan Khusus"
          : "Default",
        isDefaultRule: !matchedCustom,
        qty,
        unit: matchedRule.unit || "",
        formattedLine,
      });
    }

    return {
      totalCatalogProducts: matchedProducts.length,
      rows,
      previewText: rows.map((r) => r.formattedLine).join("\n"),
      totalUnits,
      minusCount,
      zeroCount,
      lowCount,
    };
  }, [
    products,
    productStats,
    activeSuppliers,
    exportMode,
    activePreset,
    supplierExportConfigs,
    includeDraftStock,
    draftStockUsageMap,
    separatorType,
  ]);

  if (!isOpen) return null;

  const uniqueProductSuppliers = Array.from(
    new Set(products.map((p) => p.supplier).filter(Boolean))
  ) as string[];
  const suppliersList = Array.from(
    new Set([...DROPSHIP_SUPPLIERS, ...uniqueProductSuppliers])
  )
    .filter((s) => s && s.trim().toUpperCase() !== "KIM")
    .sort((a, b) => a.localeCompare(b));

  const editSupplier =
    exportMode === "preset"
      ? activePreset?.selectedSuppliers.includes(presetActiveSupplierEdit)
        ? presetActiveSupplierEdit
        : activePreset?.selectedSuppliers[0] || ""
      : selectedSupplierForExport;

  const activeConfig = editSupplier ? getActiveConfigForEdit(editSupplier) : null;
  const customRules = activeConfig ? activeConfig.rules.filter((r) => !r.isDefault) : [];
  const defaultRule = activeConfig
    ? activeConfig.rules.find((r) => r.isDefault) || null
    : null;

  const editSupplierProducts = editSupplier
    ? products.filter(
        (p) => (p.supplier || "").trim().toLowerCase() === editSupplier.trim().toLowerCase()
      )
    : [];

  const submitPresetAction = () => {
    if (activePresetAction === "create") {
      const name = presetActionValue.trim();
      if (!name) return;
      const id = `preset-${Math.random().toString(36).substring(2, 9)}`;
      const newPreset: ExportPreset = {
        id,
        name,
        selectedSuppliers: [],
        supplierConfigs: [],
      };
      setExportPresets((prev) => [...prev, newPreset]);
      setSelectedPresetId(id);
    } else if (activePresetAction === "rename") {
      const name = presetActionValue.trim();
      if (!name || !activePreset) return;
      setExportPresets((prev) =>
        prev.map((p) => (p.id === activePreset.id ? { ...p, name } : p))
      );
    } else if (activePresetAction === "delete") {
      if (!activePreset) return;
      const remaining = exportPresets.filter((p) => p.id !== activePreset.id);
      setExportPresets(remaining);
      if (remaining.length > 0) {
        setSelectedPresetId(remaining[0].id);
      } else {
        const defaults = [
          {
            id: "preset-all-dropship",
            name: "Semua Dropship",
            selectedSuppliers: ["S-KIM", "S-akumaucantik", "S-LINA"],
            supplierConfigs: JSON.parse(
              JSON.stringify(
                DEFAULT_SUPPLIER_EXPORT_CONFIGS.filter((c) =>
                  ["S-KIM", "S-akumaucantik", "S-LINA"].includes(c.supplier)
                )
              )
            ),
          },
        ];
        setExportPresets(defaults);
        setSelectedPresetId("preset-all-dropship");
      }
    }
    setActivePresetAction(null);
    setPresetActionValue("");
  };

  const handleTogglePresetSupplier = (supplierName: string) => {
    setExportPresets((prev) =>
      prev.map((p) => {
        if (p.id !== selectedPresetId) return p;
        const exists = p.selectedSuppliers.includes(supplierName);
        const newSeps = exists
          ? p.selectedSuppliers.filter((s) => s !== supplierName)
          : [...p.selectedSuppliers, supplierName];
        return { ...p, selectedSuppliers: newSeps };
      })
    );
  };

  const renderRuleCard = (rule: ExportRule, customIndex?: number) => {
    const matchedCount = rule.isDefault
      ? Math.max(
          0,
          editSupplierProducts.length -
            editSupplierProducts.filter((prod) =>
              customRules.some((cr) => doesProductMatchCustomRule(prod, cr))
            ).length
        )
      : editSupplierProducts.filter((prod) => doesProductMatchCustomRule(prod, rule)).length;

    const exampleFormulaResult = Math.max(0, rule.minusStockFormulaTarget - -2);

    return (
      <div
        key={rule.id}
        className={`p-3.5 rounded-lg border transition-colors relative space-y-3 ${
          rule.isDefault
            ? "bg-amber-50/60 border-amber-300"
            : "bg-white border-slate-300"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {rule.isDefault ? (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-amber-900">
                    Aturan Default (Cadangan)
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-amber-800">
                    · {matchedCount} barang
                  </span>
                </div>
                <p className="text-[11px] text-amber-800/80 mt-0.5">
                  Dipakai otomatis jika barang tidak cocok dengan aturan khusus di atas.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-indigo-700">
                    Aturan Khusus #{(customIndex ?? 0) + 1}
                    <span className="ml-2 font-mono font-semibold text-slate-500">
                      · Cocok {matchedCount} barang
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteRulePresetOrGlobal(editSupplier, rule.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                    title="Hapus aturan khusus ini"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={rule.namePattern}
                    onChange={(e) =>
                      updateRuleFieldPresetOrGlobal(
                        editSupplier,
                        rule.id,
                        "namePattern",
                        e.target.value
                      )
                    }
                    className="w-full pl-8 pr-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
                    placeholder="Kata kunci nama/kode (misal: Clear, Normal, Plano)"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Unit + Stok Minus */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Satuan di Teks Export
            </label>
            <input
              type="text"
              value={rule.unit}
              onChange={(e) =>
                updateRuleFieldPresetOrGlobal(editSupplier, rule.id, "unit", e.target.value)
              }
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
              placeholder="pasang / botol / box"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-rose-700 uppercase tracking-wider mb-1">
              Jika Stok Minus (&lt; 0)
            </label>
            <div className="flex gap-1.5">
              <select
                value={rule.minusStockQtyType}
                onChange={(e) =>
                  updateRuleFieldPresetOrGlobal(
                    editSupplier,
                    rule.id,
                    "minusStockQtyType",
                    e.target.value
                  )
                }
                className="px-2 py-1.5 bg-white border border-slate-300 rounded text-[11px] font-bold text-slate-800 focus:outline-none focus:border-indigo-600 w-3/5 cursor-pointer"
              >
                <option value="fixed">Jumlah Tetap</option>
                <option value="formula">Isi Ulang ke Target</option>
              </select>
              {rule.minusStockQtyType === "formula" ? (
                <input
                  type="number"
                  min={0}
                  value={rule.minusStockFormulaTarget}
                  onChange={(e) =>
                    updateRuleFieldPresetOrGlobal(
                      editSupplier,
                      rule.id,
                      "minusStockFormulaTarget",
                      Number(e.target.value)
                    )
                  }
                  className="px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-right w-2/5 focus:outline-none focus:border-indigo-600"
                  placeholder="Target"
                />
              ) : (
                <input
                  type="number"
                  min={0}
                  value={rule.minusStockFixedQty}
                  onChange={(e) =>
                    updateRuleFieldPresetOrGlobal(
                      editSupplier,
                      rule.id,
                      "minusStockFixedQty",
                      Number(e.target.value)
                    )
                  }
                  className="px-2 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-right w-2/5 focus:outline-none focus:border-indigo-600"
                  placeholder="Qty"
                />
              )}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              {rule.minusStockQtyType === "formula"
                ? `Rumus: Target − Stok (cth: stok -2 → pesan ${exampleFormulaResult})`
                : `Selalu pesan ${rule.minusStockFixedQty} saat stok minus`}
            </p>
          </div>
        </div>

        {/* Qty for Stock 0, 1, 2 */}
        <div className="pt-2.5 border-t border-slate-200/80">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Jumlah Order Jika Stok Saat Ini:
            </span>
            <span className="text-[10px] text-slate-400">
              Isi 0 = tidak diorder (Stok ≥ 3 otomatis dilewati)
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-rose-50/60 border border-rose-200 rounded p-2">
              <label className="block text-[10px] font-bold text-rose-700 mb-1">
                Stok = 0
              </label>
              <input
                type="number"
                min={0}
                value={rule.stockZeroQty}
                onChange={(e) =>
                  updateRuleFieldPresetOrGlobal(
                    editSupplier,
                    rule.id,
                    "stockZeroQty",
                    Number(e.target.value)
                  )
                }
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-right focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div className="bg-amber-50/60 border border-amber-200 rounded p-2">
              <label className="block text-[10px] font-bold text-amber-800 mb-1">
                Stok = 1
              </label>
              <input
                type="number"
                min={0}
                value={rule.stockOneQty}
                onChange={(e) =>
                  updateRuleFieldPresetOrGlobal(
                    editSupplier,
                    rule.id,
                    "stockOneQty",
                    Number(e.target.value)
                  )
                }
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-right focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div className="bg-emerald-50/60 border border-emerald-200 rounded p-2">
              <label className="block text-[10px] font-bold text-emerald-800 mb-1">
                Stok = 2
              </label>
              <input
                type="number"
                min={0}
                value={rule.stockTwoQty}
                onChange={(e) =>
                  updateRuleFieldPresetOrGlobal(
                    editSupplier,
                    rule.id,
                    "stockTwoQty",
                    Number(e.target.value)
                  )
                }
                className="w-full px-2 py-1 bg-white border border-slate-300 rounded text-xs font-mono font-bold text-right focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border-2 border-slate-900 w-full max-w-6xl rounded-xl shadow-[8px_8px_0px_0px_#0f172a] flex flex-col max-h-[92vh] overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b-2 border-slate-900 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2 uppercase tracking-wider">
              <Package className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">Export Order Restock ke Supplier</span>
            </h3>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">
              Otomatis mendata barang dengan stok menipis (≤ 2) dan menghitung jumlah order sesuai aturan tiap supplier.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal export supplier"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Mode Bar & Live Draft Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="inline-flex rounded-lg border-2 border-slate-900 overflow-hidden shrink-0 self-start">
              <button
                type="button"
                onClick={() => setExportMode("preset")}
                className={`px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  exportMode === "preset"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Preset Multi-Supplier
              </button>
              <button
                type="button"
                onClick={() => setExportMode("single")}
                className={`px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 border-l-2 border-slate-900 transition-colors cursor-pointer whitespace-nowrap ${
                  exportMode === "single"
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                1 Supplier Saja
              </button>
            </div>

            {/* Live draft toggle */}
            <label
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-bold cursor-pointer select-none transition-colors ${
                includeDraftStock && totalDraftItemsCount > 0
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-slate-50 border-slate-200 text-slate-700"
              }`}
            >
              <input
                type="checkbox"
                checked={includeDraftStock}
                onChange={(e) => setIncludeDraftStock(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
              />
              <span>
                Potong stok dari antrian Input Transaksi Baru
                {totalDraftItemsCount > 0 ? (
                  <span className="ml-1 font-mono font-black text-amber-700">
                    (-{totalDraftItemsCount} pcs aktif)
                  </span>
                ) : (
                  <span className="ml-1 text-[11px] font-normal text-slate-500">
                    (antrian kosong)
                  </span>
                )}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT PANEL (7 cols): Steps 1 & 2 */}
            <div className="lg:col-span-7 space-y-4">
              {/* STEP 1: Pilih Supplier / Preset */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    1. Pilih Target Supplier
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {exportMode === "preset"
                      ? "Aturan disimpan terpisah per preset"
                      : "Aturan global untuk supplier ini"}
                  </span>
                </div>

                {exportMode === "single" ? (
                  <select
                    value={selectedSupplierForExport}
                    onChange={(e) => {
                      setSelectedSupplierForExport(e.target.value);
                      setConfirmResetRules(false);
                    }}
                    className="w-full px-3 py-2 bg-white border-2 border-slate-900 rounded-lg text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                  >
                    {suppliersList.map((sup) => (
                      <option key={sup} value={sup}>
                        {sup}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-3">
                    {activePresetAction ? (
                      <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 space-y-2">
                        {activePresetAction === "delete" ? (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-bold text-rose-700">
                              Hapus preset "{activePreset?.name}"?
                            </p>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={submitPresetAction}
                                className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded cursor-pointer"
                              >
                                Ya, Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActivePresetAction(null);
                                  setPresetActionValue("");
                                }}
                                className="px-3 py-1 bg-white border border-slate-300 text-slate-700 font-bold text-xs rounded cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={presetActionValue}
                              onChange={(e) => setPresetActionValue(e.target.value)}
                              placeholder="Nama preset (misal: Order Pagi)"
                              className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-bold focus:outline-none focus:border-indigo-600"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter") submitPresetAction();
                                if (e.key === "Escape") {
                                  setActivePresetAction(null);
                                  setPresetActionValue("");
                                }
                              }}
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={submitPresetAction}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded cursor-pointer"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setActivePresetAction(null);
                                  setPresetActionValue("");
                                }}
                                className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 font-bold text-xs rounded cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={selectedPresetId}
                          onChange={(e) => {
                            const pid = e.target.value;
                            setSelectedPresetId(pid);
                            setConfirmResetRules(false);
                            const pr = exportPresets.find((p) => p.id === pid);
                            if (pr && pr.selectedSuppliers.length > 0) {
                              setPresetActiveSupplierEdit(pr.selectedSuppliers[0]);
                            }
                          }}
                          className="flex-1 min-w-[180px] px-3 py-2 bg-white border-2 border-slate-900 rounded-lg text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                        >
                          {exportPresets.map((preset) => (
                            <option key={preset.id} value={preset.id}>
                              {preset.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePresetAction("create");
                            setPresetActionValue("");
                          }}
                          className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                          title="Buat preset baru"
                        >
                          <Plus className="w-3.5 h-3.5" /> Baru
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!activePreset) return;
                            setActivePresetAction("rename");
                            setPresetActionValue(activePreset.name);
                          }}
                          className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                          title="Ubah nama preset"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => activePreset && setActivePresetAction("delete")}
                          className="px-2.5 py-2 bg-white hover:bg-rose-50 border border-slate-300 rounded-lg text-xs font-bold text-rose-600 flex items-center gap-1 cursor-pointer"
                          title="Hapus preset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Supplier checkboxes */}
                    <div>
                      <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                        Centang supplier yang ikut digabung ({activePreset?.selectedSuppliers.length || 0} dipilih):
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto p-2 bg-white border border-slate-200 rounded-lg">
                        {suppliersList.map((sup) => {
                          const isChecked = activePreset?.selectedSuppliers.includes(sup);
                          return (
                            <label
                              key={sup}
                              className={`flex items-center gap-2 text-xs font-bold px-2 py-1.5 rounded border cursor-pointer select-none transition-colors ${
                                isChecked
                                  ? "bg-indigo-50 border-indigo-300 text-indigo-800"
                                  : "bg-slate-50/60 border-slate-200 text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked || false}
                                onChange={() => {
                                  handleTogglePresetSupplier(sup);
                                  if (!isChecked) setPresetActiveSupplierEdit(sup);
                                }}
                                className="w-3.5 h-3.5 accent-indigo-600 rounded cursor-pointer shrink-0"
                              />
                              <span className="truncate">{sup}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 2: Aturan & Format */}
              {!editSupplier ? (
                <div className="p-6 text-center bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-500">
                  Centang minimal 1 supplier di atas untuk mengatur jumlah order dan melihat preview.
                </div>
              ) : (
                activeConfig && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                      <div>
                        <span className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <Settings2 className="w-4 h-4 text-indigo-600" />
                          2. Aturan Order Supplier: {editSupplier}
                        </span>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Urutan cek: <strong>Aturan Khusus</strong> dari atas ke bawah → jika tidak cocok, pakai <strong>Aturan Default</strong>.
                        </p>
                      </div>

                      {exportMode === "preset" && activePreset && activePreset.selectedSuppliers.length > 1 && (
                        <select
                          value={editSupplier}
                          onChange={(e) => {
                            setPresetActiveSupplierEdit(e.target.value);
                            setConfirmResetRules(false);
                          }}
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:outline-none cursor-pointer shrink-0"
                          title="Pilih supplier yang ingin diedit aturannya"
                        >
                          {activePreset.selectedSuppliers.map((sup) => (
                            <option key={sup} value={sup}>
                              Edit: {sup}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Format Baris & Action Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                          Format Baris:
                        </label>
                        <select
                          value={activeConfig.formatTemplate}
                          onChange={(e) =>
                            updateTemplatePresetOrGlobal(
                              editSupplier,
                              e.target.value as SupplierExportConfig["formatTemplate"]
                            )
                          }
                          className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-600 cursor-pointer"
                        >
                          {FORMAT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label} ({opt.example})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {confirmResetRules ? (
                          <div className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                            <span className="text-[10px] font-bold text-rose-700">Reset?</span>
                            <button
                              type="button"
                              onClick={() => {
                                resetSupplierConfigPresetOrGlobal(editSupplier);
                                setConfirmResetRules(false);
                              }}
                              className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold cursor-pointer"
                            >
                              Ya
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmResetRules(false)}
                              className="px-2 py-0.5 bg-white border border-slate-300 text-slate-700 rounded text-[10px] font-bold cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmResetRules(true)}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                            title="Kembalikan aturan supplier ini ke bawaan"
                          >
                            <RefreshCcw className="w-3 h-3" /> Reset
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => addCustomRulePresetOrGlobal(editSupplier)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Aturan Khusus
                        </button>
                      </div>
                    </div>

                    {/* Rules List: Custom rules first, then Default */}
                    <div className="space-y-3">
                      {customRules.map((rule, idx) => renderRuleCard(rule, idx))}
                      {defaultRule && renderRuleCard(defaultRule)}
                    </div>
                  </div>
                )
              )}
            </div>

            {/* RIGHT PANEL (5 cols): Step 3 Preview & Export */}
            <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-0">
              <div className="bg-slate-900 text-white rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider">
                    3. Hasil Export
                  </span>
                  <span className="font-mono text-xs font-bold text-indigo-300 tabular-nums">
                    {computedExport.rows.length} / {computedExport.totalCatalogProducts} produk ·{" "}
                    {computedExport.totalUnits} unit
                  </span>
                </div>

                {/* Summary numbers */}
                <div className="grid grid-cols-3 divide-x divide-slate-700 border-t border-slate-800 pt-2 text-[11px] font-mono tabular-nums">
                  <div className="pr-2">
                    <span className="block text-[10px] font-sans text-slate-400">Stok Minus</span>
                    <span className="font-bold text-rose-400">
                      {computedExport.minusCount} item
                    </span>
                  </div>
                  <div className="px-2">
                    <span className="block text-[10px] font-sans text-slate-400">Stok Habis (0)</span>
                    <span className="font-bold text-amber-300">
                      {computedExport.zeroCount} item
                    </span>
                  </div>
                  <div className="pl-2">
                    <span className="block text-[10px] font-sans text-slate-400">Stok 1–2</span>
                    <span className="font-bold text-emerald-300">
                      {computedExport.lowCount} item
                    </span>
                  </div>
                </div>
              </div>

              {/* View Switcher & Separator */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewTab("text")}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      previewTab === "text"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Teks Siap Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab("breakdown")}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                      previewTab === "breakdown"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <ListChecks className="w-3.5 h-3.5" />
                    Rincian ({computedExport.rows.length})
                  </button>
                </div>

                {previewTab === "text" && (
                  <div className="inline-flex rounded-lg border border-slate-300 overflow-hidden text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setSeparatorType("tab")}
                      className={`px-2.5 py-1 cursor-pointer transition-colors ${
                        separatorType === "tab"
                          ? "bg-slate-900 text-white"
                          : "bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                      title="Cocok di-paste ke Excel / Google Sheets"
                    >
                      Tab (Sheets)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSeparatorType("space")}
                      className={`px-2.5 py-1 border-l border-slate-300 cursor-pointer transition-colors ${
                        separatorType === "space"
                          ? "bg-slate-900 text-white"
                          : "bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                      title="Cocok untuk dikirim via WhatsApp / catatan"
                    >
                      Spasi (Chat WA)
                    </button>
                  </div>
                )}
              </div>

              {/* Preview Body */}
              {previewTab === "text" ? (
                <div className="min-h-[260px] max-h-[42vh] overflow-y-auto bg-slate-50 border border-slate-300 rounded-xl p-3.5 font-mono text-xs text-slate-800 whitespace-pre leading-relaxed select-all">
                  {computedExport.previewText || (
                    <div className="text-slate-500 font-sans py-10 text-center space-y-1.5">
                      <AlertTriangle className="w-7 h-7 text-amber-500 mx-auto" />
                      <p className="font-bold text-slate-700">
                        Belum ada barang yang perlu diorder
                      </p>
                      <p className="text-[11px]">
                        {activeSuppliers.length === 0
                          ? "Pilih minimal 1 supplier terlebih dahulu."
                          : "Semua stok barang untuk supplier terpilih masih ≥ 3 atau aturan order bernilai 0."}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="min-h-[260px] max-h-[42vh] overflow-auto bg-white border border-slate-300 rounded-xl">
                  {computedExport.rows.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-500 px-4">
                      Belum ada barang yang masuk kriteria restock pada pengaturan saat ini.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-slate-100 text-slate-600 uppercase tracking-wider sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-2.5">Kode / Barang</th>
                          <th className="py-2 px-2 text-center">Stok</th>
                          <th className="py-2 px-2">Aturan</th>
                          <th className="py-2 px-2.5 text-right">Order</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {computedExport.rows.map((row) => (
                          <tr key={row.product.id || row.product.kodeBarang} className="hover:bg-slate-50">
                            <td className="py-2 px-2.5 max-w-[170px]">
                              <div className="font-mono font-bold text-slate-900 truncate">
                                {row.product.kodeBarang}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {row.product.namaBarang}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-center font-mono tabular-nums whitespace-nowrap">
                              <span
                                className={`font-bold ${
                                  row.stokUsed < 0
                                    ? "text-rose-600"
                                    : row.stokUsed === 0
                                    ? "text-amber-700"
                                    : "text-slate-800"
                                }`}
                              >
                                {row.stokUsed}
                              </span>
                              {row.draftUsed > 0 && (
                                <span className="block text-[9px] text-amber-700">
                                  ({row.stokDb} − {row.draftUsed})
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-slate-600">
                              <span className={row.isDefaultRule ? "text-amber-700" : "text-indigo-700 font-semibold"}>
                                {row.matchedRuleName}
                              </span>
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                              {row.qty} {row.unit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!computedExport.previewText) return;
                    navigator.clipboard.writeText(computedExport.previewText);
                    setCopiedToast(true);
                    setTimeout(() => setCopiedToast(false), 2000);
                  }}
                  disabled={!computedExport.previewText}
                  className="py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-bold text-xs rounded-lg border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-[1px] active:shadow-none transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedToast ? (
                    <>
                      <Check className="w-4 h-4" /> Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Salin Teks
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!computedExport.previewText) return;
                    const blob = new Blob([computedExport.previewText], {
                      type: "text/plain;charset=utf-8;",
                    });
                    const link = document.createElement("a");
                    link.href = URL.createObjectURL(blob);
                    const downloadName =
                      exportMode === "preset"
                        ? `Export_Stok_Preset_${
                            activePreset ? activePreset.name.replace(/\s+/g, "_") : "Preset"
                          }.txt`
                        : `Export_Stok_${selectedSupplierForExport}.txt`;
                    link.setAttribute("download", downloadName);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    URL.revokeObjectURL(link.href);
                  }}
                  disabled={!computedExport.previewText}
                  className="py-2.5 px-3 bg-white hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-900 font-bold text-xs rounded-lg border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-[1px] active:shadow-none transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Download .TXT
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}