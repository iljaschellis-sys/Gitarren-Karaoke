import { Moon, Sun } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

export function ThemeSwitch() {
  const { theme, toggleTheme } = useTheme();
  const { copy } = useI18n();
  const isDark = theme === "dark";
  const label = isDark ? copy.lightTheme : copy.darkTheme;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={label}
      title={label}
      className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-cream px-3 text-sm font-medium text-ink transition-colors hover:border-wood dark:border-cream/20 dark:bg-panel dark:text-cream dark:hover:border-gold"
    >
      {isDark ? <Sun className="size-4 text-gold" /> : <Moon className="size-4 text-muted" />}
      <span className="hidden sm:inline whitespace-nowrap">{isDark ? copy.themeLight : copy.themeDark}</span>
    </button>
  );
}
