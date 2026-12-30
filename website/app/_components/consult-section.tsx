"use client";

import { motion, useReducedMotion } from "motion/react";
import { Container } from "@/components/ui/container";
import { Card } from "@/components/ui/card";
import { ConsultForm } from "@/components/consult-form";
import { useLanguage } from "@/providers/language-provider";

const EASE = [0.16, 1, 0.3, 1] as const;

export default function ConsultSection() {
  const { t } = useLanguage();
  const reduce = useReducedMotion();

  const bullets = [
    t("consult.bullet_1"),
    t("consult.bullet_2"),
    t("consult.bullet_3"),
  ];

  const container = {
    hidden: {},
    visible: {
      transition: { staggerChildren: reduce ? 0 : 0.08 },
    },
  };
  const item = {
    hidden: { opacity: 0, y: 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: reduce ? 0 : 0.65, ease: EASE },
    },
  };
  const list = {
    hidden: {},
    visible: {
      transition: { staggerChildren: reduce ? 0 : 0.06 },
    },
  };

  return (
    <section className="py-16 md:py-24">
      <Container>
        <div className="mx-auto grid max-w-[960px] grid-cols-1 items-start gap-10 md:grid-cols-2 md:gap-14">
          <motion.div
            variants={container}
            initial={reduce ? false : "hidden"}
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            <motion.h2
              variants={item}
              className="mb-6 text-display-3 leading-[1.05]! tracking-tight text-(--on-bg-high) md:text-display-2"
            >
              {t("consult.title_prefix")}{" "}
              <span className="text-(--on-bg-medium)">
                {t("consult.title_highlight")}
              </span>
              {t("consult.title_suffix")}
            </motion.h2>
            <motion.p
              variants={item}
              className="mb-8 max-w-[420px] text-body-2 leading-relaxed text-(--on-bg-medium)"
            >
              {t("consult.body")}
            </motion.p>
            <motion.ul
              variants={list}
              className="space-y-3 text-body-3 text-(--on-bg-medium)"
            >
              {bullets.map((line) => (
                <motion.li
                  key={line}
                  variants={item}
                  className="flex items-center gap-3"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-(--on-bg-high)" />
                  {line}
                </motion.li>
              ))}
            </motion.ul>
          </motion.div>

          <motion.div
            initial={
              reduce ? false : { opacity: 0, y: 28, scale: 0.985 }
            }
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: reduce ? 0 : 0.8,
              delay: reduce ? 0 : 0.12,
              ease: EASE,
            }}
          >
            <Card className="rounded-none border border-(--outline) bg-(--card) p-6 ring-0 md:p-8">
              <ConsultForm />
            </Card>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}
