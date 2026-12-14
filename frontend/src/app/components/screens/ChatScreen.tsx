import { useState } from "react";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

/** Renders the user chat thread and message composer. */
export function ChatScreen() {
  const { t } = useI18n();
  const { messages, sendMessage } = useAppData();
  const [input, setInput] = useState("");

  return (
    <div className="chat-layout flex min-h-full flex-col bg-[#f7f4ef] px-4 pb-6 pt-6">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("chatTitle")}</h1>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pb-4">
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.sender === "me" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[78%] rounded-[20px] px-4 py-3 text-sm leading-6 shadow-[0_8px_18px_rgba(43,37,28,0.05)] ${
                message.sender === "me" ? "bg-[#a9c8b5] text-stone-900" : "bg-white text-stone-800"
              }`}
            >
              {message.text}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-auto flex items-end gap-3 rounded-[22px] bg-white p-3 shadow-[0_14px_28px_rgba(43,37,28,0.06)]">
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={t("typeMessage")}
          rows={1}
          className="max-h-28 min-h-[48px] flex-1 resize-none rounded-[16px] bg-[#f7f4ef] px-4 py-3 text-sm text-stone-800 outline-none"
        />
        <button
          type="button"
          onClick={async () => {
            if (!input.trim()) return;
            await sendMessage(input.trim());
            setInput("");
          }}
          className="rounded-[16px] bg-[#a9c8b5] px-4 py-3 text-sm font-semibold text-stone-900"
        >
          {t("send")}
        </button>
      </div>
    </div>
  );
}
