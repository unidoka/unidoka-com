"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRightIcon,
  Briefcase,
  FolderSimple,
  Trophy,
  UsersThree,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/providers/language-provider";

const JOIN_URL = "https://t.me/+cgrvXV-BbBJmMzYy";
const CYCLE_MS = 5500;
const EASE = [0.16, 1, 0.3, 1] as const;

const ITEMS = [
  {
    titleKey: "vershiny.why_1_title",
    bodyKey: "vershiny.why_1_body",
    pointKey: "vershiny.mentors_point_1",
    Icon: Trophy,
    photo: "https://picsum.photos/seed/vershiny-mentor-1/1200/900",
  },
  {
    titleKey: "vershiny.why_2_title",
    bodyKey: "vershiny.why_2_body",
    pointKey: "vershiny.mentors_point_2",
    Icon: Briefcase,
    photo: "https://picsum.photos/seed/vershiny-mentor-2/1200/900",
  },
  {
    titleKey: "vershiny.why_3_title",
    bodyKey: "vershiny.why_3_body",
    pointKey: "vershiny.mentors_point_3",
    Icon: FolderSimple,
    photo: "https://picsum.photos/seed/vershiny-mentor-3/1200/900",
  },
  {
    titleKey: "vershiny.why_4_title",
    bodyKey: "vershiny.why_4_body",
    pointKey: "vershiny.mentors_point_4",
    Icon: UsersThree,
    photo: "https://picsum.photos/seed/vershiny-mentor-4/1200/900",
  },
] as const;

export function WhySection() {
  const { t } = useLanguage();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const activeItem = ITEMS[active];

  return (
    <section className="overflow-x-clip bg-(--bg) py-16 text-(--on-bg-high) md:py-24">
      <Container>
        <div className="flex flex-col gap-10 lg:gap-14">
          <div className="flex flex-col items-center gap-5 text-center">
            <h2 className="max-w-[17ch] text-balance text-display-3 leading-[1.05]! text-(--on-bg-high) md:text-display-2">
              {t("vershiny.why_title")}
            </h2>
            <p className="max-w-xl text-body-2 leading-relaxed text-(--on-bg-medium)">
              {t("vershiny.why_subtitle")}
            </p>
            <Button size="medium" shape="round" asChild>
              <a href={JOIN_URL} target="_blank" rel="noopener noreferrer">
                {t("vershiny.hero_cta")}
                <ArrowRightIcon className="size-4" weight="bold" />
              </a>
            </Button>
          </div>

          <div
            className="grid grid-cols-1 items-center gap-x-6 gap-y-8 lg:grid-cols-12"
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setPaused(true);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") setPaused(false);
            }}
          >
            {/* Tabs */}
            <div className="col-span-full min-w-0 lg:col-span-4">
              <div
                role="tablist"
                aria-orientation="vertical"
                aria-label={t("vershiny.why_title")}
                className="flex min-w-0 gap-3 lg:flex-col lg:gap-0"
              >
                {ITEMS.map((item, index) => {
                  const isActive = active === index;
                  const Icon = item.Icon;
                  return (
                    <div
                      key={item.titleKey}
                      className="relative flex-1 border-b-0 lg:flex-none lg:border-b lg:border-dotted lg:border-(--outline) lg:py-5 lg:first:pt-0 lg:last:border-b-0 lg:last:pb-0"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActive(index)}
                        className="group flex w-full flex-col items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#336DFF]/40 focus-visible:ring-offset-4 focus-visible:ring-offset-(--bg) lg:items-start"
                      >
                        <span
                          className={cn(
                            "relative flex size-8 shrink-0 items-center justify-center overflow-hidden border border-(--outline) bg-(--card) transition-colors duration-300",
                            isActive && "border-[#336DFF]/30",
                          )}
                        >
                          {isActive && (
                            <span
                              key={`progress-${active}`}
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
                          <Icon
                            className={cn(
                              "relative size-4 transition-colors duration-300",
                              isActive
                                ? "text-[#336DFF]"
                                : "text-(--on-bg-medium) group-hover:text-(--on-bg-high)",
                            )}
                          />
                        </span>
                        <span
                          className={cn(
                            "hidden text-heading-3 leading-snug transition-colors duration-300 lg:block",
                            isActive
                              ? "text-(--on-bg-high)"
                              : "text-(--on-bg-medium) group-hover:text-(--on-bg-high)",
                          )}
                        >
                          {t(item.titleKey)}
                        </span>
                      </button>

                      <div
                        className={cn(
                          "hidden transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] lg:grid",
                          isActive
                            ? "grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0",
                        )}
                      >
                        <div className="overflow-hidden">
                          <p className="pt-3 text-body-3 leading-relaxed text-(--on-bg-medium)">
                            {t(item.bodyKey)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile active description */}
              <div className="mt-5 lg:hidden">
                <h3 className="text-heading-3 leading-snug text-(--on-bg-high)">
                  {t(activeItem.titleKey)}
                </h3>
                <p className="mt-2 text-body-3 leading-relaxed text-(--on-bg-medium)">
                  {t(activeItem.bodyKey)}
                </p>
              </div>
            </div>

            {/* Visual panel */}
            <div className="order-first col-span-full min-w-0 lg:order-last lg:col-span-8 lg:col-start-5">
              <div
                className="relative h-[420px] overflow-hidden border border-(--outline) bg-(--card) p-4 sm:h-[480px] sm:p-6 lg:h-[560px] lg:p-8"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, color-mix(in srgb, var(--on-bg-low), transparent 86%) 0 1px, transparent 1px 28px), repeating-linear-gradient(to bottom, color-mix(in srgb, var(--on-bg-low), transparent 86%) 0 1px, transparent 1px 28px)",
                }}
              >
                <div className="relative h-full w-full overflow-hidden border border-(--outline) bg-(--bg) shadow-[0_8px_24px_rgb(0_0_0/0.08)]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={active}
                      role="tabpanel"
                      initial={reduce ? false : { opacity: 0, y: 14, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        reduce
                          ? undefined
                          : { opacity: 0, y: -10, scale: 0.995 }
                      }
                      transition={
                        reduce
                          ? { duration: 0 }
                          : { duration: 0.42, ease: EASE }
                      }
                      className="flex h-full w-full flex-col gap-4 p-4 sm:p-5"
                    >
                      <div className="flex items-center justify-between gap-4 text-body-5 uppercase tracking-[0.18em] text-(--on-bg-low)">
                        <span className="inline-flex items-center gap-2">
                          <span className="size-1.5 rounded-full bg-[#336DFF]" />
                          {t("vershiny.mentors_label")}
                        </span>
                        <span className="font-mono tabular-nums">
                          0{active + 1} / 0{ITEMS.length}
                        </span>
                      </div>

                      <div className="relative min-h-0 flex-1 overflow-hidden border border-(--outline) bg-(--card)">
                        {/* Placeholder random photos until real Vershiny shots arrive. */}
                        <img
                          src={activeItem.photo}
                          alt=""
                          loading={active === 0 ? "eager" : "lazy"}
                          className="h-full w-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" />
                      </div>

                      <div className="flex items-start gap-3 border border-(--outline) bg-(--card) p-4 shadow-[0_8px_24px_rgb(0_0_0/0.08)]">
                        <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#336DFF]" />
                        <p className="text-heading-4 leading-snug text-(--on-bg-high)">
                          {t(activeItem.pointKey)}
                        </p>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

export default WhySection;
