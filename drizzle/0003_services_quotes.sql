CREATE TABLE "clients" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"lang" text DEFAULT 'es' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cost_settings" (
	"id" integer PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"seeded_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_id" text NOT NULL,
	"kind" text DEFAULT 'item' NOT NULL,
	"service_id" text,
	"name_es" text NOT NULL,
	"name_en" text DEFAULT '' NOT NULL,
	"desc_es" text DEFAULT '' NOT NULL,
	"desc_en" text DEFAULT '' NOT NULL,
	"includes_es" text DEFAULT '' NOT NULL,
	"includes_en" text DEFAULT '' NOT NULL,
	"qty" double precision DEFAULT 1 NOT NULL,
	"unit_cents" integer DEFAULT 0 NOT NULL,
	"unit" text DEFAULT 'flat' NOT NULL,
	"parts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"id" text PRIMARY KEY NOT NULL,
	"number" text NOT NULL,
	"token" text NOT NULL,
	"client_id" text,
	"lang" text DEFAULT 'es' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"event_date" date,
	"place" text DEFAULT '' NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"valid_until" date,
	"deposit_percent" integer DEFAULT 25 NOT NULL,
	"total_cents" integer DEFAULT 0 NOT NULL,
	"sent_at" timestamp with time zone,
	"opened_at" timestamp with time zone,
	"open_count" integer DEFAULT 0 NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" text PRIMARY KEY NOT NULL,
	"group" text NOT NULL,
	"kind" text DEFAULT 'package' NOT NULL,
	"name_es" text NOT NULL,
	"name_en" text DEFAULT '' NOT NULL,
	"desc_es" text DEFAULT '' NOT NULL,
	"desc_en" text DEFAULT '' NOT NULL,
	"includes_es" text DEFAULT '' NOT NULL,
	"includes_en" text DEFAULT '' NOT NULL,
	"price_cents" integer DEFAULT 0 NOT NULL,
	"price_mode" text DEFAULT 'fixed' NOT NULL,
	"unit" text DEFAULT 'flat' NOT NULL,
	"fixed_hours" double precision DEFAULT 0 NOT NULL,
	"coverage_hours" double precision DEFAULT 0 NOT NULL,
	"session_hours" double precision DEFAULT 0 NOT NULL,
	"edited_photos" integer,
	"retouched_photos" integer DEFAULT 0 NOT NULL,
	"extra_hours" double precision DEFAULT 0 NOT NULL,
	"note_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"popular" boolean DEFAULT false NOT NULL,
	"is_public" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "value_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"title_es" text NOT NULL,
	"title_en" text DEFAULT '' NOT NULL,
	"text_es" text DEFAULT '' NOT NULL,
	"text_en" text DEFAULT '' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_quote_id_quotes_id_fk" FOREIGN KEY ("quote_id") REFERENCES "public"."quotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quote_lines_quote_idx" ON "quote_lines" USING btree ("quote_id");--> statement-breakpoint
CREATE UNIQUE INDEX "quotes_number_idx" ON "quotes" USING btree ("number");--> statement-breakpoint
CREATE UNIQUE INDEX "quotes_token_idx" ON "quotes" USING btree ("token");