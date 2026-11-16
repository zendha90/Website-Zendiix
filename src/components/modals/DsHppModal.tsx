import React, { useState, useMemo, useRef } from "react";
import {
  X,
  Search,
  Plus,
  Trash2,
  UploadCloud,
  RotateCcw,
  Save,
  CheckCircle2,
  Tag,
} from "lucide-react";
import {
  DsHppItem,
  DEFAULT_DS_HPP_CATALOG,
  parseDsHppCsvText,
} from "../../utils/dsHppCatalog";

interface DsHppModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalog: DsHppItem[];
  onSaveCatalog: (
    updatedItems: DsHppItem[],
    reapplyToEmptyDrafts: boolean
  ) => Promise<void> | void;
}

export const DsHppModal: React.FC<DsHppModalProps> = ({
  isOpen,
  onClose,
  catalog,
  onSaveCatalog,
}) => {
  const [items, setItems] = useState<DsHppItem[]>(() =>
    JSON.parse(JSON.stringify(catalog))
  );
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("Semua");
  const [newNama, setNewNama] = useState("");
  const [newHarga, setNewHarga] = useState("");
  const [newKategori, setNewKategori] = useState("Softlens");
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [reapplyEmpty, setReapplyEmpty] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (isOpen) {
      setItems(JSON.parse(JSON.stringify(catalog)));
      setStatusMsg(null);
      setShowResetConfirm(false);
    }
  }, [isOpen, catalog]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "Semua" && (item.kategori || "Lainnya") !== categoryFilter) {
        return false;
      }
      if (q && !item.namaProduk.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, search, categoryFilter]);

  if (!isOpen) return null;

  const handleUpdateItem = (
    id: string,
    field: keyof DsHppItem,
    value: string | number
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, [field]: value } : it))
    );
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newNama.trim();
    const cleanPrice = Number(newHarga) || 0;
    if (!cleanName || cleanPrice <= 0) {
      setStatusMsg({
        type: "error",
        text: "Isi Nama Produk dan Harga Beli yang valid (> 0).",
      });
      return;
    }

    const existingIdx = items.findIndex(
      (i) => i.namaProduk.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (existingIdx >= 0) {
      setItems((prev) =>
        prev.map((it, idx) =>
          idx === existingIdx
            ? { ...it, hargaBeli: cleanPrice, kategori: newKategori }
            : it
        )
      );
      setStatusMsg({
        type: "success",
        text: `Harga Beli "${cleanName}" diperbarui menjadi Rp ${cleanPrice.toLocaleString("id-ID")}.`,
      });
    } else {
      setItems((prev) => [
        {
          id: `ds-custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          namaProduk: cleanName,
          hargaBeli: cleanPrice,
          kategori: newKategori,
        },
        ...prev,
      ]);
      setStatusMsg({
        type: "success",
        text: `"${cleanName}" (Rp ${cleanPrice.toLocaleString("id-ID")}) ditambahkan ke daftar.`,
      });
    }

    setNewNama("");
    setNewHarga("");
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || "");
      const defaultKat = file.name.toLowerCase().includes("softlens")
        ? "Softlens"
        : file.name.toLowerCase().includes("aksesoris")
        ? "Aksesoris"
        : "Lainnya";
      const parsed = parseDsHppCsvText(text, defaultKat);
      if (parsed.length === 0) {
        setStatusMsg({
          type: "error",
          text: 'CSV tidak valid. Pastikan terdapat kolom "Nama Produk" dan "Harga Beli".',
        });
        return;
      }

      let updatedCount = 0;
      let addedCount = 0;
      setItems((prev) => {
        const next = [...prev];
        for (const row of parsed) {
          const idx = next.findIndex(
            (x) =>
              x.namaProduk.trim().toLowerCase() ===
              row.namaProduk.trim().toLowerCase()
          );
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              hargaBeli: row.hargaBeli,
              kategori: row.kategori || next[idx].kategori,
            };
            updatedCount++;
          } else {
            next.push(row);
            addedCount++;
          }
        }
        return next;
      });

      setStatusMsg({
        type: "success",
        text: `CSV berhasil diproses: ${updatedCount} diupdate, ${addedCount} produk baru ditambahkan.`,
      });
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleConfirmReset = () => {
    setItems(JSON.parse(JSON.stringify(DEFAULT_DS_HPP_CATALOG)));
    setShowResetConfirm(false);
    setStatusMsg({
      type: "success",
      text: `Daftar dikembalikan ke data default CSV (${DEFAULT_DS_HPP_CATALOG.length} produk). Klik Simpan untuk menerapkan.`,
    });
  };

  const handleSave = async () => {
    const valid = items
      .map((it) => ({
        ...it,
        namaProduk: it.namaProduk.trim(),
        hargaBeli: Number(it.hargaBeli) || 0,
      }))
      .filter((it) => it.namaProduk !== "" && it.hargaBeli > 0);

    setIsSaving(true);
    try {
      await onSaveCatalog(valid, reapplyEmpty);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-fadeIn">
      <div className="bg-white border-2 border-slate-900 shadow-[8px_8px_0px_0px_#0f172a] max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-slate-900 text-white p-3.5 sm:p-4 flex items-center justify-between border-b-2 border-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-sm bg-white text-slate-900 flex items-center justify-center font-black">
              <Tag className="w-4 h-4 stroke-[2.25px]" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                Daftar Referensi HPP DS (Harga Beli)
              </h3>
              <p className="text-[10px] text-slate-400 font-medium">
                Deteksi pintar otomatis berdasarkan kolom <strong className="text-amber-300">Nama Produk</strong> &amp; <strong className="text-amber-300">Harga Beli</strong> • {items.length} Produk
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 stroke-[2.5px]" />
          </button>
        </div>

        {/* Status Notification */}
        {statusMsg && (
          <div
            className={`px-4 py-2 text-xs font-bold flex items-center justify-between border-b border-slate-200 ${
              statusMsg.type === "success"
                ? "bg-emerald-50 text-emerald-800"
                : "bg-rose-50 text-rose-700"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {statusMsg.text}
            </span>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick Add & CSV Import Bar */}
        <div className="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 space-y-3">
          <form onSubmit={handleAddItem} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div className="sm:col-span-5">
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                Tambah / Update Nama Produk
              </label>
              <input
                type="text"
                placeholder="Contoh: Kitty Kawaii atau Bio True 300ml"
                value={newNama}
                onChange={(e) => setNewNama(e.target.value)}
                className="w-full h-9 px-2.5 bg-white border-2 border-slate-300 rounded text-xs font-bold text-slate-900 focus:border-indigo-600 outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                Harga Beli / HPP (Rp)
              </label>
              <input
                type="number"
                placeholder="54000"
                value={newHarga}
                onChange={(e) => setNewHarga(e.target.value)}
                className="w-full h-9 px-2.5 bg-white border-2 border-slate-300 rounded text-xs font-mono font-bold text-right text-slate-900 focus:border-indigo-600 outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">
                Kategori
              </label>
              <select
                value={newKategori}
                onChange={(e) => setNewKategori(e.target.value)}
                className="w-full h-9 px-2 bg-white border-2 border-slate-300 rounded text-xs font-bold text-slate-800 focus:border-indigo-600 outline-none"
              >
                <option value="Softlens">Softlens</option>
                <option value="Aksesoris">Aksesoris</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full h-9 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs border-2 border-slate-900 transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.25px]" />
                Tambah
              </button>
            </div>
          </form>

          {/* Filter, Search, Import CSV, Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              {["Semua", "Softlens", "Aksesoris", "Lainnya"].map((kat) => (
                <button
                  key={kat}
                  type="button"
                  onClick={() => setCategoryFilter(kat)}
                  className={`px-2.5 py-1 rounded text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    categoryFilter === kat
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 border border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  {kat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari produk HPP..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="bg-white border border-slate-300 rounded pl-8 pr-7 py-1 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 w-44 sm:w-52"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <input
                ref={csvInputRef}
                type="file"
                accept=".csv"
                onChange={handleImportCsv}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-300 rounded text-[10px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                title="Upload CSV terbaru dengan kolom Nama Produk & Harga Beli untuk mengupdate daftar"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                Update via CSV
              </button>

              {showResetConfirm ? (
                <div className="flex items-center gap-1 bg-rose-50 border border-rose-300 px-2 py-1 rounded">
                  <span className="text-[9px] font-black text-rose-700 uppercase">Reset Default?</span>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="px-2 py-0.5 bg-rose-600 text-white rounded text-[9px] font-black cursor-pointer"
                  >
                    Ya
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="px-2 py-0.5 bg-white text-slate-700 border border-slate-300 rounded text-[9px] font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                  title="Kembalikan ke daftar awal dari CSV Softlens & Aksesoris"
                >
                  <RotateCcw className="w-3 h-3" />
                  Default CSV
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Editable Table List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 min-h-[260px]">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-900 text-white text-[10px] uppercase tracking-wider sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2 w-10 text-center">#</th>
                <th className="px-3 py-2">Nama Produk (Kata Kunci Deteksi)</th>
                <th className="px-3 py-2 w-32">Kategori</th>
                <th className="px-3 py-2 w-40 text-right">Harga Beli / HPP (Rp)</th>
                <th className="px-3 py-2 w-14 text-center">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    Tidak ada item HPP yang cocok dengan filter / pencarian.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 text-center font-mono text-slate-400 text-[10px]">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="text"
                        value={item.namaProduk}
                        onChange={(e) =>
                          handleUpdateItem(item.id, "namaProduk", e.target.value)
                        }
                        className="w-full px-2 py-1 bg-transparent hover:bg-white focus:bg-white border border-transparent focus:border-indigo-500 rounded font-bold text-slate-900 outline-none"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <select
                        value={item.kategori || "Lainnya"}
                        onChange={(e) =>
                          handleUpdateItem(item.id, "kategori", e.target.value)
                        }
                        className="w-full px-2 py-1 bg-slate-100 border border-slate-200 rounded text-[11px] font-bold text-slate-700 outline-none focus:border-indigo-500"
                      >
                        <option value="Softlens">Softlens</option>
                        <option value="Aksesoris">Aksesoris</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="number"
                        value={item.hargaBeli}
                        onChange={(e) =>
                          handleUpdateItem(
                            item.id,
                            "hargaBeli",
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-full px-2 py-1 bg-indigo-50/50 hover:bg-white focus:bg-white border border-slate-200 focus:border-indigo-600 rounded font-mono font-black text-right text-indigo-900 outline-none"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                        title="Hapus item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 bg-slate-100 border-t-2 border-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={reapplyEmpty}
              onChange={(e) => setReapplyEmpty(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
            />
            <span className="flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-indigo-600" />
              Terapkan deteksi ulang HPP pada draft DS yang sedang dibuka
            </span>
          </label>

          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-200 text-slate-700 font-bold uppercase tracking-wider text-xs border-2 border-slate-900 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black uppercase tracking-wider text-xs border-2 border-slate-900 shadow-[2px_2px_0px_0px_#0f172a] active:translate-y-[1px] transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 stroke-[2.5px]" />
              {isSaving ? "Menyimpan..." : "Simpan Daftar HPP"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
