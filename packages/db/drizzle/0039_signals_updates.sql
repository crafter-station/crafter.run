ALTER TABLE "signals" ALTER COLUMN "due_at" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "signals" DROP CONSTRAINT IF EXISTS "signals_ask_check";
--> statement-breakpoint
ALTER TABLE "signals" ADD CONSTRAINT "signals_ask_check" CHECK ("signals"."ask" in ('do', 'confirm', 'object', 'update')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "signals" DROP CONSTRAINT IF EXISTS "signals_due_at_check";
--> statement-breakpoint
ALTER TABLE "signals" ADD CONSTRAINT "signals_due_at_check" CHECK (("signals"."ask" = 'update' and "signals"."due_at" is null) or ("signals"."ask" <> 'update' and "signals"."due_at" is not null)) NOT VALID;
--> statement-breakpoint
ALTER TABLE "signal_notification_log" DROP CONSTRAINT IF EXISTS "signal_notification_log_kind_check";
--> statement-breakpoint
ALTER TABLE "signal_notification_log" ADD CONSTRAINT "signal_notification_log_kind_check" CHECK ("signal_notification_log"."kind" in ('direct_created', 'multicast_created', 'update_created', 'update_digest', 'rescue_24h', 'deadline_6h', 'author_alert')) NOT VALID;
--> statement-breakpoint
ALTER TABLE "signals" VALIDATE CONSTRAINT "signals_ask_check";
--> statement-breakpoint
ALTER TABLE "signals" VALIDATE CONSTRAINT "signals_due_at_check";
--> statement-breakpoint
ALTER TABLE "signal_notification_log" VALIDATE CONSTRAINT "signal_notification_log_kind_check";
