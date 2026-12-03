import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Loader2,
  Megaphone,
  PackageCheck,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  AiFinancialInsightsResponse,
  MonthlyFinancialKPIs,
} from '../../types/shopeeAnalytics';
import { PeriodEvaluationSummary } from '../../utils/shopeeIntelligence';
import { formatPercent, formatRupiah } from '../../utils/shopeeParsers';

interface FinancialProductsAiTabProps {
  periods: MonthlyFinancialKPIs[];
  activePeriod: MonthlyFinancialKPIs | null;
  previousPeriod: MonthlyFinancialKPIs | null;
  evaluation: PeriodEvaluationSummary;
}

export const FinancialProductsAiTab: React.FC<FinancialProductsAiTabProps> = ({
  periods,
  activePeriod,
  previousPeriod,
  evaluation,
}) => {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiInsights, setAiInsights] = useState<AiFinancialInsightsResponse | null>(null);
  const [analyzedPeriodId, setAnalyzedPeriodId] = useState<string>('');

  // Clear stale insights when user switches active period
  useEffect(() => {
    if (activePeriod?.periodId && analyzedPeriodId && activePeriod.periodId !== analyzedPeriodId) {
      setAiInsights(null);
      setAiError(null);
    }
  }, [activePeriod?.periodId, analyzedPeriodId]);

  const unmatchedCount = activePeriod
    ? activePeriod.products.filter((p) => p.matchedStatus === 'unmatched' && p.unitsSold > 0).length
    : 0;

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
          evaluationSummary: {
            effectiveTotalDeductions: evaluation.effectiveTotalDeductions,
            effectiveActualDeductionPct: evaluation.effectiveActualDeductionPct,
            effectiveNetProfit: evaluation.effectiveNetProfit,
            effectiveProfitMargin: evaluation.effectiveProfitMargin,
            boncosCount: evaluation.boncosCount,
            boncosSpendAtRisk: evaluation.boncosSpendAtRisk,
            products: evaluation.products,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Permintaan AI gagal (${res.status}).`);
      }
      setAiInsights(data as AiFinancialInsightsResponse);
      setAnalyzedPeriodId(activePeriod.periodId);
    } catch (err: any) {
      setAiError(err?.message || 'Gagal menghubungi layanan Gemini AI Analyst.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Trigger Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 border border-teal-200/70">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Financial &amp; Products AI Analyst (Gemini)
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Audit otomatis kesehatan keuangan toko, potongan admin Shopee, performa setiap SKU, dan efisiensi iklan untuk{' '}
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap self-start sm:self-auto"
          >
            {aiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {aiLoading ? 'Menganalisis Finansial & Produk...' : 'Analisis Periode Ini dengan AI'}
          </button>
        </div>

        {/* Active Context Snapshot */}
        {activePeriod ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200/70 rounded-xl p-3.5">
            <div>
              <span className="text-slate-500">Omzet (GMV)</span>
              <p className="font-mono tabular-nums font-bold text-slate-900 text-sm mt-0.5">
                {formatRupiah(activePeriod.totalGmv)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Est. Laba Bersih</span>
              <p
                className={`font-mono tabular-nums font-bold text-sm mt-0.5 ${
                  evaluation.effectiveNetProfit >= 0 ? 'text-teal-700' : 'text-rose-700'
                }`}
              >
                {formatRupiah(evaluation.effectiveNetProfit)} ({formatPercent(evaluation.effectiveProfitMargin, 1)})
              </p>
            </div>
            <div>
              <span className="text-slate-500">Potongan Shopee</span>
              <p className="font-mono tabular-nums font-bold text-slate-900 text-sm mt-0.5">
                {formatRupiah(evaluation.effectiveTotalDeductions)} ({formatPercent(evaluation.effectiveActualDeductionPct, 1)})
              </p>
            </div>
            <div>
              <span className="text-slate-500">ROAS &amp; Portofolio SKU</span>
              <p className="font-mono tabular-nums font-bold text-slate-900 text-sm mt-0.5">
                {activePeriod.roas.toFixed(2)}x • {activePeriod.products.length} SKU
              </p>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Belum ada data periode yang dimuat. Silakan unggah laporan bulanan terlebih dahulu untuk menjalankan AI Analyst.
          </div>
        )}

        {aiError && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{aiError}</span>
          </div>
        )}
      </div>

      {/* Pre-Analysis Scope Guide */}
      {!aiInsights && activePeriod && !aiLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Banknote className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Cakupan Financial AI Analyst</h3>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
              <li>Evaluasi struktur laba bersih, rasio HPP terhadap omzet, dan perbandingan MoM.</li>
              <li>Audit komponen potongan Shopee terbesar (Biaya Admin, Gratis Ongkir XTRA, Promo XTRA, AMS, PPh 22).</li>
              <li>Deteksi kebocoran margin dan prioritas efisiensi biaya operasional toko.</li>
            </ul>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                <PackageCheck className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Cakupan Products &amp; Ads AI Analyst</h3>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
              <li>Identifikasi SKU penyumbang profit tertinggi yang siap di-scale atau dinaikkan harganya.</li>
              <li>
                Sorot SKU merugi, iklan boncos ({evaluation.boncosCount} SKU), dan SKU tanpa HPP ({unmatchedCount} SKU).
              </li>
              <li>Rekomendasi optimasi kampanye iklan, penyesuaian bid ROAS/CIR, serta strategi bundling.</li>
            </ul>
          </div>
        </div>
      )}

      {/* AI Output Sections */}
      {aiInsights && (
        <div className="space-y-6">
          {/* Executive Summary & Store Health Score */}
          <div className="bg-white border border-teal-200/90 rounded-xl p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  Ringkasan Eksekutif • {activePeriod?.label}
                </span>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {aiInsights.ringkasanEksekutif}
                </p>
              </div>
              <div className="px-4 py-2.5 rounded-xl bg-teal-50 border border-teal-200 text-xs sm:text-sm font-bold text-teal-800 shrink-0 self-start md:self-center">
                {aiInsights.skorKesehatan}
              </div>
            </div>
          </div>

          {/* Priority Action Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {aiInsights.aksiPrioritas.map((aksi, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200/80 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-teal-700">
                    Prioritas #{idx + 1}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{aksi.judul}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{aksi.langkah}</p>
                </div>
                <p className="text-xs font-semibold text-teal-700 pt-2.5 border-t border-slate-100">
                  Dampak: {aksi.dampak}
                </p>
              </div>
            ))}
          </div>

          {/* Pillar 1: Financial AI Analyst */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Financial AI Analyst
                </h3>
                <p className="text-xs text-slate-500">
                  Audit profitabilitas bersih, arus kas dilepas, dan struktur potongan marketplace Shopee
                </p>
              </div>
            </div>

            {aiInsights.analisisFinansial?.ringkasanProfitabilitas && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm text-slate-800 leading-relaxed">
                {aiInsights.analisisFinansial.ringkasanProfitabilitas}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200/80 rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  Sorotan Potongan &amp; Biaya Shopee
                </h4>
                <ul className="list-disc list-inside text-slate-600 space-y-1.5 leading-relaxed">
                  {(aiInsights.analisisFinansial?.sorotanPotonganShopee || []).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="border border-slate-200/80 rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  Temuan Kritis Toko
                </h4>
                <ul className="list-disc list-inside text-slate-600 space-y-1.5 leading-relaxed">
                  {aiInsights.temuanKritis.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Pillar 2: Products & Ads AI Analyst */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <PackageCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Products &amp; Ads AI Analyst
                </h3>
                <p className="text-xs text-slate-500">
                  Evaluasi SKU unggulan, SKU perlu perbaikan, strategi harga, dan optimasi kampanye iklan
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top Performing Products */}
              <div className="border border-teal-200/80 bg-teal-50/30 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                  <ArrowUpRight className="w-4 h-4 text-teal-600" />
                  SKU Unggulan (Siap Scale-Up)
                </h4>
                <div className="space-y-2.5">
                  {(aiInsights.analisisProduk?.produkUnggulan || []).map((prod, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-slate-200/80 rounded-lg p-3 space-y-1 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900 line-clamp-1">{prod.nama}</span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {prod.sku}
                        </span>
                      </div>
                      <p className="text-slate-600">{prod.insight}</p>
                      <p className="font-semibold text-teal-700 pt-0.5">Aksi: {prod.aksi}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Attention Needed Products */}
              <div className="border border-rose-200/80 bg-rose-50/30 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  SKU Perlu Perhatian (Rugi / Boncos / Margin Tipis)
                </h4>
                <div className="space-y-2.5">
                  {(aiInsights.analisisProduk?.produkPerluPerhatian || []).map((prod, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-slate-200/80 rounded-lg p-3 space-y-1 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900 line-clamp-1">{prod.nama}</span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {prod.sku}
                        </span>
                      </div>
                      <p className="text-slate-600">{prod.insight}</p>
                      <p className="font-semibold text-rose-700 pt-0.5">Solusi: {prod.aksi}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200/80 rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-indigo-600" />
                  Optimasi Iklan Shopee
                </h4>
                <ul className="list-disc list-inside text-slate-600 space-y-1.5 leading-relaxed">
                  {aiInsights.optimasiIklan.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="border border-slate-200/80 rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-teal-600" />
                  Strategi Produk, Harga &amp; Katalog
                </h4>
                <ul className="list-disc list-inside text-slate-600 space-y-1.5 leading-relaxed">
                  {aiInsights.strategiProduk.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
