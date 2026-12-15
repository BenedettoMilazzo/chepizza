# Piano tecnico esecutivo — Che Pizza E-Commerce

**Fasi:** 1 (Audit) + 2 (Architettura)  
**Data:** 2026-10-27  
**Workspace:** `c:\xampp\htdocs\che_pizza`  
**Stato:** in attesa di approvazione prima della FASE 3 (Fondamenta)

---

## 1. Esito audit (FASE 1)

### 1.1 Stato del repository

| Voce | Risultato |
|------|-----------|
| Contenuto workspace | **Vuoto** (0 file al momento dell’audit; creata solo `docs/`) |
| Git | Non inizializzato |
| Progetto Angular/Laravel esistente | Assente |
| Rischio sovrascrittura | **Nullo** — greenfield |

Decisione proposta: usare la root `che_pizza/` come monorepo (equivalente a `pizzeria-ecommerce/`), senza sottocartella annidata ridondante.

```
che_pizza/
  frontend/          # Angular 16 SPA
  backend/           # Laravel 10 API
  docs/
  README.md
  .gitignore
  docker-compose.yml # opzionale, fase successiva
```

### 1.2 Ambiente locale rilevato

| Componente | Versione / stato | Compatibilità target |
|------------|------------------|----------------------|
| PHP | 8.2.12 (XAMPP) | OK per Laravel 10 |
| Estensioni PHP | pdo_mysql, openssl, mbstring, tokenizer, xml, ctype, json, bcmath, fileinfo, curl | OK |
| Composer | 2.6.6 | OK |
| MariaDB | 10.4.32 (`C:\xampp\mysql\bin\mysql.exe`) | OK (MySQL-compatible) |
| `mysql` in PATH | Assente | Usare path XAMPP o aggiungere al PATH |
| Node.js | **v24.13.1** | **Critico** — Angular 16 richiede Node `^16.14 \|\| >=18.10` (tipicamente 18/20 LTS) |
| npm | 10.8.2 | OK |
| Angular CLI globale | **17.3.17** | Non usare per scaffold; usare `npx @angular/cli@16` |
| nvm / fnm | Assenti | Da installare per Node 20 LTS |
| Spazio disco C: | ~4 GB liberi | **Rischio** — build Angular + vendor Laravel richiedono margine; liberare spazio consigliato |

### 1.3 Riferimenti grafici Testo (verificati)

Pagine accessibili e analizzate:

- Homepage sushi layout: `demo-11.html` (riferimento indicato)
- Homepage pizza layout: `demo-5.html` (più pertinente al dominio)
- Menu sezioni: `menu-3.html`
- Scheda prodotto: `product-single.html`
- Indice template: pagina storefront Testo

**Principi UI da riprendere (implementazione originale, nessun codice proprietario):**

1. Top bar informativa + header sticky con logo, nav, account, carrello
2. Hero fotografico full-width con headline, sottotitolo, CTA “Ordina ora”
3. Blocchi feature (ricette originali / qualità / delivery)
4. Sezione categorie a card o tab
5. Griglia prodotti con immagine, nome, ingredienti brevi, prezzo, “Aggiungi”
6. Liste menu per sezione con prezzo e descrizione
7. Promo / offerte con badge prezzo
8. Testimonial / recensioni
9. CTA delivery (es. garanzia tempi)
10. Location / orari / contatti
11. Footer multi-colonna
12. Scheda prodotto: gallery, prezzo, allergeni, descrizione, related, add to cart

**Adattamento pizzeria italiana:** palette crema/avorio + rosso pomodoro + verde oliva; copy e CTA orientati a conversione (consegna/ritiro); selettore delivery/asporto in evidenza; CTA mobile persistente al menu.

**Asset:** non riusare immagini del template Testo (licenza commerciale). Usare placeholder Unsplash/Pexels con licenza libera o asset forniti dal cliente; in seed marcare chiaramente i dati di esempio.

### 1.4 Criticità di supporto e sicurezza (obbligatorie da documentare)

| Stack | Vincolo progetto | Stato supporto (ott 2026) | Impatto |
|-------|------------------|---------------------------|---------|
| **Angular 16** | Obbligatorio | **EOL** (fine supporto LTS ~nov 2024) | Rischio CVE non patchati su deploy pubblico |
| **Laravel 10** | Obbligatorio | **EOL** (feb 2025) | Stesso rischio lato backend |
| **PHP 8.2** | Presente | Security support fino a dic 2026 circa | Accettabile a breve; pianificare 8.3/8.4 |
| **MariaDB 10.4** | Presente | EOL | Funzionale in dev; in produzione preferire 10.11+/11.x |

**Raccomandazione futura (fuori scope attuale):** Angular 18/19 LTS + Laravel 11/12. Il progetto rispetterà Angular 16 + Laravel 10 come richiesto; il README segnalerà esplicitamente il rischio.

### 1.5 Rischi tecnici operativi

1. **Node 24 vs Angular 16** — build/serve possono fallire o comportarsi in modo imprevedibile. Mitigazione: installare Node 20 LTS via nvm-windows o fnm prima dello scaffold.
2. **CLI Angular 17 globale** — rischio di generare progetto v17. Mitigazione: `npx -y @angular/cli@16 new ...`
3. **Spazio disco basso (~4 GB)** — `node_modules` + `vendor` + build possono esaurire lo spazio. Mitigazione: liberare almeno 8–10 GB prima della FASE 3.
4. **CORS / Sanctum su XAMPP** — frontend tipicamente su `http://localhost:4200`, API su `http://localhost` o `http://127.0.0.1:8000`. Mitigazione: Sanctum SPA cookie + CSRF con `SANCTUM_STATEFUL_DOMAINS` e `SESSION_DOMAIN` documentati; in alternativa token Bearer per semplificare il locale (documentare trade-off).
5. **Pagamenti** — senza chiavi Stripe (o provider IT) si implementa il modulo + webhook in modalità test; nessun pagamento live.
6. **SEO SPA** — Angular 16 senza SSR nativo completo come Next; strategia: meta dinamici via Angular, prerender/SSR opzionale documentato, oppure reverse proxy + meta statiche per landing critiche.
7. **Warning PHP openssl already loaded** — configurazione XAMPP duplicata; non bloccante ma da ripulire.

---

## 2. Architettura (FASE 2)

### 2.1 Panoramica

```
[Browser SPA Angular 16]
        |  HTTPS / HTTP (dev)
        |  Cookie session + CSRF (Sanctum SPA)  OR  Bearer token (fallback dev)
        v
[Laravel 10 API /api/v1]
        |
        +-- Eloquent / MySQL (MariaDB)
        +-- Queue (database driver in dev; Redis in prod)
        +-- Mail (log/smtp)
        +-- Stripe (test) via PaymentGateway interface
        +-- Storage (local/public; S3-ready)
```

**Principio:** un solo backend Laravel; tutta la logica prezzi/ordini server-side; frontend come client tipizzato.

### 2.2 Autenticazione e ruoli

- **Sanctum** SPA (cookie `httpOnly`, `SameSite`, CSRF via `/sanctum/csrf-cookie`).
- Ruoli: `customer`, `admin`, `staff` (colonna `role` su `users` + middleware `role:admin|staff`; policies per risorse).
- Opzione estendibile: tabella `roles`/`permissions` se serve granularità; per MVP colonna `role` enum + policies.

### 2.3 Flusso checkout e pagamento

```
1. Cliente configura carrello (anonimo: cart_token in cookie/local id non sensibile)
2. Checkout step: modality → address/zone → slot → customer → payment method → review
3. POST /api/v1/orders  (Idempotency-Key header)
4. OrderService in DB transaction:
   - reload products/prices/availability
   - validate variants/options/zone/slot/hours
   - compute totals + coupon
   - create order + items snapshots + payment record (pending)
   - status history: pending_confirmation / awaiting_payment
5a. Se cash_on_delivery / pay_on_pickup → conferma ordine, email queue
5b. Se online → PaymentGateway::createSession → redirect Stripe Checkout
6. Webhook Stripe (firma verificata, idempotente) → payment paid → order confirmed
7. Redirect browser a /ordine/:numero/confermato (accesso: auth user O signed URL / token one-time)
```

**Stati operativi ordine (macchina a stati):**

```
pending_payment → confirmed → preparing → ready → out_for_delivery → completed
                      ↓            ↓
                  cancelled     cancelled (solo se regole lo consentono)
pending_payment → failed_payment → (retry o cancelled)
```

Transizioni consentite solo tramite `OrderStateMachine` service.  
**Stato pagamento** separato: `pending | paid | failed | refunded | partially_refunded`.

### 2.4 Carrello anonimo

- Tabella `carts` con `user_id` nullable + `guest_token` (UUID, cookie).
- Merge al login: `CartService::mergeGuestCart(user)`.
- Prezzi in UI = indicativi; al checkout sempre ricalcolo server.

---

## 3. Struttura directory

### 3.1 Frontend (`frontend/`)

```
frontend/src/app/
  core/                 # singleton: auth, interceptors, guards, config
  shared/               # componenti/pipes/directives riusabili
  layout/               # header, footer, public-shell, admin-shell
  features/
    home/
    menu/
    product/
    cart/
    checkout/
    order/
    account/
    auth/
    info/               # chi-siamo, delivery, faq, legal...
    admin/
      dashboard/
      products/
      categories/
      orders/
      customers/
      coupons/
      settings/
  services/
  models/
  guards/
  interceptors/
styles/
  _variables.scss
  _typography.scss
  _mixins.scss
  styles.scss           # Bootstrap 5 + overrides
```

Lazy modules: `menu`, `checkout`, `account`, `admin`, `info`.

### 3.2 Backend (`backend/`)

```
backend/app/
  Http/Controllers/Api/V1/
    Auth/
    Account/
    Catalog/
    Cart/
    Checkout/
    Orders/
    Delivery/
    Admin/
  Http/Requests/
  Http/Resources/
  Models/
  Policies/
  Services/
    Order/
    Cart/
    Pricing/
    Delivery/
    Payment/
    Coupon/
  Jobs/
  Events/ + Listeners/
  Enums/                # OrderStatus, PaymentStatus, FulfillmentMethod
database/migrations/
database/seeders/
database/factories/
routes/api.php          # prefix api/v1
```

---

## 4. Pagine e rotte Angular

### 4.1 Pubbliche

| Path | Componente / feature |
|------|----------------------|
| `/` | Home |
| `/menu` | Catalogo |
| `/menu/:slug` | Scheda prodotto |
| `/carrello` | Carrello |
| `/checkout` | Checkout stepper |
| `/ordine/:numero/confermato` | Conferma (guard token/auth) |
| `/chi-siamo` | Info |
| `/delivery` | Info delivery |
| `/offerte` | Offerte |
| `/contatti` | Contatti |
| `/faq` | FAQ |
| `/privacy` | Privacy |
| `/cookie-policy` | Cookie |
| `/termini-e-condizioni` | Termini |
| `/login` | Auth |
| `/registrazione` | Auth |
| `/password-dimenticata` | Auth |
| `/reset-password` | Auth |
| `/**` | 404 |
| `/errore` | Errore temporaneo |

### 4.2 Area cliente (`AuthGuard`)

| Path | Note |
|------|------|
| `/account/profilo` | |
| `/account/indirizzi` | |
| `/account/ordini` | |
| `/account/ordini/:id` | Policy: solo proprietario |

### 4.3 Admin (`AdminGuard`, layout separato)

| Path | Note |
|------|------|
| `/admin` | Dashboard |
| `/admin/prodotti` | CRUD |
| `/admin/categorie` | CRUD |
| `/admin/ordini` | Lista + dettaglio + stati |
| `/admin/ordini/:id` | |
| `/admin/clienti` | |
| `/admin/coupon` | |
| `/admin/zone-consegna` | |
| `/admin/impostazioni` | |

---

## 5. Schema database (sintesi)

Prezzi: `DECIMAL(10,2)`. Soft delete: products, categories, users (opzionale). Snapshot su `order_items`.

### Entità principali e relazioni

- **users** — role, phone, email unique  
- **customer_addresses** — user_id, label, street, city, zip, lat/lng opz., is_default  
- **categories** — name, slug unique, sort_order, is_active, parent_id nullable  
- **products** — category_id, name, slug unique, description, base_price, is_available, is_featured, sort_order, prep_minutes  
- **product_images** — product_id, path, sort_order, is_primary  
- **ingredients** — name, is_allergen_source flag opz.  
- **product_ingredients** — product_id, ingredient_id, is_removable, is_default  
- **allergens** — name, code  
- **product_allergens** — product_id, allergen_id  
- **product_option_groups** — product_id, name, min_select, max_select, is_required (es. Formato, Impasto)  
- **product_options** — group_id, name, price_delta, is_available, sort_order  
- **carts** — user_id nullable, guest_token unique, coupon_id nullable  
- **cart_items** — cart_id, product_id, qty, notes, unit_price_snapshot  
- **cart_item_options** — cart_item_id, product_option_id, price_delta_snapshot  
- **orders** — number unique, user_id nullable, guest email/phone, fulfillment_method, status, payment_status, totals, address snapshot JSON, slot, idempotency_key unique, coupon  
- **order_items** — snapshots name/variant/options/prices  
- **order_item_options** — snapshot  
- **order_status_history** — from, to, user_id, note, created_at  
- **payments** — order_id, provider, provider_ref, amount, status, raw meta (no PAN)  
- **delivery_zones** — name, geo (polygon JSON o CAP list), min_order, fee, is_active  
- **opening_hours** — day_of_week, open_time, close_time, is_closed  
- **special_closures** — date, reason  
- **delivery_time_slots** — date o weekday, start, end, capacity, booked_count  
- **coupons** — code unique, type %, fixed, rules, dates, usage limits  
- **coupon_redemptions** — coupon_id, user_id/order_id  
- **restaurant_settings** — key/value JSON o riga singola settings  
- **reviews** — opzionale MVP: moderated, product/order linked  

Indici: slug, status+created_at, order number, guest_token, idempotency_key, FK ovunque.

---

## 6. API REST `/api/v1`

Schema risposta uniforme:

```json
{
  "data": {},
  "meta": {},
  "message": null,
  "errors": null
}
```

### Pubbliche / miste

| Method | Endpoint |
|--------|----------|
| GET | `/categories` |
| GET | `/products` (filtri: category, q, sort, available, page) |
| GET | `/products/{slug}` |
| GET | `/restaurant/settings` |
| GET | `/delivery/zones` |
| POST | `/delivery/check-address` |
| GET | `/delivery/availability` |
| POST | `/coupons/validate` |
| GET/POST/PATCH/DELETE | `/cart` (+ items) — guest token header `X-Cart-Token` |
| POST | `/orders` — Idempotency-Key |
| GET | `/orders/{number}/confirmation` — signed/auth |
| POST | `/webhooks/stripe` — raw + signature |

### Auth

`POST /auth/register|login|logout|forgot-password|reset-password`  
`GET /auth/me`

### Account

`GET|PUT /account/profile`  
`CRUD /account/addresses`  
`GET /account/orders`  
`GET /account/orders/{id}`

### Admin (middleware auth + role)

`GET /admin/dashboard`  
`CRUD /admin/categories`  
`CRUD /admin/products` (+ images upload)  
`GET /admin/orders`, `GET /admin/orders/{id}`, `PATCH /admin/orders/{id}/status`  
`CRUD /admin/coupons`  
`CRUD /admin/delivery-zones`  
`CRUD /admin/settings`  
`GET /admin/customers`

Codici HTTP: 200/201/204/401/403/404/409/422/429/500 come da brief.

---

## 7. Dipendenze previste

### Frontend

- `@angular/*@^16.2`
- `bootstrap@5`, `bootstrap-icons`
- `rxjs@~7.8`
- `chart.js@^4` + `ng2-charts` compatibile Angular 16 (verificare peer deps al momento install)
- Dev: Karma/Jasmine (default), Playwright o Cypress per E2E

**Non introdurre:** React, Vue, jQuery, Angular 17+.

### Backend

- `laravel/framework@^10`
- `laravel/sanctum`
- `stripe/stripe-php` (test mode)
- Opz.: `spatie/laravel-query-builder` per filtri admin

PHP: 8.1–8.2 (ambiente attuale 8.2.12).

---

## 8. Design system (SCSS)

Variabili centralizzate in `_variables.scss`:

| Token | Valore proposto |
|-------|-----------------|
| `$color-cream` | `#FBF7F0` |
| `$color-ivory` | `#F5F0E8` |
| `$color-tomato` | `#C62828` |
| `$color-olive` | `#6B8E23` / `#556B2F` |
| `$color-anthracite` | `#2C2C2C` |
| Font titoli | `"Cormorant Garamond"` o `"Playfair Display"` (Google Fonts) |
| Font corpo | `"Source Sans 3"` o `"DM Sans"` |
| Radius | `0.5rem`–`0.75rem` |
| Shadow | soft `0 4px 24px rgba(0,0,0,.06)` |

Bootstrap 5 personalizzato via override SCSS (mappe `$theme-colors`), senza riscrivere il grid.

---

## 9. SEO e deployment (strategia)

- Meta title/description per route (`Title`/`Meta` Angular)
- URL leggibili, breadcrumb, Open Graph base
- JSON-LD `Restaurant` + `Product` da dati API reali
- **Limite SPA:** crawler moderni eseguono JS in modo parziale; documentare:
  - Dev/MVP: CSR + meta dinamici
  - Produzione consigliata: prerender delle pagine pubbliche chiave (`/` `/menu` `/chi-siamo` …) o Angular Universal se si decide in seguito (valutare compatibilità Angular 16)
- Sitemap generata lato Laravel o build-time
- Deploy tipico XAMPP/shared: API in `public/`, frontend build in vhost o sottopath ` / ` con fallback `index.html`

---

## 10. Ordine di implementazione (post-approvazione)

| Fase | Contenuto | Gate di uscita |
|------|-----------|----------------|
| **3 Fondamenta** | Node 20, scaffold Angular 16 + Laravel 10, Sanctum, migrations, seeders, avvio FE/BE | `ng serve` + `php artisan serve` OK, migrate+seed OK |
| **4 UI pubblica** | Layout, home, menu, prodotto, carrello collegati ad API | Flusso browse → add to cart reale |
| **5 Ordini** | Checkout, delivery, Stripe test, conferma, email queue | Casi ospite ritiro + utente delivery |
| **6 Admin** | Dashboard, CRUD catalogo, ordini, settings | Admin crea prodotto visibile sul menu |
| **7 Test & hardening** | Feature test Laravel, unit Angular, E2E minimi, a11y/responsive | Checklist 11 casi del brief |
| **8 Consegna** | README, .env.example, docs API, checklist sicurezza | Piano consegna completo |

---

## 11. Decisioni proposte (reversibili) — da confermare

| # | Decisione | Proposta |
|---|-----------|----------|
| D1 | Root monorepo | `che_pizza/` come root (no cartella `pizzeria-ecommerce` annidata) |
| D2 | Brand display | **Che Pizza** (dal path workspace); modificabile in settings |
| D3 | Auth locale | Sanctum SPA cookie; documentare CORS per `localhost:4200` ↔ `localhost:8000` |
| D4 | Gateway | Stripe Checkout + webhooks (test keys in `.env`) |
| D5 | Code | Database queue in dev |
| D6 | Valuta / locale | EUR, `it-IT` |
| D7 | Reviews | Tabella presente; moderazione admin; seed di esempio |
| D8 | Immagini seed | Placeholder con licenza libera + watermark “ESEMPIO” in descrizione prodotti |
| D9 | docker-compose | Opzionale dopo FASE 3 se richiesto |
| D10 | Node | **Bloccante:** installare Node 20 LTS prima dello scaffold |

---

## 12. Prerequisiti prima della FASE 3

1. Approvare questo piano (o indicare modifiche).
2. Liberare spazio disco (consigliati ≥ 10 GB liberi).
3. Installare **Node 20 LTS** (nvm-windows o installer ufficiale) — Node 24 non è supportato da Angular 16.
4. Avviare **Apache + MySQL** da XAMPP Control Panel.
5. Confermare decisioni D1–D10 (o accettare le proposte).
6. (Opzionale) Fornire logo, nome legale pizzeria, indirizzo reale, orari — altrimenti valori configurabili di esempio.

---

## 13. Cosa NON è stato fatto in questa fase

- Nessuno scaffold Angular/Laravel
- Nessuna migration eseguita
- Nessuna dipendenza installata
- Nessuna sovrascrittura di codice applicativo (workspace era vuoto)

---

**Prossimo passo:** approvazione esplicita del piano → avvio FASE 3 Fondamenta.
