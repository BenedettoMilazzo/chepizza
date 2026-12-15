# Stato FASE 4 — Interfaccia pubblica (2026-10-27)

## Completato

### Backend carrello
- `CartService` con prezzi server-side, opzioni, merge guest→user
- Endpoint `/api/v1/cart*` e `/coupons/validate`
- Feature test `CartApiTest`: **7/7 passed**

### Frontend
- Scheda prodotto con Formato/Impasto, quantità, note, totale riga
- `CartService` HTTP + `X-Cart-Token` in sessionStorage
- Pagina `/carrello` collegata alle API (qty, remove, clear, riepilogo)
- Homepage: banda offerte/delivery
- `/checkout`: pagina intermedia onesta (niente invio ordine fittizio)
- Build Angular development: OK
- Dev server: `http://127.0.0.1:4200`

## Verifiche API eseguite
- Add Margherita con opzioni → totale corretto
- GET cart con token → persistenza
- PATCH quantity 3 → 19.50
- Coupon WELCOME10 → sconto 10%

## Limiti noti
- Verifica UI browser non automatizzata (tool browser MCP non disponibili): aprire manualmente home → menu → prodotto → carrello
- Checkout completo (FASE 5)
- Immagini prodotto ancora placeholder
