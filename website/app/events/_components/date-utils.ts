import {
  addDays,
  endOfMonth,
  format,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import type { EventListItem } from "@/utils/api/events";

export const WEEK_OPTS = { weekStartsOn: 1 as const };
export const KEY_FMT = "yyyy-MM-dd";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_PART = /^(\d{4})-(\d{2})-(\d{2})/;

function parseLocalDate(value: string): Date | null {
  const match = DATE_PART.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

/**
 * Parse an API date. All-day events are calendar dates, not instants:
 * always take their YYYY-MM-DD wall date so a timezone offset attached
 * to the payload can never move the event into an adjacent day/month.
 * Date-only strings follow the same local-midnight rule.
 */
export function parseEventDate(
  value?: string | null,
  allDay = false,
): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (allDay || DATE_ONLY.test(trimmed)) {
    const local = parseLocalDate(trimmed);
    if (local) return local;
  }
  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
}

export function dateKey(d: Date): string {
  return format(d, KEY_FMT);
}

/** 6×7 month grid, always 42 cells so the height never jumps. */
export function monthGrid(month: Date): Date[] {
  const start = startOfWeek(startOfMonth(month), WEEK_OPTS);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function weekGrid(anchor: Date): Date[] {
  const start = startOfWeek(anchor, WEEK_OPTS);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Multi-day events are expanded onto every date in their range. An event
 * with no `end_at` sits on its `start_at` day only. Events with no
 * `start_at` at all are dropped - they cannot be placed on a grid.
 */
export function indexByDay(events: EventListItem[]): Map<string, EventListItem[]> {
  const map = new Map<string, EventListItem[]>();
  for (const ev of events) {
    const startDate = parseEventDate(ev.start_at, ev.is_all_day);
    if (!startDate) continue;
    const start = startOfDay(startDate);
    const endDate = parseEventDate(ev.end_at, ev.is_all_day);
    // `end_at` is the last visible day, so a multi-day event is painted
    // on every day from start to end inclusive. Malformed ranges still
    // land on the start day instead of disappearing.
    const end = endDate && endDate >= start ? startOfDay(endDate) : start;
    let cursor = start;
    let safety = 0;
    while (cursor <= end && safety < 400) {
      const key = format(cursor, KEY_FMT);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
      cursor = addDays(cursor, 1);
      safety++;
    }
  }
  return map;
}

export function monthBounds(events: EventListItem[]): { min: Date; max: Date } {
  const now = new Date();
  if (events.length === 0) return { min: startOfMonth(now), max: endOfMonth(now) };
  const starts = events
    .map((e) => parseEventDate(e.start_at, e.is_all_day))
    .filter((d): d is Date => d !== null);
  if (starts.length === 0) return { min: startOfMonth(now), max: endOfMonth(now) };
  let min = starts[0];
  let max = starts[0];
  for (const s of starts) {
    if (s < min) min = s;
    if (s > max) max = s;
  }
  return { min: startOfMonth(min), max: endOfMonth(max) };
}
