import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { Category } from '../../../models';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage } from '../admin-utils';

@Component({
  selector: 'app-admin-category-list',
  templateUrl: './category-list.component.html',
  styleUrls: ['./category-list.component.scss'],
})
export class CategoryListComponent implements OnInit {
  @ViewChild('activeTpl', { static: true }) activeTpl!: TemplateRef<{ $implicit: Category }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: Category }>;

  loading = true;
  error: string | null = null;
  categories: Category[] = [];
  columns: AdminDataTableColumn<Category>[] = [];

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      { key: 'name', label: 'Nome', value: (c) => c.name },
      { key: 'slug', label: 'Slug', value: (c) => c.slug },
      { key: 'sort_order', label: 'Ordine', value: (c) => c.sort_order },
      {
        key: 'is_active',
        label: 'Attiva',
        value: (c) => (c.is_active === false ? 'No' : 'Sì'),
        cellTemplate: this.activeTpl,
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
    this.admin.getCategories({ per_page: 200 }).subscribe({
      next: (res) => {
        this.categories = res.data || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare le categorie.');
      },
    });
  }

  async remove(cat: Category): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare categoria?',
      text: `«${cat.name}» verrà eliminata.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteCategory(cat.id).subscribe({
      next: () => {
        this.notify.success('Categoria eliminata.');
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }

  async onBulkDelete(ids: (number | string)[]): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare selezione?',
      text: `Stai per eliminare ${ids.length} categorie.`,
      confirmText: 'Elimina tutte',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.bulkDeleteCategories(ids.map(Number)).subscribe({
      next: () => {
        this.notify.success(`${ids.length} categorie eliminate.`);
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }
}
