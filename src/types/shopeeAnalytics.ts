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

export interface ProductMonthlySale {
  id: string;
  sku: string;
  parentSku: string;
  productName: string;
  category: string;
  unitsSold: number;
  gmv: number;
  hppUnit: number;
  totalHpp: number;
  sellingPrice?: number;
  views?: number;
  clicks?: number;
  cartAdds?: number;
  clickRate?: number;
  cartRate?: number;
  conversionRate?: number;
  repeatRate?: number;
  adRevenue?: number;
  roas?: number;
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
  | 'integrations';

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

export interface AiFinancialInsightsResponse {
  ringkasanEksekutif: string;
  skorKesehatan: string;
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
