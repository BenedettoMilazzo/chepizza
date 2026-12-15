# Stato FASE 5 — Ordini e checkout (2026-10-27)

## Completato

### Backend
- `OrderService` + `OrderStateMachine`
- `POST /api/v1/orders` con idempotency, snapshot prezzi, clear carrello
- Delivery: zones, check-address, availability
- Stripe gateway + webhook controller (test keys / mock locale)
- Mail `OrderReceived` via queue (MAIL_MAILER=log)
- Conferma ordine con `access_token`
- Test: **OrderApiTest 11/11**, **CartApiTest 7/7**

### Frontend
- Checkout stepper 6 passi (modalità → indirizzo → orario → contatti → pagamento → riepilogo)
- `/ordine/:numero/confermato?token=…`
- Build development OK

## Smoke API eseguiti
- Ospite ritiro + `pay_on_pickup` → ordine `confirmed`, pagamento `pending`
- Conferma con token OK
- Doppia POST con stesso Idempotency-Key → stesso numero ordine
- CAP `80121` servito (fee 2.50, min 12.00)

## Stripe
Impostare in `backend/.env` (solo test):

```
STRIPE_KEY=pk_test_...
STRIPE_SECRET=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_CURRENCY=eur
FRONTEND_URL=http://localhost:4200
```

Senza chiavi, `payment_method=stripe` restituisce 422. COD / paga al ritiro funzionano subito.

## Note operative
- Consegna: ordine minimo zona Centro Napoli €12 (aggiungere più articoli se testi delivery con sola Margherita).
- Verifica UI browser manuale consigliata su `http://127.0.0.1:4200/checkout`.
