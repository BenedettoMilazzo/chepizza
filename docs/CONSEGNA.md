# Consegna progetto — Che Pizza E-commerce

**Data:** 2026-10-27  
**Workspace:** `c:\xampp\htdocs\che_pizza`

## Cosa è stato consegnato

Monorepo funzionante con:

| Area | Tecnologia | Stato |
|------|------------|--------|
| Frontend SPA | Angular 16.2 + Bootstrap 5.3 + SCSS | Operativo |
| Backend API | Laravel 10.50 + Sanctum + Stripe SDK | Operativo |
| DB | MySQL/MariaDB `che_pizza` | Migrato + seed |
| Docs | Piano, API, stati fasi, checklist sicurezza | Presenti |

### Funzionalità reali (non mock)

- Catalogo categorie/prodotti da API
- Scheda prodotto con opzioni, quantità, note
- Carrello guest (`X-Cart-Token`) con prezzi server-side
- Checkout multi-step (consegna/ritiro, CAP, slot, contatti, pagamento, conferma termini)
- Ordini con idempotency, snapshot, state machine
- Pagamento COD / ritiro; Stripe predisposto (chiavi test in env)
- Conferma ordine protetta da token
- Area admin: dashboard, CRUD catalogo, ordini+stati, clienti, coupon, zone, settings
- Login / registrazione
- Email ordine su queue (driver `log` in dev)

### Non completato / limitazioni note

1. **Password dimenticata / reset** — API e UI non implementate (gap rispetto al brief)
2. **Area account** (`/account/*`) — route info presente; CRUD profilo/indirizzi/storico ordini cliente da completare
3. **Immagini prodotto** — seed senza foto; upload admin supportato, UI pubblica usa placeholder
4. **E2E Playwright/Cypress** — non configurati; copertura Feature Laravel + smoke manuali/API
5. **Angular unit test** — spec root sistemato; suite componenti non estesa
6. **SEO SSR** — CSR + meta base; strategia documentata nel piano
7. **Stripe** — richiede chiavi test reali in `.env` per path online
8. **EOL** — Angular 16 + Laravel 10 fuori supporto ufficiale; advisory `composer audit` su framework (fix via upgrade major)

## Test eseguiti

```
php artisan test
→ 25 passed (115 assertions)
  AdminApiTest, CartApiTest, OrderApiTest, Example*
```

Casi brief coperti da test o smoke:

| # | Caso | Esito |
|---|------|--------|
| 1 | Ospite ritiro | PASS (OrderApiTest + smoke) |
| 2 | Utente delivery | PASS (OrderApiTest CAP noto) |
| 3 | Coupon valido | PASS |
| 4 | Coupon scaduto | PASS |
| 5 | Prodotto non disponibile | PASS |
| 6 | Prezzo manipolato | PASS |
| 7 | Ordini altrui | Parziale (conferma con token; account orders TBD) |
| 8 | Admin non autorizzato | PASS |
| 9 | Pagamento fallito non paid | PASS (webhook/failed path in test) |
| 10 | Webhook ripetuto | PASS |
| 11 | Doppio invio checkout | PASS (idempotency) |

## Comandi eseguiti (sintesi)

- `composer create-project laravel/laravel:^10.0 backend`
- Fix CA SSL Windows per Composer
- `composer require stripe/stripe-php`
- `php artisan migrate --seed`
- Portable Node 20.19.5 in `tools/node-v20`
- `npx @angular/cli@16 new frontend`
- `npm install bootstrap@5 bootstrap-icons`
- `php artisan test` (ripetuto)
- `ng build --configuration=development`
- `php artisan serve` / `ng serve` per verifica

## Avvio

```powershell
# API
cd c:\xampp\htdocs\che_pizza\backend
php artisan serve --host=127.0.0.1 --port=8000

# SPA (Node 20)
. c:\xampp\htdocs\che_pizza\tools\use-node20.ps1
cd c:\xampp\htdocs\che_pizza\frontend
npm start
```

- Storefront: http://127.0.0.1:4200  
- Admin: http://127.0.0.1:4200/admin (login `admin@chepizza.local` / `password`)  
- API: http://127.0.0.1:8000/api/v1/health  

## Credenziali / integrazioni da configurare

| Voce | Dove |
|------|------|
| Stripe test keys | `backend/.env` `STRIPE_KEY`, `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET` |
| SMTP produzione | `MAIL_*` |
| Domini CORS/Sanctum | `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS` |

## File documentazione

- `docs/PIANO-TECNICO-FASE1-2.md`
- `docs/API.md`
- `docs/STATO-FASE3.md` … `STATO-FASE6.md`
- `docs/STATO-FASE5.md`
- `docs/CHECKLIST-SICUREZZA.md`
- `docs/CONSEGNA.md` (questo file)
- `README.md`
