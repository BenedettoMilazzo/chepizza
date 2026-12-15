# Che Pizza — E-commerce pizzeria

Monorepo per l’e-commerce di una pizzeria italiana (asporto + consegna a domicilio).

| Area | Stack |
|------|--------|
| `frontend/` | Angular **16** + Bootstrap 5 + SCSS |
| `backend/` | Laravel **10** + MySQL/MariaDB + Sanctum + Stripe (test) |
| `docs/` | Piano tecnico e documentazione API |

## Avvisi di supporto (obbligatori)

- **Angular 16** e **Laravel 10** sono fuori dal supporto ufficiale di sicurezza. Adatti a sviluppo e staging; per un deploy pubblico pianificare l’upgrade (Angular 18/19 LTS, Laravel 11/12).
- **Node.js**: usare **Node 20 LTS**. Node 24 non è supportato da Angular 16.
- Non inserire chiavi Stripe di produzione nel repository. Usare solo modalità test in sviluppo.

## Prerequisiti

- XAMPP (PHP 8.2+, MariaDB/MySQL, Apache)
- Composer 2.x
- Node.js **20 LTS** + npm
- (Consigliato) ≥ 10 GB liberi su disco

### Nota SSL Composer (Windows / XAMPP)

Se Composer fallisce con `curl error 60`, usare un CA bundle che include i certificati root di Windows, ad esempio:

```powershell
composer config -g cafile "C:\xampp\php\extras\ssl\cacert-with-windows.pem"
$env:SSL_CERT_FILE = "C:\xampp\php\extras\ssl\cacert-with-windows.pem"
```

## Setup backend

```powershell
cd backend
copy .env.example .env   # se necessario
php artisan key:generate

# Crea il database (MySQL XAMPP)
& "C:\xampp\mysql\bin\mysql.exe" -u root -e "CREATE DATABASE IF NOT EXISTS che_pizza CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

php artisan migrate --seed
php artisan storage:link
php artisan serve --host=127.0.0.1 --port=8000
```

API base: `http://127.0.0.1:8000/api/v1`

### Utenti seed (esempio)

| Email | Password | Ruolo |
|-------|----------|-------|
| admin@chepizza.local | password | admin |
| customer@chepizza.local | password | customer |

Pannello admin: `http://localhost:4200/admin` (dopo login admin).

## Setup frontend

Richiede **Node 20 LTS**. In questo repo è disponibile una copia portable in `tools/node-v20` (ignorata da git).

```powershell
# Sessione corrente: attiva Node 20 portable
. .\tools\use-node20.ps1

cd frontend
npm install
npm start
```

App: `http://localhost:4200`

Proxy API: il frontend chiama `http://127.0.0.1:8000/api/v1` (vedi `src/environments/environment.ts`).

## Documentazione

- Piano tecnico FASE 1–2: `docs/PIANO-TECNICO-FASE1-2.md`
- API: `docs/API.md`
- Checklist sicurezza: `docs/CHECKLIST-SICUREZZA.md`
- Consegna e limiti: `docs/CONSEGNA.md`

## Pagamenti

Integrazione Stripe Checkout + webhook in **test mode**. Impostare in `.env`:

```
STRIPE_KEY=pk_test_...
STRIPE_SECRET=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Le chiavi non devono finire nel bundle Angular: solo `STRIPE_KEY` pubblicabile può essere esposta tramite endpoint di config se necessario.

## Licenza asset

Non usare immagini del template commerciale Testo (JThemes) senza licenza. I prodotti seed sono dati di esempio.
