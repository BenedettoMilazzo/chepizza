import { Component, OnInit, TemplateRef, ViewChild } from '@angular/core';
import { AdminService, AdminGalleryItem } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { AdminDataTableColumn } from '../shared/admin-datatable/admin-datatable.component';
import { extractErrorMessage } from '../admin-utils';

@Component({
  selector: 'app-admin-gallery-list',
  templateUrl: './gallery-list.component.html',
  styleUrls: ['./gallery-list.component.scss'],
})
export class GalleryListComponent implements OnInit {
  @ViewChild('thumbTpl', { static: true }) thumbTpl!: TemplateRef<{ $implicit: AdminGalleryItem }>;
  @ViewChild('visibleTpl', { static: true }) visibleTpl!: TemplateRef<{ $implicit: AdminGalleryItem }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: AdminGalleryItem }>;

  loading = true;
  uploading = false;
  error: string | null = null;
  items: AdminGalleryItem[] = [];
  columns: AdminDataTableColumn<AdminGalleryItem>[] = [];

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.columns = [
      { key: 'thumb', label: 'Anteprima', sortable: false, exportable: false, cellTemplate: this.thumbTpl },
      { key: 'title', label: 'Titolo', value: (i) => i.title || '—' },
      { key: 'alt', label: 'Alt', value: (i) => i.alt || '—' },
      { key: 'sort_order', label: 'Ordine', value: (i) => i.sort_order },
      { key: 'is_visible', label: 'Visibile', value: (i) => (i.is_visible ? 'Sì' : 'No'), cellTemplate: this.visibleTpl },
      { key: 'actions', label: '', sortable: false, exportable: false, cellTemplate: this.actionsTpl, className: 'text-end' },
    ];
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.admin.getGallery().subscribe({
      next: (items) => {
        this.items = items;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare la gallery.');
      },
    });
  }

  onFiles(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    if (!files.length) return;
    this.uploading = true;
    let pending = files.length;
    files.forEach((file) => {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('title', file.name.replace(/\.[^.]+$/, ''));
      this.admin.uploadGalleryImage(fd).subscribe({
        next: () => {
          pending -= 1;
          if (pending <= 0) {
            this.uploading = false;
            this.notify.success(files.length === 1 ? 'Immagine caricata.' : `${files.length} immagini caricate.`);
            this.load();
          }
        },
        error: (err) => {
          pending -= 1;
          this.error = extractErrorMessage(err, 'Upload non riuscito.');
          this.notify.error(this.error);
          if (pending <= 0) {
            this.uploading = false;
            this.load();
          }
        },
      });
    });
    input.value = '';
  }

  onBulkDelete(ids: (number | string)[]): void {
    this.admin.bulkDeleteGallery(ids.map(Number)).subscribe({
      next: () => {
        this.notify.success(`${ids.length} immagini eliminate.`);
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }

  async remove(item: AdminGalleryItem): Promise<void> {
    const ok = await this.notify.confirm({
      title: 'Eliminare immagine?',
      text: 'L’immagine verrà rimossa dalla gallery.',
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.admin.deleteGalleryItem(item.id).subscribe({
      next: () => {
        this.notify.success('Immagine eliminata.');
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Eliminazione non riuscita.');
        this.notify.error(this.error);
      },
    });
  }

  toggleVisible(item: AdminGalleryItem): void {
    const next = !item.is_visible;
    this.admin.updateGalleryItem(item.id, { is_visible: next }).subscribe({
      next: () => {
        this.notify.success(next ? 'Immagine resa visibile.' : 'Immagine nascosta.');
        this.load();
      },
      error: (err) => {
        this.error = extractErrorMessage(err, 'Aggiornamento non riuscito.');
        this.notify.error(this.error);
      },
    });
  }
}
