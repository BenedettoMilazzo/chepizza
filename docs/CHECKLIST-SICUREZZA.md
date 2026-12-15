# Checklist sicurezza pre-produzione — Che Pizza

## Stack e supporto

- [ ] **Angular 16** e **Laravel 10** sono EOL: pianificare upgrade prima di esposizione pubblica prolungata
- [ ] PHP ≥ 8.2 con patch di sicurezza attive
- [ ] MariaDB/MySQL aggiornato (10.4 XAMPP solo per sviluppo)
- [ ] `composer audit` riesaminato; le advisory Laravel 10 richiedono upgrade major per patch ufficiali

## Configurazione

- [ ] `APP_DEBUG=false` in produzione
- [ ] `APP_ENV=production`
- [ ] `APP_KEY` univoca e segreta
- [ ] HTTPS obbligatorio (HSTS)
- [ ] `SESSION_SECURE_COOKIE=true`, `SESSION_SAME_SITE=lax` o `strict`
- [ ] `SANCTUM_STATEFUL_DOMAINS` e CORS limitati al dominio reale (niente `*`)
- [ ] Segreti solo in env / secret manager (mai in git)
- [ ] `STRIPE_*` solo chiavi live dopo test; webhook con firma verificata
- [ ] `MAIL_*` SMTP reale; niente log mail in produzione se contiene PII sensibili

## Auth e autorizzazione

- [ ] Rate limit login/register/orders verificati
- [ ] Password hashing attivo (bcrypt/argon)
- [ ] Admin solo con ruolo `admin`/`staff`; test 403 customer
- [ ] Conferma ordine non accessibile solo con numero (serve token o auth)
- [ ] Upload immagini: MIME, size, storage non eseguibile

## Dati e pagamenti

- [ ] Nessun PAN/CVV memorizzato
- [ ] Prezzi sempre ricalcolati server-side
- [ ] Idempotency ordini e webhook
- [ ] Backup DB automatici + restore testato
- [ ] Policy conservazione dati / GDPR documentata

## Operativo

- [ ] Log senza password/token/segretti
- [ ] Monitoraggio errori (Sentry o equivalente)
- [ ] Queue worker supervisato in produzione
- [ ] `php artisan storage:link` e permessi storage
- [ ] Firewall DB non esposto pubblicamente
