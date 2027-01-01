# Crafter API changelog

Contract changes in `api.crafter.run` that affect other projects. Newest first. The full schema is at `https://api.crafter.run/openapi.json`. Record contract changes only: no secrets, environment values, member data or unfixed security issues.

## 2027-01-01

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
