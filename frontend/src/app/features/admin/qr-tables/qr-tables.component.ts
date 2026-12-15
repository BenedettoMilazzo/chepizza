import { Component, ElementRef, HostListener, OnInit, ViewChild } from '@angular/core';
import { AdminService, QrTableDto } from '../../../services/admin.service';
import { NotifyService } from '../../../services/notify.service';
import { extractErrorMessage } from '../admin-utils';
import { environment } from '../../../../environments/environment';
import { resolveMediaUrl } from '../../../utils/media-url';

@Component({
  selector: 'app-admin-qr-tables',
  templateUrl: './qr-tables.component.html',
  styleUrls: ['./qr-tables.component.scss'],
})
export class QrTablesComponent implements OnInit {
  @ViewChild('floorMap') floorMapRef?: ElementRef<HTMLElement>;

  loading = true;
  saving = false;
  uploading = false;
  placing = false;
  error: string | null = null;

  menuUrl = '';
  menuQrUrl = '';
  floorPlanUrl: string | null = null;
  tablesCount = 0;
  tables: QrTableDto[] = [];
  tablesInput = 0;

  /** Default seats when placing a new table on the map. */
  defaultSeats = 2;

  selectedId: number | null = null;
  editSeats = 2;
  editLabel = '';
  panelSaving = false;

  private dragId: number | null = null;
  private dragMoved = false;
  private skipNextMapClick = false;

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  get selected(): QrTableDto | null {
    if (this.selectedId == null) {
      return null;
    }
    return this.tables.find((t) => t.id === this.selectedId) ?? null;
  }

  get placedTables(): QrTableDto[] {
    return this.tables.filter((t) => t.pos_x != null && t.pos_y != null);
  }

  get unplacedTables(): QrTableDto[] {
    return this.tables.filter((t) => t.pos_x == null || t.pos_y == null);
  }

  media(url: string | null | undefined): string {
    if (!url) {
      return '';
    }
    return resolveMediaUrl(url) || `${environment.mediaUrl}${url}`;
  }

  load(): void {
    this.loading = true;
    this.error = null;
    this.admin.getQrTables().subscribe({
      next: (data) => {
        this.menuUrl = data.menu_url;
        this.menuQrUrl = this.media(data.menu_qr_url);
        this.floorPlanUrl = data.floor_plan_url ? this.media(data.floor_plan_url) : null;
        this.tables = data.tables || [];
        this.tablesCount = data.tables_count ?? this.tables.length;
        this.tablesInput = this.tablesCount;
        if (this.selectedId != null && !this.tables.some((t) => t.id === this.selectedId)) {
          this.clearSelection();
        } else if (this.selected) {
          this.syncPanelFromSelected();
        }
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = extractErrorMessage(err, 'Impossibile caricare QR e tavoli.');
      },
    });
  }

  syncTables(): void {
    const n = Math.max(0, Math.min(80, Math.floor(Number(this.tablesInput) || 0)));
    this.tablesInput = n;
    this.saving = true;
    this.admin.syncQrTables(n).subscribe({
      next: (data) => {
        this.tables = data.tables || [];
        this.tablesCount = data.tables_count ?? this.tables.length;
        this.saving = false;
        this.notify.success(n === 0 ? 'Tavoli disattivati.' : `${n} QR tavolo generati.`);
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.notify.error(extractErrorMessage(err, 'Generazione QR non riuscita.'));
      },
    });
  }

  onFloorSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    const fd = new FormData();
    fd.append('image', file);
    this.uploading = true;
    this.admin.uploadQrFloorPlan(fd).subscribe({
      next: (data) => {
        this.floorPlanUrl = data.floor_plan_url ? this.media(data.floor_plan_url) : null;
        this.uploading = false;
        this.notify.success('Cartina caricata. Clicca sulla mappa per fissare i tavoli.');
        input.value = '';
      },
      error: (err) => {
        this.uploading = false;
        this.notify.error(extractErrorMessage(err, 'Upload cartina non riuscito.'));
        input.value = '';
      },
    });
  }

  removeFloor(): void {
    this.admin.deleteQrFloorPlan().subscribe({
      next: () => {
        this.floorPlanUrl = null;
        this.clearSelection();
        this.notify.success('Cartina rimossa.');
      },
      error: (err) => this.notify.error(extractErrorMessage(err, 'Rimozione non riuscita.')),
    });
  }

  onMapClick(ev: MouseEvent): void {
    if (this.skipNextMapClick) {
      this.skipNextMapClick = false;
      return;
    }
    if (this.placing || this.panelSaving || this.dragId != null) {
      return;
    }
    const target = ev.target as HTMLElement | null;
    if (target?.closest('.floor-marker')) {
      return;
    }
    const pct = this.eventToPercent(ev);
    if (!pct) {
      return;
    }
    const sel = this.selected;
    if (sel && (sel.pos_x == null || sel.pos_y == null)) {
      this.assignPosition(sel.id, pct.x, pct.y);
      return;
    }
    this.placeAt(pct.x, pct.y);
  }

  onMarkerPointerDown(ev: PointerEvent, table: QrTableDto): void {
    ev.preventDefault();
    ev.stopPropagation();
    this.selectTable(table);
    this.dragId = table.id;
    this.dragMoved = false;
    (ev.target as HTMLElement).setPointerCapture?.(ev.pointerId);
  }

  @HostListener('document:pointermove', ['$event'])
  onPointerMove(ev: PointerEvent): void {
    if (this.dragId == null) {
      return;
    }
    const pct = this.eventToPercent(ev);
    if (!pct) {
      return;
    }
    this.dragMoved = true;
    const idx = this.tables.findIndex((t) => t.id === this.dragId);
    if (idx < 0) {
      return;
    }
    this.tables[idx] = {
      ...this.tables[idx],
      pos_x: pct.x,
      pos_y: pct.y,
    };
  }

  @HostListener('document:pointerup', ['$event'])
  onPointerUp(_ev: PointerEvent): void {
    if (this.dragId == null) {
      return;
    }
    const id = this.dragId;
    const moved = this.dragMoved;
    this.dragId = null;
    this.dragMoved = false;
    if (!moved) {
      return;
    }
    this.skipNextMapClick = true;
    const table = this.tables.find((t) => t.id === id);
    if (!table || table.pos_x == null || table.pos_y == null) {
      return;
    }
    this.panelSaving = true;
    this.admin
      .updateQrTable(id, { pos_x: table.pos_x, pos_y: table.pos_y })
      .subscribe({
        next: (updated) => {
          this.replaceTable(updated);
          this.panelSaving = false;
        },
        error: (err) => {
          this.panelSaving = false;
          this.notify.error(extractErrorMessage(err, 'Spostamento non salvato.'));
          this.load();
        },
      });
  }

  selectTable(table: QrTableDto): void {
    this.selectedId = table.id;
    this.syncPanelFromSelected();
  }

  clearSelection(): void {
    this.selectedId = null;
    this.editSeats = this.defaultSeats;
    this.editLabel = '';
  }

  savePanel(): void {
    const sel = this.selected;
    if (!sel) {
      return;
    }
    const seats = Math.max(1, Math.min(20, Math.floor(Number(this.editSeats) || 2)));
    this.editSeats = seats;
    this.panelSaving = true;
    this.admin
      .updateQrTable(sel.id, {
        seats,
        label: this.editLabel.trim() || null,
      })
      .subscribe({
        next: (updated) => {
          this.replaceTable(updated);
          this.syncPanelFromSelected();
          this.panelSaving = false;
          this.notify.success('Tavolo aggiornato.');
        },
        error: (err) => {
          this.panelSaving = false;
          this.notify.error(extractErrorMessage(err, 'Salvataggio non riuscito.'));
        },
      });
  }

  removeSelected(): void {
    const sel = this.selected;
    if (!sel) {
      return;
    }
    void this.notify
      .confirm({
        title: 'Rimuovi tavolo',
        text: `Rimuovere il tavolo ${sel.number} dalla cartina? Il QR verrà disattivato.`,
        confirmText: 'Rimuovi',
        danger: true,
      })
      .then((ok) => {
        if (!ok) {
          return;
        }
        this.panelSaving = true;
        this.admin.deactivateQrTable(sel.id).subscribe({
          next: () => {
            this.tables = this.tables.filter((t) => t.id !== sel.id);
            this.tablesCount = this.tables.length;
            this.tablesInput = this.tablesCount;
            this.clearSelection();
            this.panelSaving = false;
            this.notify.success('Tavolo rimosso.');
          },
          error: (err) => {
            this.panelSaving = false;
            this.notify.error(extractErrorMessage(err, 'Rimozione non riuscita.'));
          },
        });
      });
  }

  downloadMenu(): void {
    this.admin.downloadQrMenu().subscribe({
      next: (blob) => this.saveBlob(blob, 'che-pizza-menu-qr.png'),
      error: (err) => this.notify.error(extractErrorMessage(err, 'Download non riuscito.')),
    });
  }

  downloadTable(n: number): void {
    this.admin.downloadQrTable(n).subscribe({
      next: (blob) => this.saveBlob(blob, `tavolo-${n}-qr.png`),
      error: (err) => this.notify.error(extractErrorMessage(err, 'Download non riuscito.')),
    });
  }

  downloadZip(): void {
    if (!this.tables.length) {
      this.notify.warning('Fissa almeno un tavolo sulla cartina prima di scaricare lo ZIP.');
      return;
    }
    this.admin.downloadQrTablesZip().subscribe({
      next: (blob) => this.saveBlob(blob, 'che-pizza-qr-tavoli.zip'),
      error: (err) => this.notify.error(extractErrorMessage(err, 'Download ZIP non riuscito.')),
    });
  }

  markerStyle(t: QrTableDto): Record<string, string> {
    return {
      left: `${t.pos_x ?? 50}%`,
      top: `${t.pos_y ?? 50}%`,
    };
  }

  private placeAt(posX: number, posY: number): void {
    const seats = Math.max(1, Math.min(20, Math.floor(Number(this.defaultSeats) || 2)));
    this.defaultSeats = seats;
    this.placing = true;
    this.admin.placeQrTable({ pos_x: posX, pos_y: posY, seats }).subscribe({
      next: (table) => {
        this.tables = [...this.tables, table].sort((a, b) => a.number - b.number);
        this.tablesCount = this.tables.length;
        this.tablesInput = this.tablesCount;
        this.selectTable(table);
        this.placing = false;
        this.notify.success(`Tavolo ${table.number} fissato (${table.seats} coperti).`);
      },
      error: (err) => {
        this.placing = false;
        this.notify.error(extractErrorMessage(err, 'Impossibile fissare il tavolo.'));
      },
    });
  }

  private assignPosition(id: number, posX: number, posY: number): void {
    this.panelSaving = true;
    this.admin.updateQrTable(id, { pos_x: posX, pos_y: posY }).subscribe({
      next: (updated) => {
        this.replaceTable(updated);
        this.selectTable(updated);
        this.panelSaving = false;
        this.notify.success(`Tavolo ${updated.number} posizionato sulla cartina.`);
      },
      error: (err) => {
        this.panelSaving = false;
        this.notify.error(extractErrorMessage(err, 'Posizionamento non riuscito.'));
      },
    });
  }

  private eventToPercent(ev: MouseEvent | PointerEvent): { x: number; y: number } | null {
    const el = this.floorMapRef?.nativeElement;
    if (!el) {
      return null;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }
    const x = ((ev.clientX - rect.left) / rect.width) * 100;
    const y = ((ev.clientY - rect.top) / rect.height) * 100;
    return {
      x: Math.max(0, Math.min(100, Math.round(x * 100) / 100)),
      y: Math.max(0, Math.min(100, Math.round(y * 100) / 100)),
    };
  }

  private replaceTable(updated: QrTableDto): void {
    this.tables = this.tables
      .map((t) => (t.id === updated.id ? updated : t))
      .sort((a, b) => a.number - b.number);
  }

  private syncPanelFromSelected(): void {
    const sel = this.selected;
    if (!sel) {
      return;
    }
    this.editSeats = sel.seats ?? 2;
    this.editLabel = sel.label || `Tavolo ${sel.number}`;
  }

  private saveBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
