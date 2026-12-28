import { expect, test } from "bun:test"

import { getTableConfig } from "drizzle-orm/pg-core"
import {
  hotReloadPrints,
  hotReloadTourVotes,
  members,
  rateLimits,
  ships,
  shipUpdates,
  shipVotes,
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
