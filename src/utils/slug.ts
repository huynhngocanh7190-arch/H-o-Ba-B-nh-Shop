import {
  createSlug as sharedCreateSlug,
  findCategoryBySlug as sharedFindCategoryBySlug,
  findProductBySlug as sharedFindProductBySlug,
  getProductSlug as sharedGetProductSlug,
  normalizeSlugParam as sharedNormalizeSlugParam,
  slugifyCategory as sharedSlugifyCategory,
  toBasicVietnameseSlug as sharedToBasicVietnameseSlug,
  truncateSlugAtWordBoundary as sharedTruncateSlugAtWordBoundary,
} from '../../api/_lib/slug.js';

export function toBasicVietnameseSlug(text: string): string {
  return sharedToBasicVietnameseSlug(text);
}

export function truncateSlugAtWordBoundary(slug: string, maxLength: number): string {
  return sharedTruncateSlugAtWordBoundary(slug, maxLength);
}

export function createSlug(input: string, maxLength = 65): string {
  return sharedCreateSlug(input, maxLength);
}

export function normalizeSlugParam(rawSlug?: string | null): string {
  return sharedNormalizeSlugParam(rawSlug);
}

export function slugifyCategory(name: string): string {
  return sharedSlugifyCategory(name);
}

export function getProductSlug(product?: {
  slug?: string;
  canonicalSlug?: string;
  name?: string;
  sku?: string;
} | null): string {
  return sharedGetProductSlug(product);
}

export function findProductBySlug<
  T extends {
    slug: string;
    canonicalSlug?: string;
    name: string;
    sku: string;
    aliasSlugs?: string[];
    mergedSkus?: string[];
    groupOffers?: Array<{ originalSlug: string; name: string }>;
  },
>(products: T[], rawSlug?: string | null): T | null {
  return (sharedFindProductBySlug(products, rawSlug) as T | null) ?? null;
}

export function findCategoryBySlug<T extends { slug: string; name: string }>(
  categories: T[],
  rawSlug?: string | null,
): T | null {
  return (sharedFindCategoryBySlug(categories, rawSlug) as T | null) ?? null;
}
