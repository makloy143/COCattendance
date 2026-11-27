import { IdSlingReleaseForm } from "@/components/id-sling-release-form";
import { IdSlingReleaseTable } from "@/components/id-sling-release-table";
import { getSession, isSuperAdmin } from "@/lib/auth";
import { requireInventorySession } from "@/lib/inventory-auth";
import { getIdPeriodActivity, getIdStockView, listIdReleases } from "@/lib/id-maintenance-data";
import { parseIdPeriod, toIdReleaseRow } from "@/lib/id-maintenance";

export const dynamic = "force-dynamic";

export default async function SlingReleasePage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  await requireInventorySession();
  const params = await searchParams;
  const period = parseIdPeriod(params.period);
  const [activity, releases, stock] = await Promise.all([
    getIdPeriodActivity(period),
    listIdReleases(period, { slingsOnly: true }),
    getIdStockView(),
  ]);

  const rows = releases.map((record) => toIdReleaseRow(record));
  // Editing a whole record is reserved for the attendance portal's super admin.
  const canEdit = isSuperAdmin(await getSession());

  return (
    <div className="space-y-5 sm:space-y-6">
      <IdSlingReleaseForm
        studentRemaining={stock.studentSlingsRemaining}
        employeeRemaining={stock.employeeSlingsRemaining}
      />
      <IdSlingReleaseTable
        rows={rows}
        slingsUsed={activity.slingsUsed}
        canEdit={canEdit}
        truncated={rows.length >= 300}
      />
    </div>
  );
}
