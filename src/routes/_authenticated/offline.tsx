import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { HardDrive, RefreshCw, Trash2, Wifi, WifiOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import {
  formatBytes,
  getStorageEstimate,
  isCacheApiSupported,
  listCachedResources,
  removeCachedResource,
  type CachedResourceEntry,
} from "@/lib/offline-cache";
import { appHead } from "@/lib/app-head";

export const Route = createFileRoute("/_authenticated/offline")({
  staticData: { sitemap: false },
  head: () => appHead("Offline Mode", "Manage downloaded learning resources on this device."),
  component: OfflinePage,
});

function OfflinePage() {
  const [online, setOnline] = useState(true);
  const [items, setItems] = useState<CachedResourceEntry[]>([]);
  const [storage, setStorage] = useState<{ usageBytes: number; quotaBytes: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [list, est] = await Promise.all([listCachedResources(), getStorageEstimate()]);
      setItems(list);
      setStorage(est);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    void refresh();
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [refresh]);

  async function remove(url: string) {
    await removeCachedResource(url);
    toast.success("Removed from offline storage.");
    await refresh();
  }

  return (
    <AppPage
      title="Offline Learning & Downloads"
      intro="Only resources explicitly downloaded to this browser are available without an internet connection."
      action={
        <Button variant="outline" onClick={() => void refresh()} className="rounded-xl">
          <RefreshCw className="mr-1.5 size-4" /> Refresh
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Connection Status"
          value={online ? "Online" : "Offline"}
          sublabel={online ? "Ready to sync" : "Using local device cache"}
          icon={online ? Wifi : WifiOff}
          tone={online ? "emerald" : "amber"}
        />
        <StatCard
          label="Downloaded Items"
          value={items.length}
          sublabel="Stored in browser Cache API"
          icon={HardDrive}
          tone="blue"
        />
        <StatCard
          label="Storage Used"
          value={storage ? formatBytes(storage.usageBytes) : "—"}
          sublabel={storage ? `of ${formatBytes(storage.quotaBytes)} available` : "Browser estimate unavailable"}
          icon={HardDrive}
          tone="purple"
        />
      </div>

      <Panel
        title="Downloaded Resources on This Device"
        action={
          <Button asChild size="sm" variant="outline" className="rounded-xl">
            <Link to="/library">Browse Library</Link>
          </Button>
        }
      >
        {!isCacheApiSupported() ? (
          <EmptyState icon={WifiOff} title="Offline caching not supported">
            Your current browser does not expose the Cache API for offline resource storage.
          </EmptyState>
        ) : loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Checking local cache…</p>
        ) : items.length === 0 ? (
          <EmptyState icon={HardDrive} title="No resources downloaded yet">
            Open the Digital Library and click the download icon on any permitted file to store it on this device.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border/70">
            {items.map((item) => (
              <li key={item.url} className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{item.title}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatBytes(item.sizeBytes)} · Saved {format(new Date(item.cachedAt), "d MMM yyyy, HH:mm")}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${item.title}`}
                  onClick={() => void remove(item.url)}
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </AppPage>
  );
}
