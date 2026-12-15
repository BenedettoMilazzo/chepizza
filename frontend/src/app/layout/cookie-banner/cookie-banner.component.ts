import { Component, OnInit } from '@angular/core';
import { RestaurantSettingsService } from '../../services/restaurant-settings.service';

const STORAGE_KEY = 'che_pizza_cookie_consent';

export interface GdprPublicConfig {
  privacy_url?: string;
  cookie_policy_url?: string;
  terms_url?: string;
  cookie_banner_enabled?: boolean;
  cookie_banner_text?: string;
  cookie_banner_accept_label?: string;
  cookie_banner_reject_label?: string;
  cookie_banner_manage_label?: string;
}

@Component({
  selector: 'app-cookie-banner',
  templateUrl: './cookie-banner.component.html',
  styleUrls: ['./cookie-banner.component.scss'],
})
export class CookieBannerComponent implements OnInit {
  visible = false;
  config: GdprPublicConfig = {
    privacy_url: '/privacy',
    cookie_policy_url: '/cookie-policy',
    terms_url: '/termini',
    cookie_banner_enabled: true,
    cookie_banner_text:
      'Usiamo cookie tecnici e, previo consenso, cookie di analisi. Consulta la cookie policy per i dettagli.',
    cookie_banner_accept_label: 'Accetta',
    cookie_banner_reject_label: 'Rifiuta',
    cookie_banner_manage_label: 'Gestisci',
  };

  constructor(private readonly settings: RestaurantSettingsService) {}

  ngOnInit(): void {
    this.settings.get().subscribe({
      next: (payload) => {
        const gdpr = (payload.settings as Record<string, unknown>)['gdpr'] as GdprPublicConfig | undefined;
        if (gdpr) {
          this.config = { ...this.config, ...gdpr };
        }
        this.visible = this.config.cookie_banner_enabled !== false && !this.hasStoredChoice();
      },
      error: () => {
        this.visible = !this.hasStoredChoice();
      },
    });
  }

  private hasStoredChoice(): boolean {
    try {
      return !!localStorage.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
  }

  private store(choice: 'accepted' | 'rejected'): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ choice, at: new Date().toISOString() })
      );
    } catch {
      /* ignore quota / private mode */
    }
    this.visible = false;
  }

  accept(): void {
    this.store('accepted');
  }

  reject(): void {
    this.store('rejected');
  }

  manage(): void {
    const url = this.config.cookie_policy_url || '/cookie-policy';
    if (url.startsWith('http')) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    window.location.href = url;
  }
}
