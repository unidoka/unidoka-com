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

const mentorPhotos = (id: number) => [
  `https://picsum.photos/seed/vershiny-mentor-${id}/1200/900`,
  `https://picsum.photos/seed/vershiny-mentor-${id}b/900/1200`,
  `https://picsum.photos/seed/vershiny-mentor-${id}c/900/700`,
  ...Array.from(
    { length: 12 },
    (_, index) =>
      `https://picsum.photos/seed/vershiny-mentor-${id}-${index + 1}/1200/900`,
  ),
];

const ITEMS = [
  {
    titleKey: "vershiny.why_1_title",
    bodyKey: "vershiny.why_1_body",
    Icon: Trophy,
    photos: mentorPhotos(1),
  },
  {
    titleKey: "vershiny.why_2_title",
    bodyKey: "vershiny.why_2_body",
    Icon: Briefcase,
    photos: mentorPhotos(2),
  },
  {
    titleKey: "vershiny.why_3_title",
    bodyKey: "vershiny.why_3_body",
    Icon: FolderSimple,
    photos: mentorPhotos(3),
  },
  {
    titleKey: "vershiny.why_4_title",
    bodyKey: "vershiny.why_4_body",
    Icon: UsersThree,
    photos: mentorPhotos(4),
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
                className="flex min-w-0 flex-col"
              >
                {ITEMS.map((item, index) => {
                  const isActive = active === index;
                  const Icon = item.Icon;
                  return (
                    <div
                      key={item.titleKey}
                      className="relative border-b border-dotted border-(--outline) py-4 first:pt-0 last:border-b-0 last:pb-0 lg:py-5"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActive(index)}
                        className="group flex w-full items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#336DFF]/40 focus-visible:ring-offset-4 focus-visible:ring-offset-(--bg)"
                      >
                        <span className="relative inline-flex size-6 shrink-0 items-center justify-center">
                          {isActive && (
                            <>
                              <span
                                aria-hidden
                                className="absolute inset-0 bg-[#336DFF]/15"
                              />
                              <span
                                key={`progress-${active}`}
                                aria-hidden
                                className="faq-progress-bar pointer-events-none absolute inset-0 origin-left bg-[#336DFF]"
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
                              <Icon className="relative size-4 text-(--on-bg-high)" />
                            </>
                          )}
                        </span>
                        <span
                          className={cn(
                            "text-heading-3 leading-snug transition-colors duration-300",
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
                <p className="text-body-3 leading-relaxed text-(--on-bg-medium)">
                  {t(activeItem.bodyKey)}
                </p>
              </div>
            </div>

            {/* Visual panel */}
            <div className="order-first col-span-full min-w-0 lg:order-last lg:col-span-8 lg:col-start-5">
              <div
                className="relative h-[420px] overflow-hidden bg-(--card) p-4 sm:h-[480px] sm:p-6 lg:h-[560px] lg:p-8"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(to right, color-mix(in srgb, var(--on-bg-low), transparent 86%) 0 1px, transparent 1px 28px), repeating-linear-gradient(to bottom, color-mix(in srgb, var(--on-bg-low), transparent 86%) 0 1px, transparent 1px 28px)",
                }}
              >
                <div className="relative h-full w-full overflow-hidden bg-(--bg)">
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
                      className="h-full w-full p-2 sm:p-3"
                    >
                      {/* Placeholder random photos until real Vershiny shots arrive. */}
                      <div className="h-full w-full overflow-hidden p-1">
                        <div
                          key={active}
                          className="vershiny-photos-scroll flex h-full w-max"
                          style={{
                            animationDuration: `${activeItem.photos.length * 4}s`,
                            animationPlayState: reduce ? "paused" : "running",
                          }}
                        >
                          {[...activeItem.photos, ...activeItem.photos].map(
                            (photo, index) => (
                              <div
                                key={`${photo}-${index}`}
                                className="h-full w-[78vw] shrink-0 pr-2 md:w-[420px] lg:w-[460px]"
                              >
                                <div className="h-full w-full overflow-hidden bg-(--card)">
                                  <img
                                    src={photo}
                                    alt=""
                                    loading={
                                      active === 0 && index === 0
                                        ? "eager"
                                        : "lazy"
                                    }
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              </div>
                            ),
                          )}
                        </div>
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
