"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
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
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { SignOutButton } from "./sign-out-button";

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
  href: "/practice-exams",
  label: "Practice exams",
  shortLabel: "Exams",
  icon: ClipboardCheck,
};
const INTERVIEW: NavItem = { href: "/interview", label: "Mock interview", icon: Mic };
const ENGLISH: NavItem = { href: "/english", label: "Reading and writing", icon: PencilLine };
const STATE: NavItem = { href: "/state", label: "Your state", icon: Landmark };
const PROGRESS: NavItem = { href: "/progress", label: "Progress", icon: LineChart };
const TUTOR: NavItem = { href: "/tutor", label: "Tutor", icon: MessageCircle };
const BILLING: NavItem = { href: "/billing", label: "Billing", icon: CreditCard };
const SETTINGS: NavItem = { href: "/settings", label: "Settings", icon: Settings };

const MAIN = [EXAM, EXAMS, INTERVIEW, QUESTIONS, ENGLISH, STATE, TUTOR, PROGRESS];
/** At the bottom of the sidebar on desktop. */
const ACCOUNT = [BILLING, SETTINGS];
/** Phones have room for four tabs; the rest is in the "More" sheet. */
const TABS = [EXAM, EXAMS, QUESTIONS, TUTOR];
const MORE = [INTERVIEW, ENGLISH, STATE, PROGRESS, ...ACCOUNT];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function NavLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "press flex min-h-11 items-center gap-3 rounded-lg px-3 text-body lg:min-h-10 lg:text-small",
        active
          ? "bg-fill font-medium text-foreground"
          : "text-muted hover:bg-fill hover:text-foreground",
      )}
    >
      <Icon className={cn("h-5 w-5", active && "text-brand-text")} strokeWidth={1.5} aria-hidden />
      {item.label}
    </Link>
  );
}

function NavList({
  items,
  pathname,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.href}>
          <NavLink item={item} active={isActive(pathname, item.href)} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

/** Desktop navigation (1024px and up). */
export function Sidebar() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex h-full flex-col overflow-y-auto px-4 pb-4">
      <Link
        href="/exam"
        className="flex h-14 shrink-0 items-center px-3 text-title-3 text-foreground"
      >
        StudyOS
      </Link>

      <div className="mt-4">
        <NavList items={MAIN} pathname={pathname} />
      </div>

      <div className="mt-auto pt-6">
        <NavList items={ACCOUNT} pathname={pathname} />
      </div>
    </nav>
  );
}

const tabClass =
  "press relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-caption";
// The top line marks the current tab without relying on colour.
const tabActiveClass =
  "text-brand-text before:absolute before:inset-x-4 before:-top-px before:h-0.5 before:rounded-full before:bg-brand";

/** Bottom bar below 1024px: four tabs, the rest in the "More" sheet. */
export function MobileTabBar() {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const moreActive = MORE.some((item) => isActive(pathname, item.href));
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
      <nav aria-label="Main" className="mx-auto flex max-w-xl items-stretch px-2">
        {TABS.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(tabClass, active ? tabActiveClass : "text-muted")}
            >
              <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              {item.shortLabel ?? item.label}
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
          More
        </button>
      </nav>

      <dialog
        ref={sheet}
        aria-label="More"
        className="sheet"
        onClick={(event) => {
          // A click on the dialog element itself is a click outside its content.
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="flex flex-col gap-1">
          <NavList items={MORE} pathname={pathname} onNavigate={close} />
          <div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-2">
            <SignOutButton className="min-h-11" />
            <button
              type="button"
              onClick={close}
              className="press min-h-11 text-small font-medium text-brand-text"
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
