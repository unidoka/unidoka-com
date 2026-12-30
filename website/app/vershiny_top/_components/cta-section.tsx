"use client";

import { ArrowRight, ArrowUpRight, TelegramLogoIcon } from "@phosphor-icons/react";
import { Container } from "@/components/ui/container";
import { Button } from "@/components/ui/button";
import { VershinyLogo } from "@/components/icons/logotypes/vershiny-logo";
import { VERSHINY_LOGO_MONO_PATHS } from "@/components/icons/logotypes/vershiny-logo-paths";
import { BrailleLifeLogo } from "@/components/layout/logo/braille-life-logo";
import { useLanguage } from "@/providers/language-provider";
import { TelegramLogotypeMonoIcon } from "@/components/icons";

const JOIN_URL = "https://t.me/+cgrvXV-BbBJmMzYy";
const CONTACT_URL = "https://t.me/niyaz_gimadiev";

const SOCIALS = [
  { label: "Telegram", href: "https://t.me/vershiny_top" },
  { label: "ВКонтакте", href: "https://vk.ru/vershiny_top" },
  { label: "Max", href: "https://max.ru/channel_vershiny_top" },
] as const;

export function CtaSection() {
  const { t } = useLanguage();

  return (
    <section className="py-24 md:py-32">
      <Container>
        <div className="relative isolate overflow-hidden px-4 py-16 sm:px-8 md:py-24">
          <BrailleLifeLogo
            paths={VERSHINY_LOGO_MONO_PATHS}
            viewBox="0 0 1200 300"
            accent="#336DFF"
            className="pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[min(1100px,150%)] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-[0.08] text-(--on-bg-high)"
          />

          <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <h2 className="break-words text-display-5 leading-[1.05] [overflow-wrap:anywhere] sm:text-display-3 md:text-display-2">
              {t("vershiny.cta_title")}
            </h2>
            <VershinyLogo className="mt-12 h-16 w-auto sm:h-24" />
            <p className="mt-5 max-w-xl break-words text-body-2 leading-relaxed text-(--on-bg-medium)">
              {t("vershiny.cta_subtitle")}
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-2">
              <Button size="large" asChild>
                <a href={JOIN_URL} target="_blank" rel="noopener noreferrer">
                  {t("vershiny.cta_join")}
                  <ArrowRight />
                </a>
              </Button>
              <Button size="large" variant="text" asChild>
                <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer">
                  <TelegramLogotypeMonoIcon />
                  {t("vershiny.cta_contact")}
                </a>
              </Button>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-body-4 text-(--on-bg-medium)">
              {SOCIALS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline-offset-4 transition-colors hover:text-(--on-bg-high) hover:underline"
                >
                  {s.label}
                  <ArrowUpRight className="size-3 opacity-50" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
