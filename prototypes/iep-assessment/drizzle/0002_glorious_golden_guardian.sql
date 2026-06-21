CREATE TYPE "public"."eligibility_category" AS ENUM('autism', 'deaf_blindness', 'deaf_or_hard_of_hearing', 'emotional_disability', 'intellectual_disability', 'multiple_disabilities', 'orthopedic_impairment', 'other_health_impairment', 'specific_learning_disability', 'speech_impairment', 'traumatic_brain_injury', 'visual_impairment', 'developmental_delay', 'noncategorical_early_childhood');--> statement-breakpoint
ALTER TYPE "public"."measurement_type" ADD VALUE 'interval';--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "eligibility_category" "eligibility_category";--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "is_emergent_bilingual" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "timeframe" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "conditions" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "observable_behavior" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "criterion" text;--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "teks_alignment" text[];--> statement-breakpoint
ALTER TABLE "goals" ADD COLUMN "essence_statement" text;