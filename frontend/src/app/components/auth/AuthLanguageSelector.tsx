import { ChevronDown, Globe } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n, type SupportedLanguage } from "../../i18n";

const languages: SupportedLanguage[] = ["zh", "en", "ja" /*, "th" */];
const selfLabels: Record<SupportedLanguage, string> = {
  zh: "中文",
  en: "English",
  ja: "日本語",
  // th: "ไทย",
};

/** Renders the auth-screen language picker with keyboard and outside-click handling. */
export function AuthLanguageSelector() {
  const { language, setLanguage, t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, languages.indexOf(language)));
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const localizedLabels = useMemo<Record<SupportedLanguage, string>>(() => {
    switch (language) {
      case "zh":
        return {
          zh: "中文",
          en: "英文",
          ja: "日文",
          // th: "泰文",
        };
      case "ja":
        return {
          zh: "中国語",
          en: "英語",
          ja: "日本語",
          // th: "タイ語",
        };
      /*
      case "th":
        return {
          zh: "ภาษาจีน",
          en: "ภาษาอังกฤษ",
          ja: "ภาษาญี่ปุ่น",
          // th: "ภาษาไทย",
        };
      */
      case "en":
      default:
        return {
          zh: "Chinese",
          en: "English",
          ja: "Japanese",
          // th: "Thai",
        };
    }
  }, [language]);

  const compactLabels = useMemo<Record<SupportedLanguage, string>>(() => {
    switch (language) {
      case "zh":
        return {
          zh: "中文",
          en: "英文",
          ja: "日文",
          // th: "泰文",
        };
      case "ja":
        return {
          zh: "中国語",
          en: "英語",
          ja: "日本語",
          // th: "タイ語",
        };
      /*
      case "th":
        return {
          zh: "จีน",
          en: "อังกฤษ",
          ja: "ญี่ปุ่น",
          // th: "ไทย",
        };
      */
      case "en":
      default:
        return {
          zh: "Chinese",
          en: "English",
          ja: "Japanese",
          // th: "Thai",
        };
    }
  }, [language]);

  useEffect(() => {
    if (!isOpen) return;

    window.setTimeout(() => menuRef.current?.focus(), 0);

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, language]);

  function selectLanguage(nextLanguage: SupportedLanguage) {
    setLanguage(nextLanguage);
    setIsOpen(false);
    buttonRef.current?.focus();
  }

  function openMenu() {
    setActiveIndex(Math.max(0, languages.indexOf(language)));
    setIsOpen(true);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openMenu();
      return;
    }

    if (!isOpen) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % languages.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + languages.length) % languages.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectLanguage(languages[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      buttonRef.current?.focus();
    }
  }

  return (
    <div ref={rootRef} className="relative ml-auto w-fit" onKeyDown={handleKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t("auth.language")}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={() => {
          if (isOpen) {
            setIsOpen(false);
          } else {
            openMenu();
          }
        }}
        className="flex h-9 min-w-[104px] items-center justify-end gap-1.5 rounded-xl border border-black/5 bg-stone-50 px-3 text-xs font-medium text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-[#dbe7df]"
      >
        <Globe className="h-3.5 w-3.5 text-slate-400" />
        <span className="truncate">{compactLabels[language]}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {isOpen ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={t("auth.language")}
          tabIndex={-1}
          className="absolute right-0 top-full z-50 mt-2 max-h-44 w-40 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.10)] outline-none"
        >
          <div className="grid gap-1">
            {languages.map((entry) => (
              <button
                key={entry}
                type="button"
                role="menuitemradio"
                aria-label={selfLabels[entry]}
                aria-checked={language === entry}
                onMouseEnter={() => setActiveIndex(languages.indexOf(entry))}
                onClick={() => selectLanguage(entry)}
                className={`rounded-xl px-3 py-2 text-left text-sm font-medium outline-none transition ${
                  language === entry
                    ? "bg-stone-100 text-slate-900"
                    : activeIndex === languages.indexOf(entry)
                      ? "bg-stone-50 text-slate-900"
                      : "text-slate-600 hover:bg-stone-50 hover:text-slate-900"
                }`}
              >
                {localizedLabels[entry]}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
