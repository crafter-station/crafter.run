# Crafter API changelog

Contract changes in `api.crafter.run` that affect other projects. Newest first. The full schema is at `https://api.crafter.run/openapi.json`. Record contract changes only: no secrets, environment values, member data or unfixed security issues.

## 2027-01-02

### Crafter Commons Treasury

`/v1/signals/treasury` exposes the private Core-only provenance ledger, contributor scoreboard and contribution-weighted resource requests for the shared Crafter Commons Treasury (`Crafter Commons, LLC`). Non-Core members and bots receive `404` on reads and `403` on writes.

- `GET /v1/signals/treasury` returns totals (ecosystem volume, settled balance, committed, available, pending inflows), per-member Core provenance including `$0` rows, open/recent resource requests and ledger entries.
- `GET /v1/signals/treasury/entries?limit=` lists append-only ledger entries.
- `POST /v1/signals/treasury/entries` (supports `Idempotency-Key` header) and `POST /v1/signals/treasury/entries/:id/settle` are restricted to explicitly configured Treasury admins (`TREASURY_ADMIN_IDS` immutable Clerk user IDs, failing closed when unset).
- `POST /v1/signals/treasury/requests` allows any active Core member to propose a budget allocation, freezes the active Core electorate and weights atomically, and optionally emits a generic `update` Signal to `core`.
- `POST /v1/signals/treasury/requests/:id/vote` atomically records a contribution-weighted vote (`approve` | `reject`) against the frozen electorate, checks uncommitted available balance on approval, and auto-decides at strict majority (`> 50%`).
- `POST /v1/signals/treasury/requests/:id/disburse` atomically records the outflow and marks an `approved` request `disbursed` (admin only, balance-checked).
- `POST /v1/signals/treasury/requests/:id/cancel` lets the requester (while open) or a Treasury admin cancel a request.

Action needed: apply migration `0041_signals_treasury` before deploying.

## 2027-01-01

### Overdue Signals stay in the inbox

`GET /v1/signals/inbox` keeps an overdue signal with the person who still owes an answer. A past-due direct `do` stays in the assignee's `teToca`. A past-due `confirm` stays in `teToca` for anyone who has not answered. Unclaimed group `do` and a lapsed lease stay in `abiertos`. `cerradas` still lists only `done`, `declined`, `cancelled` and `fixed`. Authors still see the same overdue work in `esperando`.

Action needed: none for existing clients. Inbox UIs should keep treating `expired` as live work.

### Weekly launches email

`/v1/signals/mail` manages the weekly opt-in email about upcoming launches. Only authorized Core senders can use it. Other members get `404` on reads and `403` on writes.

- `GET /v1/signals/mail` returns the sending state, subscriber counts and recent campaigns.
- `GET /v1/signals/mail/campaigns?limit=` lists campaigns and `GET /v1/signals/mail/campaigns/:id` returns one with its preview.
- `POST /v1/signals/mail/campaigns` creates a draft prefilled from the public launches feed. `dryRun: true` returns the draft without saving it. With no launches and no `body` it answers `409 no_launches`.
- `PATCH .../:id`, `POST .../:id/test` and `POST .../:id/send` take the `version` you reviewed. Tests go only to the caller's own email. A version must be tested before it can be sent.
- `POST .../:id/cancel` and `POST .../:id/resume` stop or continue a campaign.
- `503 mail_unavailable` means the mail service is off or unreachable.

Action needed: none for existing clients.

### Signals bot access

A team bot can call Signals with its own bearer token. Signals it files have `authorHandle: "kekito"`.

- Allowed routes: `GET /v1/signals/inbox`, `GET /v1/signals/:id`, `GET /v1/signals/members` and `POST /v1/signals`. Every other private route answers `401`.
- The bot reads only `core` signals addressed to the whole `core` group and signals it created. Anything else answers `404`.
- In the bot inbox, its own open signals are in `esperando` and other open group signals are in `abiertos`.
- Bot responses carry `waUrl: null`, `sourceUrl: null` and `events[].metadata: null`. `GET /v1/signals/members` lists Core members only.
- `POST /v1/signals` requires an `Idempotency-Key` and `scope: "core"`. The bot can create 20 signals per 24 hours, then gets `429 rate_limited`.
- Events from the bot keep `via: "mcp"` and add `metadata.channel: "whatsapp"`.
- Any recipient of a bot signal can `cancel` it from the web or with `crafter signals cancel <id>`.

Action needed: none for existing clients. Bots should tell people that direct requests between members are only on crafter.run/signals.

## 2026-12-31

### Update signals

`ask` accepts `update`, an announcement with no response. `dueAt` is `null` for updates and `GET /v1/signals/inbox` returns them in a new `updates` array.

Action needed: clients must accept `dueAt: null` and the new `ask` value. `@crafter/cli` supports it from 0.14.0.

### Resolved teaser days

`teaserDays` in `GET /v1/launches/public` now falls back to the global default when a launch sets none. Changing the default sends a `launches.changed` webhook with `{ scope: "settings", defaultTeaserDays, updatedAt }` instead of `id`, `slug` and `status`.

Action needed: webhook receivers should accept both payload shapes.

## 2026-12-30

### Launches feed and webhook

- `GET /v1/launches/public` returns `{ schemaVersion: 1, generatedAt, launches }` for published launches, without auth.
- `GET /v1/signals/me` returns the signed-in Signals member.
- Publishing or changing a launch sends a `launches.changed` webhook with `{ id, slug, status, updatedAt }`, signed in `X-Crafter-Timestamp` and `X-Crafter-Signature`.

## 2026-12-29

### Signals

`/v1/signals` endpoints for signals, meetings and inventory.
