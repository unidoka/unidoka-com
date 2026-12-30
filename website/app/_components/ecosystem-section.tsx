"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CalendarBlank,
  Code,
  Newspaper,
  UsersThree,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";

const CYCLE_MS = 6000;
const EASE = [0.16, 1, 0.3, 1] as const;

const ITEMS = [
  {
    tabKey: "home.ecosystem.tab.vershiny",
    descKey: "home.ecosystem.desc.vershiny",
    statKey: "home.ecosystem.stat.vershiny",
    endpoint: "GET /vershiny_top",
    snippet: `{
  "tracks": ["software", "business", "design", "hardware"],
  "format": "mentorship · internships · projects",
  "access": "free · 16+"
}`,
    href: "/vershiny_top",
    chip: "vershiny_top",
    Icon: UsersThree,
  },
  {
    tabKey: "home.ecosystem.tab.amorfa",
    descKey: "home.ecosystem.desc.amorfa",
    statKey: "home.ecosystem.stat.amorfa",
    endpoint: "core / amorfa",
    snippet: `{
  "stack": ["FastAPI", "Next.js", "PostgreSQL"],
  "deploy": "docker compose + Traefik",
  "license": "open source"
}`,
    href: "/amorfa",
    chip: "amorfa",
    Icon: Code,
  },
  {
    tabKey: "home.ecosystem.tab.events",
    descKey: "home.ecosystem.desc.events",
    statKey: "home.ecosystem.stat.events",
    endpoint: "calendar / events",
    snippet: `{
  "source": "iCal + community",
  "feed": "/api/v1/events",
  "status": "always fresh"
}`,
    href: "/events",
    chip: "events",
    Icon: CalendarBlank,
  },
  {
    tabKey: "home.ecosystem.tab.blog",
    descKey: "home.ecosystem.desc.blog",
    statKey: "home.ecosystem.stat.blog",
    endpoint: "articles / blog",
    snippet: `{
  "languages": ["ru", "en"],
  "topics": ["engineering", "AI", "design", "community"],
  "feed": "/blog"
}`,
    href: "/blog",
    chip: "blog",
    Icon: Newspaper,
  },
] as const;

/* Decorative background collage - swap picsum placeholders for real shots. */
const FLOATING_PHOTOS = [
  { x: 4, y: 10, size: 78, seed: "unidoka-1", rot: "rotate3d(-0.72, 0.69, 0, 0.45rad) scale(0.94)", labelKey: "home.ecosystem.tab.vershiny", delay: "0s", dur: "9s" },
  { x: 10, y: 28, size: 84, seed: "unidoka-2", rot: "rotate3d(-0.28, 0.96, 0, 0.45rad) scale(0.96)", labelKey: "home.ecosystem.tab.amorfa", delay: "-2s", dur: "11s" },
  { x: 4, y: 47, size: 76, seed: "unidoka-3", rot: "rotate3d(0.08, 0.99, 0, 0.45rad) scale(0.92)", labelKey: "home.ecosystem.tab.events", delay: "-4s", dur: "10s" },
  { x: 9, y: 66, size: 86, seed: "unidoka-4", rot: "rotate3d(0.4, 0.92, 0, 0.45rad) scale(0.97)", labelKey: "home.ecosystem.tab.blog", delay: "-1s", dur: "12s" },
  { x: 3, y: 85, size: 74, seed: "unidoka-5", rot: "rotate3d(0.68, 0.73, 0, 0.45rad) scale(0.9)", labelKey: "home.ecosystem.tab.vershiny", delay: "-3s", dur: "9s" },
  { x: 17, y: 4, size: 70, seed: "unidoka-6", rot: "rotate3d(-0.85, 0.52, 0, 0.45rad) scale(0.88)", labelKey: "home.ecosystem.tab.amorfa", delay: "-5s", dur: "13s" },
  { x: 33, y: 2, size: 74, seed: "unidoka-7", rot: "rotate3d(-0.96, 0.28, 0, 0.45rad) scale(0.9)", labelKey: "home.ecosystem.tab.events", delay: "-2.5s", dur: "10s" },
  { x: 52, y: 4, size: 70, seed: "unidoka-8", rot: "rotate3d(-0.99, -0.12, 0, 0.45rad) scale(0.86)", labelKey: "home.ecosystem.tab.blog", delay: "-6s", dur: "12s" },
  { x: 70, y: 3, size: 76, seed: "unidoka-9", rot: "rotate3d(-0.9, -0.44, 0, 0.45rad) scale(0.92)", labelKey: "home.ecosystem.tab.vershiny", delay: "-1.5s", dur: "11s" },
  { x: 87, y: 5, size: 72, seed: "unidoka-10", rot: "rotate3d(-0.76, -0.65, 0, 0.45rad) scale(0.88)", labelKey: "home.ecosystem.tab.amorfa", delay: "-3.5s", dur: "9s" },
  { x: 96, y: 12, size: 80, seed: "unidoka-11", rot: "rotate3d(-0.52, -0.85, 0, 0.45rad) scale(0.94)", labelKey: "home.ecosystem.tab.events", delay: "-4.5s", dur: "12s" },
  { x: 92, y: 30, size: 86, seed: "unidoka-12", rot: "rotate3d(-0.08, -0.99, 0, 0.45rad) scale(0.97)", labelKey: "home.ecosystem.tab.blog", delay: "-2s", dur: "10s" },
  { x: 96, y: 49, size: 76, seed: "unidoka-13", rot: "rotate3d(0.32, -0.95, 0, 0.45rad) scale(0.92)", labelKey: "home.ecosystem.tab.vershiny", delay: "-6s", dur: "13s" },
  { x: 91, y: 68, size: 84, seed: "unidoka-14", rot: "rotate3d(0.64, -0.77, 0, 0.45rad) scale(0.95)", labelKey: "home.ecosystem.tab.amorfa", delay: "-3s", dur: "9s" },
  { x: 97, y: 86, size: 74, seed: "unidoka-15", rot: "rotate3d(0.85, -0.52, 0, 0.45rad) scale(0.9)", labelKey: "home.ecosystem.tab.events", delay: "-1s", dur: "11s" },
  { x: 82, y: 95, size: 70, seed: "unidoka-16", rot: "rotate3d(0.95, -0.3, 0, 0.45rad) scale(0.86)", labelKey: "home.ecosystem.tab.blog", delay: "-5s", dur: "12s" },
  { x: 66, y: 97, size: 74, seed: "unidoka-17", rot: "rotate3d(0.99, 0.08, 0, 0.45rad) scale(0.9)", labelKey: "home.ecosystem.tab.vershiny", delay: "-2.5s", dur: "10s" },
  { x: 48, y: 96, size: 70, seed: "unidoka-18", rot: "rotate3d(0.9, 0.44, 0, 0.45rad) scale(0.87)", labelKey: "home.ecosystem.tab.amorfa", delay: "-4s", dur: "13s" },
  { x: 31, y: 97, size: 76, seed: "unidoka-19", rot: "rotate3d(0.74, 0.67, 0, 0.45rad) scale(0.92)", labelKey: "home.ecosystem.tab.events", delay: "-1.5s", dur: "9s" },
  { x: 15, y: 92, size: 72, seed: "unidoka-20", rot: "rotate3d(0.56, 0.83, 0, 0.45rad) scale(0.88)", labelKey: "home.ecosystem.tab.blog", delay: "-3.5s", dur: "11s" },
] as const;

export default function EcosystemSection() {
  const { lang, t } = useLanguage();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const base = lang === "en" ? "/en" : "";
  const item = ITEMS[active];
  const Icon = item.Icon;

  return (
    <section className="relative overflow-hidden bg-(--bg) py-16 text-(--on-bg-high) md:py-24">
      {/* Tilted photo field, like Exa's index collage. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden md:block"
        style={{
          maskImage:
            "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
        }}
      >
        {FLOATING_PHOTOS.map((photo) => (
          <div
            key={photo.seed}
            className="group pointer-events-auto absolute left-0 top-0"
            style={{
              left: `${photo.x}%`,
              top: `${photo.y}%`,
              width: photo.size,
              transform: `translate(-50%, -50%) perspective(500px) ${photo.rot}`,
            }}
          >
            <span
              className="ecosystem-float relative block"
              style={{
                animationDelay: photo.delay,
                animationDuration: photo.dur,
              }}
            >
              <img
                src={`https://picsum.photos/seed/${photo.seed}/160/160`}
                alt=""
                loading="lazy"
                decoding="async"
                className="block aspect-square w-full object-cover opacity-60 shadow-[0_1px_3px_rgb(0_0_0/0.18)] transition-[opacity,transform] duration-300 group-hover:scale-[1.05] group-hover:opacity-100"
              />
            </span>
            <span className="pointer-events-none absolute left-0 top-full mt-1.5 whitespace-nowrap font-mono text-body-6 uppercase tracking-widest text-(--on-bg-low) opacity-0 transition-opacity duration-150 group-hover:opacity-100">
              {t(photo.labelKey)}
            </span>
          </div>
        ))}
      </div>

      <Container className="relative z-10">
        <div className="flex flex-col gap-10 md:gap-16">
          <div className="grid grid-cols-1 gap-x-6 md:grid-cols-12">
            <div className="flex flex-col items-start md:col-span-6">
              <h2 className="max-w-[14ch] text-balance text-display-3 leading-[1.05]! md:text-display-2">
                {t("home.ecosystem.title")}
              </h2>
              <p className="mt-5 max-w-[460px] text-body-2 leading-relaxed text-(--on-bg-medium)">
                {t("home.ecosystem.subtitle")}
              </p>
              <div className="mt-8">
                <Button size="medium" shape="round" asChild>
                  <Link href={`${base}/solutions`}>
                    {t("home.ecosystem.cta")}
                    <ArrowRightIcon className="size-4" weight="bold" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          <div
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setPaused(true);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") setPaused(false);
            }}
          >
            <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-12 md:gap-y-10">
              {/* Category list */}
              <div className="min-w-0 md:col-span-4">
                <ul
                  aria-label={t("home.ecosystem.title")}
                  className="relative -mx-6 flex snap-x snap-proximity gap-5 overflow-x-auto px-6 [scrollbar-width:none] md:mx-0 md:flex-col md:gap-3 md:overflow-visible md:p-0 [&::-webkit-scrollbar]:hidden"
                >
                  {ITEMS.map((entry, index) => {
                    const isActive = active === index;
                    const ItemIcon = entry.Icon;
                    return (
                      <li key={entry.tabKey} className="shrink-0 snap-start">
                        <button
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setActive(index)}
                          className={cn(
                            "group flex min-h-11 w-full items-center gap-3 whitespace-nowrap text-left text-body-3 transition-colors duration-200 md:min-h-0",
                            isActive
                              ? "text-(--on-bg-high)"
                              : "text-(--on-bg-low) hover:text-(--on-bg-medium)",
                          )}
                        >
                          <span
                            className={cn(
                              "relative flex size-8 shrink-0 items-center justify-center overflow-hidden border border-(--outline) bg-(--card) transition-colors duration-200",
                              isActive && "border-[#336DFF]/30",
                            )}
                          >
                            {isActive && (
                              <span
                                key={`eco-progress-${active}`}
                                aria-hidden
                                className="faq-progress-bar absolute inset-0 origin-left bg-[#336DFF]/15"
                                style={{
                                  animationDuration: `${CYCLE_MS}ms`,
                                  animationPlayState:
                                    reduce || paused ? "paused" : "running",
                                }}
                                onAnimationEnd={() =>
                                  setActive(
                                    (prev) => (prev + 1) % ITEMS.length,
                                  )
                                }
                              />
                            )}
                            <ItemIcon
                              className={cn(
                                "relative size-4 transition-colors duration-200",
                                isActive
                                  ? "text-[#336DFF]"
                                  : "text-(--on-bg-medium) group-hover:text-(--on-bg-high)",
                              )}
                            />
                          </span>
                          <span>{t(entry.tabKey)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Stat + info card */}
              <div className="md:col-span-8 md:flex md:items-center">
                <div className="relative w-full max-w-[420px] md:mr-8 md:ml-auto">
                  {/* Dashed measure lines extending past the card. */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -inset-8 hidden text-(--on-bg-low)/25 md:block"
                  >
                    <span
                      className="absolute top-0 right-0 left-0 h-px"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(to right, currentColor 0 1px, transparent 1px 3px)",
                        maskImage:
                          "linear-gradient(to right, transparent, black 120px, black calc(100% - 120px), transparent)",
                        WebkitMaskImage:
                          "linear-gradient(to right, transparent, black 120px, black calc(100% - 120px), transparent)",
                      }}
                    />
                    <span
                      className="absolute right-0 bottom-0 left-0 h-px"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(to right, currentColor 0 1px, transparent 1px 3px)",
                        maskImage:
                          "linear-gradient(to right, transparent, black 120px, black calc(100% - 120px), transparent)",
                        WebkitMaskImage:
                          "linear-gradient(to right, transparent, black 120px, black calc(100% - 120px), transparent)",
                      }}
                    />
                    <span
                      className="absolute top-0 bottom-0 left-0 w-px"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(to bottom, currentColor 0 1px, transparent 1px 3px)",
                        maskImage:
                          "linear-gradient(to bottom, transparent, black 120px, black calc(100% - 120px), transparent)",
                        WebkitMaskImage:
                          "linear-gradient(to bottom, transparent, black 120px, black calc(100% - 120px), transparent)",
                      }}
                    />
                    <span
                      className="absolute top-0 right-0 bottom-0 w-px"
                      style={{
                        backgroundImage:
                          "repeating-linear-gradient(to bottom, currentColor 0 1px, transparent 1px 3px)",
                        maskImage:
                          "linear-gradient(to bottom, transparent, black 120px, black calc(100% - 120px), transparent)",
                        WebkitMaskImage:
                          "linear-gradient(to bottom, transparent, black 120px, black calc(100% - 120px), transparent)",
                      }}
                    />
                  </div>

                  <div aria-live="polite">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={active}
                        initial={reduce ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduce ? undefined : { opacity: 0, y: -8 }}
                        transition={
                          reduce
                            ? { duration: 0 }
                            : { duration: 0.35, ease: EASE }
                        }
                        className="flex min-w-0 flex-col gap-3"
                      >
                        <p className="text-display-2 leading-none tracking-tight tabular-nums text-(--on-bg-high) md:text-display-1">
                          {t(item.statKey)}
                        </p>
                        <p className="text-body-2 leading-relaxed text-(--on-bg-medium)">
                          {t(item.descKey)}
                        </p>

                        <div className="mt-2 flex flex-col border border-(--outline) bg-(--card)">
                          <div className="flex items-center justify-between border-b border-(--outline) py-2 pr-2 pl-3">
                            <span className="font-mono text-body-5 uppercase tracking-widest text-(--on-bg-low)">
                              {item.endpoint}
                            </span>
                            <Link
                              href={`${base}${item.href}`}
                              aria-label={`${t("home.ecosystem.open")} ${item.chip}`}
                              className="flex size-7 items-center justify-center text-(--on-bg-medium) transition-colors hover:text-(--on-bg-high)"
                            >
                              <ArrowUpRightIcon className="size-4" />
                            </Link>
                          </div>
                          <pre className="overflow-x-auto p-3 font-mono text-body-5 leading-relaxed text-(--on-bg-medium)">
                            {item.snippet}
                          </pre>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-body-5 text-(--on-bg-low)">
                            {t("home.ecosystem.open")}
                          </span>
                          <Link
                            href={`${base}${item.href}`}
                            className="inline-flex items-center gap-1 border border-(--outline) bg-(--card) px-2 py-0.5 font-mono text-body-5 text-(--on-bg-high) transition-colors hover:border-[#336DFF]/50 hover:text-[#336DFF]"
                          >
                            {item.chip}
                            <ArrowUpRightIcon className="size-3" />
                          </Link>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
