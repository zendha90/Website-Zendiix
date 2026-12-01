import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Database,
  LayoutDashboard,
  Loader2,
  Menu,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AnalysisSettings,
  ApiExchangeLog,
  BackendConfig,
  DeductionSourceMode,
  MasterCogsItem,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
  ShopeeAnalyticsTab,
} from '../../types/shopeeAnalytics';
import {
  loadBackendConfig,
  loadLocalDatabase,
  saveBackendConfig,
  saveLocalDatabase,
  ShopeeDataProvider,
} from '../../services/shopeeDataProvider';
import { buildDemoPeriods, DEFAULT_DEMO_MASTER_COGS } from '../../utils/shopeeDemoData';
import {
  aggregateYtdPeriod,
  recalculatePeriodWithCatalog,
} from '../../utils/shopeeParsers';
import {
  DEFAULT_ANALYSIS_SETTINGS,
  evaluatePeriodWithSettings,
  loadAnalysisSettings,
  saveAnalysisSettings,
} from '../../utils/shopeeIntelligence';
import { DashboardOverviewTab } from './DashboardOverviewTab';
import { ProductsAdsTab } from './ProductsAdsTab';
import { GrowthInsightsTab } from './GrowthInsightsTab';
import { TrendsTab } from './TrendsTab';
import { IntegrationsAiTab } from './IntegrationsAiTab';
import { MonthlyUploadModal } from './MonthlyUploadModal';
import { MasterCatalogModal } from './MasterCatalogModal';

interface ShopeeAnalyticsAppProps {
  onExitToAdmin: () => void;
}

export const ShopeeAnalyticsApp: React.FC<ShopeeAnalyticsAppProps> = ({
  onExitToAdmin,
}) => {
  const [activeTab, setActiveTab] = useState<ShopeeAnalyticsTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [periods, setPeriods] = useState<MonthlyFinancialKPIs[]>([]);
  const [masterCogs, setMasterCogs] = useState<MasterCogsItem[]>([]);
  const [backendConfig, setBackendConfig] = useState<BackendConfig>(() =>
    loadBackendConfig()
  );
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [syncingTopBar, setSyncingTopBar] = useState(false);
  const [statusToast, setStatusToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [apiLogs, setApiLogs] = useState<ApiExchangeLog[]>([]);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isMasterModalOpen, setIsMasterModalOpen] = useState(false);
  const [periodToDelete, setPeriodToDelete] = useState<MonthlyFinancialKPIs | null>(null);
  const [deletingPeriod, setDeletingPeriod] = useState(false);
  const [analysisSettings, setAnalysisSettings] = useState<AnalysisSettings>(() =>
    loadAnalysisSettings()
  );
  const [settingsExpanded, setSettingsExpanded] = useState(true);

  const updateAnalysisSettings = useCallback(
    (patch: Partial<AnalysisSettings>) => {
      setAnalysisSettings((prev) => {
        const next = { ...prev, ...patch };
        saveAnalysisSettings(next);
        return next;
      });
    },
    []
  );

  const pushApiLog = useCallback((log: ApiExchangeLog) => {
    setApiLogs((prev) => [log, ...prev].slice(0, 25));
  }, []);

  const showToast = useCallback((ok: boolean, text: string) => {
    setStatusToast({ ok, text });
    setTimeout(() => {
      setStatusToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const provider = useMemo(
    () => new ShopeeDataProvider(backendConfig, pushApiLog),
    [backendConfig, pushApiLog]
  );

  // Initial load from IndexedDB / localStorage (or backend if mode === 'backend')
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingInitial(true);
      try {
        const local = await loadLocalDatabase();
        if (!mounted) return;
        let loadedPeriods = local.periods;
        let loadedMaster = local.masterCogs;

        if (backendConfig.mode === 'backend') {
          const [pRes, mRes] = await Promise.all([
            provider.fetchBackendPeriods(),
            provider.fetchBackendMasterCogs(),
          ]);
          if (!mounted) return;
          if (pRes.ok && pRes.periods.length > 0) {
            loadedPeriods = pRes.periods;
          }
          if (mRes.ok && mRes.masterCogs.length > 0) {
            loadedMaster = mRes.masterCogs;
          }
        }

        setPeriods(loadedPeriods);
        setMasterCogs(loadedMaster);
        if (loadedPeriods.length > 0) {
          setSelectedPeriodId(loadedPeriods[loadedPeriods.length - 1].periodId);
        }
      } finally {
        if (mounted) setLoadingInitial(false);
      }
    })();
    return () => {
      mounted = false;
    };
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sortedPeriods = useMemo(
    () => [...periods].sort((a, b) => a.periodId.localeCompare(b.periodId)),
    [periods]
  );

  // Available years descending for dynamic YTD & Period Filter Bar
  const periodsByYear = useMemo(() => {
    const map = new Map<number, MonthlyFinancialKPIs[]>();
    for (const p of sortedPeriods) {
      const arr = map.get(p.year) || [];
      arr.push(p);
      map.set(p.year, arr);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [sortedPeriods]);

  // Active period (supports individual YYYY-MM or dynamic YTD-YYYY)
  const { activePeriod, previousPeriod } = useMemo(() => {
    if (sortedPeriods.length === 0) {
      return { activePeriod: null, previousPeriod: null };
    }
    if (selectedPeriodId.startsWith('YTD-')) {
      const yearNum = Number(selectedPeriodId.replace('YTD-', ''));
      const yearPeriods = sortedPeriods.filter((p) => p.year === yearNum);
      const ytd = aggregateYtdPeriod(yearPeriods, String(yearNum));
      const prevYearPeriods = sortedPeriods.filter((p) => p.year === yearNum - 1);
      const prevYtd =
        prevYearPeriods.length > 0
          ? aggregateYtdPeriod(prevYearPeriods, String(yearNum - 1))
          : null;
      return { activePeriod: ytd, previousPeriod: prevYtd };
    }

    const idx = sortedPeriods.findIndex((p) => p.periodId === selectedPeriodId);
    const resolvedIdx = idx >= 0 ? idx : sortedPeriods.length - 1;
    return {
      activePeriod: sortedPeriods[resolvedIdx] || null,
      previousPeriod: resolvedIdx > 0 ? sortedPeriods[resolvedIdx - 1] : null,
    };
  }, [sortedPeriods, selectedPeriodId]);

  const evaluation = useMemo(
    () => evaluatePeriodWithSettings(activePeriod, previousPeriod, analysisSettings),
    [activePeriod, previousPeriod, analysisSettings]
  );

  const handleUpdateBackendConfig = (next: BackendConfig) => {
    setBackendConfig(next);
    saveBackendConfig(next);
  };

  const handleSaveUploadedPeriod = async (
    newPeriod: MonthlyFinancialKPIs,
    updatedMaster: MasterCogsItem[],
    overwrite: boolean
  ): Promise<{ ok: boolean; conflict?: boolean; error?: string }> => {
    if (backendConfig.mode === 'backend') {
      const res = await provider.pushPeriodToBackend(newPeriod, overwrite);
      if (!res.ok) {
        return res;
      }
      if (updatedMaster.length > 0) {
        await provider.syncMasterCogsToBackend(updatedMaster);
      }
    }

    const nextPeriods = [
      ...periods.filter((p) => p.periodId !== newPeriod.periodId),
      newPeriod,
    ].sort((a, b) => a.periodId.localeCompare(b.periodId));

    setPeriods(nextPeriods);
    setMasterCogs(updatedMaster);
    setSelectedPeriodId(newPeriod.periodId);
    await saveLocalDatabase(nextPeriods, updatedMaster);
    showToast(true, `Periode ${newPeriod.label} berhasil disimpan.`);
    return { ok: true };
  };

  const handleSaveMasterCogs = async (nextMaster: MasterCogsItem[]) => {
    const recalculated = sortedPeriods.map((p) =>
      recalculatePeriodWithCatalog(p, nextMaster)
    );
    setMasterCogs(nextMaster);
    setPeriods(recalculated);
    await saveLocalDatabase(recalculated, nextMaster);

    if (backendConfig.mode === 'backend') {
      const res = await provider.pushAllLocalToBackend(recalculated, nextMaster);
      if (res.ok) {
        showToast(true, `Master HPP (${nextMaster.length} SKU) tersimpan & tersinkron ke backend.`);
      } else {
        showToast(false, `Tersimpan lokal, namun sinkron backend gagal: ${res.error}`);
      }
    } else {
      showToast(true, `Master HPP (${nextMaster.length} SKU) disimpan & seluruh periode dihitung ulang.`);
    }
  };

  const handleQuickUpdateSkuHpp = async (
    skuItem: ProductMonthlySale,
    newHppUnit: number
  ) => {
    const nowIso = new Date().toISOString();
    const upperSku = skuItem.sku.trim().toUpperCase();
    const existingIdx = masterCogs.findIndex(
      (m) => m.sku.trim().toUpperCase() === upperSku
    );
    let nextMaster: MasterCogsItem[];
    if (existingIdx >= 0) {
      nextMaster = masterCogs.map((m, idx) =>
        idx === existingIdx ? { ...m, hpp: newHppUnit, updatedAt: nowIso } : m
      );
    } else {
      nextMaster = [
        {
          id: upperSku,
          sku: skuItem.sku,
          parentSku: skuItem.parentSku || skuItem.sku,
          productName: skuItem.productName,
          category: skuItem.category || 'Umum',
          sellingPrice:
            skuItem.unitsSold > 0 ? Math.round(skuItem.gmv / skuItem.unitsSold) : 0,
          hpp: newHppUnit,
          updatedAt: nowIso,
        },
        ...masterCogs,
      ];
    }
    await handleSaveMasterCogs(nextMaster);
  };

  const handleDeletePeriod = async () => {
    if (!periodToDelete) return;
    setDeletingPeriod(true);
    try {
      if (backendConfig.mode === 'backend') {
        await provider.deletePeriodFromBackend(periodToDelete.periodId);
      }
      const next = periods.filter((p) => p.periodId !== periodToDelete.periodId);
      setPeriods(next);
      await saveLocalDatabase(next, masterCogs);
      if (selectedPeriodId === periodToDelete.periodId) {
        setSelectedPeriodId(next.length > 0 ? next[next.length - 1].periodId : '');
      }
      showToast(true, `Periode ${periodToDelete.label} dihapus.`);
      setPeriodToDelete(null);
    } finally {
      setDeletingPeriod(false);
    }
  };

  const handleSyncButton = async () => {
    setSyncingTopBar(true);
    try {
      if (backendConfig.mode === 'backend') {
        const res = await provider.pushAllLocalToBackend(sortedPeriods, masterCogs);
        if (res.ok) {
          showToast(true, `Sinkron berhasil: ${res.syncedPeriods} periode & Master HPP terkirim ke backend.`);
        } else {
          showToast(false, res.error || 'Sinkronisasi backend gagal.');
        }
      } else {
        setActiveTab('integrations');
      }
    } finally {
      setSyncingTopBar(false);
    }
  };

  const handleTestConnection = async () => {
    const res = await provider.testConnection();
    return { ok: res.ok, message: res.message };
  };

  const handlePushAllToBackend = async () => {
    const res = await provider.pushAllLocalToBackend(sortedPeriods, masterCogs);
    return {
      ok: res.ok,
      message: res.ok
        ? `Berhasil mendorong ${res.syncedPeriods} periode & ${masterCogs.length} Master SKU ke Backend API.`
        : res.error || 'Gagal sinkronisasi ke backend.',
    };
  };

  const handlePullFromBackend = async () => {
    const [pRes, mRes] = await Promise.all([
      provider.fetchBackendPeriods(),
      provider.fetchBackendMasterCogs(),
    ]);
    if (!pRes.ok) {
      return { ok: false, message: pRes.error || 'Gagal menarik data dari backend.' };
    }
    const nextPeriods = pRes.periods;
    const nextMaster = mRes.ok && mRes.masterCogs.length > 0 ? mRes.masterCogs : masterCogs;
    setPeriods(nextPeriods);
    setMasterCogs(nextMaster);
    await saveLocalDatabase(nextPeriods, nextMaster);
    if (nextPeriods.length > 0) {
      setSelectedPeriodId(nextPeriods[nextPeriods.length - 1].periodId);
    }
    return {
      ok: true,
      message: `Berhasil menarik ${nextPeriods.length} periode & ${nextMaster.length} Master SKU dari backend.`,
    };
  };

  const handleResetDemoData = async () => {
    const demoPeriods = buildDemoPeriods();
    const demoMaster = DEFAULT_DEMO_MASTER_COGS;
    setPeriods(demoPeriods);
    setMasterCogs(demoMaster);
    setSelectedPeriodId(demoPeriods[demoPeriods.length - 1].periodId);
    await saveLocalDatabase(demoPeriods, demoMaster);
    showToast(true, 'Data demo 6 bulan (Mei–Oktober 2026) dimuat ulang.');
  };

  const handleApplyImportedDatabase = async (
    nextPeriods: MonthlyFinancialKPIs[],
    nextMaster: MasterCogsItem[],
    syncToBackend: boolean
  ) => {
    setPeriods(nextPeriods);
    setMasterCogs(nextMaster);
    if (nextPeriods.length > 0) {
      setSelectedPeriodId(nextPeriods[nextPeriods.length - 1].periodId);
    }
    await saveLocalDatabase(nextPeriods, nextMaster);
    if (syncToBackend) {
      const res = await provider.pushAllLocalToBackend(nextPeriods, nextMaster);
      if (res.ok) {
        showToast(true, `Database diimpor & tersinkron (${res.syncedPeriods} periode) ke backend.`);
      } else {
        showToast(false, `Impor lokal berhasil, namun sinkron backend gagal: ${res.error}`);
      }
    } else {
      showToast(true, `Berhasil menerapkan ${nextPeriods.length} periode ke penyimpanan lokal.`);
    }
  };

  const navItems: { id: ShopeeAnalyticsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Ringkasan Finansial', icon: LayoutDashboard },
    { id: 'products_ads', label: 'Produk & Iklan', icon: ShoppingBag },
    { id: 'growth', label: 'Growth Insights', icon: Compass },
    { id: 'trends', label: 'Tren Historis', icon: TrendingUp },
    { id: 'integrations', label: 'Integrasi Backend & AI', icon: Database },
  ];

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 font-['Plus_Jakarta_Sans',sans-serif] lg:pl-64">
      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed Left Sidebar (Desktop) & Slide-over Drawer (Mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200/80 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900 leading-none">
                Shopee Analytics
              </span>
              <span className="block text-[11px] font-medium text-slate-500 mt-0.5">
                Store Profitability
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Menu Analitik
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-600' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}

          {/* Collapsible Analysis Settings */}
          <div className="pt-4 mt-4 border-t border-slate-200/80">
            <button
              type="button"
              onClick={() => setSettingsExpanded((o) => !o)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
                <span>Analysis Settings</span>
              </span>
              {settingsExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            {settingsExpanded && (
              <div className="px-2.5 pt-2 pb-1 space-y-3">
                {/* Sumber Potongan */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Sumber potongan
                  </label>
                  <select
                    value={analysisSettings.deductionMode}
                    onChange={(e) =>
                      updateAnalysisSettings({
                        deductionMode: e.target.value as DeductionSourceMode,
                      })
                    }
                    className="w-full px-2 py-1.5 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-800 focus:outline-none focus:border-teal-600"
                  >
                    <option value="auto">Otomatis dari laporan Income</option>
                    <option value="manual">Manual (slider %)</option>
                    <option value="mixed">Campuran (otomatis + fallback manual)</option>
                  </select>
                </div>

                {/* Slider Manual % */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-500">Potongan manual</span>
                    <span className="font-mono font-bold text-teal-700">
                      {analysisSettings.manualDeductionPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={0.5}
                    value={analysisSettings.manualDeductionPct}
                    onChange={(e) =>
                      updateAnalysisSettings({
                        manualDeductionPct: Number(e.target.value),
                      })
                    }
                    disabled={analysisSettings.deductionMode === 'auto'}
                    className="w-full accent-teal-600 disabled:opacity-40"
                  />
                </div>

                {/* Threshold Grid */}
                <div className="space-y-1.5 pt-1 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Filter Insight Thresholds
                    </span>
                    <button
                      type="button"
                      onClick={() => updateAnalysisSettings(DEFAULT_ANALYSIS_SETTINGS)}
                      title="Reset ke default"
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-teal-700"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block">
                      <span className="block text-[10px] text-slate-500 truncate">
                        Konversi tinggi (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={analysisSettings.convHighPct}
                        onChange={(e) =>
                          updateAnalysisSettings({
                            convHighPct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 text-[11px] font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-600"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10px] text-slate-500 truncate">
                        Margin rendah (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={analysisSettings.marginLowPct}
                        onChange={(e) =>
                          updateAnalysisSettings({
                            marginLowPct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 text-[11px] font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-600"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10px] text-slate-500 truncate">
                        Min. jual (unit)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={analysisSettings.minSalesUnits}
                        onChange={(e) =>
                          updateAnalysisSettings({
                            minSalesUnits: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 text-[11px] font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-600"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10px] text-slate-500 truncate">
                        Views tinggi
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={10}
                        value={analysisSettings.viewsHigh}
                        onChange={(e) =>
                          updateAnalysisSettings({
                            viewsHigh: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 text-[11px] font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-600"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10px] text-slate-500 truncate">
                        Konversi rendah (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={analysisSettings.convLowPct}
                        onChange={(e) =>
                          updateAnalysisSettings({
                            convLowPct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 text-[11px] font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-600"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10px] text-slate-500 truncate">
                        ROAS minimum
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={analysisSettings.roasMin}
                        onChange={(e) =>
                          updateAnalysisSettings({
                            roasMin: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full px-2 py-1 rounded border border-slate-200 text-[11px] font-mono tabular-nums text-slate-900 focus:outline-none focus:border-teal-600"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </nav>

        {/* Sidebar Footer: Mode Status & Return to Admin */}
        <div className="p-3 border-t border-slate-200/80 space-y-2.5">
          <div className="px-2 space-y-1 text-[11px]">
            <div className="flex items-center justify-between text-slate-500">
              <span>Penyimpanan</span>
              <span className="font-semibold text-slate-800">
                {backendConfig.mode === 'backend' ? 'Backend API' : 'Lokal (Offline)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>Total Periode</span>
              <span className="font-mono tabular-nums font-semibold text-slate-800">
                {sortedPeriods.length} bulan
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onExitToAdmin}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Admin Zendiix
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex flex-col min-h-[100dvh]">
        {/* Sticky Top Navbar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden shrink-0"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h1>
                <p className="text-[11px] text-slate-500 hidden sm:block truncate">
                  {activePeriod ? `Periode aktif: ${activePeriod.label}` : 'Belum ada periode terpilih'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsMasterModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden md:inline">Master HPP</span>
                <span className="md:hidden">HPP</span>
                <span className="font-mono tabular-nums text-slate-400 text-[11px]">
                  ({masterCogs.length})
                </span>
              </button>

              <button
                type="button"
                disabled={syncingTopBar}
                onClick={handleSyncButton}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {syncingTopBar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span className="hidden sm:inline">Sync DB</span>
                <span className="sm:hidden">Sync</span>
              </button>

              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload Bulan Baru</span>
              </button>
            </div>
          </div>

          {/* Dynamic Period Filter Bar */}
          {sortedPeriods.length > 0 && activeTab !== 'integrations' && (
            <div className="border-t border-slate-100 bg-slate-50/70">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
                {periodsByYear.map(([yr, yrPeriods]) => (
                  <div key={yr} className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedPeriodId(`YTD-${yr}`)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        selectedPeriodId === `YTD-${yr}`
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      YTD {yr}
                    </button>
                    {yrPeriods.map((p) => {
                      const active = selectedPeriodId === p.periodId;
                      return (
                        <div
                          key={p.periodId}
                          className={`group inline-flex items-center rounded-md border transition-colors ${
                            active
                              ? 'bg-teal-600 border-teal-600 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedPeriodId(p.periodId)}
                            className="px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                          >
                            {p.label}
                          </button>
                          {active && (
                            <button
                              type="button"
                              onClick={() => setPeriodToDelete(p)}
                              title={`Hapus periode ${p.label}`}
                              className="pr-2 pl-0.5 py-1.5 text-white/75 hover:text-white transition-colors"
                              aria-label={`Hapus periode ${p.label}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </header>

        {/* Status Feedback Toast */}
        {statusToast && (
          <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
            <div
              className={`px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-3 ${
                statusToast.ok
                  ? 'bg-teal-50 border-teal-200 text-teal-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span>{statusToast.text}</span>
              <button
                type="button"
                onClick={() => setStatusToast(null)}
                className="text-current opacity-60 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Workspace Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
          {loadingInitial ? (
            <div className="bg-white border border-slate-200/80 rounded-xl p-12 flex flex-col items-center justify-center gap-3 text-slate-500 text-sm">
              <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
              <span>Memuat data Shopee Analytics...</span>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardOverviewTab
                  allPeriods={sortedPeriods}
                  activePeriod={activePeriod}
                  previousPeriod={previousPeriod}
                  evaluation={evaluation}
                  settings={analysisSettings}
                  onOpenUploadModal={() => setIsUploadModalOpen(true)}
                  onOpenMasterModal={() => setIsMasterModalOpen(true)}
                  onGoToProductsAds={() => setActiveTab('products_ads')}
                  onQuickUpdateSkuHpp={handleQuickUpdateSkuHpp}
                />
              )}

              {activeTab === 'products_ads' && (
                <ProductsAdsTab
                  allPeriods={sortedPeriods}
                  activePeriod={activePeriod}
                  settings={analysisSettings}
                  onQuickUpdateSkuHpp={handleQuickUpdateSkuHpp}
                />
              )}

              {activeTab === 'growth' && (
                <GrowthInsightsTab
                  activePeriod={activePeriod}
                  evaluation={evaluation}
                  settings={analysisSettings}
                />
              )}

              {activeTab === 'trends' && (
                <TrendsTab
                  periods={sortedPeriods}
                  selectedPeriodId={selectedPeriodId}
                  settings={analysisSettings}
                  onSelectPeriod={(pid) => {
                    setSelectedPeriodId(pid);
                    setActiveTab('dashboard');
                  }}
                />
              )}

              {activeTab === 'integrations' && (
                <IntegrationsAiTab
                  periods={sortedPeriods}
                  masterCogs={masterCogs}
                  activePeriod={activePeriod}
                  previousPeriod={previousPeriod}
                  backendConfig={backendConfig}
                  onUpdateBackendConfig={handleUpdateBackendConfig}
                  apiLogs={apiLogs}
                  onTestConnection={handleTestConnection}
                  onPushAllToBackend={handlePushAllToBackend}
                  onPullFromBackend={handlePullFromBackend}
                  onResetDemoData={handleResetDemoData}
                  onApplyImportedDatabase={handleApplyImportedDatabase}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Upload 5-Report Modal */}
      <MonthlyUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        existingPeriodIds={sortedPeriods.map((p) => p.periodId)}
        masterCogs={masterCogs}
        onSavePeriod={handleSaveUploadedPeriod}
      />

      {/* Master HPP & Margin Simulator Modal */}
      <MasterCatalogModal
        isOpen={isMasterModalOpen}
        onClose={() => setIsMasterModalOpen(false)}
        masterCogs={masterCogs}
        activePeriod={activePeriod}
        onSaveMasterCogs={handleSaveMasterCogs}
      />

      {/* Delete Period Confirmation Modal */}
      {periodToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Hapus Periode Laporan?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Data laporan bulan <span className="font-semibold text-slate-800">{periodToDelete.label}</span> ({periodToDelete.periodId}) akan dihapus permanen.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPeriodToDelete(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingPeriod}
                onClick={handleDeletePeriod}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {deletingPeriod ? 'Menghapus...' : 'Hapus Periode'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
