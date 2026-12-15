# Stato FASE 6 — Pannello admin (2026-10-27)

## Completato

### Backend `/api/v1/admin`
- Dashboard metriche reali
- CRUD categorie e prodotti (opzioni nested, immagini)
- Ordini: lista filtrata, dettaglio, PATCH status con state machine
- Clienti, coupon, zone consegna, impostazioni
- Ruoli: staff+admin su catalogo/ordini; solo admin su coupon/zone/settings
- `AdminApiTest` 5/5 + suite carrello/ordini ancora verde (23 test)

### Frontend `/admin`
- Layout separato (sidebar + navbar)
- Guard Auth + Admin
- Pagine: dashboard, prodotti, categorie, ordini (poll 30s), clienti, coupon, zone, impostazioni
- Login con `returnUrl`
- Build OK (chunk admin ~296 KB)

## Accesso
1. Apri `http://127.0.0.1:4200/login?returnUrl=/admin`
2. `admin@chepizza.local` / `password`

## Smoke API
- Admin dashboard OK
- Customer → 403
- Creazione categoria OK
