import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RestaurantSettingsService } from './restaurant-settings.service';

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, opts: { action: string }) => Promise<string>;
    };
  }
}

@Injectable({ providedIn: 'root' })
export class RecaptchaService {
  private siteKey: string | null = null;
  private enabled = false;
  private scriptLoading: Promise<void> | null = null;
  private configLoaded = false;

  constructor(private readonly settings: RestaurantSettingsService) {}

  async ensureConfigured(): Promise<void> {
    if (this.configLoaded) {
      return;
    }
    try {
      const payload = await firstValueFrom(this.settings.get());
      const google = ((payload.settings as Record<string, unknown>)['google'] || {}) as Record<
        string,
        unknown
      >;
      const key = String(google['recaptcha_site'] || '').trim();
      const version = String(google['recaptcha_version'] || 'v3');
      this.siteKey = key || null;
      this.enabled = !!key && version === 'v3';
    } catch {
      this.enabled = false;
      this.siteKey = null;
    }
    this.configLoaded = true;
  }

  isEnabled(): boolean {
    return this.enabled && !!this.siteKey;
  }

  /** Returns token or null when reCAPTCHA is not configured. */
  async execute(action: string): Promise<string | null> {
    await this.ensureConfigured();
    if (!this.enabled || !this.siteKey) {
      return null;
    }
    await this.loadScript(this.siteKey);
    const key = this.siteKey;
    return new Promise((resolve, reject) => {
      const g = window.grecaptcha;
      if (!g) {
        reject(new Error('reCAPTCHA non caricato'));
        return;
      }
      g.ready(() => {
        g.execute(key, { action })
          .then((token) => resolve(token))
          .catch(reject);
      });
    });
  }

  private loadScript(siteKey: string): Promise<void> {
    if (window.grecaptcha) {
      return Promise.resolve();
    }
    if (this.scriptLoading) {
      return this.scriptLoading;
    }
    this.scriptLoading = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-recaptcha="v3"]');
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () => reject(new Error('reCAPTCHA script error')));
        return;
      }
      const s = document.createElement('script');
      s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
      s.async = true;
      s.defer = true;
      s.dataset['recaptcha'] = 'v3';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Impossibile caricare reCAPTCHA'));
      document.head.appendChild(s);
    });
    return this.scriptLoading;
  }
}
