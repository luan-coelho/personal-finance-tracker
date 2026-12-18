CREATE TYPE "public"."cycle_bip_type" AS ENUM('dry', 'unchanging_flow', 'combined');--> statement-breakpoint
CREATE TYPE "public"."cycle_appearance" AS ENUM('nothing', 'opaque_sticky', 'clear_strands', 'stretchy');--> statement-breakpoint
CREATE TYPE "public"."cycle_bleeding" AS ENUM('none', 'spotting', 'light', 'moderate', 'heavy');--> statement-breakpoint
CREATE TYPE "public"."cycle_sensation" AS ENUM('dry', 'not_dry', 'wet', 'slippery');--> statement-breakpoint
CREATE TYPE "public"."cycle_intention" AS ENUM('avoid', 'achieve');--> statement-breakpoint
CREATE TABLE "cycle_charts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"partner_id" uuid,
	"bip_type" "cycle_bip_type" DEFAULT 'dry' NOT NULL,
	"bip_description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "cycle_charts_owner_id_unique" UNIQUE("owner_id"),
	CONSTRAINT "cycle_charts_partner_id_unique" UNIQUE("partner_id")
);
--> statement-breakpoint
CREATE TABLE "cycle_observations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chart_id" uuid NOT NULL,
	"date" date NOT NULL,
	"bleeding" "cycle_bleeding" DEFAULT 'none' NOT NULL,
	"sensation" "cycle_sensation" DEFAULT 'dry' NOT NULL,
	"appearance" "cycle_appearance" DEFAULT 'nothing' NOT NULL,
	"description" text,
	"is_change" boolean,
	"intercourse" boolean DEFAULT false NOT NULL,
	"factors" text[] DEFAULT '{}'::text[] NOT NULL,
	"notes" text,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "cycle_observations_chart_date_unique" UNIQUE("chart_id","date")
);
--> statement-breakpoint
CREATE TABLE "cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chart_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"peak_date" date,
	"bip_type" "cycle_bip_type" DEFAULT 'dry' NOT NULL,
	"bip_description" text,
	"intention" "cycle_intention" DEFAULT 'avoid' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "cycles_chart_start_date_unique" UNIQUE("chart_id","start_date")
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"cycle_reminder" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
ALTER TABLE "cycle_charts" ADD CONSTRAINT "cycle_charts_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_charts" ADD CONSTRAINT "cycle_charts_partner_id_users_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_observations" ADD CONSTRAINT "cycle_observations_chart_id_cycle_charts_id_fk" FOREIGN KEY ("chart_id") REFERENCES "public"."cycle_charts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_observations" ADD CONSTRAINT "cycle_observations_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycle_observations" ADD CONSTRAINT "cycle_observations_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_chart_id_cycle_charts_id_fk" FOREIGN KEY ("chart_id") REFERENCES "public"."cycle_charts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;