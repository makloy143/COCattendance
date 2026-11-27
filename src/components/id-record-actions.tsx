"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  ID_BAD_PRINT_STATUSES,
  ID_BAD_PRINT_STATUS_LABELS,
  ID_RELEASE_CATEGORIES,
  ID_RELEASE_OTHER_CATEGORY,
  ID_RELEASE_OTHER_REASON_MAX,
  idReleaseReasonLabel,
  type IdBadPrintStatus,
} from "@/lib/id-maintenance";

async function readError(response: Response, fallback: string) {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? fallback;
  } catch {
    return fallback;
  }
}

export function IdRemoveButton({
  endpoint,
  confirmMessage,
}: {
  endpoint: string;
  confirmMessage: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    if (!window.confirm(confirmMessage)) return;
    setLoading(true);
    try {
      const response = await fetch(endpoint, { method: "DELETE" });
      if (!response.ok) {
        toast.error(await readError(response, "Could not remove this record"));
        return;
      }
      toast.success("Record removed");
      router.refresh();
    } catch {
      toast.error("Could not remove this record");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="cursor-pointer"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void handleClick();
      }}
      disabled={loading}
    >
      {loading ? "Removing..." : "Remove"}
    </Button>
  );
}

export function IdReleaseReasonEditor({
  id,
  reason,
  otherReason = "",
  options = ID_RELEASE_CATEGORIES,
}: {
  id: string;
  reason: string;
  otherReason?: string;
  options?: readonly string[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(reason);
  const [other, setOther] = useState(otherReason);
  const [loading, setLoading] = useState(false);
  const isOther = value === ID_RELEASE_OTHER_CATEGORY;

  async function handleSave() {
    const next = value.trim();
    if (!next) {
      toast.error("Reason is required");
      return;
    }
    if (isOther && !other.trim()) {
      toast.error("Enter the reason for Others");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/inventory/id/releases/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: next, otherReason: isOther ? other.trim() : "" }),
      });
      if (!response.ok) {
        toast.error(await readError(response, "Could not update the reason"));
        return;
      }
      toast.success("Reason updated");
      setEditing(false);
      router.refresh();
    } catch {
      toast.error("Could not update the reason");
    } finally {
      setLoading(false);
    }
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <span>{idReleaseReasonLabel(reason, otherReason)}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="cursor-pointer"
          onClick={() => {
            setValue(reason);
            setOther(otherReason);
            setEditing(true);
          }}
        >
          Edit
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-w-56 flex-wrap items-center gap-2">
      <select
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-label="Category"
        className="h-8 min-w-40 rounded-md border bg-white px-2 text-sm"
      >
        {(options as readonly string[]).includes(value) ? null : (
          <option value={value}>{value}</option>
        )}
        {options.map((preset) => (
          <option key={preset} value={preset}>
            {preset}
          </option>
        ))}
      </select>
      {isOther ? (
        <input
          value={other}
          onChange={(event) => setOther(event.target.value)}
          aria-label="Reason"
          placeholder="Reason"
          maxLength={ID_RELEASE_OTHER_REASON_MAX}
          className="h-8 min-w-40 rounded-md border bg-white px-2 text-sm"
        />
      ) : null}
      <Button type="button" size="sm" className="cursor-pointer" onClick={() => void handleSave()} disabled={loading}>
        {loading ? "Saving..." : "Save"}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="cursor-pointer"
        onClick={() => {
          setValue(reason);
          setEditing(false);
        }}
        disabled={loading}
      >
        Cancel
      </Button>
    </div>
  );
}

export function IdBadPrintStatusSelect({
  id,
  status,
}: {
  id: string;
  status: IdBadPrintStatus;
}) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [loading, setLoading] = useState(false);

  async function handleChange(next: string) {
    if (next !== "REPRINT" && next !== "RESOLVED" && next !== "CANCELLED") return;
    if (
      next === "CANCELLED" &&
      !window.confirm("Cancelling returns these wasted cards to stock. Continue?")
    ) {
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/inventory/id/bad-prints/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) {
        toast.error(await readError(response, "Could not update status"));
        return;
      }
      setValue(next);
      toast.success("Status updated");
      router.refresh();
    } catch {
      toast.error("Could not update status");
    } finally {
      setLoading(false);
    }
  }

  return (
    <select
      aria-label="Bad printing status"
      value={value}
      disabled={loading}
      onChange={(event) => handleChange(event.target.value)}
      className="h-8 rounded-md border bg-white px-2 text-xs"
    >
      {ID_BAD_PRINT_STATUSES.map((item) => (
        <option key={item} value={item}>
          {ID_BAD_PRINT_STATUS_LABELS[item]}
        </option>
      ))}
    </select>
  );
}
