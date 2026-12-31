CREATE TABLE IF NOT EXISTS "launch_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"default_teaser_days" integer DEFAULT 5 NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "launch_settings_singleton_check" CHECK ("launch_settings"."id" = 1),
	CONSTRAINT "launch_settings_teaser_days_check" CHECK ("launch_settings"."default_teaser_days" between 0 and 60),
	CONSTRAINT "launch_settings_version_check" CHECK ("launch_settings"."version" >= 1)
);
--> statement-breakpoint
INSERT INTO "launch_settings" ("id", "default_teaser_days")
VALUES (1, 5)
ON CONFLICT ("id") DO NOTHING;
