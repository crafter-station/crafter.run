CREATE TABLE IF NOT EXISTS "launches" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"origin" text DEFAULT 'manual' NOT NULL,
	"target_date" date,
	"launch_at" timestamp with time zone,
	"event_at" timestamp with time zone,
	"event_url" text,
	"luma_event_id" text,
	"logo_url" text,
	"cover_url" text,
	"accent_color" text,
	"tagline_es" text,
	"tagline_en" text,
	"description_es" text,
	"description_en" text,
	"website_url" text,
	"teaser_url" text,
	"product_hunt_url" text,
	"repo_url" text,
	"teaser_days" integer,
	"recap_hours" integer,
	"priority" integer DEFAULT 0 NOT NULL,
	"owner_id" text,
	"maker_name" text,
	"notes" text,
	"ship_id" uuid,
	"ship_link_mode" text,
	"published_at" timestamp with time zone,
	"published_by" text,
	"dropped_at" timestamp with time zone,
	"drop_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "launches_slug_check" CHECK ("launches"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length("launches"."slug") between 2 and 60),
	CONSTRAINT "launches_name_check" CHECK (char_length(trim("launches"."name")) between 1 and 80),
	CONSTRAINT "launches_status_check" CHECK ("launches"."status" in ('draft', 'published', 'paused', 'dropped')),
	CONSTRAINT "launches_origin_check" CHECK ("launches"."origin" in ('manual', 'cli', 'luma', 'launchcard')),
	CONSTRAINT "launches_published_check" CHECK ("launches"."status" <> 'published' or ("launches"."target_date" is not null and "launches"."launch_at" is not null and "launches"."published_at" is not null and "launches"."tagline_es" is not null)),
	CONSTRAINT "launches_dropped_check" CHECK ("launches"."status" <> 'dropped' or "launches"."dropped_at" is not null),
	CONSTRAINT "launches_accent_check" CHECK ("launches"."accent_color" is null or "launches"."accent_color" ~ '^#[0-9a-f]{6}$'),
	CONSTRAINT "launches_tagline_check" CHECK (coalesce(char_length("launches"."tagline_es"), 0) <= 140 and coalesce(char_length("launches"."tagline_en"), 0) <= 140),
	CONSTRAINT "launches_description_check" CHECK (coalesce(char_length("launches"."description_es"), 0) <= 600 and coalesce(char_length("launches"."description_en"), 0) <= 600),
	CONSTRAINT "launches_url_check" CHECK (
		("launches"."website_url" is null or "launches"."website_url" ~ '^https://') and
		("launches"."teaser_url" is null or "launches"."teaser_url" ~ '^https://') and
		("launches"."product_hunt_url" is null or "launches"."product_hunt_url" ~ '^https://(www\.)?producthunt\.com/') and
		("launches"."repo_url" is null or "launches"."repo_url" ~ '^https://') and
		("launches"."event_url" is null or "launches"."event_url" ~ '^https://luma\.com/[a-z0-9-]+$') and
		("launches"."logo_url" is null or "launches"."logo_url" ~ '^https://') and
		("launches"."cover_url" is null or "launches"."cover_url" ~ '^https://')
	),
	CONSTRAINT "launches_timing_check" CHECK (
		("launches"."teaser_days" is null or "launches"."teaser_days" between 0 and 60) and
		("launches"."recap_hours" is null or "launches"."recap_hours" between 0 and 720) and
		"launches"."priority" between 0 and 100
	),
	CONSTRAINT "launches_ship_mode_check" CHECK ("launches"."ship_link_mode" is null or "launches"."ship_link_mode" in ('auto', 'manual')),
	CONSTRAINT "launches_notes_check" CHECK (coalesce(char_length("launches"."notes"), 0) <= 2000),
	CONSTRAINT "launches_drop_reason_check" CHECK (coalesce(char_length("launches"."drop_reason"), 0) <= 500)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "launches_slug_idx" ON "launches" USING btree ("slug");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "launches_luma_event_id_idx" ON "launches" USING btree ("luma_event_id") WHERE "launches"."luma_event_id" is not null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "launches_status_launch_at_idx" ON "launches" USING btree ("status","launch_at");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "launches" ADD CONSTRAINT "launches_ship_id_ships_id_fk" FOREIGN KEY ("ship_id") REFERENCES "public"."ships"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "launch_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"launch_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"kind" text NOT NULL,
	"via" text DEFAULT 'web' NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "launch_events_kind_check" CHECK ("launch_events"."kind" in ('created', 'updated', 'published', 'paused', 'dropped', 'restored', 'luma_synced', 'ship_linked', 'purge_sent', 'purge_failed')),
	CONSTRAINT "launch_events_via_check" CHECK ("launch_events"."via" in ('web', 'cli', 'tui', 'mcp', 'system'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "launch_events_launch_created_idx" ON "launch_events" USING btree ("launch_id","created_at");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "launch_events" ADD CONSTRAINT "launch_events_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "launch_signals" (
	"launch_id" text NOT NULL,
	"milestone" text NOT NULL,
	"discriminator" text DEFAULT '' NOT NULL,
	"signal_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "launch_signals_pk" PRIMARY KEY("launch_id","milestone","discriminator"),
	CONSTRAINT "launch_signals_milestone_check" CHECK ("launch_signals"."milestone" in ('launch_day', 'ship', 'drift'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "launch_signals_signal_idx" ON "launch_signals" USING btree ("signal_id");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "launch_signals" ADD CONSTRAINT "launch_signals_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "launch_signals" ADD CONSTRAINT "launch_signals_signal_id_signals_id_fk" FOREIGN KEY ("signal_id") REFERENCES "public"."signals"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "launch_sync_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trigger" text NOT NULL,
	"actor_id" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	"luma_status" text NOT NULL,
	"launchcard_status" text NOT NULL,
	"counts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"signals_emitted" integer DEFAULT 0 NOT NULL,
	"error" text,
	CONSTRAINT "launch_sync_runs_trigger_check" CHECK ("launch_sync_runs"."trigger" in ('cron', 'manual')),
	CONSTRAINT "launch_sync_runs_status_check" CHECK ("launch_sync_runs"."status" in ('ok', 'partial', 'failed', 'dry_run')),
	CONSTRAINT "launch_sync_runs_source_check" CHECK (
		"launch_sync_runs"."luma_status" in ('ok', 'http_error', 'timeout', 'too_large', 'schema_error', 'config_error', 'skipped') and
		"launch_sync_runs"."launchcard_status" in ('ok', 'http_error', 'timeout', 'too_large', 'schema_error', 'config_error', 'skipped')
	),
	CONSTRAINT "launch_sync_runs_error_check" CHECK (coalesce(char_length("launch_sync_runs"."error"), 0) <= 500)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "launch_sync_runs_started_idx" ON "launch_sync_runs" USING btree ("started_at");
--> statement-breakpoint
ALTER TABLE "signal_events" DROP CONSTRAINT IF EXISTS "signal_events_via_check";
--> statement-breakpoint
ALTER TABLE "signal_events" ADD CONSTRAINT "signal_events_via_check" CHECK ("signal_events"."via" in ('web', 'cli', 'tui', 'mcp', 'system'));
