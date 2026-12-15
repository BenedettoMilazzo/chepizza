import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, firstValueFrom, map, of } from 'rxjs';
import { DOCUMENT } from '@angular/common';
import { ApiService } from './api.service';
import { environment } from '../../environments/environment';

export type AppLang = 'it' | 'en';

type Dict = Record<string, string>;

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly document = inject(DOCUMENT);

  private static readonly STORAGE_KEY = 'che_pizza_lang';
  private readonly dicts: Partial<Record<AppLang, Dict>> = {};
  private readonly memoryCache = new Map<string, string>();

  private readonly langSubject = new BehaviorSubject<AppLang>(this.readInitial());
  readonly lang$ = this.langSubject.asObservable();

  constructor() {
    void this.ensureDict(this.langSubject.value);
    this.applyDocumentLang(this.langSubject.value);
  }

  get lang(): AppLang {
    return this.langSubject.value;
  }

  t(key: string, fallback?: string): string {
    const dict = this.dicts[this.lang];
    if (dict && dict[key]) {
      return dict[key];
    }
    const it = this.dicts['it'];
    if (it && it[key]) {
      return it[key];
    }
    return fallback ?? key;
  }

  async setLang(lang: AppLang): Promise<void> {
    if (lang !== 'it' && lang !== 'en') {
      return;
    }
    await this.ensureDict(lang);
    this.langSubject.next(lang);
    try {
      localStorage.setItem(LanguageService.STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
    this.applyDocumentLang(lang);
  }

  /**
   * Translate dynamic Italian strings to the active language (cached).
   * Returns originals when lang is IT or API fails.
   */
  translateTexts(texts: string[]): Observable<string[]> {
    const lang = this.lang;
    if (lang === 'it' || !texts.length) {
      return of([...texts]);
    }
    const out: string[] = new Array(texts.length);
    const missing: string[] = [];
    const missingIdx: number[] = [];
    texts.forEach((t, i) => {
      const key = `${lang}|${t}`;
      if (this.memoryCache.has(key)) {
        out[i] = this.memoryCache.get(key)!;
      } else if (!t?.trim()) {
        out[i] = t || '';
      } else {
        missing.push(t);
        missingIdx.push(i);
      }
    });
    if (!missing.length) {
      return of(out);
    }
    return this.api
      .post<{ translations: string[] }>('/translate', {
        target: lang,
        source: 'it',
        texts: missing,
      })
      .pipe(
        map((r) => {
          const translations = r.data?.translations || missing;
          missingIdx.forEach((i, j) => {
            const translated = translations[j] ?? missing[j];
            out[i] = translated;
            this.memoryCache.set(`${lang}|${missing[j]}`, translated);
          });
          return out;
        }),
        catchError(() => {
          missingIdx.forEach((i, j) => {
            out[i] = missing[j];
          });
          return of(out);
        })
      );
  }

  async translateTextsAsync(texts: string[]): Promise<string[]> {
    return firstValueFrom(this.translateTexts(texts));
  }

  private readInitial(): AppLang {
    try {
      const stored = localStorage.getItem(LanguageService.STORAGE_KEY);
      if (stored === 'en' || stored === 'it') {
        return stored;
      }
    } catch {
      /* ignore */
    }
    return 'it';
  }

  private applyDocumentLang(lang: AppLang): void {
    this.document.documentElement.lang = lang;
  }

  private async ensureDict(lang: AppLang): Promise<void> {
    const existing = this.dicts[lang];
    if (existing && Object.keys(existing).length > 0) {
      return;
    }
    try {
      const base = environment.production ? '' : '';
      const dict = await firstValueFrom(
        this.http.get<Dict>(`${base}/assets/i18n/${lang}.json`)
      );
      this.dicts[lang] = dict && Object.keys(dict).length ? dict : existing || {};
    } catch {
      if (!this.dicts[lang]) {
        this.dicts[lang] = {};
      }
    }
  }
}
