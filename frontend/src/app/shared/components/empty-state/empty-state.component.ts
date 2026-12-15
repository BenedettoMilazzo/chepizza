import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  templateUrl: './empty-state.component.html',
  styleUrls: ['./empty-state.component.scss'],
})
export class EmptyStateComponent {
  @Input() title = 'Nessun risultato';
  @Input() message = 'Non abbiamo trovato elementi da mostrare.';
  @Input() icon = 'bi-inbox';
}
