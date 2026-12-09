export interface MasterCogsItem {
  id: string;
  sku: string;
  parentSku: string;
  productName: string;
  category: string;
  sellingPrice: number;
  hpp: number;
  updatedAt: string;
}

export interface ShopStats {
  totalOrders: number;
  totalBuyers: number;
  visitors: number;
  pageViews: number;
  conversionRate: number;
  repeatPurchaseRate: number;
}

export interface AdCampaignStats {
  impressions: number;
  clicks: number;
  ctr: number;
  adSpend: number;
  adGmv: number;
  roas: number;
  cir: number;
  cpc: number;
  directGmv?: number;
  directRoas?: number;
  directCir?: number;
  cartAdds?: number;
  cartRate?: number;
  conversions?: number;
  directConversions?: number;
  conversionRate?: number;
  costPerConversion?: number;
  unitsSold?: number;
  directUnitsSold?: number;
  voucherAmount?: number;
  voucheredSales?: number;
  autoAdSpend?: number;
  autoAdGmv?: number;
  manualAdSpend?: number;
  manualAdGmv?: number;
  campaignCount?: number;
  activeCampaignCount?: number;
}

export interface AdCampaignItem {
  id: string;
  order?: number;
  name: string;
  status: string;
  adType: string;
  productCode: string;
  biddingMode: string;
  placement: string;
  startDate?: string;
  endDate?: string;
  impressions: number;
  clicks: number;
  ctr: number;
  cartAdds: number;
  cartRate: number;
  conversions: number;
  directConversions: number;
  conversionRate: number;
  directConversionRate: number;
  costPerConversion: number;
  directCostPerConversion: number;
  unitsSold: number;
  directUnitsSold: number;
  adGmv: number;
  directGmv: number;
  adSpend: number;
  roas: number;
  directRoas: number;
  acos: number;
  directAcos: number;
  voucherAmount: number;
  voucheredSales: number;
  isAutoStoreCampaign: boolean;
  matchedProductSku?: string;
  matchedProductName?: string;
}

export interface IncomeAdjustmentItem {
  no?: number;
  date: string;
  type: string;
  reason?: string;
  amount: number;
  orderNo: string;
  releaseDate?: string;
}

export interface IncomePaymentMethodStat {
  method: string;
  orderCount: number;
  grossProductValue: number;
  buyerPaidTotal: number;
  netIncome: number;
}

export interface IncomeCourierStat {
  courier: string;
  orderCount: number;
  shippingCost: number;
  shopeeShippingSubsidy: number;
}

export interface IncomeSkuAggregate {
  productId: string;
  productName: string;
  skuRowCount: number;
  grossProductValue: number;
  netIncome: number;
  refundAmount: number;
  adminFee: number;
  processFee: number;
  freeShippingXtra: number;
  transactionFee: number;
  servicePromoXtraFee: number;
  serviceFee: number;
  campaignFee: number;
  amsCommission: number;
  taxPph22: number;
  returnShippingFee: number;
  sellerVoucher: number;
  sellerCashback: number;
  actualFeeTotal: number;
}

export interface IncomeBreakdown {
  totalGrossGmv: number;
  netDisbursedIncome: number;
  adminFee: number;
  serviceFee: number;
  freeShippingXtra: number;
  cashbackXtra: number;
  shippingAdjustment: number;
  sellerVoucher: number;
  otherFees: number;
  totalDeductions: number;

  // Extended Shopee Seller Centre "Laporan Penghasilan" breakdown
  sellerUsername?: string;
  periodStart?: string;
  periodEnd?: string;
  detectedPeriodId?: string;
  totalPendapatan?: number;
  refundAmount?: number;
  platformAdminFee?: number;
  platformProcessFee?: number;
  transactionFee?: number;
  promoXtraFee?: number;
  amsCommission?: number;
  campaignFee?: number;
  autoAdTopup?: number;
  shippingFeeNet?: number;
  buyerPaidShipping?: number;
  orderLevelShippingCost?: number;
  shopeeShippingSubsidy?: number;
  returnShippingFee?: number;
  taxPph22?: number;
  rawTotalPengeluaran?: number;
  rawDisbursedIncome?: number;
  marketplaceDeductions?: number;
  includeAutoAdTopupInDeductions?: boolean;

  // Block 2: Ringkasan Biaya Penyesuaian
  adjustmentTotal?: number;
  adjustmentNet?: number;
  adjustments?: IncomeAdjustmentItem[];

  // Block 5: Order vs Sku breakdown
  orderCount?: number;
  skuRowCount?: number;
  orderLevelAutoAdTopup?: number;
  paymentMethodBreakdown?: IncomePaymentMethodStat[];
  courierBreakdown?: IncomeCourierStat[];
  skuFees?: IncomeSkuAggregate[];
}

export interface StoreFunnelMetrics {
  views: number;
  clicks: number;
  cartAdds: number;
  orders: number;
}

export interface OrderHealthMetrics {
  canceled: number;
  canceledValue: number;
  cancelRate: number;
  returned: number;
  newBuyers: number;
  existingBuyers: number;
}

export interface DailyTrendPoint {
  date: string;
  sales: number;
  orders: number;
  visitors: number;
  clicks: number;
  conversion: number;
}

export interface TrafficChannelStat {
  channel: string;
  visitors: number;
  clicks?: number;
  orders: number;
  sales: number;
  conversionRate?: number;
}

export type HppMatchStatus = 'exact' | 'normalized' | 'fuzzy' | 'unmatched';

export interface ProductVariationItem {
  variationId: string;
  variationName: string;
  variationSku?: string;
  status?: string;
  unitsSold: number;
  readyToShipUnits?: number;
  gmv: number;
  readyToShipGmv?: number;
  buyers?: number;
  cartVisitors?: number;
  cartAdds?: number;
  repeatRate?: number;
}

export interface ProductMonthlySale {
  id: string;
  sku: string;
  parentSku: string;
  productCode?: string;
  productName: string;
  status?: string;
  category: string;
  unitsSold: number;
  readyToShipUnits?: number;
  gmv: number;
  readyToShipGmv?: number;
  orders?: number;
  readyToShipOrders?: number;
  buyers?: number;
  hppUnit: number;
  totalHpp: number;
  sellingPrice?: number;
  views?: number;
  uniqueViews?: number;
  clicks?: number;
  cartAdds?: number;
  cartVisitors?: number;
  cartConversionPct?: number;
  clickRate?: number;
  cartRate?: number;
  conversionRate?: number;
  repeatRate?: number;
  bounceVisitors?: number;
  bounceRate?: number;
  searchClicks?: number;
  likes?: number;
  variations?: ProductVariationItem[];
  adRevenue?: number;
  roas?: number;
  adImpressions?: number;
  adClicks?: number;
  adCtr?: number;
  adCartAdds?: number;
  adConversions?: number;
  adConversionRate?: number;
  adUnitsSold?: number;
  adDirectGmv?: number;
  adDirectRoas?: number;
  adAcos?: number;
  adCostPerConversion?: number;
  adVoucherAmount?: number;
  adVoucheredSales?: number;
  adCampaignStatus?: string;
  adBiddingMode?: string;
  adminFee?: number;
  actualFeeTotal?: number;
  deductionRateUsed?: number;
  estimatedShopeeFee?: number;
  adSpendShare?: number;
  netMarginEstimate: number;
  marginPercent: number;
  matchedStatus: HppMatchStatus;
}

export interface MonthlyFinancialKPIs {
  periodId: string; // YYYY-MM
  month: number; // 1-12
  year: number;
  label: string; // e.g. "Oktober 2026"
  totalGmv: number;
  netIncome: number;
  totalDeductions: number;
  totalCogs: number;
  adSpend: number;
  netProfit: number;
  roas: number;
  profitMargin: number;
  shopStats: ShopStats;
  ads: AdCampaignStats;
  adCampaigns?: AdCampaignItem[];
  incomeBreakdown: IncomeBreakdown;
  products: ProductMonthlySale[];
  funnel?: StoreFunnelMetrics;
  orderHealth?: OrderHealthMetrics;
  daily?: DailyTrendPoint[];
  channels?: TrafficChannelStat[];
  categories?: Record<string, unknown>[];
  growth?: Record<string, unknown>;
  warnings?: string[];
  source?: 'demo' | 'upload' | 'import' | 'backend';
  updatedAt: string;
}

export type DeductionSourceMode = 'auto' | 'manual' | 'mixed';

export interface AnalysisSettings {
  deductionMode: DeductionSourceMode;
  manualDeductionPct: number;
  includeAutoAdTopupInDeductions?: boolean;
  convHighPct: number;
  marginLowPct: number;
  minSalesUnits: number;
  viewsHigh: number;
  convLowPct: number;
  roasMin: number;
}

export type DataProviderMode = 'local' | 'backend';

export interface BackendEndpointsConfig {
  listPeriods: string;
  importPeriod: string;
  deletePeriod: string;
  getMasterCogs: string;
  syncMasterCogs: string;
}

export interface BackendConfig {
  mode: DataProviderMode;
  apiBaseUrl: string;
  authToken: string;
  authHeaderType: 'Bearer' | 'X-API-Key';
  endpoints: BackendEndpointsConfig;
}

export interface ApiExchangeLog {
  timestamp: string;
  method: string;
  url: string;
  status: number | string;
  ok: boolean;
  durationMs: number;
  requestPayload?: unknown;
  responsePayload?: unknown;
  errorMessage?: string;
}

export type ShopeeAnalyticsTab =
  | 'dashboard'
  | 'products_ads'
  | 'growth'
  | 'trends'
  | 'ai_analyst';

export type SqlDialect = 'postgresql' | 'mysql';

export interface ImportPreviewSummary {
  sourceFormat: 'json' | 'xlsx' | 'sql' | 'csv';
  fileName: string;
  periods: MonthlyFinancialKPIs[];
  masterPriceList: MasterCogsItem[];
  periodCount: number;
  totalProductRows: number;
  masterSkuCount: number;
  duplicatePeriodIds: string[];
  warnings: string[];
}

export interface AiProductHighlight {
  sku: string;
  nama: string;
  insight: string;
  aksi: string;
}

export interface AiFinancialInsightsResponse {
  ringkasanEksekutif: string;
  skorKesehatan: string;
  analisisFinansial: {
    ringkasanProfitabilitas: string;
    sorotanPotonganShopee: string[];
  };
  analisisProduk: {
    produkUnggulan: AiProductHighlight[];
    produkPerluPerhatian: AiProductHighlight[];
  };
  temuanKritis: string[];
  aksiPrioritas: {
    judul: string;
    dampak: string;
    langkah: string;
  }[];
  optimasiIklan: string[];
  strategiProduk: string[];
  generatedAt: string;
  model: string;
}
