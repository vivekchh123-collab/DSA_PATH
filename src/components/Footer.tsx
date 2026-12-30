"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  EMOJI,
  FeedbackModal,
  useFeedback,
  useRotate,
} from "@/components/Feedback";

type Item = [name: string, href: string];
const LEGAL: Item[] = [
  ["Terms", "/terms"],
  ["Privacy", "/privacy"],
  ["Security", "/security"],
];
const HELP: Item[] = [
  ["Status", "/status"],
  ["Docs", "/docs"],
  ["Contact", "/contact"],
];
const SOCIAL: Item[] = [
  ["LinkedIn", "https://www.linkedin.com/in/vivek-chaurasiya-4417053a3"],
  ["Instagram", "https://www.instagram.com/vivek_chaurasiya29/"],
  ["Email", "mailto:vivekchh123@gmail.com"],
];
const COLUMNS: [string, Item[]][] = [
  ["Resources", HELP],
  ["Legal", LEGAL],
  ["Connect", SOCIAL],
];
const INFO_PAGES = [...LEGAL, ...HELP].map(([, href]) => href);
const LINK = "rounded py-1 text-slate-400 transition-colors hover:text-white";

function Logo({ className }: { className: string }) {
  return (
    <Link href="/" className="shrink-0 rounded" aria-label="DSA Path home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-wordmark.png" alt="" className={`w-auto ${className}`} />
    </Link>
  );
}

// full = the large footer at the end of the info pages.
// Without it, this is the slim bar that stays on screen around the app.
export default function Footer({ full = false }: { full?: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const { data, reload } = useFeedback();
  const items = data?.items ?? [];
  const idx = useRotate(items.length);
  const cur = items[idx];

  // info pages draw their own full footer, so the slim bar steps aside there
  if (!full && INFO_PAGES.includes(path)) return null;

  const copyright = `© ${new Date().getFullYear()} DSA Path, Inc.`;

  const feedbackButton = (
    <button
      onClick={() => setOpen(true)}
      className="shrink-0 rounded-md border border-glow/40 px-3 py-1.5 text-sm font-medium text-glow transition-colors hover:border-glow hover:bg-glow/10"
    >
      Feedback
    </button>
  );

  const rating = (
    <button
      onClick={() => setOpen(true)}
      className="min-w-0 max-w-full rounded text-left text-xs"
      aria-label="Read all feedback"
    >
      {cur ? (
        <span key={idx} className="fade-up block truncate text-slate-300">
          <span aria-hidden>{EMOJI[cur.rating - 1]}</span>{" "}
          <strong className="font-semibold">{cur.name}</strong> rated{" "}
          {cur.rating}/5
          {cur.comment && (
            <span className="ml-2 text-slate-400">“{cur.comment}”</span>
          )}
        </span>
      ) : (
        <span className="text-slate-400">Share your feedback</span>
      )}
    </button>
  );

  return (
    <>
      {full ? (
        <footer className="border-t border-line">
          <div className="mx-auto max-w-5xl px-4 py-10">
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
              <div className="col-span-full flex flex-col items-start gap-3 md:col-span-1">
                <Logo className="h-14" />
                <p className="max-w-xs text-sm text-slate-400">
                  Know exactly what to solve next on LeetCode.
                </p>
                {feedbackButton}
              </div>
              {COLUMNS.map(([title, links]) => (
                <nav key={title} aria-label={title}>
                  <h2 className="mb-3 text-sm font-semibold text-white">
                    {title}
                  </h2>
                  <ul className="space-y-2 text-sm">
                    {links.map(([name, href]) => (
                      <li key={href}>
                        {href.startsWith("/") ? (
                          <Link
                            href={href}
                            className={LINK}
                            aria-current={path === href ? "page" : undefined}
                          >
                            {name}
                          </Link>
                        ) : (
                          <a
                            href={href}
                            className={LINK}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {name}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
            <div className="mt-10 flex flex-col gap-3 border-t border-line pt-5 text-xs text-slate-400 md:flex-row md:items-center md:justify-between">
              <p>{copyright} All rights reserved.</p>
              <div className="min-w-0 md:max-w-sm">{rating}</div>
              <p>Not affiliated with LeetCode.</p>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="sticky bottom-0 z-30 shrink-0 border-t border-line bg-ink">
          <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2 xl:flex-nowrap">
            <div className="flex items-center gap-3">
              <Logo className="h-7" />
              <span className="whitespace-nowrap text-xs text-slate-400">
                {copyright}
              </span>
            </div>
            <div className="order-last flex w-full min-w-0 xl:order-none xl:w-auto xl:flex-1 xl:border-l xl:border-line xl:pl-5">
              {rating}
            </div>
            <nav
              aria-label="Footer"
              className="order-last flex w-full flex-wrap gap-x-5 text-xs xl:order-none xl:w-auto"
            >
              {[...LEGAL, ...HELP].map(([name, href]) => (
                <Link key={href} href={href} className={LINK}>
                  {name}
                </Link>
              ))}
            </nav>
            <div className="ml-auto xl:ml-0">{feedbackButton}</div>
          </div>
        </footer>
      )}
      <FeedbackModal open={open} onClose={close} data={data} reload={reload} />
    </>
  );
}
