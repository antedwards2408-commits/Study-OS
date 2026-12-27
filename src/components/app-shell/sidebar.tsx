"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, useEffect, useRef } from "react";
import {
  LineChart,
  Settings,
  GraduationCap,
  ListChecks,
  ClipboardCheck,
  MessageCircle,
  Landmark,
  Mic,
  PencilLine,
  CreditCard,
  Ellipsis,
  Headphones,
  CalendarCheck,
  Languages,
  Lock,
  PartyPopper,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SignOutButton } from "./sign-out-button";
import { useT } from "@/components/i18n/lang-provider";

interface NavItem {
  href: string;
  label: string;
  /** Used in the phone tab bar, where space is tight. */
  shortLabel?: string;
  icon: LucideIcon;
}

const EXAM: NavItem = { href: "/exam", label: "Exam prep", shortLabel: "Prep", icon: GraduationCap };
const QUESTIONS: NavItem = { href: "/questions", label: "Question bank", shortLabel: "Questions", icon: ListChecks };
const EXAMS: NavItem = {
  href: "/practice-tests",
  label: "Practice tests",
  shortLabel: "Tests",
  icon: ClipboardCheck,
};
const INTERVIEW: NavItem = { href: "/interview", label: "Mock interview", icon: Mic };
const ENGLISH: NavItem = { href: "/english", label: "Reading and writing", icon: PencilLine };
const WORDS: NavItem = { href: "/words", label: "N-400 words", icon: Languages };
const LISTEN: NavItem = { href: "/listen", label: "Listen", icon: Headphones };
const GUIDE: NavItem = { href: "/guide", label: "Interview day", icon: CalendarCheck };
const STATE: NavItem = { href: "/state", label: "Your state", icon: Landmark };
const PROGRESS: NavItem = { href: "/progress", label: "Progress", icon: LineChart };
const TUTOR: NavItem = { href: "/tutor", label: "Tutor", icon: MessageCircle };
const PASSED: NavItem = { href: "/passed", label: "I passed!", icon: PartyPopper };
const BILLING: NavItem = { href: "/billing", label: "Billing", icon: CreditCard };
const SETTINGS: NavItem = { href: "/settings", label: "Settings", icon: Settings };

const MAIN = [EXAM, EXAMS, INTERVIEW, QUESTIONS, LISTEN, ENGLISH, WORDS, STATE, GUIDE, TUTOR, PROGRESS];
/** At the bottom of the sidebar on desktop. */
const ACCOUNT = [PASSED, BILLING, SETTINGS];
/** Phones have room for four tabs; the rest is in the "More" sheet. */
const TABS = [EXAM, EXAMS, QUESTIONS, TUTOR];
const MORE = [INTERVIEW, LISTEN, ENGLISH, WORDS, STATE, GUIDE, PROGRESS, ...ACCOUNT];

/** Open to everyone: practice test 1, one mock interview and the interview day guide. The rest needs full access and leads to the $10 page without it. */
const FREE = [EXAMS, INTERVIEW, GUIDE, ...ACCOUNT];

function isActive(pathname: string, item: NavItem, paid: boolean) {
  // Without full access the only results there are come from the practice tests page.
  if (!paid && pathname.startsWith("/exam/")) return item === EXAMS;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/** Resolves to whether the learner has full access. */
type Paid = Promise<boolean>;
const target = (item: NavItem, paid: boolean) => (paid || FREE.includes(item) ? item.href : "/pricing");

function LockMark({ className }: { className?: string }) {
  const t = useT();
  return (
    <>
      <Lock className={cn("h-4 w-4 shrink-0", className)} strokeWidth={1.5} aria-hidden />
      <span className="sr-only">{t(", needs full access")}</span>
    </>
  );
}

function NavLink({
  item,
  active,
  paid,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  paid: boolean;
  onNavigate?: () => void;
}) {
  const t = useT();
  const Icon = item.icon;
  return (
    <Link
      href={target(item, paid)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "press flex min-h-11 items-center gap-3 rounded-lg px-3 text-body whitespace-nowrap lg:min-h-10 lg:text-small",
        active
          ? "bg-fill font-medium text-foreground"
          : "text-muted hover:bg-fill hover:text-foreground",
      )}
    >
      <Icon className={cn("h-5 w-5", active && "text-brand-text")} strokeWidth={1.5} aria-hidden />
      {t(item.label)}
      {target(item, paid) !== item.href && <LockMark className="-me-2 ms-auto h-3.5 w-3.5" />}
    </Link>
  );
}

function NavList({
  items,
  pathname,
  paid,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  paid: boolean;
  onNavigate?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.href}>
          <NavLink item={item} active={isActive(pathname, item, paid)} paid={paid} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

/** Desktop navigation (1024px and up). */
export function Sidebar({ paid }: { paid: Paid }) {
  // Not held up by the lookup: until it is in, the menu shows without locks.
  return (
    <Suspense fallback={<SidebarNav paid />}>
      <Known paid={paid} as={SidebarNav} />
    </Suspense>
  );
}

function Known({ paid, as: Nav }: { paid: Paid; as: typeof SidebarNav | typeof TabBar }) {
  return <Nav paid={use(paid)} />;
}

function SidebarNav({ paid }: { paid: boolean }) {
  const t = useT();
  const pathname = usePathname();

  return (
    <nav aria-label={t("Main")} className="flex h-full flex-col overflow-y-auto px-4 pb-4">
      <Link
        href={paid ? "/exam" : "/practice-tests"}
        className="flex h-14 shrink-0 items-center px-3 font-name text-2xl tracking-tight text-brand-text lining-nums"
      >
        {t("PassN400")}
      </Link>

      <div className="mt-4">
        <NavList items={MAIN} pathname={pathname} paid={paid} />
      </div>

      <div className="mt-auto pt-6">
        <NavList items={ACCOUNT} pathname={pathname} paid={paid} />
      </div>
    </nav>
  );
}

const tabClass =
  "press relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-caption";
// The top line marks the current tab without relying on colour.
const tabActiveClass =
  "text-brand-text before:absolute before:inset-x-4 before:-top-px before:h-0.5 before:bg-brand";

/** Bottom bar below 1024px: four tabs, the rest in the "More" sheet. */
export function MobileTabBar({ paid }: { paid: Paid }) {
  return (
    <Suspense fallback={<TabBar paid />}>
      <Known paid={paid} as={TabBar} />
    </Suspense>
  );
}

function TabBar({ paid }: { paid: boolean }) {
  const t = useT();
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const moreActive = MORE.some((item) => isActive(pathname, item, paid));
  const close = () => sheet.current?.close();

  // The sheet is hidden at 1024px. Left open, it would keep the page inert.
  useEffect(() => {
    const desktop = window.matchMedia("(width >= 64rem)");
    const onChange = () => {
      if (desktop.matches) sheet.current?.close();
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <nav aria-label={t("Main")} className="mx-auto flex max-w-xl items-stretch px-2">
        {TABS.map((item) => {
          const active = isActive(pathname, item, paid);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={target(item, paid)}
              aria-current={active ? "page" : undefined}
              className={cn(tabClass, active ? tabActiveClass : "text-muted")}
            >
              <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              {t(item.shortLabel ?? item.label)}
              {target(item, paid) !== item.href && (
                <LockMark className="absolute top-1.5 start-1/2 ms-3 h-3.5 w-3.5" />
              )}
            </Link>
          );
        })}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-current={moreActive ? "true" : undefined}
          onClick={() => sheet.current?.showModal()}
          className={cn(tabClass, moreActive ? tabActiveClass : "text-muted")}
        >
          <Ellipsis className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          {t("More")}
        </button>
      </nav>

      <dialog
        ref={sheet}
        aria-label={t("More")}
        className="sheet"
        onClick={(event) => {
          // A click on the dialog element itself is a click outside its content.
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="flex flex-col gap-1">
          <NavList items={MORE} pathname={pathname} paid={paid} onNavigate={close} />
          <div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-2">
            <SignOutButton className="min-h-11" />
            <button
              type="button"
              onClick={close}
              className="press min-h-11 text-small font-medium text-brand-text"
            >
              {t("Close")}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
