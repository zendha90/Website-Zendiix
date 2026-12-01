import {
  ApiExchangeLog,
  BackendConfig,
  MasterCogsItem,
  MonthlyFinancialKPIs,
} from '../types/shopeeAnalytics';
import { buildDemoPeriods, DEFAULT_DEMO_MASTER_COGS } from '../utils/shopeeDemoData';

const STORAGE_PERIODS_KEY = 'shopee_analytics_periods_v1';
const STORAGE_MASTER_KEY = 'shopee_analytics_master_price_v1';
const STORAGE_CONFIG_KEY = 'shopee_analytics_backend_config_v1';
const STORAGE_DEMO_INITIALIZED_KEY = 'shopee_analytics_demo_initialized_v1';

const IDB_NAME = 'shopee_analytics_db';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';

export const DEFAULT_BACKEND_CONFIG: BackendConfig = {
  mode: 'local',
  apiBaseUrl: '/api/shopee-analytics',
  authToken: '',
  authHeaderType: 'Bearer',
  endpoints: {
    listPeriods: '/periods',
    importPeriod: '/periods/import',
    deletePeriod: '/periods/:periodId',
    getMasterCogs: '/master-cogs',
    syncMasterCogs: '/master-cogs/sync',
  },
};

export function loadBackendConfig(): BackendConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return DEFAULT_BACKEND_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_BACKEND_CONFIG,
      ...parsed,
      endpoints: {
        ...DEFAULT_BACKEND_CONFIG.endpoints,
        ...(parsed.endpoints || {}),
      },
    };
  } catch {
    return DEFAULT_BACKEND_CONFIG;
  }
}

export function saveBackendConfig(cfg: BackendConfig): void {
  try {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(cfg));
  } catch (err) {
    console.warn('Gagal menyimpan config backend:', err);
  }
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadLocalDatabase(): Promise<{
  periods: MonthlyFinancialKPIs[];
  masterCogs: MasterCogsItem[];
}> {
  let periods = await idbGet<MonthlyFinancialKPIs[]>(STORAGE_PERIODS_KEY);
  let masterCogs = await idbGet<MasterCogsItem[]>(STORAGE_MASTER_KEY);

  if (!periods) {
    try {
      const ls = localStorage.getItem(STORAGE_PERIODS_KEY);
      if (ls) periods = JSON.parse(ls);
    } catch {
      periods = null;
    }
  }
  if (!masterCogs) {
    try {
      const ls = localStorage.getItem(STORAGE_MASTER_KEY);
      if (ls) masterCogs = JSON.parse(ls);
    } catch {
      masterCogs = null;
    }
  }

  const alreadySeeded = localStorage.getItem(STORAGE_DEMO_INITIALIZED_KEY) === '1';
  if (!periods && !alreadySeeded) {
    periods = buildDemoPeriods();
    masterCogs = DEFAULT_DEMO_MASTER_COGS;
    localStorage.setItem(STORAGE_DEMO_INITIALIZED_KEY, '1');
    await saveLocalDatabase(periods, masterCogs);
  }

  return {
    periods: Array.isArray(periods)
      ? [...periods].sort((a, b) => a.periodId.localeCompare(b.periodId))
      : [],
    masterCogs: Array.isArray(masterCogs) ? masterCogs : [],
  };
}

export async function saveLocalDatabase(
  periods: MonthlyFinancialKPIs[],
  masterCogs: MasterCogsItem[]
): Promise<void> {
  const sorted = [...periods].sort((a, b) => a.periodId.localeCompare(b.periodId));
  await Promise.all([
    idbSet(STORAGE_PERIODS_KEY, sorted),
    idbSet(STORAGE_MASTER_KEY, masterCogs),
  ]);
  try {
    localStorage.setItem(STORAGE_PERIODS_KEY, JSON.stringify(sorted));
    localStorage.setItem(STORAGE_MASTER_KEY, JSON.stringify(masterCogs));
    localStorage.setItem(STORAGE_DEMO_INITIALIZED_KEY, '1');
  } catch (err) {
    console.warn('localStorage quota warning, saved to IndexedDB:', err);
  }
}

function resolveApiUrl(baseUrl: string, endpointPath: string): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const cleanPath = endpointPath.trim().startsWith('/')
    ? endpointPath.trim()
    : `/${endpointPath.trim()}`;
  return `${cleanBase}${cleanPath}`;
}

function buildAuthHeaders(cfg: BackendConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = cfg.authToken.trim();
  if (token) {
    if (cfg.authHeaderType === 'X-API-Key') {
      headers['X-API-Key'] = token;
    } else {
      headers['Authorization'] = token.toLowerCase().startsWith('bearer ')
        ? token
        : `Bearer ${token}`;
    }
  }
  return headers;
}

export class ShopeeDataProvider {
  private config: BackendConfig;
  private onExchange?: (log: ApiExchangeLog) => void;

  constructor(config: BackendConfig, onExchange?: (log: ApiExchangeLog) => void) {
    this.config = config;
    this.onExchange = onExchange;
  }

  private async requestJson<T>(
    method: string,
    endpointPath: string,
    body?: unknown
  ): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
    const url = resolveApiUrl(this.config.apiBaseUrl, endpointPath);
    const start = performance.now();

    try {
      const res = await fetch(url, {
        method,
        headers: buildAuthHeaders(this.config),
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      const durationMs = Math.round(performance.now() - start);
      const text = await res.text();
      let parsed: any = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = { rawText: text };
      }

      this.onExchange?.({
        timestamp: new Date().toISOString(),
        method,
        url,
        status: res.status,
        ok: res.ok,
        durationMs,
        requestPayload: body,
        responsePayload: parsed,
        errorMessage: !res.ok ? parsed?.error || parsed?.message || res.statusText : undefined,
      });

      return {
        ok: res.ok,
        status: res.status,
        data: parsed as T,
        error: !res.ok ? parsed?.error || parsed?.message || `HTTP ${res.status}` : undefined,
      };
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - start);
      const msg = err?.message || 'Koneksi ke Backend API gagal.';
      this.onExchange?.({
        timestamp: new Date().toISOString(),
        method,
        url,
        status: 'NETWORK_ERROR',
        ok: false,
        durationMs,
        requestPayload: body,
        errorMessage: msg,
      });
      return { ok: false, status: 0, data: null, error: msg };
    }
  }

  async testConnection(): Promise<{ ok: boolean; message: string; periodCount?: number }> {
    const res = await this.requestJson<any>('GET', this.config.endpoints.listPeriods);
    if (!res.ok) {
      return { ok: false, message: res.error || 'Gagal terhubung ke server backend.' };
    }
    const list = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.periods)
      ? res.data.periods
      : [];
    return {
      ok: true,
      message: `Terhubung (${res.status}). Ditemukan ${list.length} periode di backend.`,
      periodCount: list.length,
    };
  }

  async fetchBackendPeriods(): Promise<{ ok: boolean; periods: MonthlyFinancialKPIs[]; error?: string }> {
    const res = await this.requestJson<any>('GET', this.config.endpoints.listPeriods);
    if (!res.ok || !res.data) {
      return { ok: false, periods: [], error: res.error || 'Gagal mengambil periode dari backend.' };
    }
    const list: MonthlyFinancialKPIs[] = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data.periods)
      ? res.data.periods
      : [];
    return {
      ok: true,
      periods: [...list].sort((a, b) => a.periodId.localeCompare(b.periodId)),
    };
  }

  async fetchBackendMasterCogs(): Promise<{ ok: boolean; masterCogs: MasterCogsItem[]; error?: string }> {
    const res = await this.requestJson<any>('GET', this.config.endpoints.getMasterCogs);
    if (!res.ok || !res.data) {
      return { ok: false, masterCogs: [], error: res.error || 'Gagal mengambil Master HPP dari backend.' };
    }
    const list: MasterCogsItem[] = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data.masterCogs)
      ? res.data.masterCogs
      : Array.isArray(res.data.items)
      ? res.data.items
      : [];
    return { ok: true, masterCogs: list };
  }

  async pushPeriodToBackend(
    period: MonthlyFinancialKPIs,
    overwrite = false
  ): Promise<{ ok: boolean; conflict?: boolean; error?: string }> {
    const res = await this.requestJson<any>('POST', this.config.endpoints.importPeriod, {
      period,
      overwrite,
    });
    if (res.status === 409) {
      return {
        ok: false,
        conflict: true,
        error: res.error || `Periode ${period.periodId} sudah ada di backend (409 DUPLICATE_PERIOD).`,
      };
    }
    return { ok: res.ok, error: res.error };
  }

  async deletePeriodFromBackend(periodId: string): Promise<{ ok: boolean; error?: string }> {
    const path = this.config.endpoints.deletePeriod.includes(':periodId')
      ? this.config.endpoints.deletePeriod.replace(':periodId', encodeURIComponent(periodId))
      : `${this.config.endpoints.deletePeriod.replace(/\/+$/, '')}/${encodeURIComponent(periodId)}`;
    const res = await this.requestJson<any>('DELETE', path);
    return { ok: res.ok, error: res.error };
  }

  async syncMasterCogsToBackend(
    items: MasterCogsItem[]
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await this.requestJson<any>('PUT', this.config.endpoints.syncMasterCogs, {
      items,
      updatedAt: new Date().toISOString(),
    });
    return { ok: res.ok, error: res.error };
  }

  async pushAllLocalToBackend(
    periods: MonthlyFinancialKPIs[],
    masterCogs: MasterCogsItem[]
  ): Promise<{ ok: boolean; syncedPeriods: number; error?: string }> {
    if (masterCogs.length > 0) {
      const mcRes = await this.syncMasterCogsToBackend(masterCogs);
      if (!mcRes.ok) {
        return { ok: false, syncedPeriods: 0, error: `Sync Master HPP gagal: ${mcRes.error}` };
      }
    }
    let syncedPeriods = 0;
    for (const p of periods) {
      const pRes = await this.pushPeriodToBackend(p, true);
      if (!pRes.ok) {
        return {
          ok: false,
          syncedPeriods,
          error: `Gagal sinkron periode ${p.periodId}: ${pRes.error}`,
        };
      }
      syncedPeriods++;
    }
    return { ok: true, syncedPeriods };
  }
}
