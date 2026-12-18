CREATE TABLE "planner_routine_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"routine_id" uuid NOT NULL,
	"title" text NOT NULL,
	"notes" text,
	"weekdays" integer[] NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "planner_routine_items_weekdays_check" CHECK (cardinality("planner_routine_items"."weekdays") > 0),
	CONSTRAINT "planner_routine_items_start_check" CHECK ("planner_routine_items"."start_minute" between 0 and 1439),
	CONSTRAINT "planner_routine_items_end_check" CHECK ("planner_routine_items"."end_minute" is null or ("planner_routine_items"."end_minute" between 0 and 1439 and "planner_routine_items"."end_minute" <> "planner_routine_items"."start_minute"))
);
--> statement-breakpoint
CREATE TABLE "planner_routines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"created_by" uuid NOT NULL,
	"visibility" "planner_visibility" DEFAULT 'private' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "planner_routine_items" ADD CONSTRAINT "planner_routine_items_routine_id_planner_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."planner_routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_routines" ADD CONSTRAINT "planner_routines_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_routines" ADD CONSTRAINT "planner_routines_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "planner_routine_items_routine_idx" ON "planner_routine_items" USING btree ("routine_id");--> statement-breakpoint
CREATE UNIQUE INDEX "planner_routines_space_creator_idx" ON "planner_routines" USING btree ("space_id","created_by");