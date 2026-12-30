"use client";

import { useEffect, useRef, useState } from "react";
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

const photosFor = (slug: string, titlePrefix: string) =>
  Array.from({ length: 24 }, (_, index) => ({
    seed: `unidoka-${slug}-${index + 1}`,
    titleKey: `${titlePrefix}.${(index % 8) + 1}`,
  }));

const photoUrl = (seed: string) =>
  `https://picsum.photos/seed/${seed}/160/160`;

const PHOTO_SIZE = 88;
const CIRCLE_SPEEDS = [-1.9, 1, -0.55] as const;

const PHOTO_SLOTS = [400, 540, 680]
  .flatMap((radius, circle) => {
    const count = Math.round((2 * Math.PI * radius) / 170);
    const depth = Math.min(radius / 800, Math.PI / 2);
    const falloff = 1 - Math.cos(depth);
    const orbitRadius = 800 * Math.sin(depth);
    return Array.from({ length: count }, (_, slot) => ({
      circle,
      angle: ((slot + (circle % 2) * 0.5) / count) * Math.PI * 2,
      orbitRadius,
      tilt: 0.9 * depth,
      baseScale: 1 - 0.3 * falloff * 2,
      baseOpacity: 0.78 * (1 - 0.55 * falloff),
    }));
  });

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
    photos: photosFor("vershiny", "home.ecosystem.photo.vershiny"),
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
    photos: photosFor("amorfa", "home.ecosystem.photo.amorfa"),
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
    photos: photosFor("events", "home.ecosystem.photo.events"),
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
    photos: photosFor("blog", "home.ecosystem.photo.blog"),
  },
] as const;

export default function EcosystemSection() {
  const { lang, t } = useLanguage();
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const fieldRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const photoRefs = useRef<Array<HTMLDivElement | null>>([]);
  const hoveredRef = useRef(-1);
  const spinRef = useRef(0);
  const swingRef = useRef<{
    start: number;
    from: number;
    to: number;
  } | null>(null);
  const firstRenderRef = useRef(true);

  const base = lang === "en" ? "/en" : "";
  const item = ITEMS[active];
  const Icon = item.Icon;

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    const from = spinRef.current;
    swingRef.current = {
      start: performance.now(),
      from,
      to: from + 1.6,
    };
  }, [active]);

  useEffect(() => {
    const next = (active + 1) % ITEMS.length;
    for (const photo of ITEMS[next].photos) {
      const img = new Image();
      img.src = photoUrl(photo.seed);
    }
  }, [active]);

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const hoverAmounts = new Float32Array(PHOTO_SLOTS.length);
    let width = 0;
    let height = 0;
    let cx = 0;
    let cy = 0;

    const measure = () => {
      const fieldRect = field.getBoundingClientRect();
      width = fieldRect.width;
      height = fieldRect.height;
      const card = cardRef.current;
      if (!card) return;
      const cardRect = card.getBoundingClientRect();
      cx = cardRect.left + cardRect.width / 2 - fieldRect.left;
      cy = cardRect.top + cardRect.height / 2 - fieldRect.top;
    };

    const apply = (now: number) => {
      const t = now / 1000;
      const swing = swingRef.current;
      let offset = spinRef.current;
      if (swing) {
        const progress = Math.min(
          1,
          Math.max(0, (now - swing.start) / 1100),
        );
        const eased =
          progress < 0.5
            ? 4 * progress ** 3
            : 1 - (-2 * progress + 2) ** 3 / 2;
        offset = swing.from + (swing.to - swing.from) * eased;
        spinRef.current = offset;
        if (progress >= 1) swingRef.current = null;
      }

      for (let index = 0; index < PHOTO_SLOTS.length; index += 1) {
        const el = photoRefs.current[index];
        if (!el) continue;
        const slot = PHOTO_SLOTS[index];
        const angle =
          slot.angle +
          (CIRCLE_SPEEDS[slot.circle] ?? 1) * (0.02 * t + offset);
        const px = Math.cos(angle);
        const py = Math.sin(angle);
        let hover = hoverAmounts[index];
        hover += ((hoveredRef.current === index ? 1 : 0) - hover) * 0.18;
        if (hover < 0.001) hover = 0;
        hoverAmounts[index] = hover;

        const left = cx + px * slot.orbitRadius - PHOTO_SIZE / 2;
        const top = cy + py * slot.orbitRadius - PHOTO_SIZE / 2;
        const visible =
          left > -160 && left < width && top > -160 && top < height;
        const visibility = visible ? "visible" : "hidden";
        if (el.style.visibility !== visibility) el.style.visibility = visibility;
        if (!visible) continue;

        el.style.opacity = (
          slot.baseOpacity +
          (1 - slot.baseOpacity) * hover
        ).toFixed(3);
        const zIndex = hover > 0 ? "10" : "";
        if (el.style.zIndex !== zIndex) el.style.zIndex = zIndex;
        el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) perspective(500px) rotate3d(${(-py).toFixed(3)}, ${px.toFixed(3)}, 0, ${(slot.tilt * (1 - hover)).toFixed(3)}rad) scale(${(slot.baseScale * (1 + 0.06 * hover)).toFixed(3)})`;
      }
    };

    let raf = 0;
    let inView = false;
    let desktop = window.matchMedia("(min-width: 768px)").matches;
    const tick = (now: number) => {
      apply(now);
      raf = window.requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf && !reduce && desktop && inView) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const resize = new ResizeObserver(() => {
      measure();
      if (!raf) apply(performance.now());
    });
    resize.observe(field);
    if (cardRef.current) resize.observe(cardRef.current);

    const intersection = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) start();
        else stop();
      },
      { threshold: 0.2 },
    );
    intersection.observe(field);

    const media = window.matchMedia("(min-width: 768px)");
    const onMediaChange = () => {
      desktop = media.matches;
      if (desktop && inView) {
        measure();
        apply(performance.now());
        start();
      } else {
        stop();
      }
    };
    media.addEventListener("change", onMediaChange);

    measure();
    apply(performance.now());

    return () => {
      stop();
      resize.disconnect();
      intersection.disconnect();
      media.removeEventListener("change", onMediaChange);
    };
  }, [reduce]);

  return (
    <section className="relative overflow-hidden bg-(--bg) py-16 text-(--on-bg-high) md:py-24">
      <div
        ref={fieldRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block"
        style={{
          maskImage:
            "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
        }}
      >
        {PHOTO_SLOTS.map((slot, index) => {
          const photo = item.photos[index % item.photos.length];
          return (
            <div
              key={index}
              ref={(el) => {
                photoRefs.current[index] = el;
              }}
              onPointerEnter={() => {
                hoveredRef.current = index;
              }}
              onPointerLeave={() => {
                if (hoveredRef.current === index) hoveredRef.current = -1;
              }}
              className="group pointer-events-auto invisible absolute left-0 top-0 will-change-transform"
              style={{ width: PHOTO_SIZE }}
            >
              <img
                src={photoUrl(photo.seed)}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="block aspect-square w-full object-cover shadow-[0_1px_3px_rgb(0_0_0/0.18)]"
              />
              <span className="pointer-events-none absolute left-0 top-full mt-1.5 whitespace-nowrap bg-(--bg)/85 px-1.5 py-0.5 text-body-5 text-(--on-bg-high) opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                {t(photo.titleKey)}
              </span>
            </div>
          );
        })}
      </div>

      <Container className="pointer-events-none relative z-10 [&_a]:pointer-events-auto [&_button]:pointer-events-auto [&_h2]:pointer-events-auto [&_p]:pointer-events-auto [&_pre]:pointer-events-auto [&_ul]:pointer-events-auto">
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
                <div
                  ref={cardRef}
                  className="relative w-full max-w-[420px] md:mr-8 md:ml-auto"
                >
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
