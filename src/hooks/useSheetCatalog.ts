import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUTO_REFRESH_INTERVAL_MS,
  FALLBACK_LOCAL_CSV_URL,
  PUBLISHED_SHEET_CSV_URL,
} from '../data/affiliateCatalog';
import {
  CategorySummary,
  ProductItem,
  extractCategories,
  getSheetCsvCandidates,
  parseSheetCsv,
} from '../utils/sheetParser';

const STORAGE_KEY = 'haobabanh_custom_sheet_url';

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
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState<boolean>(false);
  const [hasServerSheet, setHasServerSheet] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const configuredSheetUrl = customSheetUrl || PUBLISHED_SHEET_CSV_URL.trim();
  const isLiveExternalSheet = Boolean(configuredSheetUrl) || hasServerSheet;
  const lastFetchTimeRef = useRef<number>(0);

  const fetchCsvText = useCallback(
    async (url: string, signal?: AbortSignal, forceFresh = false): Promise<string> => {
      // Dùng tham số ?t=... (mỗi 5 phút) kết hợp cache: 'no-store' để cập nhật giá sớm nhất từ Google Sheets
      const response = await fetch(appendCacheBuster(url, forceFresh), {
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
      return text;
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
        const proxyCsv = await fetchCsvText(proxyUrl, signal, forceFresh);
        const parsed = parseSheetCsv(proxyCsv);
        if (parsed.length > 0) {
          setHasServerSheet(true);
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
          const csvText = await fetchCsvText(candidate, signal, forceFresh);
          const parsed = parseSheetCsv(csvText);
          if (parsed.length > 0) {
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
          return;
        }

        // Không cấu hình Google Sheets trực tuyến -> tải file CSV đính kèm sẵn
        const localCsv = await fetchCsvText(FALLBACK_LOCAL_CSV_URL, signal);
        const localParsed = parseSheetCsv(localCsv);
        setProducts(localParsed);
        setIsFallback(false);
        setLastSyncedAt(new Date());
        lastFetchTimeRef.current = Date.now();
      } catch (err) {
        if (signal?.aborted) return;

        const message =
          err instanceof Error && err.message === 'NOT_PUBLIC_CSV'
            ? 'Link Google Sheets chưa được bật chia sẻ công khai hoặc xuất bản lên web.'
            : err instanceof Error && err.message === 'EMPTY_SHEET'
              ? 'Không tìm thấy sản phẩm hợp lệ trong Google Sheets.'
              : 'Không thể tải dữ liệu trực tiếp từ Google Sheets.';

        try {
          const fallbackText = await fetchCsvText(FALLBACK_LOCAL_CSV_URL, signal);
          const fallbackParsed = parseSheetCsv(fallbackText);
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
    void loadCatalog(false, controller.signal);
    return () => controller.abort();
  }, [loadCatalog]);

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
