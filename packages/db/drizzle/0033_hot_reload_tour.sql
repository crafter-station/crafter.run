CREATE TABLE "hot_reload_tour_votes" (
	"year" integer NOT NULL,
	"voter_id" text NOT NULL,
	"country_code" text NOT NULL,
	"city" text,
	"locale" text NOT NULL,
	"clerk_email_id" text,
	"opted_in_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hot_reload_tour_votes_year_voter_id_pk" PRIMARY KEY("year","voter_id"),
	CONSTRAINT "hot_reload_tour_country_check" CHECK ("hot_reload_tour_votes"."country_code" ~ '^[A-Z]{2}$'),
	CONSTRAINT "hot_reload_tour_city_check" CHECK (char_length("hot_reload_tour_votes"."city") between 1 and 80),
	CONSTRAINT "hot_reload_tour_consent_check" CHECK (("hot_reload_tour_votes"."opted_in_at" is null and "hot_reload_tour_votes"."clerk_email_id" is null) or ("hot_reload_tour_votes"."voter_id" like 'clerk:%' and "hot_reload_tour_votes"."opted_in_at" is not null and "hot_reload_tour_votes"."clerk_email_id" is not null))
);
--> statement-breakpoint
CREATE INDEX "hot_reload_tour_country_idx" ON "hot_reload_tour_votes" USING btree ("year","country_code");