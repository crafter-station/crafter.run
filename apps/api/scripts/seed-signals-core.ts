import { resolve } from "node:path"

import { loadEnvConfig } from "@next/env"

const apiDirectory = resolve(import.meta.dir, "..")
loadEnvConfig(apiDirectory)
if (!process.env.DATABASE_URL) {
  const apiEnvironment = { ...process.env }
  loadEnvConfig(resolve(apiDirectory, "../web"), false, console, true)
  Object.assign(process.env, apiEnvironment)
}

const { createClerkClient } = await import("@clerk/backend")
const { CORE_ROSTER, getDb, profileFromClerkUser } = await import("../src/signals")
const { teamMemberships } = await import("@crafter/db/schema")

const secretKey = process.env.CLERK_SECRET_KEY
if (!secretKey) {
  console.error("CLERK_SECRET_KEY is not set.")
  process.exit(1)
}

const db = getDb()
const clerk = createClerkClient({ secretKey })
const pageSize = 100
let offset = 0
let inserted = 0
let present = 0
let scanned = 0

for (;;) {
  const page = await clerk.users.getUserList({ limit: pageSize, offset })
  for (const user of page.data) {
    scanned += 1
    const profile = profileFromClerkUser(user as never)
    if (!profile) continue
    const rows = await db
      .insert(teamMemberships)
      .values({
        clerkUserId: user.id,
        handle: profile.handle,
        displayName: profile.displayName,
        role: profile.role,
        scopes: profile.scopes,
        timezone: profile.timezone ?? undefined,
        active: true,
      })
      .onConflictDoNothing()
      .returning({ clerkUserId: teamMemberships.clerkUserId })
    if (rows.length > 0) inserted += 1
    else present += 1
  }
  offset += page.data.length
  if (page.data.length < pageSize) break
}

console.log(
  `Scanned ${scanned} Clerk accounts against ${CORE_ROSTER.length} Core handles: ${inserted} added, ${present} already present.`,
)
