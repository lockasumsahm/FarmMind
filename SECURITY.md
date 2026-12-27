# Security policy

## Supported versions

Security fixes are applied to the current default branch of FarmMind.

## Reporting a vulnerability

Please do not publish credentials, private farm coordinates, personal data or exploit details in a public issue. Use GitHub's private vulnerability reporting for this repository if it is enabled. If private reporting is unavailable, contact the repository owner privately through GitHub before sharing technical details.

## Security design notes

- Supabase browser configuration uses a publishable key; never add a service-role key to client code or a `NEXT_PUBLIC_*` variable.
- The `farmmind_records` table must retain row-level security and owner-scoped policies.
- Public API endpoints have request limits. Configure Upstash for shared serverless rate limiting and set `REQUIRE_DISTRIBUTED_RATE_LIMITING=true` in production to fail closed if the limiter is unavailable.
- Farmer photographs are sent to the configured AI provider only after explicit submission. Do not persist uploaded images in application storage.
- Keep dependencies and GitHub Actions reviewed and updated.
