# Lota Kopi — Espresso Booking (PWA)

A mobile-first espresso ordering / booking web app that customers can open via QR code.

## What it does
- Menu → customize → checkout → submit
- Saves orders on-device (localStorage) + generates a ready-to-send order message
- Optional webhook: auto POST orders as JSON to a URL (perfect for Google Apps Script → Google Sheet)
- Works offline once loaded (service worker)

## Deploy to GitHub Pages
1. Create a new repo (e.g., `lota-kopi-espresso-booking`)
2. Upload all files in this folder to the repo root
3. GitHub → Settings → Pages → Deploy from branch → `main` / root
4. Your URL will be: `https://<username>.github.io/<repo>/`

## QR code
Create a QR code that points to your GitHub Pages URL above and print it at the counter.

## Admin route
Open:
- `#/admin`

You can set your webhook URL there and export orders.

## Webhook payload
On submit, the app POSTs JSON like:
```json
{ "orderId":"LK-XXXXXX", "createdAt":"...", "customer":{...}, "items":[...], "total": 123 }
```

---

Made for your Lota Kopi flow: fast, minimal, grab-and-go.
