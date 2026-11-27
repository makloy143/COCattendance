-- A super admin can clear a student's late tally and absent tally separately.
-- Marks up to and including these days are no longer counted.
ALTER TABLE "Student" ADD COLUMN "lateClearedThrough" TIMESTAMP(3);
ALTER TABLE "Student" ADD COLUMN "absentClearedThrough" TIMESTAMP(3);
