import type { EventListItem } from "@/utils/api/events";

export type TeamMessageKind = "create" | "search";

const FALLBACK_GROUP_URL = "https://t.me/unidoka";

export function telegramGroupUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_TELEGRAM_GROUP_URL || "").trim();
  if (!raw) return FALLBACK_GROUP_URL;
  if (/^(https?|tg):\/\//i.test(raw)) return raw;
  return `https://t.me/${raw.replace(/^@/, "")}`;
}

export function eventCalendarType(
  event: Pick<EventListItem, "categories">,
): string {
  return event.categories?.[0] ?? "activities";
}

export function buildTeamMessage(
  kind: TeamMessageKind,
  calendarType: string,
  eventUrl: string,
): string {
  const hashtag = kind === "create" ? "#create_team" : "#search_team";
  return `${hashtag} #${calendarType}\n\n${eventUrl}`;
}
