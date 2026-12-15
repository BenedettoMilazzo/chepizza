import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  TemplateRef,
} from '@angular/core';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NotifyService } from '../../../../services/notify.service';

export interface AdminDataTableColumn<T = any> {
  key: string;
  label: string;
  sortable?: boolean;
  /** plain value extractor for sort/export */
  value?: (row: T) => string | number | boolean | null | undefined;
  /** optional custom cell template; context: { $implicit: row } */
  cellTemplate?: TemplateRef<{ $implicit: T }>;
  className?: string;
  exportable?: boolean;
}

@Component({
  selector: 'app-admin-datatable',
  templateUrl: './admin-datatable.component.html',
  styleUrls: ['./admin-datatable.component.scss'],
})
export class AdminDataTableComponent<T extends { id?: number | string } = any> implements OnChanges {
  @Input() columns: AdminDataTableColumn<T>[] = [];
  @Input() rows: T[] = [];
  @Input() loading = false;
  @Input() title = '';
  @Input() filename = 'export';
  @Input() trackByKey: keyof T | 'id' = 'id';
  @Input() selectable = true;
  @Input() showImport = true;
  @Input() emptyMessage = 'Nessun dato.';

  constructor(private readonly notify: NotifyService) {}
  @Input() pageSize = 25;

  @Output() deleteSelected = new EventEmitter<(number | string)[]>();
  @Output() importRows = new EventEmitter<Record<string, string>[]>();

  search = '';
  sortKey: string | null = null;
  sortDir: 'asc' | 'desc' = 'asc';
  selected = new Set<number | string>();
  page = 1;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['rows']) {
      this.selected.clear();
      this.page = 1;
    }
  }

  get filtered(): T[] {
    const q = this.search.trim().toLowerCase();
    let list = [...(this.rows || [])];
    if (q) {
      list = list.filter((row) =>
        this.columns.some((col) => {
          const v = this.cellValue(row, col);
          return String(v ?? '').toLowerCase().includes(q);
        })
      );
    }
    if (this.sortKey) {
      const col = this.columns.find((c) => c.key === this.sortKey);
      list.sort((a, b) => {
        const av = this.cellValue(a, col!);
        const bv = this.cellValue(b, col!);
        const an = typeof av === 'number' ? av : String(av ?? '').toLowerCase();
        const bn = typeof bv === 'number' ? bv : String(bv ?? '').toLowerCase();
        if (an < bn) return this.sortDir === 'asc' ? -1 : 1;
        if (an > bn) return this.sortDir === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return list;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
  }

  get pageRows(): T[] {
    const start = (this.page - 1) * this.pageSize;
    return this.filtered.slice(start, start + this.pageSize);
  }

  /** Selected row ids for parent bulk actions (discount, etc.). */
  getSelectedIds(): (number | string)[] {
    return [...this.selected];
  }

  get pageRangeLabel(): string {
    const total = this.filtered.length;
    if (!total) return `0 di 0`;
    const from = (this.page - 1) * this.pageSize + 1;
    const to = Math.min(this.page * this.pageSize, total);
    return `${from}–${to} di ${total}`;
  }

  cellValue(row: T, col: AdminDataTableColumn<T>): string | number | boolean | null | undefined {
    if (col?.value) {
      return col.value(row);
    }
    return (row as any)?.[col?.key];
  }

  rowId(row: T): number | string {
    const id = (row as any)?.[this.trackByKey];
    return id ?? JSON.stringify(row);
  }

  toggleSort(col: AdminDataTableColumn<T>): void {
    if (col.sortable === false) return;
    if (this.sortKey === col.key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = col.key;
      this.sortDir = 'asc';
    }
  }

  isSelected(row: T): boolean {
    return this.selected.has(this.rowId(row));
  }

  toggleRow(row: T, checked: boolean): void {
    const id = this.rowId(row);
    if (checked) this.selected.add(id);
    else this.selected.delete(id);
  }

  togglePage(checked: boolean): void {
    this.pageRows.forEach((row) => {
      const id = this.rowId(row);
      if (checked) this.selected.add(id);
      else this.selected.delete(id);
    });
  }

  get allPageSelected(): boolean {
    return this.pageRows.length > 0 && this.pageRows.every((r) => this.selected.has(this.rowId(r)));
  }

  clearSelection(): void {
    this.selected.clear();
  }

  async onDelete(): Promise<void> {
    if (!this.selected.size) {
      return;
    }
    const n = this.selected.size;
    const ok = await this.notify.confirm({
      title: 'Eliminare selezione?',
      text: `Stai per eliminare ${n} element${n === 1 ? 'o' : 'i'}.`,
      confirmText: 'Elimina',
      danger: true,
      icon: 'warning',
    });
    if (!ok) {
      return;
    }
    this.deleteSelected.emit([...this.selected]);
  }

  private exportableColumns(): AdminDataTableColumn<T>[] {
    return this.columns.filter((c) => c.exportable !== false);
  }

  private exportMatrix(): { headers: string[]; data: (string | number)[][] } {
    const cols = this.exportableColumns();
    const headers = cols.map((c) => c.label);
    const data = this.filtered.map((row) =>
      cols.map((c) => {
        const v = this.cellValue(row, c);
        if (v === null || v === undefined) return '';
        if (typeof v === 'boolean') return v ? 'Sì' : 'No';
        return v as string | number;
      })
    );
    return { headers, data };
  }

  exportCsv(): void {
    const { headers, data } = this.exportMatrix();
    const lines = [headers, ...data].map((row) =>
      row
        .map((cell) => {
          const s = String(cell);
          return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(';')
    );
    this.downloadBlob(lines.join('\n'), `${this.filename}.csv`, 'text/csv;charset=utf-8');
  }

  exportExcel(): void {
    const { headers, data } = this.exportMatrix();
    const sheet = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Dati');
    XLSX.writeFile(book, `${this.filename}.xlsx`);
  }

  exportPdf(): void {
    const { headers, data } = this.exportMatrix();
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(12);
    doc.text(this.title || this.filename, 14, 14);
    autoTable(doc, {
      head: [headers],
      body: data.map((r) => r.map(String)),
      startY: 20,
      styles: { fontSize: 8 },
    });
    doc.save(`${this.filename}.pdf`);
  }

  print(): void {
    const { headers, data } = this.exportMatrix();
    const w = window.open('', '_blank');
    if (!w) return;
    const head = headers.map((h) => `<th>${this.escapeHtml(h)}</th>`).join('');
    const body = data
      .map((row) => `<tr>${row.map((c) => `<td>${this.escapeHtml(String(c))}</td>`).join('')}</tr>`)
      .join('');
    w.document.write(`<!doctype html><html><head><title>${this.escapeHtml(this.title || this.filename)}</title>
      <style>body{font-family:system-ui,sans-serif;padding:16px}table{border-collapse:collapse;width:100%}
      th,td{border:1px solid #ccc;padding:6px 8px;font-size:12px}th{background:#f4f1ea;text-align:left}</style>
      </head><body><h1>${this.escapeHtml(this.title || this.filename)}</h1>
      <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
      <script>window.onload=()=>{window.print();}</script></body></html>`);
    w.document.close();
  }

  onImportFile(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const rows = this.parseCsv(text);
      if (rows.length) {
        this.importRows.emit(rows);
      }
      input.value = '';
    };
    reader.readAsText(file);
  }

  private parseCsv(text: string): Record<string, string>[] {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return [];
    const sep = lines[0].includes(';') ? ';' : ',';
    const headers = this.splitCsvLine(lines[0], sep);
    return lines.slice(1).map((line) => {
      const cells = this.splitCsvLine(line, sep);
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h.trim()] = (cells[i] ?? '').trim();
      });
      return obj;
    });
  }

  private splitCsvLine(line: string, sep: string): string[] {
    const out: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === sep && !inQ) {
        out.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }

  private downloadBlob(content: string, name: string, type: string): void {
    const blob = new Blob(['\ufeff' + content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  private escapeHtml(s: string): string {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  goPage(p: number): void {
    this.page = Math.min(this.totalPages, Math.max(1, p));
  }
}
