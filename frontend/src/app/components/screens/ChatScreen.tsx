import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import type { ChatMessage } from "../../types";
import { ProtectedImage } from "../items/ProtectedImage";

function Picks({ items }: { items: NonNullable<ChatMessage["picks"]> }) {
  const { t } = useI18n();
  const { createOutfit } = useAppData();
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {items.map(item => (
          <div className="w-16 text-xs" key={item.id}>
            {item.image && <ProtectedImage src={item.image} alt="" className="mb-1 h-20 w-16 rounded-xl object-cover" />}
            {item.name}
          </div>
        ))}
      </div>
      <button className="mt-3 rounded-full bg-[#315744] px-4 py-2 text-sm text-white disabled:opacity-60"
        disabled={status === "saving" || status === "saved"}
        onClick={async () => {
          setStatus("saving");
          try {
            await createOutfit(items.map(item => item.id), "AI Stylist");
            setStatus("saved");
          } catch { setStatus("error"); }
        }}>
        {status === "saved" ? t("aiSaved") : t("saveOutfit")}
      </button>
      {status === "error" && <p role="alert">{t("aiSaveError")}</p>}
    </div>
  );
}

export function ChatScreen() {
  const { t, language } = useI18n();
  const { messages, askStylist } = useAppData();
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [messages, pending]);

  async function send() {
    if (pending || !input.trim()) return;
    setPending(true);
    setError("");
    try {
      await askStylist(input.trim(), language);
      setInput("");
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : "";
      setError(t(code === "stylist_limit" ? "aiLimit" : code === "private_question" ? "aiPrivacy" : "aiOffline"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="chat-layout flex h-full flex-col bg-[#f7f4ef] px-4 py-4">
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-[#315744]">
        <Sparkles aria-hidden="true" /> AI Stylist
      </h1>
      <div ref={thread} role="log" className="my-3 min-h-0 flex-1 space-y-3 overflow-y-auto">
        {!messages.length && <div className="flex flex-wrap gap-2">
          {(["aiToday", "aiDate", "aiAnalyze", "aiShop"] as const).map(key => (
            <button key={key} disabled={pending} className="rounded-2xl border border-[#dcece1] bg-white px-4 py-3 text-sm text-[#315744]"
              onClick={() => { setInput(t(key)); setError(""); }}>{t(key)}</button>
          ))}
        </div>}
        {messages.map(message => (
          <div key={message.id} className={message.sender === "me" ? "flex justify-end" : "flex"}>
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-[20px] px-4 py-3 text-sm leading-6 text-stone-900 [overflow-wrap:anywhere] ${message.sender === "me" ? "bg-[#a9c8b5]" : "bg-white"}`}>
              {message.text}
              {!!message.picks?.length && <Picks items={message.picks} />}
            </div>
          </div>
        ))}
        {pending && <p role="status">{t("loading")}</p>}
      </div>
      {error && <p role="alert" className="mb-2 text-sm text-red-800">{error}</p>}
      <p className="mb-2 text-xs leading-5 text-stone-600">{t("aiNotice")}</p>
      <div className="flex items-end gap-2 rounded-[22px] bg-white p-3">
        <textarea value={input} disabled={pending} maxLength={300} aria-label={t("typeMessage")}
          onChange={event => { setInput(event.target.value); setError(""); }}
          placeholder={t("typeMessage")} className="min-h-12 min-w-0 flex-1 resize-none rounded-2xl bg-[#f7f4ef] px-3 py-2 text-base" />
        <button type="button" disabled={pending || !input.trim()} onClick={send}
          className="rounded-2xl bg-[#315744] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{t("send")}</button>
      </div>
    </div>
  );
}
