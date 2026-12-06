CREATE TYPE "public"."order_status" AS ENUM('PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_DELIVERY', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED');--> statement-breakpoint
CREATE TABLE "cart_items" (
	"customer_id" uuid NOT NULL,
	"product_format_id" uuid NOT NULL,
	"quantity_milli" integer NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cart_items_customer_id_product_format_id_pk" PRIMARY KEY("customer_id","product_format_id"),
	CONSTRAINT "cart_items_quantity_range" CHECK ("cart_items"."quantity_milli" > 0 and "cart_items"."quantity_milli" <= 99999000)
);
--> statement-breakpoint
ALTER TABLE "cart_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "carts" (
	"customer_id" uuid PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "carts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "delivery_blackout_dates" (
	"date" date PRIMARY KEY NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_blackout_dates_reason_length" CHECK (char_length("delivery_blackout_dates"."reason") <= 200)
);
--> statement-breakpoint
ALTER TABLE "delivery_blackout_dates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "delivery_settings" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"delivery_weekdays" smallint[] NOT NULL,
	"cutoff_minutes" integer NOT NULL,
	"lead_days" integer NOT NULL,
	"horizon_days" integer NOT NULL,
	"minimum_order_cents" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_settings_single_row" CHECK ("delivery_settings"."id" = 1),
	CONSTRAINT "delivery_settings_weekdays" CHECK (cardinality("delivery_settings"."delivery_weekdays") between 1 and 7 and "delivery_settings"."delivery_weekdays" <@ array[1,2,3,4,5,6,7]::smallint[]),
	CONSTRAINT "delivery_settings_cutoff_range" CHECK ("delivery_settings"."cutoff_minutes" between 0 and 1439),
	CONSTRAINT "delivery_settings_lead_days_range" CHECK ("delivery_settings"."lead_days" between 0 and 14),
	CONSTRAINT "delivery_settings_horizon_range" CHECK ("delivery_settings"."horizon_days" between 1 and 90 and "delivery_settings"."horizon_days" >= "delivery_settings"."lead_days"),
	CONSTRAINT "delivery_settings_minimum_non_negative" CHECK ("delivery_settings"."minimum_order_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "delivery_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_counters" (
	"series" text NOT NULL,
	"year" integer NOT NULL,
	"last_value" bigint NOT NULL,
	CONSTRAINT "document_counters_series_year_pk" PRIMARY KEY("series","year")
);
--> statement-breakpoint
ALTER TABLE "document_counters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"product_format_id" uuid NOT NULL,
	"product_name" text NOT NULL,
	"sku" text NOT NULL,
	"format_name" text NOT NULL,
	"unit" "measurement_unit" NOT NULL,
	"decimals" smallint NOT NULL,
	"quantity_milli" integer NOT NULL,
	"unit_price_cents" bigint NOT NULL,
	"vat_rate_bp" integer NOT NULL,
	"line_net_cents" bigint NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "order_items_order_position_key" UNIQUE("order_id","position"),
	CONSTRAINT "order_items_quantity_positive" CHECK ("order_items"."quantity_milli" > 0),
	CONSTRAINT "order_items_price_positive" CHECK ("order_items"."unit_price_cents" > 0),
	CONSTRAINT "order_items_line_net_non_negative" CHECK ("order_items"."line_net_cents" >= 0),
	CONSTRAINT "order_items_vat_rate_range" CHECK ("order_items"."vat_rate_bp" between 0 and 10000),
	CONSTRAINT "order_items_decimals_range" CHECK ("order_items"."decimals" between 0 and 3)
);
--> statement-breakpoint
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "order_status_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"from_status" "order_status",
	"to_status" "order_status" NOT NULL,
	"changed_by_user_id" uuid NOT NULL,
	"changed_by_role" text NOT NULL,
	"reason" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_status_history_role" CHECK ("order_status_history"."changed_by_role" in ('ADMIN', 'CUSTOMER')),
	CONSTRAINT "order_status_history_reason_length" CHECK (char_length("order_status_history"."reason") <= 500)
);
--> statement-breakpoint
ALTER TABLE "order_status_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"placed_by_user_id" uuid NOT NULL,
	"status" "order_status" DEFAULT 'PENDING' NOT NULL,
	"requested_delivery_date" date NOT NULL,
	"price_list_id" uuid,
	"customer_business_name" text NOT NULL,
	"customer_tax_id" text NOT NULL,
	"delivery_address_line" text NOT NULL,
	"delivery_city" text NOT NULL,
	"delivery_postal_code" text NOT NULL,
	"delivery_province" text NOT NULL,
	"delivery_instructions" text,
	"notes" text,
	"tax_base_cents" bigint NOT NULL,
	"vat_total_cents" bigint NOT NULL,
	"total_cents" bigint NOT NULL,
	"placed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number"),
	CONSTRAINT "orders_amounts_non_negative" CHECK ("orders"."tax_base_cents" >= 0 and "orders"."vat_total_cents" >= 0),
	CONSTRAINT "orders_total_consistent" CHECK ("orders"."total_cents" = "orders"."tax_base_cents" + "orders"."vat_total_cents"),
	CONSTRAINT "orders_notes_length" CHECK (char_length("orders"."notes") <= 500),
	CONSTRAINT "orders_number_format" CHECK ("orders"."order_number" ~ '^PED-[0-9]{4}-[0-9]{6,}$')
);
--> statement-breakpoint
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_customer_id_carts_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."carts"("customer_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_product_format_id_product_formats_id_fk" FOREIGN KEY ("product_format_id") REFERENCES "public"."product_formats"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_format_id_product_formats_id_fk" FOREIGN KEY ("product_format_id") REFERENCES "public"."product_formats"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_changed_by_user_id_app_users_id_fk" FOREIGN KEY ("changed_by_user_id") REFERENCES "public"."app_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_placed_by_user_id_app_users_id_fk" FOREIGN KEY ("placed_by_user_id") REFERENCES "public"."app_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_price_list_id_price_lists_id_fk" FOREIGN KEY ("price_list_id") REFERENCES "public"."price_lists"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cart_items_product_format_id_idx" ON "cart_items" USING btree ("product_format_id");--> statement-breakpoint
CREATE INDEX "order_items_product_format_id_idx" ON "order_items" USING btree ("product_format_id");--> statement-breakpoint
CREATE INDEX "order_status_history_order_idx" ON "order_status_history" USING btree ("order_id","changed_at");--> statement-breakpoint
CREATE INDEX "orders_customer_placed_idx" ON "orders" USING btree ("customer_id","placed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "orders_delivery_date_status_idx" ON "orders" USING btree ("requested_delivery_date","status");