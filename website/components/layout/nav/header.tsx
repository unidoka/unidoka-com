"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/layout/logo/logo";
import { Button } from "@/components/ui/button";
import { NavLink } from "./nav-link";
import { User, CaretLeftIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useUser } from "@/entities/user/model/user-context";
import { useState, useEffect, useRef, useMemo, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminSecret } from "@/hooks/use-admin-secret";
import { crossSubdomainUrl, currentSubdomain, rootDomainUrl } from "@/utils/root-domain";
import { useLanguage } from "@/providers/language-provider";
import { ORDER_CYCLE_KEYS } from "@/entities/i18n/header";
import { FloatingMenu } from "./floating-menu";
import { CycleText } from "./cycle-text";
import { QuickOrderDialog } from "@/components/ui/quick-order-dialog";
import { TelemostStackIcon } from "@/components/icons/telemost-stack-icon";
import { Container } from "@/components/ui/container";
import { AmorfaLogo } from "@/components/icons/logotypes/amorfa-logo";
import { VershinyLogoIcon } from "@/components/icons/logotypes/vershiny-logo-icon";
import AnimatedAmorfaLogo from "@/components/icons/logotypes/animated-amorfa-logo";
import { GrowSpecialIcon } from "@/components/icons/special/grow-special-icon";
import { GlobalSearchDialog } from "@/components/layout/search/global-search-dialog";

interface NavItem {
  href: string;
  labelKey: string;
  fallback: string;
  icon?: ReactNode;
}

const NAV_LINKS: NavItem[] = [
  { href: "/events", labelKey: "nav.events", fallback: "События" },
  { href: "/solutions", labelKey: "nav.solutions", fallback: "Решения" },
  {
    href: "/amorfa",
    labelKey: "nav.amorfa",
    fallback: "Amorfa",
  },
  { href: "/blog", labelKey: "nav.blog", fallback: "Блог" },
  {
    href: "/vershiny_top",
    labelKey: "nav.vershiny",
    fallback: "Вершины",
  },
];

const BACK_MAP: Record<string, { href: string; labelKey: string; fallback: string }> = {
  events: { href: "/events", labelKey: "nav.events", fallback: "События" },
  solutions: { href: "/solutions", labelKey: "nav.solutions", fallback: "Решения" },
  amorfa: { href: "/amorfa", labelKey: "nav.amorfa", fallback: "Amorfa" },
  blog: { href: "/blog", labelKey: "nav.blog", fallback: "Блог" },
  vershiny_top: { href: "/vershiny_top", labelKey: "nav.vershiny", fallback: "Вершины" },
};

function useBackTarget() {
  const pathname = usePathname() || "";
  const { t } = useLanguage();
  return useMemo(() => {
    const stripped = pathname.replace(/^\/en(?=\/|$)/, "");
    const segs = stripped.split("/").filter(Boolean);
    if (segs.length < 2) return null;
    const entry = BACK_MAP[segs[0]];
    if (!entry) return null;
    const v = t(entry.labelKey);
    return {
      href: entry.href,
      label: v === entry.labelKey ? entry.fallback : v,
    };
  }, [pathname, t]);
}

export default function Header() {
  const { user, isLoading, logout } = useUser();
  const { lang, t } = useLanguage();
  const back = useBackTarget();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isPrivateArea, setIsPrivateArea] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname() || "";

  useEffect(() => {
    setIsPrivateArea(
      /^\/(admin|app)(\/|$)/.test(pathname) ||
        currentSubdomain() === "admin" ||
        currentSubdomain() === "app",
    );
  }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    const onDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [profileOpen]);

  const isAdmin = user?.role === "admin" || user?.role === "root";
  const { secret: adminSecret } = useAdminSecret(isAdmin);

  const adminHref = adminSecret
    ? crossSubdomainUrl("admin", `/${adminSecret}`)
    : null;
  const profileHref = crossSubdomainUrl("app", "/profile");

  const withLocale = (path: string) => {
    if (lang !== "en") return path;
    return path === "/" ? "/en" : `/en${path}`;
  };
  const rootLink = (path: string) => rootDomainUrl(withLocale(path));
  const logoHref = rootLink("/");

  const shadowStyle = isScrolled
    ? { boxShadow: "0 12px 32px -8px rgba(0,0,0,0.12), 0 4px 12px -4px rgba(0,0,0,0.04)" }
    : { boxShadow: "0 6px 20px -6px rgba(0,0,0,0.08), 0 2px 8px -2px rgba(0,0,0,0.02)" };

  const navLinkClass = "inline-flex items-center gap-1.5 h-8 px-2.5 text-[13px] leading-none whitespace-nowrap transition-colors";
  const navActiveClass = "text-(--on-bg-high) ";
  const navInactiveClass = "text-(--on-bg-medium) hover:text-(--on-bg-high)";

  const tr = (key: string, fallback: string) => {
    const v = t(key);
    return v === key ? fallback : v;
  };

  const profileVariants = {
    hidden: { opacity: 0, y: -8, scale: 0.96, originY: 0 },
    visible: { opacity: 1, y: 0, scale: 1 },
  };
  const premiumSpring = { type: "spring" as const, stiffness: 400, damping: 30, mass: 0.7 };

  return (
    <header className="sticky top-0 left-0 right-0 z-50 w-full px-3 pt-3 pointer-events-none">
      <div className="mx-auto max-w-7xl w-full pointer-events-auto">
        <Container className="grid grid-cols-1 sm:grid-cols-[1fr_2fr_1fr] items-center justify-center gap-3">

          {/* Left: Back Button */}
          <div className="hidden sm:flex min-w-0 items-center">
            <AnimatePresence initial={false}>
              {back && (
                <motion.div
                  key={back.href}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Button
                    variant="tonal-card"
                    size="small"
                    shape="square"
                    asChild
                    className="h-12! gap-1.5 pl-4 pr-5 rounded-2xl border-none bg-card"
                    style={shadowStyle}
                  >
                    <Link href={rootLink(back.href)}>
                      <CaretLeftIcon className="size-4" weight="bold" />
                      <span className="text-[13px]  truncate max-w-[120px]">
                        {back.label}
                      </span>
                    </Link>
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Center: Main Dock */}
          <div
            className="bg-card mx-auto flex items-center h-12 w-fit pl-5 pr-2 rounded-2xl gap-2 transition-shadow duration-300"
            style={shadowStyle}
          >
            <Link href={logoHref} className="inline-flex items-center">
              <motion.span
                initial={{ opacity: 0, scale: 0.82, filter: "blur(6px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.12 }}
                className="inline-flex items-center"
              >
                <Logo className="!h-5" />
              </motion.span>
            </Link>

            <nav className="hidden lg:flex items-center h-8 ml-2">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.href}
                  href={rootLink(item.href)}
                  className={navLinkClass}
                  activeClassName={navActiveClass}
                  inactiveClassName={navInactiveClass}
                >
                  {item.icon && <span className="[&>svg]:size-4 flex items-center justify-center">{item.icon}</span>}
                  {tr(item.labelKey, item.fallback)}
                </NavLink>
              ))}
            </nav>

            {!isPrivateArea && (
              <Button
                variant="text"
                size="icon-small"
                shape="square"
                className="size-9 rounded-xl hover:bg-(--state-hover) transition-colors"
                onClick={() => setSearchOpen(true)}
                aria-label={tr("search.trigger", "Поиск по сайту")}
                title={tr("search.trigger", "Поиск по сайту")}
              >
                <MagnifyingGlassIcon className="size-[18px]" />
              </Button>
            )}

            {isLoading ? (
              <Skeleton className="size-9 rounded-xl ml-1" />
            ) : (
              <div className="relative ml-1" ref={profileRef}>
                <Button
                  variant="text"
                  size="icon-small"
                  shape="square"
                  className="size-9 rounded-xl hover:bg-(--state-hover) transition-colors"
                  onClick={() => setProfileOpen((v) => !v)}
                >
                  <User className="size-[18px]" />
                </Button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      variants={profileVariants}
                      initial="hidden"
                      animate="visible"
                      exit="hidden"
                      transition={premiumSpring}
                      className="absolute top-full right-0 mt-4 w-[260px] sm:w-64 rounded-2xl border border-(--outline) bg-card p-2 flex flex-col gap-1 z-[9999] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.15)] origin-top-right"
                    >
                      <div className="absolute -top-1.5 right-[18px] w-3 h-3 rotate-45 bg-card border-t border-l border-(--outline)" />

                      <div className="relative z-10 flex flex-col gap-1">
                        {user ? (
                          <>
                            <Link
                              href={profileHref}
                              prefetch={false}
                              onClick={() => setProfileOpen(false)}
                              className="block px-4 py-3 rounded-xl text-[15px]  text-center text-(--on-bg-high) hover:bg-(--state-hover) transition-colors"
                            >
                              {tr("nav.profile", "Профиль")}
                            </Link>
                            {isAdmin && adminHref && (
                              <Link
                                href={adminHref}
                                onClick={() => setProfileOpen(false)}
                                className="block px-4 py-3 rounded-xl text-[15px]  text-center text-(--on-bg-high) hover:bg-(--state-hover) transition-colors"
                              >
                                {tr("nav.admin", "Админ-панель")}
                              </Link>
                            )}
                            <button
                              onClick={() => {
                                logout();
                                setProfileOpen(false);
                              }}
                              className="block w-full px-4 py-3 rounded-xl text-[15px]  text-center text-(--on-bg-high) hover:bg-(--state-hover) transition-colors"
                            >
                              {tr("nav.logout", "Выйти")}
                            </button>
                          </>
                        ) : (
                          <>
                            <Link
                              href={rootLink("/login")}
                              onClick={() => setProfileOpen(false)}
                              className="block px-4 py-3 rounded-xl text-[15px]  text-center text-(--on-bg-high) hover:bg-(--state-hover) transition-colors"
                            >
                              {tr("nav.login", "Войти")}
                            </Link>
                            <Link
                              href={rootLink("/register")}
                              onClick={() => setProfileOpen(false)}
                              className="block px-4 py-3 rounded-xl text-[15px]  text-center text-(--on-bg-high) hover:bg-(--state-hover) transition-colors"
                            >
                              {tr("nav.register", "Регистрация")}
                            </Link>
                          </>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="hidden sm:flex lg:hidden ml-1">
              <FloatingMenu position="top" />
            </div>
          </div>

          {/* Right: CTA */}
          <div className="hidden sm:flex min-w-0 justify-end">
            <QuickOrderDialog>
              <Button
                size="small"
                shape="square"
                variant="tonal-card"
                className="h-12! w-fit justify-center gap-2 pl-2 pr-4 rounded-2xl border-none bg-card"
                style={shadowStyle}
              >
                <GrowSpecialIcon animated className="size-7!" />
                <CycleText
                  labels={ORDER_CYCLE_KEYS.map((key) => t(key))}
                />
              </Button>
            </QuickOrderDialog>
          </div>

        </Container>
      </div>
      {!isPrivateArea && (
        <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      )}
    </header>
  );
}
