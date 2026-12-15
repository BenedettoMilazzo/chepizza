import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, Subscription, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { CartDto, CartItemDto, CartService } from '../../services/cart.service';
import { CheckoutDraft, CheckoutService } from '../../services/checkout.service';
import { AddressSuggestion, DeliveryService } from '../../services/delivery.service';
import { OrderService } from '../../services/order.service';
import { AvailabilitySlot, FulfillmentMethod, PaymentMethod } from '../../models/order.model';
import { AuthService } from '../../services/auth.service';
import { User } from '../../models';
import { productImageUrl } from '../../utils/media-url';

@Component({
  selector: 'app-checkout-page',
  templateUrl: './checkout-page.component.html',
  styleUrls: ['./checkout-page.component.scss'],
})
export class CheckoutPageComponent implements OnInit, OnDestroy {
  cart: CartDto | null = null;
  draft!: CheckoutDraft;
  slots: AvailabilitySlot[] = [];
  slotsClosed = false;
  slotsClosedReason: string | null = null;
  loading = true;
  submitting = false;
  error: string | null = null;
  user: User | null = null;
  contactsLocked = false;
  stepLabels = [
    'Modalità',
    'Indirizzo',
    'Orario',
    'Contatti',
    'Pagamento',
    'Riepilogo',
  ];

  addressQuery = '';
  addressSuggestions: AddressSuggestion[] = [];
  addressSuggestOpen = false;
  addressSuggestLoading = false;
  addressSuggestProvider: string | null = null;
  addressSuggestError: string | null = null;
  addressResolving = false;

  private subs = new Subscription();
  private didPrefillContacts = false;
  private readonly addressQuery$ = new Subject<string>();

  constructor(
    private readonly cartService: CartService,
    public readonly checkout: CheckoutService,
    private readonly delivery: DeliveryService,
    private readonly orders: OrderService,
    private readonly auth: AuthService,
    private readonly router: Router
  ) {}

  ngOnInit(): void {
    this.subs.add(this.checkout.draft$.subscribe((d) => (this.draft = d)));
    this.subs.add(
      this.cartService.cart$.subscribe((c) => {
        this.cart = c;
        this.loading = false;
      })
    );
    this.cartService.refresh().subscribe({
      error: () => {
        this.error = 'Impossibile caricare il carrello.';
        this.loading = false;
      },
    });

    this.subs.add(
      this.auth.currentUser$.subscribe((user) => {
        this.user = user;
        if (user) {
          this.prefillFromUser(user);
          this.contactsLocked = true;
        } else {
          this.contactsLocked = false;
          this.didPrefillContacts = false;
        }
      })
    );

    this.subs.add(
      this.addressQuery$
        .pipe(
          debounceTime(320),
          distinctUntilChanged(),
          tap((q) => {
            const query = q.trim();
            if (query.length < 3) {
              this.addressSuggestions = [];
              this.addressSuggestOpen = false;
              this.addressSuggestLoading = false;
              this.addressSuggestProvider = null;
              this.addressSuggestError = null;
            } else {
              this.addressSuggestLoading = true;
              this.addressSuggestError = null;
            }
          }),
          switchMap((q) => {
            const query = q.trim();
            if (query.length < 3) {
              return of({ provider: 'none', suggestions: [] as AddressSuggestion[] });
            }
            return this.delivery.addressAutocomplete(query).pipe(
              catchError(() => {
                this.addressSuggestError = 'Autocomplete non disponibile. Compila i campi manualmente.';
                return of({ provider: 'none', suggestions: [] as AddressSuggestion[] });
              })
            );
          })
        )
        .subscribe((res) => {
          this.addressSuggestLoading = false;
          this.addressSuggestProvider = res.provider === 'none' ? null : res.provider;
          this.addressSuggestions = res.suggestions || [];
          this.addressSuggestOpen = this.addressSuggestions.length > 0;
        })
    );
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest?.('.address-autocomplete')) {
      this.addressSuggestOpen = false;
    }
  }

  onAddressQueryInput(value: string): void {
    this.addressQuery = value;
    this.addressQuery$.next(value || '');
  }

  onStreetManualInput(): void {
    this.checkout.patch({ address: this.draft.address });
    const composed = [this.draft.address.street, this.draft.address.street_number, this.draft.address.city]
      .filter(Boolean)
      .join(' ');
    if (composed.trim().length >= 3) {
      this.addressQuery = composed;
      this.addressQuery$.next(composed);
    }
  }

  selectAddressSuggestion(suggestion: AddressSuggestion): void {
    if (suggestion.needs_resolve || (suggestion.provider === 'google' && !suggestion.street)) {
      this.addressResolving = true;
      this.delivery.addressResolve(suggestion.provider, suggestion.id).subscribe({
        next: (resolved) => {
          this.addressResolving = false;
          this.applyAddressSuggestion(resolved || suggestion);
        },
        error: () => {
          this.addressResolving = false;
          this.applyAddressSuggestion(suggestion);
          this.error = 'Dettaglio indirizzo incompleto: controlla i campi.';
        },
      });
      return;
    }
    this.applyAddressSuggestion(suggestion);
  }

  private applyAddressSuggestion(suggestion: AddressSuggestion): void {
    const next = {
      ...this.draft.address,
      street: suggestion.street || this.draft.address.street || suggestion.label.split(',')[0]?.trim() || '',
      street_number: suggestion.street_number || this.draft.address.street_number || '',
      city: suggestion.city || this.draft.address.city || '',
      province: suggestion.province || this.draft.address.province || '',
      postal_code: suggestion.postal_code || this.draft.address.postal_code || '',
    };
    this.checkout.patch({ address: next, addressServiceable: null });
    this.addressQuery = suggestion.label;
    this.addressSuggestions = [];
    this.addressSuggestOpen = false;
    this.error = null;
  }

  get isAuthenticated(): boolean {
    return !!this.user;
  }

  get userDisplayName(): string {
    if (!this.user) {
      return '';
    }
    const parts = [this.user.first_name, this.user.last_name].filter(Boolean);
    return parts.length ? parts.join(' ') : this.user.name || this.user.email;
  }

  private prefillFromUser(user: User): void {
    if (this.didPrefillContacts) {
      return;
    }
    const phone = user.phone_mobile || user.phone || '';
    const name =
      [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.name || '';
    this.checkout.patch({
      guest_name: name || this.draft?.guest_name || '',
      guest_email: user.email || this.draft?.guest_email || '',
      guest_phone: phone || this.draft?.guest_phone || '',
    });
    this.didPrefillContacts = true;
  }

  unlockContacts(): void {
    this.contactsLocked = false;
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get step(): number {
    return this.draft.step;
  }

  get isDelivery(): boolean {
    return this.draft.fulfillment_method === 'delivery';
  }

  get cartTotal(): number {
    return Number(this.cart?.total ?? 0);
  }

  cartItemImage(item: CartItemDto): string {
    const img = item.product?.image;
    return productImageUrl(img?.path, img?.url);
  }

  get estimatedTotal(): number {
    const fee = this.isDelivery ? Number(this.draft.zoneFee || 0) : 0;
    return this.cartTotal + fee;
  }

  selectMethod(method: FulfillmentMethod): void {
    this.checkout.patch({
      fulfillment_method: method,
      payment_method: null,
      addressServiceable: method === 'pickup' ? true : null,
    });
  }

  nextFromMethod(): void {
    if (!this.draft.fulfillment_method) {
      this.error = 'Scegli consegna o ritiro.';
      return;
    }
    this.error = null;
    this.checkout.patch({ step: this.isDelivery ? 2 : 3 });
    if (!this.isDelivery) {
      this.loadSlots();
    }
  }

  checkAddress(): void {
    const cap = this.draft.address.postal_code?.trim();
    if (!cap || !this.draft.address.street || !this.draft.address.city) {
      this.error = 'Compila indirizzo, città e CAP.';
      return;
    }
    this.error = null;
    this.delivery.checkAddress(cap, this.draft.address.city).subscribe({
      next: (res) => this.applyAddressCheck(res),
      error: (err) => {
        const data = err?.error?.data;
        if (data && data.serviceable === false) {
          this.applyAddressCheck(data);
          return;
        }
        this.error = err?.error?.message || 'Verifica indirizzo non riuscita.';
      },
    });
  }

  private applyAddressCheck(res: {
    serviceable: boolean;
    delivery_fee?: number | string | null;
    min_order_amount?: number | string | null;
    zone?: { delivery_fee?: number | string; min_order_amount?: number | string } | null;
    message?: string | null;
  }): void {
    if (!res.serviceable) {
      this.checkout.patch({ addressServiceable: false, zoneFee: 0 });
      this.error = res.message || 'Zona non servita.';
      return;
    }
    const fee = Number(res.delivery_fee ?? res.zone?.delivery_fee ?? 0);
    const min = Number(res.min_order_amount ?? res.zone?.min_order_amount ?? 0);
    if (this.cartTotal < min) {
      this.error = `Ordine minimo per la zona: € ${min.toFixed(2)}`;
      this.checkout.patch({ addressServiceable: false, zoneFee: fee, zoneMinOrder: min });
      return;
    }
    this.error = null;
    this.checkout.patch({
      addressServiceable: true,
      zoneFee: fee,
      zoneMinOrder: min,
      step: 3,
    });
    this.loadSlots();
  }

  loadSlots(): void {
    if (!this.draft.fulfillment_method) {
      return;
    }
    this.delivery.availability(this.draft.fulfillment_method).subscribe({
      next: (res) => {
        this.slots = res.slots;
        this.slotsClosed = res.closed;
        this.slotsClosedReason = res.reason;
        if (res.closed) {
          this.checkout.patch({ scheduled_for: null });
        }
      },
      error: () => {
        this.slots = [];
        this.slotsClosed = false;
        this.slotsClosedReason = null;
      },
    });
  }

  selectSlot(slot: AvailabilitySlot): void {
    this.checkout.patch({ scheduled_for: slot.starts_at });
  }

  nextFromSlot(): void {
    if (!this.draft.scheduled_for && this.slots.length) {
      this.error = 'Seleziona uno slot orario.';
      return;
    }
    this.error = null;
    this.checkout.patch({ step: 4 });
  }

  nextFromContacts(): void {
    const name = this.draft.guest_name?.trim() || '';
    const email = this.draft.guest_email?.trim() || '';
    const phone = this.draft.guest_phone?.trim() || '';
    if (!name || !email || !phone) {
      this.error = 'Nome, email e telefono sono obbligatori.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email)) {
      this.error = 'Inserisci un’email valida.';
      return;
    }
    const digits = phone.replace(/\D+/g, '');
    if (digits.length < 8 || digits.length > 15 || !/\d/.test(phone) || /[a-zA-Z]/.test(phone)) {
      this.error = 'Inserisci un telefono valido (solo numeri, almeno 8 cifre).';
      return;
    }
    this.error = null;
    this.checkout.patch({ step: 5 });
  }

  selectPayment(method: PaymentMethod): void {
    this.checkout.patch({ payment_method: method });
  }

  availablePayments(): PaymentMethod[] {
    if (this.draft.fulfillment_method === 'delivery') {
      return ['cash_on_delivery', 'stripe'];
    }
    if (this.draft.fulfillment_method === 'pickup') {
      return ['pay_on_pickup', 'stripe'];
    }
    return [];
  }

  nextFromPayment(): void {
    if (!this.draft.payment_method) {
      this.error = 'Seleziona un metodo di pagamento.';
      return;
    }
    this.error = null;
    this.checkout.patch({ step: 6 });
  }

  back(): void {
    this.error = null;
    let step = this.step - 1;
    if (!this.isDelivery && step === 2) {
      step = 1;
    }
    this.checkout.patch({ step: Math.max(1, step) });
  }

  submit(): void {
    if (!this.draft.accept_terms) {
      this.error = 'Devi accettare i termini e condizioni.';
      return;
    }
    if (!this.cart?.items?.length) {
      this.error = 'Il carrello è vuoto.';
      return;
    }
    this.submitting = true;
    this.error = null;
    this.orders.create(this.checkout.toPayload()).subscribe({
      next: (res) => {
        this.submitting = false;
        this.cartService.refresh().subscribe({ error: () => undefined });
        const token = res.confirmation_token || res.order.confirmation_token;
        if (res.checkout_url) {
          window.location.href = res.checkout_url;
          return;
        }
        this.checkout.reset();
        void this.router.navigate(['/ordine', res.order.number, 'confermato'], {
          queryParams: token ? { token } : {},
        });
      },
      error: (err) => {
        this.submitting = false;
        const msg = err?.error?.message;
        const fields = err?.error?.errors;
        this.error =
          msg ||
          (fields ? Object.values(fields).flat().join(' ') : null) ||
          'Invio ordine non riuscito.';
      },
    });
  }

  paymentLabel(method: PaymentMethod): string {
    switch (method) {
      case 'cash_on_delivery':
        return 'Paga alla consegna';
      case 'pay_on_pickup':
        return 'Paga al ritiro';
      case 'stripe':
        return 'Carta online (Stripe)';
    }
  }
}
