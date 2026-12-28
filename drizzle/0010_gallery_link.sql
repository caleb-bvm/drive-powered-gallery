ALTER TABLE "albums" ADD COLUMN "link_on" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "albums" ADD COLUMN "link_version" integer DEFAULT 1 NOT NULL;