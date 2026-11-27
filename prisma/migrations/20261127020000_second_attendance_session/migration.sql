-- A student may time in and time out twice per day. The second session is
-- stored next to the first; the day's duration is the sum of both.
ALTER TABLE "AttendanceRecord" ADD COLUMN "timeIn2" TIMESTAMP(3);
ALTER TABLE "AttendanceRecord" ADD COLUMN "timeOut2" TIMESTAMP(3);
