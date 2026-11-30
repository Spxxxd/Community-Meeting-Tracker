import { differenceInCalendarDays, format, formatDistanceToNowStrict, parseISO } from "date-fns";

// "14 Oct 2026, 06:30 PM" — international-readable per design guidelines.
export function fmtDateTime(iso: string): string {
  try {
    return format(parseISO(iso), "d MMM yyyy, hh:mm a");
  } catch {
    return iso;
  }
}

// "14 Oct 2026" for YYYY-MM-DD due dates (parseISO keeps them out of UTC shifting).
export function fmtDate(d: string): string {
  try {
    return format(parseISO(d), "d MMM yyyy");
  } catch {
    return d;
  }
}

export function dueMeta(due: string): { label: string; tone: "danger" | "warning" | "muted" } {
  try {
    const days = differenceInCalendarDays(parseISO(due), new Date());
    if (days < 0) return { label: `${Math.abs(days)}d overdue`, tone: "danger" };
    if (days === 0) return { label: "due today", tone: "warning" };
    if (days <= 7) return { label: `due in ${days}d`, tone: "warning" };
    return { label: `due in ${days}d`, tone: "muted" };
  } catch {
    return { label: due, tone: "muted" };
  }
}

export function relativeWhen(iso: string): string {
  try {
    return formatDistanceToNowStrict(parseISO(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

export function initials(name: string, email: string): string {
  const n = name.trim() || email.split("@")[0] || "?";
  return n
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
