import { NextRequest, NextResponse } from "next/server";
import { canEditInventoryRecords, requireInventorySession } from "@/lib/inventory-auth";
import {
  deleteIdReleaseEntry,
  updateIdReleaseEntry,
  updateIdSlingReleaseEntry,
  updateIdReleaseReason,
} from "@/lib/id-maintenance-data";
import { inventoryErrorResponse } from "@/lib/inventory-api";
import {
  idReleaseEditSchema,
  idReleaseReasonSchema,
  idSlingReleaseEditSchema,
} from "@/lib/validations";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireInventorySession();
    if (!(await canEditInventoryRecords())) {
      return NextResponse.json(
        { error: "Only the super admin can edit a release record." },
        { status: 403 }
      );
    }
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

// Full edit, for the super admin only.
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireInventorySession();
    if (!(await canEditInventoryRecords())) {
      return NextResponse.json(
        { error: "Only the super admin can edit a release record." },
        { status: 403 }
      );
    }
    const { id } = await params;
    const body = await request.json().catch(() => null);
    // A sling release has its own, smaller set of editable fields.
    if (body && typeof body === "object" && (body as { status?: unknown }).status === "SLING") {
      const sling = idSlingReleaseEditSchema.safeParse(body);
      if (!sling.success) {
        return NextResponse.json(
          { error: sling.error.issues[0]?.message ?? "Invalid input" },
          { status: 400 }
        );
      }
      const updated = await updateIdSlingReleaseEntry(id, sling.data);
      return NextResponse.json({ id: updated.id });
    }
    const parsed = idReleaseEditSchema.safeParse(body);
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
