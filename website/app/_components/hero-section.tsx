"use client";
import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { QuickOrderDialog } from "@/components/ui/quick-order-dialog";
import { useLanguage } from "@/providers/language-provider";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Minimal centered hero: one solid statement, one quiet subtitle,
 * one small invitation, and a full 16:9 preview below.
 */
export function HeroSection() {
  const { t } = useLanguage();
  const reduce = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const videoScale = useTransform(
    scrollYProgress,
    [0, 1],
    reduce ? [1, 1] : [1, 1.1],
  );

  const title = t("hero.title.part1");
  const words = title.split(/\s+/).filter(Boolean);

  return (
    <section
      ref={heroRef}
      className="relative isolate w-full overflow-hidden"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle, color-mix(in srgb, var(--on-bg-low), transparent 80%) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
          maskImage:
            "radial-gradient(ellipse 75% 65% at 50% 50%, black 10%, transparent 78%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 75% 65% at 50% 50%, black 10%, transparent 78%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[34%] h-[70vh] w-[70vh] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--on-bg-high), transparent 94%), transparent 68%)",
        }}
      />

      <Container className="relative z-10 flex flex-col items-center px-6 pt-28 pb-16 text-center md:pt-32 md:pb-20">
        <motion.h1
          aria-label={title}
          className="flex max-w-[15ch] flex-wrap items-center justify-center gap-x-[0.22em] text-display-2 text-(--on-bg-high) md:text-display-1 lg:text-display-0"
          style={{ transformOrigin: "center", letterSpacing: "-0.02em" }}
          initial={reduce ? false : "hidden"}
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: {
                staggerChildren: reduce ? 0 : 0.085,
                delayChildren: reduce ? 0 : 0.06,
              },
            },
          }}
        >
          {words.map((word, i) => (
            <span
              key={`${word}-${i}`}
              aria-hidden
              className="inline-block overflow-hidden py-[0.1em] -my-[0.1em]"
            >
              <motion.span
                className="inline-block"
                variants={{
                  hidden: { y: "115%", opacity: 0, rotate: reduce ? 0 : 2 },
                  visible: {
                    y: "0%",
                    opacity: 1,
                    rotate: 0,
                    transition: {
                      duration: reduce ? 0 : 0.95,
                      ease: EASE,
                    },
                  },
                }}
              >
                {word}
              </motion.span>
            </span>
          ))}
        </motion.h1>

        <motion.p
          className="mt-6 max-w-[34ch] text-balance text-body-2 leading-relaxed text-(--on-bg-medium) md:mt-7 md:max-w-[42ch] md:text-body-1"
          initial={
            reduce ? false : { opacity: 0, y: 14, filter: "blur(8px)" }
          }
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{
            duration: reduce ? 0 : 0.8,
            delay: reduce ? 0 : 0.42,
            ease: EASE,
          }}
        >
          {t("hero.subtitle")}
        </motion.p>

        <motion.div
          className="mt-8 md:mt-9"
          initial={reduce ? false : { opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{
            duration: reduce ? 0 : 0.7,
            delay: reduce ? 0 : 0.6,
            ease: EASE,
          }}
        >
          <QuickOrderDialog>
            <Button
              size="medium"
              shape="round"
              className="group/cta gap-2 px-5"
            >
              {t("hero.join")}
              <ArrowRightIcon
                className="size-4 transition-transform duration-300 group-hover/cta:translate-x-0.5"
                weight="bold"
              />
            </Button>
          </QuickOrderDialog>
        </motion.div>

        <motion.div
          aria-hidden
          className="relative mt-10 w-[min(86vw,560px)] md:mt-14 md:w-[min(72vw,700px)]"
          initial={
            reduce
              ? false
              : { opacity: 0, y: 40, scale: 0.96, filter: "blur(10px)" }
          }
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          transition={{
            duration: reduce ? 0 : 1.05,
            delay: reduce ? 0 : 0.72,
            ease: EASE,
          }}
        >
          <motion.div className="relative" style={{ scale: videoScale }}>
            <div className="pointer-events-none absolute -inset-5 rounded-[30px] bg-(--on-bg-high)/10 blur-2xl" />
            <div className="relative aspect-video overflow-hidden rounded-[20px] border border-(--outline) bg-(--card) shadow-[0_24px_70px_-22px_rgba(0,0,0,0.35)]">
              <video
                src="/videos/ver-logo-animation.webm"
                className="h-full w-full object-cover"
                autoPlay={!reduce}
                muted
                loop
                playsInline
                preload="auto"
                tabIndex={-1}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-(--on-bg-high)/25 to-transparent" />
              <div className="pointer-events-none absolute inset-0 rounded-[20px] ring-1 ring-inset ring-black/5 dark:ring-white/10" />
            </div>
          </motion.div>
        </motion.div>
      </Container>
    </section>
  );
}
export default HeroSection;
