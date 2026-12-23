import React, { useState, useEffect, useMemo } from "react";
import {
  ArrowDown,
  X,
  ArrowRight,
  Pencil,
  Trash2,
  Settings,
  Plus,
  RotateCcw,
  Check,
  SlidersHorizontal,
  Filter,
  CopyCheck,
  Layers,
} from "lucide-react";
import { Product } from "../../services";
import { SearchableProductSelect } from "../SearchableProductSelect";
import { findAutoMatch } from "../../utils/helpers";
import { parseIncomingTextByConfig } from "../../utils/parsers";
import {
  DEFAULT_SUPPLIER_CONFIGS,
  DOUBLE_QTY_MODE_OPTIONS,
  DoubleQtyRuleMode,
  getDefaultSupplierProfiles,
  IncomingPasteFormatType,
  loadSupplierProfilesFromStorage,
  normalizeSupplierProfile,
  PASTE_FORMAT_OPTIONS,
  saveSupplierProfilesToStorage,
  SupplierConfig,
  SupplierIncomingProfile,
} from "../../utils/supplierConfigs";

export interface IncomingTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  upsertProduct: (p: any) => Promise<string>;
  addIncomingGood: (ig: any) => Promise<any>;
  setSavingProgress: (
    progress: { current: number; total: number; title?: string } | null
  ) => void;
}

interface TagListEditorProps {
  label: string;
  helper?: string;
  items: string[];
  placeholder: string;
  badgeClass: string;
  emptyText?: string;
  onAdd: (value: string) => void;
  onRemove: (index: number) => void;
}

function TagListEditor({
  label,
  helper,
  items,
  placeholder,
  badgeClass,
  emptyText = "Belum ada item",
  onAdd,
  onRemove,
}: TagListEditorProps) {
  const [draft, setDraft] = useState("");

  const commit = () => {
    const val = draft.trim();
    if (!val) return;
    if (!items.some((i) => i.toLowerCase() === val.toLowerCase())) {
      onAdd(val);
    }
    setDraft("");
  };

  return (
    <div className="space-y-1.5">
      <div>
        <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider leading-tight">
          {label}
        </label>
        {helper && (
          <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
            {helper}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 border-2 border-slate-300 p-2 min-h-[42px] max-h-[116px] overflow-y-auto bg-slate-50">
        {items.map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}
          >
            <span className="break-all">{item}</span>
            <button
              type="button"
              onClick={() => onRemove(idx)}
              className="opacity-80 hover:opacity-100 font-black ml-0.5 text-[10px] leading-none"
              aria-label={`Hapus ${item}`}
            >
              ✕
            </button>
          </span>
        ))}
        {items.length === 0 && (
          <span className="text-[10px] text-slate-400 italic self-center">
            {emptyText}
          </span>
        )}
      </div>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          className="flex-1 px-2.5 py-1.5 border-2 border-slate-900 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit();
            }
          }}
        />
        <button
          type="button"
          onClick={commit}
          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase shrink-0"
        >
          Tambah
        </button>
      </div>
    </div>
  );
}

type ConfigSubTab = "format" | "double" | "filter";

export function IncomingTextModal({
  isOpen,
  onClose,
  products,
  upsertProduct,
  addIncomingGood,
  setSavingProgress,
}: IncomingTextModalProps) {
  const [replacementGlobal] = useState<{ old: string; new: string }[]>(() => {
    try {
      const saved = localStorage.getItem("replacementGlobal");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [profiles, setProfiles] = useState<SupplierIncomingProfile[]>(() =>
    loadSupplierProfilesFromStorage()
  );
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    () => loadSupplierProfilesFromStorage()[0]?.id || "akumaucantik"
  );

  const [rawText, setRawText] = useState("");
  const [isConfigPanelOpen, setIsConfigPanelOpen] = useState(false);
  const [configSubTab, setConfigSubTab] = useState<ConfigSubTab>("format");
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const [parsedItems, setParsedItems] = useState<
    {
      rawName: string;
      qty: number;
      overrideProductId?: string;
      isEditingMapping?: boolean;
      isEditingProductDetails?: boolean;
      customProductDetails?: {
        kodeBarang?: string;
        namaBarang?: string;
        supplier?: string;
        hargaBeli?: number;
        hargaJual?: number;
        color?: string;
        bc?: string;
        kadarAir?: string;
      };
      detectedUnit?: string;
      isAlreadyDoubled?: boolean;
      appliedMultiplier?: number;
    }[]
  >([]);

  useEffect(() => {
    saveSupplierProfilesToStorage(profiles);
  }, [profiles]);

  const activeProfile = useMemo(() => {
    return (
      profiles.find((p) => p.id === selectedProfileId) ||
      profiles[0] ||
      getDefaultSupplierProfiles()[0]
    );
  }, [profiles, selectedProfileId]);

  const activeFormatMeta = useMemo(() => {
    return (
      PASTE_FORMAT_OPTIONS.find((f) => f.value === activeProfile.pasteFormat) ||
      PASTE_FORMAT_OPTIONS[0]
    );
  }, [activeProfile.pasteFormat]);

  const updateActiveProfile = (
    updater: (prev: SupplierIncomingProfile) => SupplierIncomingProfile
  ) => {
    setProfiles((prevList) =>
      prevList.map((p) => (p.id === activeProfile.id ? updater(p) : p))
    );
  };

  const handleAddCustomSupplier = () => {
    const newId = `custom-${Date.now()}`;
    const customCount = profiles.filter((p) => !p.isBuiltIn).length + 1;
    const newProfile = normalizeSupplierProfile({
      id: newId,
      name: `Supplier ${customCount}`,
      description: "Format kustom baru",
      defaultSupplierTag: "",
      pasteFormat: "qty-unit-name",
      samplePlaceholder: "Contoh:\n2 psg Nama Produk -0.00\n1 btl Cairan 60ml",
      doubleQtyMode: "unit_and_keyword",
      doubleMultiplier: 2,
      doubleUnits: ["pasang", "psg"],
      doubleKeywords: [],
      unwantedWords: [],
      skipLineKeywords: ["❌"],
      stripPriceAtEnd: true,
      stripCheckmarks: true,
      productLineKeywords: [],
      replacements: [],
      isBuiltIn: false,
    });
    setProfiles((prev) => [...prev, newProfile]);
    setSelectedProfileId(newId);
    setIsConfigPanelOpen(true);
    setConfigSubTab("format");
    setStatusNotice({
      type: "info",
      text: `Profil "${newProfile.name}" ditambahkan. Atur format paste & aturannya di panel konfigurasi.`,
    });
  };

  const handleDeleteCustomSupplier = (id: string) => {
    const target = profiles.find((p) => p.id === id);
    if (!target || target.isBuiltIn) return;
    const nextList = profiles.filter((p) => p.id !== id);
    setProfiles(nextList);
    if (selectedProfileId === id) {
      setSelectedProfileId(nextList[0]?.id || "akumaucantik");
    }
    setConfirmDeleteId(null);
    setStatusNotice({
      type: "info",
      text: `Profil supplier "${target.name}" berhasil dihapus.`,
    });
  };

  const handleResetSingleProfile = () => {
    const builtInDef = (
      DEFAULT_SUPPLIER_CONFIGS as unknown as Record<string, SupplierConfig | undefined>
    )[activeProfile.id];
    if (!builtInDef) return;
    const restored = normalizeSupplierProfile(builtInDef, builtInDef);
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfile.id ? restored : p))
    );
    setStatusNotice({
      type: "info",
      text: `Konfigurasi "${restored.name}" dikembalikan ke default.`,
    });
  };

  const handleResetAllProfiles = () => {
    const defaults = getDefaultSupplierProfiles();
    setProfiles(defaults);
    setSelectedProfileId(defaults[0].id);
    setConfirmResetAll(false);
    setStatusNotice({
      type: "info",
      text: "Seluruh konfigurasi supplier dikembalikan ke pengaturan default.",
    });
  };

  const handleProcessText = () => {
    setStatusNotice(null);
    if (!rawText.trim()) {
      setParsedItems([]);
      setStatusNotice({
        type: "error",
        text: "Tempel daftar teks terlebih dahulu sebelum memproses.",
      });
      return;
    }

    const newList = parseIncomingTextByConfig(
      rawText,
      activeProfile,
      replacementGlobal
    );
    setParsedItems(newList);
    if (newList.length === 0) {
      setStatusNotice({
        type: "error",
        text: `Tidak ada baris yang cocok dengan format "${activeFormatMeta.label}". Periksa pilihan format paste atau kata yang diabaikan pada konfigurasi supplier "${activeProfile.name}".`,
      });
    } else {
      const doubledCount = newList.filter((item) => item.isAlreadyDoubled).length;
      setStatusNotice({
        type: "success",
        text: `Berhasil mendeteksi ${newList.length} baris dari "${activeProfile.name}"${
          doubledCount > 0 ? ` (${doubledCount} baris terkena aturan pengali Qty)` : ""
        }.`,
      });
    }
  };

  const handleSaveBulkIncoming = async () => {
    const itemsToSave = parsedItems.filter(
      (item) => item.rawName.trim() && item.qty > 0
    );

    if (itemsToSave.length === 0) {
      setStatusNotice({
        type: "error",
        text: "Tidak ada barang valid untuk ditambahkan.",
      });
      return;
    }

    setSavingProgress({
      current: 0,
      total: itemsToSave.length,
      title: "Menyinkronkan Data Barang Masuk",
    });

    for (let i = 0; i < itemsToSave.length; i++) {
      const item = itemsToSave[i];
      const cleanName = item.rawName.trim();
      let matched: Product | undefined = undefined;

      if (item.overrideProductId === "new") {
        // Explicitly forced to create new
      } else if (item.overrideProductId) {
        matched = products.find((p) => p.id === item.overrideProductId);
      } else {
        matched = findAutoMatch(cleanName, products);
      }

      let prodId = "";
      let prodKode = "";
      let prodNama = "";
      let prodSupplier = "";

      if (matched) {
        prodId = matched.id!;
        prodKode = matched.kodeBarang;
        prodNama = matched.namaBarang;
        prodSupplier = matched.supplier || activeProfile.defaultSupplierTag || "";

        if (item.customProductDetails) {
          const updatedProduct: Product = {
            ...matched,
            kodeBarang:
              item.customProductDetails.kodeBarang || matched.kodeBarang,
            namaBarang:
              item.customProductDetails.namaBarang || matched.namaBarang,
            supplier:
              item.customProductDetails.supplier !== undefined
                ? item.customProductDetails.supplier
                : matched.supplier || "",
            hargaBeli:
              item.customProductDetails.hargaBeli !== undefined
                ? Number(item.customProductDetails.hargaBeli)
                : matched.hargaBeli || 0,
            hargaJual:
              item.customProductDetails.hargaJual !== undefined
                ? Number(item.customProductDetails.hargaJual)
                : matched.hargaJual || 0,
            color:
              item.customProductDetails.color !== undefined
                ? item.customProductDetails.color
                : matched.color || "",
            bc:
              item.customProductDetails.bc !== undefined
                ? item.customProductDetails.bc
                : matched.bc || "",
            kadarAir:
              item.customProductDetails.kadarAir !== undefined
                ? item.customProductDetails.kadarAir
                : matched.kadarAir || "",
          };
          await upsertProduct(updatedProduct);
          prodKode = updatedProduct.kodeBarang;
          prodNama = updatedProduct.namaBarang;
          prodSupplier = updatedProduct.supplier || "";
        }
      } else {
        try {
          const finalKode = item.customProductDetails?.kodeBarang || cleanName;
          const finalNama = item.customProductDetails?.namaBarang || cleanName;
          const defaultSup =
            item.customProductDetails?.supplier !== undefined
              ? item.customProductDetails.supplier
              : activeProfile.defaultSupplierTag || "";
          const generatedId = await upsertProduct({
            kodeBarang: finalKode,
            namaBarang: finalNama,
            supplier: defaultSup,
            hargaBeli: Number(item.customProductDetails?.hargaBeli || 0),
            hargaJual: Number(item.customProductDetails?.hargaJual || 0),
            stokAwal: 0,
            color: item.customProductDetails?.color || "",
            bc: item.customProductDetails?.bc || "",
            kadarAir: item.customProductDetails?.kadarAir || "",
          });
          prodId = generatedId;
          prodKode = finalKode;
          prodNama = finalNama;
          prodSupplier = defaultSup;
        } catch (err) {
          console.error("Gagal membuat produk otomatis:", cleanName, err);
          setSavingProgress({
            current: i + 1,
            total: itemsToSave.length,
            title: "Menyinkronkan Data Barang Masuk",
          });
          continue;
        }
      }

      try {
        await addIncomingGood({
          productId: prodId,
          kodeBarang: prodKode,
          namaBarang: prodNama,
          qty: item.qty,
          tanggal: null,
          supplier: prodSupplier,
        });
      } catch (e) {
        console.error("Error adding incoming good", e);
      }
      setSavingProgress({
        current: i + 1,
        total: itemsToSave.length,
        title: "Menyinkronkan Data Barang Masuk",
      });
    }

    setSavingProgress(null);
    setRawText("");
    setParsedItems([]);
    setStatusNotice(null);
    onClose();
  };

  const handleParsedItemNameChange = (index: number, val: string) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], rawName: val };
      return copy;
    });
  };

  const handleParsedItemQtyChange = (index: number, val: number) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], qty: val };
      return copy;
    });
  };

  const handleParsedItemOverrideChange = (index: number, val: string) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], overrideProductId: val };
      return copy;
    });
  };

  const handleParsedItemToggleEditMapping = (index: number) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        isEditingMapping: !copy[index].isEditingMapping,
      };
      return copy;
    });
  };

  const handleParsedItemToggleEditDetails = (index: number) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      const item = copy[index];
      const isOpening = !item.isEditingProductDetails;

      let customProductDetails = item.customProductDetails;
      if (isOpening && !customProductDetails) {
        const cleanName = item.rawName.trim();
        let matched: Product | undefined = undefined;
        if (item.overrideProductId === "new") {
          // New
        } else if (item.overrideProductId) {
          matched = products.find((p) => p.id === item.overrideProductId);
        } else {
          matched = findAutoMatch(cleanName, products);
        }

        customProductDetails = {
          kodeBarang: matched ? matched.kodeBarang : cleanName,
          namaBarang: matched ? matched.namaBarang : cleanName,
          supplier: matched
            ? matched.supplier || activeProfile.defaultSupplierTag || ""
            : activeProfile.defaultSupplierTag || "",
          hargaBeli: matched ? matched.hargaBeli || 0 : 0,
          hargaJual: matched ? matched.hargaJual || 0 : 0,
          color: matched ? matched.color || "" : "",
          bc: matched ? matched.bc || "" : "",
          kadarAir: matched ? matched.kadarAir || "" : "",
        };
      }

      copy[index] = {
        ...item,
        isEditingProductDetails: isOpening,
        customProductDetails,
      };
      return copy;
    });
  };

  const handleCustomProductDetailsChange = (
    index: number,
    field: string,
    value: any
  ) => {
    setParsedItems((prev) => {
      const copy = [...prev];
      const item = copy[index];
      if (item.customProductDetails) {
        copy[index] = {
          ...item,
          customProductDetails: {
            ...item.customProductDetails,
            [field]: value,
          },
        };
      }
      return copy;
    });
  };

  const handleParsedItemDelete = (index: number) => {
    setParsedItems((prev) => prev.filter((_, i) => i !== index));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white border-4 border-slate-900 w-full max-w-5xl shadow-[16px_16px_0px_0px_#0f172a] my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b-4 border-slate-900 flex items-center justify-between bg-slate-50 shrink-0 gap-3">
          <h3 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2.5 uppercase tracking-widest">
            <ArrowDown className="w-6 h-6 border-2 border-slate-900 bg-emerald-100 p-1 shadow-[2px_2px_0px_0px_#0f172a] shrink-0" />{" "}
            <span>Tambah Barang Masuk via Teks</span>
          </h3>
          <button
            type="button"
            onClick={() => {
              onClose();
              setRawText("");
              setParsedItems([]);
              setStatusNotice(null);
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 md:p-8 overflow-y-auto flex-1 space-y-6">
          {/* Supplier / Format Selector */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-black text-slate-800 uppercase tracking-widest">
                  Pilih Supplier &amp; Format Paste Teks
                </label>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  Setiap supplier punya aturan format paste, double qty, kata
                  yang diabaikan, dan ganti teks tersendiri.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddCustomSupplier}
                  className="px-3 py-1.5 border-2 border-slate-900 bg-white hover:bg-emerald-50 text-slate-900 text-xs font-black uppercase tracking-wider transition-all shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-[1px] active:translate-x-[1px] active:shadow-none flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah Supplier
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfigPanelOpen((prev) => !prev)}
                  className={`px-3 py-1.5 border-2 border-slate-900 text-xs font-black uppercase tracking-wider transition-all shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-[1px] active:translate-x-[1px] active:shadow-none flex items-center gap-1.5 ${
                    isConfigPanelOpen
                      ? "bg-amber-300 text-slate-900"
                      : "bg-white text-slate-900 hover:bg-amber-50"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {isConfigPanelOpen
                    ? "Tutup Konfigurasi"
                    : `Konfigurasi: ${activeProfile.name}`}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {profiles.map((prof) => {
                const isSelected = prof.id === activeProfile.id;
                const fmtMeta = PASTE_FORMAT_OPTIONS.find(
                  (f) => f.value === prof.pasteFormat
                );
                const hasDouble = prof.doubleQtyMode !== "off";
                const filterCount =
                  (prof.unwantedWords?.length || 0) +
                  (prof.skipLineKeywords?.length || 0);

                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => {
                      setSelectedProfileId(prof.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`p-3 text-left border-2 border-slate-900 font-bold transition-all shadow-[2px_2px_0px_0px_#0f172a] active:shadow-none flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? "bg-emerald-100"
                        : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-900 leading-tight break-words">
                        {prof.name}
                      </div>
                      {!prof.isBuiltIn && (
                        <span className="text-[9px] px-1 py-0.5 bg-indigo-100 text-indigo-800 border border-indigo-300 font-black uppercase shrink-0">
                          Kustom
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-600 font-medium line-clamp-1">
                      {prof.description || fmtMeta?.shortLabel}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      <span className="text-[9px] font-black px-1.5 py-0.5 bg-white/80 border border-slate-400 text-slate-700 uppercase">
                        {fmtMeta?.shortLabel || prof.pasteFormat}
                      </span>
                      {hasDouble && (
                        <span className="text-[9px] font-black px-1.5 py-0.5 bg-slate-900 text-amber-300 uppercase">
                          ×{prof.doubleMultiplier}
                        </span>
                      )}
                      {filterCount > 0 && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-400">
                          {filterCount} filter
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-Supplier Dynamic Configuration Panel */}
          {isConfigPanelOpen && (
            <div className="p-4 sm:p-5 bg-amber-50/70 border-4 border-dashed border-slate-900 space-y-4">
              {/* Config Top Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b-2 border-slate-900 pb-3">
                <div>
                  <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-1.5">
                    <Settings className="w-4 h-4" />
                    Konfigurasi Supplier: {activeProfile.name}
                  </h4>
                  <p className="text-[11px] font-semibold text-amber-900 mt-0.5">
                    Semua perubahan otomatis tersimpan dan langsung berlaku saat
                    menekan "Proses Teks &amp; Deteksi".
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeProfile.isBuiltIn ? (
                    <button
                      type="button"
                      onClick={handleResetSingleProfile}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-900 border-2 border-slate-900 text-[10px] font-black uppercase tracking-wider flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Supplier Ini
                    </button>
                  ) : confirmDeleteId === activeProfile.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteCustomSupplier(activeProfile.id)
                        }
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white border-2 border-slate-900 text-[10px] font-black uppercase"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 bg-white text-slate-800 border-2 border-slate-900 text-[10px] font-black uppercase"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeProfile.id)}
                      className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-900 border-2 border-rose-900 text-[10px] font-black uppercase tracking-wider flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Hapus Supplier
                    </button>
                  )}

                  {confirmResetAll ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleResetAllProfiles}
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white border-2 border-slate-900 text-[10px] font-black uppercase"
                      >
                        Konfirmasi Reset Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(false)}
                        className="px-2.5 py-1 bg-white text-slate-800 border-2 border-slate-900 text-[10px] font-black uppercase"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(true)}
                      className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-800 border-2 border-rose-900 text-[10px] font-black uppercase tracking-wider"
                    >
                      Reset Semua
                    </button>
                  )}
                </div>
              </div>

              {/* Sub-Navigation Tabs inside Config */}
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    id: "format" as ConfigSubTab,
                    label: "Format Paste & Identitas",
                    icon: Layers,
                  },
                  {
                    id: "double" as ConfigSubTab,
                    label: "Aturan Double Qty",
                    icon: CopyCheck,
                  },
                  {
                    id: "filter" as ConfigSubTab,
                    label: "Kata Diabaikan & Ganti Teks",
                    icon: Filter,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = configSubTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setConfigSubTab(tab.id)}
                      className={`px-3 py-2 border-2 border-slate-900 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                        active
                          ? "bg-slate-900 text-white shadow-[2px_2px_0px_0px_#f59e0b]"
                          : "bg-white text-slate-800 hover:bg-slate-100"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: Format Paste & Identitas */}
              {configSubTab === "format" && (
                <div className="p-4 bg-white border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                        Nama Supplier / Profil
                      </label>
                      <input
                        type="text"
                        value={activeProfile.name}
                        onChange={(e) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            name: e.target.value,
                          }))
                        }
                        placeholder="Misal: LINA, KIM, Tokopedia"
                        className="w-full px-2.5 py-2 border-2 border-slate-900 text-xs font-bold text-slate-900 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                        Deskripsi Singkat
                      </label>
                      <input
                        type="text"
                        value={activeProfile.description}
                        onChange={(e) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            description: e.target.value,
                          }))
                        }
                        placeholder="Contoh: 1psg Maki Gray"
                        className="w-full px-2.5 py-2 border-2 border-slate-900 text-xs font-bold text-slate-900 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                        Tag Supplier Default (Katalog)
                      </label>
                      <input
                        type="text"
                        value={activeProfile.defaultSupplierTag}
                        onChange={(e) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            defaultSupplierTag: e.target.value,
                          }))
                        }
                        placeholder="Contoh: S-KIM / S-akumaucantik"
                        className="w-full px-2.5 py-2 border-2 border-slate-900 text-xs font-bold text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                        Format Paste Teks Supplier Ini
                      </label>
                      <select
                        value={activeProfile.pasteFormat}
                        onChange={(e) => {
                          const nextFmt = e.target
                            .value as IncomingPasteFormatType;
                          const meta = PASTE_FORMAT_OPTIONS.find(
                            (o) => o.value === nextFmt
                          );
                          updateActiveProfile((p) => ({
                            ...p,
                            pasteFormat: nextFmt,
                            samplePlaceholder:
                              p.samplePlaceholder ||
                              (meta ? `Contoh:\n${meta.example}` : ""),
                          }));
                        }}
                        className="w-full px-2.5 py-2 border-2 border-slate-900 bg-white text-xs font-black text-slate-900 focus:outline-none"
                      >
                        {PASTE_FORMAT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <div className="p-2.5 bg-slate-50 border border-slate-300 text-[11px] font-mono text-slate-700 whitespace-pre-wrap">
                        <div className="text-[9px] font-sans font-black uppercase text-slate-500 mb-1">
                          Pola Format Terpilih:
                        </div>
                        {activeFormatMeta.example}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                        Catatan / Contoh Placeholder Textarea
                      </label>
                      <textarea
                        rows={4}
                        value={activeProfile.samplePlaceholder}
                        onChange={(e) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            samplePlaceholder: e.target.value,
                          }))
                        }
                        placeholder="Tuliskan contoh format teks agar mudah diingat saat paste..."
                        className="w-full p-2.5 border-2 border-slate-900 font-mono text-xs text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  {activeProfile.pasteFormat === "shopee-invoice" && (
                    <div className="pt-3 border-t border-slate-200">
                      <TagListEditor
                        label="Kata Kunci Pendeteksi Baris Judul Produk (Format Invoice Shopee)"
                        helper="Baris yang mengandung salah satu kata di bawah dianggap sebagai awal judul produk baru."
                        items={activeProfile.productLineKeywords || []}
                        placeholder="Contoh: Softlens, MSBS, Kotak"
                        badgeClass="bg-orange-600 text-white"
                        emptyText="Menggunakan kata kunci default Shopee"
                        onAdd={(val) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            productLineKeywords: [
                              ...(p.productLineKeywords || []),
                              val,
                            ],
                          }))
                        }
                        onRemove={(idx) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            productLineKeywords: (
                              p.productLineKeywords || []
                            ).filter((_, i) => i !== idx),
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Aturan Double Qty */}
              {configSubTab === "double" && (
                <div className="p-4 bg-white border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2 space-y-1">
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                        Mode Aturan Double Qty
                      </label>
                      <select
                        value={activeProfile.doubleQtyMode}
                        onChange={(e) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            doubleQtyMode: e.target.value as DoubleQtyRuleMode,
                          }))
                        }
                        className="w-full px-2.5 py-2 border-2 border-slate-900 bg-white text-xs font-black text-slate-900 focus:outline-none"
                      >
                        {DOUBLE_QTY_MODE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-500 font-medium">
                        {
                          DOUBLE_QTY_MODE_OPTIONS.find(
                            (o) => o.value === activeProfile.doubleQtyMode
                          )?.desc
                        }
                      </p>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                        Faktor Pengali Qty
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-700">
                          ×
                        </span>
                        <input
                          type="number"
                          min={2}
                          max={24}
                          step={1}
                          disabled={activeProfile.doubleQtyMode === "off"}
                          value={activeProfile.doubleMultiplier || 2}
                          onChange={(e) => {
                            const val = Math.max(
                              2,
                              Math.min(24, Number(e.target.value) || 2)
                            );
                            updateActiveProfile((p) => ({
                              ...p,
                              doubleMultiplier: val,
                            }));
                          }}
                          className="w-full px-2.5 py-2 border-2 border-slate-900 font-mono text-xs font-black text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none"
                        />
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Default 2 (1 pasang → 2 botol/pcs)
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                    <TagListEditor
                      label="Satuan Pemicu Pengali (e.g. pasang, psg)"
                      helper="Digunakan bila mode memakai pengecekan satuan."
                      items={activeProfile.doubleUnits || []}
                      placeholder="Ketik satuan lalu Enter (cth: psg)"
                      badgeClass="bg-emerald-700 text-white uppercase"
                      emptyText="Belum ada satuan terdaftar"
                      onAdd={(val) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          doubleUnits: [...(p.doubleUnits || []), val],
                        }))
                      }
                      onRemove={(idx) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          doubleUnits: (p.doubleUnits || []).filter(
                            (_, i) => i !== idx
                          ),
                        }))
                      }
                    />

                    <TagListEditor
                      label="Kata Kunci Produk Pemicu Pengali"
                      helper="Digunakan bila mode memakai pengecekan kata kunci nama produk."
                      items={activeProfile.doubleKeywords || []}
                      placeholder="Ketik kata kunci lalu Enter (cth: maki)"
                      badgeClass="bg-slate-900 text-white uppercase"
                      emptyText="Belum ada kata kunci terdaftar"
                      onAdd={(val) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          doubleKeywords: [...(p.doubleKeywords || []), val],
                        }))
                      }
                      onRemove={(idx) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          doubleKeywords: (p.doubleKeywords || []).filter(
                            (_, i) => i !== idx
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              {/* Tab 3: Kata Diabaikan, Baris Skip, & Ganti Teks */}
              {configSubTab === "filter" && (
                <div className="p-4 bg-white border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <TagListEditor
                      label="Kata / Frasa yang Dihapus dari Teks"
                      helper="Teks ini otomatis dibuang dari nama produk sebelum dicocokkan ke katalog."
                      items={activeProfile.unwantedWords || []}
                      placeholder="Contoh: ( ½ Pasang ), -1 LENS/BTL/BOX, FREE"
                      badgeClass="bg-amber-600 text-white"
                      emptyText="Belum ada kata yang dihapus"
                      onAdd={(val) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          unwantedWords: [...(p.unwantedWords || []), val],
                        }))
                      }
                      onRemove={(idx) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          unwantedWords: (p.unwantedWords || []).filter(
                            (_, i) => i !== idx
                          ),
                        }))
                      }
                    />

                    <TagListEditor
                      label="Baris yang Diabaikan Total (Skip Baris)"
                      helper="Jika satu baris mengandung kata/simbol ini, seluruh baris langsung dilewati."
                      items={activeProfile.skipLineKeywords || []}
                      placeholder="Contoh: ❌, KOSONG, TOTAL, ONGKIR, CANCEL"
                      badgeClass="bg-rose-700 text-white"
                      emptyText="Belum ada filter skip baris"
                      onAdd={(val) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          skipLineKeywords: [
                            ...(p.skipLineKeywords || []),
                            val,
                          ],
                        }))
                      }
                      onRemove={(idx) =>
                        updateActiveProfile((p) => ({
                          ...p,
                          skipLineKeywords: (p.skipLineKeywords || []).filter(
                            (_, i) => i !== idx
                          ),
                        }))
                      }
                    />
                  </div>

                  {/* Quick cleaning toggles */}
                  <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-slate-200">
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={activeProfile.stripCheckmarks !== false}
                        onChange={(e) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            stripCheckmarks: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 accent-slate-900"
                      />
                      <span className="text-xs font-bold text-slate-800">
                        Bersihkan emoji centang &amp; bullet (✅, •, -)
                      </span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(activeProfile.stripPriceAtEnd)}
                        onChange={(e) =>
                          updateActiveProfile((p) => ({
                            ...p,
                            stripPriceAtEnd: e.target.checked,
                          }))
                        }
                        className="w-4 h-4 accent-slate-900"
                      />
                      <span className="text-xs font-bold text-slate-800">
                        Hapus harga di akhir baris (Rp 50.000 / @ 50000)
                      </span>
                    </label>
                  </div>

                  {/* Per-supplier text replacements */}
                  <div className="space-y-2 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <label className="block text-[10px] font-black text-slate-700 uppercase tracking-wider">
                          Ganti Teks Otomatis Khusus Supplier Ini (Cari → Ganti)
                        </label>
                        <p className="text-[10px] text-slate-500">
                          Berguna untuk menstandarkan singkatan/nama unik dari
                          supplier ini agar otomatis cocok dengan katalog.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveProfile((p) => ({
                            ...p,
                            replacements: [
                              ...(p.replacements || []),
                              { old: "", new: "" },
                            ],
                          }))
                        }
                        className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black uppercase flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3 h-3" /> Tambah Ganti Teks
                      </button>
                    </div>

                    {(activeProfile.replacements || []).length === 0 ? (
                      <div className="p-3 bg-slate-50 border-2 border-slate-200 text-[11px] text-slate-400 italic">
                        Belum ada aturan ganti teks khusus untuk{" "}
                        {activeProfile.name}.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                        {(activeProfile.replacements || []).map((rep, rIdx) => (
                          <div
                            key={rIdx}
                            className="grid grid-cols-12 gap-2 items-center"
                          >
                            <input
                              type="text"
                              value={rep.old}
                              placeholder="Teks asli (cth: NMD)"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateActiveProfile((p) => {
                                  const next = [...(p.replacements || [])];
                                  next[rIdx] = { ...next[rIdx], old: val };
                                  return { ...p, replacements: next };
                                });
                              }}
                              className="col-span-5 px-2 py-1.5 border-2 border-slate-900 text-xs font-bold focus:outline-none"
                            />
                            <div className="col-span-1 text-center text-xs font-black text-slate-500">
                              →
                            </div>
                            <input
                              type="text"
                              value={rep.new}
                              placeholder="Diganti menjadi (cth: New More Dubai)"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateActiveProfile((p) => {
                                  const next = [...(p.replacements || [])];
                                  next[rIdx] = { ...next[rIdx], new: val };
                                  return { ...p, replacements: next };
                                });
                              }}
                              className="col-span-5 px-2 py-1.5 border-2 border-slate-900 text-xs font-bold focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveProfile((p) => ({
                                  ...p,
                                  replacements: (p.replacements || []).filter(
                                    (_, i) => i !== rIdx
                                  ),
                                }))
                              }
                              className="col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-300 flex items-center justify-center"
                              aria-label="Hapus aturan ganti teks"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline Status Notice */}
          {statusNotice && (
            <div
              className={`px-3.5 py-2.5 border-2 border-slate-900 text-xs font-bold flex items-center justify-between gap-2 ${
                statusNotice.type === "error"
                  ? "bg-rose-50 text-rose-900"
                  : statusNotice.type === "success"
                    ? "bg-emerald-50 text-emerald-900"
                    : "bg-amber-50 text-amber-900"
              }`}
            >
              <span>{statusNotice.text}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                className="text-slate-600 hover:text-slate-900 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Raw Text Input */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-black text-slate-700 uppercase tracking-widest">
                Paste Daftar Teks Di Sini ({activeProfile.name})
              </label>
              <span className="text-[10px] font-bold text-slate-500">
                Format aktif:{" "}
                <strong className="text-slate-900">
                  {activeFormatMeta.label}
                </strong>
              </span>
            </div>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                activeProfile.samplePlaceholder ||
                `Contoh:\n${activeFormatMeta.example}`
              }
              rows={6}
              className="w-full p-4 border-2 border-slate-900 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleProcessText}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase tracking-widest text-xs border-2 border-slate-900 shadow-[4px_4px_0px_0px_#0f172a] hover:translate-y-[1px] hover:translate-x-[1px] hover:shadow-[3px_3px_0px_0px_#0f172a] active:translate-y-[3px] active:translate-x-[3px] active:shadow-none transition-all flex items-center gap-1.5"
              >
                Proses Teks &amp; Deteksi{" "}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Parsed Items List */}
          {parsedItems.length > 0 && (
            <div className="space-y-3 pt-4 border-t-2 border-slate-200">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700 uppercase tracking-widest">
                  Hasil Deteksi ({parsedItems.length} Baris)
                </label>
                <span className="text-[10px] text-slate-500 font-bold">
                  Tekan tombol sinkronisasi untuk menyimpan seluruh daftar
                </span>
              </div>

              <div className="border-2 border-slate-900 overflow-hidden">
                <div className="max-h-[300px] overflow-y-auto">
                  <table className="w-full text-left whitespace-nowrap text-xs">
                    <thead className="bg-slate-900 text-white font-black sticky top-0 z-10 uppercase tracking-widest text-[9px]">
                      <tr>
                        <th className="px-4 py-3">
                          Nama Barang (Hasil Deteksi)
                        </th>
                        <th className="px-4 py-3 text-center w-28">Qty</th>
                        <th className="px-4 py-3">Status Pemetaan Katalog</th>
                        <th className="px-4 py-3 text-center w-24">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {parsedItems.map((item, idx) => {
                        const matched = findAutoMatch(item.rawName, products);
                        return (
                          <React.Fragment key={idx}>
                            <tr className="hover:bg-slate-50">
                              <td className="px-4 py-2.5">
                                <input
                                  type="text"
                                  value={item.rawName}
                                  onChange={(e) =>
                                    handleParsedItemNameChange(
                                      idx,
                                      e.target.value
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 border-2 border-slate-900 font-bold text-slate-700 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                                />
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center justify-center gap-1">
                                  <input
                                    type="number"
                                    min="1"
                                    value={item.qty}
                                    onChange={(e) =>
                                      handleParsedItemQtyChange(
                                        idx,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-16 px-1.5 py-1 text-center font-mono border-2 border-slate-900 font-bold focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                                  />
                                  {item.isAlreadyDoubled && (
                                    <span
                                      title={`Otomatis dikalikan ×${item.appliedMultiplier || 2}${
                                        item.detectedUnit
                                          ? ` (satuan: ${item.detectedUnit})`
                                          : ""
                                      }`}
                                      className="px-1.5 py-0.5 bg-amber-200 border border-slate-900 text-slate-900 text-[9px] font-black font-mono"
                                    >
                                      ×{item.appliedMultiplier || 2}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                {item.isEditingMapping ? (
                                  <div className="flex items-center gap-1.5 w-[320px]">
                                    <div className="flex-1 min-w-0">
                                      <SearchableProductSelect
                                        products={products}
                                        value={item.overrideProductId || ""}
                                        onChange={(val) =>
                                          handleParsedItemOverrideChange(
                                            idx,
                                            val
                                          )
                                        }
                                      />
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleParsedItemToggleEditMapping(idx)
                                      }
                                      className="px-2.5 py-1.5 text-xs font-black bg-slate-900 text-white border border-slate-900 transition-all active:translate-y-[1px] shrink-0"
                                    >
                                      Selesai
                                    </button>
                                  </div>
                                ) : (
                                  <div>
                                    {item.overrideProductId === "new" ? (
                                      <span className="text-[10px] font-black text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 rounded-sm uppercase tracking-wider">
                                        Paksa Buat Baru di Katalog
                                      </span>
                                    ) : item.overrideProductId ? (
                                      (() => {
                                        const ovrP = products.find(
                                          (p) => p.id === item.overrideProductId
                                        );
                                        return (
                                          <span className="text-[10px] font-black text-amber-700 bg-amber-50 border border-amber-300 px-2.5 py-1.5 rounded-sm uppercase tracking-wider inline-flex items-center gap-1">
                                            <Check className="w-3 h-3" />
                                            Pemetaan Manual:{" "}
                                            {ovrP
                                              ? ovrP.kodeBarang
                                              : item.overrideProductId}
                                          </span>
                                        );
                                      })()
                                    ) : matched ? (
                                      <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-300 px-2.5 py-1.5 rounded-sm uppercase tracking-wider inline-flex items-center gap-1">
                                        <Check className="w-3 h-3" />
                                        Terpetakan ke: {matched.kodeBarang}
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-black text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1.5 rounded-sm uppercase tracking-wider">
                                        Akan dibuat baru di katalog
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-center flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleParsedItemToggleEditMapping(idx)
                                  }
                                  className={`p-1 px-2 border-2 ${
                                    item.isEditingMapping
                                      ? "bg-amber-100 border-slate-900 text-slate-900"
                                      : "border-transparent hover:border-slate-900 hover:bg-slate-100 text-indigo-600"
                                  }`}
                                  title="Ubah Pemetaan Katalog"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleParsedItemToggleEditDetails(idx)
                                  }
                                  className={`p-1 px-2 border-2 ${
                                    item.isEditingProductDetails
                                      ? "bg-emerald-100 border-slate-900 text-slate-900"
                                      : "border-transparent hover:border-slate-900 hover:bg-slate-100 text-emerald-600"
                                  }`}
                                  title="Edit Detail Barang (Katalog)"
                                >
                                  <Settings className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleParsedItemDelete(idx)}
                                  className="p-1 px-2 border-2 border-transparent hover:border-slate-900 hover:bg-slate-100 text-rose-600"
                                  title="Hapus baris ini"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                            {item.isEditingProductDetails &&
                              item.customProductDetails && (
                                <tr className="bg-slate-50">
                                  <td
                                    colSpan={4}
                                    className="px-6 py-4 border-l-4 border-l-emerald-500 border-b-2 border-slate-900"
                                  >
                                    <div className="space-y-3 whitespace-normal">
                                      <div className="text-xs font-black uppercase text-emerald-800 tracking-wider flex items-center gap-1">
                                        <Settings className="w-3.5 h-3.5" />{" "}
                                        Konfigurasi Detail Katalog untuk "
                                        {item.rawName}"
                                      </div>
                                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-slate-700">
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            Kode Barang
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              item.customProductDetails
                                                .kodeBarang || ""
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "kodeBarang",
                                                e.target.value
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            Nama Barang
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              item.customProductDetails
                                                .namaBarang || ""
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "namaBarang",
                                                e.target.value
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            Supplier
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              item.customProductDetails
                                                .supplier || ""
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "supplier",
                                                e.target.value
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            Harga Beli
                                          </label>
                                          <input
                                            type="number"
                                            value={
                                              item.customProductDetails
                                                .hargaBeli || 0
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "hargaBeli",
                                                Number(e.target.value)
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-mono font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            Harga Jual
                                          </label>
                                          <input
                                            type="number"
                                            value={
                                              item.customProductDetails
                                                .hargaJual || 0
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "hargaJual",
                                                Number(e.target.value)
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-mono font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            Warna
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              item.customProductDetails.color ||
                                              ""
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "color",
                                                e.target.value
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            BC
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              item.customProductDetails.bc || ""
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "bc",
                                                e.target.value
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                        <div className="space-y-1">
                                          <label className="block text-[10px] font-black uppercase text-slate-500">
                                            Kadar Air
                                          </label>
                                          <input
                                            type="text"
                                            value={
                                              item.customProductDetails
                                                .kadarAir || ""
                                            }
                                            onChange={(e) =>
                                              handleCustomProductDetailsChange(
                                                idx,
                                                "kadarAir",
                                                e.target.value
                                              )
                                            }
                                            className="w-full px-2 py-1 text-xs font-bold border-2 border-slate-900 bg-white text-slate-800 focus:outline-none"
                                          />
                                        </div>
                                      </div>
                                      <div className="flex justify-end pt-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleParsedItemToggleEditDetails(
                                              idx
                                            )
                                          }
                                          className="px-3 py-1.5 text-[10px] font-black uppercase bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] transition-all"
                                        >
                                          Selesai Mengisi
                                        </button>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 sm:p-6 border-t-4 border-slate-900 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between shrink-0 gap-4">
          <div className="text-xs text-slate-500 font-bold">
            {parsedItems.length > 0 &&
              (() => {
                const total = parsedItems.length;
                const mappedCount = parsedItems.filter(
                  (i) =>
                    (i.overrideProductId && i.overrideProductId !== "new") ||
                    (!i.overrideProductId && findAutoMatch(i.rawName, products))
                ).length;
                const newCount = total - mappedCount;
                return (
                  <p>
                    Terdeteksi{" "}
                    <span className="font-black text-slate-900">{total}</span>{" "}
                    baris.{" "}
                    <span className="font-black text-emerald-600">
                      {mappedCount}
                    </span>{" "}
                    terpetakan ke katalog,{" "}
                    <span className="font-black text-indigo-600">
                      {newCount}
                    </span>{" "}
                    akan dibuat baru.
                  </p>
                );
              })()}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                setRawText("");
                setParsedItems([]);
                setStatusNotice(null);
              }}
              className="px-6 py-3 bg-white border-2 border-slate-900 text-slate-900 font-black uppercase tracking-widest text-xs shadow-[4px_4px_0px_0px_#0f172a] active:shadow-none transition-all"
            >
              BATAL
            </button>
            <button
              type="button"
              onClick={handleSaveBulkIncoming}
              disabled={parsedItems.length === 0}
              className={`px-8 py-3 border-2 border-slate-900 text-white font-black uppercase tracking-widest text-xs shadow-[4px_4px_0px_0px_#0f172a] active:shadow-none transition-all ${
                parsedItems.length === 0
                  ? "bg-slate-400 cursor-not-allowed shadow-none"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              SINKRONISASI DATA MASUK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}