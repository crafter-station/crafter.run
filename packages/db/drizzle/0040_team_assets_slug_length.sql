ALTER TABLE "team_assets" DROP CONSTRAINT IF EXISTS "team_assets_slug_length_check";
--> statement-breakpoint
ALTER TABLE "team_assets" ADD CONSTRAINT "team_assets_slug_length_check" CHECK (char_length("team_assets"."slug") between 2 and 120) NOT VALID;
