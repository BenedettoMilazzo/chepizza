import { Component, OnInit } from '@angular/core';
import { RestaurantSettingsService } from '../../services/restaurant-settings.service';
import { HomeChromeTopbar, RestaurantInfo } from '../../models';
import { formatTodayHoursLabel } from '../../utils/opening-hours';

@Component({
  selector: 'app-top-bar',
  templateUrl: './top-bar.component.html',
  styleUrls: ['./top-bar.component.scss'],
})
export class TopBarComponent implements OnInit {
  restaurant: RestaurantInfo | null = null;
  hoursLabel = 'Orari: consultare menù';
  followLabel = 'Follow Us';
  addressText = 'Via Padova 108/110, Catania';
  show = true;
  showAddress = true;
  showEmail = true;
  showHours = true;
  showSocial = true;
  showFollow = true;
  facebookUrl = 'https://www.facebook.com/chepizzact';
  instagramUrl = 'https://www.instagram.com/chepizzact/';
  whatsappUrl = 'https://wa.me/393425519833';
  phoneUrl = 'tel:+393425519833';

  constructor(private readonly settingsService: RestaurantSettingsService) {}

  ngOnInit(): void {
    this.settingsService.get().subscribe({
      next: (payload) => {
        this.restaurant = payload.settings.restaurant ?? null;
        this.hoursLabel = formatTodayHoursLabel(payload.opening_hours);

        const a = this.restaurant?.address;
        if (a?.street) {
          this.addressText = `${a.street}, ${a.city || 'Catania'}`;
        }

        const home = (payload.settings as Record<string, unknown>)['home_template'] as
          | { chrome?: { topbar?: HomeChromeTopbar } }
          | undefined;
        const topbar = home?.chrome?.topbar;
        if (!topbar) {
          return;
        }
        if (typeof topbar.show === 'boolean') {
          this.show = topbar.show;
        }
        if (typeof topbar.show_address === 'boolean') {
          this.showAddress = topbar.show_address;
        }
        if (typeof topbar.show_email === 'boolean') {
          this.showEmail = topbar.show_email;
        }
        if (typeof topbar.show_hours === 'boolean') {
          this.showHours = topbar.show_hours;
        }
        if (typeof topbar.show_social === 'boolean') {
          this.showSocial = topbar.show_social;
        }
        if (typeof topbar.show_follow === 'boolean') {
          this.showFollow = topbar.show_follow;
        }
        if (topbar.address_text?.trim()) {
          this.addressText = topbar.address_text.trim();
        }
        if (topbar.hours_label && !payload.opening_hours?.length) {
          this.hoursLabel = topbar.hours_label;
        }
        if (topbar.follow_label) {
          this.followLabel = topbar.follow_label;
        }
        if (topbar.facebook_url) {
          this.facebookUrl = topbar.facebook_url;
        }
        if (topbar.instagram_url) {
          this.instagramUrl = topbar.instagram_url;
        }
        if (topbar.whatsapp_url) {
          this.whatsappUrl = topbar.whatsapp_url;
        }
        if (topbar.phone_url) {
          this.phoneUrl = topbar.phone_url;
        }
      },
      error: () => {
        /* keep defaults */
      },
    });
  }

}
