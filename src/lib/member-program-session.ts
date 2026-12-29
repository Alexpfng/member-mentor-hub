import { planningWeekBoundsForPublishedWeek, normalizeWeekStartsOn } from "@/lib/planning-weeks";
import { localDateISO } from "@/lib/local-date";

export function getProgramSessionDayNumber(dayIndex: number) {
  return dayIndex + 1;
}

type ProgramWeek = { days?: Array<{ type?: string | null } | null> | null } | null;
type ProgramSession = {
  id: string;
  program_id: string | null;
  week_number: number | null;
  day_number: number | null;
  status: string;
  date: string | null;
  started_at: string | null;
  ended_at: string | null;
};

export function mapCurrentProgramSessions(
  sessions: ProgramSession[],
  weeks: ProgramWeek[],
  activeProgramId: string | null | undefined,
  assignmentStartDate: string | null | undefined,
  weekStartsOn?: number | null,
  publishedWeekStartDates?: Record<number, string | null | undefined>,
) {
  const mapped: Record<string, { id: string; status: string }> = {};
  if (!activeProgramId) return mapped;

  const activeSession = sessions
    .filter(
      (session) =>
        (session.program_id === activeProgramId || session.program_id == null) &&
        session.status === "in_progress" &&
        session.started_at,
    )
    .sort((a, b) => (b.started_at ?? "").localeCompare(a.started_at ?? ""))[0];

  for (const session of [...sessions].sort((a, b) =>
    (a.started_at ?? a.date ?? "").localeCompare(b.started_at ?? b.date ?? ""),
  )) {
    const sessionDate =
      session.status === "completed" && session.ended_at
        ? localDateISO(new Date(session.ended_at))
        : session.date;
    const storedWeek = session.week_number == null ? null : weeks[session.week_number - 1];
    const storedBounds =
      session.week_number == null
        ? null
        : planningWeekBoundsForPublishedWeek(
            assignmentStartDate,
            session.week_number,
            publishedWeekStartDates?.[session.week_number],
            { weekStartsOn: normalizeWeekStartsOn(weekStartsOn) },
          );
    const dateWeekNumber = sessionDate
      ? weeks.findIndex((_, index) => {
          const weekNumber = index + 1;
          const bounds = planningWeekBoundsForPublishedWeek(
            assignmentStartDate,
            weekNumber,
            publishedWeekStartDates?.[weekNumber],
            { weekStartsOn: normalizeWeekStartsOn(weekStartsOn) },
          );
          return sessionDate >= bounds.weekStart && sessionDate <= bounds.weekEnd;
        }) + 1
      : 0;
    const storedWeekContainsSession =
      storedWeek != null &&
      storedBounds != null &&
      sessionDate != null &&
      sessionDate >= storedBounds.weekStart &&
      sessionDate <= storedBounds.weekEnd;
    // The session's actual calendar week wins when an out-of-date plan left its
    // stored week behind. Explicit catch-up sessions are already stored against
    // their target week and continue to match their planned date.
    const weekNumber =
      storedWeekContainsSession || dateWeekNumber === 0 ? session.week_number : dateWeekNumber;
    const week = weekNumber == null ? storedWeek : weeks[weekNumber - 1];
    const day = session.day_number == null ? null : week?.days?.[session.day_number - 1];
    if (
      (session.program_id != null && session.program_id !== activeProgramId) ||
      !week ||
      !day ||
      day.type === "Repos" ||
      !sessionDate ||
      (assignmentStartDate && sessionDate < assignmentStartDate.slice(0, 10)) ||
      session.status !== "completed" ||
      !session.started_at ||
      !session.ended_at
    ) {
      continue;
    }

    if (weekNumber == null || weekNumber < 1) continue;
    const key = `${weekNumber}-${session.day_number}`;
    mapped[key] = { id: session.id, status: session.status };
  }

  if (activeSession) {
    const week = activeSession.week_number == null ? null : weeks[activeSession.week_number - 1];
    const day =
      activeSession.day_number == null ? null : week?.days?.[activeSession.day_number - 1];
    if (week && day && day.type !== "Repos") {
      mapped[`${activeSession.week_number}-${activeSession.day_number}`] = {
        id: activeSession.id,
        status: activeSession.status,
      };
    }
  }

  return mapped;
}
