import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CreditCard, HelpCircle, LifeBuoy, MessageSquareText, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Faq } from "@/components/site/Faq";
import { SupportLinksRow } from "@/components/site/SocialLinks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import {
  developerProfileQuery,
  dynamicDb,
  INITIAL_DEVELOPER_PROFILE,
  supportTicketsQuery,
  type SupportTicket,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/help")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Help Centre & Support",
      "Guides, frequently asked questions, payment assistance, and support tickets for CBC NEXUS.",
    ),
  component: HelpPage,
});

const STATUS_BADGE: Record<SupportTicket["status"], string> = {
  open: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  in_progress: "border-electric-blue/40 bg-electric-blue/15 text-electric-blue",
  resolved: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  closed: "border-border bg-secondary text-muted-foreground",
};

function HelpPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: tickets = [] } = useQuery(supportTicketsQuery());
  const { data: contactProfile = INITIAL_DEVELOPER_PROFILE } = useQuery(developerProfileQuery());
  const hasContactLinks = Boolean(
    contactProfile.contact_email?.trim() ||
      contactProfile.contact_phone?.trim() ||
      (Array.isArray(contactProfile.social_links) && contactProfile.social_links.length > 0),
  );
  const myTickets = tickets.filter((t) => !userId || t.user_id === userId);

  const [category, setCategory] = useState<SupportTicket["category"]>("learning");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const submitTicket = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) {
        throw new Error("Connect Supabase and sign in to submit a support ticket.");
      }
      const { error } = await dynamicDb().from("support_tickets").insert({
        user_id: userId,
        category,
        subject: subject.trim(),
        message: message.trim(),
        status: "open",
      });
      if (error) throw new Error(error.message ?? "Could not submit ticket.");
    },
    onSuccess: async () => {
      setSubject("");
      setMessage("");
      await queryClient.invalidateQueries({ queryKey: ["support-tickets"] });
      toast.success("Support ticket submitted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast.error("Please enter both a subject and message.");
      return;
    }
    submitTicket.mutate();
  }

  return (
    <AppPage
      title="Help Centre & Support"
      intro="Find answers to common questions, get M-Pesa billing assistance, or contact the CBC NEXUS support team."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/premium">
            <CreditCard className="mr-1.5 size-4" /> M-Pesa Billing
          </Link>
        </Button>
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border bg-gradient-panel p-5">
          <LifeBuoy className="size-5 text-electric-blue" />
          <h3 className="mt-3 font-display font-semibold">Getting Started</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Update your Grade or School in Profile, join classes from your teacher, and bookmark
            resources in the Digital Library.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-gradient-panel p-5">
          <CreditCard className="size-5 text-emerald-accent" />
          <h3 className="mt-3 font-display font-semibold">M-Pesa Payments</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Use M-Pesa Send Money, submit the transaction code on the payment page, and wait for an
            administrator to verify the transaction and update your payment status.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-gradient-panel p-5">
          <HelpCircle className="size-5 text-lilac" />
          <h3 className="mt-3 font-display font-semibold">Offline Learning</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Save approved library files via Download Offline and manage cached storage anytime under
            Offline Mode.
          </p>
        </div>
      </div>

      {hasContactLinks ? (
        <Panel
          title="Direct Contact & Social Support"
          intro="Reach CBC NEXUS directly through our official channels."
        >
          <SupportLinksRow profile={contactProfile} />
        </Panel>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Submit a Support Ticket" intro="Our administrators respond directly in this tracker.">
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="ticket-category">Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as SupportTicket["category"])}
              >
                <SelectTrigger id="ticket-category" className="bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="learning">Learning & Resources</SelectItem>
                  <SelectItem value="payment">M-Pesa & Subscriptions</SelectItem>
                  <SelectItem value="account">Account & Verification</SelectItem>
                  <SelectItem value="technical">Technical Issue</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ticket-subject">Subject</Label>
              <Input
                id="ticket-subject"
                placeholder="Brief summary of your issue"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="bg-background/60"
                maxLength={140}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ticket-message">Message</Label>
              <Textarea
                id="ticket-message"
                placeholder="Include relevant details such as grade, subject, or M-Pesa phone number."
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="bg-background/60"
                maxLength={2000}
              />
            </div>

            <div>
              <Button type="submit" variant="hero" disabled={submitTicket.isPending || !configured}>
                <Send className="mr-1.5 size-4" />
                {submitTicket.isPending ? "Submitting…" : "Submit Ticket"}
              </Button>
              {!configured ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Ticket submission requires Supabase to be configured in Settings &gt; Secrets.
                </p>
              ) : null}
            </div>
          </form>
        </Panel>

        <Panel title="My Support Tickets" intro="Track open requests and admin replies.">
          {myTickets.length === 0 ? (
            <EmptyState
              icon={MessageSquareText}
              title="No support tickets"
              description="Submitted tickets and replies from administrators will appear here."
            />
          ) : (
            <div className="grid gap-3">
              {myTickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="rounded-xl border border-border bg-background/50 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{ticket.subject}</span>
                    <Badge variant="outline" className={STATUS_BADGE[ticket.status]}>
                      {ticket.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs capitalize text-muted-foreground">
                    {ticket.category} · {new Date(ticket.created_at).toLocaleDateString()}
                  </p>
                  <p className="mt-2 text-muted-foreground">{ticket.message}</p>
                  {ticket.admin_reply ? (
                    <div className="mt-3 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-xs">
                      <span className="font-semibold text-lilac">Admin reply: </span>
                      {ticket.admin_reply}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Frequently Asked Questions" intro="Quick answers about CBC NEXUS.">
        <Faq />
      </Panel>
    </AppPage>
  );
}
