# mmp-wishlist-app

This repository contains a simple **Shopify wishlist backend** implemented with [Express](https://expressjs.com/).

The service is designed to be hosted publicly (Render, Railway, Fly, etc.) and to operate as a Shopify App Proxy. It exposes a handful of endpoints that can be consumed from a store's theme.

---

## 🚀 Getting started locally

```bash
cd shopify-app
npm install        # install dependencies
npm start          # start server on port 3001 (or $PORT)
```

│
├─ `GET /health` – health check (returns `{ ok: true }`)
├─ `GET /apps/wishlist/get`
├─ `POST /apps/wishlist/add`
└─ `POST /apps/wishlist/remove`

The server stores wishlist items per customer in a JSON file (`data/wishlist.json` by default). You can override the path with `DATA_FILE` or switch to a database later.

Environment variables are defined in [shopify-app/.env.example](shopify-app/.env.example).

---

## 📦 Deployment

1. Push this repository to GitHub (already done). Shopify requires a **public HTTPS URL** for the app backend.
2. Choose a host (Render, Railway, Fly, etc.).
   - **Build command:** `npm install`
   - **Start command:** `npm start` (ensure the working directory is `shopify-app`)
3. In the host dashboard, set the following env vars:
   - `SHOPIFY_API_SECRET` – the secret from your Shopify dev app
   - `PORT` *(optional)* – host will usually set this automatically
   - `DATA_FILE` – path to wishlist storage (optional)
4. Once deployed, verify the health endpoint:
   ```
   curl https://<YOUR_BACKEND>/health
   # { "ok": true }
   ```

---

## 🔧 Shopify Development Dashboard Setup

In your Shopify app configuration:

- **App URL:** `https://<YOUR_BACKEND>`
- **App Proxy:**
  - **Prefix:** `apps`
  - **Subpath:** `wishlist`
  - **Proxy URL:** `https://<YOUR_BACKEND>/apps/wishlist`

These settings match the route structure used by the theme script.

---

## 🧪 Theme integration

The storefront script (already present in your theme) uses the proxy endpoints:

```
/apps/wishlist/get
/apps/wishlist/add
/apps/wishlist/remove
```

> The prefix `apps` and `wishlist` subpath come from the proxy configuration above.

---

## 📁 Project structure

```
/
├─ README.md
├─ .gitignore
├─ data/
│  └─ wishlist.json        # storage (ignored by git)
└─ shopify-app/
   ├─ index.js
   ├─ package.json
   └─ .env.example
```

---

Feel free to extend with database support, authentication, or additional features!
