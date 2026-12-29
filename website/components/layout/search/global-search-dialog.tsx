"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { format } from "date-fns";
import { enUS, ru } from "date-fns/locale";
import {
  CalendarBlank,
  CircleNotchIcon,
  FileText,
  SquaresFour,
  User,
} from "@phosphor-icons/react";

import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/providers/language-provider";
import { currentSubdomain } from "@/utils/root-domain";
import {
  fetchGlobalSearch,
  type SearchItem,
  type SearchResponse,
} from "@/utils/api/search";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function isPrivatePath(pathname: string): boolean {
  return (
    /^\/(admin|app)(\/|$)/.test(pathname) ||
    currentSubdomain() === "admin" ||
    currentSubdomain() === "app"
  );
}

export function GlobalSearchDialog({ open, onOpenChange }: Props) {
  const { lang, t } = useLanguage();
  const pathname = usePathname() || "";
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const dateLocale = lang === "en" ? enUS : ru;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.code !== "KeyK") return;
      if (isPrivatePath(pathname)) return;
      event.preventDefault();
      if (!event.repeat) {
        if (!open) setQuery("");
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange, open, pathname]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (!q) {
      setResults(null);
      setLoading(false);
      setError(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(false);
    const timer = window.setTimeout(async () => {
      try {
        const data = await fetchGlobalSearch(q, lang, controller.signal);
        if (controller.signal.aborted) return;
        setResults(data);
        setLoading(false);
      } catch {
        if (controller.signal.aborted) return;
        setError(true);
        setResults(null);
        setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [lang, open, query]);

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setQuery("");
      setResults(null);
      setLoading(false);
      setError(false);
    }
  };

  const select = (item: SearchItem) => {
    handleOpenChange(false);
    router.push(item.href);
  };

  const groups = useMemo(() => {
    if (!results) return [];
    return [
      {
        key: "articles",
        label: t("search.articles"),
        icon: FileText,
        items: results.articles,
      },
      {
        key: "solutions",
        label: t("search.solutions"),
        icon: SquaresFour,
        items: results.solutions,
      },
      {
        key: "events",
        label: t("search.events"),
        icon: CalendarBlank,
        items: results.events,
      },
      {
        key: "contacts",
        label: t("search.contacts"),
        icon: User,
        items: results.contacts,
      },
    ].filter((group) => group.items.length > 0);
  }, [results, t]);

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const trimmed = query.trim();

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[680px] gap-5 p-6 sm:p-8 max-h-[85dvh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="text-display-5 leading-[1.05]">
            {t("search.title")}
          </DialogTitle>
        </DialogHeader>

        <Command
          shouldFilter={false}
          className="rounded-none! bg-transparent p-0"
        >
          <CommandInput
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder={t("search.placeholder")}
          />
          <CommandList className="max-h-[min(55vh,460px)] px-2 pb-2">
            {!trimmed ? (
              <p className="py-12 text-center text-body-4 text-(--on-bg-low)">
                {t("search.prompt")}
              </p>
            ) : loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-body-4 text-(--on-bg-low)">
                <CircleNotchIcon className="size-4 animate-spin" />
                {t("search.loading")}
              </div>
            ) : error ? (
              <p className="py-12 text-center text-body-4 text-(--error)">
                {t("search.error")}
              </p>
            ) : total === 0 ? (
              <p className="py-12 text-center text-body-4 text-(--on-bg-low)">
                {t("search.empty")}
              </p>
            ) : (
              groups.map((group) => {
                const Icon = group.icon;
                return (
                  <CommandGroup
                    key={group.key}
                    heading={group.label}
                    className="p-0 **:[[cmdk-group-heading]]:px-3 **:[[cmdk-group-heading]]:pb-1.5 **:[[cmdk-group-heading]]:pt-3 **:[[cmdk-group-heading]]:text-body-5 **:[[cmdk-group-heading]]:uppercase **:[[cmdk-group-heading]]:tracking-widest **:[[cmdk-group-heading]]:text-(--on-bg-low)"
                  >
                    {group.items.map((item) => {
                      const date = item.date ? new Date(item.date) : null;
                      const dateLabel =
                        date && !Number.isNaN(date.getTime())
                          ? format(
                              date,
                              lang === "en" ? "MMM d, yyyy" : "d MMM yyyy",
                              { locale: dateLocale },
                            )
                          : null;
                      const meta = [item.subtitle, dateLabel]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <CommandItem
                          key={`${group.key}-${item.id}`}
                          value={`${group.key}-${item.id}-${item.title}`}
                          onSelect={() => select(item)}
                          className="cursor-pointer items-start gap-3 rounded-none px-3 py-3 data-[selected=true]:bg-(--state-hover)"
                        >
                          <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center overflow-hidden border border-(--outline) bg-(--bg) text-(--on-bg-low)">
                            {item.image_url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={item.image_url}
                                alt=""
                                className="size-full object-cover"
                              />
                            ) : (
                              <Icon className="size-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-body-4 text-(--on-bg-high)">
                              {item.title}
                            </p>
                            {meta && (
                              <p className="mt-0.5 truncate text-body-5 text-(--on-bg-medium)">
                                {meta}
                              </p>
                            )}
                            {item.excerpt && (
                              <p className="mt-0.5 line-clamp-1 text-body-5 text-(--on-bg-low)">
                                {item.excerpt}
                              </p>
                            )}
                          </div>
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                );
              })
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
