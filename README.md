# VaultVanish

VaultVanish is a mobile-first personal finance application built with Next.js App Router, TypeScript, Tailwind CSS, Supabase PostgreSQL and Supabase email/password authentication, Recharts, Framer Motion, Lucide, and Zod. It records INR expenses in integer paise and keeps debts, savings goals, and budgets in separate ledgers.

The application does not connect to banks, estimate bank balances, or use external financial APIs or AI for projections. There are no demo transactions in the dashboard.

## Local development

Requirements: Node.js 20.9 or newer, npm, and Docker Desktop for the local Supabase database and RLS tests.

1. Install packages and copy the environment template:

   ```powershell
   npm install
   Copy-Item .env.example .env.local
   ```

2. Start Supabase locally and apply the migration:

   ```powershell
   npx supabase start
   npx supabase db reset
   ```

   The local Supabase CLI prints the project URL and publishable/anon key. Put the URL and publishable key in `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Keep `.env.local` out of version control.

3. Open Supabase Studio at `http://127.0.0.1:54323` and go to Authentication → URL Configuration. Set the Site URL to `http://localhost:3000` and allow `http://localhost:3000/auth/callback` as a redirect URL. Email/password signup is enabled; if email confirmation is enabled, local confirmation messages are available through Supabase Inbucket at `http://127.0.0.1:54324`.

5. Run the application:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:3000` to create an account or sign in with email and password. On first signup, the database trigger creates the profile and default categories. If confirmations are enabled, confirm the address from Inbucket before signing in.

## Environment variables

| Variable | Required | Use |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase publishable/anon key; safe for the browser because all financial tables use RLS. |
| `NEXT_PUBLIC_APP_URL` | Yes in production | Site origin used to construct the email confirmation callback URL, such as `https://vaultvanish.example.com`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Only for opted-in automatic recurring records | Server-only key used by the protected Vercel cron handler. Never prefix this with `NEXT_PUBLIC_` or expose it to client code. |
| `CRON_SECRET` | Only for opted-in automatic recurring records | Long random bearer secret required by `/api/cron/recurring`. |

For manual recurring-payment confirmation, the service-role key and cron secret are not needed. The browser and ordinary server actions use the signed-in user’s cookie session and publishable key.

## Email authentication URLs

In Supabase Authentication → URL Configuration, set the Site URL to the production app origin and add these Redirect URLs:

```text
http://localhost:3000/auth/callback
https://<your-production-domain>/auth/callback
```

Set `NEXT_PUBLIC_APP_URL` to the same production origin. The callback exchanges the email confirmation code for a cookie-based session. Server routes verify the user through Supabase Auth; private app pages redirect anonymous users to `/login`. Google OAuth is currently disabled in the local Supabase configuration.

## Database, privacy, and receipts

The migration in `supabase/migrations` creates profiles, default and custom categories, expenses, debts, debt repayments, budgets, savings goals, progress snapshots, recurring expenses, and notifications. Monetary values use `BIGINT` paise with positive-value and maximum-safe-integer checks. Asia/Kolkata is the transaction-date timezone.

Every user-owned table has RLS with separate SELECT, INSERT, UPDATE, and DELETE policies. Composite foreign keys also enforce that an expense, budget, recurring schedule, repayment, or savings-progress snapshot cannot reference another user’s category, debt, or goal. Receipt uploads go into the private `receipts` Storage bucket under a user-specific folder. Downloads use short-lived signed URLs.

The SQL test suite in `supabase/tests/rls_isolation.sql` exercises cross-user reads, writes, updates, deletes, and owner-scoped references.

## Application areas

- **Dashboard:** month-to-date totals, calendar-day averages, averages per transaction, maximum expense, category breakdowns, daily view, current-day spending, budget remaining, forecast, debt position, and recent expenses.
- **Expenses:** add, edit, delete, search, date/category/payment/amount filters, sorting, receipt uploads, and saved placard/list display preference.
- **Placards:** CSS border light rotates around each coloured card edge; reduced-motion preferences are respected. List mode uses the same transaction rows.
- **Analytics:** daily, weekly, monthly, yearly, and custom ranges; previous/next controls; complete date series with zero-spend days; distribution, category comparison, and prior-period changes.
- **Spending calendar:** a monthly calendar with daily totals, zero-spend days, and links to that day’s expenses.
- **Money owed:** separate lent and borrowed tabs, outstanding balances, partial/full repayments, repayment history, search, overdue status, and net position.
- **Budgets:** daily, weekly, monthly, overall, and category limits; actual/remaining/usage; historical comparisons; 75%, 90%, and 100% personal alerts.
- **Predictions & insights:** previous-30-completed-day averages (zero days included), 7- and 30-day projections, month-end and category estimates, supported budget-overrun alerts, actual period comparisons, and an optional monthly reduction target. Projections are hidden until at least five transactions are present in the baseline window.
- **Savings goals:** target, current balance, target date, progress, and a completion-date estimate only when progress snapshots show a positive observed rate over at least seven days.
- **Recurring expenses:** daily, weekly, monthly, and yearly schedules. A payment only becomes an expense after the user confirms it, or if the user enables automatic recording and configures the protected scheduled route.
- **Profile & settings:** profile details, INR preference, transaction timezone, category creation/editing/colour/icon/archive/reassignment, and notifications.
- **Exports:** expense CSV, Excel-compatible SpreadsheetML `.xls`, and monthly category summaries in both formats.
- **PWA:** installable manifest, icon, service worker, and an offline page. Private finance pages and API responses are never cached for offline viewing.

## Checks and tests

```powershell
npm run typecheck
npm run lint
npx supabase test db
npm run build
```

`npx supabase test db` requires Docker Desktop and runs the RLS isolation suite against the local Supabase database. The web checks do not need Supabase credentials; authenticated data flows do.

## Vercel deployment

1. Import this repository into Vercel and use the default Next.js build settings.
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_APP_URL` to the Vercel environment.
3. Apply the migration to the hosted Supabase project with `npx supabase link --project-ref <project-ref>` and `npx supabase db push`.
4. Configure Google’s production callback and Supabase’s production Site URL/Redirect URL as described above.
5. For opted-in automatic recurring records, add `SUPABASE_SERVICE_ROLE_KEY` and a long random `CRON_SECRET` as server-only Vercel environment variables. The daily cron in `vercel.json` calls `/api/cron/recurring`; the database routine uses a row lock so a due schedule is not recorded twice by concurrent calls. Users who do not enable automatic recording continue to confirm each payment manually.

Review Supabase Auth, Storage, and RLS configuration after deployment. The service-role key bypasses RLS and is used only inside the protected Node.js cron route.
