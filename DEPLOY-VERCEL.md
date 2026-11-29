# PureLabel — Deploy on Vercel

This copy of PureLabel already includes the Counterfeit & Safety Radar and is
configured for Vercel (nitro preset "vercel" in vite.config.ts).

## Option A — Vercel CLI (fastest, no GitHub needed)

1. Install Node.js, then: `npm i -g vercel`
2. In this folder: `vercel` and follow the prompts (log in, create a project).
3. Add the environment variables below in the Vercel dashboard
   (Project → Settings → Environment Variables), then redeploy with
   `vercel --prod`.

## Option B — GitHub import

1. Push this folder to a GitHub repo.
2. vercel.com → Add New → Project → import the repo → Deploy.
3. Add the environment variables below, then redeploy once from the
   Deployments tab so they take effect.

## Environment variables (required)

- `VITE_SUPABASE_URL` = https://gfvrljevspgndymfhldm.supabase.co
- `VITE_SUPABASE_PUBLISHABLE_KEY` = (the publishable key from your Supabase
  dashboard → Project Settings → API; it is a public client key)

## Already done in Supabase (nothing to redo)

- Tables: profiles, scan_history, fssai_registry, recalled_batches,
  golden_masters — all created and seeded.
- Edge Function `analyze-packaging` — deployed and live.
- Secret `GEMINI_API_KEY` — set. The Radar's photo scan works as soon as the
  site is deployed; no extra keys go into Vercel.

## Test after deploy

- Open the site on your phone, scan a barcode, open the Counterfeit & Safety
  Radar card in the product report.
- Manual Check: FSSAI `12418999000001` (sample registry match) and brand
  `Testbrand Foods` + batch `TB2406A` (recall alert, score capped at 15).
- Photo Scan: upload front/back photos of a real packet for the Gemini check.
