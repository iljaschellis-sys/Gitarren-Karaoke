import type { RefObject } from "react";
import { Check, Delete, Languages, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export type KeyboardLayout = "ru" | "en";

const DIGIT_ROW = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

const RU_ROWS = [
  ["й", "ц", "у", "к", "е", "н", "г", "ш", "щ", "з", "х", "ъ"],
  ["ф", "ы", "в", "а", "п", "р", "о", "л", "д", "ж", "э"],
  ["я", "ч", "с", "м", "и", "т", "ь", "б", "ю", "ё"],
];

const EN_ROWS = [
  ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "-"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l", "'"],
  ["z", "x", "c", "v", "b", "n", "m", "."],
];

export function TvKeyboard({
  value,
  onChange,
  onDone,
  layout,
  onLayoutChange,
  firstKeyRef,
}: {
  value: string;
  onChange: (next: string) => void;
  onDone: () => void;
  layout: KeyboardLayout;
  onLayoutChange: (next: KeyboardLayout) => void;
  firstKeyRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { copy } = useI18n();
  const rows = layout === "ru" ? RU_ROWS : EN_ROWS;

  function appendChar(char: string) {
    onChange(`${value}${char}`);
  }

  function backspace() {
    if (!value) return;
    const chars = [...value];
    chars.pop();
    onChange(chars.join(""));
  }

  function addSpace() {
    if (!value || value.endsWith(" ")) return;
    onChange(`${value} `);
  }

  return (
    <section
      aria-label={copy.keyboardOpen}
      className="flex flex-col gap-1.5 rounded-2xl border border-cream/20 bg-panel p-3 text-cream shadow-lg"
    >
      <div className="flex gap-1.5">
        {DIGIT_ROW.map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => appendChar(digit)}
            className="flex h-11 min-w-0 flex-1 items-center justify-center rounded-xl border border-cream/15 bg-night text-base font-medium text-cream hover:border-gold/60"
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          aria-label={copy.keyboardBackspace}
          onClick={backspace}
          className="flex h-11 min-w-0 flex-[2] items-center justify-center gap-1.5 rounded-xl border border-cream/20 bg-night px-2 text-sm font-medium text-gold hover:border-gold/60"
        >
          <Delete className="size-5" />
        </button>
      </div>

      {rows.map((row, rowIndex) => (
        <div key={`${layout}-${rowIndex}`} className="flex gap-1.5">
          {row.map((char, charIndex) => (
            <button
              key={char}
              ref={rowIndex === 0 && charIndex === 0 ? firstKeyRef : undefined}
              type="button"
              onClick={() => appendChar(char)}
              className="flex h-11 min-w-0 flex-1 items-center justify-center rounded-xl border border-cream/15 bg-night text-lg font-medium text-cream hover:border-gold/60"
            >
              {char}
            </button>
          ))}
        </div>
      ))}

      <div className="flex flex-wrap gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onLayoutChange(layout === "ru" ? "en" : "ru")}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-gold/60 bg-night px-4 text-sm font-semibold text-cream"
        >
          <Languages className="size-4 text-gold" />
          <span className={layout === "ru" ? "text-gold" : "text-cream/55"}>{copy.keyboardSwitchToRu}</span>
          <span className="text-cream/40">/</span>
          <span className={layout === "en" ? "text-gold" : "text-cream/55"}>{copy.keyboardSwitchToEn}</span>
        </button>
        <button
          type="button"
          onClick={addSpace}
          className="flex h-11 min-w-28 flex-1 items-center justify-center rounded-xl border border-cream/15 bg-night px-4 text-sm font-medium text-cream hover:border-gold/60"
        >
          {copy.keyboardSpace}
        </button>
        <button
          type="button"
          aria-label={copy.keyboardClear}
          onClick={() => onChange("")}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-cream/15 bg-night px-3.5 text-sm font-medium text-cream/90 hover:border-gold/60"
        >
          <Trash2 className="size-4" />
          <span className="hidden sm:inline">{copy.keyboardClear}</span>
        </button>
        <button
          type="button"
          onClick={onDone}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-wood px-4 text-sm font-semibold text-cream transition-colors hover:bg-wood-deep"
        >
          <Check className="size-4" />
          <span>{copy.keyboardClose}</span>
        </button>
      </div>
    </section>
  );
}
