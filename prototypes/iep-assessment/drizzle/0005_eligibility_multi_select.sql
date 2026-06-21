-- Convert students.eligibility_category from a single enum value to an
-- enum array. Existing single values are wrapped in a single-element array
-- so no row data is lost; existing NULL values become empty arrays so the
-- new NOT NULL constraint applies cleanly.

ALTER TABLE "students" ALTER COLUMN "eligibility_category" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "students"
  ALTER COLUMN "eligibility_category"
  SET DATA TYPE "public"."eligibility_category"[]
  USING (
    CASE
      WHEN "eligibility_category" IS NULL THEN ARRAY[]::eligibility_category[]
      ELSE ARRAY["eligibility_category"]::eligibility_category[]
    END
  );--> statement-breakpoint
ALTER TABLE "students" ALTER COLUMN "eligibility_category" SET DEFAULT ARRAY[]::eligibility_category[];--> statement-breakpoint
ALTER TABLE "students" ALTER COLUMN "eligibility_category" SET NOT NULL;
