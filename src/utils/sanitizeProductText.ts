import {
  DEFAULT_PRODUCT_DESCRIPTION_FALLBACK as SHARED_DEFAULT_FALLBACK,
  sanitizeProductText as sharedSanitizeProductText,
} from '../../api/_lib/sanitizeProductText.js';

export type ProductTextField = 'title' | 'description';

export interface SanitizeProductTextOptions {
  field?: ProductTextField;
  useFallbackIfEmpty?: boolean;
  minDescriptionLength?: number;
}

export const DEFAULT_PRODUCT_DESCRIPTION_FALLBACK: string = SHARED_DEFAULT_FALLBACK;

/**
 * Làm sạch văn bản hiển thị cho "Tên Sản Phẩm" hoặc "Mô tả".
 * Dùng chung 1 bộ quy tắc giữa Frontend (React) và SSR/API.
 */
export function sanitizeProductText(
  rawText: string | null | undefined,
  options: SanitizeProductTextOptions = {},
): string {
  return sharedSanitizeProductText(rawText, options);
}
