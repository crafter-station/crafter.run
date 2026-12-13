CREATE TABLE "hot_reload_prints" (
	"edition" integer NOT NULL,
	"number" integer NOT NULL,
	"front" "bytea" NOT NULL,
	"back" "bytea" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hot_reload_prints_edition_number_pk" PRIMARY KEY("edition","number"),
	CONSTRAINT "hot_reload_prints_front_check" CHECK (octet_length("hot_reload_prints"."front") between 1 and 2097152),
	CONSTRAINT "hot_reload_prints_back_check" CHECK (octet_length("hot_reload_prints"."back") between 1 and 2097152)
);
--> statement-breakpoint
ALTER TABLE "hot_reload_prints" ADD CONSTRAINT "hot_reload_prints_badge_fk" FOREIGN KEY ("edition","number") REFERENCES "public"."hot_reload_badges"("edition","number") ON DELETE cascade ON UPDATE no action;