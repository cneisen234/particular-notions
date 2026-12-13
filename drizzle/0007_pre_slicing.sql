ALTER TABLE "order_items" ADD COLUMN "sliced" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "slicing_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "can_slice" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "slicing_fee_cents" integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_slicing_fee_nonnegative" CHECK ("settings"."slicing_fee_cents" >= 0);--> statement-breakpoint
-- Her bread loaves start sliceable (Megan asked for "each bread loaf", 2026-12-08); the bread bowls and cookies don't. She changes it per product in Pilot Light.
UPDATE "products" SET "can_slice" = true WHERE "name" ILIKE '%sandwich bread%';
