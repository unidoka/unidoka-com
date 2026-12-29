"use client";

import {
  ArrowUpRight,
  CalendarBlank,
  CalendarPlus,
  TelegramLogo,
  UsersThree,
} from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/providers/language-provider";
import { telegramGroupUrl } from "./team-chat";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ITEMS = [
  { icon: CalendarBlank, key: "events.info.calendar" },
  { icon: CalendarPlus, key: "events.info.subscribe" },
  { icon: UsersThree, key: "events.info.team" },
];

export function CalendarInfoDialog({ open, onOpenChange }: Props) {
  const { t } = useLanguage();
  const groupUrl = telegramGroupUrl();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-display-4 leading-[1.05]">
            {t("events.info.title")}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 text-body-4 leading-relaxed text-(--on-bg-medium)">
          <p>{t("events.info.intro")}</p>
          <ul className="flex flex-col gap-2.5">
            {ITEMS.map(({ icon: Icon, key }) => (
              <li key={key} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 size-4 shrink-0 text-(--on-bg-low)" />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>
          {groupUrl && (
            <Button variant="outlined" asChild className="w-full sm:w-fit">
              <a href={groupUrl} target="_blank" rel="noopener noreferrer">
                <TelegramLogo className="size-4" />
                {t("events.info.telegram")}
                <ArrowUpRight className="size-4" />
              </a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
