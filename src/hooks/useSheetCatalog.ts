import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUTO_REFRESH_INTERVAL_MS,
  FALLBACK_LOCAL_CSV_URL,
  PUBLISHED_SHEET_CSV_URL,
} from '../data/affiliateCatalog';
import {
  CategorySummary,
  ProductItem,
  SheetParseDiagnostics,
  extractCategories,
  getSheetCsvCandidates,
  parseSheetCsvWithDiagnostics,
} from '../utils/sheetParser';

const STORAGE_KEY = 'haobabanh_custom_sheet_url';
const CATALOG_CACHE_KEY = 'haobabanh_catalog_cache_v3';
const CATALOG_CACHE_TTL_MS = 15 * 60 * 1000; // 15 phút

function runWhenIdle<T>(task: () => T, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    let cancelled = false;
    let idleId: number | null = null;
    let timeoutId: number | null = null;

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener('abort', handleAbort);
      }
    };

    const handleAbort = () => {
      cancelled = true;
      const win = window as Window & {
        cancelIdleCallback?: (id: number) => void;
      };
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    const execute = () => {
      if (cancelled) return;
      cleanup();
      try {
        resolve(task());
      } catch (err) {
        reject(err);
      }
    };

    if (signal) {
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    if (typeof window === 'undefined') {
      execute();
      return;
    }

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, options?: { timeout?: number }) => number;
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(execute, { timeout: 200 });
    } else {
      timeoutId = window.setTimeout(execute, 0);
    }
  });
}

interface CachedCatalogPayload {
  sheetUrl: string;
  timestamp: number;
  isLiveExternalSheet: boolean;
  products: ProductItem[];
}

function readCachedCatalog(sheetUrl: string): CachedCatalogPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedCatalogPayload>;
    if (
      !parsed ||
      parsed.sheetUrl !== sheetUrl ||
      typeof parsed.timestamp !== 'number' ||
      !Array.isArray(parsed.products) ||
      parsed.products.length === 0
    ) {
      return null;
    }
    if (Date.now() - parsed.timestamp > CATALOG_CACHE_TTL_MS) {
      return null;
    }
    return {
      sheetUrl: parsed.sheetUrl,
      timestamp: parsed.timestamp,
      isLiveExternalSheet: Boolean(parsed.isLiveExternalSheet),
      products: parsed.products,
    };
  } catch {
    return null;
  }
}

function writeCachedCatalog(
  sheetUrl: string,
  products: ProductItem[],
  isLiveExternalSheet: boolean,
): void {
  if (typeof window === 'undefined' || products.length === 0) return;
  try {
    const payload: CachedCatalogPayload = {
      sheetUrl,
      timestamp: Date.now(),
      isLiveExternalSheet,
      products,
    };
    window.localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore QuotaExceededError or restricted storage gracefully
  }
}

function isDebugDataEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug_data') === '1') return true;
  } catch {
    // Ignore malformed query
  }
  try {
    return window.localStorage.getItem('haobabanh_debug_data') === '1';
  } catch {
    return false;
  }
}

interface CatalogDiagnosticSnapshot {
  source: string;
  fetchedUrl: string;
  syncedAt: string;
  diagnostics: SheetParseDiagnostics;
}

declare global {
  interface Window {
    __HAOBABANH_DATA_DIAGNOSTICS__?: CatalogDiagnosticSnapshot;
    printHaobabanhDataDiagnostics?: () => void;
  }
}

function logDiagnosticsToConsole(snapshot: CatalogDiagnosticSnapshot): void {
  const { diagnostics, source, fetchedUrl, syncedAt } = snapshot;
  console.groupCollapsed(
    `[Hào Ba Bánh • Debug Data] Hiển thị ${diagnostics.tong_dong_hien_thi_tren_web}/${diagnostics.tong_dong_CSV_tai_ve} dòng CSV (loại: ${diagnostics.so_dong_bi_loai})`,
  );
  console.log('Nguồn dữ liệu:', source);
  console.log('URL đã tải (cache: no-store):', fetchedUrl);
  console.log('Thời điểm đồng bộ:', syncedAt);
  console.log('tổng_dòng_CSV_tải_về:', diagnostics.tong_dong_CSV_tai_ve);
  console.log('tổng_dòng_hiển_thị_trên_web:', diagnostics.tong_dong_hien_thi_tren_web);
  console.log('số_dòng_bị_loại_theo_từng_lý_do:', {
    'thiếu tên': diagnostics.so_dong_bi_loai_theo_ly_do.thieu_ten,
    'thiếu giá': diagnostics.so_dong_bi_loai_theo_ly_do.thieu_gia,
    'thiếu link': diagnostics.so_dong_bi_loai_theo_ly_do.thieu_link,
    'thiếu ảnh': diagnostics.so_dong_bi_loai_theo_ly_do.thieu_anh,
    'trùng slug (bị loại)': diagnostics.so_dong_bi_loai_theo_ly_do.trung_slug,
    'lọc trùng ≠ 1': diagnostics.so_dong_bi_loai_theo_ly_do.loc_trung_khac_1,
    'trùng URL trong cùng danh mục': diagnostics.so_dong_bi_loai_theo_ly_do.trung_url,
    'gộp theo Group ID': diagnostics.so_dong_bi_loai_theo_ly_do.gop_nhom_group_id,
    'bộ lọc khác': diagnostics.so_dong_bi_loai_theo_ly_do.bo_loc_khac,
  });
  console.log('Cảnh báo dữ liệu trống & xử lý trùng slug (KHÔNG bị loại):', diagnostics.canh_bao_du_lieu_trong);
  console.log('Cột tiêu đề đã nhận diện:', diagnostics.cot_da_nhan_dien);
  if (diagnostics.toi_da_20_dong_dau_bi_loai.length > 0) {
    console.log('Tối đa 20 dòng đầu bị loại:');
    console.table(
      diagnostics.toi_da_20_dong_dau_bi_loai.map((item) => ({
        'Dòng Sheet': item.dong_trong_sheet,
        'Tên Sản Phẩm': item.ten_san_pham,
        'Lý do cụ thể': item.ly_do,
      })),
    );
  } else {
    console.log('Tối đa 20 dòng đầu bị loại: Không có dòng nào bị loại.');
  }
  console.groupEnd();
}

function recordCatalogDiagnostics(
  source: string,
  fetchedUrl: string,
  diagnostics: SheetParseDiagnostics,
): void {
  if (typeof window === 'undefined') return;
  const snapshot: CatalogDiagnosticSnapshot = {
    source,
    fetchedUrl,
    syncedAt: new Date().toISOString(),
    diagnostics,
  };
  window.__HAOBABANH_DATA_DIAGNOSTICS__ = snapshot;
  window.printHaobabanhDataDiagnostics = () => logDiagnosticsToConsole(snapshot);
  if (isDebugDataEnabled()) {
    logDiagnosticsToConsole(snapshot);
  }
}

function readInitialCustomSheetUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('sheet')?.trim();
    if (fromQuery) return fromQuery;
  } catch {
    // Ignore malformed query
  }
  try {
    return window.localStorage.getItem(STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

const CSV_CACHE_BUCKET_MS = 300_000; // Tự làm mới mỗi 5 phút

function appendCacheBuster(url: string, forceFresh = false): string {
  if (!url) return url;
  const cacheToken = forceFresh
    ? String(Date.now())
    : String(Math.floor(Date.now() / CSV_CACHE_BUCKET_MS));
  if (url.startsWith('/')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}t=${cacheToken}`;
  }
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('t', cacheToken);
    return parsed.toString();
  } catch {
    return url;
  }
}

export interface UseSheetCatalogResult {
  products: ProductItem[];
  categories: CategorySummary[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  isFallback: boolean;
  isLiveExternalSheet: boolean;
  configuredSheetUrl: string;
  lastSyncedAt: Date | null;
  refresh: () => Promise<void>;
  applyCustomSheetUrl: (url: string) => void;
  resetCustomSheetUrl: () => void;
}

export function useSheetCatalog(): UseSheetCatalogResult {
  const [customSheetUrl, setCustomSheetUrl] = useState<string>(readInitialCustomSheetUrl);
  const configuredSheetUrl = customSheetUrl || PUBLISHED_SHEET_CSV_URL.trim();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState<boolean>(false);
  const [hasServerSheet, setHasServerSheet] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const isLiveExternalSheet = Boolean(configuredSheetUrl) || hasServerSheet;
  const lastFetchTimeRef = useRef<number>(0);

  const fetchCsvText = useCallback(
    async (
      url: string,
      signal?: AbortSignal,
      forceFresh = false,
    ): Promise<{ text: string; fetchedUrl: string }> => {
      // Dùng tham số ?t=Math.floor(Date.now()/300000) kết hợp cache: 'no-store' để cập nhật dữ liệu mới mỗi 5 phút
      const fetchedUrl = appendCacheBuster(url, forceFresh);
      const response = await fetch(fetchedUrl, {
        cache: 'no-store',
        signal,
      });

      if (response.status === 204) {
        throw new Error('NO_SERVER_CONFIG');
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const text = await response.text();
      const trimmedLower = text.trimStart().slice(0, 120).toLowerCase();
      if (trimmedLower.startsWith('<!doctype') || trimmedLower.startsWith('<html')) {
        throw new Error('NOT_PUBLIC_CSV');
      }
      return { text, fetchedUrl };
    },
    [],
  );

  const tryFetchLiveSheet = useCallback(
    async (
      rawSheetUrl: string,
      signal?: AbortSignal,
      forceFresh = false,
    ): Promise<ProductItem[] | null> => {
      // 1. Ưu tiên gọi qua proxy /api/sheet trên Vercel (không bị CORS, không cache)
      const proxyUrl = rawSheetUrl
        ? `/api/sheet?url=${encodeURIComponent(rawSheetUrl)}`
        : '/api/sheet';

      try {
        const { text: proxyCsv, fetchedUrl } = await fetchCsvText(proxyUrl, signal, forceFresh);
        const { products: parsed, diagnostics } = await runWhenIdle(
          () => parseSheetCsvWithDiagnostics(proxyCsv),
          signal,
        );
        if (parsed.length > 0) {
          setHasServerSheet(true);
          recordCatalogDiagnostics('api_sheet_proxy', fetchedUrl, diagnostics);
          return parsed;
        }
      } catch (err) {
        if (signal?.aborted) throw err;
        // Nếu server không có env SHEET_URL (204) và client cũng không cấu hình -> trả về null để dùng file cục bộ
        if (!rawSheetUrl && err instanceof Error && err.message === 'NO_SERVER_CONFIG') {
          setHasServerSheet(false);
          return null;
        }
      }

      if (!rawSheetUrl) {
        return null;
      }

      // 2. Fallback gọi trực tiếp các endpoint CSV của Google Sheets (trên static site / AI Studio)
      const candidates = getSheetCsvCandidates(rawSheetUrl);
      let lastError: Error | null = null;

      for (const candidate of candidates) {
        try {
          const { text: csvText, fetchedUrl } = await fetchCsvText(candidate, signal, forceFresh);
          const { products: parsed, diagnostics } = await runWhenIdle(
            () => parseSheetCsvWithDiagnostics(csvText),
            signal,
          );
          if (parsed.length > 0) {
            recordCatalogDiagnostics('google_sheets_direct', fetchedUrl, diagnostics);
            return parsed;
          }
          lastError = new Error('EMPTY_SHEET');
        } catch (err) {
          if (signal?.aborted) throw err;
          lastError = err instanceof Error ? err : new Error('FETCH_FAILED');
        }
      }

      throw lastError || new Error('FETCH_FAILED');
    },
    [fetchCsvText],
  );

  const loadCatalog = useCallback(
    async (isBackgroundRefresh = false, signal?: AbortSignal, forceFresh = false) => {
      if (isBackgroundRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const liveProducts = await tryFetchLiveSheet(configuredSheetUrl, signal, forceFresh);
        if (liveProducts && liveProducts.length > 0) {
          setProducts(liveProducts);
          setIsFallback(false);
          setLastSyncedAt(new Date());
          lastFetchTimeRef.current = Date.now();
          void runWhenIdle(() => writeCachedCatalog(configuredSheetUrl, liveProducts, true));
          return;
        }

        // Không cấu hình Google Sheets trực tuyến -> tải file CSV đính kèm sẵn
        const { text: localCsv, fetchedUrl } = await fetchCsvText(FALLBACK_LOCAL_CSV_URL, signal);
        const { products: localParsed, diagnostics } = await runWhenIdle(
          () => parseSheetCsvWithDiagnostics(localCsv),
          signal,
        );
        recordCatalogDiagnostics('local_csv', fetchedUrl, diagnostics);
        setProducts(localParsed);
        setIsFallback(false);
        setLastSyncedAt(new Date());
        lastFetchTimeRef.current = Date.now();
        void runWhenIdle(() => writeCachedCatalog(configuredSheetUrl, localParsed, false));
      } catch (err) {
        if (signal?.aborted) return;

        const message =
          err instanceof Error && err.message === 'NOT_PUBLIC_CSV'
            ? 'Link Google Sheets chưa được bật chia sẻ công khai hoặc xuất bản lên web.'
            : err instanceof Error && err.message === 'EMPTY_SHEET'
              ? 'Không tìm thấy sản phẩm hợp lệ trong Google Sheets.'
              : 'Không thể tải dữ liệu trực tiếp từ Google Sheets.';

        try {
          const { text: fallbackText, fetchedUrl } = await fetchCsvText(
            FALLBACK_LOCAL_CSV_URL,
            signal,
          );
          const { products: fallbackParsed, diagnostics } = await runWhenIdle(
            () => parseSheetCsvWithDiagnostics(fallbackText),
            signal,
          );
          recordCatalogDiagnostics('fallback_local_csv', fetchedUrl, diagnostics);
          setProducts(fallbackParsed);
          setIsFallback(true);
          setError(`${message} Đang hiển thị dữ liệu dự phòng có sẵn.`);
          setLastSyncedAt(new Date());
        } catch {
          setError(message);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [configuredSheetUrl, fetchCsvText, tryFetchLiveSheet],
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    let idleId: number | null = null;
    let timeoutId: number | null = null;

    const startSync = () => {
      if (cancelled || controller.signal.aborted) return;
      // Chỉ đọc & parse cache localStorage khi trình duyệt rảnh để không chặn luồng chính lúc vừa mount
      const cached = readCachedCatalog(configuredSheetUrl);
      if (cached && cached.products.length > 0) {
        setProducts(cached.products);
        setHasServerSheet(cached.isLiveExternalSheet);
        setLastSyncedAt(new Date(cached.timestamp));
        setLoading(false);
        lastFetchTimeRef.current = cached.timestamp;
        return;
      }
      void loadCatalog(false, controller.signal);
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(startSync, { timeout: 250 });
    } else {
      timeoutId = window.setTimeout(startSync, 50);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [configuredSheetUrl, loadCatalog]);

  useEffect(() => {
    if (!isLiveExternalSheet) return;

    const timer = window.setInterval(() => {
      void loadCatalog(true);
    }, AUTO_REFRESH_INTERVAL_MS);

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastFetchTimeRef.current > 15_000
      ) {
        void loadCatalog(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLiveExternalSheet, loadCatalog]);

  const applyCustomSheetUrl = useCallback((rawUrl: string) => {
    const trimmed = rawUrl.trim();
    try {
      if (trimmed) {
        window.localStorage.setItem(STORAGE_KEY, trimmed);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage failures inside restricted iframes
    }
    setCustomSheetUrl(trimmed);
  }, []);

  const resetCustomSheetUrl = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
    setCustomSheetUrl('');
  }, []);

  const refresh = useCallback(async () => {
    await loadCatalog(true, undefined, true);
  }, [loadCatalog]);

  const categories = useMemo(() => extractCategories(products), [products]);

  return {
    products,
    categories,
    loading,
    refreshing,
    error,
    isFallback,
    isLiveExternalSheet,
    configuredSheetUrl,
    lastSyncedAt,
    refresh,
    applyCustomSheetUrl,
    resetCustomSheetUrl,
  };
}
