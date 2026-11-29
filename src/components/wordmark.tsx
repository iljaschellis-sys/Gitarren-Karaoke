import { Link } from "@tanstack/react-router";
import { BRAND, useI18n } from "@/lib/i18n";

export function Wordmark({ tone = "light", to = "/" }: { tone?: "light" | "dark"; to?: "/" | "/tv" }) {
  const { copy } = useI18n();
  const className = "inline-flex min-h-11 items-center gap-2.5 rounded-full pr-2";
  const inner = (
    <>
      <img src="/brand/mark.jpg" alt="" width={231} height={242} className="size-12 shrink-0 rounded-full object-cover" />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-lg font-medium tracking-tight sm:text-xl ${tone === "dark" ? "text-cream" : "text-ink dark:text-cream"}`}
        >
          {copy.appName}
        </span>
        <span className={`mt-1 text-xs ${tone === "dark" ? "text-cream/70" : "text-muted dark:text-cream/70"}`}>{BRAND}</span>
      </span>
    </>
  );

  if (to === "/tv") {
    return (
      <Link to="/tv" className={className}>
        {inner}
      </Link>
    );
  }

  return (
    <Link to="/" className={className}>
      {inner}
    </Link>
  );
}
