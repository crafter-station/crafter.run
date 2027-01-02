CREATE TABLE IF NOT EXISTS "treasury_ledger_state" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "treasury_ledger_state_singleton_check" CHECK ("treasury_ledger_state"."id" = 1),
	CONSTRAINT "treasury_ledger_state_version_check" CHECK ("treasury_ledger_state"."version" >= 1)
);
--> statement-breakpoint
INSERT INTO "treasury_ledger_state" ("id", "version") VALUES (1, 1) ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "treasury_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"requester_handle" text NOT NULL,
	"title" text NOT NULL,
	"purpose" text NOT NULL,
	"category" text DEFAULT 'infra' NOT NULL,
	"amount_usd_cents" integer NOT NULL,
	"evidence_url" text,
	"status" text DEFAULT 'open' NOT NULL,
	"signal_id" text,
	"total_weight_snapshot_usd_cents" integer DEFAULT 0 NOT NULL,
	"decided_at" timestamp with time zone,
	"disbursed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "treasury_requests_id_check" CHECK ("treasury_requests"."id" ~ '^treq_[a-z0-9]{6,24}$'),
	CONSTRAINT "treasury_requests_title_check" CHECK (char_length(trim("treasury_requests"."title")) between 3 and 140),
	CONSTRAINT "treasury_requests_purpose_check" CHECK (char_length(trim("treasury_requests"."purpose")) between 10 and 1000),
	CONSTRAINT "treasury_requests_category_check" CHECK ("treasury_requests"."category" in ('infra', 'ai_credits', 'event', 'domain', 'software', 'other')),
	CONSTRAINT "treasury_requests_amount_check" CHECK ("treasury_requests"."amount_usd_cents" between 100 and 100000000),
	CONSTRAINT "treasury_requests_evidence_check" CHECK ("treasury_requests"."evidence_url" is null or ("treasury_requests"."evidence_url" ~ '^https://' and char_length("treasury_requests"."evidence_url") <= 500)),
	CONSTRAINT "treasury_requests_status_check" CHECK ("treasury_requests"."status" in ('open', 'approved', 'rejected', 'disbursed', 'cancelled')),
	CONSTRAINT "treasury_requests_weight_check" CHECK ("treasury_requests"."total_weight_snapshot_usd_cents" >= 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "treasury_requests_status_created_idx" ON "treasury_requests" USING btree ("status","created_at");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_requests" ADD CONSTRAINT "treasury_requests_requester_fk" FOREIGN KEY ("requester_handle") REFERENCES "public"."team_memberships"("handle") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_requests" ADD CONSTRAINT "treasury_requests_signal_fk" FOREIGN KEY ("signal_id") REFERENCES "public"."signals"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "treasury_request_electorate" (
	"request_id" text NOT NULL,
	"member_handle" text NOT NULL,
	"weight_usd_cents" integer NOT NULL,
	CONSTRAINT "treasury_request_electorate_pk" PRIMARY KEY("request_id","member_handle"),
	CONSTRAINT "treasury_request_electorate_weight_check" CHECK ("treasury_request_electorate"."weight_usd_cents" > 0)
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_request_electorate" ADD CONSTRAINT "treasury_request_electorate_request_fk" FOREIGN KEY ("request_id") REFERENCES "public"."treasury_requests"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_request_electorate" ADD CONSTRAINT "treasury_request_electorate_member_fk" FOREIGN KEY ("member_handle") REFERENCES "public"."team_memberships"("handle") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "treasury_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'settled' NOT NULL,
	"amount_usd_cents" integer NOT NULL,
	"initiative_net_usd_cents" integer DEFAULT 0 NOT NULL,
	"initiative" text NOT NULL,
	"rule" text NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"note" text,
	"evidence_ref" text,
	"idempotency_key" text,
	"request_hash" text,
	"request_id" text,
	"recorded_by" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "treasury_entries_id_check" CHECK ("treasury_entries"."id" ~ '^tre_[a-z0-9]{6,24}$'),
	CONSTRAINT "treasury_entries_kind_check" CHECK ("treasury_entries"."kind" in ('inflow', 'outflow', 'adjustment')),
	CONSTRAINT "treasury_entries_status_check" CHECK ("treasury_entries"."status" in ('settled', 'pending')),
	CONSTRAINT "treasury_entries_amount_check" CHECK (
		("treasury_entries"."kind" = 'inflow' and "treasury_entries"."amount_usd_cents" > 0) or
		("treasury_entries"."kind" = 'outflow' and "treasury_entries"."amount_usd_cents" < 0) or
		("treasury_entries"."kind" = 'adjustment' and "treasury_entries"."amount_usd_cents" <> 0)
	),
	CONSTRAINT "treasury_entries_net_check" CHECK ("treasury_entries"."initiative_net_usd_cents" >= 0),
	CONSTRAINT "treasury_entries_initiative_check" CHECK ("treasury_entries"."initiative" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length("treasury_entries"."initiative") between 2 and 80),
	CONSTRAINT "treasury_entries_rule_check" CHECK ("treasury_entries"."rule" in ('individual_90_10', 'bundle_80_20', 'sponsorship', 'voluntary', 'approved_request', 'expense', 'correction')),
	CONSTRAINT "treasury_entries_source_check" CHECK ("treasury_entries"."source" in ('stripe', 'yape', 'mercury', 'sponsorship', 'manual')),
	CONSTRAINT "treasury_entries_note_check" CHECK (coalesce(char_length("treasury_entries"."note"), 0) <= 500),
	CONSTRAINT "treasury_entries_evidence_ref_check" CHECK (coalesce(char_length("treasury_entries"."evidence_ref"), 0) <= 500),
	CONSTRAINT "treasury_entries_idempotency_check" CHECK ("treasury_entries"."idempotency_key" is null or char_length("treasury_entries"."idempotency_key") between 1 and 128)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "treasury_entries_occurred_idx" ON "treasury_entries" USING btree ("occurred_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "treasury_entries_request_idx" ON "treasury_entries" USING btree ("request_id") WHERE "treasury_entries"."request_id" is not null;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "treasury_entries_idempotency_idx" ON "treasury_entries" USING btree ("idempotency_key") WHERE "treasury_entries"."idempotency_key" is not null;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_entries" ADD CONSTRAINT "treasury_entries_request_fk" FOREIGN KEY ("request_id") REFERENCES "public"."treasury_requests"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_entries" ADD CONSTRAINT "treasury_entries_recorded_by_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."team_memberships"("handle") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "treasury_entry_credits" (
	"entry_id" text NOT NULL,
	"member_handle" text NOT NULL,
	"amount_usd_cents" integer NOT NULL,
	"initiative_net_usd_cents" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "treasury_entry_credits_pk" PRIMARY KEY("entry_id","member_handle")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "treasury_entry_credits_member_idx" ON "treasury_entry_credits" USING btree ("member_handle");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_entry_credits" ADD CONSTRAINT "treasury_entry_credits_entry_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."treasury_entries"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_entry_credits" ADD CONSTRAINT "treasury_entry_credits_member_fk" FOREIGN KEY ("member_handle") REFERENCES "public"."team_memberships"("handle") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "treasury_votes" (
	"request_id" text NOT NULL,
	"member_handle" text NOT NULL,
	"vote" text NOT NULL,
	"weight_usd_cents" integer NOT NULL,
	"note" text,
	"voted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "treasury_votes_pk" PRIMARY KEY("request_id","member_handle"),
	CONSTRAINT "treasury_votes_vote_check" CHECK ("treasury_votes"."vote" in ('approve', 'reject')),
	CONSTRAINT "treasury_votes_weight_check" CHECK ("treasury_votes"."weight_usd_cents" > 0),
	CONSTRAINT "treasury_votes_note_check" CHECK (coalesce(char_length("treasury_votes"."note"), 0) <= 500)
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_votes" ADD CONSTRAINT "treasury_votes_request_fk" FOREIGN KEY ("request_id") REFERENCES "public"."treasury_requests"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "treasury_votes" ADD CONSTRAINT "treasury_votes_member_fk" FOREIGN KEY ("member_handle") REFERENCES "public"."team_memberships"("handle") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
