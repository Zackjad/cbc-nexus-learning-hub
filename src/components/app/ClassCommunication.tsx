import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Megaphone, MessageCircle, Send, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { EmptyState, Panel } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { academicDb } from "@/lib/academic-queries";
import { rosterQuery } from "@/lib/learning-queries";

type Props = {
  classId: string;
  teacherName: string;
  isTeacher: boolean;
  userId: string;
};

type AnnouncementRow = {
  id: string;
  class_id: string;
  author_id: string;
  title: string;
  body: string;
  created_at: string;
};

type ConversationRow = {
  id: string;
  class_id: string;
  teacher_id: string;
  learner_id: string;
};

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

type OfficeHourRow = {
  id: string;
  class_id: string;
  teacher_id: string;
  starts_at: string;
  ends_at: string;
  notes: string | null;
  is_booked: boolean;
};

type BookingRow = {
  slot_id: string;
  learner_id: string;
};

const rpcClient = supabase as unknown as {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message?: string } | null }>;
};

function useRoster(classId: string, isTeacher: boolean) {
  return useQuery({ ...rosterQuery(classId), enabled: isTeacher });
}

function Announcements({
  classId,
  userId,
  isTeacher,
}: Pick<Props, "classId" | "userId" | "isTeacher">) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const { data: announcements = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["class-announcements", classId],
    queryFn: async () => {
      const { data, error } = await academicDb()
        .from("class_announcements")
        .select("*")
        .eq("class_id", classId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message ?? "Could not load class announcements.");
      return (data ?? []) as AnnouncementRow[];
    },
  });

  const publish = useMutation({
    mutationFn: async () => {
      const { error } = await academicDb().from("class_announcements").insert({
        class_id: classId,
        author_id: userId,
        title: title.trim(),
        body: body.trim(),
      });
      if (error) throw new Error(error.message ?? "Could not publish announcement.");
    },
    onSuccess: async () => {
      setTitle("");
      setBody("");
      await queryClient.invalidateQueries({ queryKey: ["class-announcements", classId] });
      toast.success("Announcement published");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await academicDb()
        .from("class_announcements")
        .delete()
        .eq("id", id);
      if (error) throw new Error(error.message ?? "Could not delete announcement.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["class-announcements", classId] });
      toast.success("Announcement deleted");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.error("Add a title and announcement message.");
      return;
    }
    publish.mutate();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {isTeacher ? (
        <Panel title="Post an announcement">
          <form onSubmit={onSubmit} className="grid gap-3">
            <div className="grid gap-2">
              <Label htmlFor={`announcement-title-${classId}`}>Title</Label>
              <Input
                id={`announcement-title-${classId}`}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={160}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`announcement-body-${classId}`}>Message</Label>
              <Textarea
                id={`announcement-body-${classId}`}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={4}
                maxLength={4000}
                required
              />
            </div>
            <Button type="submit" variant="hero" disabled={publish.isPending}>
              <Megaphone className="mr-1.5 size-4" />
              {publish.isPending ? "Publishing…" : "Publish to class"}
            </Button>
          </form>
        </Panel>
      ) : null}
      <Panel title="Class announcements">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading announcements…</p>
        ) : isError ? (
          <div className="grid gap-2 text-sm text-muted-foreground">
            <p>Could not load announcements.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Updates from the class teacher will appear here."
          />
        ) : (
          <div className="grid gap-3">
            {announcements.map((announcement) => (
              <article
                key={announcement.id}
                className="rounded-xl border border-border bg-background/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{announcement.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(announcement.created_at).toLocaleString()}
                    </p>
                  </div>
                  {isTeacher && announcement.author_id === userId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${announcement.title}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(announcement.id)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  ) : null}
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">
                  {announcement.body}
                </p>
              </article>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function DirectMessages({ classId, userId, isTeacher, teacherName }: Props) {
  const queryClient = useQueryClient();
  const [recipientId, setRecipientId] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const { data: roster = [], isError: rosterError } = useRoster(classId, isTeacher);
  const { data: teacher, isError: teacherError } = useQuery({
    queryKey: ["class-teacher", classId],
    enabled: !isTeacher,
    queryFn: async () => {
      const { data, error } = await academicDb()
        .from("classes")
        .select("teacher_id")
        .eq("id", classId)
        .maybeSingle();
      if (error) throw new Error(error.message ?? "Could not find the class teacher.");
      return data as { teacher_id: string } | null;
    },
  });

  const contacts = isTeacher
    ? roster.map((learner) => ({ id: learner.student_id, name: learner.full_name || "Learner" }))
    : teacher?.teacher_id
      ? [{ id: teacher.teacher_id, name: teacherName || "Class teacher" }]
      : [];
  useEffect(() => {
    if (!contacts.some((contact) => contact.id === recipientId)) {
      setRecipientId(contacts[0]?.id ?? "");
    }
  }, [contacts, recipientId]);

  const teacherId = isTeacher ? userId : (teacher?.teacher_id ?? "");
  const learnerId = isTeacher ? recipientId : userId;
  const { data: conversation, isError: conversationError } = useQuery({
    queryKey: ["class-conversation", classId, teacherId, learnerId],
    enabled: Boolean(classId && teacherId && learnerId),
    queryFn: async () => {
      const { data, error } = await academicDb()
        .from("class_conversations")
        .select("id, class_id, teacher_id, learner_id")
        .eq("class_id", classId)
        .eq("teacher_id", teacherId)
        .eq("learner_id", learnerId)
        .maybeSingle();
      if (error) throw new Error(error.message ?? "Could not load conversation.");
      return data as ConversationRow | null;
    },
  });

  const {
    data: messages = [],
    isLoading: messagesLoading,
    isError: messagesError,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ["class-messages", conversation?.id],
    enabled: Boolean(conversation?.id),
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await academicDb()
        .from("class_messages")
        .select("id, conversation_id, sender_id, body, created_at")
        .eq("conversation_id", conversation?.id)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw new Error(error.message ?? "Could not load messages.");
      return (data ?? []) as MessageRow[];
    },
  });

  const send = useMutation({
    mutationFn: async (body: string) => {
      let activeConversation = conversation;
      if (!activeConversation) {
        const { data, error } = await academicDb()
          .from("class_conversations")
          .insert({
            class_id: classId,
            teacher_id: teacherId,
            learner_id: learnerId,
          })
          .select("id, class_id, teacher_id, learner_id")
          .single();
        if (error) throw new Error(error.message ?? "Could not start conversation.");
        activeConversation = data as ConversationRow;
      }
      const { error } = await academicDb().from("class_messages").insert({
        conversation_id: activeConversation.id,
        sender_id: userId,
        body,
      });
      if (error) throw new Error(error.message ?? "Could not send message.");
      return activeConversation.id;
    },
    onSuccess: async (conversationId) => {
      setMessageBody("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["class-conversation", classId, teacherId, learnerId],
        }),
        queryClient.invalidateQueries({ queryKey: ["class-messages", conversationId] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = messageBody.trim();
    if (!body || !recipientId) return;
    send.mutate(body);
  }

  return (
    <Panel title="Private messages">
      {isTeacher ? (
        <div className="mb-4 grid max-w-sm gap-2">
          <Label htmlFor={`message-recipient-${classId}`}>Message a learner</Label>
          <select
            id={`message-recipient-${classId}`}
            value={recipientId}
            onChange={(event) => setRecipientId(event.target.value)}
            className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
          >
            {contacts.length === 0 ? <option value="">No learners in this class yet</option> : null}
            {contacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contact.name}
              </option>
            ))}
          </select>
          {rosterError ? (
            <p role="alert" className="text-sm text-destructive">
              Could not load this class roster.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">Private conversation with {teacherName || "your teacher"}.</p>
      )}

      {teacherError ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          Could not load the class teacher.
        </p>
      ) : null}
      {conversationError ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          Could not load this conversation. Check the messaging tables and access policies.
        </p>
      ) : null}
      <div
        aria-live="polite"
        className="mb-4 grid max-h-80 min-h-32 gap-2 overflow-y-auto rounded-xl border border-border bg-background/40 p-3"
      >
        {messagesLoading ? (
          <p className="text-sm text-muted-foreground">Loading messages…</p>
        ) : messagesError ? (
          <div className="grid content-center gap-2 text-center text-sm text-muted-foreground">
            <p>Could not load messages.</p>
            <Button variant="outline" size="sm" onClick={() => void refetchMessages()}>
              Try again
            </Button>
          </div>
        ) : messages.length === 0 ? (
          <p className="self-center text-center text-sm text-muted-foreground">
            {conversation ? "No messages yet. Send the first one." : "Start a private conversation with your class contact."}
          </p>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                message.sender_id === userId
                  ? "ml-auto bg-primary/20 text-foreground"
                  : "bg-panel text-foreground"
              }`}
            >
              <p className="whitespace-pre-wrap">{message.body}</p>
              <p className="mt-1 text-right text-[10px] text-muted-foreground">
                {new Date(message.created_at).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
      <form onSubmit={onSubmit} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Textarea
          aria-label="Write a private message"
          value={messageBody}
          onChange={(event) => setMessageBody(event.target.value)}
          placeholder="Write a message…"
          rows={2}
          maxLength={4000}
          disabled={!recipientId || send.isPending}
        />
        <Button
          type="submit"
          variant="hero"
          disabled={!recipientId || !messageBody.trim() || send.isPending}
        >
          <Send className="mr-1.5 size-4" />
          {send.isPending ? "Sending…" : "Send"}
        </Button>
      </form>
    </Panel>
  );
}

function OfficeHours({ classId, userId, isTeacher }: Pick<Props, "classId" | "userId" | "isTeacher">) {
  const queryClient = useQueryClient();
  const { data: roster = [], isError: rosterError } = useRoster(classId, isTeacher);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [notes, setNotes] = useState("");

  const { data: slots = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["teacher-office-hours", classId],
    queryFn: async () => {
      const { data, error } = await academicDb()
        .from("teacher_office_hours")
        .select("id, class_id, teacher_id, starts_at, ends_at, notes, is_booked")
        .eq("class_id", classId)
        .order("starts_at", { ascending: true })
        .limit(100);
      if (error) throw new Error(error.message ?? "Could not load office hours.");
      return (data ?? []) as OfficeHourRow[];
    },
  });

  const { data: bookings = [], isError: bookingsError } = useQuery({
    queryKey: ["office-hour-bookings", classId, userId, isTeacher],
    queryFn: async () => {
      let query = academicDb()
        .from("office_hour_bookings")
        .select("slot_id, learner_id")
        .eq("class_id", classId);
      if (!isTeacher) query = query.eq("learner_id", userId);
      const { data, error } = await query.limit(100);
      if (error) throw new Error(error.message ?? "Could not load office-hour bookings.");
      return (data ?? []) as BookingRow[];
    },
  });

  const createSlot = useMutation({
    mutationFn: async () => {
      const start = new Date(startsAt);
      const end = new Date(endsAt);
      if (!startsAt || !endsAt || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        throw new Error("Choose a valid start and end time.");
      }
      if (start <= new Date() || end <= start) {
        throw new Error("Choose a future start time and an end time after it.");
      }
      const { error } = await academicDb().from("teacher_office_hours").insert({
        class_id: classId,
        teacher_id: userId,
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        notes: notes.trim() || null,
        is_booked: false,
      });
      if (error) throw new Error(error.message ?? "Could not schedule office hours.");
    },
    onSuccess: async () => {
      setStartsAt("");
      setEndsAt("");
      setNotes("");
      await queryClient.invalidateQueries({ queryKey: ["teacher-office-hours", classId] });
      toast.success("Office hour time added");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const bookSlot = useMutation({
    mutationFn: async (slotId: string) => {
      const { error } = await rpcClient.rpc("book_teacher_office_hour", { _slot_id: slotId });
      if (error) throw new Error(error.message ?? "Could not book this office hour.");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["teacher-office-hours", classId] }),
        queryClient.invalidateQueries({ queryKey: ["office-hour-bookings", classId] }),
      ]);
      toast.success("Office hour booked");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const cancelBooking = useMutation({
    mutationFn: async (slotId: string) => {
      const { error } = await academicDb()
        .from("office_hour_bookings")
        .delete()
        .eq("slot_id", slotId)
        .eq("learner_id", userId);
      if (error) throw new Error(error.message ?? "Could not cancel this booking.");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["teacher-office-hours", classId] }),
        queryClient.invalidateQueries({ queryKey: ["office-hour-bookings", classId] }),
      ]);
      toast.success("Office hour booking cancelled");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteSlot = useMutation({
    mutationFn: async (slotId: string) => {
      const { error } = await academicDb()
        .from("teacher_office_hours")
        .delete()
        .eq("id", slotId);
      if (error) throw new Error(error.message ?? "Could not remove office hour.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["teacher-office-hours", classId] });
      toast.success("Office hour removed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {isTeacher ? (
        <Panel title="Schedule office hours">
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              createSlot.mutate();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor={`office-start-${classId}`}>Starts</Label>
              <Input
                id={`office-start-${classId}`}
                type="datetime-local"
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`office-end-${classId}`}>Ends</Label>
              <Input
                id={`office-end-${classId}`}
                type="datetime-local"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`office-notes-${classId}`}>Location or notes (optional)</Label>
              <Input
                id={`office-notes-${classId}`}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={300}
              />
            </div>
            <Button type="submit" variant="hero" disabled={createSlot.isPending}>
              <CalendarClock className="mr-1.5 size-4" />
              {createSlot.isPending ? "Saving…" : "Add office hour"}
            </Button>
          </form>
        </Panel>
      ) : null}
      <Panel title="Teacher office hours">
        {bookingsError || (isTeacher && rosterError) ? (
          <p role="alert" className="mb-3 text-sm text-destructive">
            Could not load booking details. Refresh or check the office-hour access policies.
          </p>
        ) : null}
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading office hours…</p>
        ) : isError ? (
          <div className="grid gap-2 text-sm text-muted-foreground">
            <p>Could not load office hours.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : slots.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No office hours scheduled"
            description="The teacher's upcoming availability will appear here."
          />
        ) : (
          <div className="grid gap-3">
            {slots.map((slot) => {
              const booking = bookings.find((item) => item.slot_id === slot.id);
              const starts = new Date(slot.starts_at);
              const future = starts > new Date();
              const learnerName = roster.find((learner) => learner.student_id === booking?.learner_id)?.full_name;
              return (
                <article
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-4"
                >
                  <div>
                    <p className="font-medium">
                      {starts.toLocaleString()} – {new Date(slot.ends_at).toLocaleTimeString()}
                    </p>
                    {slot.notes ? <p className="mt-1 text-sm text-muted-foreground">{slot.notes}</p> : null}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {slot.is_booked
                        ? isTeacher
                          ? `Booked${learnerName ? ` by ${learnerName}` : ""}`
                          : booking
                            ? "Your appointment is booked"
                            : "Booked"
                        : "Available"}
                    </p>
                  </div>
                  {isTeacher && !slot.is_booked ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove office hour"
                      disabled={deleteSlot.isPending}
                      onClick={() => deleteSlot.mutate(slot.id)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  ) : !isTeacher && booking && future ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={cancelBooking.isPending}
                      onClick={() => cancelBooking.mutate(slot.id)}
                    >
                      Cancel booking
                    </Button>
                  ) : !isTeacher && !slot.is_booked && future ? (
                    <Button
                      type="button"
                      variant="hero"
                      size="sm"
                      disabled={bookSlot.isPending}
                      onClick={() => bookSlot.mutate(slot.id)}
                    >
                      Book time
                    </Button>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}

export function ClassCommunication(props: Props) {
  return (
    <Tabs defaultValue="announcements" className="grid gap-4">
      <TabsList className="h-auto w-fit flex-wrap rounded-full bg-panel p-1">
        <TabsTrigger value="announcements" className="rounded-full px-4 py-2">
          <Megaphone className="mr-1.5 size-4" /> Announcements
        </TabsTrigger>
        <TabsTrigger value="messages" className="rounded-full px-4 py-2">
          <MessageCircle className="mr-1.5 size-4" /> Direct messages
        </TabsTrigger>
        <TabsTrigger value="office-hours" className="rounded-full px-4 py-2">
          <CalendarClock className="mr-1.5 size-4" /> Office hours
        </TabsTrigger>
      </TabsList>
      <TabsContent value="announcements">
        <Announcements
          classId={props.classId}
          userId={props.userId}
          isTeacher={props.isTeacher}
        />
      </TabsContent>
      <TabsContent value="messages">
        <DirectMessages {...props} />
      </TabsContent>
      <TabsContent value="office-hours">
        <OfficeHours classId={props.classId} userId={props.userId} isTeacher={props.isTeacher} />
      </TabsContent>
    </Tabs>
  );
}
