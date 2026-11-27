import { NextRequest, NextResponse } from "next/server";
import {
  getStudentDepartmentFilter,
  isSuperAdmin,
  requireSession,
  resolveStudentDepartment,
} from "@/lib/auth";
import { computeStudentAttendanceStats } from "@/lib/attendance-stats";
import { prisma } from "@/lib/db";
import { resolveDepartmentScope } from "@/lib/department-scope";
import { readStudentPhoto, studentPhotoUrl } from "@/lib/uploads";
import { assertActiveDepartment } from "@/lib/departments-server";
import { assertActiveAssignment } from "@/lib/student-assignment-server";
import { parseScheduleFromFormData, studentSchema } from "@/lib/validations";

function scheduleCreateInput(
  schedule: {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    isEnabled: boolean;
  }[]
) {
  return schedule.map((slot) => ({
    dayOfWeek: slot.dayOfWeek,
    startTime: slot.startTime,
    endTime: slot.endTime,
    isEnabled: slot.isEnabled,
  }));
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const departmentScope = await resolveDepartmentScope(
      session,
      searchParams.get("department")
    );
    const departmentFilter = getStudentDepartmentFilter(
      session,
      departmentScope
    );

    const search = searchParams.get("search")?.trim();
    const canViewInactive = isSuperAdmin(session);
    const status = canViewInactive ? searchParams.get("status") : "active";
    const includeInactive =
      canViewInactive && searchParams.get("includeInactive") === "true";
    const activeFilter =
      status === "inactive"
        ? { isActive: false }
        : status === "all" || includeInactive
          ? {}
          : { isActive: true };

    const students = await prisma.student.findMany({
      where: {
        ...departmentFilter,
        ...activeFilter,
        ...(search
          ? {
              OR: [
                { firstName: { contains: search, mode: "insensitive" } },
                { lastName: { contains: search, mode: "insensitive" } },
                { studentId: { contains: search, mode: "insensitive" } },
                { course: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      include: {
        scheduleSlots: true,
        attendance: {
          select: {
            date: true,
            timeIn: true,
            timeOut: true,
            timeIn2: true,
            timeOut2: true,
          },
        },
      },
    });

    return NextResponse.json(
      students.map((student) => {
        const stats = computeStudentAttendanceStats(
          student.scheduleSlots,
          student.attendance,
          {
            createdAt: student.createdAt,
            clearedThrough: student.attendanceClearedThrough,
            clearedDates: student.attendanceClearedDates,
            lateClearedThrough: student.lateClearedThrough,
            absentClearedThrough: student.absentClearedThrough,
          }
        );
        const {
          attendance: _attendance,
          scheduleSlots: _slots,
          qrToken: _qrToken,
          faceDescriptor: _faceDescriptor,
          ...rest
        } = student;

        return {
          ...rest,
          totalMinutes: stats.totalMinutes,
          stats,
        };
      })
    );
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Failed to fetch students" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();

    const formData = await request.formData();
    const photo = formData.get("photo");

    const parsed = studentSchema.safeParse({
      studentId: formData.get("studentId"),
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      email: formData.get("email") ?? "",
      phone: formData.get("phone") ?? "",
      course: formData.get("course") ?? "",
      yearLevel: formData.get("yearLevel") ?? "",
      studentType: formData.get("studentType") ?? "SA",
      assignment: formData.get("assignment") ?? "REGISTRAR",
      department: formData.get("department"),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const department = resolveStudentDepartment(
      session,
      parsed.data.department
    );

    try {
      await assertActiveDepartment(department);
      await assertActiveAssignment(parsed.data.assignment);
    } catch (validationError) {
      return NextResponse.json(
        {
          error:
            validationError instanceof Error
              ? validationError.message
              : "Invalid department or assignment",
        },
        { status: 400 }
      );
    }

    const scheduleParsed = parseScheduleFromFormData(formData);
    if (!scheduleParsed.success) {
      return NextResponse.json({ error: scheduleParsed.error }, { status: 400 });
    }

    const existing = await prisma.student.findUnique({
      where: {
        department_studentId: {
          department,
          studentId: parsed.data.studentId,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Student ID already exists in this department" },
        { status: 400 }
      );
    }

    let photoData: Awaited<ReturnType<typeof readStudentPhoto>> | null = null;
    if (photo instanceof File && photo.size > 0) {
      try {
        photoData = await readStudentPhoto(photo);
      } catch (uploadError) {
        return NextResponse.json(
          {
            error:
              uploadError instanceof Error
                ? uploadError.message
                : "Photo upload failed",
          },
          { status: 400 }
        );
      }
    }

    const student = await prisma.student.create({
      data: {
        ...parsed.data,
        department,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        course: parsed.data.course || null,
        yearLevel: parsed.data.yearLevel || null,
        ...(photoData
          ? {
              photo: {
                create: {
                  data: photoData.data,
                  mimeType: photoData.mimeType,
                },
              },
            }
          : {}),
        scheduleSlots: {
          create: scheduleCreateInput(scheduleParsed.data),
        },
      },
      include: {
        scheduleSlots: { orderBy: { dayOfWeek: "asc" } },
      },
    });

    if (photoData) {
      const updated = await prisma.student.update({
        where: { id: student.id },
        data: { photoUrl: studentPhotoUrl(student.id) },
        include: {
          scheduleSlots: { orderBy: { dayOfWeek: "asc" } },
        },
      });
      return NextResponse.json(updated, { status: 201 });
    }

    const { qrToken: _qrToken, faceDescriptor: _faceDescriptor, ...created } =
      student;
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "Forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Failed to create student" },
      { status: 500 }
    );
  }
}