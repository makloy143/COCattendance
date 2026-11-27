-- Days a super admin cleared from a student's attendance history. They are
-- left out of the late / absent tallies instead of counting as absences.
ALTER TABLE "Student" ADD COLUMN "attendanceClearedThrough" TIMESTAMP(3);
ALTER TABLE "Student" ADD COLUMN "attendanceClearedDates" TIMESTAMP(3)[] DEFAULT ARRAY[]::TIMESTAMP(3)[];
