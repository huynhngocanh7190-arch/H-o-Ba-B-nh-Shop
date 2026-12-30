import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BLOG_POSTS,
  BLOG_SHEET_CSV_URL,
  BlogPost,
  PUBLISHED_BLOG_SHEET_URLS,
  filterPublishedBlogPosts,
  mergeBlogPosts,
  parseBlogSheetCsv,
} from '../data/blogPosts';
import { getSheetCsvCandidates } from '../utils/sheetParser';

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
      if (signal) signal.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cancelled = true;
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      cleanup();
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const exec = () => {
      if (cancelled) return;
      cleanup();
      try {
        resolve(task());
      } catch (err) {
        reject(err);
      }
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    if (typeof window === 'undefined') {
      exec();
      return;
    }
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(exec, { timeout: 200 });
    } else {
      timeoutId = window.setTimeout(exec, 0);
    }
  });
}

function appendCacheBuster(url: string): string {
  if (!url) return url;
  if (url.startsWith('/')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}_ts=${Date.now()}`;
  }
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('_ts', String(Date.now()));
    return parsed.toString();
  } catch {
    return url;
  }
}

async function fetchCsv(url: string, signal?: AbortSignal): Promise<string> {
  const isSameOrigin = url.startsWith('/');
  const resp = await fetch(
    appendCacheBuster(url),
    isSameOrigin ? { cache: 'no-store', signal } : { signal },
  );
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  if (
    contentType.includes('javascript') ||
    contentType.includes('ecmascript') ||
    contentType.includes('text/html')
  ) {
    throw new Error('NOT_CSV');
  }
  const text = await resp.text();
  const head = text.trimStart().slice(0, 120).toLowerCase();
  if (
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.startsWith('function ') ||
    head.startsWith('import ') ||
    head.startsWith('export ')
  ) {
    throw new Error('NOT_CSV');
  }
  return text;
}

export interface UseBlogPostsResult {
  posts: BlogPost[];
  allPosts: BlogPost[];
  loading: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
}

export function useBlogPosts(enabled = true): UseBlogPostsResult {
  const [allPosts, setAllPosts] = useState<BlogPost[]>(BLOG_POSTS);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const lastFetchTimeRef = useRef<number>(0);

  const loadPosts = useCallback(async (isBackground = false, signal?: AbortSignal) => {
    if (isBackground) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      let sheetPosts: BlogPost[] = [];

      // 1. Thử tải qua proxy /api/sheet (khi chạy trên Vercel) cho từng link Google Sheets trực tuyến
      for (const sheetUrl of PUBLISHED_BLOG_SHEET_URLS) {
        if (sheetPosts.length > 0 || signal?.aborted) break;
        try {
          const proxyCsv = await fetchCsv(
            `/api/sheet?url=${encodeURIComponent(sheetUrl)}`,
            signal,
          );
          const parsed = await runWhenIdle(() => parseBlogSheetCsv(proxyCsv), signal);
          if (parsed.length > 0) {
            sheetPosts = parsed;
            break;
          }
        } catch {
          if (signal?.aborted) return;
        }
      }

      // 2. Nếu /api/sheet không khả dụng (như môi trường preview Vite) -> tải trực tiếp từ Google Sheets (gviz + pub?output=csv)
      if (sheetPosts.length === 0) {
        const directCandidates = Array.from(
          new Set(PUBLISHED_BLOG_SHEET_URLS.flatMap((url) => getSheetCsvCandidates(url))),
        );
        for (const candidate of directCandidates) {
          if (signal?.aborted) return;
          try {
            const directCsv = await fetchCsv(candidate, signal);
            const parsed = await runWhenIdle(() => parseBlogSheetCsv(directCsv), signal);
            if (parsed.length > 0) {
              sheetPosts = parsed;
              break;
            }
          } catch {
            if (signal?.aborted) return;
          }
        }
      }

      // 3. Dự phòng cuối cùng: đọc file CSV cục bộ khi mất kết nối tới Google Sheets
      if (sheetPosts.length === 0) {
        const localCsv = await fetchCsv(BLOG_SHEET_CSV_URL, signal);
        sheetPosts = await runWhenIdle(() => parseBlogSheetCsv(localCsv), signal);
      }

      if (!signal?.aborted) {
        lastFetchTimeRef.current = Date.now();
        setAllPosts(mergeBlogPosts(sheetPosts, BLOG_POSTS));
      }
    } catch {
      if (!signal?.aborted) {
        setAllPosts(BLOG_POSTS);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (lastFetchTimeRef.current > 0 && Date.now() - lastFetchTimeRef.current < 300_000) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    let timeoutId: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      timeoutId = window.setTimeout(() => {
        if (!controller.signal.aborted) {
          void loadPosts(false, controller.signal);
        }
      }, 0);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [enabled, loadPosts]);

  // Tự động đồng bộ lại khi người dùng quay lại tab trình duyệt (giãn cách tối thiểu 30 giây)
  useEffect(() => {
    if (!enabled) return;
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetchTimeRef.current > 30_000) {
        void loadPosts(true);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [enabled, loadPosts]);

  const refresh = useCallback(async () => {
    await loadPosts(true);
  }, [loadPosts]);

  const publishedPosts = useMemo(() => filterPublishedBlogPosts(allPosts), [allPosts]);

  return {
    posts: publishedPosts,
    allPosts,
    loading,
    refreshing,
    refresh,
  };
}
