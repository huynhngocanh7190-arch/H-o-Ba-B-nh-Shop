import { useCallback, useEffect, useState } from 'react';
import {
  BLOG_POSTS,
  BLOG_SHEET_CSV_URL,
  BlogPost,
  PUBLISHED_BLOG_SHEET_CSV_URL,
  mergeBlogPosts,
  parseBlogSheetCsv,
} from '../data/blogPosts';
import { getSheetCsvCandidates } from '../utils/sheetParser';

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
  const text = await resp.text();
  const head = text.trimStart().slice(0, 120).toLowerCase();
  if (head.startsWith('<!doctype') || head.startsWith('<html')) {
    throw new Error('NOT_CSV');
  }
  return text;
}

export interface UseBlogPostsResult {
  posts: BlogPost[];
  loading: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
}

export function useBlogPosts(): UseBlogPostsResult {
  const [posts, setPosts] = useState<BlogPost[]>(BLOG_POSTS);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const loadPosts = useCallback(async (isBackground = false, signal?: AbortSignal) => {
    if (isBackground) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      let sheetPosts: BlogPost[] = [];

      // 1. Nếu có cấu hình link Google Sheets riêng cho Blog (VITE_BLOG_SHEET_URL)
      if (PUBLISHED_BLOG_SHEET_CSV_URL) {
        try {
          const proxyCsv = await fetchCsv(
            `/api/sheet?url=${encodeURIComponent(PUBLISHED_BLOG_SHEET_CSV_URL)}`,
            signal,
          );
          sheetPosts = parseBlogSheetCsv(proxyCsv);
        } catch (err) {
          if (signal?.aborted) return;
          const candidates = getSheetCsvCandidates(PUBLISHED_BLOG_SHEET_CSV_URL);
          for (const candidate of candidates) {
            try {
              const directCsv = await fetchCsv(candidate, signal);
              const parsed = parseBlogSheetCsv(directCsv);
              if (parsed.length > 0) {
                sheetPosts = parsed;
                break;
              }
            } catch (directErr) {
              if (signal?.aborted) return;
            }
          }
        }
      }

      // 2. Tải trực tiếp từ trang sheet Blog đã xuất bản đính kèm sẵn (/assets/aistudio/Blog_4ef867a1)
      if (sheetPosts.length === 0) {
        const localCsv = await fetchCsv(BLOG_SHEET_CSV_URL, signal);
        sheetPosts = parseBlogSheetCsv(localCsv);
      }

      if (!signal?.aborted) {
        setPosts(mergeBlogPosts(sheetPosts, BLOG_POSTS));
      }
    } catch {
      if (!signal?.aborted) {
        setPosts(BLOG_POSTS);
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadPosts(false, controller.signal);
    return () => controller.abort();
  }, [loadPosts]);

  const refresh = useCallback(async () => {
    await loadPosts(true);
  }, [loadPosts]);

  return {
    posts,
    loading,
    refreshing,
    refresh,
  };
}
