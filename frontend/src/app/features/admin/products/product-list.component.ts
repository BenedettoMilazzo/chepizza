import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { Product, ProductImage } from '../../../models';
import {
  AdminDataTableColumn,
  AdminDataTableComponent,
} from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage, money } from '../admin-utils';
import { productImageUrl } from '../../../utils/media-url';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-admin-product-list',
  templateUrl: './product-list.component.html',
  styleUrls: ['./product-list.component.scss'],
})
export class ProductListComponent implements OnInit {
  @ViewChild('photoTpl', { static: true }) photoTpl!: TemplateRef<{ $implicit: Product }>;
  @ViewChild('availTpl', { static: true }) availTpl!: TemplateRef<{ $implicit: Product }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: Product }>;
  @ViewChild(AdminDataTableComponent) dataTable?: AdminDataTableComponent<Product>;

  loading = true;
  error: string | null = null;
  products: Product[] = [];
  columns: AdminDataTableColumn<Product>[] = [];
  togglingId: number | null = null;
  discountBusy = false;

  readonly money = money;

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      {
        key: 'photo',
        label: 'Foto',
        sortable: false,
        exportable: false,
        value: (p) => this.primaryImage(p)?.path || '',
        cellTemplate: this.photoTpl,
        className: 'admin-dt__photo-col',
      },
      { key: 'name', label: 'Nome', value: (p) => p.name },
      { key: 'category', label: 'Categoria', value: (p) => p.category?.name || '—' },
      { key: 'base_price', label: 'Prezzo', value: (p) => money(p.base_price), className: 'text-end' },
      {
        key: 'discount_percent',
        label: 'Sconto',
        value: (p) => (p.discount_percent ? `−${p.discount_percent}%` : '—'),
        className: 'text-end',
      },
      {
        key: 'is_available',
        label: 'Disponibile',
        value: (p) => (p.is_available ? 'Sì' : 'No'),
        cellTemplate: this.availTpl,
      },
      {
        key: 'actions',
        label: '',
        sortable: false,
        exportable: false,
        cellTemplate: this.actionsTpl,
        className: 'text-end',
      },
    ];
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.admin.getProducts({ per_page: 200 }).subscribe({
      next: (res) => {
        this.products = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare i prodotti.');
        this.notify.error(this.error);
      },
    });
  }

  primaryImage(product: Product): ProductImage | null {
    const images = product.images || [];
    if (!images.length) {
      return null;
    }
    return images.find((i) => i.is_primary) || images[0];
  }

  thumbUrl(product: Product): string {
    const img = this.primaryImage(product);
    if (!img) {
      return '';
    }
    return productImageUrl(img.path, img.url);
  }

  toggleAvailability(product: Product): void {
    if (this.togglingId) {
      return;
    }
    this.togglingId = product.id;
    const next = !product.is_available;
    this.admin.toggleProductAvailability(product.id, next).subscribe({
      next: (updated) => {
        product.is_available = updated.is_available;
        this.togglingId = null;
        this.notify.success(
          updated.is_available ? `«${product.name}» disponibile.` : `«${product.name}» non disponibile.`
        );
      },
      error: (err) => {
        this.togglingId = null;
        this.notify.error(extractErrorMessage(err, 'Aggiornamento disponibilità fallito.'));
      },
    });
  }

  async remove(product: Product): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare prodotto?',
      text: `«${product.name}» verrà eliminato.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteProduct(product.id).subscribe({
      next: (res) => {
        const push = (res.meta as Record<string, unknown> | null)?.['elencomenu_push'] as
          | { ok?: boolean; skipped?: boolean; message?: string }
          | undefined;
        if (push && push.ok === false && !push.skipped) {
          this.notify.warning(res.message || 'Prodotto eliminato. Sync elencomenu non riuscita.');
        } else {
          this.notify.success(res.message || 'Prodotto eliminato.');
        }
        this.load();
      },
      error: (err) => {
        this.notify.error(extractErrorMessage(err, 'Eliminazione non riuscita.'));
      },
    });
  }

  async onBulkDelete(ids: (number | string)[]): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare selezione?',
      text: `Stai per eliminare ${ids.length} prodotti.`,
      confirmText: 'Elimina tutti',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.bulkDeleteProducts(ids.map(Number)).subscribe({
      next: (res) => {
        const push = (res.meta as Record<string, unknown> | null)?.['elencomenu_push'] as
          | { ok?: boolean }
          | undefined;
        if (push && push.ok === false) {
          this.notify.warning(res.message || `${ids.length} prodotti eliminati. Sync elencomenu parziale.`);
        } else {
          this.notify.success(res.message || `${ids.length} prodotti eliminati.`);
        }
        this.load();
      },
      error: (err) => {
        this.notify.error(extractErrorMessage(err, 'Eliminazione non riuscita.'));
      },
    });
  }

  async applyBulkDiscount(): Promise<void> {
    const ids = (this.dataTable?.getSelectedIds() || []).map(Number).filter((n) => n > 0);
    if (!ids.length) {
      this.notify.warning('Seleziona almeno un prodotto.');
      return;
    }
    const result = await Swal.fire({
      title: 'Sconto sui selezionati',
      html: `<p class="mb-2">Applica una percentuale di sconto a <strong>${ids.length}</strong> prodotti. Inserisci 0 per rimuovere lo sconto.</p>`,
      input: 'number',
      inputLabel: 'Sconto %',
      inputValue: 20,
      inputAttributes: { min: '0', max: '90', step: '1' },
      showCancelButton: true,
      confirmButtonText: 'Applica',
      cancelButtonText: 'Annulla',
      reverseButtons: true,
      buttonsStyling: false,
      customClass: {
        popup: 'cp-swal',
        confirmButton: 'btn btn-primary mx-1',
        cancelButton: 'btn btn-outline-secondary mx-1',
      },
      inputValidator: (value) => {
        const n = Number(value);
        if (Number.isNaN(n) || n < 0 || n > 90) {
          return 'Inserisci un valore tra 0 e 90';
        }
        return null;
      },
    });
    if (!result.isConfirmed) {
      return;
    }
    const pct = Math.max(0, Math.min(90, Math.floor(Number(result.value) || 0)));
    this.discountBusy = true;
    this.admin.bulkDiscountProducts(ids, pct).subscribe({
      next: (data) => {
        this.discountBusy = false;
        this.notify.success(
          pct > 0
            ? `Sconto ${pct}% su ${data.updated} prodotti.`
            : `Sconto rimosso da ${data.updated} prodotti.`
        );
        this.load();
      },
      error: (err) => {
        this.discountBusy = false;
        this.notify.error(extractErrorMessage(err, 'Applicazione sconto non riuscita.'));
      },
    });
  }
}
