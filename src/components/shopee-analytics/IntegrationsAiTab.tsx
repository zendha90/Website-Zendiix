import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Copy,
  Database,
  Download,
  FileCode2,
  FileSpreadsheet,
  Globe,
  HardDrive,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  AiFinancialInsightsResponse,
  ApiExchangeLog,
  BackendConfig,
  ImportPreviewSummary,
  MasterCogsItem,
  MonthlyFinancialKPIs,
  SqlDialect,
} from '../../types/shopeeAnalytics';
import {
  applyDatabaseImportMerge,
  buildMultiSheetExportBlob,
  generateSqlUpsertScript,
  parseDatabaseImportFile,
} from '../../utils/shopeeDatabaseHub';
import { formatRupiah, triggerFileDownload } from '../../utils/shopeeParsers';

interface IntegrationsAiTabProps {
  periods: MonthlyFinancialKPIs[];
  masterCogs: MasterCogsItem[];
  activePeriod: MonthlyFinancialKPIs | null;
  previousPeriod: MonthlyFinancialKPIs | null;
  backendConfig: BackendConfig;
  onUpdateBackendConfig: (next: BackendConfig) => void;
  apiLogs: ApiExchangeLog[];
  onTestConnection: () => Promise<{ ok: boolean; message: string }>;
  onPushAllToBackend: () => Promise<{ ok: boolean; message: string }>;
  onPullFromBackend: () => Promise<{ ok: boolean; message: string }>;
  onResetDemoData?: () => Promise<void>;
  onApplyImportedDatabase: (
    nextPeriods: MonthlyFinancialKPIs[],
    nextMaster: MasterCogsItem[],
    syncToBackend: boolean
  ) => Promise<void>;
}

export const IntegrationsAiTab: React.FC<IntegrationsAiTabProps> = ({
  periods,
  masterCogs,
  activePeriod,
  previousPeriod,
  backendConfig,
  onUpdateBackendConfig,
  apiLogs,
  onTestConnection,
  onPushAllToBackend,
  onPullFromBackend,
  onApplyImportedDatabase,
}) => {
  // Backend Connection UI State
  const [showEndpoints, setShowEndpoints] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [syncingPush, setSyncingPush] = useState(false);
  const [syncingPull, setSyncingPull] = useState(false);
  const [connFeedback, setConnFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Import Hub State
  const [importPreview, setImportPreview] = useState<ImportPreviewSummary | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importStrategy, setImportStrategy] = useState<'overwrite' | 'skip' | 'replace_all'>('overwrite');
  const [syncAfterImport, setSyncAfterImport] = useState(true);
  const [applyingImport, setApplyingImport] = useState(false);
  const [importSuccessText, setImportSuccessText] = useState<string | null>(null);

  // Export Hub State
  const [sqlDialect, setSqlDialect] = useState<SqlDialect>('postgresql');
  const [copiedSql, setCopiedSql] = useState(false);

  // AI Insights State
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiInsights, setAiInsights] = useState<AiFinancialInsightsResponse | null>(null);

  const sqlPreview = useMemo(
    () => generateSqlUpsertScript(periods, masterCogs, sqlDialect),
    [periods, masterCogs, sqlDialect]
  );

  const handleTest = async () => {
    setTestingConn(true);
    setConnFeedback(null);
    try {
      const res = await onTestConnection();
      setConnFeedback({ ok: res.ok, text: res.message });
    } finally {
      setTestingConn(false);
    }
  };

  const handlePush = async () => {
    setSyncingPush(true);
    setConnFeedback(null);
    try {
      const res = await onPushAllToBackend();
      setConnFeedback({ ok: res.ok, text: res.message });
    } finally {
      setSyncingPush(false);
    }
  };

  const handlePull = async () => {
    setSyncingPull(true);
    setConnFeedback(null);
    try {
      const res = await onPullFromBackend();
      setConnFeedback({ ok: res.ok, text: res.message });
    } finally {
      setSyncingPull(false);
    }
  };

  const handleImportFileChange = async (file: File | null) => {
    if (!file) return;
    setImportError(null);
    setImportSuccessText(null);
    try {
      const summary = await parseDatabaseImportFile(file, periods);
      setImportPreview(summary);
    } catch (err: any) {
      setImportPreview(null);
      setImportError(err?.message || 'Gagal membaca file import.');
    }
  };

  const handleApplyImport = async () => {
    if (!importPreview) return;
    setApplyingImport(true);
    setImportError(null);
    try {
      const merged = applyDatabaseImportMerge(periods, masterCogs, importPreview, importStrategy);
      await onApplyImportedDatabase(
        merged.periods,
        merged.masterPriceList,
        backendConfig.mode === 'backend' && syncAfterImport
      );
      setImportSuccessText(
        `Berhasil mengimpor ${importPreview.periodCount} periode & ${importPreview.masterSkuCount} Master SKU (total sekarang ${merged.periods.length} periode).`
      );
      setImportPreview(null);
    } catch (err: any) {
      setImportError(err?.message || 'Gagal menerapkan data import.');
    } finally {
      setApplyingImport(false);
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([sqlPreview], { type: 'text/sql;charset=utf-8;' });
    triggerFileDownload(blob, `shopee-analytics-${sqlDialect}-upsert.sql`);
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(sqlPreview);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Fallback via download
      handleDownloadSql();
    }
  };

  const handleDownloadJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      periods,
      masterPriceList: masterCogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    triggerFileDownload(blob, 'shopee-analytics-backup.json');
  };

  const handleDownloadXlsx = () => {
    const blob = buildMultiSheetExportBlob(periods, masterCogs);
    triggerFileDownload(blob, 'shopee-analytics-database-6sheets.xlsx');
  };

  const handleRunAiInsights = async () => {
    if (!activePeriod) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const allPeriodsSummary = [...periods]
        .sort((a, b) => a.periodId.localeCompare(b.periodId))
        .map((p) => ({
          periodId: p.periodId,
          label: p.label,
          totalGmv: p.totalGmv,
          netIncome: p.netIncome,
          netProfit: p.netProfit,
          profitMargin: p.profitMargin,
          roas: p.roas,
        }));

      const res = await fetch('/api/shopee-analytics/ai-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activePeriod,
          previousPeriod,
          allPeriodsSummary,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Permintaan AI gagal (${res.status}).`);
      }
      setAiInsights(data as AiFinancialInsightsResponse);
    } catch (err: any) {
      setAiError(err?.message || 'Gagal menghubungi layanan Gemini AI Insights.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: DataProvider Mode & Backend API Connector */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Konektor DataProvider & Backend API</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Jalankan mandiri offline via IndexedDB atau hubungkan ke server REST API & database milik Anda.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => onUpdateBackendConfig({ ...backendConfig, mode: 'local' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                backendConfig.mode === 'local'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              Mode Lokal (Offline)
            </button>
            <button
              type="button"
              onClick={() => onUpdateBackendConfig({ ...backendConfig, mode: 'backend' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                backendConfig.mode === 'backend'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Mode Backend API
            </button>
          </div>
        </div>

        {/* Backend Configuration Fields */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-100">
          <div className="md:col-span-6">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              API Base URL
            </label>
            <input
              type="text"
              value={backendConfig.apiBaseUrl}
              onChange={(e) =>
                onUpdateBackendConfig({ ...backendConfig, apiBaseUrl: e.target.value })
              }
              placeholder="/api/shopee-analytics atau https://api.tokoku.com/v1"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipe Auth Header
            </label>
            <select
              value={backendConfig.authHeaderType}
              onChange={(e) =>
                onUpdateBackendConfig({
                  ...backendConfig,
                  authHeaderType: e.target.value as 'Bearer' | 'X-API-Key',
                })
              }
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            >
              <option value="Bearer">Bearer Token</option>
              <option value="X-API-Key">X-API-Key</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Token / Kunci Akses Backend (Opsional)
            </label>
            <input
              type="password"
              value={backendConfig.authToken}
              onChange={(e) =>
                onUpdateBackendConfig({ ...backendConfig, authToken: e.target.value })
              }
              placeholder="Kosongkan untuk backend internal"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>
        </div>

        {/* Custom Endpoint Mapping Collapsible */}
        <div>
          <button
            type="button"
            onClick={() => setShowEndpoints((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            {showEndpoints ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            Kustomisasi Endpoint Mapping
          </button>

          {showEndpoints && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              {(
                [
                  ['listPeriods', 'GET List Periods'],
                  ['importPeriod', 'POST Import / Monthly Upload'],
                  ['deletePeriod', 'DELETE Period (:periodId)'],
                  ['getMasterCogs', 'GET Master HPP'],
                  ['syncMasterCogs', 'PUT Sync Master HPP'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {label}
                  </label>
                  <input
                    type="text"
                    value={backendConfig.endpoints[key]}
                    onChange={(e) =>
                      onUpdateBackendConfig({
                        ...backendConfig,
                        endpoints: {
                          ...backendConfig.endpoints,
                          [key]: e.target.value,
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-md bg-white"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={testingConn}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 whitespace-nowrap"
          >
            {testingConn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Tes Koneksi
          </button>

          <button
            type="button"
            disabled={syncingPush}
            onClick={handlePush}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            {syncingPush ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
            Push Data Lokal ke Backend ({periods.length} Periode)
          </button>

          <button
            type="button"
            disabled={syncingPull}
            onClick={handlePull}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            {syncingPull ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Tarik Data dari Backend
          </button>
        </div>

        {connFeedback && (
          <div
            className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
              connFeedback.ok
                ? 'bg-teal-50 border-teal-200 text-teal-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {connFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{connFeedback.text}</span>
          </div>
        )}

        {/* Request / Response Payload Inspector */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            {showInspector ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            Request / Response Payload Inspector ({apiLogs.length} log terakhir)
          </button>

          {showInspector && (
            <div className="mt-3 space-y-2 max-h-72 overflow-y-auto border border-slate-200 rounded-lg p-3 bg-slate-950 text-slate-100 font-mono text-[11px]">
              {apiLogs.length === 0 ? (
                <p className="text-slate-400">Belum ada aktivitas request ke Backend API.</p>
              ) : (
                apiLogs.map((log, idx) => (
                  <div key={idx} className="border-b border-slate-800 pb-2 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={log.ok ? 'text-teal-400 font-bold' : 'text-rose-400 font-bold'}>
                        {log.method} {log.url} → {log.status} ({log.durationMs}ms)
                      </span>
                      <span className="text-slate-500">{log.timestamp.slice(11, 19)}</span>
                    </div>
                    {log.errorMessage && <div className="text-rose-300 mt-0.5">{log.errorMessage}</div>}
                    {log.responsePayload !== undefined && (
                      <pre className="text-slate-300 mt-1 overflow-x-auto max-h-24">
                        {JSON.stringify(log.responsePayload, null, 2)}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* SECTION 2: Database Import & Export Hub */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Import Existing Database */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Import Database Eksisting</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Mendukung backup <span className="font-mono">.json</span>, multi-sheet{' '}
                <span className="font-mono">.xlsx</span>, dump{' '}
                <span className="font-mono">.sql</span> INSERT, maupun tabel{' '}
                <span className="font-mono">.csv</span>.
              </p>
            </div>
          </div>

          <label className="block border-2 border-dashed border-slate-200 hover:border-teal-500 rounded-xl p-5 text-center cursor-pointer transition-colors bg-slate-50/50">
            <input
              type="file"
              accept=".json,.xlsx,.xls,.sql,.csv"
              className="hidden"
              onChange={(e) => handleImportFileChange(e.target.files?.[0] || null)}
            />
            <Upload className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">
              Pilih File Backup Database (.json / .xlsx / .sql / .csv)
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Preview & validasi otomatis ditampilkan sebelum data diterapkan
            </p>
          </label>

          {importError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {importError}
            </div>
          )}

          {importSuccessText && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
              <span>{importSuccessText}</span>
            </div>
          )}

          {importPreview && (
            <div className="border border-indigo-200 bg-indigo-50/40 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-900">
                  Preview Validasi: {importPreview.fileName}
                </h4>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 font-semibold">
                  {importPreview.sourceFormat}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                  <span className="text-[11px] text-slate-500">Periode</span>
                  <p className="font-bold font-mono tabular-nums text-slate-900">
                    {importPreview.periodCount} bulan
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                  <span className="text-[11px] text-slate-500">Baris Produk</span>
                  <p className="font-bold font-mono tabular-nums text-slate-900">
                    {importPreview.totalProductRows} SKU
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                  <span className="text-[11px] text-slate-500">Master HPP</span>
                  <p className="font-bold font-mono tabular-nums text-slate-900">
                    {importPreview.masterSkuCount} item
                  </p>
                </div>
              </div>

              {importPreview.duplicatePeriodIds.length > 0 && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  Terdeteksi {importPreview.duplicatePeriodIds.length} periode duplikat:{' '}
                  <span className="font-mono">{importPreview.duplicatePeriodIds.join(', ')}</span>
                </div>
              )}

              {importPreview.warnings.length > 0 && (
                <ul className="text-[11px] text-amber-800 list-disc list-inside space-y-0.5">
                  {importPreview.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}

              <div className="space-y-2 pt-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  Strategi Penggabungan Data:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['overwrite', 'Merge (Timpa Konflik)'],
                      ['skip', 'Merge (Lewati Konflik)'],
                      ['replace_all', 'Replace All (Ganti Total)'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setImportStrategy(val)}
                      className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold text-center transition-colors ${
                        importStrategy === val
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {backendConfig.mode === 'backend' && (
                  <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                    <input
                      type="checkbox"
                      checked={syncAfterImport}
                      onChange={(e) => setSyncAfterImport(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    Langsung sinkronkan hasil import ke Backend API
                  </label>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={applyingImport || (importPreview.periodCount === 0 && importPreview.masterSkuCount === 0)}
                    onClick={handleApplyImport}
                    className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {applyingImport ? 'Memproses...' : 'Terapkan Data Import'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Export Ready for Backend Insertion */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <FileCode2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Export Siap Insert ke Database</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Skrip SQL transaksi 6 tabel relasional (<span className="font-mono">monthly_periods</span>,{' '}
                  <span className="font-mono">master_cogs</span>, <span className="font-mono">shop_monthly_stats</span>, dll.)
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => setSqlDialect('postgresql')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                  sqlDialect === 'postgresql'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                PostgreSQL
              </button>
              <button
                type="button"
                onClick={() => setSqlDialect('mysql')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                  sqlDialect === 'mysql'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                MySQL
              </button>
            </div>
          </div>

          <pre className="bg-slate-950 text-slate-200 rounded-lg p-3 text-[11px] font-mono overflow-x-auto max-h-44 leading-relaxed">
            {sqlPreview.split('\n').slice(0, 26).join('\n')}
            {'\n...'}
          </pre>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadSql}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh SQL Upsert (.sql)
            </button>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSql ? 'SQL Tersalin' : 'Salin Skrip SQL'}
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON API (.json)
            </button>
            <button
              type="button"
              onClick={handleDownloadXlsx}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Excel 6-Sheet (.xlsx)
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 3: Gemini AI Financial Insights */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                AI Financial Analyst (Gemini)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Audit otomatis struktur margin, efisiensi iklan ROAS/CIR, potongan admin Shopee, dan rekomendasi SKU untuk{' '}
                <span className="font-semibold text-slate-700">
                  {activePeriod ? activePeriod.label : 'periode aktif'}
                </span>
                .
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!activePeriod || aiLoading}
            onClick={handleRunAiInsights}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap self-start sm:self-auto"
          >
            {aiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {aiLoading ? 'Menganalisis Laporan...' : 'Analisis Periode Ini dengan AI'}
          </button>
        </div>

        {activePeriod && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-100 rounded-lg p-3">
            <div>
              <span className="text-slate-500">Target Analisis</span>
              <p className="font-semibold text-slate-900 mt-0.5">{activePeriod.label}</p>
            </div>
            <div>
              <span className="text-slate-500">GMV</span>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">
                {formatRupiah(activePeriod.totalGmv)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Laba Bersih</span>
              <p className="font-mono font-semibold text-teal-700 mt-0.5">
                {formatRupiah(activePeriod.netProfit)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">ROAS / SKU</span>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">
                {activePeriod.roas.toFixed(2)}x • {activePeriod.products.length} SKU
              </p>
            </div>
          </div>
        )}

        {aiError && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{aiError}</span>
          </div>
        )}

        {aiInsights && (
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-purple-50/60 border border-purple-200/80 rounded-xl p-4">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-700">
                  Ringkasan Eksekutif
                </span>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {aiInsights.ringkasanEksekutif}
                </p>
              </div>
              <div className="px-3.5 py-2 rounded-lg bg-white border border-purple-200 text-xs font-bold text-purple-800 shrink-0 self-start sm:self-center">
                {aiInsights.skorKesehatan}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {aiInsights.aksiPrioritas.map((aksi, i) => (
                <div key={i} className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                    Prioritas #{i + 1}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">{aksi.judul}</h4>
                  <p className="text-xs text-slate-600">{aksi.langkah}</p>
                  <p className="text-[11px] font-semibold text-teal-700 pt-1 border-t border-slate-200/70">
                    Dampak: {aksi.dampak}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h4 className="font-bold text-slate-900">Temuan Kritis</h4>
                <ul className="list-disc list-inside text-slate-600 space-y-1.5">
                  {aiInsights.temuanKritis.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h4 className="font-bold text-slate-900">Optimasi Iklan Shopee</h4>
                <ul className="list-disc list-inside text-slate-600 space-y-1.5">
                  {aiInsights.optimasiIklan.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                <h4 className="font-bold text-slate-900">Strategi Produk & Harga</h4>
                <ul className="list-disc list-inside text-slate-600 space-y-1.5">
                  {aiInsights.strategiProduk.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
