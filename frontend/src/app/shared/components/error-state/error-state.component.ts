import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-error-state',
  templateUrl: './error-state.component.html',
  styleUrls: ['./error-state.component.scss'],
})
export class ErrorStateComponent {
  @Input() title = 'Qualcosa è andato storto';
  @Input() message = 'Impossibile caricare i dati. Riprova tra poco.';
  @Input() showRetry = true;
  @Output() retry = new EventEmitter<void>();
}
