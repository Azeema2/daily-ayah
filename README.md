# Daily Ayah

## Push notifications (iPhone Home Screen + other browsers)

The app is an installable PWA (`public/manifest.webmanifest`) with a service worker (`public/sw.js`)
that shows Web Push notifications. On iPhone/iPad this needs **iOS 16.4 or later**, and it only works
once the site has been **added to the Home Screen and opened from there** — Safari tabs can't receive push.
The app shows install instructions to iOS users who open it in Safari, and a "Remind me daily" button
once it's opened from the Home Screen.

A Vercel Cron job (`vercel.json`) calls `/api/send-daily` every day at 05:00 UTC, which sends that
day's ayah to every subscriber. Tapping the notification opens `/?ayah=N`, the same ayah it previewed.

### Setup (one time, in Vercel)

1. **Storage for subscriptions (Supabase)** — connect a Supabase project to this Vercel project
   (Vercel: *Storage → Supabase*, or Supabase's Vercel integration). That adds `SUPABASE_URL` and
   `SUPABASE_SERVICE_ROLE_KEY`; if you set them by hand, both are in Supabase under *Project Settings → API*.
   Then in Supabase open *SQL Editor → New query*, paste [supabase/push_subscriptions.sql](supabase/push_subscriptions.sql)
   and click **Run** to create the `push_subscriptions` table.
2. **VAPID keys** — generate once and keep the private key secret:
   ```
   npx web-push generate-vapid-keys
   ```
3. **Environment variables** (Project → Settings → Environment Variables):

   | Name | Value |
   | --- | --- |
   | `VAPID_PUBLIC_KEY` | public key from step 2 |
   | `VAPID_PRIVATE_KEY` | private key from step 2 |
   | `VAPID_SUBJECT` | `mailto:you@yourdomain.com` (Apple rejects pushes without a valid one) |
   | `CRON_SECRET` | any long random string — Vercel Cron sends it, so outsiders can't trigger sends |

4. Redeploy. Push requires HTTPS, so test on the deployed URL, not `localhost` on your phone.

### Sending a test notification now

```
curl -H "Authorization: Bearer <CRON_SECRET>" https://<your-app>.vercel.app/api/send-daily
```

To change the time, edit the cron `schedule` in `vercel.json` (it's in UTC).

---

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
