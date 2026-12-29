import { apiBaseUrl } from "@/utils/api-base";

export interface SearchItem {
  id: string;
  title: string;
  subtitle?: string | null;
  excerpt?: string | null;
  href: string;
  image_url?: string | null;
  date?: string | null;
}

export interface SearchResponse {
  query: string;
  articles: SearchItem[];
  solutions: SearchItem[];
  events: SearchItem[];
  contacts: SearchItem[];
}

export async function fetchGlobalSearch(
  query: string,
  locale: "ru" | "en",
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const qs = new URLSearchParams({ q: query, locale });
  const res = await fetch(`${apiBaseUrl()}/api/v1/search?${qs.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error("Search request failed");
  }
  return (await res.json()) as SearchResponse;
}
