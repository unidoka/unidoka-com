"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BrailleLifeLogo } from "@/components/layout/logo/braille-life-logo";
import { VershinyLogoMono } from "@/components/icons/logotypes/vershiny-logo-mono";
import { VershinyLogoIcon } from "@/components/icons/logotypes/vershiny-logo-icon";
import { VERSHINY_LOGO_MONO_PATHS } from "@/components/icons/logotypes/vershiny-logo-paths";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { useLanguage } from "@/providers/language-provider";

const JOIN_URL = "https://t.me/+cgrvXV-BbBJmMzYy";
const BRAILLE_DURATION_MS = 7000;
const EASE = [0.16, 1, 0.3, 1] as const;

export function HeroSection() {
  const { t } = useLanguage();
  const reduce = useReducedMotion();
  const [showBraille, setShowBraille] = useState(false);

  useEffect(() => {
    if (!showBraille) return;
    const id = window.setTimeout(
      () => setShowBraille(false),
      BRAILLE_DURATION_MS,
    );
    return () => window.clearTimeout(id);
  }, [showBraille]);

  const activateBraille = () => {
    // Restart the interval on repeated clicks while already active.
    if (showBraille) {
      setShowBraille(false);
      window.requestAnimationFrame(() => setShowBraille(true));
      return;
    }
    setShowBraille(true);
  };

  const transition = reduce
    ? { duration: 0 }
    : { duration: 0.9, ease: EASE };

  return (
    <section className="relative isolate flex min-h-[45vh] items-center overflow-hidden pt-24 pb-14 md:pt-28 md:pb-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle, color-mix(in srgb, var(--on-bg-low), transparent 76%) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(ellipse 90% 80% at 50% 42%, black 20%, transparent 82%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 90% 80% at 50% 42%, black 20%, transparent 82%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[55vh] w-[55vh] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--on-bg-high), transparent 94%), transparent 68%)",
        }}
      />

      <Container className="relative z-10 flex flex-col items-center gap-10 text-center lg:gap-12 xl:gap-14">
        <div className="flex w-full flex-col items-center">
          <h1 className="animate-reveal fill-mode-both text-balance text-display-2 md:text-display-1">
            <span className="block">{t("vershiny.hero_title_1")}</span>
            <span className="block">{t("vershiny.hero_title_2")}</span>
          </h1>

          <p className="mx-auto mt-6 max-w-md animate-reveal fill-mode-both text-body-2 leading-relaxed text-(--on-bg-medium) [animation-delay:150ms] md:mt-7 md:max-w-xl md:text-body-1">
            {t("vershiny.hero_subtitle")}
          </p>

          <div className="mt-8 animate-reveal fill-mode-both [animation-delay:280ms] md:mt-9">
            <Button size="xlarge" asChild>
              <Link href={JOIN_URL} target="_blank" rel="noopener noreferrer">
                <VershinyLogoIcon className="block lg:hidden" />
                {t("vershiny.hero_cta")}
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex w-full animate-reveal items-center justify-center fill-mode-both [animation-delay:220ms]">
          <div className="relative mx-auto w-full max-w-[680px] xl:max-w-[860px]">
            <button
              type="button"
              onClick={activateBraille}
              aria-label={t("vershiny.hero_replay")}
              title={t("vershiny.hero_replay")}
              className="group relative block w-full cursor-pointer rounded-sm text-left transition-transform duration-300 ease-out hover:scale-[1.012] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--primary)/40 focus-visible:ring-offset-8 focus-visible:ring-offset-(--bg)"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10 scale-[0.9] rounded-full opacity-60 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
                style={{
                  background:
                    "radial-gradient(circle, color-mix(in srgb, var(--on-bg-high), transparent 90%), transparent 70%)",
                }}
              />

              <div className="relative aspect-[4/1] w-full">
                <motion.div
                  className="absolute inset-0"
                  animate={{
                    opacity: showBraille ? 0 : 1,
                    scale: showBraille ? 0.98 : 1,
                    filter: showBraille ? "blur(4px)" : "blur(0px)",
                  }}
                  transition={transition}
                >
                  <VershinyLogoMono className="h-full! w-full text-(--on-bg-high)" />
                </motion.div>

                <AnimatePresence>
                  {showBraille && (
                    <motion.div
                      className="absolute inset-0"
                      initial={
                        reduce
                          ? false
                          : { opacity: 0, scale: 0.97, filter: "blur(4px)" }
                      }
                      animate={{
                        opacity: 1,
                        scale: 1,
                        filter: "blur(0px)",
                      }}
                      exit={
                        reduce
                          ? undefined
                          : { opacity: 0, scale: 0.98, filter: "blur(4px)" }
                      }
                      transition={transition}
                    >
                      <BrailleLifeLogo
                        paths={VERSHINY_LOGO_MONO_PATHS}
                        viewBox="0 0 1200 300"
                        accent="#336DFF"
                        interactive
                        ambient
                        className="h-full! w-full text-(--on-bg-high)"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </button>
          </div>
        </div>
      </Container>
    </section>
  );
}

export default HeroSection;
