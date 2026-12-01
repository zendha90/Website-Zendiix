import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Award,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Compass,
  Filter,
  Flame,
  Ghost,
  Layers,
  Megaphone,
  ShieldAlert,
  Tag,
  TrendingUp,
} from 'lucide-react';
import {
  AnalysisSettings,
  MonthlyFinancialKPIs,
} from '../../types/shopeeAnalytics';
import {
  computeDayOfWeekAverages,
  computeParetoAbc,
  computePriceBands,
  PeriodEvaluationSummary,
} from '../../utils/shopeeIntelligence';
import {
  formatCompactRupiah,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../../utils/shopeeParsers';

interface GrowthInsightsTabProps {
  activePeriod: MonthlyFinancialKPIs | null;
  evaluation: PeriodEvaluationSummary;
  settings: AnalysisSettings;
}

interface CollapsibleCardProps {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeText?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const CollapsibleCard: React.FC<CollapsibleCardProps> = ({
  title,
  subtitle,
  icon: Icon,
  badgeText,
  defaultOpen = true,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 truncate">{title}</h3>
              {badgeText && (
                <span className="text-[11px] font-mono font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md shrink-0">
                  {badgeText}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>
      {open && <div className="px-5 pb-5 pt-2 border-t border-slate-100">{children}</div>}
    </div>
  );
};

export const GrowthInsightsTab: React.FC<GrowthInsightsTabProps> = ({
  activePeriod,
  evaluation,
  settings,
}) => {
  const [recoveryRatePct, setRecoveryRatePct] = useState<number>(35);
  const [reallocShiftPct, setReallocShiftPct] = useState<number>(75);

  const products = evaluation.products;

  const pareto = useMemo(() => computeParetoAbc(products), [products]);
  const dowAverages = useMemo(
    () => computeDayOfWeekAverages(activePeriod?.daily || []),
    [activePeriod?.daily]
  );
  const priceBands = useMemo(() => computePriceBands(products), [products]);

  const losingSkus = useMemo(
    () =>
      [...products]
        .filter((p) => p.effectiveNetProfit < 0)
        .sort((a, b) => a.effectiveNetProfit - b.effectiveNetProfit),
    [products]
  );

  const breakEvenRows = useMemo(
    () =>
      [...products]
        .filter((p) => p.gmv > 0)
        .map((p) => {
          // Margin sebelum iklan agar BE ROAS realistis: (GMV - Fee - HPP) / GMV
          const marginBeforeAdsRatio =
            p.gmv > 0 ? (p.gmv - p.effectiveFee - p.totalHpp) / p.gmv : 0;
          const breakEvenRoas =
            marginBeforeAdsRatio > 0 ? Number((1 / marginBeforeAdsRatio).toFixed(2)) : 99;
          const isSafe =
            p.effectiveAdSpend === 0 || p.effectiveRoas >= breakEvenRoas;
          return {
            product: p,
            marginBeforeAdsPct: Number((marginBeforeAdsRatio * 100).toFixed(1)),
            breakEvenRoas,
            isSafe,
          };
        })
        .sort((a, b) => b.product.effectiveAdSpend - a.product.effectiveAdSpend),
    [products]
  );

  const reallocSim = useMemo(() => {
    const boncos = products.filter((p) => p.isBoncos && p.effectiveAdSpend > 0);
    const winners = [...products]
      .filter((p) => p.effectiveAdSpend > 0 && p.effectiveRoas >= Math.max(settings.roasMin + 1, 3))
      .sort((a, b) => b.effectiveRoas - a.effectiveRoas);

    const totalBoncosSpend = boncos.reduce((s, p) => s + p.effectiveAdSpend, 0);
    const currentBoncosRev = boncos.reduce((s, p) => s + (p.adRevenue || 0), 0);
    const shiftedBudget = Math.round((totalBoncosSpend * reallocShiftPct) / 100);
    const avgWinnerRoas =
      winners.length > 0
        ? winners.reduce((s, p) => s + p.effectiveAdSpend * p.effectiveRoas, 0) /
          Math.max(1, winners.reduce((s, p) => s + p.effectiveAdSpend, 0))
        : 4.5;
    const lostBoncosRev = Math.round((currentBoncosRev * reallocShiftPct) / 100);
    const gainedWinnerRev = Math.round(shiftedBudget * avgWinnerRoas);
    const netGmvGain = gainedWinnerRev - lostBoncosRev;
    const estExtraProfit = Math.round(
      netGmvGain * Math.max(0.15, evaluation.effectiveProfitMargin / 100)
    );

    return {
      boncosCount: boncos.length,
      winners: winners.slice(0, 4),
      totalBoncosSpend,
      shiftedBudget,
      avgWinnerRoas: Number(avgWinnerRoas.toFixed(2)),
      netGmvGain,
      estExtraProfit,
    };
  }, [products, reallocShiftPct, settings.roasMin, evaluation.effectiveProfitMargin]);

  const adCandidates = useMemo(() => {
    const startCandidates = [...products]
      .filter(
        (p) =>
          p.effectiveAdSpend === 0 &&
          p.unitsSold >= settings.minSalesUnits &&
          p.effectiveMarginPct >= settings.marginLowPct &&
          (p.effectiveConversionPct >= settings.convLowPct * 2 || p.unitsSold >= settings.minSalesUnits * 3)
      )
      .sort((a, b) => b.effectiveNetProfit - a.effectiveNetProfit)
      .slice(0, 6);

    const scaleUp = [...products]
      .filter(
        (p) =>
          p.effectiveAdSpend > 0 &&
          p.effectiveRoas >= settings.roasMin * 1.5 &&
          p.effectiveMarginPct >= settings.marginLowPct
      )
      .sort((a, b) => b.effectiveRoas - a.effectiveRoas)
      .slice(0, 6);

    return { startCandidates, scaleUp };
  }, [products, settings]);

  const zombieSkus = useMemo(
    () =>
      [...products]
        .filter((p) => (p.views || 0) >= settings.viewsHigh && p.unitsSold === 0)
        .sort((a, b) => (b.views || 0) - (a.views || 0)),
    [products, settings.viewsHigh]
  );

  if (!activePeriod) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-xl p-10 text-center text-sm text-slate-500">
        Pilih atau unggah periode laporan terlebih dahulu untuk membuka Growth Insights.
      </div>
    );
  }

  const funnel = activePeriod.funnel || {
    views: activePeriod.shopStats.pageViews || activePeriod.shopStats.visitors,
    clicks: activePeriod.ads.clicks || Math.round((activePeriod.shopStats.pageViews || 0) * 0.35),
    cartAdds: Math.round(activePeriod.shopStats.totalOrders * 2.4),
    orders: activePeriod.shopStats.totalOrders,
  };

  const health = activePeriod.orderHealth || {
    canceled: Math.round(activePeriod.shopStats.totalOrders * 0.04),
    canceledValue: Math.round(activePeriod.totalGmv * 0.04),
    cancelRate: 3.85,
    returned: Math.round(activePeriod.shopStats.totalOrders * 0.008),
    newBuyers: Math.round(
      activePeriod.shopStats.totalBuyers *
        (1 - activePeriod.shopStats.repeatPurchaseRate / 100)
    ),
    existingBuyers: Math.round(
      activePeriod.shopStats.totalBuyers *
        (activePeriod.shopStats.repeatPurchaseRate / 100)
    ),
  };

  const funnelSteps = [
    {
      label: 'Dilihat (Views)',
      val: funnel.views,
      rateLabel: '100%',
      barColor: 'bg-slate-600',
    },
    {
      label: 'Diklik (Clicks)',
      val: funnel.clicks,
      rateLabel:
        funnel.views > 0 ? formatPercent((funnel.clicks / funnel.views) * 100, 1) : '0%',
      barColor: 'bg-blue-600',
    },
    {
      label: 'Masuk Keranjang',
      val: funnel.cartAdds,
      rateLabel:
        funnel.clicks > 0 ? formatPercent((funnel.cartAdds / funnel.clicks) * 100, 1) : '0%',
      barColor: 'bg-indigo-600',
    },
    {
      label: 'Order Selesai',
      val: funnel.orders,
      rateLabel:
        funnel.cartAdds > 0 ? formatPercent((funnel.orders / funnel.cartAdds) * 100, 1) : '0%',
      barColor: 'bg-teal-600',
    },
  ];

  const channels = activePeriod.channels || [];
  const totalChannelSales = channels.reduce((s, c) => s + c.sales, 0);
  const daily = activePeriod.daily || [];
  const maxDailySales = Math.max(1, ...daily.map((d) => d.sales));
  const maxDowSales = Math.max(1, ...dowAverages.map((d) => d.avgSales));

  const recoverableCancelValue = Math.round((health.canceledValue * recoveryRatePct) / 100);
  const recoverableCancelProfit = Math.round(
    recoverableCancelValue * Math.max(0.1, evaluation.effectiveProfitMargin / 100)
  );

  return (
    <div className="space-y-4">
      {/* 1. Funnel Konversi & Kesehatan Toko */}
      <CollapsibleCard
        title="Funnel Konversi & Kesehatan Pesanan"
        subtitle="Alur konversi dari Dilihat hingga Order serta rasio batal, retur, dan repeat buyer"
        icon={Filter}
        badgeText={`CR ${formatPercent(activePeriod.shopStats.conversionRate, 2)}`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 space-y-3">
            <h4 className="text-xs font-bold text-slate-800">Funnel Konversi Pengunjung</h4>
            {funnelSteps.map((step, idx) => {
              const widthPct =
                funnel.views > 0 ? Math.max(4, Math.min(100, (step.val / funnel.views) * 100)) : 0;
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {idx + 1}. {step.label}
                    </span>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-[11px] text-slate-500">Step CR {step.rateLabel}</span>
                      <span className="font-bold text-slate-900 w-24 text-right">
                        {formatNumber(step.val)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${step.barColor}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">Total Pesanan</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatNumber(activePeriod.shopStats.totalOrders)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">Dibatalkan / Cancel Rate</p>
              <p className="text-sm font-bold font-mono tabular-nums text-rose-600 mt-0.5">
                {formatNumber(health.canceled)} ({formatPercent(health.cancelRate, 1)})
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">Dikembalikan (Retur)</p>
              <p className="text-sm font-bold font-mono tabular-nums text-amber-700 mt-0.5">
                {formatNumber(health.returned)} pesanan
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] text-slate-500">Repeat Rate</p>
              <p className="text-sm font-bold font-mono tabular-nums text-teal-700 mt-0.5">
                {formatPercent(activePeriod.shopStats.repeatPurchaseRate, 1)}
              </p>
            </div>
            <div className="col-span-2 p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500">Pembeli Baru vs Repeat</p>
                <p className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {formatNumber(health.newBuyers)} Baru · {formatNumber(health.existingBuyers)} Repeat
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                {health.newBuyers + health.existingBuyers > 0
                  ? formatPercent(
                      (health.existingBuyers / (health.newBuyers + health.existingBuyers)) * 100,
                      1
                    )
                  : '0%'}{' '}
                repeat
              </span>
            </div>
          </div>
        </div>
      </CollapsibleCard>

      {/* 2. Tren Harian & Hari dalam Seminggu */}
      <CollapsibleCard
        title="Tren Harian & Rata-rata Hari dalam Seminggu"
        subtitle="Pola penjualan harian (tanggal kembar & gajian) serta performa Senin–Minggu"
        icon={CalendarDays}
        badgeText={`${daily.length} hari`}
      >
        {daily.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            Data tren harian belum tersedia untuk periode ini (unggah atau impor backup JSON dengan array <span className="font-mono">daily</span>).
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            <div className="lg:col-span-8">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-slate-800">Omzet Penjualan Harian</span>
                <span className="font-mono text-slate-500">
                  Puncak: {formatCompactRupiah(maxDailySales)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <svg viewBox="0 0 720 180" className="w-full min-w-[460px] h-auto">
                  {daily.map((d, i) => {
                    const slot = 690 / Math.max(1, daily.length);
                    const barW = Math.max(4, slot * 0.65);
                    const h = (d.sales / maxDailySales) * 135;
                    const x = 15 + i * slot + (slot - barW) / 2;
                    const y = 148 - h;
                    const dayLabel = d.date.slice(-2);
                    return (
                      <g key={d.date}>
                        <title>
                          {d.date}: {formatRupiah(d.sales)} ({d.orders} pesanan, CR {d.conversion}%)
                        </title>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={Math.max(2, h)}
                          rx={2}
                          fill={h > 105 ? '#0d9488' : '#5eead4'}
                        />
                        {(daily.length <= 16 || i % 2 === 0) && (
                          <text
                            x={x + barW / 2}
                            y={168}
                            textAnchor="middle"
                            className="fill-slate-400 text-[9px] font-mono"
                          >
                            {dayLabel}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-2.5">
              <h4 className="text-xs font-bold text-slate-800">Rata-rata Penjualan Senin–Minggu</h4>
              {dowAverages.map((d) => {
                const wPct = maxDowSales > 0 ? Math.max(4, (d.avgSales / maxDowSales) * 100) : 0;
                return (
                  <div key={d.dayIndex} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-700">{d.dayName}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatCompactRupiah(d.avgSales)} · {d.avgOrders} ord
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${wPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CollapsibleCard>

      {/* 3. Sumber Traffic & Efisiensi Channel */}
      <CollapsibleCard
        title="Sumber Traffic, Channel & Efisiensi Sumber"
        subtitle="Kontribusi omzet dan tingkat konversi per channel Shopee (Halaman Produk, Iklan, Live, Affiliate)"
        icon={Compass}
        badgeText={`${channels.length} channel`}
      >
        {channels.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">
            Data breakdown channel belum tersedia pada periode ini.
          </p>
        ) : (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-3">Channel Traffic</th>
                  <th className="py-2 px-3 text-right">Pengunjung</th>
                  <th className="py-2 px-3 text-right">Pesanan</th>
                  <th className="py-2 px-3 text-right">Konversi</th>
                  <th className="py-2 px-3 text-right">Omzet (GMV)</th>
                  <th className="py-2 px-3 text-right">Rp / Pengunjung</th>
                  <th className="py-2 pl-3 text-right">Porsi Omzet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {channels.map((ch) => {
                  const share = totalChannelSales > 0 ? (ch.sales / totalChannelSales) * 100 : 0;
                  const revPerVisitor = ch.visitors > 0 ? Math.round(ch.sales / ch.visitors) : 0;
                  return (
                    <tr key={ch.channel} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{ch.channel}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(ch.visitors)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumber(ch.orders)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-700">
                        {formatPercent(ch.conversionRate || 0, 2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(ch.sales)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-indigo-700">
                        {formatRupiah(revPerVisitor)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600">
                        {formatPercent(share, 1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CollapsibleCard>

      {/* 4. Analisis Pareto (ABC) */}
      <CollapsibleCard
        title="Analisis Pareto (ABC) Profitabilitas SKU"
        subtitle="Klasifikasi Kelas A (80% profit teratas), Kelas B (15% berikutnya), dan Kelas C (5%)"
        icon={Award}
        badgeText={`Top 5 = ${formatPercent(pareto.top5SharePct, 1)} profit`}
      >
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200/80">
              <p className="text-[11px] font-semibold text-teal-800">Kelas A (80% Profit)</p>
              <p className="text-base font-bold font-mono tabular-nums text-teal-900 mt-0.5">
                {pareto.classCounts.A} SKU Inti
              </p>
            </div>
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200/80">
              <p className="text-[11px] font-semibold text-blue-800">Kelas B (15% Profit)</p>
              <p className="text-base font-bold font-mono tabular-nums text-blue-900 mt-0.5">
                {pareto.classCounts.B} SKU Pendukung
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-100 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-700">Kelas C (5% Profit)</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {pareto.classCounts.C} SKU Ekor
              </p>
            </div>
          </div>

          <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200/80 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2 px-3">Kelas</th>
                  <th className="py-2 px-3">Produk</th>
                  <th className="py-2 px-3 text-right">Net Profit</th>
                  <th className="py-2 px-3 text-right">Porsi Profit</th>
                  <th className="py-2 px-3 text-right">Kumulatif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pareto.rows.slice(0, 20).map((row) => (
                  <tr key={row.product.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-bold">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] ${
                          row.abcClass === 'A'
                            ? 'bg-teal-100 text-teal-800'
                            : row.abcClass === 'B'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {row.abcClass}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900">{row.product.productName}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-teal-700">
                      {formatRupiah(row.product.effectiveNetProfit)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatPercent(row.profitSharePct, 1)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatPercent(row.cumulativeProfitPct, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </CollapsibleCard>

      {/* 5. Produk Merugi (Stop-Loss) & Cancel Leak Analyzer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CollapsibleCard
          title="Produk Merugi (Stop-Loss)"
          subtitle="SKU dengan laba bersih negatif setelah potongan marketplace, HPP, dan iklan"
          icon={AlertOctagon}
          badgeText={`${losingSkus.length} SKU`}
        >
          {losingSkus.length === 0 ? (
            <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-lg p-3 mt-2">
              Tidak ada SKU merugi pada ambang pengaturan saat ini.
            </p>
          ) : (
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-2 pr-2">Produk</th>
                    <th className="py-2 px-2 text-right">Funnel &amp; Konversi</th>
                    <th className="py-2 px-2 text-right">Iklan</th>
                    <th className="py-2 pl-2 text-right">Rugi Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {losingSkus.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 pr-2">
                        <div className="font-semibold text-slate-900">{p.productName}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.unitsSold} unit • Margin {formatPercent(p.effectiveMarginPct, 1)}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-slate-800">
                          {formatPercent(p.effectiveConversionPct, 1)}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          V {formatNumber(p.views || 0)} · K {formatNumber(p.clicks || 0)} · ATC {formatNumber(p.cartAdds || 0)}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700">
                        {formatRupiah(p.effectiveAdSpend)}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums font-bold text-rose-600">
                        {formatRupiah(p.effectiveNetProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CollapsibleCard>

        <CollapsibleCard
          title="Cancel Leak Analyzer"
          subtitle="Simulasi potensi omzet & profit yang bisa diselamatkan dari pesanan batal"
          icon={ShieldAlert}
          badgeText={`Potensi +${formatCompactRupiah(recoverableCancelProfit)}`}
        >
          <div className="space-y-4 pt-2 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200/80">
                <p className="text-[11px] text-rose-800">Nilai Pesanan Batal</p>
                <p className="text-sm font-bold font-mono tabular-nums text-rose-700 mt-0.5">
                  {formatRupiah(health.canceledValue)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-teal-50 border border-teal-200/80">
                <p className="text-[11px] text-teal-800">Estimasi Profit Diselamatkan</p>
                <p className="text-sm font-bold font-mono tabular-nums text-teal-700 mt-0.5">
                  +{formatRupiah(recoverableCancelProfit)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">
                  Target Pemulihan Pesanan Batal (Recovery Rate)
                </span>
                <span className="font-mono font-bold text-teal-700">{recoveryRatePct}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={80}
                step={5}
                value={recoveryRatePct}
                onChange={(e) => setRecoveryRatePct(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
              <p className="text-[11px] text-slate-500">
                Jika {recoveryRatePct}% pesanan batal berhasil dikonversi ulang (mis. konfirmasi COD cepat & chat pengingat pembayaran), potensi omzet kembali sebesar{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {formatRupiah(recoverableCancelValue)}
                </span>
                .
              </p>
            </div>
          </div>
        </CollapsibleCard>
      </div>

      {/* 6. Break-even ROAS & Simulator Realloc Iklan */}
      <CollapsibleCard
        title="Break-even ROAS per Produk & Simulator Realloc Iklan"
        subtitle="Batas minimal ROAS impas (1 / Margin sebelum iklan) serta simulasi pemindahan budget dari iklan boncos"
        icon={Activity}
        badgeText={`Simulasi +${formatCompactRupiah(reallocSim.netGmvGain)} Omzet`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7 overflow-x-auto max-h-72 overflow-y-auto border border-slate-200/80 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="py-2 px-3">Produk</th>
                  <th className="py-2 px-3 text-right">Margin Pre-Iklan</th>
                  <th className="py-2 px-3 text-right">BE ROAS</th>
                  <th className="py-2 px-3 text-right">ROAS Aktual</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {breakEvenRows.slice(0, 15).map(({ product, marginBeforeAdsPct, breakEvenRoas, isSafe }) => (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-medium text-slate-900 max-w-[200px] truncate">
                      {product.productName}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatPercent(marginBeforeAdsPct, 1)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-indigo-700">
                      {breakEvenRoas >= 99 ? 'N/A' : `${breakEvenRoas}x`}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {product.effectiveAdSpend > 0 ? `${product.effectiveRoas.toFixed(2)}x` : 'Organik'}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          product.effectiveAdSpend === 0
                            ? 'bg-slate-100 text-slate-600'
                            : isSafe
                            ? 'bg-teal-50 text-teal-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {product.effectiveAdSpend === 0 ? 'Non-Iklan' : isSafe ? 'Profit' : 'Di Bawah BE'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900">Simulator Realloc Budget Iklan</h4>
              <span className="font-mono font-bold text-rose-600">
                {reallocSim.boncosCount} SKU Boncos
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">Porsi budget boncos yang dipindahkan:</span>
                <span className="font-mono font-bold text-teal-700">{reallocShiftPct}%</span>
              </div>
              <input
                type="range"
                min={25}
                max={100}
                step={5}
                value={reallocShiftPct}
                onChange={(e) => setReallocShiftPct(Number(e.target.value))}
                className="w-full accent-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                <span className="text-[11px] text-slate-500">Budget Dipindah</span>
                <p className="font-mono font-bold text-slate-900 mt-0.5">
                  {formatRupiah(reallocSim.shiftedBudget)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                <span className="text-[11px] text-slate-500">Target ROAS Juara</span>
                <p className="font-mono font-bold text-indigo-700 mt-0.5">
                  {reallocSim.avgWinnerRoas}x
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                <span className="text-[11px] text-slate-500">Kenaikan Omzet Iklan</span>
                <p className="font-mono font-bold text-teal-700 mt-0.5">
                  +{formatRupiah(reallocSim.netGmvGain)}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                <span className="text-[11px] text-slate-500">Est. Tambahan Profit</span>
                <p className="font-mono font-bold text-teal-700 mt-0.5">
                  +{formatRupiah(reallocSim.estExtraProfit)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </CollapsibleCard>

      {/* 7. Produk Layak Iklan & Zombie SKU */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CollapsibleCard
          title="Produk Layak Iklan & Siap Scale-Up"
          subtitle="Kandidat produk organik bermargin sehat untuk mulai diiklankan dan SKU ber-ROAS tinggi"
          icon={Megaphone}
          badgeText={`${adCandidates.startCandidates.length + adCandidates.scaleUp.length} SKU`}
        >
          <div className="space-y-4 pt-2 text-xs">
            <div>
              <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-teal-600" />
                Top Kandidat Mulai Iklan (Organik Kuat)
              </h4>
              {adCandidates.startCandidates.length === 0 ? (
                <p className="text-slate-500">Tidak ada kandidat organik baru yang memenuhi ambang.</p>
              ) : (
                <div className="space-y-1.5">
                  {adCandidates.startCandidates.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{p.productName}</p>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          V {formatNumber(p.views || 0)} · K {formatNumber(p.clicks || 0)} · ATC {formatNumber(p.cartAdds || 0)} · CR {formatPercent(p.effectiveConversionPct, 1)}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-teal-700 font-semibold shrink-0">
                        {p.unitsSold} unit · Margin {formatPercent(p.effectiveMarginPct, 1)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-indigo-600" />
                Siap Scale-Up Budget Iklan
              </h4>
              {adCandidates.scaleUp.length === 0 ? (
                <p className="text-slate-500">Belum ada SKU ber-ROAS ≥ {(settings.roasMin * 1.5).toFixed(1)}x.</p>
              ) : (
                <div className="space-y-1.5">
                  {adCandidates.scaleUp.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">{p.productName}</p>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          V {formatNumber(p.views || 0)} · K {formatNumber(p.clicks || 0)} · ATC {formatNumber(p.cartAdds || 0)} · CR {formatPercent(p.effectiveConversionPct, 1)}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-indigo-700 shrink-0">
                        ROAS {p.effectiveRoas.toFixed(2)}x · Profit {formatCompactRupiah(p.effectiveNetProfit)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CollapsibleCard>

        <CollapsibleCard
          title="Zombie SKU (Views Tinggi, 0 Penjualan)"
          subtitle={`SKU dilihat minimal ${settings.viewsHigh}x namun belum menghasilkan 1 penjualan pun`}
          icon={Ghost}
          badgeText={`${zombieSkus.length} SKU`}
        >
          {zombieSkus.length === 0 ? (
            <p className="text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-lg p-3 mt-2">
              Tidak ditemukan Zombie SKU dengan minimal {settings.viewsHigh} views.
            </p>
          ) : (
            <div className="space-y-2 pt-2 text-xs">
              {zombieSkus.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-lg bg-amber-50/60 border border-amber-200/80 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{p.productName}</p>
                    <p className="text-[11px] text-slate-600 mt-0.5 font-mono">
                      {p.sku} · Harga {formatRupiah(p.effectiveSellingPrice)} · Klik {formatNumber(p.clicks || 0)} · ATC {formatNumber(p.cartAdds || 0)}
                    </p>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <span className="font-bold text-amber-800">{formatNumber(p.views || 0)} views</span>
                    <span className="block text-[11px] text-rose-600">
                      CR {formatPercent(p.effectiveConversionPct, 1)} · 0 terjual
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CollapsibleCard>
      </div>

      {/* 8. Sweet Spot Harga (Price Bands) */}
      <CollapsibleCard
        title="Sweet Spot Harga (Price Bands)"
        subtitle="Rentang harga jual yang memberikan kombinasi volume penjualan dan margin bersih terbaik"
        icon={Tag}
        badgeText="4 Rentang Harga"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {priceBands.map((band) => (
            <div
              key={band.bandLabel}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{band.bandLabel}</span>
                <span className="text-[11px] font-mono text-slate-500">{band.productCount} SKU</span>
              </div>
              <p className="text-base font-bold font-mono tabular-nums text-teal-700">
                {formatCompactRupiah(band.netProfit)}
              </p>
              <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-slate-200/70 font-mono">
                <span>{formatNumber(band.unitsSold)} unit</span>
                <span>Margin {formatPercent(band.avgMarginPct, 1)}</span>
              </div>
            </div>
          ))}
        </div>
      </CollapsibleCard>
    </div>
  );
};
