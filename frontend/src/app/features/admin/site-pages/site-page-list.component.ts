import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { extractErrorMessage } from '../admin-utils';
import { findSystemPage, SYSTEM_SITE_PAGES } from './site-page.meta';

export interface SitePageRow {
  slug: string;
  label: string;
  previewPath: string;
  system: boolean;
  custom: boolean;
}

@Component({
  selector: 'app-admin-site-page-list',
  templateUrl: './site-page-list.component.html',
  styleUrls: ['./site-page-list.component.scss'],
})
export class SitePageListComponent implements OnInit {
  loading = true;
  error: string | null = null;
  rows: SitePageRow[] = [];

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.loading = true;
    this.error = null;
    this.admin.getSettings().subscribe({
      next: (payload) => {
        const settings = (payload.settings || {}) as Record<string, unknown>;
        const pages = (settings['pages'] || {}) as Record<string, Record<string, unknown>>;
        const rows: SitePageRow[] = SYSTEM_SITE_PAGES.map((p) => ({
          slug: p.slug,
          label: p.label,
          previewPath: p.previewPath,
          system: true,
          custom: false,
        }));

        Object.keys(pages).forEach((key) => {
          const entry = pages[key];
          if (!entry || typeof entry !== 'object') {
            return;
          }
          if (findSystemPage(key.replace(/_/g, '-')) || SYSTEM_SITE_PAGES.some((s) => s.storageKey === key)) {
            return;
          }
          if (entry['custom'] !== true && !entry['title'] && !entry['body']) {
            return;
          }
          const slug = String(entry['slug'] || key).replace(/_/g, '-');
          if (rows.some((r) => r.slug === slug)) {
            return;
          }
          rows.push({
            slug,
            label: String(entry['title'] || slug),
            previewPath: `/pagina/${slug}`,
            system: false,
            custom: true,
          });
        });

        this.rows = rows;
        this.loading = false;
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Impossibile caricare le pagine.');
        this.loading = false;
      },
    });
  }

  edit(row: SitePageRow): void {
    void this.router.navigate(['/admin/pagine', row.slug]);
  }

  create(): void {
    void this.router.navigate(['/admin/pagine/nuova']);
  }

  async remove(row: SitePageRow): Promise<void> {
    if (row.system) {
      return;
    }
    const ok = await this.notify.confirm({
      title: 'Eliminare la pagina?',
      text: `«${row.label}» verrà rimossa dal sito.`,
      confirmText: 'Elimina',
      danger: true,
    });
    if (!ok) {
      return;
    }

    this.admin.getSettings().subscribe({
      next: (payload) => {
        const pages = { ...((payload.settings?.['pages'] || {}) as Record<string, unknown>) };
        const keys = [row.slug, row.slug.replace(/-/g, '_')];
        keys.forEach((k) => delete pages[k]);
        this.admin.updateSettings({ settings: { pages } }).subscribe({
          next: () => {
            this.notify.success('Pagina eliminata.');
            this.reload();
          },
          error: (err) => this.notify.error(extractErrorMessage(err, 'Eliminazione non riuscita.')),
        });
      },
      error: (err) => this.notify.error(extractErrorMessage(err, 'Eliminazione non riuscita.')),
    });
  }
}
