# Dawly Price Watch

Standalone installable PWA under `/price-watch/`.

## Current capabilities
- Imports public catalog entries from `/products.json`.
- Lets the operator add catalog or custom products to a local watchlist.
- Stores manual price snapshots and percentage thresholds in browser local storage.
- Displays USD/EGP indicative FX from a public exchange-rate endpoint.
- Registers this app's device with the existing OneSignal web-push app using the `price_watch=true` tag.
- Includes an offline shell.

## Important production requirements
A product catalog is not a live global price feed. Supplier prices must be connected through an authorized supplier API, CSV/Excel feed, or a reviewed source-specific integration. Do not scrape supplier pages blindly; many block cross-origin access or prohibit automated extraction.

Price-change pushes require a scheduled backend checker and trusted supplier price feeds. The PWA now opts devices into OneSignal with the `price_watch=true` tag; the current site notification sender targets `store_admin=true`, so price-watch delivery needs its own sender and must not be confused with an active price feed.

## Deploy
The site is served from the repository root, so this app is available at `/price-watch/` after the Pages deployment completes. Use the browser's Install app / Add to Home screen command to install it.
