CREATE TYPE "public"."measurement_unit" AS ENUM('UNIT', 'PACKAGE', 'BOX', 'KILOGRAM', 'LITER');--> statement-breakpoint
CREATE TABLE "product_formats" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"name" text NOT NULL,
	"unit" "measurement_unit" NOT NULL,
	"decimals" integer NOT NULL,
	"min_quantity_milli" integer NOT NULL,
	"step_milli" integer NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_formats_decimals_range" CHECK ("product_formats"."decimals" between 0 and 3),
	CONSTRAINT "product_formats_step_positive" CHECK ("product_formats"."step_milli" > 0),
	CONSTRAINT "product_formats_step_precision" CHECK ("product_formats"."step_milli" % (power(10, 3 - "product_formats"."decimals"))::integer = 0),
	CONSTRAINT "product_formats_minimum_multiple_of_step" CHECK ("product_formats"."min_quantity_milli" > 0 and "product_formats"."min_quantity_milli" % "product_formats"."step_milli" = 0),
	CONSTRAINT "product_formats_sort_order_range" CHECK ("product_formats"."sort_order" between 0 and 999)
);
--> statement-breakpoint
ALTER TABLE "product_formats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "product_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"storage_key" text NOT NULL,
	"content_type" text NOT NULL,
	"alt_text" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_images_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "product_images_content_type" CHECK ("product_images"."content_type" in ('image/jpeg', 'image/png', 'image/webp'))
);
--> statement-breakpoint
ALTER TABLE "product_images" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"vat_rate_bp" integer NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_sku_unique" UNIQUE("sku"),
	CONSTRAINT "products_vat_rate_bp_range" CHECK ("products"."vat_rate_bp" between 0 and 10000),
	CONSTRAINT "products_sku_format" CHECK ("products"."sku" ~ '^[A-Z0-9][A-Z0-9._-]{0,39}$')
);
--> statement-breakpoint
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "price_list_items" (
	"price_list_id" uuid NOT NULL,
	"product_format_id" uuid NOT NULL,
	"unit_price_cents" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "price_list_items_price_list_id_product_format_id_pk" PRIMARY KEY("price_list_id","product_format_id"),
	CONSTRAINT "price_list_items_price_positive" CHECK ("price_list_items"."unit_price_cents" > 0)
);
--> statement-breakpoint
ALTER TABLE "price_list_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "product_formats" ADD CONSTRAINT "product_formats_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_list_items" ADD CONSTRAINT "price_list_items_price_list_id_price_lists_id_fk" FOREIGN KEY ("price_list_id") REFERENCES "public"."price_lists"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_list_items" ADD CONSTRAINT "price_list_items_product_format_id_product_formats_id_fk" FOREIGN KEY ("product_format_id") REFERENCES "public"."product_formats"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_formats_product_id_idx" ON "product_formats" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "product_images_product_id_idx" ON "product_images" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "products_name_idx" ON "products" USING btree ("name");--> statement-breakpoint
CREATE INDEX "price_list_items_product_format_id_idx" ON "price_list_items" USING btree ("product_format_id");--> statement-breakpoint
CREATE UNIQUE INDEX "price_lists_name_lower_key" ON "price_lists" USING btree (lower("name"));