import { IdReleaseReasonEditor, IdRemoveButton } from "@/components/id-record-actions";
import { IdReleaseEditButton } from "@/components/id-release-edit-dialog";
import { IdStatusBadge } from "@/components/id-status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatCount,
  ID_RELEASE_CATEGORIES,
  ID_SLING_KIND_LABELS,
  ID_SLING_RELEASE_CATEGORIES,
  type IdReleaseRow,
  idReleaseReasonLabel,
} from "@/lib/id-maintenance";

export function IdReleaseTable({
  rows,
  cardsUsed,
  slingsUsed,
  showActions = false,
  canEdit = false,
  truncated = false,
}: {
  rows: IdReleaseRow[];
  cardsUsed: number;
  slingsUsed: number;
  showActions?: boolean;
  canEdit?: boolean;
  truncated?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <h2 className="text-base font-semibold">ID Release & Sling Usage Log</h2>
        <div className="flex flex-wrap gap-4 text-sm text-slate-600">
          <span>
            ID cards used:{" "}
            <strong className="text-slate-900 tabular-nums">{formatCount(cardsUsed)}</strong>
          </span>
          <span>
            Slings used:{" "}
            <strong className="text-slate-900 tabular-nums">{formatCount(slingsUsed)}</strong>
          </span>
        </div>
      </div>
      <Table className="min-w-[56rem]">
        <TableHeader className="bg-[#f8efc3] [&_tr]:border-[#ead98a]">
          <TableRow className="hover:bg-transparent">
            {[
              "Name",
              "Course",
              "ID #",
              "Date",
              "Status",
              "Category",
              "OR",
              "Amount",
              "Printer",
              "Printed by",
              "Released by",
              "PVC card",
              "ID Card Used",
              "Sling Used",
            ].map((heading) => (
              <TableHead
                key={heading}
                className="text-xs font-semibold tracking-wide text-slate-800 uppercase"
              >
                {heading}
              </TableHead>
            ))}
            {showActions ? (
              <TableHead className="sticky right-0 z-10 bg-[#f8efc3] text-xs font-semibold tracking-wide text-slate-800 uppercase">
                Actions
              </TableHead>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={showActions ? 16 : 15}
                className="py-8 text-center text-sm text-slate-500"
              >
                No ID releases for this period.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium">{row.personName}</TableCell>
                <TableCell>{row.course}</TableCell>
                <TableCell className="tabular-nums">{row.idNumber}</TableCell>
                <TableCell className="tabular-nums">{row.dateLabel}</TableCell>
                <TableCell>
                  <IdStatusBadge status={row.status} />
                </TableCell>
                <TableCell>
                  {showActions && canEdit ? (
                    <IdReleaseReasonEditor
                      id={row.id}
                      reason={row.reason}
                      otherReason={row.otherReason}
                      options={row.status === "SLING" ? ID_SLING_RELEASE_CATEGORIES : ID_RELEASE_CATEGORIES}
                    />
                  ) : (
                    idReleaseReasonLabel(row.reason, row.otherReason)
                  )}
                </TableCell>
                <TableCell className="tabular-nums">{row.orNumber || "—"}</TableCell>
                <TableCell className="tabular-nums">{row.amountLabel || "—"}</TableCell>
                <TableCell>{row.printerUsed || "—"}</TableCell>
                <TableCell>{row.printedBy}</TableCell>
                <TableCell>{row.releasedBy || "—"}</TableCell>
                <TableCell>
                  {row.pvcCardName
                    ? `${row.pvcCardName}${row.pvcCardEnded ? " · ended" : ""}`
                    : "—"}
                </TableCell>
                <TableCell className="tabular-nums">
                  {row.idCardsUsed}
                  {row.idCardsUsed > 0 && row.cardKind
                    ? ` ${ID_SLING_KIND_LABELS[row.cardKind].toLowerCase()}`
                    : ""}
                </TableCell>
                <TableCell className="tabular-nums">
                  {row.slingsUsed}
                  {row.slingsUsed > 0 && row.slingKind
                    ? ` ${ID_SLING_KIND_LABELS[row.slingKind].toLowerCase()}`
                    : ""}
                </TableCell>
                {showActions ? (
                  <TableCell className="sticky right-0 z-10 bg-white">
                    <div className="flex items-center gap-2">
                    {canEdit && row.status !== "SLING" ? <IdReleaseEditButton row={row} /> : null}
                    <IdRemoveButton
                      endpoint={`/api/inventory/id/releases/${row.id}`}
                      confirmMessage="Remove this release and return the cards and slings it used to stock?"
                    />
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      {truncated ? (
        <p className="border-t px-4 py-2 text-xs text-slate-500">
          Showing the latest {rows.length} records in this period.
        </p>
      ) : null}
    </section>
  );
}
