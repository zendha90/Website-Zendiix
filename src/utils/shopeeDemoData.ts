import {
  MasterCogsItem,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
} from '../types/shopeeAnalytics';

const MONTH_LABELS = [
  '',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const DEFAULT_DEMO_MASTER_COGS: MasterCogsItem[] = [
  {
    id: 'ZDX-MCR-ALM-00',
    sku: 'ZDX-MCR-ALM-00',
    parentSku: 'ZDX-MCR',
    productName: 'Macaron Almond Brown Normal (0.00)',
    category: 'Softlens Natural',
    sellingPrice: 39000,
    hpp: 21500,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-MCR-BRY-00',
    sku: 'ZDX-MCR-BRY-00',
    parentSku: 'ZDX-MCR',
    productName: 'Macaron Berry Blue Normal (0.00)',
    category: 'Softlens Natural',
    sellingPrice: 39000,
    hpp: 21500,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-NMD-CRM-00',
    sku: 'ZDX-NMD-CRM-00',
    parentSku: 'ZDX-NMD',
    productName: 'New More Dubai Caramel Brown Normal',
    category: 'Softlens Natural',
    sellingPrice: 45000,
    hpp: 24000,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-NMD-GLX-175',
    sku: 'ZDX-NMD-GLX-175',
    parentSku: 'ZDX-NMD',
    productName: 'New More Dubai Galaxy Grey Minus -1.75',
    category: 'Softlens Minus',
    sellingPrice: 45000,
    hpp: 24500,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-NBK-BLK-300',
    sku: 'ZDX-NBK-BLK-300',
    parentSku: 'ZDX-NBK',
    productName: 'Newbluk Black Big Eyes Minus -3.00',
    category: 'Softlens Big Eyes',
    sellingPrice: 42000,
    hpp: 23000,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-AVN-HNY-00',
    sku: 'ZDX-AVN-HNY-00',
    parentSku: 'ZDX-AVN',
    productName: 'Avenue Honey Grey Silicone Hydrogel',
    category: 'Softlens Premium',
    sellingPrice: 65000,
    hpp: 34000,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-SOL-APLUS-60',
    sku: 'ZDX-SOL-APLUS-60',
    parentSku: 'ZDX-CARE',
    productName: 'Cairan Pembersih Softlens A+ 60ml',
    category: 'Cairan & Perawatan',
    sellingPrice: 28000,
    hpp: 15500,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-DROP-O2-15',
    sku: 'ZDX-DROP-O2-15',
    parentSku: 'ZDX-CARE',
    productName: 'Tetes Mata Softlens O2 Comfort Drops 15ml',
    category: 'Cairan & Perawatan',
    sellingPrice: 32000,
    hpp: 17000,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-CASE-BEAR3',
    sku: 'ZDX-CASE-BEAR3',
    parentSku: 'ZDX-ACC',
    productName: 'Lenscase 3in1 We Are Bears + Pinset',
    category: 'Aksesoris Softlens',
    sellingPrice: 19500,
    hpp: 8500,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'ZDX-TOOL-OPN-PNK',
    sku: 'ZDX-TOOL-OPN-PNK',
    parentSku: 'ZDX-ACC',
    productName: 'Alat Pakai Softlens Opener Pink Pastel',
    category: 'Aksesoris Softlens',
    sellingPrice: 15000,
    hpp: 6500,
    updatedAt: '2026-10-01T08:00:00.000Z',
  },
];

interface DemoMonthSeed {
  month: number;
  year: number;
  unitFactor: number;
  orders: number;
  buyers: number;
  visitors: number;
  pageViews: number;
  repeatRate: number;
  adSpend: number;
  adGmv: number;
  impressions: number;
  clicks: number;
  adminPct: number;
  servicePct: number;
  freeShipPct: number;
  cashbackPct: number;
  voucherPct: number;
  shippingAdj: number;
  otherFees: number;
}

const DEMO_SEEDS: DemoMonthSeed[] = [
  {
    month: 5,
    year: 2026,
    unitFactor: 0.78,
    orders: 1210,
    buyers: 1035,
    visitors: 28400,
    pageViews: 76200,
    repeatRate: 18.4,
    adSpend: 4850000,
    adGmv: 30250000,
    impressions: 342000,
    clicks: 11970,
    adminPct: 0.062,
    servicePct: 0.04,
    freeShipPct: 0.038,
    cashbackPct: 0.015,
    voucherPct: 0.012,
    shippingAdj: 185000,
    otherFees: 95000,
  },
  {
    month: 6,
    year: 2026,
    unitFactor: 0.86,
    orders: 1355,
    buyers: 1140,
    visitors: 31500,
    pageViews: 84100,
    repeatRate: 19.6,
    adSpend: 5400000,
    adGmv: 35640000,
    impressions: 389000,
    clicks: 13615,
    adminPct: 0.063,
    servicePct: 0.04,
    freeShipPct: 0.039,
    cashbackPct: 0.016,
    voucherPct: 0.013,
    shippingAdj: 210000,
    otherFees: 110000,
  },
  {
    month: 7,
    year: 2026,
    unitFactor: 0.94,
    orders: 1490,
    buyers: 1245,
    visitors: 34900,
    pageViews: 93800,
    repeatRate: 21.1,
    adSpend: 5950000,
    adGmv: 41650000,
    impressions: 432000,
    clicks: 15552,
    adminPct: 0.064,
    servicePct: 0.041,
    freeShipPct: 0.04,
    cashbackPct: 0.016,
    voucherPct: 0.011,
    shippingAdj: 195000,
    otherFees: 105000,
  },
  {
    month: 8,
    year: 2026,
    unitFactor: 0.91,
    orders: 1438,
    buyers: 1192,
    visitors: 33200,
    pageViews: 89400,
    repeatRate: 22.0,
    adSpend: 6200000,
    adGmv: 39680000,
    impressions: 446000,
    clicks: 15164,
    adminPct: 0.065,
    servicePct: 0.042,
    freeShipPct: 0.041,
    cashbackPct: 0.018,
    voucherPct: 0.015,
    shippingAdj: 230000,
    otherFees: 120000,
  },
  {
    month: 9,
    year: 2026,
    unitFactor: 1.06,
    orders: 1690,
    buyers: 1385,
    visitors: 38600,
    pageViews: 104200,
    repeatRate: 23.8,
    adSpend: 6650000,
    adGmv: 50540000,
    impressions: 498000,
    clicks: 18426,
    adminPct: 0.065,
    servicePct: 0.042,
    freeShipPct: 0.04,
    cashbackPct: 0.017,
    voucherPct: 0.012,
    shippingAdj: 225000,
    otherFees: 115000,
  },
  {
    month: 10,
    year: 2026,
    unitFactor: 1.18,
    orders: 1895,
    buyers: 1540,
    visitors: 42800,
    pageViews: 116400,
    repeatRate: 25.4,
    adSpend: 7350000,
    adGmv: 58800000,
    impressions: 548000,
    clicks: 20824,
    adminPct: 0.065,
    servicePct: 0.043,
    freeShipPct: 0.041,
    cashbackPct: 0.018,
    voucherPct: 0.013,
    shippingAdj: 245000,
    otherFees: 125000,
  },
];

const BASE_UNITS = [410, 325, 290, 215, 240, 165, 275, 195, 310, 260];

export function buildDemoPeriods(): MonthlyFinancialKPIs[] {
  return DEMO_SEEDS.map((seed, seedIdx) => {
    const periodId = `${seed.year}-${String(seed.month).padStart(2, '0')}`;
    const label = `${MONTH_LABELS[seed.month]} ${seed.year}`;
    const actualFeeRate =
      seed.adminPct + seed.servicePct + seed.freeShipPct + seed.cashbackPct + seed.voucherPct;

    // Include one realistic Zombie SKU (high views, 0 sales) in demo periods for Zombie SKU detector
    const products: ProductMonthlySale[] = DEFAULT_DEMO_MASTER_COGS.map((item, idx) => {
      const unitsSold = Math.max(12, Math.round(BASE_UNITS[idx] * seed.unitFactor));
      const gmv = unitsSold * item.sellingPrice;
      const totalHpp = unitsSold * item.hpp;
      const adminFeeProd = Math.round(gmv * seed.adminPct);
      const actualFeeTotal = Math.round(gmv * actualFeeRate);
      // Realistic per-product traffic & conversion variety
      const convFactor =
        idx === 0 || idx === 2 ? 12.4 : idx === 5 ? 1.6 : idx === 8 ? 11.2 : 4.6;
      const views = Math.max(120, Math.round((unitsSold / convFactor) * 100));
      const clicks = Math.round(views * 0.42);
      const cartAdds = Math.max(unitsSold + 8, Math.round(clicks * 0.35));
      const clickRate = views > 0 ? Number(((clicks / views) * 100).toFixed(2)) : 0;
      const cartRate = clicks > 0 ? Number(((cartAdds / clicks) * 100).toFixed(2)) : 0;
      const conversionRate = views > 0 ? Number(((unitsSold / views) * 100).toFixed(2)) : 0;
      const repeatRate = idx <= 2 ? 26.5 : idx === 6 || idx === 7 ? 31.2 : 14.5;

      // Distribute adSpend & adRevenue across first 6 active ad SKUs; make idx 4 an "Iklan Boncos" example in later months
      let adSpendShare = 0;
      let adRevenue = 0;
      if (idx < 6) {
        const shareWeights = [0.28, 0.2, 0.16, 0.12, 0.14, 0.1];
        adSpendShare = Math.round(seed.adSpend * shareWeights[idx]);
        if (idx === 4) {
          // Iklan boncos (ROAS ~1.4x)
          adRevenue = Math.round(adSpendShare * 1.42);
        } else {
          const roasMult = idx === 0 ? 9.8 : idx === 1 ? 8.2 : idx === 2 ? 7.4 : idx === 3 ? 4.8 : 3.2;
          adRevenue = Math.round(adSpendShare * roasMult);
        }
      }
      const prodRoas = adSpendShare > 0 ? Number((adRevenue / adSpendShare).toFixed(2)) : 0;
      const netMarginEstimate = gmv - actualFeeTotal - totalHpp - adSpendShare;
      const marginPercent = gmv > 0 ? Number(((netMarginEstimate / gmv) * 100).toFixed(2)) : 0;

      return {
        id: `${periodId}_${item.sku}`,
        sku: item.sku,
        parentSku: item.parentSku,
        productName: item.productName,
        category: item.category,
        unitsSold,
        gmv,
        hppUnit: item.hpp,
        totalHpp,
        sellingPrice: item.sellingPrice,
        views,
        clicks,
        cartAdds,
        clickRate,
        cartRate,
        conversionRate,
        repeatRate,
        adRevenue,
        roas: prodRoas,
        adminFee: adminFeeProd,
        actualFeeTotal,
        deductionRateUsed: Number((actualFeeRate * 100).toFixed(2)),
        estimatedShopeeFee: actualFeeTotal,
        adSpendShare,
        netMarginEstimate,
        marginPercent,
        matchedStatus: 'exact',
      };
    });

    // Add 1 Zombie SKU (high views, 0 sales) so Zombie detector has realistic demo signal
    products.push({
      id: `${periodId}_ZDX-ZMB-01`,
      sku: 'ZDX-ZMB-01',
      parentSku: 'ZDX-ACC',
      productName: 'Softlens Case UV Sterilizer Mini White',
      category: 'Aksesoris Softlens',
      unitsSold: 0,
      gmv: 0,
      hppUnit: 18000,
      totalHpp: 0,
      sellingPrice: 49000,
      views: 185 + seedIdx * 20,
      clicks: 62 + seedIdx * 6,
      cartAdds: 9,
      clickRate: Number((((62 + seedIdx * 6) / (185 + seedIdx * 20)) * 100).toFixed(2)),
      cartRate: Number(((9 / (62 + seedIdx * 6)) * 100).toFixed(2)),
      conversionRate: 0,
      repeatRate: 0,
      adRevenue: 0,
      roas: 0,
      adminFee: 0,
      actualFeeTotal: 0,
      deductionRateUsed: Number((actualFeeRate * 100).toFixed(2)),
      estimatedShopeeFee: 0,
      adSpendShare: 0,
      netMarginEstimate: 0,
      marginPercent: 0,
      matchedStatus: 'exact',
    });

    const totalGmv = products.reduce((sum, p) => sum + p.gmv, 0);
    const totalCogs = products.reduce((sum, p) => sum + p.totalHpp, 0);

    const adminFee = Math.round(totalGmv * seed.adminPct);
    const serviceFee = Math.round(totalGmv * seed.servicePct);
    const freeShippingXtra = Math.round(totalGmv * seed.freeShipPct);
    const cashbackXtra = Math.round(totalGmv * seed.cashbackPct);
    const sellerVoucher = Math.round(totalGmv * seed.voucherPct);
    const shippingAdjustment = seed.shippingAdj;
    const otherFees = seed.otherFees;
    const totalDeductions =
      adminFee +
      serviceFee +
      freeShippingXtra +
      cashbackXtra +
      shippingAdjustment +
      sellerVoucher +
      otherFees;
    const netIncome = totalGmv - totalDeductions;
    const netProfit = netIncome - totalCogs - seed.adSpend;
    const profitMargin = totalGmv > 0 ? (netProfit / totalGmv) * 100 : 0;
    const roas = seed.adSpend > 0 ? seed.adGmv / seed.adSpend : 0;
    const cir = seed.adGmv > 0 ? (seed.adSpend / seed.adGmv) * 100 : 0;
    const ctr = seed.impressions > 0 ? (seed.clicks / seed.impressions) * 100 : 0;
    const cpc = seed.clicks > 0 ? Math.round(seed.adSpend / seed.clicks) : 0;
    const conversionRate = seed.visitors > 0 ? (seed.orders / seed.visitors) * 100 : 0;

    // Realistic daily array (30 days) summing cleanly to totalGmv/orders/visitors
    const daysInMonth = seed.month === 6 || seed.month === 9 ? 30 : 31;
    const daily = Array.from({ length: daysInMonth }, (_, dIdx) => {
      const dayNum = dIdx + 1;
      const dateStr = `${seed.year}-${String(seed.month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      // Weekend / Payday / Twin-date bumps
      const isTwin = dayNum === seed.month;
      const isPayday = dayNum >= 25 && dayNum <= 28;
      const mult = isTwin ? 1.85 : isPayday ? 1.35 : 0.85 + ((dayNum * 7) % 10) * 0.03;
      const avgSales = totalGmv / daysInMonth;
      const avgOrders = seed.orders / daysInMonth;
      const avgVisitors = seed.visitors / daysInMonth;
      const daySales = Math.round(avgSales * mult);
      const dayOrders = Math.max(5, Math.round(avgOrders * mult));
      const dayVisitors = Math.max(100, Math.round(avgVisitors * (0.9 + ((dayNum * 3) % 7) * 0.04)));
      return {
        date: dateStr,
        sales: daySales,
        orders: dayOrders,
        visitors: dayVisitors,
        clicks: Math.round(dayVisitors * 0.54),
        conversion: Number(((dayOrders / dayVisitors) * 100).toFixed(2)),
      };
    });

    const canceled = Math.round(seed.orders * 0.042);
    const returned = Math.max(2, Math.round(seed.orders * 0.008));
    const existingBuyers = Math.round(seed.buyers * (seed.repeatRate / 100));
    const newBuyers = Math.max(0, seed.buyers - existingBuyers);

    return {
      periodId,
      month: seed.month,
      year: seed.year,
      label,
      totalGmv,
      netIncome,
      totalDeductions,
      totalCogs,
      adSpend: seed.adSpend,
      netProfit,
      roas,
      profitMargin,
      shopStats: {
        totalOrders: seed.orders,
        totalBuyers: seed.buyers,
        visitors: seed.visitors,
        pageViews: seed.pageViews,
        conversionRate: Number(conversionRate.toFixed(2)),
        repeatPurchaseRate: seed.repeatRate,
      },
      ads: {
        impressions: seed.impressions,
        clicks: seed.clicks,
        ctr: Number(ctr.toFixed(2)),
        adSpend: seed.adSpend,
        adGmv: seed.adGmv,
        roas: Number(roas.toFixed(2)),
        cir: Number(cir.toFixed(2)),
        cpc,
      },
      incomeBreakdown: {
        totalGrossGmv: totalGmv,
        netDisbursedIncome: netIncome,
        adminFee,
        serviceFee,
        freeShippingXtra,
        cashbackXtra,
        shippingAdjustment,
        sellerVoucher,
        otherFees,
        totalDeductions,
      },
      products,
      funnel: {
        views: seed.pageViews,
        clicks: Math.round(seed.pageViews * 0.38),
        cartAdds: Math.round(seed.orders * 2.65),
        orders: seed.orders,
      },
      orderHealth: {
        canceled,
        canceledValue: Math.round(canceled * (totalGmv / Math.max(1, seed.orders))),
        cancelRate: Number(((canceled / Math.max(1, seed.orders + canceled)) * 100).toFixed(2)),
        returned,
        newBuyers,
        existingBuyers,
      },
      daily,
      channels: [
        {
          channel: 'Halaman Produk & Organik',
          visitors: Math.round(seed.visitors * 0.46),
          clicks: Math.round(seed.pageViews * 0.44),
          orders: Math.round(seed.orders * 0.48),
          sales: Math.round(totalGmv * 0.47),
          conversionRate: Number((conversionRate * 1.08).toFixed(2)),
        },
        {
          channel: 'Iklan Shopee',
          visitors: Math.round(seed.visitors * 0.34),
          clicks: seed.clicks,
          orders: Math.round(seed.orders * 0.36),
          sales: seed.adGmv,
          conversionRate: Number((conversionRate * 1.05).toFixed(2)),
        },
        {
          channel: 'Shopee Live & Video',
          visitors: Math.round(seed.visitors * 0.12),
          clicks: Math.round(seed.pageViews * 0.14),
          orders: Math.round(seed.orders * 0.1),
          sales: Math.round(totalGmv * 0.09),
          conversionRate: Number((conversionRate * 0.85).toFixed(2)),
        },
        {
          channel: 'Shopee Affiliate',
          visitors: Math.round(seed.visitors * 0.08),
          clicks: Math.round(seed.pageViews * 0.07),
          orders: Math.round(seed.orders * 0.06),
          sales: Math.round(totalGmv * 0.05),
          conversionRate: Number((conversionRate * 0.78).toFixed(2)),
        },
      ],
      warnings: [],
      source: 'demo',
      updatedAt: `${seed.year}-${String(seed.month).padStart(2, '0')}-28T10:00:00.000Z`,
    };
  });
}
