import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Save, ShieldAlert, ToggleLeft } from "lucide-react";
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
import {
  DEFAULT_MANUAL_PAYMENT_SETTINGS,
  getAdminManualPaymentData,
  saveManualPaymentSettings,
} from "@/lib/manual-mpesa.functions";
import type { ManualPaymentPlan, ManualPaymentSettings } from "@/lib/manual-mpesa.functions";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "System Settings",
      "Configure CBC NEXUS platform name, Premium duration, and maintenance mode.",
    ),
  component: AdminSettingsPage,
});

function AdminSettingsPage() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: settings = DEFAULT_PLATFORM_SETTINGS } = useQuery(platformSettingsQuery());
  const manualData = useQuery({
    queryKey: ["manual-mpesa", "admin"],
    queryFn: getAdminManualPaymentData,
    enabled: configured,
    retry: false,
  });

  const [platformName, setPlatformName] = useState(settings.platform_name);
  const [premiumDays, setPremiumDays] = useState(String(settings.premium_duration_days));
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenance_mode);
  const [maintenanceMsg, setMaintenanceMsg] = useState(settings.maintenance_message);
  const [paymentSettings, setPaymentSettings] = useState<ManualPaymentSettings>(
    DEFAULT_MANUAL_PAYMENT_SETTINGS,
  );
  const [plans, setPlans] = useState<ManualPaymentPlan[]>([]);
  const manualBackendError =
    manualData.error instanceof Error
      ? manualData.error.message
      : manualData.error
        ? "Manual payment settings are not available."
        : manualData.data?.backendError ?? null;
  const manualSettingsReady =
    Boolean(manualData.data) &&
    manualData.data?.source !== "rls-fallback" &&
    !manualData.error &&
    !manualData.isLoading;

  useEffect(() => {
    setPlatformName(settings.platform_name);
    setPremiumDays(String(settings.premium_duration_days));
    setMaintenanceMode(settings.maintenance_mode);
    setMaintenanceMsg(settings.maintenance_message);
  }, [settings]);

  useEffect(() => {
    if (!manualData.data) return;
    setPaymentSettings(manualData.data.settings);
    setPlans(manualData.data.plans);
  }, [manualData.data]);

  const save = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to save system settings.");
      const days = Math.min(3650, Math.max(1, Math.round(Number(premiumDays))));
      if (!Number.isFinite(days)) throw new Error("Please enter a valid Premium duration.");

      const { error } = await dynamicDb()
        .from("platform_settings")
        .update({
          platform_name: platformName.trim() || "CBC NEXUS",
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

  const savePaymentSettings = useMutation({
    mutationFn: () =>
      saveManualPaymentSettings({
        settings: paymentSettings,
        plans: plans.map((plan) => ({
          id: plan.id,
          name: plan.name,
          description: plan.description ?? "",
          price_ksh: plan.price_ksh,
          duration_days: plan.duration_days,
          is_active: plan.is_active,
        })),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["manual-mpesa"] });
      toast.success("M-Pesa payment settings saved.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  function onPaymentSettingsSubmit(event: FormEvent) {
    event.preventDefault();
    savePaymentSettings.mutate();
  }

  function updatePlan(id: string, patch: Partial<ManualPaymentPlan>) {
    setPlans((current) => current.map((plan) => (plan.id === id ? { ...plan, ...patch } : plan)));
  }

  return (
    <AppPage
      title="System Settings"
      intro="Configure platform branding, the M-Pesa Premium duration, and maintenance controls."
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
              <Label>Premium Price</Label>
              <p className="rounded-xl border border-border bg-background/60 px-3 py-2 text-sm tabular-nums">
                KSh 100 (fixed)
              </p>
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

      <form onSubmit={onPaymentSettingsSubmit} className="grid max-w-3xl gap-6">
        <Panel
          title="Manual M-Pesa recipient"
          subtitle="Students are instructed to use Send Money. Confirm the registered name against the M-Pesa account."
        >
          {manualBackendError ? (
            <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
              <p className="break-words text-sm text-destructive">{manualBackendError}</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {manualData.data?.source === "rls-fallback"
                  ? "Showing live settings from your database (read-only). Run docs/manual-mpesa-rpc.sql in the Supabase SQL Editor to enable saving."
                  : "Editing is disabled until live settings load so fallback values cannot overwrite your database."}
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-3"
                disabled={manualData.isFetching}
                onClick={() => void manualData.refetch()}
              >
                {manualData.isFetching ? "Retrying…" : "Retry"}
              </Button>
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="manual-mpesa-number">Recipient phone number</Label>
              <Input
                id="manual-mpesa-number"
                type="tel"
                inputMode="tel"
                value={paymentSettings.recipient_number}
                onChange={(event) =>
                  setPaymentSettings((current) => ({ ...current, recipient_number: event.target.value }))
                }
                disabled={!manualSettingsReady}
                required
                className="bg-background/60 font-mono"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="manual-mpesa-name">Verified registered recipient name</Label>
              <Input
                id="manual-mpesa-name"
                value={paymentSettings.recipient_name ?? ""}
                onChange={(event) =>
                  setPaymentSettings((current) => ({
                    ...current,
                    recipient_name: event.target.value || null,
                  }))
                }
                disabled={!manualSettingsReady}
                maxLength={120}
                placeholder="Set only after verifying the registered name"
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="manual-mpesa-instructions">Student payment instructions (one per line)</Label>
              <Textarea
                id="manual-mpesa-instructions"
                rows={7}
                value={paymentSettings.instructions.join("\n")}
                onChange={(event) =>
                  setPaymentSettings((current) => ({
                    ...current,
                    instructions: event.target.value.split("\n"),
                  }))
                }
                disabled={!manualSettingsReady}
                className="bg-background/60"
              />
            </div>
            <div className="rounded-xl border border-border bg-background/40 p-3 sm:col-span-2">
              <p className="font-medium">Available payment methods</p>
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={paymentSettings.available_methods.includes("M-Pesa Send Money")}
                  onChange={(event) =>
                    setPaymentSettings((current) => ({
                      ...current,
                      available_methods: event.target.checked ? ["M-Pesa Send Money"] : [],
                    }))
                  }
                  disabled={!manualSettingsReady}
                  className="size-4 accent-purple-500"
                />
                M-Pesa Send Money
              </label>
              <p className="mt-2 text-xs text-muted-foreground">
                No STK Push or other payment processor is used for this manual flow.
              </p>
            </div>
          </div>
        </Panel>

        <Panel
          title="Subscription packages"
          subtitle="Prices and durations are checked again by the secure payment backend."
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!manualSettingsReady}
              onClick={() =>
                setPlans((current) => [
                  ...current,
                  {
                    id: crypto.randomUUID(),
                    name: "New plan",
                    description: "",
                    price_ksh: 1,
                    duration_days: 30,
                    is_active: true,
                  },
                ])
              }
            >
              <Plus className="mr-1 size-4" /> Add plan
            </Button>
          }
        >
          {manualData.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading payment settings…</p>
          ) : manualData.error ? (
            <p className="text-sm text-destructive">
              {manualData.error instanceof Error
                ? manualData.error.message
                : "Manual payment settings are not available."}
            </p>
          ) : plans.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No package settings were returned by the manual payment backend.
            </p>
          ) : (
            <div className="grid gap-4">
              {plans.map((plan) => (
                <div key={plan.id} className="grid gap-3 rounded-xl border border-border bg-background/40 p-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor={`plan-name-${plan.id}`}>Plan name</Label>
                    <Input
                      id={`plan-name-${plan.id}`}
                      value={plan.name}
                      onChange={(event) => updatePlan(plan.id, { name: event.target.value })}
                      maxLength={80}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor={`plan-price-${plan.id}`}>Price (KES)</Label>
                    <Input
                      id={`plan-price-${plan.id}`}
                      type="number"
                      min={1}
                      step={1}
                      value={plan.price_ksh}
                      onChange={(event) => updatePlan(plan.id, { price_ksh: Number(event.target.value) })}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor={`plan-days-${plan.id}`}>Duration (days)</Label>
                    <Input
                      id={`plan-days-${plan.id}`}
                      type="number"
                      min={1}
                      max={3650}
                      step={1}
                      value={plan.duration_days}
                      onChange={(event) => updatePlan(plan.id, { duration_days: Number(event.target.value) })}
                      required
                    />
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={plan.is_active}
                        onChange={(event) => updatePlan(plan.id, { is_active: event.target.checked })}
                        className="size-4 accent-purple-500"
                      />
                      Available to students
                    </label>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Deactivate ${plan.name}`}
                      onClick={() => updatePlan(plan.id, { is_active: false })}
                    >
                      <ToggleLeft className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:col-span-2">
                    <Label htmlFor={`plan-description-${plan.id}`}>Description</Label>
                    <Textarea
                      id={`plan-description-${plan.id}`}
                      rows={2}
                      value={plan.description ?? ""}
                      onChange={(event) => updatePlan(plan.id, { description: event.target.value })}
                      maxLength={240}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            variant="hero"
            disabled={!configured || !manualSettingsReady || savePaymentSettings.isPending || plans.length === 0}
          >
            <Save className="mr-1.5 size-4" />
            {savePaymentSettings.isPending ? "Saving…" : "Save payment settings"}
          </Button>
          {manualBackendError ? (
            <span className="text-xs text-muted-foreground">
              Resolve the error above and click Retry before saving these settings.
            </span>
          ) : null}
        </div>
      </form>
    </AppPage>
  );
}
