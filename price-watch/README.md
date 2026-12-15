# Dawly Price Watch

Standalone installable PWA under `/price-watch/`.

## Current capabilities
- Imports public catalog entries from `/products.json`.
- Lets the operator add catalog or custom products to a local watchlist.
- Stores manual price snapshots and percentage thresholds in browser local storage.
- Displays USD/EGP indicative FX from a public exchange-rate endpoint.
- Requests browser notification permission and alerts on a qualifying manually recorded price change while the app is open.
- Includes an offline shell.

## Important production requirements
A product catalog is not a live global price feed. Supplier prices must be connected through an authorized supplier API, CSV/Excel feed, or a reviewed source-specific integration. Do not scrape supplier pages blindly; many block cross-origin access or prohibit automated extraction.

Notifications while the app is closed require a backend service with scheduled checks, persisted watchlists, Web Push subscriptions, and VAPID keys. The current PWA does not claim background price monitoring.

## Deploy
The site is served from the repository root, so this app is available at `/price-watch/` after the Pages deployment completes. Use the browser's Install app / Add to Home screen command to install it.
