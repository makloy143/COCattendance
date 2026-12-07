"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ID_CARD_RELEASE_STATUSES,
  ID_PRINTERS,
  ID_RELEASE_CATEGORIES,
  ID_RELEASE_OTHER_CATEGORY,
  idReleaseNeedsPayment,
  idReleaseTakesPayment,
  slingReleaseNeedsPayment,
  ID_RELEASE_OTHER_REASON_MAX,
  ID_RELEASE_STATUS_LABELS,
  ID_SLING_KIND_LABELS,
  ID_SLING_KINDS,
  ID_SLING_RELEASE_CATEGORIES,
  type IdReleaseRow,
} from "@/lib/id-maintenance";

const SELECT_CLASS = "h-9 w-full rounded-md border bg-white px-2 text-sm";

function initialForm(row: IdReleaseRow) {
  return {
    personName: row.personName,
    course: row.course,
    idNumber: row.idNumber,
    transactionDate: row.dateInput,
    status: row.status === "REPRINT" ? "REPRINT" : "NEW_ID",
    reason: row.reason,
    otherReason: row.otherReason,
    printedBy: row.printedBy,
    releasedBy: row.releasedBy,
    orNumber: row.orNumber,
    amount: row.amountInput,
    printerUsed: row.printerUsed || ID_PRINTERS[0],
    cardKind: row.cardKind ?? "STUDENT",
  };
}

export function IdReleaseEditButton({ row }: { row: IdReleaseRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => initialForm(row));
  const [saving, setSaving] = useState(false);
  const needsPayment = idReleaseNeedsPayment(form.status, form.reason);
  const takesPayment = idReleaseTakesPayment(form.status, form.reason);
  const isOther = form.reason === ID_RELEASE_OTHER_CATEGORY;

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`/api/inventory/id/releases/${row.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.error ?? "Couldn't save the record. Try again.");
        return;
      }
      toast.success("Release record updated");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Couldn't save the record. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const text = (id: keyof typeof form, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`edit-${row.id}-${id}`}>{label}</Label>
      <Input
        id={`edit-${row.id}-${id}`}
        value={form[id]}
        onChange={(event) => set(id, event.target.value)}
        required
        {...props}
      />
    </div>
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="cursor-pointer"
        onClick={() => {
          setForm(initialForm(row));
          setOpen(true);
        }}
      >
        Edit record
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <form onSubmit={save} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Edit release record</DialogTitle>
              <DialogDescription>
                Cards and slings used can&apos;t be changed here. To change them, remove the record
                and enter it again.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              {text("personName", "Name", { maxLength: 200 })}
              {text("course", "Course", { maxLength: 100 })}
              {text("idNumber", "ID #", { maxLength: 50 })}
              {text("transactionDate", "Date", { type: "date" })}
              <div className="space-y-1.5">
                <Label htmlFor={`edit-${row.id}-status`}>Status</Label>
                <select
                  id={`edit-${row.id}-status`}
                  value={form.status}
                  onChange={(event) => set("status", event.target.value)}
                  className={SELECT_CLASS}
                >
                  {ID_CARD_RELEASE_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {ID_RELEASE_STATUS_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`edit-${row.id}-reason`}>Category</Label>
                <select
                  id={`edit-${row.id}-reason`}
                  value={form.reason}
                  onChange={(event) => set("reason", event.target.value)}
                  className={SELECT_CLASS}
                >
                  {(ID_RELEASE_CATEGORIES as readonly string[]).includes(form.reason) ? null : (
                    <option value={form.reason}>{form.reason}</option>
                  )}
                  {ID_RELEASE_CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              {isOther
                ? text("otherReason", "Reason", { maxLength: ID_RELEASE_OTHER_REASON_MAX })
                : null}
              {takesPayment ? text("orNumber", needsPayment ? "OR" : "OR (optional)", { inputMode: "numeric", maxLength: 30, required: needsPayment }) : null}
              {takesPayment ? text("amount", needsPayment ? "Amount" : "Amount (optional)", { inputMode: "decimal", maxLength: 12, required: needsPayment }) : null}
              <div className="space-y-1.5">
                <Label htmlFor={`edit-${row.id}-printer`}>Printer</Label>
                <select
                  id={`edit-${row.id}-printer`}
                  value={form.printerUsed}
                  onChange={(event) => set("printerUsed", event.target.value)}
                  className={SELECT_CLASS}
                >
                  {ID_PRINTERS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              {row.idCardsUsed > 0 ? (
                <div className="space-y-1.5">
                  <Label htmlFor={`edit-${row.id}-cardKind`}>ID card for</Label>
                  <select
                    id={`edit-${row.id}-cardKind`}
                    value={form.cardKind}
                    onChange={(event) => set("cardKind", event.target.value)}
                    className={SELECT_CLASS}
                  >
                    {ID_SLING_KINDS.map((value) => (
                      <option key={value} value={value}>
                        {ID_SLING_KIND_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {text("printedBy", "Printed by", { maxLength: 200 })}
              {text("releasedBy", "Released by", { maxLength: 200 })}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function initialSlingForm(row: IdReleaseRow) {
  return {
    status: "SLING",
    personName: row.personName,
    course: row.course,
    idNumber: row.idNumber,
    transactionDate: row.dateInput,
    reason: row.reason,
    otherReason: row.otherReason,
    releasedBy: row.releasedBy || row.printedBy,
    orNumber: row.orNumber,
    amount: row.amountInput,
  };
}

export function IdSlingReleaseEditButton({ row }: { row: IdReleaseRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => initialSlingForm(row));
  const [saving, setSaving] = useState(false);
  const needsPayment = slingReleaseNeedsPayment(form.reason);
  const takesPayment = form.reason !== "NEW";
  const isOther = form.reason === ID_RELEASE_OTHER_CATEGORY;

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`/api/inventory/id/releases/${row.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.error ?? "Couldn't save the record. Try again.");
        return;
      }
      toast.success("Sling release updated");
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Couldn't save the record. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const text = (id: keyof typeof form, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`sling-edit-${row.id}-${id}`}>{label}</Label>
      <Input
        id={`sling-edit-${row.id}-${id}`}
        value={form[id]}
        onChange={(event) => set(id, event.target.value)}
        required
        {...props}
      />
    </div>
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="cursor-pointer"
        onClick={() => {
          setForm(initialSlingForm(row));
          setOpen(true);
        }}
      >
        Edit record
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <form onSubmit={save} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Edit sling release</DialogTitle>
              <DialogDescription>
                The number of slings and who they are for can&apos;t be changed here. To change
                them, remove the record and enter it again.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              {text("personName", "Name", { maxLength: 200 })}
              {text("course", "Course", { maxLength: 100 })}
              {text("idNumber", "ID #", { maxLength: 50 })}
              {text("transactionDate", "Date", { type: "date" })}
              <div className="space-y-1.5">
                <Label htmlFor={`sling-edit-${row.id}-reason`}>Category</Label>
                <select
                  id={`sling-edit-${row.id}-reason`}
                  value={form.reason}
                  onChange={(event) => set("reason", event.target.value)}
                  className={SELECT_CLASS}
                >
                  {(ID_SLING_RELEASE_CATEGORIES as readonly string[]).includes(form.reason) ? null : (
                    <option value={form.reason}>{form.reason}</option>
                  )}
                  {ID_SLING_RELEASE_CATEGORIES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
              {isOther
                ? text("otherReason", "Reason", { maxLength: ID_RELEASE_OTHER_REASON_MAX })
                : null}
              {takesPayment ? text("orNumber", needsPayment ? "OR" : "OR (optional)", { inputMode: "numeric", maxLength: 30, required: needsPayment }) : null}
              {takesPayment ? text("amount", needsPayment ? "Amount" : "Amount (optional)", { inputMode: "decimal", maxLength: 12, required: needsPayment }) : null}
              {text("releasedBy", "Released by", { maxLength: 200 })}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
