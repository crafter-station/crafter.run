ALTER TABLE "team_memberships"
  ADD COLUMN IF NOT EXISTS "email" text,
  ADD COLUMN IF NOT EXISTS "email_mode" text DEFAULT 'digest' NOT NULL,
  ADD COLUMN IF NOT EXISTS "quiet_hours_enabled" boolean DEFAULT true NOT NULL,
  ADD COLUMN IF NOT EXISTS "quiet_start_hour" integer DEFAULT 22 NOT NULL,
  ADD COLUMN IF NOT EXISTS "quiet_end_hour" integer DEFAULT 8 NOT NULL,
  ADD COLUMN IF NOT EXISTS "hide_push_preview" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "last_digest_date" text;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'team_memberships_email_mode_check'
  ) THEN
    ALTER TABLE "team_memberships"
      ADD CONSTRAINT "team_memberships_email_mode_check"
      CHECK ("email_mode" in ('digest', 'immediate', 'off'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'team_memberships_quiet_hours_check'
  ) THEN
    ALTER TABLE "team_memberships"
      ADD CONSTRAINT "team_memberships_quiet_hours_check"
      CHECK ("quiet_start_hour" between 0 and 23 and "quiet_end_hour" between 0 and 23);
  END IF;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "signal_push_subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"clerk_user_id" text NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "signal_push_subscriptions_clerk_user_id_team_memberships_clerk_user_id_fk"
		FOREIGN KEY ("clerk_user_id") REFERENCES "public"."team_memberships"("clerk_user_id")
		ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "signal_push_subscriptions_endpoint_idx"
	ON "signal_push_subscriptions" USING btree ("endpoint");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_push_subscriptions_user_idx"
	ON "signal_push_subscriptions" USING btree ("clerk_user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "signal_notification_log" (
	"id" text PRIMARY KEY NOT NULL,
	"signal_id" text NOT NULL,
	"recipient_id" text NOT NULL,
	"kind" text NOT NULL,
	"channel" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "signal_notification_log_signal_id_signals_id_fk"
		FOREIGN KEY ("signal_id") REFERENCES "public"."signals"("id")
		ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "signal_notification_log_recipient_id_team_memberships_clerk_user_id_fk"
		FOREIGN KEY ("recipient_id") REFERENCES "public"."team_memberships"("clerk_user_id")
		ON DELETE cascade ON UPDATE no action,
	CONSTRAINT "signal_notification_log_kind_check"
		CHECK ("kind" in ('direct_created', 'multicast_created', 'rescue_24h', 'deadline_6h', 'author_alert')),
	CONSTRAINT "signal_notification_log_channel_check"
		CHECK ("channel" in ('push', 'email'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "signal_notification_log_dedup_idx"
	ON "signal_notification_log" USING btree ("signal_id","recipient_id","kind","channel");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_notification_log_signal_idx"
	ON "signal_notification_log" USING btree ("signal_id");
