/** Real browser Cache API helpers for offline learning resources. */
const CACHE_NAME = "cbc-nexus-offline-v1";

export type CachedResourceEntry = {
  url: string;
  title: string;
  sizeBytes: number;
  cachedAt: string;
};

export function isCacheApiSupported(): boolean {
  return typeof window !== "undefined" && "caches" in window;
}

export async function listCachedResources(): Promise<CachedResourceEntry[]> {
  if (!isCacheApiSupported()) return [];
  const cache = await caches.open(CACHE_NAME);
  const requests = await cache.keys();
  const entries: CachedResourceEntry[] = [];
  for (const req of requests) {
    const res = await cache.match(req);
    const title = res?.headers.get("X-CBC-Title") || req.url.split("/").pop() || "Resource";
    const sizeHeader = Number(res?.headers.get("Content-Length") || 0);
    const cachedAt = res?.headers.get("X-CBC-Cached-At") || new Date().toISOString();
    entries.push({ url: req.url, title, sizeBytes: Number.isFinite(sizeHeader) ? sizeHeader : 0, cachedAt });
  }
  return entries;
}

export async function saveResourceOffline(url: string, title: string): Promise<void> {
  if (!isCacheApiSupported()) {
    throw new Error("Offline storage is not supported in this browser.");
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not download resource for offline use.");
  const blob = await response.blob();
  const headers = new Headers(response.headers);
  headers.set("Content-Length", String(blob.size));
  headers.set("X-CBC-Title", title);
  headers.set("X-CBC-Cached-At", new Date().toISOString());
  const cache = await caches.open(CACHE_NAME);
  await cache.put(url, new Response(blob, { status: 200, headers }));
}

export async function removeCachedResource(url: string): Promise<void> {
  if (!isCacheApiSupported()) return;
  const cache = await caches.open(CACHE_NAME);
  await cache.delete(url);
}

export async function getStorageEstimate(): Promise<{ usageBytes: number; quotaBytes: number } | null> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
  const est = await navigator.storage.estimate();
  return { usageBytes: est.usage ?? 0, quotaBytes: est.quota ?? 0 };
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** idx).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
