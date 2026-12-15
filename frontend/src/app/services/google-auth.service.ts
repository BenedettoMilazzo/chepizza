import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { RestaurantSettingsService } from './restaurant-settings.service';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: Record<string, unknown>) => void;
          prompt: (cb?: (n: { isNotDisplayed?: () => boolean; getNotDisplayedReason?: () => string }) => void) => void;
          renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void;
          cancel: () => void;
        };
      };
    };
  }
}

export interface GoogleAuthConfig {
  enabled: boolean;
  clientId: string | null;
}

@Injectable({ providedIn: 'root' })
export class GoogleAuthService {
  private config: GoogleAuthConfig = { enabled: false, clientId: null };
  private configLoaded = false;
  private scriptLoading: Promise<void> | null = null;

  constructor(private readonly settings: RestaurantSettingsService) {}

  async getConfig(): Promise<GoogleAuthConfig> {
    if (this.configLoaded) {
      return this.config;
    }
    try {
      const payload = await firstValueFrom(this.settings.get());
      const google = ((payload.settings as Record<string, unknown>)['google'] || {}) as Record<
        string,
        unknown
      >;
      const clientId = String(google['oauth_client_id'] || '').trim();
      const enabled = !!google['oauth_enabled'] && !!clientId;
      this.config = { enabled, clientId: clientId || null };
    } catch {
      this.config = { enabled: false, clientId: null };
    }
    this.configLoaded = true;
    return this.config;
  }

  async renderButton(
    host: HTMLElement,
    onCredential: (idToken: string) => void,
    opts?: { theme?: string; size?: string; text?: string; width?: number }
  ): Promise<boolean> {
    const cfg = await this.getConfig();
    if (!cfg.enabled || !cfg.clientId) {
      return false;
    }
    await this.loadScript();
    const g = window.google?.accounts?.id;
    if (!g) {
      return false;
    }
    g.initialize({
      client_id: cfg.clientId,
      callback: (response: { credential?: string }) => {
        if (response?.credential) {
          onCredential(response.credential);
        }
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    host.innerHTML = '';
    g.renderButton(host, {
      theme: opts?.theme || 'outline',
      size: opts?.size || 'large',
      text: opts?.text || 'continue_with',
      shape: 'rectangular',
      width: opts?.width || 320,
      locale: 'it',
    });
    return true;
  }

  private loadScript(): Promise<void> {
    if (window.google?.accounts?.id) {
      return Promise.resolve();
    }
    if (this.scriptLoading) {
      return this.scriptLoading;
    }
    this.scriptLoading = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-google-gis="1"]');
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () => reject(new Error('Google GIS script error')));
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.dataset['googleGis'] = '1';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Impossibile caricare Google Identity'));
      document.head.appendChild(s);
    });
    return this.scriptLoading;
  }
}
