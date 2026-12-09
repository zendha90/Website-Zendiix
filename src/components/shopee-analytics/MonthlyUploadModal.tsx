import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  IncomeBreakdown,
  MasterCogsItem,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
} from '../../types/shopeeAnalytics';
import {
  buildProductsFromIncomeSkuFees,
  classifyDroppedFiles,
  formatNumber,
  formatPercent,
  formatRupiah,
  getMonthLabel,
  INDONESIAN_MONTHS,
  matchProductHpp,
  mergeAdsIntoProducts,
  mergeIncomeSkuFeesIntoProducts,
  parseAdsFile,
  parseIncomeFile,
  parseMasterPriceFile,
  parseProductOverviewFile,
  parseShopStatsFile,
  ProductOverviewDailySummary,
  ReportSlotKey,
} from '../../utils/shopeeParsers';

interface MonthlyUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingPeriodIds: string[];
  masterCogs: MasterCogsItem[];
  includeAutoAdTopup?: boolean;
  onChangeIncludeAutoAdTopup?: (val: boolean) => void;
  onSavePeriod: (
    period: MonthlyFinancialKPIs,
    updatedMaster: MasterCogsItem[],
    overwrite: boolean
  ) => Promise<{ ok: boolean; conflict?: boolean; error?: string }>;
}

const SLOT_LABELS: {
  key: ReportSlotKey;
  title: string;
  location: string;
  hint: string;
  required: boolean;
}[] = [
  {
    key: 'productOverview',
    title: '1. Rincian Per Produk / SKU (parentskudetail*.xlsx)',
    location: 'Data > Performa Toko > Produk > Performa Produk',
    hint: 'Kolom Kode Variasi/SKU, Nama Produk, Produk Terjual, Penjualan (GMV)',
    required: true,
  },
  {
    key: 'productDaily',
    title: '2. Laporan Produk Harian (productoverview*.xlsx)',
    location: 'Data > Performa Toko > Produk',
    hint: 'Ringkasan harian per Tanggal: Pengunjung, Dilihat, Keranjang, Penjualan & Konversi',
    required: false,
  },
  {
    key: 'shopStats',
    title: '3. Statistik Toko (*.shopee-shop-stats.*.xlsx)',
    location: 'Data > Performa Toko > Tinjauan',
    hint: 'Total Pesanan, Pembeli, Pengunjung, Konversi, Repeat Rate',
    required: false,
  },
  {
    key: 'ads',
    title: '4. Data Iklan (Data+Keseluruhan+Iklan+Shopee*.csv)',
    location: 'Pusat Promosi > Iklan > Download Data > Data Keseluruhan Iklan',
    hint: 'Impresi, Klik, CTR, Biaya Iklan, Omzet Iklan, ROAS, CIR',
    required: false,
  },
  {
    key: 'masterPrice',
    title: '5. Daftar Harga / mass_update_basic_info (Opsional)',
    location: 'Produk > Produk Saya > Tools Massal > Info Dasar / Daftar Harga',
    hint: 'Menambah / memperbarui Master HPP & Kategori produk',
    required: false,
  },
  {
    key: 'income',
    title: '6. Penghasilan Dilepas (Income.sudah dilepas*.xlsx)',
    location: 'Keuangan > Penghasilan Saya > Sudah Dilepas',
    hint: 'GMV Kotor, Penghasilan Bersih, Admin, Layanan, Gratis Ongkir/Cashback Xtra',
    required: true,
  },
];

export const MonthlyUploadModal: React.FC<MonthlyUploadModalProps> = ({
  isOpen,
  onClose,
  existingPeriodIds,
  masterCogs,
  includeAutoAdTopup = false,
  onChangeIncludeAutoAdTopup,
  onSavePeriod,
}) => {
  const now = new Date();
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [files, setFiles] = useState<Partial<Record<ReportSlotKey, File>>>({});
  const [localIncludeAutoAdTopup, setLocalIncludeAutoAdTopup] = useState<boolean>(includeAutoAdTopup);
  const [incomeQuickPreview, setIncomeQuickPreview] = useState<IncomeBreakdown | null>(null);
  const [loadingIncomePreview, setLoadingIncomePreview] = useState(false);

  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parsedPeriod, setParsedPeriod] = useState<MonthlyFinancialKPIs | null>(null);
  const [mergedMasterPreview, setMergedMasterPreview] = useState<MasterCogsItem[]>(masterCogs);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<string | null>(null);

  useEffect(() => {
    setLocalIncludeAutoAdTopup(includeAutoAdTopup);
  }, [includeAutoAdTopup]);

  useEffect(() => {
    const incomeFile = files.income;
    if (!incomeFile) {
      setIncomeQuickPreview(null);
      return;
    }
    let cancelled = false;
    setLoadingIncomePreview(true);
    parseIncomeFile(incomeFile, {
      includeAutoAdTopupInDeductions: localIncludeAutoAdTopup,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.data) {
          setIncomeQuickPreview(res.data);
          if (res.data.detectedPeriodId) {
            const [yStr, mStr] = res.data.detectedPeriodId.split('-');
            const yNum = Number(yStr);
            const mNum = Number(mStr);
            if (yNum >= 2020 && yNum <= 2035 && mNum >= 1 && mNum <= 12) {
              setYear(yNum);
              setMonth(mNum);
            }
          }
        } else {
          setIncomeQuickPreview(null);
        }
      })
      .catch(() => {
        if (!cancelled) setIncomeQuickPreview(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingIncomePreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [files.income, localIncludeAutoAdTopup]);

  const periodId = useMemo(
    () => `${year}-${String(month).padStart(2, '0')}`,
    [month, year]
  );

  if (!isOpen) return null;

  const handleBulkDrop = (dropped: FileList | null) => {
    if (!dropped || dropped.length === 0) return;
    const classified = classifyDroppedFiles(Array.from(dropped));
    setFiles((prev) => ({ ...prev, ...classified }));
    setParsedPeriod(null);
    setParseError(null);
  };

  const handleParseReports = async () => {
    if (!files.productOverview && !files.productDaily && !files.income) {
      setParseError(
        'Minimal unggah Rincian/Ikhtisar Produk (parentskudetail / productoverview) atau Penghasilan Dilepas (Income.sudah dilepas) untuk memproses periode.'
      );
      return;
    }

    setParsing(true);
    setParseError(null);
    setParseWarnings([]);
    setConflictPrompt(null);

    try {
      const warnings: string[] = [];

      // 1. Master HPP (optional update)
      let activeMaster = [...masterCogs];
      if (files.masterPrice) {
        const masterRes = await parseMasterPriceFile(files.masterPrice);
        warnings.push(...masterRes.warnings);
        if (masterRes.data && masterRes.data.length > 0) {
          const map = new Map<string, MasterCogsItem>();
          for (const m of activeMaster) map.set(m.sku.toUpperCase(), m);
          for (const m of masterRes.data) map.set(m.sku.toUpperCase(), m);
          activeMaster = Array.from(map.values());
        }
      }

      // 2. Income Breakdown
      let incomeData: IncomeBreakdown = {
        totalGrossGmv: 0,
        netDisbursedIncome: 0,
        adminFee: 0,
        serviceFee: 0,
        freeShippingXtra: 0,
        cashbackXtra: 0,
        shippingAdjustment: 0,
        sellerVoucher: 0,
        otherFees: 0,
        totalDeductions: 0,
      };
      if (files.income) {
        const incRes = await parseIncomeFile(files.income, {
          includeAutoAdTopupInDeductions: localIncludeAutoAdTopup,
        });
        warnings.push(...incRes.warnings);
        if (incRes.data) {
          incomeData = incRes.data;
        }
      } else {
        warnings.push('File Income.sudah dilepas tidak diunggah: Penghasilan Bersih & Rincian Potongan Shopee bernilai Rp 0.');
      }

      // 3. Shop Stats
      let shopStats = {
        totalOrders: 0,
        totalBuyers: 0,
        visitors: 0,
        pageViews: 0,
        conversionRate: 0,
        repeatPurchaseRate: 0,
      };
      if (files.shopStats) {
        const shopRes = await parseShopStatsFile(files.shopStats);
        warnings.push(...shopRes.warnings);
        if (shopRes.data) {
          shopStats = shopRes.data;
        }
      }

      // 4. Ads
      let ads: MonthlyFinancialKPIs['ads'] = {
        impressions: 0,
        clicks: 0,
        ctr: 0,
        adSpend: 0,
        adGmv: 0,
        roas: 0,
        cir: 0,
        cpc: 0,
      };
      let adCampaigns: MonthlyFinancialKPIs['adCampaigns'] = [];
      if (files.ads) {
        const adsRes = await parseAdsFile(files.ads);
        warnings.push(...adsRes.warnings);
        if (adsRes.data) {
          ads = adsRes.data;
        }
        if (adsRes.campaigns && adsRes.campaigns.length > 0) {
          adCampaigns = adsRes.campaigns;
        }
      } else {
        warnings.push('File Iklan Shopee tidak diunggah: biaya & omzet iklan bernilai Rp 0.');
      }

      // 5. Product Reports (supports both per-SKU parentskudetail and daily aggregate productoverview)
      const rawProducts: NonNullable<Awaited<ReturnType<typeof parseProductOverviewFile>>['data']> = [];
      let dailyOverview: ProductOverviewDailySummary | undefined;

      const productFilesToParse = [files.productOverview, files.productDaily].filter(
        (f, idx, arr): f is File => Boolean(f) && arr.indexOf(f) === idx
      );

      for (const prodFile of productFilesToParse) {
        const prodRes = await parseProductOverviewFile(prodFile, {
          masterCogs: activeMaster,
        });
        warnings.push(...prodRes.warnings);
        if (prodRes.reportKind === 'daily_overview' && prodRes.dailyOverview) {
          dailyOverview = prodRes.dailyOverview;
        } else if (prodRes.data && prodRes.data.length > 0) {
          rawProducts.push(...prodRes.data);
        }
      }

      if (dailyOverview) {
        if (!shopStats.visitors) shopStats.visitors = dailyOverview.visitors;
        if (!shopStats.pageViews) shopStats.pageViews = dailyOverview.pageViews;
        if (!shopStats.totalOrders) shopStats.totalOrders = dailyOverview.orders;
        if (!shopStats.totalBuyers) shopStats.totalBuyers = dailyOverview.buyers;
        if (!shopStats.conversionRate) shopStats.conversionRate = dailyOverview.conversionRate;
      } else if (!files.shopStats) {
        if (!shopStats.totalOrders && incomeData.orderCount) {
          shopStats.totalOrders = incomeData.orderCount;
        }
        warnings.push('File Statistik Toko tidak diunggah: metrik pengunjung & konversi bernilai 0.');
      }

      if (dailyOverview && rawProducts.length === 0 && dailyOverview.daily.length > 0) {
        warnings.push(
          `Ikhtisar Produk Harian (${dailyOverview.daily.length} hari) berhasil dibaca untuk tren harian, funnel & konversi. Untuk rincian margin per SKU, tambahkan file parentskudetail.xlsx jika tersedia.`
        );
      }

      let products: ProductMonthlySale[] = [];
      const productTotalGmv = rawProducts.reduce((s, r) => s + r.gmv, 0);
      const baseGmvForFee = incomeData.totalGrossGmv || productTotalGmv || (dailyOverview?.totalGmv ?? 0);
      const feeRate =
        baseGmvForFee > 0 && incomeData.totalDeductions > 0
          ? incomeData.totalDeductions / baseGmvForFee
          : 0;

      if (rawProducts.length > 0) {
        rawProducts.forEach((raw, idx) => {
          const match = matchProductHpp(raw.sku, raw.parentSku, raw.productName, activeMaster);
          const totalHpp = Math.round(match.hppUnit * raw.unitsSold);
          const estFee = Math.round(raw.gmv * feeRate);
          const netMarginEstimate = raw.gmv - estFee - totalHpp;
          const marginPercent = raw.gmv > 0 ? (netMarginEstimate / raw.gmv) * 100 : 0;

          products.push({
            id: `${periodId}_${raw.sku || 'ITEM'}_${idx}`,
            sku: raw.sku,
            parentSku: raw.parentSku,
            productCode: raw.productCode,
            productName: raw.productName,
            status: raw.status,
            category: raw.category && raw.category !== 'Umum' ? raw.category : match.category,
            unitsSold: raw.unitsSold,
            readyToShipUnits: raw.readyToShipUnits,
            gmv: raw.gmv,
            readyToShipGmv: raw.readyToShipGmv,
            orders: raw.orders,
            readyToShipOrders: raw.readyToShipOrders,
            buyers: raw.buyers,
            sellingPrice: raw.sellingPrice,
            views: raw.views,
            uniqueViews: raw.uniqueViews,
            clicks: raw.clicks,
            cartAdds: raw.cartAdds,
            cartVisitors: raw.cartVisitors,
            cartConversionPct: raw.cartConversionPct,
            clickRate: raw.clickRate,
            cartRate: raw.cartRate,
            conversionRate: raw.conversionRate,
            repeatRate: raw.repeatRate,
            bounceVisitors: raw.bounceVisitors,
            bounceRate: raw.bounceRate,
            searchClicks: raw.searchClicks,
            likes: raw.likes,
            variations: raw.variations,
            hppUnit: match.hppUnit,
            totalHpp,
            netMarginEstimate,
            marginPercent,
            matchedStatus: match.matchedStatus,
          });
        });

        if (incomeData.skuFees && incomeData.skuFees.length > 0) {
          const mergedIncFees = mergeIncomeSkuFeesIntoProducts(products, incomeData.skuFees);
          products = mergedIncFees.products;
        }
      } else if (incomeData.skuFees && incomeData.skuFees.length > 0) {
        products = buildProductsFromIncomeSkuFees(incomeData.skuFees, activeMaster, periodId);
      }

      if (adCampaigns.length > 0 && products.length > 0) {
        const mergedAds = mergeAdsIntoProducts(products, adCampaigns);
        adCampaigns = mergedAds.campaigns;
        products = mergedAds.products.map((p) => {
          const estFee =
            p.actualFeeTotal !== undefined && p.actualFeeTotal > 0
              ? p.actualFeeTotal
              : Math.round(p.gmv * feeRate);
          const adSpendShare = p.adSpendShare || 0;
          const netMarginEstimate = Math.round(p.gmv - estFee - p.totalHpp - adSpendShare);
          const marginPercent = p.gmv > 0 ? (netMarginEstimate / p.gmv) * 100 : 0;
          return {
            ...p,
            netMarginEstimate,
            marginPercent,
          };
        });
      }

      const totalGmv = incomeData.totalGrossGmv || productTotalGmv || (dailyOverview?.totalGmv ?? 0);
      const netIncome = incomeData.netDisbursedIncome;
      const totalDeductions =
        incomeData.totalDeductions || Math.max(0, totalGmv - netIncome);
      const totalCogs = products.reduce((sum, p) => sum + p.totalHpp, 0);
      const adSpend = ads.adSpend;
      const netProfit = netIncome - totalCogs - adSpend;
      const profitMargin = totalGmv > 0 ? (netProfit / totalGmv) * 100 : 0;
      const roas = adSpend > 0 ? ads.adGmv / adSpend : ads.roas;

      const unmatchedCount = products.filter((p) => p.matchedStatus === 'unmatched').length;
      if (unmatchedCount > 0) {
        warnings.push(
          `${unmatchedCount} dari ${products.length} SKU belum ditemukan di Master HPP. Anda bisa melengkapinya lewat tombol Master HPP & Katalog setelah menyimpan.`
        );
      }

      const built: MonthlyFinancialKPIs = {
        periodId,
        month,
        year,
        label: getMonthLabel(month, year),
        totalGmv,
        netIncome,
        totalDeductions,
        totalCogs,
        adSpend,
        netProfit,
        roas: Number(roas.toFixed(2)),
        profitMargin: Number(profitMargin.toFixed(2)),
        shopStats,
        ads,
        adCampaigns: adCampaigns.length > 0 ? adCampaigns : undefined,
        incomeBreakdown: {
          ...incomeData,
          totalGrossGmv: totalGmv,
          totalDeductions,
        },
        products,
        daily: dailyOverview?.daily,
        funnel: dailyOverview?.funnel,
        warnings,
        source: 'upload',
        updatedAt: new Date().toISOString(),
      };

      setMergedMasterPreview(activeMaster);
      setParseWarnings(warnings);
      setParsedPeriod(built);
    } catch (err: any) {
      setParseError(err?.message || 'Gagal mem-parsing laporan Shopee.');
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmSave = async (forceOverwrite: boolean) => {
    if (!parsedPeriod) return;
    const localExists = existingPeriodIds.includes(parsedPeriod.periodId);
    if (localExists && !forceOverwrite) {
      setConflictPrompt(
        `Periode ${parsedPeriod.label} (${parsedPeriod.periodId}) sudah ada. Klik "Timpa Periode Ini" untuk memperbarui datanya.`
      );
      return;
    }

    setSaving(true);
    setParseError(null);
    try {
      const res = await onSavePeriod(parsedPeriod, mergedMasterPreview, forceOverwrite);
      if (res.conflict) {
        setConflictPrompt(
          res.error ||
            `Server mendeteksi periode ${parsedPeriod.periodId} sudah ada (409 DUPLICATE_PERIOD). Konfirmasi overwrite?`
        );
        return;
      }
      if (!res.ok) {
        setParseError(res.error || 'Gagal menyimpan laporan bulanan.');
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Upload Laporan Bulanan Shopee</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah file laporan Shopee Seller Centre. Nama file dideteksi otomatis saat drag & drop.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Period & Quick Actions */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 bg-slate-50 border border-slate-200/80 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bulan</label>
                <select
                  value={month}
                  onChange={(e) => {
                    setMonth(Number(e.target.value));
                    setParsedPeriod(null);
                  }}
                  className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-semibold text-slate-800"
                >
                  {INDONESIAN_MONTHS.map((mName, idx) => (
                    <option key={mName} value={idx + 1}>
                      {mName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tahun</label>
                <input
                  type="number"
                  min={2020}
                  max={2035}
                  value={year}
                  onChange={(e) => {
                    setYear(Number(e.target.value) || 2026);
                    setParsedPeriod(null);
                  }}
                  className="w-24 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white font-semibold text-slate-800"
                />
              </div>
              <div className="pt-4">
                <span className="text-xs font-mono font-semibold text-teal-700 bg-teal-50 px-2.5 py-1.5 rounded-md">
                  ID: {periodId}
                </span>
              </div>
            </div>
          </div>

          {/* Multi-file Dropzone */}
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleBulkDrop(e.dataTransfer.files);
            }}
            className="block border-2 border-dashed border-slate-300 hover:border-teal-600 rounded-xl p-4 text-center cursor-pointer transition-colors bg-slate-50/40"
          >
            <input
              type="file"
              multiple
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleBulkDrop(e.target.files)}
            />
            <Upload className="w-5 h-5 text-teal-600 mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-slate-800">
              Drag & drop file laporan Shopee sekaligus di sini, atau klik untuk memilih banyak file
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Otomatis mencocokkan: parentskudetail / productoverview / shop-stats / Iklan / Daftar Harga / Income
            </p>
          </label>

          {/* File Slots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {SLOT_LABELS.map((slot) => {
              const selected = files[slot.key];
              return (
                <div
                  key={slot.key}
                  className={`border rounded-xl p-3 flex items-start justify-between gap-3 ${
                    selected
                      ? 'border-teal-300 bg-teal-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-semibold text-slate-900 leading-snug">{slot.title}</p>
                    <p className="text-[11px] font-medium text-teal-700 flex items-start gap-1 leading-snug">
                      <FolderOpen className="w-3 h-3 shrink-0 mt-0.5 text-teal-600" />
                      <span>{slot.location}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {selected ? `Terpilih: ${selected.name}` : slot.hint}
                    </p>
                  </div>
                  <label className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shrink-0 whitespace-nowrap">
                    {selected ? 'Ganti' : 'Pilih'}
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setFiles((prev) => ({ ...prev, [slot.key]: f }));
                          setParsedPeriod(null);
                        }
                      }}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          {/* Anti Double-Counting Auto Ad Top-up Option */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3 flex flex-col gap-2">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={localIncludeAutoAdTopup}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setLocalIncludeAutoAdTopup(checked);
                  onChangeIncludeAutoAdTopup?.(checked);
                  setParsedPeriod(null);
                }}
                className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500 accent-teal-600"
              />
              <div>
                <span className="block text-xs font-semibold text-slate-800">
                  Sertakan Biaya Isi Saldo Iklan Otomatis ke Potongan Shopee
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Biarkan tidak dicentang jika Anda mengunggah Data Iklan CSV agar top-up saldo iklan otomatis tidak dihitung dua kali (double-count).
                </span>
              </div>
            </label>
          </div>

          {/* Immediate Laporan Penghasilan Extraction Preview */}
          {(loadingIncomePreview || incomeQuickPreview) && (
            <div className="border border-teal-200 bg-teal-50/30 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  {loadingIncomePreview ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                  )}
                  <span>Pratinjau Ekstraksi Laporan Penghasilan</span>
                </div>
                {incomeQuickPreview && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600">
                    {incomeQuickPreview.detectedPeriodId && (
                      <span>
                        Periode: <strong className="text-teal-700">{incomeQuickPreview.detectedPeriodId}</strong>
                        {incomeQuickPreview.periodStart && incomeQuickPreview.periodEnd
                          ? ` (${incomeQuickPreview.periodStart} – ${incomeQuickPreview.periodEnd})`
                          : ''}
                      </span>
                    )}
                    {incomeQuickPreview.sellerUsername && (
                      <span>
                        Toko: <strong className="text-slate-800">{incomeQuickPreview.sellerUsername}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {incomeQuickPreview && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
                  <div className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-2">
                    <span className="block text-slate-500">Harga Asli Produk</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {formatRupiah(incomeQuickPreview.totalGrossGmv)}
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-2">
                    <span className="block text-slate-500">Potongan Marketplace</span>
                    <span className="font-mono tabular-nums font-bold text-amber-700">
                      {formatRupiah(
                        incomeQuickPreview.marketplaceDeductions ?? incomeQuickPreview.totalDeductions
                      )}
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-2">
                    <span className="block text-slate-500">Isi Saldo Iklan Otomatis</span>
                    <span className="font-mono tabular-nums font-bold text-rose-600">
                      {formatRupiah(incomeQuickPreview.autoAdTopup || 0)}
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-2">
                    <span className="block text-slate-500">Total Dilepas</span>
                    <span className="font-mono tabular-nums font-bold text-blue-700">
                      {formatRupiah(
                        incomeQuickPreview.rawDisbursedIncome ?? incomeQuickPreview.netDisbursedIncome
                      )}
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-2">
                    <span className="block text-slate-500">Baris Order / SKU</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {formatNumber(incomeQuickPreview.orderCount || 0)} / {formatNumber(incomeQuickPreview.skuRowCount || 0)}
                    </span>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-lg px-2.5 py-2">
                    <span className="block text-slate-500">Penyesuaian</span>
                    <span className="font-mono tabular-nums font-bold text-slate-800">
                      {formatRupiah(incomeQuickPreview.adjustmentNet ?? 0)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {parseError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Parse Preview */}
          {parsedPeriod && (
            <div className="border border-teal-200 bg-teal-50/30 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Hasil Parsing: {parsedPeriod.label}
                  </h3>
                </div>
                <span className="text-xs font-mono text-slate-600">
                  {parsedPeriod.products.length} SKU terdeteksi
                  {parsedPeriod.daily && parsedPeriod.daily.length > 0
                    ? ` • ${parsedPeriod.daily.length} hari terdeteksi`
                    : ''}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <span className="text-slate-500">Total GMV</span>
                  <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatRupiah(parsedPeriod.totalGmv)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <span className="text-slate-500">Net Income</span>
                  <p className="font-bold font-mono tabular-nums text-blue-700 mt-0.5">
                    {formatRupiah(parsedPeriod.netIncome)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <span className="text-slate-500">Total HPP & Iklan</span>
                  <p className="font-bold font-mono tabular-nums text-slate-700 mt-0.5">
                    {formatRupiah(parsedPeriod.totalCogs + parsedPeriod.adSpend)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <span className="text-slate-500">Laba Bersih</span>
                  <p
                    className={`font-bold font-mono tabular-nums mt-0.5 ${
                      parsedPeriod.netProfit >= 0 ? 'text-teal-700' : 'text-rose-600'
                    }`}
                  >
                    {formatRupiah(parsedPeriod.netProfit)} ({formatPercent(parsedPeriod.profitMargin, 1)})
                  </p>
                </div>
              </div>

              {parseWarnings.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    Catatan Validasi Parser ({formatNumber(parseWarnings.length)}):
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                    {parseWarnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {conflictPrompt && (
                <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>{conflictPrompt}</span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleConfirmSave(true)}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {saving ? 'Menyimpan...' : 'Timpa Periode Ini'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {Object.keys(files).length} / {SLOT_LABELS.length} file dipilih
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={parsing}
              onClick={handleParseReports}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-teal-600 text-teal-700 bg-teal-50 hover:bg-teal-100 text-xs font-semibold disabled:opacity-50"
            >
              {parsing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
              Proses & Preview Laporan
            </button>
            {parsedPeriod && !conflictPrompt && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleConfirmSave(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Simpan Periode ({parsedPeriod.label})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
