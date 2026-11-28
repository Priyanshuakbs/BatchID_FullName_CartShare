# CartShare 🛒

A collaborative shopping cart. Create or join a **Room** with a code, add items together, watch the live activity log, hit the free-shipping goal and print an audit-ready group receipt.

## Run locally
No build step. Open `index.html` in a browser, or run `npx serve .` / `python3 -m http.server`.

**Test multiple users:** open the page in two tabs of the same browser, use different names and the same room code. Changes appear instantly in both tabs.

## Features
- Room create/join via code (form validation, session restore on refresh)
- Shared cart: add, change quantity, remove, clear
- Real-time sync across tabs (`localStorage` + `storage` event)
- Live activity log with timestamps and "added by" on every item
- Free-shipping progress (editable goal) with truck animation and confetti
- Per-person split ("Who owes what")
- Print-ready receipt via `@media print` + JS
- Responsive (Bootstrap 5, Flexbox, Grid); respects reduced-motion

## Structure
```
index.html
css/style.css
js/app.js
assets/logo.svg
```

## Limitations
Data is stored in the browser (`localStorage`), so sync works between tabs of one browser, not across devices.

## Deploy
Push to GitHub, then enable GitHub Pages (Settings → Pages → main branch), or import the repo in Vercel/Netlify.
