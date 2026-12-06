CREATE TYPE "public"."price_display_mode" AS ENUM('NET_PLUS_VAT', 'VAT_INCLUSIVE');--> statement-breakpoint
CREATE TYPE "public"."delivery_note_status" AS ENUM('DRAFT', 'ISSUED', 'VOIDED');--> statement-breakpoint
CREATE TABLE "company_settings" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"legal_name" text,
	"commercial_name" text,
	"tax_id" text,
	"fiscal_address_line" text,
	"fiscal_postal_code" text,
	"fiscal_city" text,
	"fiscal_province" text,
	"phone" text,
	"email" text,
	"logo_storage_key" text,
	"mercantile_registry" text,
	"sanitary_registry_number" text,
	"delivery_note_legal_text" text,
	"price_display_mode" "price_display_mode" DEFAULT 'NET_PLUS_VAT' NOT NULL,
	"default_delivery_note_valued" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_settings_single_row" CHECK ("company_settings"."id" = 1),
	CONSTRAINT "company_settings_postal_code" CHECK ("company_settings"."fiscal_postal_code" ~ '^[0-9]{5}$'),
	CONSTRAINT "company_settings_legal_text_length" CHECK (char_length("company_settings"."delivery_note_legal_text") <= 1000),
	CONSTRAINT "company_settings_logo_key" CHECK ("company_settings"."logo_storage_key" ~ '^company/logo-[0-9a-f-]{36}$')
);
--> statement-breakpoint
ALTER TABLE "company_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "delivery_note_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"delivery_note_id" uuid NOT NULL,
	"order_item_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"product_name" text NOT NULL,
	"sku" text NOT NULL,
	"format_name" text NOT NULL,
	"unit" "measurement_unit" NOT NULL,
	"decimals" smallint NOT NULL,
	"nominal_weight_milli" integer,
	"requested_milli" integer NOT NULL,
	"delivered_milli" integer NOT NULL,
	"actual_weight_milli" integer,
	"unit_price_cents" bigint NOT NULL,
	"vat_rate_bp" integer NOT NULL,
	CONSTRAINT "delivery_note_lines_note_position_key" UNIQUE("delivery_note_id","position"),
	CONSTRAINT "delivery_note_lines_note_item_key" UNIQUE("delivery_note_id","order_item_id"),
	CONSTRAINT "delivery_note_lines_requested_positive" CHECK ("delivery_note_lines"."requested_milli" > 0),
	CONSTRAINT "delivery_note_lines_delivered_range" CHECK ("delivery_note_lines"."delivered_milli" between 0 and 99999000),
	CONSTRAINT "delivery_note_lines_actual_weight" CHECK ("delivery_note_lines"."actual_weight_milli" is null or ("delivery_note_lines"."actual_weight_milli" between 1 and 99999000 and "delivery_note_lines"."nominal_weight_milli" is not null and "delivery_note_lines"."delivered_milli" > 0)),
	CONSTRAINT "delivery_note_lines_nominal_weight_positive" CHECK ("delivery_note_lines"."nominal_weight_milli" is null or "delivery_note_lines"."nominal_weight_milli" > 0),
	CONSTRAINT "delivery_note_lines_price_positive" CHECK ("delivery_note_lines"."unit_price_cents" > 0),
	CONSTRAINT "delivery_note_lines_vat_rate_range" CHECK ("delivery_note_lines"."vat_rate_bp" between 0 and 10000),
	CONSTRAINT "delivery_note_lines_decimals_range" CHECK ("delivery_note_lines"."decimals" between 0 and 3)
);
--> statement-breakpoint
ALTER TABLE "delivery_note_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "delivery_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"status" "delivery_note_status" DEFAULT 'DRAFT' NOT NULL,
	"number" text,
	"valued" boolean,
	"observations" text,
	"snapshot" jsonb,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"issued_at" timestamp with time zone,
	"issued_by_user_id" uuid,
	"voided_at" timestamp with time zone,
	"voided_by_user_id" uuid,
	"voided_reason" text,
	CONSTRAINT "delivery_notes_number_unique" UNIQUE("number"),
	CONSTRAINT "delivery_notes_number_format" CHECK ("delivery_notes"."number" ~ '^ALB-[0-9]{4}-[0-9]{6,}$'),
	CONSTRAINT "delivery_notes_observations_length" CHECK (char_length("delivery_notes"."observations") <= 1000),
	CONSTRAINT "delivery_notes_void_reason_length" CHECK (char_length("delivery_notes"."voided_reason") between 1 and 500),
	CONSTRAINT "delivery_notes_draft_shape" CHECK ("delivery_notes"."status" <> 'DRAFT' or ("delivery_notes"."number" is null and "delivery_notes"."valued" is null and "delivery_notes"."snapshot" is null and "delivery_notes"."issued_at" is null and "delivery_notes"."voided_at" is null)),
	CONSTRAINT "delivery_notes_issued_shape" CHECK ("delivery_notes"."status" = 'DRAFT' or ("delivery_notes"."number" is not null and "delivery_notes"."valued" is not null and "delivery_notes"."snapshot" is not null and "delivery_notes"."issued_at" is not null and "delivery_notes"."issued_by_user_id" is not null)),
	CONSTRAINT "delivery_notes_voided_shape" CHECK (("delivery_notes"."status" = 'VOIDED') = ("delivery_notes"."voided_at" is not null and "delivery_notes"."voided_reason" is not null and "delivery_notes"."voided_by_user_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "delivery_notes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "delivery_route_customers" (
	"customer_id" uuid PRIMARY KEY NOT NULL,
	"route_id" uuid NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "delivery_route_customers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "delivery_routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_routes_name_length" CHECK (char_length("delivery_routes"."name") between 1 and 100),
	CONSTRAINT "delivery_routes_description_length" CHECK (char_length("delivery_routes"."description") <= 300)
);
--> statement-breakpoint
ALTER TABLE "delivery_routes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "product_formats" ADD COLUMN "nominal_weight_milli" integer;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "nominal_weight_milli" integer;--> statement-breakpoint
ALTER TABLE "delivery_note_lines" ADD CONSTRAINT "delivery_note_lines_delivery_note_id_delivery_notes_id_fk" FOREIGN KEY ("delivery_note_id") REFERENCES "public"."delivery_notes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_note_lines" ADD CONSTRAINT "delivery_note_lines_order_item_id_order_items_id_fk" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_notes" ADD CONSTRAINT "delivery_notes_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_notes" ADD CONSTRAINT "delivery_notes_created_by_user_id_app_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."app_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_notes" ADD CONSTRAINT "delivery_notes_issued_by_user_id_app_users_id_fk" FOREIGN KEY ("issued_by_user_id") REFERENCES "public"."app_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_notes" ADD CONSTRAINT "delivery_notes_voided_by_user_id_app_users_id_fk" FOREIGN KEY ("voided_by_user_id") REFERENCES "public"."app_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_route_customers" ADD CONSTRAINT "delivery_route_customers_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_route_customers" ADD CONSTRAINT "delivery_route_customers_route_id_delivery_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."delivery_routes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "delivery_note_lines_order_item_idx" ON "delivery_note_lines" USING btree ("order_item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "delivery_notes_one_active_per_order" ON "delivery_notes" USING btree ("order_id") WHERE "delivery_notes"."status" <> 'VOIDED';--> statement-breakpoint
CREATE INDEX "delivery_notes_order_idx" ON "delivery_notes" USING btree ("order_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "delivery_route_customers_route_idx" ON "delivery_route_customers" USING btree ("route_id");--> statement-breakpoint
CREATE UNIQUE INDEX "delivery_routes_name_lower_key" ON "delivery_routes" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "product_formats" ADD CONSTRAINT "product_formats_nominal_weight" CHECK ("product_formats"."nominal_weight_milli" is null or ("product_formats"."nominal_weight_milli" between 1 and 1000000 and "product_formats"."unit" in ('UNIT', 'PACKAGE', 'BOX')));--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_nominal_weight_positive" CHECK ("order_items"."nominal_weight_milli" is null or "order_items"."nominal_weight_milli" > 0);