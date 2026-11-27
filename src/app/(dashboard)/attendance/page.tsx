"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarDays, List, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StudentAvatar } from "@/components/student-avatar";
import { AttendanceStatusBadge } from "@/components/attendance-status-badge";
import { AttendanceActions } from "@/components/attendance-actions";
import { AttendanceRateBadge } from "@/components/attendance-rate-badge";
import {
  AttendanceTallyPair,
} from "@/components/attendance-tally-badge";
import { ResponsiveTableShell } from "@/components/responsive-table-shell";
import { DutyWeekCalendar } from "@/components/duty-week-calendar";
import {
  REQUIRED_DUTY_HOURS,
  type AttendanceRate,
} from "@/lib/attendance-stats";
import { formatRecordDuration, isTimedIn } from "@/lib/date-utils";
import { AttendanceTimeStack } from "@/components/attendance-time-stack";
import { cn } from "@/lib/utils";

type StudentStats = {
  lateCount: number;
  absentCount: number;
  hoursCompleted: number;
  dutyProgressPercent: number;
  rate: AttendanceRate | null;
  rateLabel: string;
};

type TodayStudent = {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  todayRecord: {
    timeIn: string | null;
    timeOut: string | null;
    timeIn2: string | null;
    timeOut2: string | null;
  } | null;
  stats: StudentStats;
};

type AttendanceView = "list" | "week";
type StatusFilter = "all" | "present" | "in_only" | "complete";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All students" },
  { value: "present", label: "Present today" },
  { value: "in_only", label: "Still in" },
  { value: "complete", label: "Completed" },
];

function parseStatusFilter(value: string | null): StatusFilter {
  if (value === "present" || value === "in_only" || value === "complete") {
    return value;
  }
  return "all";
}

function matchesStatus(student: TodayStudent, status: StatusFilter) {
  const record = student.todayRecord;
  const timedIn = isTimedIn(record);
  if (status === "present") return Boolean(record?.timeIn);
  if (status === "in_only") return timedIn;
  if (status === "complete") {
    return Boolean(record?.timeIn) && Boolean(record?.timeOut) && !timedIn;
  }
  return true;
}

function DutyHoursLabel({ stats }: { stats: StudentStats }) {
  return (
    <span className="tabular-nums">
      {stats.hoursCompleted}/{REQUIRED_DUTY_HOURS} hr
      <span className="ml-1 text-muted-foreground">
        ({stats.dutyProgressPercent}%)
      </span>
    </span>
  );
}

export default function AttendancePage() {
  const searchParams = useSearchParams();
  const [students, setStudents] = useState<TodayStudent[]>([]);
  const [canReset, setCanReset] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<AttendanceView>(() =>
    searchParams.get("view") === "list" ? "list" : "week"
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() =>
    parseStatusFilter(searchParams.get("status"))
  );

  async function loadAttendance() {
    setLoading(true);
    const response = await fetch("/api/attendance?today=true");
    const data = await response.json();
    setStudents(data.students ?? []);
    setCanReset(Boolean(data.canResetAttendance));
    setLoading(false);
  }

  useEffect(() => {
    if (view === "list") {
      void loadAttendance();
    }
  }, [view]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => {
      if (!matchesStatus(student, statusFilter)) return false;
      if (!query) return true;
      return (
        student.firstName.toLowerCase().includes(query) ||
        student.lastName.toLowerCase().includes(query) ||
        student.studentId.toLowerCase().includes(query)
      );
    });
  }, [students, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {view === "week" ? "Duty Week Schedule" : "Today's Attendance"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {view === "week"
              ? "See who is assigned each day and their hours of duty"
              : `Record time in/out · ${REQUIRED_DUTY_HOURS} required duty hours · rate 1–5 from present & on-time`}
          </p>
        </div>

        <div className="inline-flex w-fit shrink-0 self-start rounded-lg border bg-card p-0.5">
          <Button
            type="button"
            variant={view === "week" ? "default" : "ghost"}
            size="sm"
            onClick={() => setView("week")}
            className={cn(view === "week" && "shadow-sm")}
          >
            <CalendarDays data-icon="inline-start" />
            Week
          </Button>
          <Button
            type="button"
            variant={view === "list" ? "default" : "ghost"}
            size="sm"
            onClick={() => setView("list")}
            className={cn(view === "list" && "shadow-sm")}
          >
            <List data-icon="inline-start" />
            List
          </Button>
        </div>
      </div>

      {view === "week" ? (
        <DutyWeekCalendar />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full max-w-md">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search students..."
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(parseStatusFilter(value ?? "all"))
              }
            >
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {!loading && filtered.length === 0 ? (
            <p className="rounded-xl border bg-card py-10 text-center text-sm text-muted-foreground">
              No students found.
            </p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {filtered.map((student) => (
                  <div
                    key={student.id}
                    className="space-y-4 rounded-xl border bg-card p-4"
                  >
                    <Link
                      href={`/students/${student.id}`}
                      className="flex items-center gap-3 hover:underline"
                    >
                      <StudentAvatar
                        photoUrl={student.photoUrl}
                        firstName={student.firstName}
                        lastName={student.lastName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {student.firstName} {student.lastName}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {student.studentId}
                        </p>
                      </div>
                    </Link>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <AttendanceStatusBadge
                        timeIn={student.todayRecord?.timeIn}
                        timeOut={student.todayRecord?.timeOut}
                        timeIn2={student.todayRecord?.timeIn2}
                        timeOut2={student.todayRecord?.timeOut2}
                      />
                      <AttendanceRateBadge
                        rate={student.stats.rate}
                        rateLabel={student.stats.rateLabel}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="col-span-2">
                        <p className="mb-1.5 text-xs text-muted-foreground">
                          Attendance record
                        </p>
                        <AttendanceTallyPair
                          lateCount={student.stats.lateCount}
                          absentCount={student.stats.absentCount}
                        />
                      </div>
                      <div className="col-span-2">
                        <p className="text-xs text-muted-foreground">
                          Duty hours
                        </p>
                        <p className="font-medium">
                          <DutyHoursLabel stats={student.stats} />
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Time In</p>
                        <div className="font-medium">
                          <AttendanceTimeStack
                            first={student.todayRecord?.timeIn}
                            second={student.todayRecord?.timeIn2}
                          />
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Time Out</p>
                        <div className="font-medium">
                          <AttendanceTimeStack
                            first={student.todayRecord?.timeOut}
                            second={student.todayRecord?.timeOut2}
                          />
                        </div>
                      </div>
                      <div className="col-span-2">
                        <p className="text-xs text-muted-foreground">
                          Today&apos;s total duration
                        </p>
                        <p className="font-medium">
                          {formatRecordDuration(student.todayRecord)}
                        </p>
                      </div>
                    </div>

                    <AttendanceActions
                      studentId={student.id}
                      timeIn={student.todayRecord?.timeIn}
                      timeOut={student.todayRecord?.timeOut}
                      timeIn2={student.todayRecord?.timeIn2}
                      timeOut2={student.todayRecord?.timeOut2}
                      onUpdate={loadAttendance}
                      canReset={canReset}
                      compact
                      fullWidth
                    />
                  </div>
                ))}
              </div>

              <ResponsiveTableShell
                className="hidden md:block"
                minWidthClassName="min-w-[1320px]"
              >
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Today</TableHead>
                      <TableHead>Late / Absent</TableHead>
                      <TableHead>Duty Hours</TableHead>
                      <TableHead>Rate</TableHead>
                      <TableHead>Time In</TableHead>
                      <TableHead>Time Out</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <Link
                            href={`/students/${student.id}`}
                            className="flex items-center gap-3 hover:underline"
                          >
                            <StudentAvatar
                              photoUrl={student.photoUrl}
                              firstName={student.firstName}
                              lastName={student.lastName}
                              size="sm"
                            />
                            <div>
                              <p className="font-medium">
                                {student.firstName} {student.lastName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {student.studentId}
                              </p>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <AttendanceStatusBadge
                            timeIn={student.todayRecord?.timeIn}
                            timeOut={student.todayRecord?.timeOut}
                            timeIn2={student.todayRecord?.timeIn2}
                            timeOut2={student.todayRecord?.timeOut2}
                          />
                        </TableCell>
                        <TableCell>
                          <AttendanceTallyPair
                            lateCount={student.stats.lateCount}
                            absentCount={student.stats.absentCount}
                            compact
                          />
                        </TableCell>
                        <TableCell className="text-sm">
                          <DutyHoursLabel stats={student.stats} />
                        </TableCell>
                        <TableCell>
                          <AttendanceRateBadge
                            rate={student.stats.rate}
                            rateLabel={student.stats.rateLabel}
                          />
                        </TableCell>
                        <TableCell>
                          <AttendanceTimeStack
                            first={student.todayRecord?.timeIn}
                            second={student.todayRecord?.timeIn2}
                          />
                        </TableCell>
                        <TableCell>
                          <AttendanceTimeStack
                            first={student.todayRecord?.timeOut}
                            second={student.todayRecord?.timeOut2}
                          />
                        </TableCell>
                        <TableCell>
                          {formatRecordDuration(student.todayRecord)}
                        </TableCell>
                        <TableCell className="text-right">
                          <AttendanceActions
                            studentId={student.id}
                            timeIn={student.todayRecord?.timeIn}
                            timeOut={student.todayRecord?.timeOut}
                            timeIn2={student.todayRecord?.timeIn2}
                            timeOut2={student.todayRecord?.timeOut2}
                            onUpdate={loadAttendance}
                            canReset={canReset}
                            compact
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ResponsiveTableShell>
            </>
          )}
        </>
      )}
    </div>
  );
}
