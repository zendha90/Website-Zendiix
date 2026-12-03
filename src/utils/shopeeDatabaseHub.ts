import * as XLSX from 'xlsx';
import {
  ImportPreviewSummary,
  MasterCogsItem,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
  SqlDialect,
} from '../types/shopeeAnalytics';
import { getMonthLabel, parseIndoNumber, recalculatePeriodWithCatalog } from './shopeeParsers';

function escapeSqlStr(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  const str = String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "''")
    .replace(/\u0000/g, '');
  return `'${str}'`;
}

function sqlNum(val: unknown): string {
  const n = Number(val);
  return Number.isFinite(n) ? String(n) : '0';
}

function sqlInt(val: unknown): string {
  const n = Math.round(Number(val));
  return Number.isFinite(n) ? String(n) : '0';
}

/**
 * Generate clean transaction-wrapped SQL UPSERT script for PostgreSQL or MySQL/MariaDB
 * across the 6 relational tables:
 * 1. monthly_periods
 * 2. master_cogs
 * 3. shop_monthly_stats
 * 4. product_monthly_sales
 * 5. ad_campaign_stats
 * 6. income_breakdown
 */
export function generateSqlUpsertScript(
  periods: MonthlyFinancialKPIs[],
  masterCogs: MasterCogsItem[],
  dialect: SqlDialect
): string {
  const isPg = dialect === 'postgresql';
  const lines: string[] = [];

  lines.push(`-- Shopee Analytics Database Export (${isPg ? 'PostgreSQL' : 'MySQL / MariaDB'})`);
  lines.push(`-- Generated at: ${new Date().toISOString()}`);
  lines.push(`-- Periods: ${periods.length} | Master SKUs: ${masterCogs.length}`);
  lines.push('');
  lines.push(isPg ? 'BEGIN;' : 'START TRANSACTION;');
  lines.push('');

  // Optional DDL Reference
  lines.push('-- ============================================================');
  lines.push('-- 1. MASTER COGS / HPP (master_cogs)');
  lines.push('-- ============================================================');
  if (masterCogs.length > 0) {
    for (const item of masterCogs) {
      const cols = '(id, sku, parent_sku, product_name, category, selling_price, hpp, updated_at)';
      const vals = `(${escapeSqlStr(item.id)}, ${escapeSqlStr(item.sku)}, ${escapeSqlStr(item.parentSku)}, ${escapeSqlStr(item.productName)}, ${escapeSqlStr(item.category)}, ${sqlNum(item.sellingPrice)}, ${sqlNum(item.hpp)}, ${escapeSqlStr(item.updatedAt)})`;
      if (isPg) {
        lines.push(
          `INSERT INTO master_cogs ${cols} VALUES ${vals} ON CONFLICT (sku) DO UPDATE SET parent_sku = EXCLUDED.parent_sku, product_name = EXCLUDED.product_name, category = EXCLUDED.category, selling_price = EXCLUDED.selling_price, hpp = EXCLUDED.hpp, updated_at = EXCLUDED.updated_at;`
        );
      } else {
        lines.push(
          `INSERT INTO master_cogs ${cols} VALUES ${vals} ON DUPLICATE KEY UPDATE parent_sku = VALUES(parent_sku), product_name = VALUES(product_name), category = VALUES(category), selling_price = VALUES(selling_price), hpp = VALUES(hpp), updated_at = VALUES(updated_at);`
        );
      }
    }
  } else {
    lines.push('-- (Tidak ada data master_cogs)');
  }
  lines.push('');

  lines.push('-- ============================================================');
  lines.push('-- 2. MONTHLY PERIODS (monthly_periods)');
  lines.push('-- ============================================================');
  for (const p of periods) {
    const cols =
      '(period_id, month, year, label, total_gmv, net_income, total_deductions, total_cogs, ad_spend, net_profit, roas, profit_margin, updated_at)';
    const vals = `(${escapeSqlStr(p.periodId)}, ${sqlInt(p.month)}, ${sqlInt(p.year)}, ${escapeSqlStr(p.label)}, ${sqlNum(p.totalGmv)}, ${sqlNum(p.netIncome)}, ${sqlNum(p.totalDeductions)}, ${sqlNum(p.totalCogs)}, ${sqlNum(p.adSpend)}, ${sqlNum(p.netProfit)}, ${sqlNum(p.roas)}, ${sqlNum(p.profitMargin)}, ${escapeSqlStr(p.updatedAt)})`;
    if (isPg) {
      lines.push(
        `INSERT INTO monthly_periods ${cols} VALUES ${vals} ON CONFLICT (period_id) DO UPDATE SET month = EXCLUDED.month, year = EXCLUDED.year, label = EXCLUDED.label, total_gmv = EXCLUDED.total_gmv, net_income = EXCLUDED.net_income, total_deductions = EXCLUDED.total_deductions, total_cogs = EXCLUDED.total_cogs, ad_spend = EXCLUDED.ad_spend, net_profit = EXCLUDED.net_profit, roas = EXCLUDED.roas, profit_margin = EXCLUDED.profit_margin, updated_at = EXCLUDED.updated_at;`
      );
    } else {
      lines.push(
        `INSERT INTO monthly_periods ${cols} VALUES ${vals} ON DUPLICATE KEY UPDATE month = VALUES(month), year = VALUES(year), label = VALUES(label), total_gmv = VALUES(total_gmv), net_income = VALUES(net_income), total_deductions = VALUES(total_deductions), total_cogs = VALUES(total_cogs), ad_spend = VALUES(ad_spend), net_profit = VALUES(net_profit), roas = VALUES(roas), profit_margin = VALUES(profit_margin), updated_at = VALUES(updated_at);`
      );
    }
  }
  lines.push('');

  lines.push('-- ============================================================');
  lines.push('-- 3. SHOP MONTHLY STATS (shop_monthly_stats)');
  lines.push('-- ============================================================');
  for (const p of periods) {
    const s = p.shopStats;
    const cols =
      '(period_id, total_orders, total_buyers, visitors, page_views, conversion_rate, repeat_purchase_rate)';
    const vals = `(${escapeSqlStr(p.periodId)}, ${sqlInt(s.totalOrders)}, ${sqlInt(s.totalBuyers)}, ${sqlInt(s.visitors)}, ${sqlInt(s.pageViews)}, ${sqlNum(s.conversionRate)}, ${sqlNum(s.repeatPurchaseRate)})`;
    if (isPg) {
      lines.push(
        `INSERT INTO shop_monthly_stats ${cols} VALUES ${vals} ON CONFLICT (period_id) DO UPDATE SET total_orders = EXCLUDED.total_orders, total_buyers = EXCLUDED.total_buyers, visitors = EXCLUDED.visitors, page_views = EXCLUDED.page_views, conversion_rate = EXCLUDED.conversion_rate, repeat_purchase_rate = EXCLUDED.repeat_purchase_rate;`
      );
    } else {
      lines.push(
        `INSERT INTO shop_monthly_stats ${cols} VALUES ${vals} ON DUPLICATE KEY UPDATE total_orders = VALUES(total_orders), total_buyers = VALUES(total_buyers), visitors = VALUES(visitors), page_views = VALUES(page_views), conversion_rate = VALUES(conversion_rate), repeat_purchase_rate = VALUES(repeat_purchase_rate);`
      );
    }
  }
  lines.push('');

  lines.push('-- ============================================================');
  lines.push('-- 4. AD CAMPAIGN STATS (ad_campaign_stats)');
  lines.push('-- ============================================================');
  for (const p of periods) {
    const a = p.ads;
    const cols =
      '(period_id, impressions, clicks, ctr, ad_spend, ad_gmv, roas, cir, cpc)';
    const vals = `(${escapeSqlStr(p.periodId)}, ${sqlInt(a.impressions)}, ${sqlInt(a.clicks)}, ${sqlNum(a.ctr)}, ${sqlNum(a.adSpend)}, ${sqlNum(a.adGmv)}, ${sqlNum(a.roas)}, ${sqlNum(a.cir)}, ${sqlNum(a.cpc)})`;
    if (isPg) {
      lines.push(
        `INSERT INTO ad_campaign_stats ${cols} VALUES ${vals} ON CONFLICT (period_id) DO UPDATE SET impressions = EXCLUDED.impressions, clicks = EXCLUDED.clicks, ctr = EXCLUDED.ctr, ad_spend = EXCLUDED.ad_spend, ad_gmv = EXCLUDED.ad_gmv, roas = EXCLUDED.roas, cir = EXCLUDED.cir, cpc = EXCLUDED.cpc;`
      );
    } else {
      lines.push(
        `INSERT INTO ad_campaign_stats ${cols} VALUES ${vals} ON DUPLICATE KEY UPDATE impressions = VALUES(impressions), clicks = VALUES(clicks), ctr = VALUES(ctr), ad_spend = VALUES(ad_spend), ad_gmv = VALUES(ad_gmv), roas = VALUES(roas), cir = VALUES(cir), cpc = VALUES(cpc);`
      );
    }
  }
  lines.push('');

  lines.push('-- ============================================================');
  lines.push('-- 5. INCOME BREAKDOWN (income_breakdown)');
  lines.push('-- ============================================================');
  for (const p of periods) {
    const b = p.incomeBreakdown;
    const cols =
      '(period_id, total_gross_gmv, net_disbursed_income, admin_fee, service_fee, free_shipping_xtra, cashback_xtra, shipping_adjustment, seller_voucher, other_fees, total_deductions)';
    const vals = `(${escapeSqlStr(p.periodId)}, ${sqlNum(b.totalGrossGmv)}, ${sqlNum(b.netDisbursedIncome)}, ${sqlNum(b.adminFee)}, ${sqlNum(b.serviceFee)}, ${sqlNum(b.freeShippingXtra)}, ${sqlNum(b.cashbackXtra)}, ${sqlNum(b.shippingAdjustment)}, ${sqlNum(b.sellerVoucher)}, ${sqlNum(b.otherFees)}, ${sqlNum(b.totalDeductions)})`;
    if (isPg) {
      lines.push(
        `INSERT INTO income_breakdown ${cols} VALUES ${vals} ON CONFLICT (period_id) DO UPDATE SET total_gross_gmv = EXCLUDED.total_gross_gmv, net_disbursed_income = EXCLUDED.net_disbursed_income, admin_fee = EXCLUDED.admin_fee, service_fee = EXCLUDED.service_fee, free_shipping_xtra = EXCLUDED.free_shipping_xtra, cashback_xtra = EXCLUDED.cashback_xtra, shipping_adjustment = EXCLUDED.shipping_adjustment, seller_voucher = EXCLUDED.seller_voucher, other_fees = EXCLUDED.other_fees, total_deductions = EXCLUDED.total_deductions;`
      );
    } else {
      lines.push(
        `INSERT INTO income_breakdown ${cols} VALUES ${vals} ON DUPLICATE KEY UPDATE total_gross_gmv = VALUES(total_gross_gmv), net_disbursed_income = VALUES(net_disbursed_income), admin_fee = VALUES(admin_fee), service_fee = VALUES(service_fee), free_shipping_xtra = VALUES(free_shipping_xtra), cashback_xtra = VALUES(cashback_xtra), shipping_adjustment = VALUES(shipping_adjustment), seller_voucher = VALUES(seller_voucher), other_fees = VALUES(other_fees), total_deductions = VALUES(total_deductions);`
      );
    }
  }
  lines.push('');

  lines.push('-- ============================================================');
  lines.push('-- 6. PRODUCT MONTHLY SALES (product_monthly_sales)');
  lines.push('-- ============================================================');
  for (const p of periods) {
    for (const prod of p.products) {
      const rowId = `${p.periodId}_${prod.sku}`;
      const cols =
        '(id, period_id, sku, parent_sku, product_name, category, units_sold, gmv, hpp_unit, total_hpp, net_margin_estimate, margin_percent, matched_status)';
      const vals = `(${escapeSqlStr(rowId)}, ${escapeSqlStr(p.periodId)}, ${escapeSqlStr(prod.sku)}, ${escapeSqlStr(prod.parentSku)}, ${escapeSqlStr(prod.productName)}, ${escapeSqlStr(prod.category)}, ${sqlInt(prod.unitsSold)}, ${sqlNum(prod.gmv)}, ${sqlNum(prod.hppUnit)}, ${sqlNum(prod.totalHpp)}, ${sqlNum(prod.netMarginEstimate)}, ${sqlNum(prod.marginPercent)}, ${escapeSqlStr(prod.matchedStatus)})`;
      if (isPg) {
        lines.push(
          `INSERT INTO product_monthly_sales ${cols} VALUES ${vals} ON CONFLICT (id) DO UPDATE SET product_name = EXCLUDED.product_name, category = EXCLUDED.category, units_sold = EXCLUDED.units_sold, gmv = EXCLUDED.gmv, hpp_unit = EXCLUDED.hpp_unit, total_hpp = EXCLUDED.total_hpp, net_margin_estimate = EXCLUDED.net_margin_estimate, margin_percent = EXCLUDED.margin_percent, matched_status = EXCLUDED.matched_status;`
        );
      } else {
        lines.push(
          `INSERT INTO product_monthly_sales ${cols} VALUES ${vals} ON DUPLICATE KEY UPDATE product_name = VALUES(product_name), category = VALUES(category), units_sold = VALUES(units_sold), gmv = VALUES(gmv), hpp_unit = VALUES(hpp_unit), total_hpp = VALUES(total_hpp), net_margin_estimate = VALUES(net_margin_estimate), margin_percent = VALUES(margin_percent), matched_status = VALUES(matched_status);`
        );
      }
    }
  }
  lines.push('');
  lines.push('COMMIT;');
  lines.push('');

  return lines.join('\n');
}

/**
 * Export Multi-Sheet Excel Workbook (.xlsx) with 6 sheets matching the relational model
 */
export function buildMultiSheetExportBlob(
  periods: MonthlyFinancialKPIs[],
  masterCogs: MasterCogsItem[]
): Blob {
  const wb = XLSX.utils.book_new();

  const periodsSheet = XLSX.utils.json_to_sheet(
    periods.map((p) => ({
      period_id: p.periodId,
      month: p.month,
      year: p.year,
      label: p.label,
      total_gmv: p.totalGmv,
      net_income: p.netIncome,
      total_deductions: p.totalDeductions,
      total_cogs: p.totalCogs,
      ad_spend: p.adSpend,
      net_profit: p.netProfit,
      roas: p.roas,
      profit_margin: p.profitMargin,
      updated_at: p.updatedAt,
    }))
  );
  XLSX.utils.book_append_sheet(wb, periodsSheet, 'MonthlyPeriods');

  const masterSheet = XLSX.utils.json_to_sheet(
    masterCogs.map((m) => ({
      id: m.id,
      sku: m.sku,
      parent_sku: m.parentSku,
      product_name: m.productName,
      category: m.category,
      selling_price: m.sellingPrice,
      hpp: m.hpp,
      updated_at: m.updatedAt,
    }))
  );
  XLSX.utils.book_append_sheet(wb, masterSheet, 'MasterHPP');

  const prodRows: Record<string, unknown>[] = [];
  for (const p of periods) {
    for (const prod of p.products) {
      prodRows.push({
        id: prod.id,
        period_id: p.periodId,
        sku: prod.sku,
        parent_sku: prod.parentSku,
        product_name: prod.productName,
        category: prod.category,
        units_sold: prod.unitsSold,
        gmv: prod.gmv,
        hpp_unit: prod.hppUnit,
        total_hpp: prod.totalHpp,
        net_margin_estimate: prod.netMarginEstimate,
        margin_percent: prod.marginPercent,
        matched_status: prod.matchedStatus,
      });
    }
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(prodRows), 'ProductSales');

  const shopSheet = XLSX.utils.json_to_sheet(
    periods.map((p) => ({
      period_id: p.periodId,
      total_orders: p.shopStats.totalOrders,
      total_buyers: p.shopStats.totalBuyers,
      visitors: p.shopStats.visitors,
      page_views: p.shopStats.pageViews,
      conversion_rate: p.shopStats.conversionRate,
      repeat_purchase_rate: p.shopStats.repeatPurchaseRate,
    }))
  );
  XLSX.utils.book_append_sheet(wb, shopSheet, 'ShopStats');

  const adsSheet = XLSX.utils.json_to_sheet(
    periods.map((p) => ({
      period_id: p.periodId,
      impressions: p.ads.impressions,
      clicks: p.ads.clicks,
      ctr: p.ads.ctr,
      ad_spend: p.ads.adSpend,
      ad_gmv: p.ads.adGmv,
      roas: p.ads.roas,
      cir: p.ads.cir,
      cpc: p.ads.cpc,
    }))
  );
  XLSX.utils.book_append_sheet(wb, adsSheet, 'AdsPerformance');

  const incomeSheet = XLSX.utils.json_to_sheet(
    periods.map((p) => ({
      period_id: p.periodId,
      total_gross_gmv: p.incomeBreakdown.totalGrossGmv,
      net_disbursed_income: p.incomeBreakdown.netDisbursedIncome,
      admin_fee: p.incomeBreakdown.adminFee,
      service_fee: p.incomeBreakdown.serviceFee,
      free_shipping_xtra: p.incomeBreakdown.freeShippingXtra,
      cashback_xtra: p.incomeBreakdown.cashbackXtra,
      shipping_adjustment: p.incomeBreakdown.shippingAdjustment,
      seller_voucher: p.incomeBreakdown.sellerVoucher,
      other_fees: p.incomeBreakdown.otherFees,
      total_deductions: p.incomeBreakdown.totalDeductions,
    }))
  );
  XLSX.utils.book_append_sheet(wb, incomeSheet, 'IncomeBreakdown');

  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function normalizeImportedPeriod(raw: any): MonthlyFinancialKPIs | null {
  if (!raw || typeof raw !== 'object') return null;
  const periodId = String(raw.periodId || raw.period_id || '').trim();
  const year = Number(raw.year || (periodId.includes('-') ? periodId.split('-')[0] : 2026));
  const month = Number(raw.month || (periodId.includes('-') ? periodId.split('-')[1] : 1));
  if (!periodId && (!year || !month)) return null;
  const resolvedPeriodId = periodId || `${year}-${String(month).padStart(2, '0')}`;

  const totalGmv = parseIndoNumber(raw.totalGmv ?? raw.total_gmv);
  const netIncome = parseIndoNumber(raw.netIncome ?? raw.net_income);
  const totalDeductions = parseIndoNumber(raw.totalDeductions ?? raw.total_deductions);
  const totalCogs = parseIndoNumber(raw.totalCogs ?? raw.total_cogs);
  const adSpend = parseIndoNumber(raw.adSpend ?? raw.ad_spend);
  const netProfit =
    raw.netProfit !== undefined || raw.net_profit !== undefined
      ? parseIndoNumber(raw.netProfit ?? raw.net_profit)
      : netIncome - totalCogs - adSpend;
  const roas = parseIndoNumber(raw.roas ?? raw.ads?.roas);
  const profitMargin =
    raw.profitMargin !== undefined || raw.profit_margin !== undefined
      ? parseIndoNumber(raw.profitMargin ?? raw.profit_margin)
      : totalGmv > 0
      ? Number(((netProfit / totalGmv) * 100).toFixed(2))
      : 0;

  const shop = raw.shopStats || {};
  const ads = raw.ads || {};
  const inc = raw.incomeBreakdown || {};
  const prods: ProductMonthlySale[] = Array.isArray(raw.products)
    ? raw.products.map((pr: any, idx: number) => ({
        id: String(pr.id || `${resolvedPeriodId}_${pr.sku || idx}`),
        sku: String(pr.sku || `SKU-${idx + 1}`),
        parentSku: String(pr.parentSku || pr.parent_sku || pr.sku || ''),
        productCode: pr.productCode ? String(pr.productCode) : undefined,
        productName: String(pr.productName || pr.product_name || pr.sku || `Produk ${idx + 1}`),
        category: String(pr.category || 'Umum'),
        unitsSold: Math.round(parseIndoNumber(pr.unitsSold ?? pr.units_sold)),
        gmv: Math.round(parseIndoNumber(pr.gmv)),
        hppUnit: Math.round(parseIndoNumber(pr.hppUnit ?? pr.hpp_unit)),
        totalHpp: Math.round(parseIndoNumber(pr.totalHpp ?? pr.total_hpp)),
        sellingPrice: pr.sellingPrice !== undefined || pr.harga_jual !== undefined ? Math.round(parseIndoNumber(pr.sellingPrice ?? pr.harga_jual ?? 0)) : 0,
        views: Math.round(parseIndoNumber(pr.views ?? 0)),
        clicks: Math.round(parseIndoNumber(pr.clicks ?? 0)),
        cartAdds: Math.round(parseIndoNumber(pr.cartAdds ?? pr.cart_adds ?? 0)),
        clickRate: parseIndoNumber(pr.clickRate ?? pr.click_rate ?? 0),
        cartRate: parseIndoNumber(pr.cartRate ?? pr.cart_rate ?? 0),
        conversionRate: parseIndoNumber(pr.conversionRate ?? pr.conversion_rate ?? 0),
        repeatRate: parseIndoNumber(pr.repeatRate ?? pr.repeat_rate ?? 0),
        adRevenue: Math.round(parseIndoNumber(pr.adRevenue ?? pr.omzet_iklan ?? 0)),
        roas: parseIndoNumber(pr.roas ?? 0),
        adImpressions: pr.adImpressions !== undefined ? Math.round(parseIndoNumber(pr.adImpressions)) : undefined,
        adClicks: pr.adClicks !== undefined ? Math.round(parseIndoNumber(pr.adClicks)) : undefined,
        adCtr: pr.adCtr !== undefined ? parseIndoNumber(pr.adCtr) : undefined,
        adCartAdds: pr.adCartAdds !== undefined ? Math.round(parseIndoNumber(pr.adCartAdds)) : undefined,
        adConversions: pr.adConversions !== undefined ? Math.round(parseIndoNumber(pr.adConversions)) : undefined,
        adConversionRate: pr.adConversionRate !== undefined ? parseIndoNumber(pr.adConversionRate) : undefined,
        adUnitsSold: pr.adUnitsSold !== undefined ? Math.round(parseIndoNumber(pr.adUnitsSold)) : undefined,
        adDirectGmv: pr.adDirectGmv !== undefined ? Math.round(parseIndoNumber(pr.adDirectGmv)) : undefined,
        adDirectRoas: pr.adDirectRoas !== undefined ? parseIndoNumber(pr.adDirectRoas) : undefined,
        adAcos: pr.adAcos !== undefined ? parseIndoNumber(pr.adAcos) : undefined,
        adCostPerConversion: pr.adCostPerConversion !== undefined ? Math.round(parseIndoNumber(pr.adCostPerConversion)) : undefined,
        adVoucherAmount: pr.adVoucherAmount !== undefined ? Math.round(parseIndoNumber(pr.adVoucherAmount)) : undefined,
        adVoucheredSales: pr.adVoucheredSales !== undefined ? Math.round(parseIndoNumber(pr.adVoucheredSales)) : undefined,
        adCampaignStatus: pr.adCampaignStatus ? String(pr.adCampaignStatus) : undefined,
        adBiddingMode: pr.adBiddingMode ? String(pr.adBiddingMode) : undefined,
        adminFee: pr.adminFee !== undefined || pr.biaya_admin !== undefined ? Math.round(parseIndoNumber(pr.adminFee ?? pr.biaya_admin)) : undefined,
        actualFeeTotal: pr.actualFeeTotal !== undefined || pr.fee_total !== undefined ? Math.round(parseIndoNumber(pr.actualFeeTotal ?? pr.fee_total)) : undefined,
        deductionRateUsed: pr.deductionRateUsed !== undefined || pr.deduction_rate_used !== undefined ? parseIndoNumber(pr.deductionRateUsed ?? pr.deduction_rate_used) : undefined,
        estimatedShopeeFee: pr.estimatedShopeeFee !== undefined ? Math.round(parseIndoNumber(pr.estimatedShopeeFee)) : undefined,
        adSpendShare: pr.adSpendShare !== undefined ? Math.round(parseIndoNumber(pr.adSpendShare)) : undefined,
        netMarginEstimate: Math.round(parseIndoNumber(pr.netMarginEstimate ?? pr.net_margin_estimate)),
        marginPercent: parseIndoNumber(pr.marginPercent ?? pr.margin_percent),
        matchedStatus: (pr.matchedStatus || pr.matched_status || 'unmatched') as ProductMonthlySale['matchedStatus'],
      }))
    : [];

  return {
    periodId: resolvedPeriodId,
    month,
    year,
    label: String(raw.label || getMonthLabel(month, year)),
    totalGmv,
    netIncome,
    totalDeductions,
    totalCogs,
    adSpend,
    netProfit,
    roas,
    profitMargin,
    shopStats: {
      totalOrders: Math.round(parseIndoNumber(shop.totalOrders ?? shop.total_orders)),
      totalBuyers: Math.round(parseIndoNumber(shop.totalBuyers ?? shop.total_buyers)),
      visitors: Math.round(parseIndoNumber(shop.visitors)),
      pageViews: Math.round(parseIndoNumber(shop.pageViews ?? shop.page_views)),
      conversionRate: parseIndoNumber(shop.conversionRate ?? shop.conversion_rate),
      repeatPurchaseRate: parseIndoNumber(shop.repeatPurchaseRate ?? shop.repeat_purchase_rate),
    },
    ads: {
      ...ads,
      impressions: Math.round(parseIndoNumber(ads.impressions)),
      clicks: Math.round(parseIndoNumber(ads.clicks)),
      ctr: parseIndoNumber(ads.ctr),
      adSpend: Math.round(parseIndoNumber(ads.adSpend ?? ads.ad_spend ?? adSpend)),
      adGmv: Math.round(parseIndoNumber(ads.adGmv ?? ads.ad_gmv)),
      roas: parseIndoNumber(ads.roas ?? roas),
      cir: parseIndoNumber(ads.cir),
      cpc: Math.round(parseIndoNumber(ads.cpc)),
    },
    adCampaigns: Array.isArray(raw.adCampaigns) ? raw.adCampaigns : undefined,
    incomeBreakdown: {
      ...inc,
      totalGrossGmv: Math.round(parseIndoNumber(inc.totalGrossGmv ?? inc.total_gross_gmv ?? totalGmv)),
      netDisbursedIncome: Math.round(parseIndoNumber(inc.netDisbursedIncome ?? inc.net_disbursed_income ?? netIncome)),
      adminFee: Math.round(parseIndoNumber(inc.adminFee ?? inc.admin_fee)),
      serviceFee: Math.round(parseIndoNumber(inc.serviceFee ?? inc.service_fee)),
      freeShippingXtra: Math.round(parseIndoNumber(inc.freeShippingXtra ?? inc.free_shipping_xtra)),
      cashbackXtra: Math.round(parseIndoNumber(inc.cashbackXtra ?? inc.cashback_xtra)),
      shippingAdjustment: Math.round(parseIndoNumber(inc.shippingAdjustment ?? inc.shipping_adjustment)),
      sellerVoucher: Math.round(parseIndoNumber(inc.sellerVoucher ?? inc.seller_voucher)),
      otherFees: Math.round(parseIndoNumber(inc.otherFees ?? inc.other_fees)),
      totalDeductions: Math.round(parseIndoNumber(inc.totalDeductions ?? inc.total_deductions ?? totalDeductions)),
    },
    products: prods,
    funnel: raw.funnel,
    orderHealth: raw.orderHealth,
    daily: Array.isArray(raw.daily) ? raw.daily : undefined,
    channels: Array.isArray(raw.channels) ? raw.channels : undefined,
    categories: Array.isArray(raw.categories) ? raw.categories : undefined,
    growth: raw.growth,
    warnings: Array.isArray(raw.warnings) ? raw.warnings : [],
    source: 'import',
    updatedAt: String(raw.updatedAt || raw.updated_at || new Date().toISOString()),
  };
}

function normalizeLegacyProductName(name: unknown): string {
  return String(name ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isLegacyBackendBackupJson(json: any): boolean {
  return Boolean(
    json &&
      typeof json === 'object' &&
      !Array.isArray(json) &&
      Array.isArray(json.months) &&
      json.dashboards &&
      typeof json.dashboards === 'object'
  );
}

function parseLegacyBackendJsonBackup(json: any): {
  periods: MonthlyFinancialKPIs[];
  masterPriceList: MasterCogsItem[];
  warnings: string[];
} {
  const nowIso = new Date().toISOString();
  const warnings: string[] = [];
  const months: string[] = Array.isArray(json.months)
    ? json.months.map((m: unknown) => String(m || '').trim()).filter(Boolean)
    : [];
  const dashboards: Record<string, any> = json.dashboards || {};
  const rawMasterProducts: any[] = Array.isArray(json.master?.products)
    ? json.master.products
    : [];

  // Build normalized nama_produk -> sellingPrice (harga_jual) map across dashboards
  const sellingPriceByName = new Map<string, number>();
  const dashProductByName = new Map<string, { sku?: string; category?: string }>();
  for (const monthId of months) {
    const dash = dashboards[monthId];
    const dashProds: any[] = Array.isArray(dash?.products) ? dash.products : [];
    for (const dp of dashProds) {
      const normName = normalizeLegacyProductName(dp?.nama_produk ?? dp?.product_name ?? dp?.productName);
      if (!normName) continue;
      const hargaJual = Math.round(parseIndoNumber(dp?.harga_jual ?? dp?.selling_price ?? dp?.harga));
      if (hargaJual > 0) {
        sellingPriceByName.set(normName, hargaJual);
      }
      if (!dashProductByName.has(normName)) {
        dashProductByName.set(normName, {
          sku: dp?.sku ? String(dp.sku).trim() : undefined,
          category: dp?.kategori ? String(dp.kategori).trim() : undefined,
        });
      }
    }
  }

  // Map master.products -> MasterCogsItem[]
  const masterByNormName = new Map<string, MasterCogsItem>();
  const masterPriceList: MasterCogsItem[] = [];

  for (let i = 0; i < rawMasterProducts.length; i++) {
    const mp = rawMasterProducts[i];
    if (!mp || typeof mp !== 'object') continue;
    const sku = String(mp.id ?? mp.sku ?? `LEGACY-${i + 1}`).trim();
    const productName = String(
      mp.nama_produk ?? mp.productName ?? mp.product_name ?? sku
    ).trim();
    const normName = normalizeLegacyProductName(productName);
    const category =
      String(mp.kategori ?? mp.category ?? dashProductByName.get(normName)?.category ?? 'Umum').trim() ||
      'Umum';
    const hpp = Math.round(parseIndoNumber(mp.hpp ?? mp.cogs ?? mp.harga_beli));
    const sellingPrice =
      sellingPriceByName.get(normName) ??
      Math.round(parseIndoNumber(mp.harga_jual ?? mp.sellingPrice ?? mp.selling_price ?? 0));

    const item: MasterCogsItem = {
      id: sku.toUpperCase(),
      sku,
      parentSku: String(mp.parent_sku ?? mp.parentSku ?? sku),
      productName,
      category,
      sellingPrice,
      hpp,
      updatedAt: nowIso,
    };
    masterPriceList.push(item);
    if (normName && !masterByNormName.has(normName)) {
      masterByNormName.set(normName, item);
    }
  }

  // Map each monthId -> MonthlyFinancialKPIs
  const periods: MonthlyFinancialKPIs[] = [];
  for (const monthId of months) {
    const dash = dashboards[monthId];
    if (!dash || typeof dash !== 'object') {
      warnings.push(`Dashboard untuk bulan "${monthId}" tidak ditemukan di file backup.`);
      continue;
    }

    let year = 2026;
    let month = 1;
    if (/^\d{4}-\d{1,2}$/.test(monthId)) {
      const [yStr, mStr] = monthId.split('-');
      year = Number(yStr) || 2026;
      month = Number(mStr) || 1;
    } else if (/^\d{6}$/.test(monthId)) {
      year = Number(monthId.slice(0, 4)) || 2026;
      month = Number(monthId.slice(4, 6)) || 1;
    } else {
      year = Number(dash.year || dash.summary?.year) || 2026;
      month = Number(dash.month || dash.summary?.month) || 1;
    }
    const resolvedPeriodId = `${year}-${String(month).padStart(2, '0')}`;

    const summary = dash.summary || {};
    const shop = dash.shop || {};
    const funnel = dash.funnel || {};
    const dashProducts: any[] = Array.isArray(dash.products) ? dash.products : [];

    const totalGmv = Math.round(
      parseIndoNumber(summary.total_revenue ?? summary.total_gmv ?? summary.gmv)
    );
    const totalCogs = Math.round(
      dashProducts.reduce(
        (sum, p) => sum + parseIndoNumber(p?.hpp) * parseIndoNumber(p?.penjualan_unit),
        0
      )
    );
    const adSpend = Math.round(
      parseIndoNumber(summary.total_ad_spend ?? summary.ad_spend ?? funnel.ad_spend)
    );
    const netProfit = Math.round(
      parseIndoNumber(summary.total_net_profit ?? summary.net_profit)
    );
    const netIncome = Math.round(netProfit + totalCogs + adSpend);
    const totalShopeeDeductions = Math.max(0, totalGmv - netIncome);
    const adminFee = Math.round(
      dashProducts.reduce((sum, p) => sum + Math.abs(parseIndoNumber(p?.biaya_admin)), 0)
    );
    const serviceFee = Math.max(0, totalShopeeDeductions - adminFee);

    const totalOrders = Math.round(
      parseIndoNumber(
        shop.total_orders ??
          shop.orders ??
          shop.jumlah_pesanan ??
          funnel.total_orders ??
          funnel.orders ??
          funnel.pesanan
      )
    );
    const totalBuyers = Math.round(
      parseIndoNumber(
        shop.total_buyers ??
          shop.buyers ??
          shop.total_pembeli ??
          funnel.total_buyers ??
          funnel.buyers ??
          funnel.pembeli
      )
    );
    const visitors = Math.round(
      parseIndoNumber(
        funnel.visitors ??
          funnel.total_visitors ??
          funnel.pengunjung ??
          shop.visitors ??
          shop.pengunjung
      )
    );
    const pageViews = Math.round(
      parseIndoNumber(
        funnel.page_views ??
          funnel.pageViews ??
          funnel.halaman_dilihat ??
          shop.page_views ??
          shop.pageViews
      )
    );
    let conversionRate = parseIndoNumber(
      funnel.conversion_rate ??
        funnel.conversionRate ??
        funnel.tingkat_konversi ??
        shop.conversion_rate ??
        shop.conversionRate
    );
    if (conversionRate === 0 && visitors > 0 && totalOrders > 0) {
      conversionRate = Number(((totalOrders / visitors) * 100).toFixed(2));
    }
    const repeatPurchaseRate = parseIndoNumber(
      shop.repeat_purchase_rate ??
        shop.repeatPurchaseRate ??
        shop.tingkat_pembelian_berulang ??
        funnel.repeat_purchase_rate ??
        0
    );

    const impressions = Math.round(
      parseIndoNumber(
        summary.ad_impressions ??
          summary.impressions ??
          funnel.ad_impressions ??
          funnel.impressions ??
          funnel.dilihat
      )
    );
    const clicks = Math.round(
      parseIndoNumber(
        summary.ad_clicks ??
          summary.clicks ??
          funnel.ad_clicks ??
          funnel.clicks ??
          funnel.klik
      )
    );
    let ctr = parseIndoNumber(
      summary.ad_ctr ?? summary.ctr ?? funnel.ad_ctr ?? funnel.ctr
    );
    if (ctr === 0 && impressions > 0 && clicks > 0) {
      ctr = Number(((clicks / impressions) * 100).toFixed(2));
    }
    const summaryRoas = parseIndoNumber(summary.roas ?? summary.ad_roas ?? funnel.roas);
    let adGmv = Math.round(
      parseIndoNumber(
        summary.ad_gmv ??
          summary.ad_revenue ??
          summary.omzet_iklan ??
          funnel.ad_gmv ??
          funnel.ad_revenue
      )
    );
    if (adGmv === 0 && summaryRoas > 0 && adSpend > 0) {
      adGmv = Math.round(summaryRoas * adSpend);
    }
    const roas = Number(
      (summaryRoas > 0 ? summaryRoas : adSpend > 0 ? adGmv / adSpend : 0).toFixed(2)
    );
    let cir = parseIndoNumber(summary.cir ?? summary.ad_cir ?? funnel.cir);
    if (cir === 0 && adGmv > 0 && adSpend > 0) {
      cir = Number(((adSpend / adGmv) * 100).toFixed(2));
    }
    let cpc = Math.round(parseIndoNumber(summary.cpc ?? summary.ad_cpc ?? funnel.cpc));
    if (cpc === 0 && clicks > 0 && adSpend > 0) {
      cpc = Math.round(adSpend / clicks);
    }

    const mappedProducts: ProductMonthlySale[] = dashProducts.map((p, idx) => {
      const rawName = String(p?.nama_produk ?? p?.product_name ?? p?.productName ?? `Produk ${idx + 1}`).trim();
      const normName = normalizeLegacyProductName(rawName);
      const matchedMaster = masterByNormName.get(normName);

      const sku = String(p?.sku ?? p?.id ?? matchedMaster?.sku ?? `LEGACY-${idx + 1}`).trim();
      const parentSku = String(p?.parent_sku ?? p?.parentSku ?? matchedMaster?.parentSku ?? sku);
      const category =
        String(p?.kategori ?? p?.category ?? matchedMaster?.category ?? 'Umum').trim() || 'Umum';
      const unitsSold = Math.round(parseIndoNumber(p?.penjualan_unit ?? p?.units_sold));
      const gmv = Math.round(parseIndoNumber(p?.gross_pendapatan ?? p?.gmv));
      const unitCogs = Math.round(parseIndoNumber(p?.hpp ?? matchedMaster?.hpp));
      const totalHpp = Math.round(unitCogs * unitsSold);
      const sellingPrice = Math.round(parseIndoNumber(p?.harga_jual ?? 0));
      const views = Math.round(parseIndoNumber(p?.views ?? 0));
      const clicks = Math.round(parseIndoNumber(p?.clicks ?? 0));
      const cartAdds = Math.round(parseIndoNumber(p?.cart_adds ?? 0));
      const clickRate =
        p?.click_rate !== undefined && p?.click_rate !== null
          ? Number(parseIndoNumber(p.click_rate).toFixed(2))
          : 0;
      const cartRate =
        p?.cart_rate !== undefined && p?.cart_rate !== null
          ? Number(parseIndoNumber(p.cart_rate).toFixed(2))
          : 0;
      const prodConv =
        p?.conversion_rate !== undefined && p?.conversion_rate !== null
          ? Number(parseIndoNumber(p.conversion_rate).toFixed(2))
          : 0;
      const repeatRate =
        p?.repeat_rate !== undefined && p?.repeat_rate !== null
          ? Number(parseIndoNumber(p.repeat_rate).toFixed(2))
          : 0;
      const adSpendShare = Math.round(parseIndoNumber(p?.iklan_bayar ?? p?.ad_spend));
      const adRevenue = Math.round(parseIndoNumber(p?.omzet_iklan ?? 0));
      const prodRoas =
        p?.roas !== undefined && p?.roas !== null
          ? Number(parseIndoNumber(p.roas).toFixed(2))
          : 0;
      const adminFeeProd = Math.round(Math.abs(parseIndoNumber(p?.biaya_admin)));
      const actualFeeTotal = Math.round(
        Math.abs(
          parseIndoNumber(
            p?.fee_total ??
              p?.actual_fee_total ??
              (p?.deduction_amount_unit !== undefined
                ? parseIndoNumber(p.deduction_amount_unit) * unitsSold
                : adminFeeProd)
          )
        )
      );
      const estimatedShopeeFee =
        p?.deduction_amount_unit !== undefined
          ? Math.round(parseIndoNumber(p.deduction_amount_unit) * unitsSold)
          : actualFeeTotal;
      const deductionRateUsed =
        p?.deduction_rate_used !== undefined
          ? parseIndoNumber(p.deduction_rate_used)
          : gmv > 0 && estimatedShopeeFee > 0
          ? Number(((estimatedShopeeFee / gmv) * 100).toFixed(2))
          : undefined;

      const itemNetProfit =
        p?.total_net_profit !== undefined && p?.total_net_profit !== null
          ? Math.round(parseIndoNumber(p.total_net_profit))
          : Math.round(gmv - estimatedShopeeFee - totalHpp - adSpendShare);
      const itemMargin =
        p?.margin !== undefined && p?.margin !== null
          ? Number(parseIndoNumber(p.margin).toFixed(2))
          : gmv > 0
          ? Number(((itemNetProfit / gmv) * 100).toFixed(2))
          : 0;

      return {
        id: `${resolvedPeriodId}_${sku}_${idx}`,
        sku,
        parentSku,
        productName: rawName,
        category,
        unitsSold,
        gmv,
        hppUnit: unitCogs,
        totalHpp,
        sellingPrice,
        views,
        clicks,
        cartAdds,
        clickRate,
        cartRate,
        conversionRate: prodConv,
        repeatRate,
        adRevenue,
        roas: prodRoas,
        adminFee: adminFeeProd,
        actualFeeTotal,
        deductionRateUsed,
        estimatedShopeeFee,
        adSpendShare,
        netMarginEstimate: itemNetProfit,
        marginPercent: itemMargin,
        matchedStatus: unitCogs > 0 ? 'exact' : 'unmatched',
      };
    });

    const profitMargin =
      totalGmv > 0
        ? Number(((netProfit / totalGmv) * 100).toFixed(2))
        : Number(parseIndoNumber(summary.profit_margin ?? summary.margin).toFixed(2));

    // Extract funnel, orderHealth, daily, channels, categories, growth without data loss
    const funnelViews = Math.round(
      parseIndoNumber(funnel.views ?? funnel.dilihat ?? pageViews ?? visitors)
    );
    const funnelClicks = Math.round(
      parseIndoNumber(funnel.clicks ?? funnel.diklik ?? clicks)
    );
    const funnelCartAdds = Math.round(
      parseIndoNumber(funnel.cart_adds ?? funnel.cartAdds ?? funnel.keranjang)
    );
    const funnelOrders = Math.round(
      parseIndoNumber(funnel.orders ?? funnel.total_orders ?? totalOrders)
    );

    const canceled = Math.round(parseIndoNumber(shop.canceled ?? funnel.canceled ?? 0));
    const canceledValue = Math.round(parseIndoNumber(shop.canceled_value ?? funnel.canceled_value ?? 0));
    const returned = Math.round(parseIndoNumber(shop.returned ?? funnel.returned ?? 0));
    const newBuyers = Math.round(parseIndoNumber(shop.new_buyers ?? funnel.new_buyers ?? Math.max(0, totalBuyers - Math.round(totalBuyers * (repeatPurchaseRate / 100)))));
    const existingBuyers = Math.round(parseIndoNumber(shop.existing_buyers ?? funnel.existing_buyers ?? Math.max(0, totalBuyers - newBuyers)));
    const rawCancelRate = parseIndoNumber(shop.cancel_rate ?? funnel.cancel_rate);
    const cancelRate =
      rawCancelRate > 0
        ? Number(rawCancelRate.toFixed(2))
        : totalOrders + canceled > 0
        ? Number(((canceled / (totalOrders + canceled)) * 100).toFixed(2))
        : 0;

    const rawDaily = Array.isArray(dash.daily)
      ? dash.daily
      : Array.isArray(dash.growth?.daily)
      ? dash.growth.daily
      : Array.isArray(funnel.daily)
      ? funnel.daily
      : Array.isArray(shop.daily)
      ? shop.daily
      : [];
    const daily = rawDaily
      .filter((d: any) => d && typeof d === 'object')
      .map((d: any) => ({
        date: String(d.date ?? d.tanggal ?? ''),
        sales: Math.round(parseIndoNumber(d.sales ?? d.revenue ?? d.penjualan ?? d.gmv)),
        orders: Math.round(parseIndoNumber(d.orders ?? d.pesanan)),
        visitors: Math.round(parseIndoNumber(d.visitors ?? d.pengunjung)),
        clicks: Math.round(parseIndoNumber(d.clicks ?? d.klik)),
        conversion: parseIndoNumber(d.conversion ?? d.conversion_rate ?? d.konversi),
      }))
      .filter((d: any) => d.date);

    const rawChannels = Array.isArray(dash.channels)
      ? dash.channels
      : Array.isArray(dash.growth?.channels)
      ? dash.growth.channels
      : Array.isArray(funnel.channels)
      ? funnel.channels
      : Array.isArray(shop.channels)
      ? shop.channels
      : [];
    const channels = rawChannels
      .filter((c: any) => c && typeof c === 'object')
      .map((c: any) => {
        const chVisitors = Math.round(parseIndoNumber(c.visitors ?? c.pengunjung ?? c.views));
        const chOrders = Math.round(parseIndoNumber(c.orders ?? c.pesanan));
        return {
          channel: String(c.channel ?? c.sumber ?? c.name ?? 'Lainnya'),
          visitors: chVisitors,
          clicks: Math.round(parseIndoNumber(c.clicks ?? c.klik)),
          orders: chOrders,
          sales: Math.round(parseIndoNumber(c.sales ?? c.revenue ?? c.omzet)),
          conversionRate:
            c.conversion_rate !== undefined || c.conversion !== undefined
              ? parseIndoNumber(c.conversion_rate ?? c.conversion)
              : chVisitors > 0
              ? Number(((chOrders / chVisitors) * 100).toFixed(2))
              : 0,
        };
      });

    periods.push({
      periodId: resolvedPeriodId,
      month,
      year,
      label: getMonthLabel(month, year),
      totalGmv,
      netIncome,
      totalDeductions: totalShopeeDeductions,
      totalCogs,
      adSpend,
      netProfit,
      roas,
      profitMargin,
      shopStats: {
        totalOrders,
        totalBuyers,
        visitors,
        pageViews,
        conversionRate: Number(conversionRate.toFixed(2)),
        repeatPurchaseRate: Number(repeatPurchaseRate.toFixed(2)),
      },
      ads: {
        impressions,
        clicks,
        ctr: Number(ctr.toFixed(2)),
        adSpend,
        adGmv,
        roas,
        cir: Number(cir.toFixed(2)),
        cpc,
      },
      incomeBreakdown: {
        totalGrossGmv: totalGmv,
        netDisbursedIncome: netIncome,
        adminFee,
        serviceFee,
        freeShippingXtra: 0,
        cashbackXtra: 0,
        shippingAdjustment: 0,
        sellerVoucher: 0,
        otherFees: 0,
        totalDeductions: totalShopeeDeductions,
      },
      products: mappedProducts,
      funnel: {
        views: funnelViews,
        clicks: funnelClicks,
        cartAdds: funnelCartAdds,
        orders: funnelOrders,
      },
      orderHealth: {
        canceled,
        canceledValue,
        cancelRate,
        returned,
        newBuyers,
        existingBuyers,
      },
      daily: daily.length > 0 ? daily : undefined,
      channels: channels.length > 0 ? channels : undefined,
      categories: Array.isArray(dash.categories) ? dash.categories : undefined,
      growth: dash.growth && typeof dash.growth === 'object' ? dash.growth : undefined,
      warnings: [],
      source: 'import',
      updatedAt: nowIso,
    });
  }

  return { periods, masterPriceList, warnings };
}

function normalizeImportedMaster(raw: any): MasterCogsItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const sku = String(raw.sku || raw.id || '').trim();
  const productName = String(raw.productName || raw.product_name || raw.nama_produk || sku).trim();
  if (!sku && !productName) return null;
  const resolvedSku = sku || productName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
  return {
    id: String(raw.id || resolvedSku.toUpperCase()),
    sku: resolvedSku,
    parentSku: String(raw.parentSku || raw.parent_sku || resolvedSku),
    productName,
    category: String(raw.category || raw.kategori || 'Umum'),
    sellingPrice: Math.round(parseIndoNumber(raw.sellingPrice ?? raw.selling_price ?? raw.harga_jual)),
    hpp: Math.round(parseIndoNumber(raw.hpp ?? raw.cogs ?? raw.harga_beli)),
    updatedAt: String(raw.updatedAt || raw.updated_at || new Date().toISOString()),
  };
}

function parseSqlTupleValues(tupleStr: string): unknown[] {
  const values: unknown[] = [];
  let i = 0;
  const n = tupleStr.length;

  while (i < n) {
    while (i < n && /[\s,]/.test(tupleStr[i])) i++;
    if (i >= n) break;

    if (tupleStr[i] === "'") {
      i++;
      let buf = '';
      while (i < n) {
        if (tupleStr[i] === '\\' && i + 1 < n) {
          buf += tupleStr[i + 1];
          i += 2;
        } else if (tupleStr[i] === "'" && tupleStr[i + 1] === "'") {
          buf += "'";
          i += 2;
        } else if (tupleStr[i] === "'") {
          i++;
          break;
        } else {
          buf += tupleStr[i];
          i++;
        }
      }
      values.push(buf);
    } else {
      let start = i;
      while (i < n && tupleStr[i] !== ',') i++;
      const token = tupleStr.slice(start, i).trim();
      if (token.toUpperCase() === 'NULL') {
        values.push(null);
      } else if (/^-?\d+(\.\d+)?$/.test(token)) {
        values.push(Number(token));
      } else {
        values.push(token);
      }
    }
  }

  return values;
}

function splitSqlValueGroups(valuesBlock: string): string[] {
  const groups: string[] = [];
  let inQuote = false;
  let depth = 0;
  let start = -1;

  for (let i = 0; i < valuesBlock.length; i++) {
    const ch = valuesBlock[i];
    if (ch === "'" && valuesBlock[i - 1] !== '\\') {
      if (inQuote && valuesBlock[i + 1] === "'") {
        i++;
        continue;
      }
      inQuote = !inQuote;
    } else if (!inQuote) {
      if (ch === '(') {
        if (depth === 0) start = i + 1;
        depth++;
      } else if (ch === ')') {
        depth--;
        if (depth === 0 && start !== -1) {
          groups.push(valuesBlock.slice(start, i));
          start = -1;
        }
      }
    }
  }

  return groups;
}

function parseSqlInsertDump(sqlText: string): {
  periodsMap: Map<string, MonthlyFinancialKPIs>;
  masterList: MasterCogsItem[];
  warnings: string[];
} {
  const periodsMap = new Map<string, MonthlyFinancialKPIs>();
  const masterList: MasterCogsItem[] = [];
  const warnings: string[] = [];

  const ensurePeriod = (periodId: string): MonthlyFinancialKPIs => {
    const existing = periodsMap.get(periodId);
    if (existing) return existing;
    const [yrStr, moStr] = periodId.split('-');
    const year = Number(yrStr) || 2026;
    const month = Number(moStr) || 1;
    const empty: MonthlyFinancialKPIs = {
      periodId,
      month,
      year,
      label: getMonthLabel(month, year),
      totalGmv: 0,
      netIncome: 0,
      totalDeductions: 0,
      totalCogs: 0,
      adSpend: 0,
      netProfit: 0,
      roas: 0,
      profitMargin: 0,
      shopStats: {
        totalOrders: 0,
        totalBuyers: 0,
        visitors: 0,
        pageViews: 0,
        conversionRate: 0,
        repeatPurchaseRate: 0,
      },
      ads: {
        impressions: 0,
        clicks: 0,
        ctr: 0,
        adSpend: 0,
        adGmv: 0,
        roas: 0,
        cir: 0,
        cpc: 0,
      },
      incomeBreakdown: {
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
      },
      products: [],
      source: 'import',
      updatedAt: new Date().toISOString(),
    };
    periodsMap.set(periodId, empty);
    return empty;
  };

  // Split statements outside quotes
  const insertRegex = /INSERT\s+INTO\s+[`"]?([a-zA-Z0-9_.]+)[`"]?\s*\(([^)]+)\)\s*VALUES\s*([\s\S]*?)(?=;\s*(?:$|INSERT|COMMIT|BEGIN|START|--|\/\*)|$)/gi;
  let match: RegExpExecArray | null;
  let matchedStatements = 0;

  while ((match = insertRegex.exec(sqlText)) !== null) {
    matchedStatements++;
    const tableName = match[1].split('.').pop()!.toLowerCase();
    const cols = match[2]
      .split(',')
      .map((c) => c.replace(/[`"\s]/g, '').toLowerCase());
    const groups = splitSqlValueGroups(match[3]);

    for (const grp of groups) {
      const vals = parseSqlTupleValues(grp);
      const row: Record<string, unknown> = {};
      cols.forEach((c, idx) => {
        row[c] = vals[idx];
      });

      if (tableName === 'master_cogs') {
        const m = normalizeImportedMaster(row);
        if (m) masterList.push(m);
      } else if (tableName === 'monthly_periods') {
        const p = normalizeImportedPeriod(row);
        if (p) {
          const prev = periodsMap.get(p.periodId);
          periodsMap.set(p.periodId, prev ? { ...prev, ...p, products: prev.products } : p);
        }
      } else if (tableName === 'shop_monthly_stats') {
        const pid = String(row.period_id || '').trim();
        if (!pid) continue;
        const target = ensurePeriod(pid);
        target.shopStats = {
          totalOrders: Math.round(Number(row.total_orders || 0)),
          totalBuyers: Math.round(Number(row.total_buyers || 0)),
          visitors: Math.round(Number(row.visitors || 0)),
          pageViews: Math.round(Number(row.page_views || 0)),
          conversionRate: Number(row.conversion_rate || 0),
          repeatPurchaseRate: Number(row.repeat_purchase_rate || 0),
        };
      } else if (tableName === 'ad_campaign_stats') {
        const pid = String(row.period_id || '').trim();
        if (!pid) continue;
        const target = ensurePeriod(pid);
        target.ads = {
          impressions: Math.round(Number(row.impressions || 0)),
          clicks: Math.round(Number(row.clicks || 0)),
          ctr: Number(row.ctr || 0),
          adSpend: Math.round(Number(row.ad_spend || 0)),
          adGmv: Math.round(Number(row.ad_gmv || 0)),
          roas: Number(row.roas || 0),
          cir: Number(row.cir || 0),
          cpc: Math.round(Number(row.cpc || 0)),
        };
        if (!target.adSpend) target.adSpend = target.ads.adSpend;
      } else if (tableName === 'income_breakdown') {
        const pid = String(row.period_id || '').trim();
        if (!pid) continue;
        const target = ensurePeriod(pid);
        target.incomeBreakdown = {
          totalGrossGmv: Math.round(Number(row.total_gross_gmv || 0)),
          netDisbursedIncome: Math.round(Number(row.net_disbursed_income || 0)),
          adminFee: Math.round(Number(row.admin_fee || 0)),
          serviceFee: Math.round(Number(row.service_fee || 0)),
          freeShippingXtra: Math.round(Number(row.free_shipping_xtra || 0)),
          cashbackXtra: Math.round(Number(row.cashback_xtra || 0)),
          shippingAdjustment: Math.round(Number(row.shipping_adjustment || 0)),
          sellerVoucher: Math.round(Number(row.seller_voucher || 0)),
          otherFees: Math.round(Number(row.other_fees || 0)),
          totalDeductions: Math.round(Number(row.total_deductions || 0)),
        };
      } else if (tableName === 'product_monthly_sales') {
        const pid = String(row.period_id || '').trim();
        if (!pid) continue;
        const target = ensurePeriod(pid);
        target.products.push({
          id: String(row.id || `${pid}_${row.sku}`),
          sku: String(row.sku || ''),
          parentSku: String(row.parent_sku || row.sku || ''),
          productName: String(row.product_name || row.sku || ''),
          category: String(row.category || 'Umum'),
          unitsSold: Math.round(Number(row.units_sold || 0)),
          gmv: Math.round(Number(row.gmv || 0)),
          hppUnit: Math.round(Number(row.hpp_unit || 0)),
          totalHpp: Math.round(Number(row.total_hpp || 0)),
          netMarginEstimate: Math.round(Number(row.net_margin_estimate || 0)),
          marginPercent: Number(row.margin_percent || 0),
          matchedStatus: (row.matched_status || 'exact') as ProductMonthlySale['matchedStatus'],
        });
      }
    }
  }

  if (matchedStatements === 0) {
    warnings.push('Tidak ditemukan statement INSERT INTO yang valid untuk tabel Shopee Analytics.');
  }

  return { periodsMap, masterList, warnings };
}

/**
 * Parse .json, multi-sheet .xlsx, .sql, or .csv database backup file into an ImportPreviewSummary
 */
export async function parseDatabaseImportFile(
  file: File,
  existingPeriods: MonthlyFinancialKPIs[]
): Promise<ImportPreviewSummary> {
  const lower = file.name.toLowerCase();
  const warnings: string[] = [];
  let periods: MonthlyFinancialKPIs[] = [];
  let masterPriceList: MasterCogsItem[] = [];
  let sourceFormat: ImportPreviewSummary['sourceFormat'] = 'json';

  if (lower.endsWith('.json')) {
    sourceFormat = 'json';
    const text = await file.text();
    const json = JSON.parse(text);

    if (Array.isArray(json)) {
      periods = json.map(normalizeImportedPeriod).filter((x): x is MonthlyFinancialKPIs => Boolean(x));
    } else if (isLegacyBackendBackupJson(json)) {
      const legacyParsed = parseLegacyBackendJsonBackup(json);
      periods = legacyParsed.periods;
      masterPriceList = legacyParsed.masterPriceList;
      warnings.push(...legacyParsed.warnings);
    } else if (json && typeof json === 'object') {
      // Support { periods, masterPriceList } OR { shopee_analytics_periods_v1, shopee_analytics_master_price_v1 }
      let rawPeriods = json.periods ?? json.monthlyPeriods ?? json.shopee_analytics_periods_v1;
      let rawMaster =
        json.masterPriceList ??
        json.masterCogs ??
        json.master_cogs ??
        json.shopee_analytics_master_price_v1;

      if (typeof rawPeriods === 'string') rawPeriods = JSON.parse(rawPeriods);
      if (typeof rawMaster === 'string') rawMaster = JSON.parse(rawMaster);

      if (Array.isArray(rawPeriods)) {
        periods = rawPeriods
          .map(normalizeImportedPeriod)
          .filter((x): x is MonthlyFinancialKPIs => Boolean(x));
      }
      if (Array.isArray(rawMaster)) {
        masterPriceList = rawMaster
          .map(normalizeImportedMaster)
          .filter((x): x is MasterCogsItem => Boolean(x));
      }
    }
  } else if (lower.endsWith('.sql')) {
    sourceFormat = 'sql';
    const sqlText = await file.text();
    const res = parseSqlInsertDump(sqlText);
    periods = Array.from(res.periodsMap.values());
    masterPriceList = res.masterList;
    warnings.push(...res.warnings);
  } else {
    // .xlsx / .xls / .csv
    sourceFormat = lower.endsWith('.csv') ? 'csv' : 'xlsx';
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });

    const periodsMap = new Map<string, MonthlyFinancialKPIs>();

    const readNamedSheet = (candidates: string[]) => {
      const sheetName = wb.SheetNames.find((s) =>
        candidates.some((c) => s.toLowerCase().replace(/[^a-z0-9]/g, '') === c.toLowerCase().replace(/[^a-z0-9]/g, ''))
      );
      if (!sheetName) return null;
      return XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName]);
    };

    const mpRows = readNamedSheet(['MonthlyPeriods', 'monthly_periods']);
    if (mpRows) {
      for (const r of mpRows) {
        const p = normalizeImportedPeriod(r);
        if (p) periodsMap.set(p.periodId, p);
      }
    }

    const mhRows = readNamedSheet(['MasterHPP', 'master_cogs', 'MasterCogs']);
    if (mhRows) {
      masterPriceList = mhRows
        .map(normalizeImportedMaster)
        .filter((x): x is MasterCogsItem => Boolean(x));
    }

    const shopRows = readNamedSheet(['ShopStats', 'shop_monthly_stats']);
    if (shopRows) {
      for (const r of shopRows) {
        const pid = String(r.period_id || r.periodId || '').trim();
        const target = periodsMap.get(pid);
        if (target) {
          target.shopStats = {
            totalOrders: Math.round(parseIndoNumber(r.total_orders ?? r.totalOrders)),
            totalBuyers: Math.round(parseIndoNumber(r.total_buyers ?? r.totalBuyers)),
            visitors: Math.round(parseIndoNumber(r.visitors)),
            pageViews: Math.round(parseIndoNumber(r.page_views ?? r.pageViews)),
            conversionRate: parseIndoNumber(r.conversion_rate ?? r.conversionRate),
            repeatPurchaseRate: parseIndoNumber(r.repeat_purchase_rate ?? r.repeatPurchaseRate),
          };
        }
      }
    }

    const adsRows = readNamedSheet(['AdsPerformance', 'ad_campaign_stats']);
    if (adsRows) {
      for (const r of adsRows) {
        const pid = String(r.period_id || r.periodId || '').trim();
        const target = periodsMap.get(pid);
        if (target) {
          target.ads = {
            impressions: Math.round(parseIndoNumber(r.impressions)),
            clicks: Math.round(parseIndoNumber(r.clicks)),
            ctr: parseIndoNumber(r.ctr),
            adSpend: Math.round(parseIndoNumber(r.ad_spend ?? r.adSpend)),
            adGmv: Math.round(parseIndoNumber(r.ad_gmv ?? r.adGmv)),
            roas: parseIndoNumber(r.roas),
            cir: parseIndoNumber(r.cir),
            cpc: Math.round(parseIndoNumber(r.cpc)),
          };
        }
      }
    }

    const incRows = readNamedSheet(['IncomeBreakdown', 'income_breakdown']);
    if (incRows) {
      for (const r of incRows) {
        const pid = String(r.period_id || r.periodId || '').trim();
        const target = periodsMap.get(pid);
        if (target) {
          target.incomeBreakdown = {
            totalGrossGmv: Math.round(parseIndoNumber(r.total_gross_gmv ?? r.totalGrossGmv)),
            netDisbursedIncome: Math.round(parseIndoNumber(r.net_disbursed_income ?? r.netDisbursedIncome)),
            adminFee: Math.round(parseIndoNumber(r.admin_fee ?? r.adminFee)),
            serviceFee: Math.round(parseIndoNumber(r.service_fee ?? r.serviceFee)),
            freeShippingXtra: Math.round(parseIndoNumber(r.free_shipping_xtra ?? r.freeShippingXtra)),
            cashbackXtra: Math.round(parseIndoNumber(r.cashback_xtra ?? r.cashbackXtra)),
            shippingAdjustment: Math.round(parseIndoNumber(r.shipping_adjustment ?? r.shippingAdjustment)),
            sellerVoucher: Math.round(parseIndoNumber(r.seller_voucher ?? r.sellerVoucher)),
            otherFees: Math.round(parseIndoNumber(r.other_fees ?? r.otherFees)),
            totalDeductions: Math.round(parseIndoNumber(r.total_deductions ?? r.totalDeductions)),
          };
        }
      }
    }

    const prodRows = readNamedSheet(['ProductSales', 'product_monthly_sales']);
    if (prodRows) {
      for (const r of prodRows) {
        const pid = String(r.period_id || r.periodId || '').trim();
        const target = periodsMap.get(pid);
        if (target) {
          target.products.push({
            id: String(r.id || `${pid}_${r.sku}`),
            sku: String(r.sku || ''),
            parentSku: String(r.parent_sku || r.parentSku || r.sku || ''),
            productName: String(r.product_name || r.productName || r.sku || ''),
            category: String(r.category || 'Umum'),
            unitsSold: Math.round(parseIndoNumber(r.units_sold ?? r.unitsSold)),
            gmv: Math.round(parseIndoNumber(r.gmv)),
            hppUnit: Math.round(parseIndoNumber(r.hpp_unit ?? r.hppUnit)),
            totalHpp: Math.round(parseIndoNumber(r.total_hpp ?? r.totalHpp)),
            netMarginEstimate: Math.round(parseIndoNumber(r.net_margin_estimate ?? r.netMarginEstimate)),
            marginPercent: parseIndoNumber(r.margin_percent ?? r.marginPercent),
            matchedStatus: (r.matched_status || r.matchedStatus || 'exact') as ProductMonthlySale['matchedStatus'],
          });
        }
      }
    }

    // Fallback for single-sheet CSV import (detect monthly_periods vs master_cogs vs product_monthly_sales)
    if (periodsMap.size === 0 && masterPriceList.length === 0 && wb.SheetNames.length > 0) {
      const firstRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
      if (firstRows.length > 0) {
        const sampleKeys = Object.keys(firstRows[0]).map((k) => k.toLowerCase());
        if (sampleKeys.includes('hpp') && (sampleKeys.includes('sku') || sampleKeys.includes('product_name'))) {
          masterPriceList = firstRows
            .map(normalizeImportedMaster)
            .filter((x): x is MasterCogsItem => Boolean(x));
        } else if (sampleKeys.includes('period_id') && (sampleKeys.includes('total_gmv') || sampleKeys.includes('totalgmv'))) {
          for (const r of firstRows) {
            const p = normalizeImportedPeriod(r);
            if (p) periodsMap.set(p.periodId, p);
          }
        } else if (sampleKeys.includes('period_id') && sampleKeys.includes('units_sold')) {
          for (const r of firstRows) {
            const pid = String(r.period_id || '').trim();
            if (!pid) continue;
            if (!periodsMap.has(pid)) {
              const base = normalizeImportedPeriod({ period_id: pid });
              if (base) periodsMap.set(pid, base);
            }
            const target = periodsMap.get(pid);
            if (target) {
              target.products.push({
                id: String(r.id || `${pid}_${r.sku}`),
                sku: String(r.sku || ''),
                parentSku: String(r.parent_sku || r.sku || ''),
                productName: String(r.product_name || r.sku || ''),
                category: String(r.category || 'Umum'),
                unitsSold: Math.round(parseIndoNumber(r.units_sold)),
                gmv: Math.round(parseIndoNumber(r.gmv)),
                hppUnit: Math.round(parseIndoNumber(r.hpp_unit)),
                totalHpp: Math.round(parseIndoNumber(r.total_hpp)),
                netMarginEstimate: Math.round(parseIndoNumber(r.net_margin_estimate)),
                marginPercent: parseIndoNumber(r.margin_percent),
                matchedStatus: 'exact',
              });
            }
          }
        } else {
          warnings.push('Format sheet CSV/Excel tidak cocok dengan struktur MonthlyPeriods, MasterHPP, atau ProductSales.');
        }
      }
    }

    periods = Array.from(periodsMap.values());
  }

  const existingIds = new Set(existingPeriods.map((p) => p.periodId));
  const duplicatePeriodIds = periods
    .filter((p) => existingIds.has(p.periodId))
    .map((p) => p.periodId);

  if (periods.length === 0 && masterPriceList.length === 0) {
    warnings.push('Tidak ada data periode bulanan maupun Master HPP yang berhasil dibaca dari file ini.');
  }

  const totalProductRows = periods.reduce((sum, p) => sum + p.products.length, 0);

  return {
    sourceFormat,
    fileName: file.name,
    periods: periods.sort((a, b) => a.periodId.localeCompare(b.periodId)),
    masterPriceList,
    periodCount: periods.length,
    totalProductRows,
    masterSkuCount: masterPriceList.length,
    duplicatePeriodIds,
    warnings,
  };
}

export function applyDatabaseImportMerge(
  existingPeriods: MonthlyFinancialKPIs[],
  existingMaster: MasterCogsItem[],
  preview: ImportPreviewSummary,
  strategy: 'overwrite' | 'skip' | 'replace_all'
): { periods: MonthlyFinancialKPIs[]; masterPriceList: MasterCogsItem[] } {
  const needsHppRecalc = (p: MonthlyFinancialKPIs) =>
    p.products.some((pr) => pr.matchedStatus === 'unmatched' || pr.hppUnit <= 0);

  if (strategy === 'replace_all') {
    const newMaster = preview.masterPriceList;
    const newPeriods =
      newMaster.length > 0
        ? preview.periods.map((p) => (needsHppRecalc(p) ? recalculatePeriodWithCatalog(p, newMaster) : p))
        : preview.periods;
    return {
      periods: [...newPeriods].sort((a, b) => a.periodId.localeCompare(b.periodId)),
      masterPriceList: newMaster,
    };
  }

  // Merge Master HPP
  const masterMap = new Map<string, MasterCogsItem>();
  for (const m of existingMaster) {
    masterMap.set(m.sku.toUpperCase(), m);
  }
  for (const m of preview.masterPriceList) {
    const key = m.sku.toUpperCase();
    if (!masterMap.has(key) || strategy === 'overwrite') {
      masterMap.set(key, m);
    }
  }
  const mergedMaster = Array.from(masterMap.values());

  // Merge Periods
  const periodMap = new Map<string, MonthlyFinancialKPIs>();
  for (const p of existingPeriods) {
    periodMap.set(p.periodId, p);
  }
  for (const p of preview.periods) {
    if (!periodMap.has(p.periodId) || strategy === 'overwrite') {
      periodMap.set(p.periodId, p);
    }
  }

  const mergedPeriods = Array.from(periodMap.values())
    .map((p) =>
      mergedMaster.length > 0 && needsHppRecalc(p)
        ? recalculatePeriodWithCatalog(p, mergedMaster)
        : p
    )
    .sort((a, b) => a.periodId.localeCompare(b.periodId));

  return {
    periods: mergedPeriods,
    masterPriceList: mergedMaster,
  };
}
