-- Busca do Planner sem acentos ("reuniao" acha "Reunião").
CREATE EXTENSION IF NOT EXISTS unaccent;--> statement-breakpoint
CREATE TYPE "public"."planner_visibility" AS ENUM('private', 'shared');--> statement-breakpoint
CREATE TABLE "planner_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"note_id" uuid NOT NULL,
	"blob_pathname" text NOT NULL,
	"content_type" text NOT NULL,
	"size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planner_folders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"visibility" "planner_visibility" DEFAULT 'private' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "planner_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"folder_id" uuid,
	"title" text DEFAULT '' NOT NULL,
	"content" jsonb,
	"content_text" text DEFAULT '' NOT NULL,
	"date" date,
	"pinned" boolean DEFAULT false NOT NULL,
	"visibility" "planner_visibility" DEFAULT 'private' NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "planner_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"folder_id" uuid,
	"title" text NOT NULL,
	"notes" text,
	"do_date" date,
	"due_date" date,
	"completed_at" timestamp,
	"completed_on" date,
	"completed_by" uuid,
	"recurrence" jsonb,
	"series_id" uuid,
	"generated_from_id" uuid,
	"position" integer DEFAULT 0 NOT NULL,
	"visibility" "planner_visibility" DEFAULT 'private' NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD COLUMN "planner_digest" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "planner_attachments" ADD CONSTRAINT "planner_attachments_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_attachments" ADD CONSTRAINT "planner_attachments_note_id_planner_notes_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."planner_notes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_attachments" ADD CONSTRAINT "planner_attachments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_folders" ADD CONSTRAINT "planner_folders_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_folders" ADD CONSTRAINT "planner_folders_parent_id_planner_folders_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."planner_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_folders" ADD CONSTRAINT "planner_folders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_folders" ADD CONSTRAINT "planner_folders_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_notes" ADD CONSTRAINT "planner_notes_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_notes" ADD CONSTRAINT "planner_notes_folder_id_planner_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."planner_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_notes" ADD CONSTRAINT "planner_notes_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_notes" ADD CONSTRAINT "planner_notes_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_tasks" ADD CONSTRAINT "planner_tasks_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_tasks" ADD CONSTRAINT "planner_tasks_folder_id_planner_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."planner_folders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_tasks" ADD CONSTRAINT "planner_tasks_completed_by_users_id_fk" FOREIGN KEY ("completed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_tasks" ADD CONSTRAINT "planner_tasks_generated_from_id_planner_tasks_id_fk" FOREIGN KEY ("generated_from_id") REFERENCES "public"."planner_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_tasks" ADD CONSTRAINT "planner_tasks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_tasks" ADD CONSTRAINT "planner_tasks_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "planner_attachments_note_idx" ON "planner_attachments" USING btree ("note_id");--> statement-breakpoint
CREATE INDEX "planner_folders_space_idx" ON "planner_folders" USING btree ("space_id");--> statement-breakpoint
CREATE INDEX "planner_notes_space_date_idx" ON "planner_notes" USING btree ("space_id","date");--> statement-breakpoint
CREATE INDEX "planner_notes_folder_idx" ON "planner_notes" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "planner_tasks_space_do_date_idx" ON "planner_tasks" USING btree ("space_id","do_date") WHERE "planner_tasks"."completed_at" is null;--> statement-breakpoint
CREATE INDEX "planner_tasks_space_due_date_idx" ON "planner_tasks" USING btree ("space_id","due_date") WHERE "planner_tasks"."completed_at" is null;--> statement-breakpoint
CREATE INDEX "planner_tasks_folder_idx" ON "planner_tasks" USING btree ("folder_id");--> statement-breakpoint
CREATE INDEX "planner_tasks_generated_from_idx" ON "planner_tasks" USING btree ("generated_from_id");