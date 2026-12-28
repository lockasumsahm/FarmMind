# FarmMind production deployment checklist

This checklist separates what is covered by code and automated tests from settings that must be completed in the hosting and Supabase dashboards.

## 1. Connect the production project

- Import `lockasumsahm/FarmMind` into the intended Vercel team.
- Confirm the framework is Next.js and the root directory is the repository root.
- Use the `main` branch for production and enable preview deployments for reviewed branches.
- Set the canonical production URL in `NEXT_PUBLIC_SITE_URL` (HTTPS, origin only, no path/query/hash).
- Attach the production domain and verify HTTPS before sharing the URL.

## 2. Required production environment

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical metadata, social cards, sitemap and robots sitemap link |
| `NEXT_PUBLIC_SUPABASE_URL` | If using cloud archive | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | If using cloud archive | Browser-safe publishable key only |
| `UPSTASH_REDIS_REST_URL` | Strongly recommended | Shared rate limiting across serverless instances |
| `UPSTASH_REDIS_REST_TOKEN` | Strongly recommended | Shared rate limiting credential |
| `REQUIRE_DISTRIBUTED_RATE_LIMITING` | Yes for strict public API protection | Set to `true` after Upstash is working; protected APIs fail closed if Redis is unavailable |
| `NEXT_PUBLIC_ENABLE_AUTH_EMAILS` | Only after email setup | Set to `true` only after SMTP and auth redirects pass real external-email tests |
| `OPENAI_API_KEY` | Optional | Enables submitted crop-photo review; may incur provider charges |
| `PAKDATAHUB_API_KEY` | Optional | Enables provider-backed mandi price lookups |

Never add a Supabase service-role key, database password or other secret to a `NEXT_PUBLIC_*` variable.

## 3. Supabase security and authentication

- Confirm `public.farmmind_records` has RLS enabled and owner-scoped SELECT, INSERT and DELETE policies.
- Enable leaked-password protection if available on the selected Supabase plan.
- Configure a production SMTP sender; the hosted default sender is restricted and is not suitable for general public signup.
- Set the Supabase Auth Site URL to the exact production origin.
- Add only the exact production and preview callback origins that are needed to the allowed redirect URL list.
- Test signup confirmation, sign-in, password recovery and sign-out using external email addresses before setting `NEXT_PUBLIC_ENABLE_AUTH_EMAILS=true`.
- Verify a second test account cannot read, update or delete the first account's archive.
- Keep cloud archive records private; do not add public read policies.

## 4. Before opening to farmers

- Have a qualified local agronomist review the crop profiles, field checks, water-planner language and Pakistan seasonal assumptions.
- Review the Urdu quick guide with native Urdu-speaking farmers; translate the core application screens and warnings before promoting the tool to farmers who prefer Urdu or Punjabi.
- Run a small pilot with 5–10 farmers on their own phones and document completion, confusion and data-coverage issues.
- Test a low-cost Android device, narrow screen, slow mobile data and temporary provider outages.
- Ask pilot users to explain the difference between observed, forecast, modelled, mapped and unavailable data.
- Test the scan workflow in several real districts and compare the output with field observations.
- Review the Privacy and Terms pages with a qualified professional for the intended operating jurisdictions.
- Add a real support contact and an incident-response owner before broad public promotion.

## 5. Release gate

The GitHub Actions suite must pass on the exact production commit. Then verify the production URL, `/api/health`, `/robots.txt`, `/sitemap.xml`, `/privacy`, `/terms`, browser console, mobile navigation, account email flows and at least one real scan from a representative district.

A successful build is not proof of agronomic accuracy or farmer benefit. Do not describe FarmMind as a disease diagnosis, irrigation prescription, yield forecast or replacement for local agricultural advice.


### Technical release checks (required)

- Run `npm run audit` and resolve high/critical dependency advisories across production and development packages; the CI security gate must pass.
- Confirm both representative scans return valid source metadata, with at least one usable forecast and one quality-screened satellite observation across the two locations. Partial soil coverage is acceptable only if missing layers remain null and visible as unavailable.
- Confirm the live deployed version matches the tested commit. Check optional services using actual configured production credentials; missing credentials, anonymous cloud access checks and account-form tests do not establish successful AI reviews, price retrieval or email delivery.
