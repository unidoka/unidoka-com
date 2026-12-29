"use client";

import { useState } from "react";
import { format, isSameDay, isSameMonth, isToday } from "date-fns";
import { monthGrid } from "./date-utils";
import { EventChip } from "./event-chip";
import { DayEventsDrawer } from "./day-events-drawer";
import { colorForOrganizer } from "./organizer-meta";
import type { EventListItem } from "@/utils/api/events";
import { useLanguage } from "@/providers/language-provider";
import { cn } from "@/lib/utils";

const WEEKDAYS_LONG_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const WEEKDAYS_SHORT_RU = ["П", "В", "С", "Ч", "П", "С", "В"];
const WEEKDAYS_LONG_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_SHORT_EN = ["M", "T", "W", "T", "F", "S", "S"];
const MAX_CHIPS = 3;

interface Props {
  month: Date;
  selected: Date;
  byDay: Map<string, EventListItem[]>;
  onSelectDay: (d: Date) => void;
  onSelectEvent: (e: EventListItem) => void;
  onShowMore: (d: Date) => void;
}

export function MonthView({
  month,
  selected,
  byDay,
  onSelectDay,
  onSelectEvent,
  onShowMore,
}: Props) {
  const { lang, t } = useLanguage();
  const weekdaysLong = lang === "en" ? WEEKDAYS_LONG_EN : WEEKDAYS_LONG_RU;
  const weekdaysShort = lang === "en" ? WEEKDAYS_SHORT_EN : WEEKDAYS_SHORT_RU;
  const cells = monthGrid(month);
  const [drawerDay, setDrawerDay] = useState<Date | null>(null);

  const handleDayClick = (day: Date) => {
    onSelectDay(day);
    setDrawerDay(day);
  };

  const drawerEvents = drawerDay
    ? byDay.get(format(drawerDay, "yyyy-MM-dd")) ?? []
    : [];

  return (
    <>
      <div className="-mx-4 sm:mx-0 flex flex-col rounded-none sm:rounded-2xl border-y sm:border border-(--outline) bg-(--card) overflow-hidden min-h-[520px] sm:min-h-[680px]">
        <div className="grid grid-cols-7 border-b border-(--outline)">
          {weekdaysLong.map((long, i) => (
            <div
              key={long + i}
              className="h-8 sm:h-10 flex items-center justify-center text-[11px] sm:text-body-5  uppercase tracking-wider text-(--on-bg-low)"
            >
              <span className="sm:hidden">{weekdaysShort[i]}</span>
              <span className="hidden sm:inline">{long}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 grid-rows-6 flex-1">
          {cells.map((day, i) => {
            const key = format(day, "yyyy-MM-dd");
            const inMonth = isSameMonth(day, month);
            // Adjacent-month cells are only layout spacers; keep events in
            // their own month so January never leaks into December's grid.
            const events = inMonth ? byDay.get(key) ?? [] : [];
            const isSelected = isSameDay(day, selected);
            const overflow = events.length - MAX_CHIPS;

            return (
              <div
                key={key}
                onClick={() => handleDayClick(day)}
                className={cn(
                  "relative flex flex-col gap-0.5 p-1 sm:p-1.5 cursor-pointer transition-colors",
                  i < 35 && "border-b border-(--outline)",
                  !inMonth && "bg-[color-mix(in_srgb,var(--bg)_60%,transparent)]",
                  inMonth && !isSelected && "hover:bg-(--state-hover)",
                  isSelected && "bg-(--primary-glass)",
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "flex items-center justify-center min-w-5 sm:min-w-6 h-5 sm:h-6 px-1 sm:px-1.5 rounded-full text-[11px] sm:text-body-5  tabular-nums",
                      !inMonth && "text-(--on-bg-low)",
                      inMonth && !isToday(day) && "text-(--on-bg-medium)",
                      isToday(day) && "bg-(--on-bg-high) text-(--bg)", // Minimalist inverted today marker
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  {events.length > 0 && (
                    <span className="text-[10px] tabular-nums text-(--on-bg-low) hidden lg:block">
                      {events.length}
                    </span>
                  )}
                </div>

                {/* Desktop chips */}
                <div className="hidden lg:flex flex-col gap-0.5 min-h-0">
                  {events.slice(0, MAX_CHIPS).map((ev) => (
                    <EventChip
                      key={`${ev.id}-${key}`}
                      event={ev}
                      day={day}
                      compact
                      onClick={onSelectEvent}
                    />
                  ))}
                  {overflow > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onShowMore(day);
                      }}
                      className="text-[10px] text-left px-1.5 text-(--on-bg-medium) hover:text-(--on-bg-high) transition-colors"
                    >
                      +{overflow} {t("events.calendar.show_more")}
                    </button>
                  )}
                </div>

                {/* Mobile/Tablet: minimalist text snippet instead of dots */}
                {events.length > 0 && (
                  <div className="lg:hidden mt-auto flex items-center gap-1.5 justify-start pb-1 w-full overflow-hidden px-0.5">
                    <span
                      className="size-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: colorForOrganizer(events[0].organizer) }}
                    />
                    <span className="text-[10px] text-(--on-bg-medium) truncate leading-none">
                      {events[0].title}
                    </span>
                    {events.length > 1 && (
                      <span className="text-[9px] text-(--on-bg-low) tabular-nums ml-auto shrink-0">
                        +{events.length - 1}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <DayEventsDrawer
        day={drawerDay}
        events={drawerEvents}
        onClose={() => setDrawerDay(null)}
        onSelectEvent={onSelectEvent}
      />
    </>
  );
}
