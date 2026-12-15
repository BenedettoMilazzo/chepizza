# API Che Pizza — `/api/v1`

Formato risposta:

```json
{
  "data": {},
  "meta": null,
  "message": null,
  "errors": null
}
```

Base URL locale: `http://127.0.0.1:8000/api/v1`

Autenticazione: Bearer token Sanctum (`Authorization: Bearer {token}`) restituito da login/register.  
CORS/Sanctum SPA cookie configurati per `http://localhost:4200` (credenziali abilitate).

## Pubbliche

| Method | Path | Stato |
|--------|------|-------|
| GET | `/health` | Attivo |
| GET | `/settings` | Attivo |
| GET | `/categories` | Attivo |
| GET | `/products` | Attivo (paginato, filtri) |
| GET | `/products/{slug}` | Attivo |

### Query prodotti

- `category` — slug categoria
- `q` — ricerca testo
- `featured` — `1`
- `available` — `1`
- `sort` — `price_asc`, `price_desc`, `name`, `featured`
- `page`, `per_page`

## Auth

| Method | Path | Stato |
|--------|------|-------|
| POST | `/auth/register` | Attivo |
| POST | `/auth/login` | Attivo (rate limit 5/min per email+IP) |
| POST | `/auth/logout` | Attivo (auth) |
| GET | `/auth/me` | Attivo (auth) |

### Login body

```json
{
  "email": "customer@chepizza.local",
  "password": "password",
  "device_name": "spa"
}
```

### Register body

```json
{
  "name": "Mario Rossi",
  "email": "mario@example.com",
  "password": "password",
  "password_confirmation": "password",
  "phone": "+39..."
}
```

## Seed di sviluppo

| Email | Password | Ruolo |
|-------|----------|-------|
| admin@chepizza.local | password | admin |
| customer@chepizza.local | password | customer |

## Carrello

| Method | Path | Note |
|--------|------|------|
| GET | `/cart` | Header opzionale `X-Cart-Token` |
| POST | `/cart/items` | Body: `product_id`, `quantity`, `notes`, `option_ids` |
| PATCH | `/cart/items/{id}` | `quantity`, `notes`, `option_ids` |
| DELETE | `/cart/items/{id}` | |
| DELETE | `/cart` | Svuota |
| POST | `/cart/merge` | Auth — unisce carrello guest |
| POST | `/coupons/validate` | `{ "code": "WELCOME10", "apply": false }` |

Il prezzo unitario è sempre ricalcolato dal server. Nuovi guest ricevono `guest_token` nel JSON e header `X-Cart-Token`.

## Ordini & checkout

| Method | Path | Note |
|--------|------|------|
| POST | `/orders` | Crea ordine dal carrello (`X-Cart-Token` / auth). Header opzionale `Idempotency-Key`. |
| GET | `/orders/{number}/confirmation` | Owner autenticato **oppure** `?token=` (access_token restituito alla creazione) |

### POST `/orders` body (esempio pickup)

```json
{
  "fulfillment_method": "pickup",
  "payment_method": "pay_on_pickup",
  "guest_name": "Mario Rossi",
  "guest_email": "mario@example.com",
  "guest_phone": "+39333111222",
  "customer_notes": "poco sale",
  "scheduled_for": null
}
```

### POST `/orders` body (esempio delivery COD)

```json
{
  "fulfillment_method": "delivery",
  "payment_method": "cash_on_delivery",
  "guest_name": "Mario Rossi",
  "guest_email": "mario@example.com",
  "guest_phone": "+39333111222",
  "address": {
    "street": "Via Toledo",
    "civic": "10",
    "city": "Napoli",
    "postal_code": "80121"
  }
}
```

`payment_method`: `cash_on_delivery` (solo delivery) | `pay_on_pickup` (solo pickup) | `stripe`.

Risposta: riepilogo ordine + `access_token` + eventuale `checkout_url` (Stripe). Totali sempre calcolati server-side. COD/pickup → `status=confirmed`, `payment_status=pending`. Stripe → `pending_payment` + Checkout Session.

## Delivery

| Method | Path | Note |
|--------|------|------|
| GET | `/delivery/zones` | Zone attive (sanitizzate) |
| POST | `/delivery/check-address` | `{ "postal_code": "80121" }` → serviceable, fee, min_order |
| GET | `/delivery/availability` | Query `date`, `method` → finestre orari + slot |

## Webhooks

| Method | Path | Note |
|--------|------|------|
| POST | `/webhooks/stripe` | Verifica firma (`STRIPE_WEBHOOK_SECRET`); idempotente su `webhook_events` |

Eventi gestiti: `checkout.session.completed` → paid + confirmed; fallimenti → `failed_payment`.

## Admin

Middleware: `auth:sanctum` + `role:admin,staff` (ordini, dashboard, catalogo, clienti) oppure `role:admin` (coupon, zone, settings).

| Method | Path | Ruoli | Note |
|--------|------|-------|------|
| GET | `/admin/dashboard` | admin, staff | Metriche; query `from`/`to` (default ultimi 7 giorni) |
| GET\|POST | `/admin/categories` | admin, staff | Lista / crea |
| GET\|PUT\|PATCH\|DELETE | `/admin/categories/{id}` | admin, staff | |
| GET\|POST | `/admin/products` | admin, staff | `?trashed=1`, filtri `q`, `category_id` |
| GET\|PUT\|PATCH\|DELETE | `/admin/products/{id}` | admin, staff | Core fields + nested `option_groups` opzionale |
| POST | `/admin/products/{id}/images` | admin, staff | File `image` (public disk) oppure `path` URL |
| GET | `/admin/orders` | admin, staff | Filtri: `status`, `payment_status`, `fulfillment_method`, `q`, `date_from`, `date_to` |
| GET | `/admin/orders/{id}` | admin, staff | Items, history, payment |
| PATCH | `/admin/orders/{id}/status` | admin, staff | `{ "status", "note?" }` via OrderStateMachine |
| GET | `/admin/customers` | admin, staff | Solo ruolo customer |
| GET | `/admin/customers/{id}` | admin, staff | Indirizzi + ordini recenti |
| CRUD | `/admin/coupons` | admin | |
| CRUD | `/admin/delivery-zones` | admin | |
| GET\|PUT | `/admin/settings` | admin | GET mappa key→value; PUT `{ "settings": { "restaurant": {...}, ... } }` |

### Dashboard sample

```json
{
  "data": {
    "orders_today": 3,
    "orders_pending_confirmation": 2,
    "preparing": 1,
    "completed_today": 0,
    "revenue": {
      "from": "2026-10-21T00:00:00+00:00",
      "to": "2026-10-27T23:59:59+00:00",
      "total": "45.50",
      "orders_count": 3
    },
    "average_order_value": "15.17",
    "top_products": [
      { "product_id": 1, "product_name": "Margherita", "qty": 4, "revenue": "26.00" }
    ],
    "fulfillment_breakdown": { "delivery": 1, "pickup": 2 }
  },
  "meta": null,
  "message": null,
  "errors": null
}
```

Revenue: somma `total` dove `payment_status=paid` **oppure** COD/pay_on_pickup con status ≥ confirmed (esclusi cancelled/failed).

### PATCH ordine status

Transizioni consentite dalla state machine (es. `confirmed` → `preparing`). Transizione non valida → **422**.

## Stripe setup

Env: `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY=eur`, `STRIPE_KEY` (publishable, frontend).  
Senza `STRIPE_SECRET`, `payment_method=stripe` risponde **422** «Stripe non configurato». In `local` con `STRIPE_MOCK=true` è disponibile un checkout mock.

## In lavorazione (fasi successive)

Area account cliente, UI admin frontend collegata.
