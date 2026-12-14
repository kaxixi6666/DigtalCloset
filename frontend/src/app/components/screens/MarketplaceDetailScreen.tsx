import { ProtectedImage } from "../items/ProtectedImage";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { api } from "../../api";
import { useAppData } from "../../app-data";
import { formatPriceByLanguage } from "../../currency";
import { useI18n } from "../../i18n";
import type { MarketplaceListingDetail, MarketplaceMessage } from "../../types";

/** Renders listing details and the listing-specific message board. */
export function MarketplaceDetailScreen() {
  const { listingId } = useParams();
  return listingId ? <Listing key={listingId} listingId={listingId} /> : null;
}

function Listing({ listingId }: { listingId: string }) {
  const navigate = useNavigate();
  const { language, t } = useI18n();
  const { profile } = useAppData();
  const [listing, setListing] = useState<MarketplaceListingDetail | null>(null);
  const [messages, setMessages] = useState<MarketplaceMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  const [messageState, setMessageState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void api.getMarketplaceListing(listingId).then((data) => {
      if (!cancelled) setListing(data);
    }).catch(() => {
      if (!cancelled) toast.error(t("itemNotFound"));
    }).finally(() => {
      if (!cancelled) setIsLoading(false);
    });
    return () => { cancelled = true; };
  }, [listingId, t]);

  useEffect(() => {
    let cancelled = false;
    void api.getMarketplaceMessages(listingId).then((data) => {
      if (!cancelled) {
        setMessages(data);
        setMessageState("ready");
      }
    }).catch(() => {
      if (!cancelled) setMessageState("failed");
    });
    return () => { cancelled = true; };
  }, [listingId, attempt]);

  const formattedPrice = useMemo(() => {
    if (!listing) return "";
    return formatPriceByLanguage(listing.price, listing.currency, language);
  }, [language, listing]);

  if (isLoading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[#f7f4ef] p-6 text-stone-500">
        {t("loading")}
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[#f7f4ef] p-6">
        <div className="rounded-[24px] bg-white p-8 text-center shadow-[0_12px_30px_rgba(43,37,28,0.06)]">
          <h2 className="text-xl font-semibold text-stone-900">{t("itemNotFound")}</h2>
          <button type="button" onClick={() => navigate("/marketplace")} className="mt-4 text-sm font-medium text-[#7aa890]">
            {t("navMarketplace")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#f7f4ef] pb-8">
      <div className="sticky top-0 z-10 flex items-center gap-3 bg-[#f7f4ef]/90 px-4 py-4 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-stone-700 shadow-[0_8px_18px_rgba(43,37,28,0.07)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="text-base font-semibold text-stone-900">{t("marketplaceDetailTitle")}</span>
      </div>

      <div className="detail-layout space-y-5 px-4">
        <div className="overflow-hidden rounded-[28px] bg-white shadow-[0_14px_36px_rgba(43,37,28,0.08)]">
          <div className="aspect-[0.9] w-full bg-[#ebe3d8]">
            <ProtectedImage thumbnail={false} src={listing.image} alt={listing.name} className="h-full w-full object-cover" />
          </div>
          <div className="p-5">
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-stone-900">{listing.name}</h1>
            <p className="mt-2 text-sm text-stone-500">{t("imageDetails")}</p>
          </div>
        </div>

        <div className="rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
          <div className="grid gap-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("category")}</span>
              <span className="font-semibold text-stone-900">{listing.category}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("seller")}</span>
              <span className="font-semibold text-stone-900">{listing.seller}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("condition")}</span>
              <span className="font-semibold text-stone-900">
                {listing.condition === "Excellent" ? t("excellent") : listing.condition === "Good" ? t("good") : listing.condition}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("distance")}</span>
              <span className="font-semibold text-stone-900">{listing.distance}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("purchaseDate")}</span>
              <span className="font-semibold text-stone-900">{listing.purchaseDate}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("wearCount")}</span>
              <span className="font-semibold text-stone-900">{listing.wearCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500">{t("price")}</span>
              <span className="font-semibold text-stone-900">{formattedPrice}</span>
            </div>
          </div>
        </div>

        <div className="rounded-[24px] bg-white p-5 shadow-[0_14px_36px_rgba(43,37,28,0.06)]">
          <div className="mb-4 text-lg font-semibold text-stone-900">{t("messageBoard")}</div>

          <div className="space-y-3">
            {messageState === "loading" ? <div role="status">{t("loading")}</div> :
            messageState === "failed" ? (
              <div role="alert">
                {t("messagesLoadError")}
                <button type="button" className="ml-3 underline" onClick={() => {
                  setMessageState("loading");
                  setAttempt((previous) => previous + 1);
                }}>{t("auth.retryAccountLoad")}</button>
              </div>
            ) : messages.length === 0 ? (
              <div className="rounded-[18px] bg-[#f7f4ef] px-4 py-5 text-sm text-stone-500">{t("noMessagesYet")}</div>
            ) : (
              messages.map((message) => {
                const isMine = message.authorUserId === profile.id;
                return (
                  <div key={message.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[82%] rounded-[20px] px-4 py-3 text-sm leading-6 shadow-[0_8px_18px_rgba(43,37,28,0.05)] ${
                        isMine ? "bg-[#a9c8b5] text-stone-900" : "bg-[#f7f4ef] text-stone-800"
                      }`}
                    >
                      <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-stone-500">{message.authorName}</div>
                      <div>{message.text}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 flex items-end gap-3 rounded-[22px] bg-[#f7f4ef] p-3">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t("leaveMessage")}
              rows={1}
              className="max-h-28 min-h-[48px] flex-1 resize-none rounded-[16px] bg-white px-4 py-3 text-sm text-stone-800 outline-none"
            />
            <button
              type="button"
              disabled={isSending || messageState !== "ready"}
              onClick={async () => {
                if (!listingId || !input.trim()) return;
                try {
                  setIsSending(true);
                  const nextMessage = await api.createMarketplaceMessage(listingId, { text: input.trim() });
                  setMessages((current) => [...current, nextMessage]);
                  setInput("");
                } catch {
                  toast.error(t("itemSaveError"));
                } finally {
                  setIsSending(false);
                }
              }}
              className="rounded-[16px] bg-[#a9c8b5] px-4 py-3 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {t("send")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
