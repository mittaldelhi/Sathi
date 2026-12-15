# Saath web app delivery plan

## Current build

The account phase now includes responsive sign-in, registration with email confirmation, password recovery, session invalidation and durable profile storage. Local development retains SQLite. The Vercel function uses remote libSQL through Turso. See [Deployment and verification](DEPLOYMENT.md) for local codes, service configuration and preview acceptance checks.

The fictional discovery experience remains accessible from the local login page. Simulated subscriptions are confined to local review. Real members can keep profiles private or opt into listing. Production moderation and private photos are the next delivery phase.

## PRD review and product decisions
Use the November 26 PRD as the baseline. Free members can discover people and send five interests per India calendar day. Silver, Gold and Platinum prices are draft amounts of ₹999, ₹1,799 and ₹2,999. Preserve the member’s choice to withhold contact details when paid contact access is implemented. The prototype has no billing credentials or external delivery services.

Before recruiting real members, decide the pilot region and language, paid contact disclosure consent, upgrade/expiry/refund rules, moderation coverage and vendor budget. Define candidate confirmation before a family-managed profile becomes visible. Resolve eligibility and orientation policy and review notices with counsel before launch. The local registration prototype uses self-reported age and assumes 21+ for another gender pending a policy decision.

| Phase | Work and dependencies | Exit criterion |
|---|---|---|
| 1 · Experience prototype | Current local implementation. Responsive discovery, profile forms, city/age/gender filters, preferences, accounts, shortlist, interests, local messages, plan preview, block and report capture. | Two testers can register, opt in, connect and exchange a message. Founder validates flow, pricing presentation and the look on a phone. |
| 2 · Accounts and trust | Email verification, recovery, persistent sessions and the hosted database integration are implemented. Next add phone OTP, candidate consent for managed profiles, policy pages, private media, review and erasure. Select SMS, hosting and moderation providers. | Unapproved profiles and private photos are inaccessible. Moderator can review, suspend and restore a profile. Test deletion and restore from backup. |
| 3 · Matching and communication | Implement reciprocal weighted matching and nightly updates, advanced filters, saved searches, explicit interest lifecycle, notifications and realtime messaging. Implement report triage, photo verification and abuse controls. | Two real test accounts receive eligible daily results. Reciprocal acceptance unlocks the eligible channel. A block removes access across all entry points. |
| 4 · Paid web pilot | Replace preview grants with server-verified Razorpay orders, signed webhooks, entitlement ledger, quotas, refunds, reconciliation, invoices and an admin console. Agree final prices and tax treatment. | Duplicate events grant access once. Lost redirects recover. Failed payments stay unpaid. Refunded grants revoke correctly. |
| 5 · Launch readiness | Recruit a consenting cohort for the selected region. Complete privacy review, accessibility, load, backup and incident drills. Measure first match view, first mutual interest, conversion, refund rate and report response time. | Match supply is adequate, safety coverage is staffed and founders approve the rollout after reviewing pilot outcomes. |
| 6 · Android | Build Flutter screens against the same versioned API. Add Play Billing, push, deep links and receipt restoration. Assess PRD add-ons after pilot feedback. | Android purchase, cancellation, refund and restoration agree with server access. |
| 7 · iOS | Reuse Flutter flows, integrate Apple purchases, validate storefront requirements and introduce prioritised language support. | App review, purchase recovery, privacy behaviour and cross-device access verified. |

Deployment status: tested locally. Remote database persistence, live email delivery and hosted acceptance checks remain to be verified in a Vercel preview.
