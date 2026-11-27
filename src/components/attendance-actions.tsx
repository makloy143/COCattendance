"use client";

import { useState } from "react";
import { toast } from "sonner";
import { LogIn, LogOut, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AttendanceStatusBadge } from "@/components/attendance-status-badge";
import { formatRecordDuration, formatTimePair } from "@/lib/date-utils";

type AttendanceActionsProps = {
  studentId: string;
  timeIn?: Date | string | null;
  timeOut?: Date | string | null;
  timeIn2?: Date | string | null;
  timeOut2?: Date | string | null;
  onUpdate?: () => void;
  compact?: boolean;
  fullWidth?: boolean;
  canReset?: boolean;
};

export function AttendanceActions({
  studentId,
  timeIn,
  timeOut,
  timeIn2,
  timeOut2,
  onUpdate,
  compact = false,
  fullWidth = false,
  canReset = false,
}: AttendanceActionsProps) {
  const [loading, setLoading] = useState<"timeIn" | "timeOut" | "reset" | null>(
    null
  );

  // Two sessions a day: in, out, in again, out again.
  const inSession = Boolean(
    (timeIn && !timeOut) || (timeIn2 && !timeOut2)
  );
  const isCompleted = Boolean(timeIn && timeOut && timeIn2 && timeOut2);
  const canTimeIn = !inSession && !isCompleted;
  const canTimeOut = inSession;
  const isSecondSession = Boolean(timeIn && timeOut);
  // The super admin may reset the day once a session is finished.
  const showReset = canReset && Boolean(timeIn && timeOut) && !inSession;

  async function recordAttendance(action: "timeIn" | "timeOut") {
    setLoading(action);
    try {
      const response = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, action }),
      });
      const data = await response.json();

      if (!response.ok) {
        toast.error(data.error ?? "Failed to record attendance");
        return;
      }

      toast.success(data.message);
      onUpdate?.();
    } catch {
      toast.error("Failed to record attendance");
    } finally {
      setLoading(null);
    }
  }

  async function resetAttendance() {
    if (
      !window.confirm(
        "Reset today's attendance for this student? Today's time in and time out will be removed and they can start again."
      )
    ) {
      return;
    }

    setLoading("reset");
    try {
      const response = await fetch("/api/attendance", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId }),
      });
      const data = await response.json();

      if (!response.ok) {
        toast.error(data.error ?? "Failed to reset attendance");
        return;
      }

      toast.success(data.message);
      onUpdate?.();
    } catch {
      toast.error("Failed to reset attendance");
    } finally {
      setLoading(null);
    }
  }

  if (compact) {
    return (
      <div
        className={
          fullWidth
            ? isCompleted
              ? "grid grid-cols-1 gap-2"
              : showReset
                ? "grid grid-cols-3 gap-2"
                : "grid grid-cols-2 gap-2"
            : "flex justify-end gap-2"
        }
      >
        {!isCompleted && (
          <>
            <Button
              size="sm"
              className={fullWidth ? "w-full" : undefined}
              onClick={() => recordAttendance("timeIn")}
              disabled={!canTimeIn || loading !== null}
            >
              <LogIn className="size-4" />
              {isSecondSession ? "In 2" : "In"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className={fullWidth ? "w-full" : undefined}
              onClick={() => recordAttendance("timeOut")}
              disabled={!canTimeOut || loading !== null}
            >
              <LogOut className="size-4" />
              {isSecondSession ? "Out 2" : "Out"}
            </Button>
          </>
        )}
        {showReset && (
          <Button
            size="sm"
            variant="outline"
            className={fullWidth ? "w-full" : undefined}
            onClick={resetAttendance}
            disabled={loading !== null}
          >
            <RotateCcw className="size-4" />
            {loading === "reset" ? "Resetting..." : "Reset"}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Today&apos;s attendance</p>
          <div className="mt-1">
            <AttendanceStatusBadge
              timeIn={timeIn}
              timeOut={timeOut}
              timeIn2={timeIn2}
              timeOut2={timeOut2}
            />
          </div>
        </div>
        <div className="flex gap-4 text-sm text-muted-foreground">
          <span>In: {formatTimePair(timeIn, timeIn2)}</span>
          <span>Out: {formatTimePair(timeOut, timeOut2)}</span>
          <span>
            Total:{" "}
            {formatRecordDuration({ timeIn, timeOut, timeIn2, timeOut2 })}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => recordAttendance("timeIn")}
          disabled={!canTimeIn || loading !== null}
        >
          <LogIn className="size-4" />
          {loading === "timeIn"
            ? "Recording..."
            : isSecondSession && !isCompleted
              ? "Time In (2nd)"
              : "Time In"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => recordAttendance("timeOut")}
          disabled={!canTimeOut || loading !== null}
        >
          <LogOut className="size-4" />
          {loading === "timeOut"
            ? "Recording..."
            : isSecondSession && !isCompleted
              ? "Time Out (2nd)"
              : "Time Out"}
        </Button>
        {showReset && (
          <Button
            variant="outline"
            onClick={resetAttendance}
            disabled={loading !== null}
          >
            <RotateCcw className="size-4" />
            {loading === "reset" ? "Resetting..." : "Reset Attendance"}
          </Button>
        )}
      </div>
    </div>
  );
}
