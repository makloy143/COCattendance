import { formatTime } from "@/lib/date-utils";

type TimeValue = Date | string | null | undefined;

/**
 * A day's time in (or time out): the first session, with the second session
 * on its own line when the student used it.
 */
export function AttendanceTimeStack({
  first,
  second,
}: {
  first: TimeValue;
  second: TimeValue;
}) {
  return (
    <span className="flex flex-col">
      <span>{formatTime(first)}</span>
      {second ? <span>{formatTime(second)}</span> : null}
    </span>
  );
}
