import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { resolveApiUrl } from "../../api";
import { getAuthToken } from "../../auth";

const imageCache = new Map<string, Promise<string>>();
let cacheOwner: string | null = null;

function loadImage(src: string, token: string, thumbnail: boolean): Promise<string> {
  if (cacheOwner !== token) {
    for (const pending of imageCache.values()) {
      void pending.then((url) => URL.revokeObjectURL(url)).catch(() => {});
    }
    imageCache.clear();
    cacheOwner = token;
  }
  const cacheKey = `${src}:${thumbnail}`;
  const existing = imageCache.get(cacheKey);
  if (existing) return existing;
  const imageUrl = src.startsWith("/api/") ? resolveApiUrl(src) : src;
  const isAvatar = /\/api\/profile\/\d+\/avatar\/[a-f0-9]{32}$/.test(imageUrl);
  const loading = fetch(`${imageUrl}${thumbnail && !isAvatar ? "?thumbnail=true" : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Image request failed: ${response.status}`);
    return URL.createObjectURL(await response.blob());
  }).catch((error) => {
    imageCache.delete(cacheKey);
    throw error;
  });
  imageCache.set(cacheKey, loading);
  return loading;
}

/** Defers protected image requests until the image enters the viewport. */
export function ProtectedImage({ src, loading = "lazy", thumbnail = true, ...props }: ImgHTMLAttributes<HTMLImageElement> & { thumbnail?: boolean }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [visible, setVisible] = useState(false);
  const [resolvedImage, setResolvedImage] = useState<{ source: string; owner: string; thumbnail: boolean; url: string } | null>(null);
  const protectedSrc = typeof src === "string" && (
    /^\/api\/(items|marketplace)\/[^/]+\/image\/[a-f0-9]{32}$/.test(src)
    || (src.startsWith(resolveApiUrl("/api/profile/")) && /^\/api\/profile\/\d+\/avatar\/[a-f0-9]{32}$/.test(src.slice(resolveApiUrl("").length)))
  );

  useEffect(() => {
    if (!protectedSrc) return;
    const node = imageRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      let cancelled = false;
      queueMicrotask(() => { if (!cancelled) setVisible(true); });
      return () => { cancelled = true; };
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [protectedSrc]);

  useEffect(() => {
    if (!protectedSrc || !visible || !src) return;
    const token = getAuthToken();
    if (!token) return;
    let cancelled = false;
    void loadImage(src, token, thumbnail).then((url) => {
      if (!cancelled && getAuthToken() === token) setResolvedImage({ source: src, owner: token, thumbnail, url });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [protectedSrc, src, thumbnail, visible]);

  const imageUrl = resolvedImage && resolvedImage.source === src && resolvedImage.owner === getAuthToken() && resolvedImage.thumbnail === thumbnail ? resolvedImage.url : undefined;
  return <img ref={imageRef} src={protectedSrc ? imageUrl : src} loading={loading} {...props} />;
}
