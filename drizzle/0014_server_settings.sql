CREATE TABLE "server_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value_enc" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mailbox" ADD COLUMN "host" text;--> statement-breakpoint
ALTER TABLE "mailbox" ADD COLUMN "port" integer;