import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MasterCogsItem, MonthlyFinancialKPIs } from '../../types/shopeeAnalytics';
import {
  formatPercent,
  formatRupiah,
  parseMasterPriceFile,
} from '../../utils/shopeeParsers';

interface MasterCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  masterCogs: MasterCogsItem[];
  activePeriod: MonthlyFinancialKPIs | null;
  onSaveMasterCogs: (nextItems: MasterCogsItem[]) => Promise<void>;
}

export const MasterCatalogModal: React.FC<MasterCatalogModalProps> = ({
  isOpen,
  onClose,
  masterCogs,
  activePeriod,
  onSaveMasterCogs,
}) => {
  const [tab, setTab] = useState<'catalog' | 'margin'>('catalog');
  const [items, setItems] = useState<MasterCogsItem[]>(masterCogs);
  const [search, setSearch] = useState('');
  const [feeAssumptionPct, setFeeAssumptionPct] = useState<number>(16.5);
  const [saving, setSaving] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Multi-select & Bulk Edit state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false);
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkHpp, setBulkHpp] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setItems(masterCogs);
      setImportNotice(null);
      setSelectedIds([]);
      setIsBulkEditOpen(false);
    }
  }, [isOpen, masterCogs]);

  const unmatchedSkusFromActive = useMemo(() => {
    if (!activePeriod) return [];
    const existingKeys = new Set(items.map((m) => m.sku.trim().toUpperCase()));
    return activePeriod.products.filter(
      (p) =>
        (p.matchedStatus === 'unmatched' || p.hppUnit <= 0) &&
        !existingKeys.has(p.sku.trim().toUpperCase())
    );
  }, [activePeriod, items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.sku.toLowerCase().includes(q) ||
        i.productName.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }, [items, search]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allVisibleSelected =
    filteredItems.length > 0 && filteredItems.every((it) => selectedSet.has(it.id));

  if (!isOpen) return null;

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(filteredItems.map((it) => it.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set(selectedIds);
      for (const it of filteredItems) merged.add(it.id);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleApplyBulkEdit = () => {
    if (selectedIds.length === 0) return;
    const trimCat = bulkCategory.trim();
    const parsedHpp = bulkHpp.trim() !== '' ? Math.max(0, Math.round(Number(bulkHpp) || 0)) : null;
    if (!trimCat && parsedHpp === null) return;

    const nowIso = new Date().toISOString();
    const targetSet = new Set(selectedIds);
    setItems((prev) =>
      prev.map((it) => {
        if (!targetSet.has(it.id)) return it;
        return {
          ...it,
          category: trimCat || it.category,
          hpp: parsedHpp !== null ? parsedHpp : it.hpp,
          updatedAt: nowIso,
        };
      })
    );
    setImportNotice(
      `Edit massal diterapkan pada ${selectedIds.length} SKU terpilih. Klik "Simpan & Hitung Ulang" untuk menyimpan.`
    );
    setIsBulkEditOpen(false);
    setBulkCategory('');
    setBulkHpp('');
  };

  const handleBulkUpload = async (file: File | null) => {
    if (!file) return;
    const res = await parseMasterPriceFile(file);
    if (!res.data || res.data.length === 0) {
      setImportNotice(res.warnings[0] || 'Tidak ditemukan baris Master HPP yang valid.');
      return;
    }
    const map = new Map<string, MasterCogsItem>();
    for (const m of items) map.set(m.sku.toUpperCase(), m);
    for (const m of res.data) map.set(m.sku.toUpperCase(), m);
    setItems(Array.from(map.values()));
    setImportNotice(
      `Berhasil menggabungkan ${res.data.length} SKU dari ${file.name}. Klik "Simpan & Hitung Ulang" untuk menerapkan.`
    );
  };

  const handleAddBlank = () => {
    const nowIso = new Date().toISOString();
    const newSku = `SKU-BARU-${items.length + 1}`;
    setItems((prev) => [
      {
        id: `${newSku}-${Date.now()}`,
        sku: newSku,
        parentSku: newSku,
        productName: 'Produk Baru',
        category: 'Umum',
        sellingPrice: 0,
        hpp: 0,
        updatedAt: nowIso,
      },
      ...prev,
    ]);
  };

  const handleImportUnmatchedFromActive = () => {
    if (unmatchedSkusFromActive.length === 0) return;
    const nowIso = new Date().toISOString();
    const additions: MasterCogsItem[] = unmatchedSkusFromActive.map((u) => ({
      id: u.sku.toUpperCase(),
      sku: u.sku,
      parentSku: u.parentSku || u.sku,
      productName: u.productName,
      category: u.category || 'Umum',
      sellingPrice: u.unitsSold > 0 ? Math.round(u.gmv / u.unitsSold) : 0,
      hpp: 0,
      updatedAt: nowIso,
    }));
    setItems((prev) => [...additions, ...prev]);
    setImportNotice(
      `Menambahkan ${additions.length} SKU unmatched dari ${activePeriod?.label}. Isi kolom HPP lalu simpan.`
    );
  };

  const updateItemField = (id: string, field: keyof MasterCogsItem, value: string | number) => {
    const nowIso = new Date().toISOString();
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? {
              ...it,
              [field]: value,
              updatedAt: nowIso,
            }
          : it
      )
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await onSaveMasterCogs(items);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Master HPP & Katalog Produk ({items.length} SKU)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perubahan HPP otomatis menghitung ulang total modal dan laba bersih di seluruh periode tersimpan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setTab('catalog')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                  tab === 'catalog' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                Katalog Produk & HPP
              </button>
              <button
                type="button"
                onClick={() => setTab('margin')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                  tab === 'margin' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                Analisis Margin Harga
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari SKU, nama produk, atau kategori..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              />
            </div>

            {tab === 'catalog' ? (
              <div className="flex flex-wrap items-center gap-2">
                {unmatchedSkusFromActive.length > 0 && (
                  <button
                    type="button"
                    onClick={handleImportUnmatchedFromActive}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-800 text-xs font-semibold whitespace-nowrap"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Tarik {unmatchedSkusFromActive.length} SKU Belum Ada HPP
                  </button>
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Import Daftar Harga (.xlsx/.csv)
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => handleBulkUpload(e.target.files?.[0] || null)}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleAddBlank}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah SKU
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 font-medium">Asumsi Total Potongan Shopee (%):</span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={50}
                  value={feeAssumptionPct}
                  onChange={(e) => setFeeAssumptionPct(Math.max(0, Number(e.target.value) || 0))}
                  className="w-20 px-2.5 py-1.5 text-right font-mono border border-slate-200 rounded-lg"
                />
              </div>
            )}
          </div>

          {/* Multi-select Bulk Actions Bar */}
          {tab === 'catalog' && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>Pilih semua yang tampil ({filteredItems.length})</span>
                </label>
                {selectedIds.length > 0 && (
                  <span className="font-mono font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                    {selectedIds.length} dipilih
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedIds.length === 0}
                  onClick={() => setIsBulkEditOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Massal ({selectedIds.length})
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds([]);
                      setIsBulkEditOpen(false);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 text-xs font-semibold"
                  >
                    Reset Pilihan
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Bulk Edit Bar/Panel */}
          {tab === 'catalog' && isBulkEditOpen && selectedIds.length > 0 && (
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
              <div className="flex-1">
                <label className="block font-semibold text-slate-700 mb-1">
                  Ubah Kategori Massal (kosongkan jika tidak diubah)
                </label>
                <input
                  type="text"
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  placeholder="Contoh: Softlens Natural"
                  className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white"
                />
              </div>
              <div className="w-full sm:w-48">
                <label className="block font-semibold text-slate-700 mb-1">
                  Ubah HPP Massal Rp (opsional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={bulkHpp}
                  onChange={(e) => setBulkHpp(e.target.value)}
                  placeholder="Contoh: 24000"
                  className="w-full px-3 py-2 rounded-lg border border-indigo-200 bg-white font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyBulkEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold whitespace-nowrap"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  Terapkan ke {selectedIds.length} SKU
                </button>
                <button
                  type="button"
                  onClick={() => setIsBulkEditOpen(false)}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 font-semibold"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}

          {importNotice && (
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-800">
              {importNotice}
            </div>
          )}

          {tab === 'catalog' ? (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3 w-8 text-center">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllVisible}
                        className="rounded border-slate-300 text-teal-600"
                        aria-label="Pilih semua baris"
                      />
                    </th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Nama Produk</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3 text-right">Harga Jual (Rp)</th>
                    <th className="py-2.5 px-3 text-right">HPP / Modal (Rp)</th>
                    <th className="py-2.5 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredItems.map((item) => {
                    const isSelected = selectedSet.has(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={isSelected ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-2 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(item.id)}
                            className="rounded border-slate-300 text-teal-600"
                            aria-label={`Pilih ${item.productName}`}
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={item.sku}
                            onChange={(e) => updateItemField(item.id, 'sku', e.target.value)}
                            className="w-32 px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={item.productName}
                            onChange={(e) => updateItemField(item.id, 'productName', e.target.value)}
                            className="w-full min-w-[200px] px-2 py-1 text-xs border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={item.category}
                            onChange={(e) => updateItemField(item.id, 'category', e.target.value)}
                            className="w-32 px-2 py-1 text-xs border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            value={item.sellingPrice}
                            onChange={(e) =>
                              updateItemField(
                                item.id,
                                'sellingPrice',
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            className="w-28 px-2 py-1 text-right text-xs font-mono border border-slate-200 rounded"
                          />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            value={item.hpp}
                            onChange={(e) =>
                              updateItemField(item.id, 'hpp', Math.max(0, Number(e.target.value) || 0))
                            }
                            className={`w-28 px-2 py-1 text-right text-xs font-mono border rounded ${
                              item.hpp <= 0 ? 'border-amber-400 bg-amber-50/60' : 'border-slate-200'
                            }`}
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Hapus SKU"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        Tidak ada SKU ditemukan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">SKU & Produk</th>
                    <th className="py-2.5 px-3 text-right">Harga Jual</th>
                    <th className="py-2.5 px-3 text-right">Potongan ({feeAssumptionPct}%)</th>
                    <th className="py-2.5 px-3 text-right">HPP</th>
                    <th className="py-2.5 px-3 text-right">Net Margin / Unit</th>
                    <th className="py-2.5 px-3 text-right">Margin %</th>
                    <th className="py-2.5 px-3 text-right">Markup thd HPP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredItems.map((item) => {
                    const fee = Math.round(item.sellingPrice * (feeAssumptionPct / 100));
                    const netMargin = item.sellingPrice - fee - item.hpp;
                    const marginPct =
                      item.sellingPrice > 0 ? (netMargin / item.sellingPrice) * 100 : 0;
                    const markupPct = item.hpp > 0 ? (netMargin / item.hpp) * 100 : 0;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{item.productName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{item.sku}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                          {formatRupiah(item.sellingPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">
                          {formatRupiah(fee)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                          {formatRupiah(item.hpp)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                            netMargin >= 0 ? 'text-teal-700' : 'text-rose-600'
                          }`}
                        >
                          {formatRupiah(netMargin)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                            marginPct >= 15
                              ? 'text-teal-700'
                              : marginPct >= 5
                              ? 'text-amber-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {formatPercent(marginPct, 1)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-indigo-700">
                          {formatPercent(markupPct, 1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            Menampilkan {filteredItems.length} dari {items.length} SKU Master
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan & Hitung Ulang Semua Periode'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
