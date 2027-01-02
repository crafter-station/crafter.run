import {
  memberSources,
  memberTrusts,
  shipLinkTypes,
  shipSources,
  shipStatuses,
} from "@crafter/contracts"
import { sql } from "drizzle-orm"
import {
  bigint,
  bigserial,
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  primaryKey,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

export const shipStatus = pgEnum("ship_status", shipStatuses)
export const shipSource = pgEnum("ship_source", shipSources)
export const memberSource = pgEnum("member_source", memberSources)
export const memberTrust = pgEnum("member_trust", memberTrusts)
export const shipLinkType = pgEnum("ship_link_type", shipLinkTypes)

export const members = pgTable(
  "members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull().unique(),
    handle: text("handle").notNull(),
    displayName: text("display_name").notNull(),
    bio: text("bio"),
    avatarUrl: text("avatar_url"),
    githubUrl: text("github_url"),
    gitlabUrl: text("gitlab_url"),
    linkedinUrl: text("linkedin_url"),
    instagramUrl: text("instagram_url"),
    xUrl: text("x_url"),
    primaryWebsiteUrl: text("primary_website_url"),
    secondaryWebsiteUrl: text("secondary_website_url"),
    currentRole: text("current_role"),
    rolesOpenTo: text("roles_open_to")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    isJobSeeking: boolean("is_job_seeking").default(false).notNull(),
    salaryMin: integer("salary_min"),
    salaryMax: integer("salary_max"),
    salaryCurrency: text("salary_currency"),
    workArrangements: text("work_arrangements")
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    onsiteCity: text("onsite_city"),
    resumeUrl: text("resume_url"),
    originCity: text("origin_city"),
    originRegion: text("origin_region"),
    originCountry: text("origin_country"),
    originCountryCode: text("origin_country_code"),
    originLatitude: doublePrecision("origin_latitude"),
    originLongitude: doublePrecision("origin_longitude"),
    originPlaceId: text("origin_place_id"),
    originGeocodeProvider: text("origin_geocode_provider"),
    originGeocodeConfidence: doublePrecision("origin_geocode_confidence"),
    basedCity: text("based_city"),
    basedRegion: text("based_region"),
    basedCountry: text("based_country"),
    basedCountryCode: text("based_country_code"),
    basedLatitude: doublePrecision("based_latitude"),
    basedLongitude: doublePrecision("based_longitude"),
    basedPlaceId: text("based_place_id"),
    basedGeocodeProvider: text("based_geocode_provider"),
    basedGeocodeConfidence: doublePrecision("based_geocode_confidence"),
    source: memberSource("source").default("web").notNull(),
    trust: memberTrust("trust").default("new").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("members_handle_lower_idx").on(sql`lower(${table.handle})`),
    index("members_origin_country_city_idx").on(table.originCountryCode, table.originCity),
    index("members_based_country_city_idx").on(table.basedCountryCode, table.basedCity),
    check("members_handle_check", sql`${table.handle} ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'`),
    check(
      "members_display_name_check",
      sql`char_length(trim(${table.displayName})) between 1 and 80`,
    ),
    check(
      "members_bio_check",
      sql`${table.bio} is null or char_length(trim(${table.bio})) between 1 and 280`,
    ),
    check(
      "members_avatar_url_check",
      sql`${table.avatarUrl} is null or ${table.avatarUrl} ~ '^https?://'`,
    ),
    check(
      "members_github_url_check",
      sql`${table.githubUrl} is null or ${table.githubUrl} ~ '^https?://'`,
    ),
    check(
      "members_gitlab_url_check",
      sql`${table.gitlabUrl} is null or ${table.gitlabUrl} ~ '^https?://'`,
    ),
    check(
      "members_linkedin_url_check",
      sql`${table.linkedinUrl} is null or ${table.linkedinUrl} ~ '^https?://'`,
    ),
    check(
      "members_instagram_url_check",
      sql`${table.instagramUrl} is null or ${table.instagramUrl} ~ '^https?://'`,
    ),
    check("members_x_url_check", sql`${table.xUrl} is null or ${table.xUrl} ~ '^https?://'`),
    check(
      "members_primary_website_url_check",
      sql`${table.primaryWebsiteUrl} is null or ${table.primaryWebsiteUrl} ~ '^https?://'`,
    ),
    check(
      "members_secondary_website_url_check",
      sql`${table.secondaryWebsiteUrl} is null or ${table.secondaryWebsiteUrl} ~ '^https?://'`,
    ),
    check(
      "members_current_role_check",
      sql`${table.currentRole} is null or char_length(trim(${table.currentRole})) between 1 and 120`,
    ),
    check("members_roles_open_to_check", sql`cardinality(${table.rolesOpenTo}) <= 10`),
    check(
      "members_salary_range_check",
      sql`(${table.salaryMin} is null and ${table.salaryMax} is null and ${table.salaryCurrency} is null) or (${table.salaryMin} is not null and ${table.salaryMax} is not null and ${table.salaryCurrency} is not null and ${table.salaryMin} >= 0 and ${table.salaryMin} <= ${table.salaryMax} and ${table.salaryMax} <= 10000000 and ${table.salaryCurrency} ~ '^[A-Z]{3}$')`,
    ),
    check(
      "members_work_arrangements_check",
      sql`cardinality(${table.workArrangements}) <= 3 and ${table.workArrangements} <@ array['remote', 'onsite', 'hybrid']::text[]`,
    ),
    check(
      "members_onsite_city_check",
      sql`${table.onsiteCity} is null or char_length(trim(${table.onsiteCity})) between 1 and 120`,
    ),
    check(
      "members_onsite_preference_check",
      sql`((${table.workArrangements} && array['onsite', 'hybrid']::text[]) and ${table.onsiteCity} is not null) or (not (${table.workArrangements} && array['onsite', 'hybrid']::text[]) and ${table.onsiteCity} is null)`,
    ),
    check(
      "members_resume_url_check",
      sql`${table.resumeUrl} is null or ${table.resumeUrl} ~ '^https?://'`,
    ),
    check(
      "members_origin_city_check",
      sql`${table.originCity} is null or char_length(trim(${table.originCity})) between 1 and 80`,
    ),
    check(
      "members_origin_region_check",
      sql`${table.originRegion} is null or char_length(trim(${table.originRegion})) between 1 and 120`,
    ),
    check(
      "members_origin_country_check",
      sql`${table.originCountry} is null or char_length(trim(${table.originCountry})) between 1 and 80`,
    ),
    check(
      "members_origin_country_code_check",
      sql`${table.originCountryCode} is null or ${table.originCountryCode} ~ '^[A-Z]{2}$'`,
    ),
    check(
      "members_origin_coordinates_check",
      sql`(${table.originLatitude} is null and ${table.originLongitude} is null) or (${table.originLatitude} is not null and ${table.originLongitude} is not null and ${table.originLatitude} between -90 and 90 and ${table.originLongitude} between -180 and 180)`,
    ),
    check(
      "members_origin_place_id_check",
      sql`${table.originPlaceId} is null or char_length(trim(${table.originPlaceId})) between 1 and 200`,
    ),
    check(
      "members_origin_geocode_provider_check",
      sql`${table.originGeocodeProvider} is null or char_length(trim(${table.originGeocodeProvider})) between 1 and 40`,
    ),
    check(
      "members_origin_geocode_confidence_check",
      sql`${table.originGeocodeConfidence} is null or (${table.originGeocodeConfidence} >= 0 and ${table.originGeocodeConfidence} <= 1)`,
    ),
    check(
      "members_based_city_check",
      sql`${table.basedCity} is null or char_length(trim(${table.basedCity})) between 1 and 80`,
    ),
    check(
      "members_based_region_check",
      sql`${table.basedRegion} is null or char_length(trim(${table.basedRegion})) between 1 and 120`,
    ),
    check(
      "members_based_country_check",
      sql`${table.basedCountry} is null or char_length(trim(${table.basedCountry})) between 1 and 80`,
    ),
    check(
      "members_based_country_code_check",
      sql`${table.basedCountryCode} is null or ${table.basedCountryCode} ~ '^[A-Z]{2}$'`,
    ),
    check(
      "members_based_coordinates_check",
      sql`(${table.basedLatitude} is null and ${table.basedLongitude} is null) or (${table.basedLatitude} is not null and ${table.basedLongitude} is not null and ${table.basedLatitude} between -90 and 90 and ${table.basedLongitude} between -180 and 180)`,
    ),
    check(
      "members_based_place_id_check",
      sql`${table.basedPlaceId} is null or char_length(trim(${table.basedPlaceId})) between 1 and 200`,
    ),
    check(
      "members_based_geocode_provider_check",
      sql`${table.basedGeocodeProvider} is null or char_length(trim(${table.basedGeocodeProvider})) between 1 and 40`,
    ),
    check(
      "members_based_geocode_confidence_check",
      sql`${table.basedGeocodeConfidence} is null or (${table.basedGeocodeConfidence} >= 0 and ${table.basedGeocodeConfidence} <= 1)`,
    ),
  ],
)

export const ships = pgTable(
  "ships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerMemberId: uuid("owner_member_id")
      .notNull()
      .references(() => members.id, { onDelete: "restrict" }),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    tagline: text("tagline").notNull(),
    description: text("description").notNull(),
    imageUrl: text("image_url"),
    socialPostUrl: text("social_post_url"),
    status: shipStatus("status").default("draft").notNull(),
    reviewNote: text("review_note"),
    source: shipSource("source").default("web").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "string" }),
    // Set by an admin to feature the Ship on /ships; the most recent value wins.
    featuredAt: timestamp("featured_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string", precision: 3 })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ships_featured_at_idx")
      .on(table.featuredAt.desc())
      .where(sql`${table.featuredAt} is not null`),
    index("ships_owner_created_idx").on(table.ownerMemberId, table.createdAt.desc()),
    index("ships_status_published_idx").on(table.status, table.publishedAt.desc()),
    check("ships_slug_check", sql`${table.slug} ~ '^[a-z0-9][a-z0-9-]{1,78}[a-z0-9]$'`),
    check("ships_name_check", sql`char_length(trim(${table.name})) between 1 and 100`),
    check("ships_tagline_check", sql`char_length(trim(${table.tagline})) between 4 and 180`),
    check(
      "ships_description_check",
      sql`char_length(trim(${table.description})) between 20 and 5000`,
    ),
    check(
      "ships_image_url_check",
      sql`${table.imageUrl} is null or ${table.imageUrl} ~ '^https?://'`,
    ),
    check(
      "ships_social_post_url_check",
      sql`${table.socialPostUrl} is null or ${table.socialPostUrl} ~ '^https?://'`,
    ),
    check(
      "ships_published_at_check",
      sql`(${table.status} = 'published' and ${table.publishedAt} is not null) or (${table.status} <> 'published')`,
    ),
  ],
)

export const shipLinks = pgTable(
  "ship_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shipId: uuid("ship_id")
      .notNull()
      .references(() => ships.id, { onDelete: "cascade" }),
    type: shipLinkType("type").notNull(),
    url: text("url").notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ship_links_ship_idx").on(table.shipId),
    uniqueIndex("ship_links_ship_type_url_idx").on(table.shipId, table.type, table.url),
    uniqueIndex("ship_links_public_url_idx")
      .on(table.url)
      .where(sql`${table.type} in ('repository', 'website')`),
    check(
      "ship_links_url_check",
      sql`char_length(${table.url}) between 8 and 2048 and ${table.url} ~ '^https?://'`,
    ),
  ],
)

export const shipUpdates = pgTable(
  "ship_updates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shipId: uuid("ship_id")
      .notNull()
      .references(() => ships.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    imageUrl: text("image_url"),
    socialPostUrl: text("social_post_url"),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ship_updates_ship_published_idx").on(table.shipId, table.publishedAt.desc()),
    check("ship_updates_title_check", sql`char_length(trim(${table.title})) between 1 and 100`),
    check(
      "ship_updates_description_check",
      sql`char_length(trim(${table.description})) between 4 and 5000`,
    ),
    check(
      "ship_updates_image_url_check",
      sql`${table.imageUrl} is null or ${table.imageUrl} ~ '^https?://'`,
    ),
    check(
      "ship_updates_social_post_url_check",
      sql`${table.socialPostUrl} is null or ${table.socialPostUrl} ~ '^https?://'`,
    ),
  ],
)

export const shipProvenance = pgTable(
  "ship_provenance",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shipId: uuid("ship_id")
      .notNull()
      .references(() => ships.id, { onDelete: "cascade" }),
    value: text("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("ship_provenance_ship_idx").on(table.shipId),
    uniqueIndex("ship_provenance_ship_value_idx").on(table.shipId, table.value),
    check("ship_provenance_value_check", sql`char_length(trim(${table.value})) between 1 and 2048`),
  ],
)

export const shipVotes = pgTable(
  "ship_votes",
  {
    shipId: uuid("ship_id")
      .notNull()
      .references(() => ships.id, { onDelete: "cascade" }),
    voterClerkUserId: text("voter_clerk_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.shipId, table.voterClerkUserId] }),
    index("ship_votes_voter_clerk_user_idx").on(table.voterClerkUserId),
  ],
)

export const apiIdempotencyKeys = pgTable(
  "api_idempotency_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    route: text("route").notNull(),
    requestHash: text("request_hash").notNull().default(""),
    responseStatus: text("response_status"),
    responseBody: jsonb("response_body"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("api_idempotency_member_key_route_idx").on(table.memberId, table.key, table.route),
    check("api_idempotency_key_check", sql`char_length(${table.key}) between 8 and 200`),
  ],
)

export const apiRateLimits = pgTable(
  "api_rate_limits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    operation: text("operation").notNull(),
    windowStartedAt: timestamp("window_started_at", {
      withTimezone: true,
      mode: "string",
    }).notNull(),
    count: integer("count").notNull().default(1),
  },
  (table) => [
    uniqueIndex("api_rate_limits_member_operation_window_idx").on(
      table.memberId,
      table.operation,
      table.windowStartedAt,
    ),
  ],
)

export const nextProjects = pgTable(
  "next_projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    idea: text("idea").notNull(),
    alias: text("alias"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("next_projects_idea_length", sql`char_length(trim(${table.idea})) between 4 and 600`),
    check(
      "next_projects_alias_length",
      sql`${table.alias} is null or char_length(trim(${table.alias})) between 1 and 80`,
    ),
  ],
)

export const nextProjectVotes = pgTable(
  "next_project_votes",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => nextProjects.id, { onDelete: "cascade" }),
    voterId: text("voter_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.voterId] }),
    check(
      "next_project_votes_voter_id_length",
      sql`char_length(${table.voterId}) between 16 and 120`,
    ),
  ],
)

export const audienceQuestions = pgTable(
  "audience_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    boardSlug: text("board_slug").notNull(),
    question: text("question").notNull(),
    context: text("context"),
    alias: text("alias"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("audience_questions_board_created_idx").on(table.boardSlug, table.createdAt.desc()),
    check(
      "audience_questions_board_slug_check",
      sql`${table.boardSlug} ~ '^[a-z0-9][a-z0-9-]*[a-z0-9]$' and char_length(${table.boardSlug}) between 2 and 80`,
    ),
    check(
      "audience_questions_question_check",
      sql`char_length(trim(${table.question})) between 4 and 900`,
    ),
    check(
      "audience_questions_context_check",
      sql`${table.context} is null or char_length(trim(${table.context})) between 1 and 1200`,
    ),
    check(
      "audience_questions_alias_check",
      sql`${table.alias} is null or char_length(trim(${table.alias})) between 2 and 80`,
    ),
  ],
)

export const audienceQuestionVotes = pgTable(
  "audience_question_votes",
  {
    questionId: uuid("question_id")
      .notNull()
      .references(() => audienceQuestions.id, { onDelete: "cascade" }),
    voterId: text("voter_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.questionId, table.voterId] }),
    check(
      "audience_question_votes_voter_id_check",
      sql`char_length(${table.voterId}) between 16 and 120`,
    ),
  ],
)

export const ossRadarSnapshots = pgTable(
  "oss_radar_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    generatedAt: timestamp("generated_at", { withTimezone: true, mode: "string" })
      .notNull()
      .unique(),
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("oss_radar_snapshots_generated_idx").on(table.generatedAt.desc())],
)

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true, mode: "string" }).notNull(),
})

export const bountySubmissions = pgTable(
  "bounty_submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bountySlug: text("bounty_slug").notNull(),
    clerkUserId: text("clerk_user_id").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    whatsappContact: text("whatsapp_contact").notNull(),
    postUrl: text("post_url").notNull(),
    attendsInPerson: boolean("attends_in_person").notNull(),
    contactConsent: boolean("contact_consent").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("bounty_submissions_bounty_user_idx").on(table.bountySlug, table.clerkUserId),
    check(
      "bounty_submissions_whatsapp_contact_check",
      sql`char_length(${table.whatsappContact}) between 3 and 40`,
    ),
    check("bounty_submissions_post_url_check", sql`${table.postUrl} ~ '^https://'`),
  ],
)

export const hotReloadTourVotes = pgTable(
  "hot_reload_tour_votes",
  {
    year: integer("year").notNull(),
    voterId: text("voter_id").notNull(),
    countryCode: text("country_code").notNull(),
    city: text("city"),
    locale: text("locale").notNull(),
    clerkEmailId: text("clerk_email_id"),
    optedInAt: timestamp("opted_in_at", { withTimezone: true, mode: "string" }),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.year, table.voterId] }),
    index("hot_reload_tour_country_idx").on(table.year, table.countryCode),
    check("hot_reload_tour_country_check", sql`${table.countryCode} ~ '^[A-Z]{2}$'`),
    check("hot_reload_tour_city_check", sql`char_length(${table.city}) between 1 and 80`),
    check(
      "hot_reload_tour_consent_check",
      sql`(${table.optedInAt} is null and ${table.clerkEmailId} is null) or (${table.voterId} like 'clerk:%' and ${table.optedInAt} is not null and ${table.clerkEmailId} is not null)`,
    ),
  ],
)

export const eventOrders = pgTable(
  "event_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventSlug: text("event_slug").notNull(),
    clerkUserId: text("clerk_user_id").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    drinkId: text("drink_id").notNull(),
    foodId: text("food_id").notNull(),
    total: integer("total").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("event_orders_event_user_idx").on(table.eventSlug, table.clerkUserId),
    check("event_orders_name_check", sql`char_length(trim(${table.name})) between 2 and 80`),
    check("event_orders_total_check", sql`${table.total} between 1 and 100`),
  ],
)

export const hotReloadBadges = pgTable(
  "hot_reload_badges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    edition: integer("edition").notNull(),
    number: integer("number").notNull(),
    clerkUserId: text("clerk_user_id").notNull(),
    name: text("name").notNull(),
    checkedIn: boolean("checked_in").notNull(),
    /** Lanyard and holder picked by the attendee: a, b or c. */
    variant: text("variant").default("a").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("hot_reload_badges_variant_check", sql`${table.variant} in ('a', 'b', 'c')`),
    uniqueIndex("hot_reload_badges_edition_user_idx").on(table.edition, table.clerkUserId),
    uniqueIndex("hot_reload_badges_edition_number_idx").on(table.edition, table.number),
    check("hot_reload_badges_name_check", sql`char_length(trim(${table.name})) between 2 and 80`),
  ],
)

/** One collectible badge per attendee of a one-off event (keyed by its slug); images live in R2 under the badge number. */
export const eventBadges = pgTable(
  "event_badges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventSlug: text("event_slug").notNull(),
    number: integer("number").notNull(),
    clerkUserId: text("clerk_user_id").notNull(),
    name: text("name").notNull(),
    checkedIn: boolean("checked_in").notNull(),
    variant: text("variant").default("a").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("event_badges_variant_check", sql`${table.variant} in ('a', 'b', 'c')`),
    uniqueIndex("event_badges_event_user_idx").on(table.eventSlug, table.clerkUserId),
    uniqueIndex("event_badges_event_number_idx").on(table.eventSlug, table.number),
    check("event_badges_name_check", sql`char_length(trim(${table.name})) between 2 and 80`),
  ],
)

/** Private venue-entry records. Not part of the public members or Ships API. */
export const eventAccess = pgTable(
  "event_access",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventSlug: text("event_slug").notNull(),
    clerkUserId: text("clerk_user_id").notNull(),
    email: text("email").notNull(),
    fullName: text("full_name").notNull(),
    documentType: text("document_type").notNull(),
    documentNumber: text("document_number").notNull(),
    vehiclePlate: text("vehicle_plate"),
    equipment: jsonb("equipment").$type<string[]>().notNull(),
    consentedAt: timestamp("consented_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("event_access_event_user_idx").on(table.eventSlug, table.clerkUserId),
    check("event_access_name_check", sql`char_length(trim(${table.fullName})) between 2 and 120`),
    check(
      "event_access_document_type_check",
      sql`${table.documentType} in ('dni', 'foreign', 'passport')`,
    ),
    check("event_access_document_check", sql`${table.documentNumber} ~ '^[A-Z0-9-]{6,20}$'`),
    check(
      "event_access_equipment_check",
      sql`jsonb_typeof(${table.equipment}) = 'array' and jsonb_array_length(${table.equipment}) <= 10`,
    ),
  ],
)

/** Guest list for events whose Luma calendar we cannot query. Rows come from a Luma export. */
export const eventGuest = pgTable(
  "event_guest",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    lumaEventId: text("luma_event_id").notNull(),
    email: text("email").notNull(),
    name: text("name"),
    approvalStatus: text("approval_status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("event_guest_event_email_idx").on(table.lumaEventId, table.email),
    check("event_guest_email_check", sql`${table.email} = lower(${table.email})`),
  ],
)

/** One credit round per event: the admin opens a presence window, then closes it to hand out codes. */
export const eventCreditRound = pgTable(
  "event_credit_round",
  {
    eventSlug: text("event_slug").primaryKey(),
    state: text("state").default("idle").notNull(),
    code: text("code"),
    openedAt: timestamp("opened_at", { withTimezone: true, mode: "string" }),
    closedAt: timestamp("closed_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    check("event_credit_round_state_check", sql`${table.state} in ('idle', 'open', 'closed')`),
  ],
)

/** Who checked in for credits: listed Luma guests and the walk-in waitlist. */
export const eventCreditEntry = pgTable(
  "event_credit_entry",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventSlug: text("event_slug").notNull(),
    clerkUserId: text("clerk_user_id").notNull(),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    presentAt: timestamp("present_at", { withTimezone: true, mode: "string" }),
    attempts: integer("attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true, mode: "string" }),
    reportedAt: timestamp("reported_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("event_credit_entry_event_user_idx").on(table.eventSlug, table.clerkUserId),
    check("event_credit_entry_kind_check", sql`${table.kind} in ('luma', 'waitlist')`),
    check("event_credit_entry_name_check", sql`char_length(trim(${table.name})) between 2 and 120`),
  ],
)

/** Single-use credit codes. A burned code stays recorded against the person it failed for. */
export const eventCreditCode = pgTable(
  "event_credit_code",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventSlug: text("event_slug").notNull(),
    code: text("code").notNull(),
    reserve: boolean("reserve").default(false).notNull(),
    status: text("status").default("free").notNull(),
    assignedTo: text("assigned_to"),
    assignedAt: timestamp("assigned_at", { withTimezone: true, mode: "string" }),
    /** First time the owner opened or copied the code; redemption itself happens outside crafter.run. */
    claimedAt: timestamp("claimed_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    uniqueIndex("event_credit_code_event_code_idx").on(table.eventSlug, table.code),
    uniqueIndex("event_credit_code_assigned_idx")
      .on(table.eventSlug, table.assignedTo)
      .where(sql`${table.status} = 'assigned'`),
    check("event_credit_code_status_check", sql`${table.status} in ('free', 'assigned', 'burned')`),
  ],
)

/** Core team meeting records. Private: read only by Core members behind Clerk, never by the public APIs. */
export const coreMeetings = pgTable(
  "core_meetings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    heldAt: timestamp("held_at", { withTimezone: true, mode: "string" }).notNull(),
    durationMinutes: integer("duration_minutes"),
    summary: text("summary").notNull(),
    attendees: jsonb("attendees").$type<string[]>().notNull(),
    body: text("body").notNull(),
    transcript: text("transcript"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("core_meetings_slug_idx").on(table.slug),
    index("core_meetings_held_at_idx").on(table.heldAt),
    check("core_meetings_slug_check", sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("core_meetings_attendees_check", sql`jsonb_typeof(${table.attendees}) = 'array'`),
  ],
)

/**
 * What the team has: tools, shared accounts and social profiles. Private: read and written only by
 * Core members behind Clerk. Never stores a credential; `secretRef` points at the password manager item.
 */
export const teamAssets = pgTable(
  "team_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull(),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    url: text("url"),
    status: text("status").notNull().default("unknown"),
    visibility: text("visibility").notNull().default("core"),
    owner: text("owner"),
    access: jsonb("access").$type<string[]>().notNull().default([]),
    perk: text("perk"),
    notes: text("notes"),
    secretRef: text("secret_ref"),
    verifiedAt: timestamp("verified_at", { withTimezone: true, mode: "string" }),
    verifiedBy: text("verified_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("team_assets_slug_idx").on(table.slug),
    check("team_assets_slug_check", sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("team_assets_slug_length_check", sql`char_length(${table.slug}) between 2 and 120`),
    check("team_assets_kind_check", sql`${table.kind} in ('tool', 'account', 'social')`),
    check("team_assets_status_check", sql`${table.status} in ('alive', 'dead', 'unknown')`),
    check("team_assets_visibility_check", sql`${table.visibility} in ('public', 'crew', 'core')`),
    check("team_assets_access_check", sql`jsonb_typeof(${table.access}) = 'array'`),
  ],
)

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
})

export const hotReloadPrints = pgTable(
  "hot_reload_prints",
  {
    edition: integer("edition").notNull(),
    number: integer("number").notNull(),
    front: bytea("front").notNull(),
    back: bytea("back").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.edition, table.number] }),
    foreignKey({
      name: "hot_reload_prints_badge_fk",
      columns: [table.edition, table.number],
      foreignColumns: [hotReloadBadges.edition, hotReloadBadges.number],
    }).onDelete("cascade"),
    check("hot_reload_prints_front_check", sql`octet_length(${table.front}) between 1 and 2097152`),
    check("hot_reload_prints_back_check", sql`octet_length(${table.back}) between 1 and 2097152`),
  ],
)

/** Private Core and Crew roster for Crafter Signals. Never exposed publicly. */
export const teamMemberships = pgTable(
  "team_memberships",
  {
    clerkUserId: text("clerk_user_id").primaryKey(),
    handle: text("handle").notNull(),
    displayName: text("display_name").notNull(),
    role: text("role").notNull(),
    scopes: jsonb("scopes").$type<string[]>().default([]).notNull(),
    phoneE164: text("phone_e164"),
    email: text("email"),
    timezone: text("timezone").default("America/Lima").notNull(),
    emailMode: text("email_mode").default("digest").notNull(),
    quietHoursEnabled: boolean("quiet_hours_enabled").default(true).notNull(),
    quietStartHour: integer("quiet_start_hour").default(22).notNull(),
    quietEndHour: integer("quiet_end_hour").default(8).notNull(),
    hidePushPreview: boolean("hide_push_preview").default(false).notNull(),
    lastDigestDate: text("last_digest_date"),
    active: boolean("active").default(true).notNull(),
    lastCursorSeq: bigint("last_cursor_seq", { mode: "number" }).default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("team_memberships_handle_idx").on(table.handle),
    check("team_memberships_role_check", sql`${table.role} in ('core', 'crew')`),
    check("team_memberships_scopes_check", sql`jsonb_typeof(${table.scopes}) = 'array'`),
    check(
      "team_memberships_crew_scope_check",
      sql`${table.role} = 'core' or not (${table.scopes} @> '["core"]'::jsonb)`,
    ),
    check(
      "team_memberships_email_mode_check",
      sql`${table.emailMode} in ('digest', 'immediate', 'off')`,
    ),
    check(
      "team_memberships_quiet_hours_check",
      sql`${table.quietStartHour} between 0 and 23 and ${table.quietEndHour} between 0 and 23`,
    ),
  ],
)

/** Append-only coordination signals for Crafter Core and Crew. Authorized strictly in apps/api. */
export const signals = pgTable(
  "signals",
  {
    id: text("id").primaryKey(),
    authorId: text("author_id").notNull(),
    scope: text("scope").notNull(),
    audienceIds: jsonb("audience_ids").$type<string[]>().notNull(),
    toKind: text("to_kind").notNull(),
    toTarget: text("to_target").notNull(),
    ask: text("ask").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    sourceUrl: text("source_url"),
    dueAt: timestamp("due_at", { withTimezone: true, mode: "string" }),
    ownerId: text("owner_id"),
    leaseUntil: timestamp("lease_until", { withTimezone: true, mode: "string" }),
    status: text("status").default("open").notNull(),
    resolutionNote: text("resolution_note"),
    version: integer("version").default(1).notNull(),
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("signals_scope_status_due_idx").on(table.scope, table.status, table.dueAt),
    index("signals_author_idx").on(table.authorId, table.updatedAt),
    uniqueIndex("signals_author_idempotency_idx")
      .on(table.authorId, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} is not null`),
    check("signals_scope_check", sql`${table.scope} in ('core', 'crew:hack0', 'crew:research')`),
    check("signals_to_kind_check", sql`${table.toKind} in ('user', 'group')`),
    check("signals_ask_check", sql`${table.ask} in ('do', 'confirm', 'object', 'update')`),
    check(
      "signals_due_at_check",
      sql`(${table.ask} = 'update' and ${table.dueAt} is null) or (${table.ask} <> 'update' and ${table.dueAt} is not null)`,
    ),
    check(
      "signals_status_check",
      sql`${table.status} in ('open', 'accepted', 'done', 'declined', 'cancelled')`,
    ),
    check("signals_audience_check", sql`jsonb_typeof(${table.audienceIds}) = 'array'`),
  ],
)

/** Append-only log of signal transitions and receipts. */
export const signalEvents = pgTable(
  "signal_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seq: bigserial("seq", { mode: "number" }).notNull(),
    signalId: text("signal_id")
      .notNull()
      .references(() => signals.id, { onDelete: "cascade" }),
    actorId: text("actor_id").notNull(),
    kind: text("kind").notNull(),
    via: text("via").default("web").notNull(),
    note: text("note"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("signal_events_seq_idx").on(table.seq),
    index("signal_events_signal_seq_idx").on(table.signalId, table.seq),
    uniqueIndex("signal_events_seen_unique_idx")
      .on(table.signalId, table.actorId)
      .where(sql`${table.kind} = 'seen'`),
    check(
      "signal_events_kind_check",
      sql`${table.kind} in ('created', 'seen', 'ack', 'pass', 'take', 'done', 'object', 'cancel', 'assign', 'expired')`,
    ),
    check("signal_events_via_check", sql`${table.via} in ('web', 'cli', 'tui', 'mcp', 'system')`),
  ],
)

/** Web Push (VAPID) subscriptions per Crafter Signals team member. */
export const signalPushSubscriptions = pgTable(
  "signal_push_subscriptions",
  {
    id: text("id").primaryKey(),
    clerkUserId: text("clerk_user_id")
      .notNull()
      .references(() => teamMemberships.clerkUserId, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true, mode: "string" }),
  },
  (table) => [
    uniqueIndex("signal_push_subscriptions_endpoint_idx").on(table.endpoint),
    index("signal_push_subscriptions_user_idx").on(table.clerkUserId),
  ],
)

/** Deduplication log for Crafter Signals push and email reminders. */
export const signalNotificationLog = pgTable(
  "signal_notification_log",
  {
    id: text("id").primaryKey(),
    signalId: text("signal_id")
      .notNull()
      .references(() => signals.id, { onDelete: "cascade" }),
    recipientId: text("recipient_id")
      .notNull()
      .references(() => teamMemberships.clerkUserId, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    channel: text("channel").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("signal_notification_log_dedup_idx").on(
      table.signalId,
      table.recipientId,
      table.kind,
      table.channel,
    ),
    index("signal_notification_log_signal_idx").on(table.signalId),
    check(
      "signal_notification_log_kind_check",
      sql`${table.kind} in ('direct_created', 'multicast_created', 'update_created', 'update_digest', 'rescue_24h', 'deadline_6h', 'author_alert')`,
    ),
    check("signal_notification_log_channel_check", sql`${table.channel} in ('push', 'email')`),
  ],
)

/** Private files and images attached to Crafter Signals, stored in a dedicated private Blob store. */
export const signalAttachments = pgTable(
  "signal_attachments",
  {
    id: text("id").primaryKey(),
    signalId: text("signal_id").notNull(),
    uploaderId: text("uploader_id").notNull(),
    status: text("status").default("pending").notNull(),
    uploadMode: text("upload_mode").notNull(),
    context: text("context").default("attach").notNull(),
    via: text("via").default("web").notNull(),
    pathname: text("pathname").notNull(),
    blobUrl: text("blob_url"),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    storedContentType: text("stored_content_type").notNull(),
    kind: text("kind").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    inlineSafe: boolean("inline_safe").default(false).notNull(),
    previewText: text("preview_text"),
    previewTruncated: boolean("preview_truncated").default(false).notNull(),
    downloadedByIds: jsonb("downloaded_by_ids").$type<string[]>().default([]).notNull(),
    purgeAfter: timestamp("purge_after", { withTimezone: true, mode: "string" }),
    idempotencyKey: text("idempotency_key"),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "string" }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "string" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "string" }),
    deletedBy: text("deleted_by"),
    blobDeletedAt: timestamp("blob_deleted_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      name: "signal_attachments_signal_fk",
      columns: [table.signalId],
      foreignColumns: [signals.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "signal_attachments_uploader_fk",
      columns: [table.uploaderId],
      foreignColumns: [teamMemberships.clerkUserId],
    }).onDelete("restrict"),
    foreignKey({
      name: "signal_attachments_deleted_by_fk",
      columns: [table.deletedBy],
      foreignColumns: [teamMemberships.clerkUserId],
    }).onDelete("restrict"),
    uniqueIndex("signal_attachments_pathname_idx").on(table.pathname),
    index("signal_attachments_signal_live_idx")
      .on(table.signalId, table.createdAt)
      .where(sql`${table.status} in ('pending', 'ready')`),
    uniqueIndex("signal_attachments_idempotency_idx")
      .on(table.signalId, table.uploaderId, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} is not null and ${table.status} in ('pending', 'ready')`),
    index("signal_attachments_uploader_created_idx").on(table.uploaderId, table.createdAt),
    index("signal_attachments_pending_expiry_idx")
      .on(table.expiresAt)
      .where(sql`${table.status} = 'pending'`),
    index("signal_attachments_ready_purge_idx")
      .on(table.purgeAfter)
      .where(sql`${table.status} = 'ready' and ${table.purgeAfter} is not null`),
    index("signal_attachments_blob_cleanup_idx")
      .on(table.createdAt)
      .where(
        sql`${table.status} in ('failed', 'deleted', 'expired') and ${table.blobDeletedAt} is null`,
      ),
    check("signal_attachments_id_check", sql`${table.id} ~ '^sat_[a-z0-9]{16}$'`),
    check(
      "signal_attachments_status_check",
      sql`${table.status} in ('pending', 'ready', 'failed', 'deleted', 'expired')`,
    ),
    check("signal_attachments_upload_mode_check", sql`${table.uploadMode} in ('direct', 'client')`),
    check(
      "signal_attachments_context_check",
      sql`${table.context} in ('send', 'attach', 'ack', 'done', 'take')`,
    ),
    check("signal_attachments_via_check", sql`${table.via} in ('web', 'cli', 'tui', 'mcp')`),
    check(
      "signal_attachments_kind_check",
      sql`${table.kind} in ('image', 'video', 'audio', 'pdf', 'text', 'archive', 'document')`,
    ),
    check("signal_attachments_size_check", sql`${table.sizeBytes} between 1 and 52428800`),
    check(
      "signal_attachments_name_check",
      sql`char_length(${table.originalName}) between 1 and 200 and ${table.originalName} !~ '[[:cntrl:]/\\\\]'`,
    ),
    check(
      "signal_attachments_pathname_check",
      sql`starts_with(${table.pathname}, 'signals/' || ${table.signalId} || '/' || ${table.id} || '/') and char_length(${table.pathname}) <= 300 and ${table.pathname} !~ '\\.\\.'`,
    ),
    check("signal_attachments_sha256_check", sql`${table.sha256} ~ '^[0-9a-f]{64}$'`),
    check(
      "signal_attachments_mime_check",
      sql`char_length(${table.mimeType}) between 3 and 120 and char_length(${table.storedContentType}) between 3 and 120`,
    ),
    check(
      "signal_attachments_blob_url_check",
      sql`${table.blobUrl} is null or ${table.blobUrl} ~ '^https://[a-z0-9.-]+\\.blob\\.vercel-storage\\.com/'`,
    ),
    check(
      "signal_attachments_ready_check",
      sql`${table.status} <> 'ready' or (${table.blobUrl} is not null and ${table.completedAt} is not null and ${table.purgeAfter} is not null)`,
    ),
    check(
      "signal_attachments_deleted_check",
      sql`(${table.status} = 'deleted') = (${table.deletedAt} is not null and ${table.deletedBy} is not null)`,
    ),
    check(
      "signal_attachments_inline_check",
      sql`not ${table.inlineSafe} or ${table.mimeType} in ('image/png', 'image/jpeg', 'image/webp', 'image/gif')`,
    ),
    check(
      "signal_attachments_preview_check",
      sql`${table.previewText} is null or (${table.kind} = 'text' and char_length(${table.previewText}) <= 16000)`,
    ),
    check(
      "signal_attachments_downloaded_by_check",
      sql`jsonb_typeof(${table.downloadedByIds}) = 'array'`,
    ),
    check(
      "signal_attachments_idempotency_check",
      sql`${table.idempotencyKey} is null or char_length(${table.idempotencyKey}) between 8 and 200`,
    ),
  ],
)

/** Canonical Crafter Station product launches shared between Signals and LaunchCard. */
export const launches = pgTable(
  "launches",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    status: text("status").default("draft").notNull(),
    origin: text("origin").default("manual").notNull(),
    targetDate: date("target_date", { mode: "string" }),
    launchAt: timestamp("launch_at", { withTimezone: true, mode: "string" }),
    eventAt: timestamp("event_at", { withTimezone: true, mode: "string" }),
    eventUrl: text("event_url"),
    lumaEventId: text("luma_event_id"),
    logoUrl: text("logo_url"),
    coverUrl: text("cover_url"),
    accentColor: text("accent_color"),
    taglineEs: text("tagline_es"),
    taglineEn: text("tagline_en"),
    descriptionEs: text("description_es"),
    descriptionEn: text("description_en"),
    websiteUrl: text("website_url"),
    teaserUrl: text("teaser_url"),
    productHuntUrl: text("product_hunt_url"),
    repoUrl: text("repo_url"),
    teaserDays: integer("teaser_days"),
    recapHours: integer("recap_hours"),
    priority: integer("priority").default(0).notNull(),
    ownerId: text("owner_id"),
    makerName: text("maker_name"),
    notes: text("notes"),
    shipId: uuid("ship_id").references(() => ships.id, { onDelete: "set null" }),
    shipLinkMode: text("ship_link_mode"),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "string" }),
    publishedBy: text("published_by"),
    droppedAt: timestamp("dropped_at", { withTimezone: true, mode: "string" }),
    dropReason: text("drop_reason"),
    version: integer("version").default(1).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("launches_slug_idx").on(table.slug),
    uniqueIndex("launches_luma_event_id_idx")
      .on(table.lumaEventId)
      .where(sql`${table.lumaEventId} is not null`),
    index("launches_status_launch_at_idx").on(table.status, table.launchAt),
    check(
      "launches_slug_check",
      sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(${table.slug}) between 2 and 60`,
    ),
    check("launches_name_check", sql`char_length(trim(${table.name})) between 1 and 80`),
    check(
      "launches_status_check",
      sql`${table.status} in ('draft', 'published', 'paused', 'dropped')`,
    ),
    check("launches_origin_check", sql`${table.origin} in ('manual', 'cli', 'luma', 'launchcard')`),
    check(
      "launches_published_check",
      sql`${table.status} <> 'published' or (${table.targetDate} is not null and ${table.launchAt} is not null and ${table.publishedAt} is not null and ${table.taglineEs} is not null)`,
    ),
    check(
      "launches_dropped_check",
      sql`${table.status} <> 'dropped' or ${table.droppedAt} is not null`,
    ),
    check(
      "launches_accent_check",
      sql`${table.accentColor} is null or ${table.accentColor} ~ '^#[0-9a-f]{6}$'`,
    ),
    check(
      "launches_tagline_check",
      sql`coalesce(char_length(${table.taglineEs}), 0) <= 140 and coalesce(char_length(${table.taglineEn}), 0) <= 140`,
    ),
    check(
      "launches_description_check",
      sql`coalesce(char_length(${table.descriptionEs}), 0) <= 600 and coalesce(char_length(${table.descriptionEn}), 0) <= 600`,
    ),
    check(
      "launches_url_check",
      sql`(${table.websiteUrl} is null or ${table.websiteUrl} ~ '^https://') and (${table.teaserUrl} is null or ${table.teaserUrl} ~ '^https://') and (${table.productHuntUrl} is null or ${table.productHuntUrl} ~ '^https://(www\\.)?producthunt\\.com/') and (${table.repoUrl} is null or ${table.repoUrl} ~ '^https://') and (${table.eventUrl} is null or ${table.eventUrl} ~ '^https://luma\\.com/[a-z0-9-]+$') and (${table.logoUrl} is null or ${table.logoUrl} ~ '^https://') and (${table.coverUrl} is null or ${table.coverUrl} ~ '^https://')`,
    ),
    check(
      "launches_timing_check",
      sql`(${table.teaserDays} is null or ${table.teaserDays} between 0 and 60) and (${table.recapHours} is null or ${table.recapHours} between 0 and 720) and ${table.priority} between 0 and 100`,
    ),
    check(
      "launches_ship_mode_check",
      sql`${table.shipLinkMode} is null or ${table.shipLinkMode} in ('auto', 'manual')`,
    ),
    check("launches_notes_check", sql`coalesce(char_length(${table.notes}), 0) <= 2000`),
    check("launches_drop_reason_check", sql`coalesce(char_length(${table.dropReason}), 0) <= 500`),
  ],
)

/** Append-only audit log of launch lifecycle, sync and purge events. */
export const launchEvents = pgTable(
  "launch_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    launchId: text("launch_id")
      .notNull()
      .references(() => launches.id, { onDelete: "cascade" }),
    actorId: text("actor_id").notNull(),
    kind: text("kind").notNull(),
    via: text("via").default("web").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("launch_events_launch_created_idx").on(table.launchId, table.createdAt),
    check(
      "launch_events_kind_check",
      sql`${table.kind} in ('created', 'updated', 'published', 'paused', 'dropped', 'restored', 'luma_synced', 'ship_linked', 'purge_sent', 'purge_failed')`,
    ),
    check("launch_events_via_check", sql`${table.via} in ('web', 'cli', 'tui', 'mcp', 'system')`),
  ],
)

/** Deduplication link between a launch milestone and its emitted coordination signal. */
export const launchSignals = pgTable(
  "launch_signals",
  {
    launchId: text("launch_id")
      .notNull()
      .references(() => launches.id, { onDelete: "cascade" }),
    milestone: text("milestone").notNull(),
    discriminator: text("discriminator").default("").notNull(),
    signalId: text("signal_id")
      .notNull()
      .references(() => signals.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      name: "launch_signals_pk",
      columns: [table.launchId, table.milestone, table.discriminator],
    }),
    uniqueIndex("launch_signals_signal_idx").on(table.signalId),
    check(
      "launch_signals_milestone_check",
      sql`${table.milestone} in ('launch_day', 'ship', 'drift')`,
    ),
  ],
)

/** Auditable history of cron and manual launch sync runs. */
export const launchSyncRuns = pgTable(
  "launch_sync_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    trigger: text("trigger").notNull(),
    actorId: text("actor_id"),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true, mode: "string" }),
    status: text("status").notNull(),
    lumaStatus: text("luma_status").notNull(),
    launchcardStatus: text("launchcard_status").notNull(),
    counts: jsonb("counts").$type<Record<string, number>>().default({}).notNull(),
    signalsEmitted: integer("signals_emitted").default(0).notNull(),
    error: text("error"),
  },
  (table) => [
    index("launch_sync_runs_started_idx").on(table.startedAt),
    check("launch_sync_runs_trigger_check", sql`${table.trigger} in ('cron', 'manual')`),
    check(
      "launch_sync_runs_status_check",
      sql`${table.status} in ('ok', 'partial', 'failed', 'dry_run')`,
    ),
    check(
      "launch_sync_runs_source_check",
      sql`${table.lumaStatus} in ('ok', 'http_error', 'timeout', 'too_large', 'schema_error', 'config_error', 'skipped') and ${table.launchcardStatus} in ('ok', 'http_error', 'timeout', 'too_large', 'schema_error', 'config_error', 'skipped')`,
    ),
    check("launch_sync_runs_error_check", sql`coalesce(char_length(${table.error}), 0) <= 500`),
  ],
)

export const launchSettings = pgTable(
  "launch_settings",
  {
    id: integer("id").primaryKey().default(1),
    defaultTeaserDays: integer("default_teaser_days").default(5).notNull(),
    version: integer("version").default(1).notNull(),
    updatedBy: text("updated_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("launch_settings_singleton_check", sql`${table.id} = 1`),
    check("launch_settings_teaser_days_check", sql`${table.defaultTeaserDays} between 0 and 60`),
    check("launch_settings_version_check", sql`${table.version} >= 1`),
  ],
)

/** Singleton serializer row for atomic Treasury balance, vote and settlement transitions over neon-http. */
export const treasuryLedgerState = pgTable(
  "treasury_ledger_state",
  {
    id: integer("id").primaryKey().default(1),
    version: integer("version").default(1).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check("treasury_ledger_state_singleton_check", sql`${table.id} = 1`),
    check("treasury_ledger_state_version_check", sql`${table.version} >= 1`),
  ],
)

/** Resource requests against the shared Crafter Commons Treasury, decided by contribution-weighted Core votes. */
export const treasuryRequests = pgTable(
  "treasury_requests",
  {
    id: text("id").primaryKey(),
    requesterHandle: text("requester_handle")
      .notNull()
      .references(() => teamMemberships.handle, { onDelete: "restrict" }),
    title: text("title").notNull(),
    purpose: text("purpose").notNull(),
    category: text("category").default("infra").notNull(),
    amountUsdCents: integer("amount_usd_cents").notNull(),
    evidenceUrl: text("evidence_url"),
    status: text("status").default("open").notNull(),
    signalId: text("signal_id").references(() => signals.id, { onDelete: "set null" }),
    totalWeightSnapshotUsdCents: integer("total_weight_snapshot_usd_cents").default(0).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true, mode: "string" }),
    disbursedAt: timestamp("disbursed_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("treasury_requests_status_created_idx").on(table.status, table.createdAt),
    check("treasury_requests_id_check", sql`${table.id} ~ '^treq_[a-z0-9]{6,24}$'`),
    check(
      "treasury_requests_title_check",
      sql`char_length(trim(${table.title})) between 3 and 140`,
    ),
    check(
      "treasury_requests_purpose_check",
      sql`char_length(trim(${table.purpose})) between 10 and 1000`,
    ),
    check(
      "treasury_requests_category_check",
      sql`${table.category} in ('infra', 'ai_credits', 'event', 'domain', 'software', 'other')`,
    ),
    check("treasury_requests_amount_check", sql`${table.amountUsdCents} between 100 and 100000000`),
    check(
      "treasury_requests_evidence_check",
      sql`${table.evidenceUrl} is null or (${table.evidenceUrl} ~ '^https://' and char_length(${table.evidenceUrl}) <= 500)`,
    ),
    check(
      "treasury_requests_status_check",
      sql`${table.status} in ('open', 'approved', 'rejected', 'disbursed', 'cancelled')`,
    ),
    check("treasury_requests_weight_check", sql`${table.totalWeightSnapshotUsdCents} >= 0`),
  ],
)

/** Frozen active Core electorate and per-member voting weight captured atomically when a request opens. */
export const treasuryRequestElectorate = pgTable(
  "treasury_request_electorate",
  {
    requestId: text("request_id")
      .notNull()
      .references(() => treasuryRequests.id, { onDelete: "cascade" }),
    memberHandle: text("member_handle")
      .notNull()
      .references(() => teamMemberships.handle, { onDelete: "restrict" }),
    weightUsdCents: integer("weight_usd_cents").notNull(),
  },
  (table) => [
    primaryKey({
      name: "treasury_request_electorate_pk",
      columns: [table.requestId, table.memberHandle],
    }),
    check("treasury_request_electorate_weight_check", sql`${table.weightUsdCents} > 0`),
  ],
)

/** Append-only provenance ledger for the shared Crafter Commons Treasury (never personal creator payouts). */
export const treasuryEntries = pgTable(
  "treasury_entries",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(),
    status: text("status").default("settled").notNull(),
    amountUsdCents: integer("amount_usd_cents").notNull(),
    initiativeNetUsdCents: integer("initiative_net_usd_cents").default(0).notNull(),
    initiative: text("initiative").notNull(),
    rule: text("rule").notNull(),
    source: text("source").default("manual").notNull(),
    note: text("note"),
    evidenceRef: text("evidence_ref"),
    idempotencyKey: text("idempotency_key"),
    requestHash: text("request_hash"),
    requestId: text("request_id").references(() => treasuryRequests.id, { onDelete: "restrict" }),
    recordedBy: text("recorded_by")
      .notNull()
      .references(() => teamMemberships.handle, { onDelete: "restrict" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
    settledAt: timestamp("settled_at", { withTimezone: true, mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("treasury_entries_occurred_idx").on(table.occurredAt),
    uniqueIndex("treasury_entries_request_idx")
      .on(table.requestId)
      .where(sql`${table.requestId} is not null`),
    uniqueIndex("treasury_entries_idempotency_idx")
      .on(table.idempotencyKey)
      .where(sql`${table.idempotencyKey} is not null`),
    check("treasury_entries_id_check", sql`${table.id} ~ '^tre_[a-z0-9]{6,24}$'`),
    check("treasury_entries_kind_check", sql`${table.kind} in ('inflow', 'outflow', 'adjustment')`),
    check("treasury_entries_status_check", sql`${table.status} in ('settled', 'pending')`),
    check(
      "treasury_entries_amount_check",
      sql`(${table.kind} = 'inflow' and ${table.amountUsdCents} > 0) or (${table.kind} = 'outflow' and ${table.amountUsdCents} < 0) or (${table.kind} = 'adjustment' and ${table.amountUsdCents} <> 0)`,
    ),
    check("treasury_entries_net_check", sql`${table.initiativeNetUsdCents} >= 0`),
    check(
      "treasury_entries_initiative_check",
      sql`${table.initiative} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(${table.initiative}) between 2 and 80`,
    ),
    check(
      "treasury_entries_rule_check",
      sql`${table.rule} in ('individual_90_10', 'bundle_80_20', 'sponsorship', 'voluntary', 'approved_request', 'expense', 'correction')`,
    ),
    check(
      "treasury_entries_source_check",
      sql`${table.source} in ('stripe', 'yape', 'mercury', 'sponsorship', 'manual')`,
    ),
    check("treasury_entries_note_check", sql`coalesce(char_length(${table.note}), 0) <= 500`),
    check(
      "treasury_entries_evidence_ref_check",
      sql`coalesce(char_length(${table.evidenceRef}), 0) <= 500`,
    ),
    check(
      "treasury_entries_idempotency_check",
      sql`${table.idempotencyKey} is null or char_length(${table.idempotencyKey}) between 1 and 128`,
    ),
  ],
)

/** Per-member provenance attribution for each Treasury inflow or reversal adjustment. */
export const treasuryEntryCredits = pgTable(
  "treasury_entry_credits",
  {
    entryId: text("entry_id")
      .notNull()
      .references(() => treasuryEntries.id, { onDelete: "cascade" }),
    memberHandle: text("member_handle")
      .notNull()
      .references(() => teamMemberships.handle, { onDelete: "restrict" }),
    amountUsdCents: integer("amount_usd_cents").notNull(),
    initiativeNetUsdCents: integer("initiative_net_usd_cents").default(0).notNull(),
  },
  (table) => [
    primaryKey({ name: "treasury_entry_credits_pk", columns: [table.entryId, table.memberHandle] }),
    index("treasury_entry_credits_member_idx").on(table.memberHandle),
  ],
)

/** Contribution-weighted votes on open Treasury resource requests. */
export const treasuryVotes = pgTable(
  "treasury_votes",
  {
    requestId: text("request_id")
      .notNull()
      .references(() => treasuryRequests.id, { onDelete: "cascade" }),
    memberHandle: text("member_handle")
      .notNull()
      .references(() => teamMemberships.handle, { onDelete: "restrict" }),
    vote: text("vote").notNull(),
    weightUsdCents: integer("weight_usd_cents").notNull(),
    note: text("note"),
    votedAt: timestamp("voted_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ name: "treasury_votes_pk", columns: [table.requestId, table.memberHandle] }),
    check("treasury_votes_vote_check", sql`${table.vote} in ('approve', 'reject')`),
    check("treasury_votes_weight_check", sql`${table.weightUsdCents} > 0`),
    check("treasury_votes_note_check", sql`coalesce(char_length(${table.note}), 0) <= 500`),
  ],
)
