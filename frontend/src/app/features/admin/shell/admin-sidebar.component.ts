import { Component, EventEmitter, HostBinding, Input, OnInit, Output } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from '../../../services/auth.service';
import { RestaurantSettingsService } from '../../../services/restaurant-settings.service';
import { BrandingMap, brandingSlotHeight, brandingSlotUrl } from '../../../utils/media-url';
import { SYSTEM_SITE_PAGES } from '../site-pages/site-page.meta';

export interface AdminNavItem {
  id: string;
  label: string;
  path?: string;
  icon: string;
  /** Fallback roles if settings.sidebar_permissions missing */
  roles: string[];
  children?: AdminNavItem[];
}

const ALL_PANEL = ['admin', 'editor', 'rider', 'pizzaiolo', 'staff'];

@Component({
  selector: 'app-admin-sidebar',
  templateUrl: './admin-sidebar.component.html',
  styleUrls: ['./admin-sidebar.component.scss'],
})
export class AdminSidebarComponent implements OnInit {
  @Input() collapsed = false;
  @Output() navigate = new EventEmitter<void>();
  @Output() toggleCollapse = new EventEmitter<void>();

  @HostBinding('class.admin-sidebar-host--collapsed')
  get hostCollapsed(): boolean {
    return this.collapsed;
  }

  private readonly catalog = ['admin', 'editor', 'staff'];
  private readonly ops = ALL_PANEL;
  private readonly adminOnly = ['admin'];

  private readonly siteEditorChildrenBase: AdminNavItem[] = [
    ...SYSTEM_SITE_PAGES.map((p) => ({
      id: `page_${p.slug}`,
      label: p.label,
      path: `/admin/pagine/${p.slug}`,
      icon: 'bi-file-earmark-text',
      roles: this.catalog,
    })),
    {
      id: 'gallery',
      label: 'Gallery',
      path: '/admin/gallery',
      icon: 'bi-images',
      roles: this.catalog,
    },
    {
      id: 'pages_new',
      label: 'Nuova pagina',
      path: '/admin/pagine/nuova',
      icon: 'bi-plus-circle',
      roles: this.catalog,
    },
  ];

  readonly allItems: AdminNavItem[] = [
    { id: 'dashboard', label: 'Dashboard', path: '/admin/dashboard', icon: 'bi-speedometer2', roles: this.ops },
    { id: 'home', label: 'Home', path: '/admin/home-template', icon: 'bi-house-gear', roles: this.catalog },
    { id: 'products', label: 'Prodotti', path: '/admin/prodotti', icon: 'bi-basket', roles: this.catalog },
    { id: 'categories', label: 'Categorie', path: '/admin/categorie', icon: 'bi-tags', roles: this.catalog },
    { id: 'supplements', label: 'Supplementi', path: '/admin/supplementi', icon: 'bi-plus-circle', roles: this.catalog },
    { id: 'orders', label: 'Ordini', path: '/admin/ordini', icon: 'bi-receipt', roles: this.ops },
    { id: 'customers', label: 'Clienti', path: '/admin/clienti', icon: 'bi-people', roles: this.catalog },
    { id: 'users', label: 'Utenti', path: '/admin/utenti', icon: 'bi-person-gear', roles: this.adminOnly },
    {
      id: 'site_editor',
      label: 'Editor site',
      icon: 'bi-pencil-square',
      roles: this.catalog,
      children: [...this.siteEditorChildrenBase],
    },
    { id: 'qr_tables', label: 'QR & Tavoli', path: '/admin/qr-tavoli', icon: 'bi-qr-code', roles: this.catalog },
    {
      id: 'reservations',
      label: 'Prenotazioni',
      path: '/admin/prenotazioni',
      icon: 'bi-calendar-check',
      roles: this.catalog,
    },
    { id: 'stats', label: 'Statistiche', path: '/admin/statistiche', icon: 'bi-bar-chart-line', roles: this.ops },
    { id: 'coupons', label: 'Coupon', path: '/admin/coupon', icon: 'bi-ticket-perforated', roles: this.adminOnly },
    { id: 'zones', label: 'Zone consegna', path: '/admin/zone-consegna', icon: 'bi-geo-alt', roles: this.adminOnly },
    { id: 'settings', label: 'Impostazioni', path: '/admin/impostazioni/profile', icon: 'bi-gear', roles: this.adminOnly },
  ];

  items: AdminNavItem[] = [];
  logoUrl = '';
  logoHeight = 44;
  openGroups: Record<string, boolean> = { site_editor: false };
  /** Groups the user manually collapsed while still on a child route. */
  private userCollapsedGroups = new Set<string>();
  private permissions: Record<string, Record<string, boolean>> | null = null;
  private sidebarOrder: string[] | null = null;

  constructor(
    private readonly auth: AuthService,
    private readonly settings: RestaurantSettingsService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.refreshItems();
    this.syncOpenFromRoute(this.router.url);
    this.auth.currentUser$.subscribe(() => this.refreshItems());
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      this.syncOpenFromRoute(e.urlAfterRedirects || e.url);
    });
    this.settings.get().subscribe({
      next: (data) => {
        const s = (data.settings || {}) as Record<string, unknown>;
        const branding = (s['branding'] || {}) as BrandingMap;
        this.logoUrl =
          brandingSlotUrl(branding, 'sidebar') ||
          brandingSlotUrl(branding, 'navbar') ||
          brandingSlotUrl(branding, 'fallback') ||
          '';
        this.logoHeight = brandingSlotHeight(branding, 'sidebar', ['navbar', 'fallback']);
        const perms = s['sidebar_permissions'];
        if (perms && typeof perms === 'object') {
          this.permissions = perms as Record<string, Record<string, boolean>>;
        }
        const order = s['sidebar_order'];
        if (Array.isArray(order)) {
          this.sidebarOrder = order.map((x) => String(x));
        }
        this.injectCustomPages(s['pages'] as Record<string, Record<string, unknown>> | undefined);
        this.refreshItems();
      },
      error: () => {
        /* keep role fallbacks */
      },
    });
  }

  toggleGroup(id: string, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    const next = !this.openGroups[id];
    this.openGroups[id] = next;
    if (next) {
      this.userCollapsedGroups.delete(id);
    } else {
      this.userCollapsedGroups.add(id);
    }
  }

  isGroupOpen(item: AdminNavItem): boolean {
    return !!this.openGroups[item.id];
  }

  isChildActive(item: AdminNavItem): boolean {
    if (!item.children?.length) {
      return false;
    }
    const url = this.router.url.split('?')[0];
    if (item.id === 'site_editor' && (url.startsWith('/admin/pagine') || url.startsWith('/admin/gallery'))) {
      return true;
    }
    return item.children.some((c) => !!c.path && (url === c.path || url.startsWith(c.path + '/')));
  }

  onNav(): void {
    this.navigate.emit();
  }

  get logoStyles(): Record<string, string> {
    const h = this.collapsed ? Math.min(this.logoHeight, 36) : this.logoHeight;
    return {
      height: `${h}px`,
      width: 'auto',
      maxWidth: this.collapsed ? `${h}px` : `${Math.round(h * 3.4)}px`,
    };
  }

  private injectCustomPages(pages: Record<string, Record<string, unknown>> | undefined): void {
    const parent = this.allItems.find((i) => i.id === 'site_editor');
    if (!parent) {
      return;
    }
    const base = [...this.siteEditorChildrenBase];
    const custom: AdminNavItem[] = [];
    if (pages && typeof pages === 'object') {
      Object.keys(pages).forEach((key) => {
        const entry = pages[key];
        if (!entry || typeof entry !== 'object') {
          return;
        }
        if (entry['custom'] !== true) {
          return;
        }
        const slug = String(entry['slug'] || key).replace(/_/g, '-');
        if (SYSTEM_SITE_PAGES.some((p) => p.slug === slug || p.storageKey === key)) {
          return;
        }
        custom.push({
          id: `page_custom_${slug}`,
          label: String(entry['title'] || slug),
          path: `/admin/pagine/${slug}`,
          icon: 'bi-file-earmark',
          roles: this.catalog,
        });
      });
    }
    const nuova = base.find((c) => c.id === 'pages_new');
    const withoutNuova = base.filter((c) => c.id !== 'pages_new');
    parent.children = [...withoutNuova, ...custom, ...(nuova ? [nuova] : [])];
  }

  private syncOpenFromRoute(url: string): void {
    const path = url.split('?')[0];
    const inSiteEditor = path.startsWith('/admin/pagine') || path.startsWith('/admin/gallery');
    if (inSiteEditor) {
      if (!this.userCollapsedGroups.has('site_editor')) {
        this.openGroups['site_editor'] = true;
      }
      return;
    }
    this.userCollapsedGroups.delete('site_editor');
  }

  private refreshItems(): void {
    const role = (this.auth.currentUser?.role || '').toLowerCase();
    const filtered = this.allItems.filter((item) => this.canSee(item, role));

    if (this.sidebarOrder?.length) {
      const byId = new Map(filtered.map((item) => [item.id, item]));
      const ordered: AdminNavItem[] = [];
      this.sidebarOrder.forEach((id) => {
        const mappedId = id === 'gallery' ? 'site_editor' : id;
        const item = byId.get(mappedId);
        if (item && !ordered.includes(item)) {
          ordered.push(item);
          byId.delete(mappedId);
          byId.delete(id);
        }
      });
      byId.forEach((item) => ordered.push(item));
      this.items = ordered;
      return;
    }
    this.items = filtered;
  }

  private canSee(item: AdminNavItem, role: string): boolean {
    if (this.permissions?.[role]) {
      if (Object.prototype.hasOwnProperty.call(this.permissions[role], item.id)) {
        return !!this.permissions[role][item.id];
      }
      // Soft migrate: gallery permission unlocks site_editor
      if (item.id === 'site_editor' && Object.prototype.hasOwnProperty.call(this.permissions[role], 'gallery')) {
        return !!this.permissions[role]['gallery'];
      }
      // Matrix present for this role but key missing: fall through to role defaults
    }
    // Legacy: admin sees everything until a matrix row is saved for that item
    if (role === 'admin' && !this.permissions?.['admin']) {
      return true;
    }
    return item.roles.map((r) => r.toLowerCase()).includes(role);
  }
}
