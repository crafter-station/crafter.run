CREATE TABLE IF NOT EXISTS "team_memberships" (
	"clerk_user_id" text PRIMARY KEY NOT NULL,
	"handle" text NOT NULL,
	"display_name" text NOT NULL,
	"role" text NOT NULL,
	"scopes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"phone_e164" text,
	"timezone" text DEFAULT 'America/Lima' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_cursor_seq" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_memberships_role_check" CHECK ("team_memberships"."role" in ('core', 'crew')),
	CONSTRAINT "team_memberships_scopes_check" CHECK (jsonb_typeof("team_memberships"."scopes") = 'array'),
	CONSTRAINT "team_memberships_crew_scope_check" CHECK ("team_memberships"."role" = 'core' or not ("team_memberships"."scopes" @> '["core"]'::jsonb))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "team_memberships_handle_idx" ON "team_memberships" USING btree ("handle");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "signals" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text NOT NULL,
	"scope" text NOT NULL,
	"audience_ids" jsonb NOT NULL,
	"to_kind" text NOT NULL,
	"to_target" text NOT NULL,
	"ask" text NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"source_url" text,
	"due_at" timestamp with time zone NOT NULL,
	"owner_id" text,
	"lease_until" timestamp with time zone,
	"status" text DEFAULT 'open' NOT NULL,
	"resolution_note" text,
	"version" integer DEFAULT 1 NOT NULL,
	"idempotency_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "signals_scope_check" CHECK ("signals"."scope" in ('core', 'crew:hack0', 'crew:research')),
	CONSTRAINT "signals_to_kind_check" CHECK ("signals"."to_kind" in ('user', 'group')),
	CONSTRAINT "signals_ask_check" CHECK ("signals"."ask" in ('do', 'confirm', 'object')),
	CONSTRAINT "signals_status_check" CHECK ("signals"."status" in ('open', 'accepted', 'done', 'declined', 'cancelled')),
	CONSTRAINT "signals_audience_check" CHECK (jsonb_typeof("signals"."audience_ids") = 'array')
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signals_scope_status_due_idx" ON "signals" USING btree ("scope","status","due_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signals_author_idx" ON "signals" USING btree ("author_id","updated_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "signals_author_idempotency_idx" ON "signals" USING btree ("author_id","idempotency_key") WHERE "signals"."idempotency_key" is not null;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "signal_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seq" bigserial NOT NULL,
	"signal_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"kind" text NOT NULL,
	"via" text DEFAULT 'web' NOT NULL,
	"note" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "signal_events_kind_check" CHECK ("signal_events"."kind" in ('created', 'seen', 'ack', 'pass', 'take', 'done', 'object', 'cancel', 'assign', 'expired')),
	CONSTRAINT "signal_events_via_check" CHECK ("signal_events"."via" in ('web', 'cli', 'tui', 'mcp'))
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "signal_events" ADD CONSTRAINT "signal_events_signal_id_signals_id_fk" FOREIGN KEY ("signal_id") REFERENCES "public"."signals"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "signal_events_seq_idx" ON "signal_events" USING btree ("seq");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_events_signal_seq_idx" ON "signal_events" USING btree ("signal_id","seq");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "signal_events_seen_unique_idx" ON "signal_events" USING btree ("signal_id","actor_id") WHERE "signal_events"."kind" = 'seen';
