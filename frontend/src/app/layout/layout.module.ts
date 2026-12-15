import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../shared/shared.module';
import { TopBarComponent } from './top-bar/top-bar.component';
import { HeaderComponent } from './header/header.component';
import { FooterComponent } from './footer/footer.component';
import { NewsletterBandComponent } from './newsletter-band/newsletter-band.component';
import { CookieBannerComponent } from './cookie-banner/cookie-banner.component';
import { WhatsappWidgetComponent } from './whatsapp-widget/whatsapp-widget.component';
import { PublicShellComponent } from './public-shell/public-shell.component';

@NgModule({
  declarations: [
    TopBarComponent,
    HeaderComponent,
    FooterComponent,
    NewsletterBandComponent,
    CookieBannerComponent,
    WhatsappWidgetComponent,
    PublicShellComponent,
  ],
  imports: [CommonModule, FormsModule, RouterModule, SharedModule],
  exports: [
    TopBarComponent,
    HeaderComponent,
    FooterComponent,
    NewsletterBandComponent,
    CookieBannerComponent,
    WhatsappWidgetComponent,
    PublicShellComponent,
  ],
})
export class LayoutModule {}
