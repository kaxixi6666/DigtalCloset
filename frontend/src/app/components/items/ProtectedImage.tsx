import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { resolveApiUrl } from "../../api";
import { getAuthUserEmail } from "../../auth";

const imageCache = new Map<string, Promise<string>>();
let cacheOwner: string | null = null;

function loadImage(src: string, email: string, thumbnail: boolean): Promise<string> {
  if (cacheOwner !== email) {
    for (const pending of imageCache.values()) {
      void pending.then((url) => URL.revokeObjectURL(url)).catch(() => {});
    }
    imageCache.clear();
    cacheOwner = email;
  }
  const cacheKey = `${src}:${thumbnail}`;
  const existing = imageCache.get(cacheKey);
  if (existing) return existing;
  const loading = fetch(`${resolveApiUrl(src)}${thumbnail ? "?thumbnail=true" : ""}`, {
    headers: { "X-Closet-User-Email": email },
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
  const protectedSrc = typeof src === "string" && /^\/api\/(items|marketplace)\/[^/]+\/image\/[a-f0-9]{32}$/.test(src);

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
    const email = getAuthUserEmail();
    if (!email) return;
    let cancelled = false;
    void loadImage(src, email, thumbnail).then((url) => {
      if (!cancelled && getAuthUserEmail() === email) setResolvedImage({ source: src, owner: email, thumbnail, url });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [protectedSrc, src, thumbnail, visible]);

  const imageUrl = resolvedImage?.source === src && resolvedImage.owner === getAuthUserEmail() && resolvedImage.thumbnail === thumbnail ? resolvedImage.url : undefined;
  return <img ref={imageRef} src={protectedSrc ? imageUrl : src} loading={loading} {...props} />;
}
