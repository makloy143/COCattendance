import type {
  AttendanceRecord,
  StudentScheduleSlot,
} from "@/generated/prisma/client";
import {
  addManilaDays,
  formatManilaDateInput,
  getRecordMinutes,
  getManilaDayStart,
  getTodayStart,
} from "@/lib/date-utils";
import { evaluateStudentScheduleStatus } from "@/lib/schedule-monitoring-shared";

export const REQUIRED_DUTY_HOURS = 80;
export const REQUIRED_DUTY_MINUTES = REQUIRED_DUTY_HOURS * 60;

export type AttendanceRate = 1 | 2 | 3 | 4 | 5;

export type StudentAttendanceStats = {
  lateCount: number;
  absentCount: number;
  onTimeCount: number;
  presentCount: number;
  scheduledDays: number;
  totalMinutes: number;
  hoursCompleted: number;
  hoursRemaining: number;
  dutyProgressPercent: number;
  rate: AttendanceRate | null;
  rateLabel: string;
};

const RATE_LABELS: Record<AttendanceRate, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export function getAttendanceRateLabel(rate: AttendanceRate | null): string {
  if (rate == null) return "No rating yet";
  return RATE_LABELS[rate];
}

/**
 * Rate 1–5 from present + on-time duty days.
 * On-time days count fully; late days count half; absences count zero.
 */
export function computeAttendanceRate(
  onTimeCount: number,
  lateCount: number,
  scheduledDays: number
): AttendanceRate | null {
  if (scheduledDays <= 0) return null;

  const score = (onTimeCount + lateCount * 0.5) / scheduledDays;
  const rate = Math.max(1, Math.min(5, Math.round(score * 5)));
  return rate as AttendanceRate;
}

export function computeStudentAttendanceStats(
  slots: Pick<
    StudentScheduleSlot,
    "dayOfWeek" | "startTime" | "endTime" | "isEnabled"
  >[],
  attendanceRecords: (Pick<AttendanceRecord, "date" | "timeIn" | "timeOut"> &
    Partial<Pick<AttendanceRecord, "timeIn2" | "timeOut2">>)[],
  options?: {
    createdAt?: Date | string;
    now?: Date;
    /** Every day up to and including this one was cleared by a super admin. */
    clearedThrough?: Date | string | null;
    /** Single days cleared by a super admin. */
    clearedDates?: (Date | string)[] | null;
    /** Late marks up to and including this day were cleared. */
    lateClearedThrough?: Date | string | null;
    /** Absences up to and including this day were cleared. */
    absentClearedThrough?: Date | string | null;
  }
): StudentAttendanceStats {
  const now = options?.now ?? new Date();
  const todayStart = getTodayStart(now);
  const startDate = getManilaDayStart(options?.createdAt ?? todayStart);

  const attendanceByDate = new Map<
    string,
    Pick<AttendanceRecord, "date" | "timeIn" | "timeOut">
  >();
  let totalMinutes = 0;

  for (const record of attendanceRecords) {
    attendanceByDate.set(formatManilaDateInput(record.date), record);
    totalMinutes += getRecordMinutes(record);
  }

  // A cleared day with no record is wiped clean: it is neither late nor absent.
  // If the student records attendance on it again, it counts as usual.
  const clearedThroughTime = options?.clearedThrough
    ? getManilaDayStart(options.clearedThrough).getTime()
    : null;
  const clearedDateKeys = new Set(
    (options?.clearedDates ?? []).map((date) => formatManilaDateInput(date))
  );

  const lateClearedThroughTime = options?.lateClearedThrough
    ? getManilaDayStart(options.lateClearedThrough).getTime()
    : null;
  const absentClearedThroughTime = options?.absentClearedThrough
    ? getManilaDayStart(options.absentClearedThrough).getTime()
    : null;

  let lateCount = 0;
  let absentCount = 0;
  let onTimeCount = 0;
  let scheduledDays = 0;

  const hasEnabledSlots = slots.some((slot) => slot.isEnabled);

  if (hasEnabledSlots && startDate.getTime() <= todayStart.getTime()) {
    for (
      let cursor = startDate;
      cursor.getTime() <= todayStart.getTime();
      cursor = addManilaDays(cursor, 1)
    ) {
      const dateKey = formatManilaDateInput(cursor);
      const attendance = attendanceByDate.get(dateKey) ?? null;

      if (
        !attendance &&
        ((clearedThroughTime != null &&
          cursor.getTime() <= clearedThroughTime) ||
          clearedDateKeys.has(dateKey))
      ) {
        continue;
      }

      const { status } = evaluateStudentScheduleStatus(
        slots,
        attendance,
        cursor,
        now
      );

      if (
        status === "OFF_DUTY" ||
        status === "UPCOMING" ||
        status === "WAITING"
      ) {
        continue;
      }

      // A cleared absence is forgiven: the day is not counted at all.
      if (
        status === "ABSENT" &&
        absentClearedThroughTime != null &&
        cursor.getTime() <= absentClearedThroughTime
      ) {
        continue;
      }

      scheduledDays += 1;

      if (
        status === "LATE" &&
        lateClearedThroughTime != null &&
        cursor.getTime() <= lateClearedThroughTime
      ) {
        // A cleared late mark: the student was present, so it counts on time.
        onTimeCount += 1;
      } else if (status === "LATE") {
        lateCount += 1;
      } else if (status === "ABSENT") {
        absentCount += 1;
      } else if (status === "ON_TIME" || status === "COMPLETED") {
        onTimeCount += 1;
      }
    }
  }

  const presentCount = onTimeCount + lateCount;
  const hoursCompleted = Math.round((totalMinutes / 60) * 10) / 10;
  const hoursRemaining = Math.max(
    0,
    Math.round((REQUIRED_DUTY_MINUTES - totalMinutes) / 60 * 10) / 10
  );
  const dutyProgressPercent = Math.min(
    100,
    Math.round((totalMinutes / REQUIRED_DUTY_MINUTES) * 100)
  );
  const rate = computeAttendanceRate(onTimeCount, lateCount, scheduledDays);

  return {
    lateCount,
    absentCount,
    onTimeCount,
    presentCount,
    scheduledDays,
    totalMinutes,
    hoursCompleted,
    hoursRemaining,
    dutyProgressPercent,
    rate,
    rateLabel: getAttendanceRateLabel(rate),
  };
}
