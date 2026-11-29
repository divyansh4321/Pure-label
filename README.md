# PureLabel

PureLabel helps shoppers scan grocery barcodes, review ingredient risks, set dietary and allergy preferences, and compare healthier alternatives.

## Run locally

1. Install Bun.
2. Copy `.env.example` to `.env` and add the URL and publishable key from the backend project you want to use.
3. Install dependencies and start the development server:

   ```sh
   bun install
   bun run dev
   ```

The app uses Lovable Cloud-compatible authentication and data storage. To connect a different backend, configure its environment and authentication providers, then apply the SQL migrations in `supabase/migrations/`. The source archive intentionally does not include credentials or project-specific Lovable settings.
