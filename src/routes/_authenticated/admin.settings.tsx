import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Save, ShieldAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, Panel } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import {
  DEFAULT_PLATFORM_SETTINGS,
  dynamicDb,
  platformSettingsQuery,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "System Settings",
      "Configure CBC NEXUS platform name, Premium pricing & duration, and maintenance mode.",
    ),
  component: AdminSettingsPage,
});

function AdminSettingsPage() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: settings = DEFAULT_PLATFORM_SETTINGS } = useQuery(platformSettingsQuery());

  const [platformName, setPlatformName] = useState(settings.platform_name);
  const [premiumPrice, setPremiumPrice] = useState(String(settings.premium_price_ksh));
  const [premiumDays, setPremiumDays] = useState(String(settings.premium_duration_days));
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenance_mode);
  const [maintenanceMsg, setMaintenanceMsg] = useState(settings.maintenance_message);

  useEffect(() => {
    setPlatformName(settings.platform_name);
    setPremiumPrice(String(settings.premium_price_ksh));
    setPremiumDays(String(settings.premium_duration_days));
    setMaintenanceMode(settings.maintenance_mode);
    setMaintenanceMsg(settings.maintenance_message);
  }, [settings]);

  const save = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to save system settings.");
      const price = Math.max(1, Math.round(Number(premiumPrice)));
      const days = Math.min(3650, Math.max(1, Math.round(Number(premiumDays))));
      if (!Number.isFinite(price) || !Number.isFinite(days)) {
        throw new Error("Please enter valid numbers for price and duration.");
      }

      const { error } = await dynamicDb()
        .from("platform_settings")
        .update({
          platform_name: platformName.trim() || "CBC NEXUS",
          premium_price_ksh: price,
          premium_duration_days: days,
          maintenance_mode: maintenanceMode,
          maintenance_message: maintenanceMsg.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", true);

      if (error) throw new Error(error.message ?? "Could not update settings.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["platform-settings"] });
      toast.success("System settings saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <AppPage
      title="System Settings"
      intro="Configure platform branding, M-Pesa Premium plan pricing and duration, and maintenance controls."
    >
      <form onSubmit={onSubmit} className="grid max-w-3xl gap-6">
        <Panel title="General & Membership Configuration">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="set-name">Platform Name</Label>
              <Input
                id="set-name"
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="set-price">Premium Price (KSh)</Label>
              <Input
                id="set-price"
                type="number"
                min={1}
                value={premiumPrice}
                onChange={(e) => setPremiumPrice(e.target.value)}
                className="bg-background/60 tabular-nums"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="set-days">Premium Duration (days)</Label>
              <Input
                id="set-days"
                type="number"
                min={1}
                max={3650}
                value={premiumDays}
                onChange={(e) => setPremiumDays(e.target.value)}
                className="bg-background/60 tabular-nums"
              />
            </div>
          </div>
        </Panel>

        <Panel title="Maintenance Mode">
          <div className="grid gap-4">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/50 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 size-5 text-amber-accent" />
                <div>
                  <p className="font-medium">Enable Maintenance Mode</p>
                  <p className="text-xs text-muted-foreground">
                    Displays a scheduled maintenance notice to non-administrator visitors.
                  </p>
                </div>
              </div>
              <Switch checked={maintenanceMode} onCheckedChange={setMaintenanceMode} />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="set-maint-msg">Maintenance Message</Label>
              <Textarea
                id="set-maint-msg"
                rows={3}
                value={maintenanceMsg}
                onChange={(e) => setMaintenanceMsg(e.target.value)}
                className="bg-background/60"
              />
            </div>
          </div>
        </Panel>

        <div className="flex items-center gap-3">
          <Button type="submit" variant="hero" disabled={!configured || save.isPending}>
            <Save className="mr-1.5 size-4" />
            {save.isPending ? "Saving…" : "Save Settings"}
          </Button>
          {!configured ? (
            <span className="text-xs text-muted-foreground">
              Connect Supabase to persist system settings.
            </span>
          ) : null}
        </div>
      </form>
    </AppPage>
  );
}
