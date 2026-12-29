// core/api/service/publication/journal-service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../../enviornments/enviornment';

export interface JournalArticle {
  id: number;
  journal: number;
  title: string;
  title_bn?: string;
  authors: string;
  authors_list: string[];
  author_affiliations?: string;
  abstract: string;
  abstract_bn?: string;
  keywords: string;
  keywords_list: string[];
  date_submission?: string;
  date_acceptance?: string;
  date_publication?: string;
  doi?: string;
  order_in_journal: number;
  start_page?: number;
  language: 'en' | 'bn' | 'both';
  created_at: string;
  updated_at: string;
}

export interface Journal {
  id: number;
  title: string;
  volume: string;
  year: number;
  issue: string;
  editor: string;
  issn: string;
  doi_url: string;
  description: string;
  pages: number;
  file_size_mb: string;
  pdf_file: string;
  preview_image: string | null;
  is_published: boolean;
  created_at: string;
  article_count: number;
  articles?: JournalArticle[];
}

export interface FilterParams {
  search?: string;
  year_from?: number;
  year_to?: number;
  years?: string;
  volumes?: string;
  stats?: boolean;
  categories?: boolean;
  all?: boolean;
  created_after?: string;
  created_before?: string;
  page?: number;
  page_size?: number;
  sort_by?: string;
  order?: 'asc' | 'desc';
}

export interface FilterResponse {
  code: number;
  message: string;
  data: Journal[];
  pagination?: {
    current_page: number;
    total_pages: number;
    total_items: number;
    has_next: boolean;
    has_previous: boolean;
    page_size: number;
    start_index: number;
    end_index: number;
  };
  filters_applied?: Record<string, any>;
  sorting?: {
    field: string;
    order: string;
  };
  summary?: {
    total_found: number;
    query_time: string;
    search_performed: boolean;
  };
}

/**
 * Builds a unique, human-readable URL slug per journal, e.g. "volume-16-issue-1-2-2025".
 * If two journals would share a slug, the later ones get "-<id>" appended.
 */
export function buildJournalSlugs(journals: Journal[]): Map<number, string> {
  const clean = (v: string) => (v || '').toLowerCase().replace(/\b(nill?|none|null)\b/g, ' ').replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const slugs = new Map<number, string>();
  const used = new Set<string>();
  for (const j of [...journals].sort((a, b) => a.id - b.id)) {
    const vol = clean(j.volume);
    const parts = [/^\d+$/.test(vol) ? 'volume-' + vol : vol, clean(j.issue), String(j.year)];
    // avoid repeating the year when the issue label already contains it
    let base = parts.filter(Boolean).join('-').replace(/-(\d{4})-\1$/, '-$1') || 'journal-' + j.id;
    let slug = base;
    if (used.has(slug)) slug = `${base}-${j.id}`;
    used.add(slug);
    slugs.set(j.id, slug);
  }
  return slugs;
}

/**
 * URL of an article's own page: "/publications/article/267/perceived-barriers-...".
 * The id keeps it unique; the title makes it readable. Bangla titles keep their letters.
 */
export function articleLink(article: { id: number; title?: string; title_bn?: string }): (string | number)[] {
  const words = (article.title || article.title_bn || '').toLowerCase()
    .replace(/['’]/g, '').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  let slug = '';
  for (const w of words) {
    if (slug && slug.length + w.length >= 80) break;
    slug += (slug ? '-' : '') + w;
  }
  return slug ? ['/publications/article', article.id, slug] : ['/publications/article', article.id];
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private baseUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  // Get all journals (lightweight, no articles)
  getAllJournals(): Observable<{ message: string; code: number; data: Journal[] }> {
    const url = `${this.baseUrl}/api/journals/get-all-journals`;
    return this.http.get<{ message: string; code: number; data: Journal[] }>(url);
  }

  // Get full journal detail with nested articles
  getJournalDetail(journalId: number): Observable<{ message: string; code: number; data: Journal }> {
    const url = `${this.baseUrl}/api/journals/detail/${journalId}/`;
    return this.http.get<{ message: string; code: number; data: Journal }>(url);
  }

  // Get articles for a specific journal
  getJournalArticles(journalId: number): Observable<{ message: string; code: number; data: JournalArticle[]; journal: any }> {
    const url = `${this.baseUrl}/api/journals/${journalId}/articles/`;
    return this.http.get<{ message: string; code: number; data: JournalArticle[]; journal: any }>(url);
  }

  // Get a specific article by ID
  getArticleDetail(articleId: number): Observable<{ message: string; code: number; data: JournalArticle; journal: any }> {
    const url = `${this.baseUrl}/api/journals/articles/detail/${articleId}/`;
    return this.http.get<{ message: string; code: number; data: JournalArticle; journal: any }>(url);
  }

  // Filter journals with parameters
  filterJournals(params: FilterParams): Observable<FilterResponse> {
    let httpParams = new HttpParams();

    Object.keys(params).forEach(key => {
      const value = params[key as keyof FilterParams];
      if (value !== undefined && value !== null) {
        httpParams = httpParams.set(key, value.toString());
      }
    });

    const url = `${this.baseUrl}/api/journals/filter/`;
    return this.http.get<FilterResponse>(url, { params: httpParams });
  }

  // Search journals by keyword
  searchJournals(query: string): Observable<FilterResponse> {
    const url = `${this.baseUrl}/api/journals/filter/`;
    return this.http.get<FilterResponse>(url, { params: { search: query } });
  }
}
