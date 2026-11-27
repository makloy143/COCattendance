import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { clearAttendanceHistory, clearAttendanceTally } from "@/lib/attendance";
import { attendanceHistoryClearSchema } from "@/lib/validations";

// Super admin only: clear chosen attendance records, a student's whole
// history, or the late / absent tally on its own.
export async function DELETE(request: NextRequest) {
  try {
    await requireSuperAdmin();

    const body = await request.json().catch(() => null);
    const parsed = attendanceHistoryClearSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    if ("tally" in parsed.data) {
      const result = await clearAttendanceTally(
        parsed.data.studentId,
        parsed.data.tally
      );
      return NextResponse.json(result);
    }

    const result = await clearAttendanceHistory(
      parsed.data.studentId,
      "recordIds" in parsed.data ? parsed.data.recordIds : undefined
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      error instanceof Error &&
      (error.message === "Student not found" ||
        error.message === "Attendance records not found")
    ) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Failed to clear attendance history" },
      { status: 500 }
    );
  }
}
