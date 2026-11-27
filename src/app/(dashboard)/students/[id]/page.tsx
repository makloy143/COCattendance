"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eraser, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ButtonLink } from "@/components/button-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ResponsiveTableShell } from "@/components/responsive-table-shell";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StudentAvatar } from "@/components/student-avatar";
import { AttendanceActions } from "@/components/attendance-actions";
import { StudentQrCard } from "@/components/student-qr-card";
import { AttendanceRateBadge } from "@/components/attendance-rate-badge";
import { AttendanceTallyPair } from "@/components/attendance-tally-badge";
import {
  REQUIRED_DUTY_HOURS,
  type AttendanceRate,
} from "@/lib/attendance-stats";
import {
  formatDate,
  formatRecordDuration,
  formatTimePair,
  formatTotalHours,
} from "@/lib/date-utils";
import { AttendanceTimeStack } from "@/components/attendance-time-stack";
import {
  formatScheduleTime,
  getWeekdayLabel,
  type ScheduleSlot,
} from "@/lib/schedule";
import { getStudentAssignmentLabel, type StudentAssignment } from "@/lib/student-assignment";
import { getStudentTypeLabel, type StudentType } from "@/lib/student-type";

type AttendanceRecord = {
  id: string;
  date: string;
  timeIn: string | null;
  timeOut: string | null;
  timeIn2: string | null;
  timeOut2: string | null;
};

type StudentStats = {
  lateCount: number;
  absentCount: number;
  onTimeCount: number;
  presentCount: number;
  scheduledDays: number;
  hoursCompleted: number;
  hoursRemaining: number;
  dutyProgressPercent: number;
  rate: AttendanceRate | null;
  rateLabel: string;
};

type StudentProfile = {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  course: string | null;
  yearLevel: string | null;
  studentType: StudentType;
  assignment: StudentAssignment;
  photoUrl: string | null;
  isActive: boolean;
  createdAt: string;
  scheduleSlots: ScheduleSlot[];
  attendance: AttendanceRecord[];
  todayRecord: AttendanceRecord | null;
  totalMinutes: number;
  stats: StudentStats;
  canResetAttendance?: boolean;
};

// What the super admin is about to clear: the ticked history rows, all of the
// history, or the late / absent tally on its own.
type ClearTarget = "selected" | "all" | "late" | "absent";

export default function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const [studentId, setStudentId] = useState<string>("");
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [clearTarget, setClearTarget] = useState<ClearTarget | null>(null);
  const [clearing, setClearing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const loadStudent = useCallback(async (id: string) => {
    const response = await fetch(`/api/students/${id}`);
    if (!response.ok) {
      toast.error("Student not found");
      router.push("/students");
      return;
    }
    const data = await response.json();
    setStudent(data);
    setLoading(false);
  }, [router]);

  useEffect(() => {
    params.then(({ id }) => {
      setStudentId(id);
      loadStudent(id);
    });
  }, [params, loadStudent]);

  async function toggleActive() {
    if (!student) return;
    const response = await fetch(`/api/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !student.isActive }),
    });
    if (response.ok) {
      toast.success(student.isActive ? "Student deactivated" : "Student reactivated");
      loadStudent(student.id);
    }
  }

  async function confirmClear() {
    if (!student || !clearTarget) return;
    setClearing(true);
    try {
      const response = await fetch("/api/attendance/history", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          clearTarget === "all"
            ? { studentId: student.id, all: true }
            : clearTarget === "late" || clearTarget === "absent"
              ? { studentId: student.id, tally: clearTarget }
              : {
                studentId: student.id,
                recordIds: selectedRecords.map((record) => record.id),
              }
        ),
      });
      const data = await response.json();

      if (!response.ok) {
        toast.error(data.error ?? "Failed to clear attendance history");
        return;
      }

      toast.success(data.message);
      if (clearTarget === "selected" || clearTarget === "all") {
        setSelectedIds([]);
      }
      setClearTarget(null);
      await loadStudent(student.id);
    } catch {
      toast.error("Failed to clear attendance history");
    } finally {
      setClearing(false);
    }
  }

  const canClearHistory = Boolean(student?.canResetAttendance);
  // Derived from the rows on screen, so a stale tick can never be sent.
  const selectedRecords = (student?.attendance ?? []).filter((record) =>
    selectedIds.includes(record.id)
  );
  const allSelected =
    selectedRecords.length > 0 &&
    selectedRecords.length === (student?.attendance.length ?? 0);

  function toggleRecord(id: string, checked: boolean) {
    setSelectedIds((current) =>
      checked ? [...current, id] : current.filter((value) => value !== id)
    );
  }

  if (loading || !student) {
    return <p className="text-sm text-muted-foreground">Loading profile...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href="/students" variant="ghost" size="sm">
          <ArrowLeft className="size-4" />
          Back to students
        </ButtonLink>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-6 p-6 md:flex-row md:items-center">
          <StudentAvatar
            photoUrl={student.photoUrl}
            firstName={student.firstName}
            lastName={student.lastName}
            size="xl"
          />
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold sm:text-2xl">
                {student.firstName} {student.lastName}
              </h1>
              <Badge variant={student.isActive ? "secondary" : "outline"}>
                {student.isActive ? "Active" : "Inactive"}
              </Badge>
              <Badge variant="outline">{student.studentType}</Badge>
              <AttendanceRateBadge
                rate={student.stats?.rate ?? null}
                rateLabel={student.stats?.rateLabel}
              />
            </div>
            <p className="text-muted-foreground">ID: {student.studentId}</p>
            <div className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
              <p>Course: {student.course || "—"}</p>
              <p>Year: {student.yearLevel || "—"}</p>
              <p>Type: {getStudentTypeLabel(student.studentType)}</p>
              <p>Assign to: {getStudentAssignmentLabel(student.assignment)}</p>
              <p>Email: {student.email || "—"}</p>
              <p>Phone: {student.phone || "—"}</p>
              <p>Registered: {formatDate(student.createdAt)}</p>
              <p className="font-medium text-foreground">
                Duty hours: {student.stats?.hoursCompleted ?? 0}/
                {REQUIRED_DUTY_HOURS} hr ({student.stats?.dutyProgressPercent ?? 0}
                %)
              </p>
              <div className="sm:col-span-2">
                <AttendanceTallyPair
                  lateCount={student.stats?.lateCount ?? 0}
                  absentCount={student.stats?.absentCount ?? 0}
                />
              </div>
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto">
            <ButtonLink href={`/students/${student.id}/edit`} className="w-full sm:w-auto">
              <Pencil className="size-4" />
              Edit profile
            </ButtonLink>
            <Button variant="outline" onClick={toggleActive} className="w-full sm:w-auto">
              {student.isActive ? "Deactivate" : "Reactivate"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Weekly Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          {student.scheduleSlots.filter((slot) => slot.isEnabled).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No schedule set for weekdays.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {student.scheduleSlots
                .filter((slot) => slot.isEnabled)
                .map((slot) => (
                  <div
                    key={slot.dayOfWeek}
                    className="rounded-lg border px-3 py-2 text-sm"
                  >
                    <p className="font-medium">{getWeekdayLabel(slot.dayOfWeek)}</p>
                    <p className="text-muted-foreground">
                      {formatScheduleTime(slot.startTime)} –{" "}
                      {formatScheduleTime(slot.endTime)}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <AttendanceActions
          studentId={student.id}
          timeIn={student.todayRecord?.timeIn}
          timeOut={student.todayRecord?.timeOut}
          timeIn2={student.todayRecord?.timeIn2}
          timeOut2={student.todayRecord?.timeOut2}
          onUpdate={() => loadStudent(studentId)}
          canReset={Boolean(student.canResetAttendance)}
        />
        <StudentQrCard
          studentDbId={student.id}
          studentId={student.studentId}
          firstName={student.firstName}
          lastName={student.lastName}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Attendance History</CardTitle>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <AttendanceTallyPair
              lateCount={student.stats?.lateCount ?? 0}
              absentCount={student.stats?.absentCount ?? 0}
            />
            <span>
              Duty:{" "}
              <span className="font-medium text-foreground">
                {student.stats?.hoursCompleted ?? 0}/{REQUIRED_DUTY_HOURS} hr
              </span>
            </span>
            <span>
              Worked:{" "}
              <span className="font-medium text-foreground">
                {formatTotalHours(student.totalMinutes ?? 0)}
              </span>
            </span>
            {canClearHistory && (student.stats?.lateCount ?? 0) > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setClearTarget("late")}
              >
                <Eraser className="size-4" />
                Clear Late
              </Button>
            )}
            {canClearHistory && (student.stats?.absentCount ?? 0) > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setClearTarget("absent")}
              >
                <Eraser className="size-4" />
                Clear Absent
              </Button>
            )}
            {canClearHistory && student.attendance.length > 0 && (
              <Button
                variant="destructive"
                size="sm"
                disabled={selectedRecords.length === 0}
                onClick={() => setClearTarget("selected")}
              >
                <Trash2 className="size-4" />
                Clear Selected
                {selectedRecords.length > 0 && ` (${selectedRecords.length})`}
              </Button>
            )}
            {canClearHistory &&
              (student.attendance.length > 0 ||
                (student.stats?.lateCount ?? 0) > 0 ||
                (student.stats?.absentCount ?? 0) > 0) && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setClearTarget("all")}
              >
                <Trash2 className="size-4" />
                Clear All
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {student.attendance.length === 0 ? (
            <p className="text-sm text-muted-foreground">No attendance records yet.</p>
          ) : (
            <ResponsiveTableShell minWidthClassName={canClearHistory ? "min-w-[600px]" : "min-w-[560px]"}>
              <Table>
              <TableHeader>
                <TableRow>
                  {canClearHistory && (
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all dates"
                        className="size-4 cursor-pointer align-middle accent-destructive"
                        checked={allSelected}
                        onChange={(event) =>
                          setSelectedIds(
                            event.target.checked
                              ? student.attendance.map((record) => record.id)
                              : []
                          )
                        }
                      />
                    </TableHead>
                  )}
                  <TableHead>Date</TableHead>
                  <TableHead>Time In</TableHead>
                  <TableHead>Time Out</TableHead>
                  <TableHead>Duration</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {student.attendance.map((record) => (
                  <TableRow
                    key={record.id}
                    data-state={
                      selectedIds.includes(record.id) ? "selected" : undefined
                    }
                  >
                    {canClearHistory && (
                      <TableCell className="w-10">
                        <input
                          type="checkbox"
                          aria-label={`Select ${formatDate(record.date)}`}
                          className="size-4 cursor-pointer align-middle accent-destructive"
                          checked={selectedIds.includes(record.id)}
                          onChange={(event) =>
                            toggleRecord(record.id, event.target.checked)
                          }
                        />
                      </TableCell>
                    )}
                    <TableCell>{formatDate(record.date)}</TableCell>
                    <TableCell>
                      <AttendanceTimeStack
                        first={record.timeIn}
                        second={record.timeIn2}
                      />
                    </TableCell>
                    <TableCell>
                      <AttendanceTimeStack
                        first={record.timeOut}
                        second={record.timeOut2}
                      />
                    </TableCell>
                    <TableCell>{formatRecordDuration(record)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </ResponsiveTableShell>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={clearTarget !== null}
        onOpenChange={(open) => {
          if (!open && !clearing) setClearTarget(null);
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Are you sure?</DialogTitle>
            <DialogDescription>
              {clearTarget === "selected" ? (
                <>
                  This will clear{" "}
                  <span className="font-medium text-foreground">
                    {selectedRecords.length} attendance record
                    {selectedRecords.length === 1 ? "" : "s"}
                  </span>{" "}
                  of {student.firstName} {student.lastName}. The selected
                  dates will no longer count as late or absent. This cannot be
                  undone.
                </>
              ) : clearTarget === "late" || clearTarget === "absent" ? (
                <>
                  This will reset the{" "}
                  <span className="font-medium text-foreground">
                    {clearTarget === "late" ? "late" : "absent"} count
                  </span>{" "}
                  of {student.firstName} {student.lastName} to zero. Attendance
                  records and duty hours are kept. This cannot be undone.
                </>
              ) : (
                <>
                  This will clear{" "}
                  <span className="font-medium text-foreground">
                    all attendance history
                  </span>{" "}
                  of {student.firstName} {student.lastName}, including records
                  older than the ones listed here, and reset the late and
                  absent counts to zero. This cannot be undone.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {clearTarget === "selected" && (
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2 text-sm">
              {selectedRecords.map((record) => (
                <li
                  key={record.id}
                  className="flex flex-wrap justify-between gap-x-3"
                >
                  <span className="font-medium">{formatDate(record.date)}</span>
                  <span className="text-muted-foreground">
                    {formatTimePair(record.timeIn, record.timeIn2)} –{" "}
                    {formatTimePair(record.timeOut, record.timeOut2)} ·{" "}
                    {formatRecordDuration(record)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setClearTarget(null)}
              disabled={clearing}
            >
              No
            </Button>
            <Button
              variant="destructive"
              onClick={confirmClear}
              disabled={clearing}
            >
              {clearing ? "Clearing..." : "Yes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
