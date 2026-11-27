import { NextRequest, NextResponse } from "next/server";
import { requireInventorySession } from "@/lib/inventory-auth";
import { getSession, isSuperAdmin } from "@/lib/auth";
import {
  deleteIdReleaseEntry,
  updateIdReleaseEntry,
  updateIdReleaseReason,
} from "@/lib/id-maintenance-data";
import { inventoryErrorResponse } from "@/lib/inventory-api";
import { idReleaseEditSchema, idReleaseReasonSchema } from "@/lib/validations";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireInventorySession();
    const { id } = await params;
    const body = await request.json();
    const parsed = idReleaseReasonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }
    const record = await updateIdReleaseReason(id, parsed.data.reason, parsed.data.otherReason);
    return NextResponse.json(record);
  } catch (error) {
    return inventoryErrorResponse(error, "Failed to update ID reason");
  }
}

// Full edit, for the attendance portal's super admin only.
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireInventorySession();
    if (!isSuperAdmin(await getSession())) {
      return NextResponse.json(
        { error: "Only the super admin can edit a release record." },
        { status: 403 }
      );
    }
    const { id } = await params;
    const parsed = idReleaseEditSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }
    const record = await updateIdReleaseEntry(id, parsed.data);
    return NextResponse.json({ id: record.id });
  } catch (error) {
    return inventoryErrorResponse(error, "Failed to update ID release");
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireInventorySession();
    const { id } = await params;
    await deleteIdReleaseEntry(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return inventoryErrorResponse(error, "Failed to remove ID release");
  }
}
