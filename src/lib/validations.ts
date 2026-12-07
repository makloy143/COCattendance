import { z } from "zod";
import { normalizeScheduleSlots } from "@/lib/schedule";
import { COMPUTER_GROUPS, COMPUTER_STATUSES } from "@/lib/computers";
import { ITEM_TYPES, ITEM_CATEGORIES, INK_COLORS, ID_ERROR_STATUSES, ASSET_STATUSES } from "@/lib/inventory";
import {
  ID_BAD_PRINT_REASON_PRESETS,
  ID_BAD_PRINT_STATUSES,
  ID_PRINTERS,
  ID_RELEASE_CATEGORIES,
  ID_CARD_RELEASE_STATUSES,
  ID_RELEASE_OTHER_CATEGORY,
  idReleaseNeedsPayment,
  idReleaseTakesPayment,
  slingReleaseNeedsPayment,
  ID_RELEASE_OTHER_REASON_MAX,
  ID_SLING_RELEASE_CATEGORIES,
  ID_SURRENDER_PERSON_TYPES,
  ID_RECEIPT_UNITS,
  ID_RELEASE_STATUSES,
  ID_SLING_KINDS,
  ID_STOCK_CATEGORIES,
} from "@/lib/id-maintenance";
import {
  MAINTENANCE_PRIORITIES,
  MAINTENANCE_STATUSES,
} from "@/lib/maintenance-shared";
import { STUDENT_TYPES } from "@/lib/student-type";
import { TODO_PRIORITIES } from "@/lib/todo";
import { toOptionCode } from "@/lib/option-code";

export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export const scheduleSlotSchema = z
  .object({
    dayOfWeek: z.number().int().min(1).max(5),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid start time"),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, "Invalid end time"),
    isEnabled: z.boolean(),
  })
  .refine((slot) => !slot.isEnabled || slot.startTime < slot.endTime, {
    message: "End time must be after start time",
  });

export const scheduleSchema = z.array(scheduleSlotSchema).length(5);

export type ScheduleSlotValues = z.infer<typeof scheduleSlotSchema>;

export const studentSchema = z.object({
  studentId: z.string().min(1, "Student ID is required").max(50),
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  email: z
    .string()
    .email("Invalid email")
    .optional()
    .or(z.literal("")),
  phone: z.string().max(30).optional().or(z.literal("")),
  course: z.string().max(100).optional().or(z.literal("")),
  yearLevel: z.string().max(50).optional().or(z.literal("")),
  studentType: z.enum(STUDENT_TYPES, {
    message: "Student type must be SA or HK",
  }),
  assignment: z.string().min(1, "Assignment is required").max(50),
  department: z.string().min(1, "Department is required").max(50),
});

export const catalogOptionSchema = z.object({
  label: z.string().min(1, "Label is required").max(80),
  code: z.string().max(50).optional(),
});

export const catalogOptionUpdateSchema = z.object({
  label: z.string().min(1, "Label is required").max(80).optional(),
  isActive: z.boolean().optional(),
});

export function resolveCatalogOptionCode(label: string, code?: string | null) {
  const resolved = toOptionCode(code?.trim() || label);
  if (!resolved) {
    return null;
  }
  return resolved;
}

export type StudentFormValues = z.infer<typeof studentSchema>;

export function parseScheduleFromFormData(formData: FormData) {
  const rawValue = formData.get("schedule");
  if (typeof rawValue !== "string" || !rawValue.trim()) {
    return { success: false as const, error: "Schedule is required" };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawValue);
  } catch {
    return { success: false as const, error: "Invalid schedule format" };
  }

  if (!Array.isArray(parsedJson)) {
    return { success: false as const, error: "Invalid schedule format" };
  }

  const normalized = normalizeScheduleSlots(
    parsedJson as {
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      isEnabled: boolean;
    }[]
  );

  const parsed = scheduleSchema.safeParse(normalized);
  if (!parsed.success) {
    return {
      success: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid schedule",
    };
  }

  return { success: true as const, data: parsed.data };
}

export const attendanceActionSchema = z.object({
  studentId: z.string().min(1),
  action: z.enum(["timeIn", "timeOut"]),
});

export const attendanceResetSchema = z.object({
  studentId: z.string().min(1, "Student is required"),
});

// Clearing everything must be asked for explicitly with `all: true`, so a
// request that merely forgets the record id can never wipe a whole history.
export const attendanceHistoryClearSchema = z.union([
  z.object({
    studentId: z.string().min(1, "Student is required"),
    recordIds: z
      .array(z.string().min(1))
      .min(1, "Select at least one attendance record")
      .max(500),
  }),
  z.object({
    studentId: z.string().min(1, "Student is required"),
    all: z.literal(true),
  }),
  z.object({
    studentId: z.string().min(1, "Student is required"),
    tally: z.enum(["late", "absent"]),
  }),
]);

export const attendanceScanSchema = z.object({
  qrToken: z.string().min(1, "QR code is required"),
});

export const attendanceRecognizeSchema = z.object({
  studentId: z.string().min(1, "Student is required"),
});

export const faceEnrollSchema = z.object({
  studentId: z.string().min(1, "Student is required"),
  descriptor: z
    .array(z.number().finite())
    .length(128, "Face descriptor must have 128 values"),
});

export const faceEnrollBatchSchema = z.object({
  enrollments: z
    .array(faceEnrollSchema)
    .min(1, "At least one enrollment is required"),
});

export const receivedItemSchema = z
  .object({
    itemName: z.string().min(1, "Item name is required").max(200),
    itemType: z.enum(ITEM_TYPES, {
      message: "Item type must be Consumable or Equipment",
    }),
    category: z.enum(ITEM_CATEGORIES, {
      message: "Category is required",
    }),
    inkColor: z.enum(INK_COLORS).optional().or(z.literal("")),
    brand: z.string().max(100).optional().or(z.literal("")),
    model: z.string().max(100).optional().or(z.literal("")),
    color: z.string().max(50).optional().or(z.literal("")),
    serialNumber: z.string().max(100).optional().or(z.literal("")),
    quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
    senderName: z.string().min(1, "Received by is required").max(200),
    senderSource: z.string().min(1, "Sender source is required").max(200),
    receivedByDepartment: z
      .string()
      .min(1, "Department is required")
      .max(200),
    dateReceived: z.string().min(1, "Date received is required"),
    notes: z.string().max(500).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.itemType === "EQUIPMENT") {
      if (data.quantity !== 1) {
        ctx.addIssue({
          code: "custom",
          message: "Equipment must have quantity of 1",
          path: ["quantity"],
        });
      }
      if (!data.serialNumber?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Serial number is required for equipment",
          path: ["serialNumber"],
        });
      }
    }
    if (data.category === "INK" && !data.inkColor) {
      ctx.addIssue({
        code: "custom",
        message: "Ink color is required for ink items",
        path: ["inkColor"],
      });
    }
  });

export type ReceivedItemFormValues = z.infer<typeof receivedItemSchema>;

const inventoryCatalogItemFields = z.object({
  itemName: z.string().min(1, "Item name is required").max(200),
  itemType: z.enum(ITEM_TYPES, {
    message: "Item type must be Consumable or Equipment",
  }),
  category: z.enum(ITEM_CATEGORIES, {
    message: "Category is required",
  }),
  inkColor: z.enum(INK_COLORS).optional().or(z.literal("")),
  brand: z.string().max(100).optional().or(z.literal("")),
  model: z.string().max(100).optional().or(z.literal("")),
  color: z.string().max(50).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export const inventoryCatalogItemSchema = inventoryCatalogItemFields.superRefine(
  (data, ctx) => {
    if (data.category === "INK" && !data.inkColor) {
      ctx.addIssue({
        code: "custom",
        message: "Ink color is required for ink items",
        path: ["inkColor"],
      });
    }
  }
);

export const inventoryCatalogItemUpdateSchema = z.object({
  itemName: z.string().min(1, "Item name is required").max(200).optional(),
  itemType: z.enum(ITEM_TYPES).optional(),
  category: z.enum(ITEM_CATEGORIES).optional(),
  inkColor: z.enum(INK_COLORS).optional().or(z.literal("")),
  brand: z.string().max(100).optional().or(z.literal("")),
  model: z.string().max(100).optional().or(z.literal("")),
  color: z.string().max(50).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
  isActive: z.boolean().optional(),
});

export type InventoryCatalogItemFormValues = z.infer<
  typeof inventoryCatalogItemSchema
>;

export const borrowRecordSchema = z
  .object({
    receivedItemId: z.string().min(1, "Item is required"),
    borrowerName: z.string().min(1, "Borrower name is required").max(200),
    department: z.string().min(1, "Department is required").max(200),
    quantityBorrowed: z.coerce
      .number()
      .int()
      .min(1, "Quantity must be at least 1"),
    dateBorrowed: z.string().min(1, "Borrow date is required"),
    timeBorrowed: z
      .string()
      .regex(/^\d{2}:\d{2}$/, "Invalid time")
      .optional()
      .or(z.literal("")),
    dueDate: z.string().optional().or(z.literal("")),
    signatureConfirmed: z.boolean().optional(),
    notes: z.string().max(500).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.signatureConfirmed === false) {
      ctx.addIssue({
        code: "custom",
        message: "Signature confirmation is required",
        path: ["signatureConfirmed"],
      });
    }
  });

export type BorrowRecordFormValues = z.infer<typeof borrowRecordSchema>;

export const returnBorrowSchema = z.object({
  dateReturned: z.string().min(1, "Return date is required"),
  timeReturned: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Invalid time")
    .optional()
    .or(z.literal("")),
  returnerName: z.string().min(1, "Return by name is required").max(200),
  receivedByName: z.string().min(1, "Received by is required").max(200),
});

export const idErrorRecordSchema = z.object({
  personName: z.string().min(1, "Name is required").max(200),
  course: z.string().min(1, "Course is required").max(100),
  idNumber: z.string().min(1, "ID number is required").max(50),
  datePrintedError: z.string().min(1, "Date is required"),
  status: z.enum(ID_ERROR_STATUSES).default("REPRINT"),
  reason: z.string().min(1, "Reason is required").max(500),
  notes: z.string().max(500).optional().or(z.literal("")),
  studentId: z.string().optional().or(z.literal("")),
});

export type IdErrorRecordFormValues = z.infer<typeof idErrorRecordSchema>;

export const idErrorStatusUpdateSchema = z.object({
  status: z.enum(ID_ERROR_STATUSES),
});

const optionalText = z.string().max(2000).optional().or(z.literal(""));
const optionalDate = z.string().optional().or(z.literal(""));

const maintenanceAttachmentSchema = z.object({
  data: z.string().min(1, "Attachment data is required"),
  mimeType: z.string().min(1, "Attachment type is required"),
  name: z.string().max(200).optional().or(z.literal("")),
});

export const maintenanceRecordSchema = z.object({
  receivedItemId: z.string().optional().or(z.literal("")),
  itemName: z.string().min(1, "Asset/Item is required").max(200),
  equipmentType: z.string().min(1, "Equipment type is required").max(100),
  assetNumber: z.string().min(1, "Asset/Inventory number is required").max(100),
  serialNumber: z.string().max(100).optional().or(z.literal("")),
  problem: z.string().min(1, "Problem/Issue is required").max(500),
  description: optionalText,
  dateReported: z.string().min(1, "Date reported is required"),
  reportedBy: z.string().min(1, "Reported by is required").max(200),
  location: z.string().min(1, "Location is required").max(200),
  priority: z.enum(MAINTENANCE_PRIORITIES, {
    message: "Priority is required",
  }),
  status: z.enum(MAINTENANCE_STATUSES).default("OPEN"),
  assignedTechnician: z.string().max(200).optional().or(z.literal("")),
  diagnosticFindings: optionalText,
  actionTaken: optionalText,
  partsReplaced: optionalText,
  repairCost: z.coerce.number().min(0, "Repair cost cannot be negative").optional().or(z.literal("")),
  dateSentForRepair: optionalDate,
  dateCompleted: optionalDate,
  vendor: z.string().max(200).optional().or(z.literal("")),
  warranty: z.string().max(200).optional().or(z.literal("")),
  remarks: optionalText,
  restoreAssetStatus: z.enum(ASSET_STATUSES).optional(),
  attachment: maintenanceAttachmentSchema.optional().nullable(),
});

export type MaintenanceRecordFormValues = z.infer<typeof maintenanceRecordSchema>;

export const maintenanceRecordUpdateSchema = maintenanceRecordSchema.partial().extend({
  itemName: z.string().min(1, "Asset/Item is required").max(200).optional(),
  equipmentType: z.string().min(1, "Equipment type is required").max(100).optional(),
  assetNumber: z.string().min(1, "Asset/Inventory number is required").max(100).optional(),
  problem: z.string().min(1, "Problem/Issue is required").max(500).optional(),
  dateReported: z.string().min(1, "Date reported is required").optional(),
  reportedBy: z.string().min(1, "Reported by is required").max(200).optional(),
  location: z.string().min(1, "Location is required").max(200).optional(),
});

export const maintenanceStatusUpdateSchema = z.object({
  status: z.enum(MAINTENANCE_STATUSES, {
    message: "Status is required",
  }),
  remarks: optionalText,
  assignedTechnician: z.string().max(200).optional().or(z.literal("")),
  dateCompleted: optionalDate,
  dateSentForRepair: optionalDate,
  restoreAssetStatus: z.enum(ASSET_STATUSES).optional(),
});

export const monitoringEntrySchema = z.object({
  systemId: z.string().min(1),
  status: z.enum(["Up", "With Degradation", "Down"]),
  accountNo: z.string().max(100).optional().or(z.literal("")),
  uptime: z.string().max(100).optional().or(z.literal("")),
  downtime: z.string().max(200).optional().or(z.literal("")),
  restoration: z.string().max(200).optional().or(z.literal("")),
  userExperience: z.string().max(200).optional().or(z.literal("")),
  remarks: z.string().max(500).optional().or(z.literal("")),
});

export const monitoringSaveSchema = z.object({
  date: z.string().min(1, "Date is required"),
  shiftType: z.enum(["IN", "OUT"]).default("IN"),
  entries: z.array(monitoringEntrySchema).min(1),
});

export type MonitoringSaveInput = z.infer<typeof monitoringSaveSchema>;

export const todoSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().max(1000).optional().or(z.literal("")),
  priority: z.enum(TODO_PRIORITIES).default("MEDIUM"),
  dueDate: z.string().optional().or(z.literal("")),
});

export type TodoFormValues = z.infer<typeof todoSchema>;

export const todoUpdateSchema = z.object({
  title: z.string().min(1, "Title is required").max(200).optional(),
  description: z.string().max(1000).optional().or(z.literal("")),
  priority: z.enum(TODO_PRIORITIES).optional(),
  dueDate: z.string().optional().or(z.literal("")).nullable(),
  isDone: z.boolean().optional(),
});

export const CHECK_CADENCES = ["DAILY", "WEEKLY", "MONTHLY"] as const;
export const CHECK_CATEGORIES = ["INK", "TECHNICAL", "OTHER"] as const;
export const CHECK_STATUSES = [
  "PENDING",
  "COMPLETED",
  "ISSUE_FOUND",
  "SKIPPED",
] as const;

const checkTemplateBaseSchema = z.object({
  department: z.string().min(1, "Department is required"),
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().max(1000).optional().or(z.literal("")),
  category: z.enum(CHECK_CATEGORIES).default("OTHER"),
  cadence: z.enum(CHECK_CADENCES).default("WEEKLY"),
  dayOfWeek: z.number().int().min(1).max(7).optional().nullable(),
  dayOfMonth: z.number().int().min(1).max(28).optional().nullable(),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const checkTemplateSchema = checkTemplateBaseSchema.superRefine(
  (data, ctx) => {
    if (data.cadence === "WEEKLY" && !data.dayOfWeek) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Day of week is required for weekly checks",
        path: ["dayOfWeek"],
      });
    }
    if (data.cadence === "MONTHLY" && !data.dayOfMonth) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Day of month is required for monthly checks",
        path: ["dayOfMonth"],
      });
    }
  }
);

export type CheckTemplateFormValues = z.infer<typeof checkTemplateSchema>;

export const checkTemplateUpdateSchema = checkTemplateBaseSchema.partial();

export const checkLogSchema = z.object({
  templateId: z.string().min(1),
  periodStart: z.string().min(1, "Period date is required"),
  status: z.enum(CHECK_STATUSES),
  notes: z.string().max(1000).optional().or(z.literal("")),
  checkedBy: z.string().max(100).optional().or(z.literal("")),
});

export type CheckLogInput = z.infer<typeof checkLogSchema>;

export const adminAccountSchema = z
  .object({
    username: z
      .string()
      .min(3, "Username must be at least 3 characters")
      .max(50),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters")
      .max(100),
    role: z.enum(["ADMIN", "SUPER_ADMIN"]),
    department: z.string().min(1).max(50).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "ADMIN" && !data.department) {
      ctx.addIssue({
        code: "custom",
        message: "Department is required for admin accounts",
        path: ["department"],
      });
    }
    if (data.role === "SUPER_ADMIN" && data.department) {
      ctx.addIssue({
        code: "custom",
        message: "Super admin accounts cannot be assigned to a department",
        path: ["department"],
      });
    }
  });

export const adminAccountUpdateSchema = z
  .object({
    password: z
      .string()
      .min(6, "Password must be at least 6 characters")
      .max(100)
      .optional(),
    role: z.enum(["ADMIN", "SUPER_ADMIN"]).optional(),
    department: z.string().min(1).max(50).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "ADMIN" && data.department === null) {
      ctx.addIssue({
        code: "custom",
        message: "Department is required for admin accounts",
        path: ["department"],
      });
    }
    if (data.role === "SUPER_ADMIN" && data.department) {
      ctx.addIssue({
        code: "custom",
        message: "Super admin accounts cannot be assigned to a department",
        path: ["department"],
      });
    }
  });

const idDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

export const idStockReceiptSchema = z.object({
  itemOptionId: z.string().trim().min(1, "Item type is required"),
  unit: z.enum(ID_RECEIPT_UNITS).optional(),
  descriptionCode: z
    .string()
    .trim()
    .min(1, "Description # is required")
    .max(40, "Description # is too long"),
  packsReceived: z.coerce
    .number()
    .int()
    .min(1, "Enter at least 1")
    .max(500),
  receivedFrom: z.string().trim().min(1, "Received from is required").max(200),
  dateReceived: idDateSchema,
  notes: z.string().max(500).optional().or(z.literal("")),
});

export const idReleaseEntrySchema = z.object({
  personName: z.string().trim().min(1, "Name is required").max(200),
  course: z.string().trim().min(1, "Course is required").max(100),
  idNumber: z.string().trim().min(1, "ID number is required").max(50),
  transactionDate: idDateSchema,
  status: z.enum(ID_RELEASE_STATUSES),
  reason: z.string().trim().min(1, "Category is required").max(200),
  printedBy: z.string().trim().min(1, "Printed by is required").max(200),
  releasedBy: z.string().trim().min(1, "Released by is required").max(200),
  orNumber: z.string().trim().max(30, "OR number is too long").optional().or(z.literal("")),
  amount: z.string().trim().max(12).optional().or(z.literal("")),
  printerUsed: z.string().trim().max(40).optional().or(z.literal("")),
  idCardsUsed: z.coerce
    .number()
    .int()
    .min(0, "ID cards used cannot be negative")
    .max(100, "ID cards used cannot be more than 100 on one record"),
  pvcCardId: z.string().trim().max(120).optional().or(z.literal("")),
  slingsUsed: z.coerce
    .number()
    .int()
    .min(0, "Slings used cannot be negative")
    .max(100, "Slings used cannot be more than 100 on one record"),
  slingKind: z.enum(ID_SLING_KINDS).optional().or(z.literal("")),
  cardKind: z.enum(ID_SLING_KINDS).optional().or(z.literal("")),
  notes: z.string().max(500).optional().or(z.literal("")),
  studentId: z.string().optional().or(z.literal("")),
}).superRefine((data, ctx) => {
  if (data.idCardsUsed > 0 && !data.pvcCardId) {
    ctx.addIssue({
      code: "custom",
      message: "Choose the PVC card box used for this print",
      path: ["pvcCardId"],
    });
  }
  if (data.slingsUsed > 0 && !data.slingKind) {
    ctx.addIssue({
      code: "custom",
      message: "Choose student or employee sling",
      path: ["slingKind"],
    });
  }
  if (data.status === "SLING") {
    if (data.idCardsUsed !== 0) {
      ctx.addIssue({
        code: "custom",
        message: "A sling release cannot use ID cards",
        path: ["idCardsUsed"],
      });
    }
    if (data.slingsUsed < 1) {
      ctx.addIssue({
        code: "custom",
        message: "Enter at least 1 sling",
        path: ["slingsUsed"],
      });
    }
  }
  const allowedCategories =
    data.status === "SLING" ? ID_SLING_RELEASE_CATEGORIES : ID_RELEASE_CATEGORIES;
  if (!(allowedCategories as readonly string[]).includes(data.reason)) {
    ctx.addIssue({
      code: "custom",
      message: "Choose a category",
      path: ["reason"],
    });
  }
  if (data.reason === ID_RELEASE_OTHER_CATEGORY) {
    const other = data.notes?.trim() ?? "";
    if (!other) {
      ctx.addIssue({ code: "custom", message: "Enter the reason", path: ["notes"] });
    } else if (other.length > ID_RELEASE_OTHER_REASON_MAX) {
      ctx.addIssue({ code: "custom", message: "Keep the reason under 200 characters", path: ["notes"] });
    }
  }
  if (idReleaseNeedsPayment(data.status, data.reason)) {
    if (!data.orNumber?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "OR number is required",
        path: ["orNumber"],
      });
    }
    const amount = Number(data.amount);
    if (data.amount == null || data.amount === "" || !Number.isFinite(amount) || amount < 0) {
      ctx.addIssue({
        code: "custom",
        message: "Amount is required",
        path: ["amount"],
      });
    }
  } else if (
    idReleaseTakesPayment(data.status, data.reason) &&
    data.amount != null &&
    data.amount !== ""
  ) {
    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      ctx.addIssue({ code: "custom", message: "Enter a valid amount", path: ["amount"] });
    }
  }
  if (data.status !== "SLING" && !(ID_PRINTERS as readonly string[]).includes(data.printerUsed ?? "")) {
    ctx.addIssue({
      code: "custom",
      message: "Choose the printer used",
      path: ["printerUsed"],
    });
  }
});

// Full edit of a card release by the super admin. Stock fields (cards, slings,
// PVC box) are not editable here: changing them means removing the record.
export const idReleaseEditSchema = z
  .object({
    personName: z.string().trim().min(1, "Name is required").max(200),
    course: z.string().trim().min(1, "Course is required").max(100),
    idNumber: z.string().trim().min(1, "ID number is required").max(50),
    transactionDate: idDateSchema,
    status: z.enum(ID_CARD_RELEASE_STATUSES),
    reason: z.enum(ID_RELEASE_CATEGORIES, { message: "Choose a category" }),
    otherReason: z.string().trim().max(ID_RELEASE_OTHER_REASON_MAX, "Keep the reason under 200 characters").optional().default(""),
    printedBy: z.string().trim().min(1, "Printed by is required").max(200),
    releasedBy: z.string().trim().min(1, "Released by is required").max(200),
    orNumber: z.string().trim().max(30, "OR number is too long").optional().default(""),
    amount: z.string().trim().max(12).optional().default(""),
    printerUsed: z.enum(ID_PRINTERS, { message: "Choose the printer used" }),
    cardKind: z.enum(ID_SLING_KINDS).optional().default("STUDENT"),
  })
  .superRefine((data, ctx) => {
    if (Number.isNaN(new Date(`${data.transactionDate}T00:00:00Z`).getTime())) {
      ctx.addIssue({ code: "custom", message: "Use a valid date", path: ["transactionDate"] });
    }
    if (data.reason === ID_RELEASE_OTHER_CATEGORY && !data.otherReason) {
      ctx.addIssue({ code: "custom", message: "Enter the reason", path: ["otherReason"] });
    }
    if (idReleaseNeedsPayment(data.status, data.reason)) {
      if (!data.orNumber) {
        ctx.addIssue({ code: "custom", message: "OR number is required", path: ["orNumber"] });
      }
      const amount = Number(data.amount);
      if (data.amount === "" || !Number.isFinite(amount) || amount < 0) {
        ctx.addIssue({ code: "custom", message: "Amount is required", path: ["amount"] });
      }
    } else if (idReleaseTakesPayment(data.status, data.reason) && data.amount !== "") {
      const amount = Number(data.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount", path: ["amount"] });
      }
    }
  });

// Full edit of a sling release by the super admin. The sling count and kind
// are stock fields and are not editable here.
export const idSlingReleaseEditSchema = z
  .object({
    status: z.literal("SLING"),
    personName: z.string().trim().min(1, "Name is required").max(200),
    course: z.string().trim().min(1, "Course is required").max(100),
    idNumber: z.string().trim().min(1, "ID number is required").max(50),
    transactionDate: idDateSchema,
    reason: z.enum(ID_SLING_RELEASE_CATEGORIES, { message: "Choose a category" }),
    otherReason: z.string().trim().max(ID_RELEASE_OTHER_REASON_MAX, "Keep the reason under 200 characters").optional().default(""),
    releasedBy: z.string().trim().min(1, "Released by is required").max(200),
    orNumber: z.string().trim().max(30, "OR number is too long").optional().default(""),
    amount: z.string().trim().max(12).optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (Number.isNaN(new Date(`${data.transactionDate}T00:00:00Z`).getTime())) {
      ctx.addIssue({ code: "custom", message: "Use a valid date", path: ["transactionDate"] });
    }
    if (data.reason === ID_RELEASE_OTHER_CATEGORY && !data.otherReason) {
      ctx.addIssue({ code: "custom", message: "Enter the reason", path: ["otherReason"] });
    }
    if (slingReleaseNeedsPayment(data.reason)) {
      if (!data.orNumber) {
        ctx.addIssue({ code: "custom", message: "OR number is required", path: ["orNumber"] });
      }
      const amount = Number(data.amount);
      if (data.amount === "" || !Number.isFinite(amount) || amount < 0) {
        ctx.addIssue({ code: "custom", message: "Amount is required", path: ["amount"] });
      }
    } else if (data.reason !== "NEW" && data.amount !== "") {
      const amount = Number(data.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        ctx.addIssue({ code: "custom", message: "Enter a valid amount", path: ["amount"] });
      }
    }
  });

export const idReleaseReasonSchema = z.object({
  reason: z.string().trim().min(1, "Reason is required").max(200),
  otherReason: z.string().trim().max(200, "Keep the reason under 200 characters").optional(),
});

export const idBadPrintSchema = z.object({
  personName: z.string().trim().min(1, "Name is required").max(200),
  course: z.string().trim().min(1, "Course is required").max(100),
  idNumber: z.string().trim().min(1, "ID number is required").max(50),
  datePrinted: idDateSchema,
  status: z.enum(ID_BAD_PRINT_STATUSES).default("REPRINT"),
  reason: z.enum(ID_BAD_PRINT_REASON_PRESETS, { message: "Choose a bad printing category" }),
  quantity: z.coerce
    .number()
    .int()
    .min(1, "Enter the number of physical cards wasted")
    .max(100, "Wasted quantity cannot be more than 100 on one record"),
  notes: z.string().max(500).optional().or(z.literal("")),
  studentId: z.string().optional().or(z.literal("")),
});

export const idSurrenderSchema = z
  .object({
    personType: z.enum(ID_SURRENDER_PERSON_TYPES).default("STUDENT"),
    personName: z.string().trim().min(1, "Name is required").max(200),
    course: z.string().trim().min(1, "Course is required").max(100),
    yearLevel: z.string().trim().max(50).optional().or(z.literal("")),
    idNumber: z.string().trim().min(1, "ID number is required").max(50),
    surrenderDate: idDateSchema,
    reason: z.string().trim().min(1, "Reason is required").max(200),
    idCardsReturned: z.coerce
      .number()
      .int()
      .min(0, "ID cards returned cannot be negative")
      .max(5, "ID cards returned cannot be more than 5 on one record"),
    slingsReturned: z.coerce
      .number()
      .int()
      .min(0, "Slings returned cannot be negative")
      .max(5, "Slings returned cannot be more than 5 on one record"),
    receivedBy: z.string().trim().min(1, "Received by is required").max(200),
    notes: z.string().max(500).optional().or(z.literal("")),
    studentId: z.string().optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.idCardsReturned < 1 && data.slingsReturned < 1) {
      ctx.addIssue({
        code: "custom",
        message: "Record the ID card, the sling, or both",
        path: ["idCardsReturned"],
      });
    }
  });

export const idBadPrintStatusSchema = z.object({
  status: z.enum(ID_BAD_PRINT_STATUSES),
});

export const idMaintenanceSettingsSchema = z.object({
  cardsPerBox: z.coerce.number().int().min(1).max(1000),
  slingsPerBundle: z.coerce.number().int().min(1).max(1000),
  lowIdCardThreshold: z.coerce.number().int().min(0).max(100000),
  lowSlingThreshold: z.coerce.number().int().min(0).max(100000),
});

export const idItemTypeSchema = z.object({
  name: z.string().trim().min(1, "Item type name is required").max(120, "Item type name is too long"),
  category: z.enum(ID_STOCK_CATEGORIES),
});

export const idItemTypeUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Item type name is required")
    .max(120, "Item type name is too long")
    .optional(),
  category: z.enum(ID_STOCK_CATEGORIES).optional(),
  active: z.boolean().optional(),
});

export const inkOfficeSettingsSchema = z.object({
  lowStockAtMost: z.coerce.number().int().min(0).max(100000),
});

export const inkModelSchema = z.object({
  name: z.string().trim().min(1, "Ink model name is required").max(80, "Ink model name is too long"),
  inkColor: z.enum(INK_COLORS),
});

export const inkModelUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Ink model name is required")
    .max(80, "Ink model name is too long")
    .optional(),
  inkColor: z.enum(INK_COLORS).optional(),
  active: z.boolean().optional(),
});

export const inventoryDepartmentSchema = z.object({
  name: z.string().trim().min(1, "Department name is required").max(80, "Department name is too long"),
});

export const inventoryDepartmentUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Department name is required")
    .max(80, "Department name is too long")
    .optional(),
  active: z.boolean().optional(),
});

const computerText = (max: number) => z.string().trim().max(max, "That value is too long").optional().default("");
const computerDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
  .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()), "Enter a valid date")
  .or(z.literal(""))
  .optional()
  .default("");

export const computerSchema = z.object({
  assetTag: z.string().trim().min(1, "Asset tag is required").max(60, "Asset tag is too long"),
  locationId: z.string().trim().min(1, "Choose a location"),
  seatLabel: computerText(80),
  assignedTo: computerText(120),
  brand: computerText(80),
  model: computerText(120),
  serialNumber: computerText(120),
  processor: computerText(120),
  ram: computerText(60),
  storage: computerText(80),
  operatingSystem: computerText(80),
  monitor: computerText(120),
  status: z.enum(COMPUTER_STATUSES).default("WORKING"),
  issue: computerText(300),
  dateAcquired: computerDate,
  warrantyEnd: computerDate,
  notes: computerText(1000),
});

export const computerTicketSchema = z.object({
  problem: z.string().trim().min(1, "Describe the problem").max(500, "Keep the problem under 500 characters"),
  priority: z.enum(MAINTENANCE_PRIORITIES).default("MEDIUM"),
});

export const computerLocationSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  group: z.enum(COMPUTER_GROUPS),
});

export const computerLocationUpdateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long").optional(),
  active: z.boolean().optional(),
});
