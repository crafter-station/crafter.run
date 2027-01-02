CREATE TABLE IF NOT EXISTS "signal_attachments" (
	"id" text PRIMARY KEY NOT NULL,
	"signal_id" text NOT NULL,
	"uploader_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"upload_mode" text NOT NULL,
	"context" text DEFAULT 'attach' NOT NULL,
	"via" text DEFAULT 'web' NOT NULL,
	"pathname" text NOT NULL,
	"blob_url" text,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"stored_content_type" text NOT NULL,
	"kind" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"sha256" text NOT NULL,
	"inline_safe" boolean DEFAULT false NOT NULL,
	"preview_text" text,
	"preview_truncated" boolean DEFAULT false NOT NULL,
	"downloaded_by_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"purge_after" timestamp with time zone,
	"idempotency_key" text,
	"expires_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"deleted_by" text,
	"blob_deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "signal_attachments_id_check" CHECK ("signal_attachments"."id" ~ '^sat_[a-z0-9]{16}$'),
	CONSTRAINT "signal_attachments_status_check" CHECK ("signal_attachments"."status" in ('pending', 'ready', 'failed', 'deleted', 'expired')),
	CONSTRAINT "signal_attachments_upload_mode_check" CHECK ("signal_attachments"."upload_mode" in ('direct', 'client')),
	CONSTRAINT "signal_attachments_context_check" CHECK ("signal_attachments"."context" in ('send', 'attach', 'ack', 'done', 'take')),
	CONSTRAINT "signal_attachments_via_check" CHECK ("signal_attachments"."via" in ('web', 'cli', 'tui', 'mcp')),
	CONSTRAINT "signal_attachments_kind_check" CHECK ("signal_attachments"."kind" in ('image', 'video', 'audio', 'pdf', 'text', 'archive', 'document')),
	CONSTRAINT "signal_attachments_size_check" CHECK ("signal_attachments"."size_bytes" between 1 and 52428800),
	CONSTRAINT "signal_attachments_name_check" CHECK (char_length("signal_attachments"."original_name") between 1 and 200 and "signal_attachments"."original_name" !~ '[[:cntrl:]/\\]'),
	CONSTRAINT "signal_attachments_pathname_check" CHECK (starts_with("signal_attachments"."pathname", 'signals/' || "signal_attachments"."signal_id" || '/' || "signal_attachments"."id" || '/') and char_length("signal_attachments"."pathname") <= 300 and "signal_attachments"."pathname" !~ '\.\.'),
	CONSTRAINT "signal_attachments_sha256_check" CHECK ("signal_attachments"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "signal_attachments_mime_check" CHECK (char_length("signal_attachments"."mime_type") between 3 and 120 and char_length("signal_attachments"."stored_content_type") between 3 and 120),
	CONSTRAINT "signal_attachments_blob_url_check" CHECK ("signal_attachments"."blob_url" is null or "signal_attachments"."blob_url" ~ '^https://[a-z0-9.-]+\.blob\.vercel-storage\.com/'),
	CONSTRAINT "signal_attachments_ready_check" CHECK ("signal_attachments"."status" <> 'ready' or ("signal_attachments"."blob_url" is not null and "signal_attachments"."completed_at" is not null and "signal_attachments"."purge_after" is not null)),
	CONSTRAINT "signal_attachments_deleted_check" CHECK (("signal_attachments"."status" = 'deleted') = ("signal_attachments"."deleted_at" is not null and "signal_attachments"."deleted_by" is not null)),
	CONSTRAINT "signal_attachments_inline_check" CHECK (not "signal_attachments"."inline_safe" or "signal_attachments"."mime_type" in ('image/png', 'image/jpeg', 'image/webp', 'image/gif')),
	CONSTRAINT "signal_attachments_preview_check" CHECK ("signal_attachments"."preview_text" is null or ("signal_attachments"."kind" = 'text' and char_length("signal_attachments"."preview_text") <= 16000)),
	CONSTRAINT "signal_attachments_downloaded_by_check" CHECK (jsonb_typeof("signal_attachments"."downloaded_by_ids") = 'array'),
	CONSTRAINT "signal_attachments_idempotency_check" CHECK ("signal_attachments"."idempotency_key" is null or char_length("signal_attachments"."idempotency_key") between 8 and 200)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "signal_attachments_pathname_idx" ON "signal_attachments" USING btree ("pathname");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_attachments_signal_live_idx" ON "signal_attachments" USING btree ("signal_id","created_at") WHERE "signal_attachments"."status" in ('pending', 'ready');
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "signal_attachments_idempotency_idx" ON "signal_attachments" USING btree ("signal_id","uploader_id","idempotency_key") WHERE "signal_attachments"."idempotency_key" is not null and "signal_attachments"."status" in ('pending', 'ready');
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_attachments_uploader_created_idx" ON "signal_attachments" USING btree ("uploader_id","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_attachments_pending_expiry_idx" ON "signal_attachments" USING btree ("expires_at") WHERE "signal_attachments"."status" = 'pending';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_attachments_ready_purge_idx" ON "signal_attachments" USING btree ("purge_after") WHERE "signal_attachments"."status" = 'ready' and "signal_attachments"."purge_after" is not null;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "signal_attachments_blob_cleanup_idx" ON "signal_attachments" USING btree ("created_at") WHERE "signal_attachments"."status" in ('failed', 'deleted', 'expired') and "signal_attachments"."blob_deleted_at" is null;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "signal_attachments" ADD CONSTRAINT "signal_attachments_signal_fk" FOREIGN KEY ("signal_id") REFERENCES "public"."signals"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "signal_attachments" ADD CONSTRAINT "signal_attachments_uploader_fk" FOREIGN KEY ("uploader_id") REFERENCES "public"."team_memberships"("clerk_user_id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "signal_attachments" ADD CONSTRAINT "signal_attachments_deleted_by_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."team_memberships"("clerk_user_id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
