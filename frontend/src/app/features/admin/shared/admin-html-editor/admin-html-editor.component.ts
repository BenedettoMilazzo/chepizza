import {
  Component,
  ElementRef,
  forwardRef,
  Input,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { AdminService } from '../../../../services/admin.service';
import { NotifyService } from '../../../../services/notify.service';
import { extractErrorMessage } from '../../admin-utils';

@Component({
  selector: 'app-admin-html-editor',
  templateUrl: './admin-html-editor.component.html',
  styleUrls: ['./admin-html-editor.component.scss'],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => AdminHtmlEditorComponent),
      multi: true,
    },
  ],
})
export class AdminHtmlEditorComponent implements ControlValueAccessor, OnDestroy {
  @Input() rows = 14;
  @Input() placeholder = '<p>Contenuto della pagina…</p>';
  @Input() generateContext = 'pagina del sito pizzeria Che Pizza Catania';

  @ViewChild('visual') visualRef?: ElementRef<HTMLDivElement>;

  mode: 'visual' | 'code' = 'visual';
  disabled = false;
  value = '';
  showInsert = false;
  insertCode = '';
  showGenerate = false;
  generatePrompt = '';
  generating = false;

  private onChange: (v: string) => void = () => undefined;
  onTouched: () => void = () => undefined;

  constructor(
    private readonly admin: AdminService,
    private readonly notify: NotifyService
  ) {}

  ngOnDestroy(): void {
    /* noop */
  }

  writeValue(value: string | null): void {
    this.value = value || '';
    queueMicrotask(() => this.syncVisualFromValue());
  }

  registerOnChange(fn: (v: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  setMode(mode: 'visual' | 'code'): void {
    if (mode === this.mode) {
      return;
    }
    if (mode === 'code') {
      this.pullFromVisual();
    }
    this.mode = mode;
    if (mode === 'visual') {
      queueMicrotask(() => this.syncVisualFromValue());
    }
  }

  onVisualInput(): void {
    this.pullFromVisual();
  }

  onCodeInput(ev: Event): void {
    const el = ev.target as HTMLTextAreaElement;
    this.commit(el.value);
  }

  exec(command: string, value?: string): void {
    if (this.disabled || this.mode !== 'visual') {
      return;
    }
    this.visualRef?.nativeElement.focus();
    document.execCommand(command, false, value);
    this.pullFromVisual();
    this.onTouched();
  }

  promptLink(): void {
    if (this.disabled) {
      return;
    }
    const url = window.prompt('URL del link', 'https://');
    if (!url) {
      return;
    }
    this.exec('createLink', url);
  }

  openInsert(): void {
    this.insertCode = '';
    this.showInsert = true;
  }

  closeInsert(): void {
    this.showInsert = false;
  }

  confirmInsert(): void {
    const snippet = (this.insertCode || '').trim();
    if (!snippet) {
      this.showInsert = false;
      return;
    }
    if (this.mode === 'code') {
      const next = (this.value || '') + (this.value ? '\n' : '') + snippet;
      this.commit(next);
    } else {
      this.visualRef?.nativeElement.focus();
      document.execCommand('insertHTML', false, snippet);
      this.pullFromVisual();
    }
    this.showInsert = false;
    this.onTouched();
  }

  openGenerate(): void {
    this.generatePrompt = '';
    this.showGenerate = true;
  }

  closeGenerate(): void {
    this.showGenerate = false;
  }

  runGenerate(): void {
    const prompt = (this.generatePrompt || '').trim();
    if (!prompt) {
      this.notify.warning('Descrivi cosa generare.');
      return;
    }
    this.generating = true;
    this.admin
      .generateHtml({
        prompt,
        context: this.generateContext,
        current_html: this.value || undefined,
      })
      .subscribe({
        next: (res) => {
          this.generating = false;
          const html = (res.html || '').trim();
          if (!html) {
            this.notify.error('Nessun HTML generato.');
            return;
          }
          this.commit(html);
          this.syncVisualFromValue();
          this.showGenerate = false;
          this.notify.success('HTML generato e inserito.');
        },
        error: (err) => {
          this.generating = false;
          this.notify.error(extractErrorMessage(err, 'Generazione non riuscita. Controlla OpenAI in Impostazioni.'));
        },
      });
  }

  private pullFromVisual(): void {
    const html = this.visualRef?.nativeElement?.innerHTML ?? this.value;
    this.commit(html === '<br>' ? '' : html);
  }

  private syncVisualFromValue(): void {
    const el = this.visualRef?.nativeElement;
    if (!el || this.mode !== 'visual') {
      return;
    }
    if (el.innerHTML !== this.value) {
      el.innerHTML = this.value || '';
    }
  }

  private commit(next: string): void {
    this.value = next;
    this.onChange(next);
  }
}
