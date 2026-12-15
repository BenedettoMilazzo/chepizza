import { Component, OnInit } from '@angular/core';
import { HomeNewsletterConfig } from '../../models';
import { NewsletterService } from '../../services/newsletter.service';
import { RestaurantSettingsService } from '../../services/restaurant-settings.service';

@Component({
  selector: 'app-newsletter-band',
  templateUrl: './newsletter-band.component.html',
  styleUrls: ['./newsletter-band.component.scss'],
})
export class NewsletterBandComponent implements OnInit {
  config: HomeNewsletterConfig = {
    enabled: true,
    eyebrow: 'Newsletter',
    title: 'Resta aggiornato sulle offerte',
    subtitle: 'Iscriviti e ricevi promozioni, novità del menu e news da Che Pizza Catania.',
    placeholder: 'La tua email',
    button_label: 'Iscriviti',
    privacy_text: 'Acconsento al trattamento dei dati per finalità di marketing.',
    success_message: 'Iscrizione completata! Controlla la tua casella.',
  };

  email = '';
  consent = false;
  submitting = false;
  done = false;
  error: string | null = null;

  constructor(
    private readonly settings: RestaurantSettingsService,
    private readonly newsletter: NewsletterService
  ) {}

  ngOnInit(): void {
    this.settings.get().subscribe({
      next: (payload) => {
        const home = (payload.settings as Record<string, unknown>)['home_template'] as
          | { newsletter?: HomeNewsletterConfig }
          | undefined;
        if (home?.newsletter) {
          this.config = { ...this.config, ...home.newsletter };
        }
      },
      error: () => {
        /* keep defaults */
      },
    });
  }

  get visible(): boolean {
    return this.config.enabled !== false;
  }

  submit(event: Event): void {
    event.preventDefault();
    this.error = null;
    const email = this.email.trim();
    if (!email) {
      this.error = 'Inserisci la tua email.';
      return;
    }
    if (!this.consent) {
      this.error = 'Devi accettare il trattamento dei dati.';
      return;
    }

    this.submitting = true;
    this.newsletter.subscribe({ email, consent: true, source: 'footer' }).subscribe({
      next: () => {
        this.submitting = false;
        this.done = true;
        this.email = '';
        this.consent = false;
      },
      error: (err) => {
        this.submitting = false;
        const msg =
          err?.error?.message ||
          err?.error?.errors?.email?.[0] ||
          err?.error?.errors?.consent?.[0] ||
          'Iscrizione non riuscita. Riprova.';
        this.error = typeof msg === 'string' ? msg : 'Iscrizione non riuscita. Riprova.';
      },
    });
  }
}
