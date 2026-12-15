import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { RestaurantSettingsService } from '../../../services/restaurant-settings.service';
import { extractErrorMessage } from '../admin-utils';
import {
  findSystemPage,
  SitePageMeta,
  slugifyPageTitle,
  SYSTEM_SITE_PAGES,
} from './site-page.meta';

@Component({
  selector: 'app-admin-site-page-form',
  templateUrl: './site-page-form.component.html',
  styleUrls: ['./site-page-form.component.scss'],
})
export class SitePageFormComponent implements OnInit, OnDestroy {
  loading = true;
  saving = false;
  isCreate = false;
  meta: SitePageMeta | null = null;
  previewPath = '';
  error: string | null = null;

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(160)]],
    slug: ['', [Validators.required, Validators.pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)]],
    body: [''],
    show_map: [true],
    show_form: [true],
    enabled: [true],
  });

  private routeSub?: Subscription;
  private titleSlugSub?: Subscription;

  constructor(
    private readonly fb: FormBuilder,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly admin: AdminService,
    private readonly notify: NotifyService,
    private readonly publicSettings: RestaurantSettingsService
  ) {}

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const slugParam = params.get('slug');
      this.loadForSlug(slugParam);
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.titleSlugSub?.unsubscribe();
  }

  get pageHeading(): string {
    if (this.isCreate) {
      return 'Nuova pagina';
    }
    return this.meta?.label || this.form.controls.title.value || 'Modifica pagina';
  }

  get showMapForm(): boolean {
    return !!this.meta?.hasMapForm;
  }

  get slugReadonly(): boolean {
    return !!this.meta?.system;
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notify.warning('Controlla i campi obbligatori.');
      return;
    }

    this.saving = true;
    this.error = null;
    const v = this.form.getRawValue();

    this.admin.getSettings().subscribe({
      next: (payload) => {
        const settings = (payload.settings || {}) as Record<string, any>;
        const pages = { ...(settings['pages'] || {}) } as Record<string, any>;
        const gdpr = { ...(settings['gdpr'] || {}) } as Record<string, any>;

        if (this.isCreate) {
          const reserved = new Set([
            ...SYSTEM_SITE_PAGES.map((p) => p.slug),
            ...SYSTEM_SITE_PAGES.map((p) => p.storageKey),
            'gallery',
            'nuova',
          ]);
          if (reserved.has(v.slug) || reserved.has(v.slug.replace(/-/g, '_'))) {
            this.saving = false;
            this.notify.error('Questo slug è riservato a una pagina di sistema.');
            return;
          }
          if (pages[v.slug] || pages[v.slug.replace(/-/g, '_')]) {
            this.saving = false;
            this.notify.error('Esiste già una pagina con questo slug.');
            return;
          }
          pages[v.slug] = {
            title: v.title.trim(),
            body: v.body,
            custom: true,
            enabled: v.enabled,
            slug: v.slug,
          };
          this.admin.updateSettings({ settings: { pages } }).subscribe({
            next: () => this.afterSave(`/admin/pagine/${v.slug}`, 'Pagina creata.'),
            error: (err) => this.onSaveError(err),
          });
          return;
        }

        const meta = this.meta!;
        if (meta.store === 'gdpr' && meta.gdprTitleField && meta.gdprBodyField) {
          gdpr[meta.gdprTitleField] = v.title.trim();
          gdpr[meta.gdprBodyField] = v.body;
          this.admin.updateSettings({ settings: { gdpr } }).subscribe({
            next: () => this.afterSave(null, 'Pagina salvata.'),
            error: (err) => this.onSaveError(err),
          });
          return;
        }

        const key = meta.system ? meta.storageKey : meta.slug;
        const prev = (pages[key] || pages[meta.storageKey] || {}) as Record<string, unknown>;
        const next: Record<string, unknown> = {
          ...prev,
          title: v.title.trim(),
          body: v.body,
        };
        if (meta.hasMapForm) {
          next['show_map'] = v.show_map;
          next['show_form'] = v.show_form;
        }
        if (!meta.system) {
          next['custom'] = true;
          next['enabled'] = v.enabled;
          next['slug'] = meta.slug;
        }
        pages[key] = next;
        this.admin.updateSettings({ settings: { pages } }).subscribe({
          next: () => this.afterSave(null, 'Pagina salvata.'),
          error: (err) => this.onSaveError(err),
        });
      },
      error: (err) => this.onSaveError(err),
    });
  }

  private loadForSlug(slugParam: string | null): void {
    this.titleSlugSub?.unsubscribe();
    this.titleSlugSub = undefined;
    this.saving = false;
    this.error = null;
    this.form.reset({
      title: '',
      slug: '',
      body: '',
      show_map: true,
      show_form: true,
      enabled: true,
    });
    this.form.controls.slug.enable({ emitEvent: false });

    this.isCreate = !slugParam || slugParam === 'nuova';

    if (this.isCreate) {
      this.meta = null;
      this.previewPath = '';
      this.loading = false;
      this.titleSlugSub = this.form.controls.title.valueChanges.subscribe((title) => {
        if (this.isCreate && !this.form.controls.slug.dirty) {
          this.form.controls.slug.setValue(slugifyPageTitle(title), { emitEvent: false });
        }
      });
      return;
    }

    this.loading = true;
    const slug = slugParam as string;
    this.meta = findSystemPage(slug) || {
      slug,
      label: slug,
      previewPath: `/pagina/${slug}`,
      store: 'pages',
      storageKey: slug.replace(/-/g, '_'),
      system: false,
    };
    this.previewPath = this.meta.previewPath;
    if (!this.meta.system) {
      this.previewPath = `/pagina/${slug}`;
    }

    this.admin.getSettings().subscribe({
      next: (payload) => {
        // Ignore stale responses if the user already navigated away.
        if (this.isCreate || this.meta?.slug !== slug) {
          return;
        }
        const settings = (payload.settings || {}) as Record<string, any>;
        this.patchFromSettings(settings, this.meta!);
        this.loading = false;
      },
      error: (err) => {
        if (this.isCreate || this.meta?.slug !== slug) {
          return;
        }
        this.error = extractErrorMessage(err, 'Impossibile caricare la pagina.');
        this.loading = false;
      },
    });
  }

  private patchFromSettings(settings: Record<string, any>, meta: SitePageMeta): void {
    if (meta.store === 'gdpr' && meta.gdprTitleField && meta.gdprBodyField) {
      const gdpr = (settings['gdpr'] || {}) as Record<string, string>;
      this.form.patchValue({
        title: gdpr[meta.gdprTitleField] || meta.label,
        slug: meta.slug,
        body: gdpr[meta.gdprBodyField] || '',
      });
      this.form.controls.slug.disable({ emitEvent: false });
      return;
    }

    const pages = (settings['pages'] || {}) as Record<string, any>;
    const entry =
      pages[meta.storageKey] ||
      pages[meta.slug] ||
      pages[meta.slug.replace(/-/g, '_')] ||
      {};
    const title =
      (typeof entry['title'] === 'string' && entry['title'].trim()) ||
      meta.defaultTitle ||
      meta.label;
    const body =
      (typeof entry['body'] === 'string' && entry['body'].trim()) ||
      meta.defaultBody ||
      '';
    this.form.patchValue({
      title,
      slug: meta.slug,
      body,
      show_map: entry['show_map'] !== false,
      show_form: entry['show_form'] !== false,
      enabled: entry['enabled'] !== false,
    });
    if (meta.system) {
      this.form.controls.slug.disable({ emitEvent: false });
    }
  }

  private afterSave(navigateTo: string | null, message: string): void {
    this.saving = false;
    this.notify.success(message);
    this.publicSettings.invalidate();
    if (navigateTo) {
      void this.router.navigateByUrl(navigateTo);
    }
  }

  private onSaveError(err: unknown): void {
    this.saving = false;
    this.error = extractErrorMessage(err, 'Salvataggio non riuscito.');
    this.notify.error(this.error);
  }
}
