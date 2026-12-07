CREATE TYPE "public"."notification_kind" AS ENUM('REGISTRATION_RECEIVED', 'NEW_REGISTRATION', 'ACCOUNT_APPROVED', 'ACCOUNT_REJECTED', 'ORDER_RECEIVED', 'NEW_ORDER', 'ORDER_CONFIRMED', 'ORDER_CANCELLED', 'ORDER_IN_DELIVERY');--> statement-breakpoint
CREATE TYPE "public"."notification_status" AS ENUM('PENDING', 'SENT', 'FAILED', 'SKIPPED');--> statement-breakpoint
CREATE TABLE "notification_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "notification_kind" NOT NULL,
	"recipient" text,
	"payload" jsonb NOT NULL,
	"status" "notification_status" DEFAULT 'PENDING' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error_code" text,
	"provider_message_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	CONSTRAINT "notification_log_attempts" CHECK ("notification_log"."attempts" >= 0),
	CONSTRAINT "notification_log_error_code" CHECK ("notification_log"."last_error_code" ~ '^[A-Z0-9_]{1,60}$'),
	CONSTRAINT "notification_log_sent" CHECK (("notification_log"."status" = 'SENT') = ("notification_log"."sent_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "notification_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "notification_log_created_at_idx" ON "notification_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "notification_log_status_idx" ON "notification_log" USING btree ("status","created_at");