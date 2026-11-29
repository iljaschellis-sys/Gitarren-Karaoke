import { useI18n, type Locale } from "@/lib/i18n";

const ORDER: Locale[] = ["en", "ru", "de"];
const CODE: Record<Locale, string> = { en: "EN", ru: "RU", de: "DE" };

export function LangSwitch({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { locale, setLocale, copy } = useI18n();

  return (
    <div
      role="group"
      aria-label={copy.langLabel}
      className={`inline-flex h-11 items-center rounded-full p-1 ${tone === "dark" ? "bg-panel" : "border border-line bg-cream dark:border-cream/15 dark:bg-panel"}`}
    >
      {ORDER.map((id) => {
        const selected = locale === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={selected}
            aria-label={copy.langName[id]}
            onClick={() => setLocale(id)}
            className={`h-9 min-w-11 rounded-full px-2 text-xs font-semibold tracking-wide ${
              selected ? "bg-wood text-cream" : tone === "dark" ? "text-cream" : "text-muted dark:text-cream/80"
            }`}
          >
            {CODE[id]}
          </button>
        );
      })}
    </div>
  );
}
