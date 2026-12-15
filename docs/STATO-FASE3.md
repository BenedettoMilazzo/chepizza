# Stato FASE 3 — Fondamenta (2026-10-27)

## Completato

### Backend (`backend/`)
- Laravel **10.50.4** + Sanctum + Stripe PHP SDK (test-ready)
- Database `che_pizza` migrato e seedato (31 migrations)
- Seed: 9 categorie, 14 prodotti, allergeni, ingredienti, zone, orari, coupon, 2 utenti
- API `/api/v1`: health, settings, categories, products, auth (register/login/logout/me)
- CORS + Sanctum stateful per `localhost:4200`
- `.env` / `.env.example` configurati

### Frontend (`frontend/`)
- Angular **16.2.12** + Bootstrap **5.3.8** + Bootstrap Icons + SCSS design tokens
- Layout pubblico: top bar, header, footer, mobile CTA
- Home e Menu collegati alle API reali
- Scheda prodotto `/menu/:slug`, carrello in-memory, login API
- Pagine info + 404
- Build development: OK
- Dev server: `http://127.0.0.1:4200`

### Tooling
- Node portable **20.19.5** in `tools/node-v20` (gitignored)
- Helper `tools/use-node20.ps1`
- README aggiornato
- Docs: `PIANO-TECNICO-FASE1-2.md`, `API.md`, questo file

## Verifiche eseguite

| Check | Esito |
|-------|-------|
| `GET /api/v1/health` | OK |
| Categorie / prodotti / Margherita | OK |
| Login admin/customer + `/auth/me` | OK |
| CORS Origin localhost:4200 + credentials | OK |
| `ng build --configuration=development` | OK |
| SPA index title Che Pizza | OK |
| Verifica browser UI end-to-end | Non disponibile (nessun tool browser MCP); da fare manualmente |

## Credenziali seed

- `admin@chepizza.local` / `password`
- `customer@chepizza.local` / `password`

## Criticità aperte

1. Angular 16 / Laravel 10 EOL — rischio sicurezza in produzione
2. Spazio disco limitato (~6 GB) — monitorare durante build
3. Composer SSL su Windows richiede CA con root Windows
4. Immagini prodotto seed assenti (placeholder UI)
5. Carrello ancora solo client-side (API carrello in FASE 4–5)
6. Auth: token Bearer + session; cookie SPA CSRF da affinarsi in integrazione FE completa
7. `composer audit` segnalava advisory su laravel/framework — riesaminare prima del deploy

## Avvio rapido

```powershell
# Terminal 1 — API
cd c:\xampp\htdocs\che_pizza\backend
php artisan serve --host=127.0.0.1 --port=8000

# Terminal 2 — SPA
. c:\xampp\htdocs\che_pizza\tools\use-node20.ps1
cd c:\xampp\htdocs\che_pizza\frontend
npm start
```

## Prossima fase

**FASE 4 — Interfaccia pubblica**: rifinitura homepage Testo-like, personalizzazione prodotto, carrello persistente via API, collegamento completo.
