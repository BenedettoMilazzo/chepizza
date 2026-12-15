import { Component, OnInit } from '@angular/core';
import { RestaurantSettingsService } from '../../services/restaurant-settings.service';

@Component({
  selector: 'app-whatsapp-widget',
  templateUrl: './whatsapp-widget.component.html',
  styleUrls: ['./whatsapp-widget.component.scss'],
})
export class WhatsappWidgetComponent implements OnInit {
  visible = false;
  href = '';
  /** Visible chip text on the floating button. */
  buttonLabel = 'WhatsApp';
  /** title / aria-label */
  label = 'Chatta su WhatsApp';
  /** 'left' | 'right' */
  position: 'left' | 'right' = 'right';

  constructor(private readonly settings: RestaurantSettingsService) {}

  ngOnInit(): void {
    this.settings.get().subscribe({
      next: (payload) => {
        const s = (payload.settings || {}) as Record<string, unknown>;
        const wa = (s['whatsapp'] || {}) as {
          number?: string;
          message?: string;
          label?: string;
          widget?: boolean;
          position?: string;
        };
        const contact = (s['contact'] || {}) as { whatsapp?: string };
        const rawNumber = String(wa.number || contact.whatsapp || '').trim();
        const digits = rawNumber.replace(/\D+/g, '');
        const enabled = wa.widget !== false && digits.length >= 8;
        if (!enabled) {
          this.visible = false;
          this.href = '';
          return;
        }
        const message = String(wa.message || 'Ciao! Vorrei ordinare da Che Pizza').trim();
        const q = message ? `?text=${encodeURIComponent(message)}` : '';
        this.href = `https://wa.me/${digits}${q}`;
        this.position = wa.position === 'left' ? 'left' : 'right';
        const chip = String(wa.label || '').trim();
        this.buttonLabel = chip || 'WhatsApp';
        this.label = chip ? `Chatta su ${chip}` : 'Chatta su WhatsApp';
        this.visible = true;
      },
      error: () => {
        this.visible = false;
      },
    });
  }
}
