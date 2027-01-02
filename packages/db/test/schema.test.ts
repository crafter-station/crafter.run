import { expect, test } from "bun:test"

import { getTableConfig } from "drizzle-orm/pg-core"
import {
  hotReloadPrints,
  hotReloadTourVotes,
  launchEvents,
  launchSettings,
  launchSignals,
  launchSyncRuns,
  launches,
  members,
  rateLimits,
  signalAttachments,
  signalEvents,
  signalNotificationLog,
  signalPushSubscriptions,
  signals,
  ships,
  shipUpdates,
  shipVotes,
  teamMemberships,
} from "../src/schema"

test("both prints belong to one existing badge and carry a size limit", () => {
  const config = getTableConfig(hotReloadPrints)
  expect(config.primaryKeys[0]?.columns.map((column) => column.name)).toEqual(["edition", "number"])
  expect(config.foreignKeys[0]?.getName()).toBe("hot_reload_prints_badge_fk")
  expect(config.foreignKeys[0]?.onDelete).toBe("cascade")
  expect(config.checks.map((check) => check.name)).toEqual([
    "hot_reload_prints_front_check",
    "hot_reload_prints_back_check",
  ])
  for (const face of [hotReloadPrints.front, hotReloadPrints.back]) {
    expect(face.getSQLType()).toBe("bytea")
    expect(face.notNull).toBe(true)
  }
})

test("tour votes are unique per season and voter, with separate optional email consent", () => {
  const config = getTableConfig(hotReloadTourVotes)
  expect(config.primaryKeys[0]?.columns.map((column) => column.name)).toEqual(["year", "voter_id"])
  expect(hotReloadTourVotes.countryCode.notNull).toBe(true)
  expect(hotReloadTourVotes.city.notNull).toBe(false)
  expect(hotReloadTourVotes.clerkEmailId.notNull).toBe(false)
  expect(hotReloadTourVotes.optedInAt.notNull).toBe(false)
  expect(config.checks.map((check) => check.name)).toContain("hot_reload_tour_consent_check")
})

test("Crafter origin and based locations are optional structured fields", () => {
  expect(members.originCity.notNull).toBe(false)
  expect(members.originCountryCode.notNull).toBe(false)
  expect(members.originLatitude.notNull).toBe(false)
  expect(members.originPlaceId.notNull).toBe(false)
  expect(members.basedCity.notNull).toBe(false)
  expect(members.basedCountryCode.notNull).toBe(false)
  expect(members.basedLongitude.notNull).toBe(false)
  expect(members.basedGeocodeConfidence.notNull).toBe(false)
})

test("Crafter career preferences have safe defaults", () => {
  expect(members.rolesOpenTo.notNull).toBe(true)
  expect(members.rolesOpenTo.hasDefault).toBe(true)
  expect(members.isJobSeeking.notNull).toBe(true)
  expect(members.isJobSeeking.hasDefault).toBe(true)
  expect(members.workArrangements.notNull).toBe(true)
  expect(members.workArrangements.hasDefault).toBe(true)
})

test("ship revisions use the precision exposed by the API", () => {
  expect(ships.updatedAt.getSQLType()).toBe("timestamp(3) with time zone")
})

test("Ship updates have a public publication timestamp", () => {
  expect(shipUpdates.publishedAt.notNull).toBe(true)
  expect(shipUpdates.publishedAt.hasDefault).toBe(true)
})

test("Ship votes require a Ship and authenticated user identity", () => {
  expect(shipVotes.shipId.notNull).toBe(true)
  expect(shipVotes.voterClerkUserId.notNull).toBe(true)
})

test("Rate limits keep one fixed-window counter row per key", () => {
  expect(rateLimits.key.getSQLType()).toBe("text")
  expect(rateLimits.count.getSQLType()).toBe("integer")
  expect(rateLimits.count.notNull).toBe(true)
  expect(rateLimits.resetAt.getSQLType()).toBe("timestamp with time zone")
  expect(rateLimits.resetAt.notNull).toBe(true)
})

test("Crafter Signals tables enforce scope, ask, status, and cascade constraints", () => {
  const memberConfig = getTableConfig(teamMemberships)
  expect(memberConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "team_memberships_role_check",
      "team_memberships_crew_scope_check",
      "team_memberships_email_mode_check",
      "team_memberships_quiet_hours_check",
    ]),
  )
  expect(teamMemberships.clerkUserId.primary).toBe(true)
  expect(teamMemberships.active.hasDefault).toBe(true)
  expect(teamMemberships.emailMode.hasDefault).toBe(true)
  expect(teamMemberships.quietHoursEnabled.hasDefault).toBe(true)

  const pushConfig = getTableConfig(signalPushSubscriptions)
  expect(pushConfig.foreignKeys[0]?.onDelete).toBe("cascade")
  expect(pushConfig.indexes.map((i) => i.config.name)).toContain(
    "signal_push_subscriptions_endpoint_idx",
  )

  const logConfig = getTableConfig(signalNotificationLog)
  expect(logConfig.foreignKeys.map((fk) => fk.onDelete)).toEqual(["cascade", "cascade"])
  expect(logConfig.indexes.map((i) => i.config.name)).toContain("signal_notification_log_dedup_idx")
  expect(logConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "signal_notification_log_kind_check",
      "signal_notification_log_channel_check",
    ]),
  )

  const signalConfig = getTableConfig(signals)
  expect(signalConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "signals_scope_check",
      "signals_to_kind_check",
      "signals_ask_check",
      "signals_due_at_check",
      "signals_status_check",
      "signals_audience_check",
    ]),
  )
  expect(signals.dueAt.notNull).toBe(false)
  expect(signals.version.hasDefault).toBe(true)

  const eventConfig = getTableConfig(signalEvents)
  expect(eventConfig.foreignKeys[0]?.onDelete).toBe("cascade")
  expect(eventConfig.indexes.map((i) => i.config.name)).toContain("signal_events_seen_unique_idx")
  expect(eventConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining(["signal_events_kind_check", "signal_events_via_check"]),
  )

  const attachmentConfig = getTableConfig(signalAttachments)
  expect(attachmentConfig.foreignKeys.map((fk) => fk.getName())).toEqual(
    expect.arrayContaining([
      "signal_attachments_signal_fk",
      "signal_attachments_uploader_fk",
      "signal_attachments_deleted_by_fk",
    ]),
  )
  expect(attachmentConfig.foreignKeys.every((fk) => fk.onDelete === "restrict")).toBe(true)
  expect(attachmentConfig.indexes.map((i) => i.config.name)).toEqual(
    expect.arrayContaining([
      "signal_attachments_pathname_idx",
      "signal_attachments_signal_live_idx",
      "signal_attachments_idempotency_idx",
      "signal_attachments_uploader_created_idx",
      "signal_attachments_pending_expiry_idx",
      "signal_attachments_ready_purge_idx",
      "signal_attachments_blob_cleanup_idx",
    ]),
  )
  expect(attachmentConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "signal_attachments_id_check",
      "signal_attachments_status_check",
      "signal_attachments_upload_mode_check",
      "signal_attachments_context_check",
      "signal_attachments_via_check",
      "signal_attachments_kind_check",
      "signal_attachments_size_check",
      "signal_attachments_name_check",
      "signal_attachments_pathname_check",
      "signal_attachments_sha256_check",
      "signal_attachments_mime_check",
      "signal_attachments_blob_url_check",
      "signal_attachments_ready_check",
      "signal_attachments_deleted_check",
      "signal_attachments_inline_check",
      "signal_attachments_preview_check",
      "signal_attachments_downloaded_by_check",
      "signal_attachments_idempotency_check",
    ]),
  )
})

test("Crafter Launches tables enforce status, URL, dedup and cascade invariants", () => {
  const launchConfig = getTableConfig(launches)
  expect(launchConfig.indexes.map((i) => i.config.name)).toEqual(
    expect.arrayContaining([
      "launches_slug_idx",
      "launches_luma_event_id_idx",
      "launches_status_launch_at_idx",
    ]),
  )
  expect(launchConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "launches_slug_check",
      "launches_status_check",
      "launches_published_check",
      "launches_url_check",
      "launches_timing_check",
    ]),
  )
  expect(launchConfig.foreignKeys[0]?.onDelete).toBe("set null")

  const eventConfig = getTableConfig(launchEvents)
  expect(eventConfig.foreignKeys[0]?.onDelete).toBe("cascade")
  expect(eventConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining(["launch_events_kind_check", "launch_events_via_check"]),
  )

  const signalLinkConfig = getTableConfig(launchSignals)
  expect(signalLinkConfig.primaryKeys[0]?.columns.map((c) => c.name)).toEqual([
    "launch_id",
    "milestone",
    "discriminator",
  ])
  expect(signalLinkConfig.foreignKeys.every((fk) => fk.onDelete === "cascade")).toBe(true)

  const syncConfig = getTableConfig(launchSyncRuns)
  expect(syncConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "launch_sync_runs_trigger_check",
      "launch_sync_runs_status_check",
      "launch_sync_runs_source_check",
    ]),
  )

  const settingsConfig = getTableConfig(launchSettings)
  expect(settingsConfig.checks.map((c) => c.name)).toEqual(
    expect.arrayContaining([
      "launch_settings_singleton_check",
      "launch_settings_teaser_days_check",
      "launch_settings_version_check",
    ]),
  )
  expect(launchSettings.defaultTeaserDays.default).toBe(5)
  expect(launchSettings.version.default).toBe(1)
})
