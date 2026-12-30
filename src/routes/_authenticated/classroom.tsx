import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  FolderOpen,
  MessageSquare,
  Pin,
  Presentation,
  Send,
  Trash2,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { WhiteboardCanvas } from "@/components/app/WhiteboardCanvas";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  academicDb,
  discussionsQuery,
  whiteboardsQuery,
  type WhiteboardElement,
  type WhiteboardSession,
} from "@/lib/academic-queries";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import { myClassesQuery } from "@/lib/learning-queries";
import { CBC_SUBJECTS, resourcesQuery } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/classroom")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Digital Classroom & Whiteboard",
      "Collaborative whiteboard, lesson annotations, organized materials, and classroom discussions.",
    ),
  component: ClassroomPage,
});

function ClassroomPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const activeClassId = selectedClassId || classes[0]?.id || "";
  const activeClass = classes.find((c) => c.id === activeClassId);
  const canModerate = Boolean(activeClass?.is_teacher || !configured);

  const { data: whiteboards = [] } = useQuery(whiteboardsQuery(activeClassId || undefined));
  const { data: discussions = [] } = useQuery(discussionsQuery(activeClassId));
  const { data: resources = [] } = useQuery(resourcesQuery());

  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [boardTitle, setBoardTitle] = useState("Lesson Whiteboard");
  const [boardGrade, setBoardGrade] = useState("10");
  const [boardSubject, setBoardSubject] = useState<string>("Mathematics");
  const [boardTopic, setBoardTopic] = useState("");
  const [loadedElements, setLoadedElements] = useState<WhiteboardElement[]>([]);
  const [loadedBg, setLoadedBg] = useState<"obsidian" | "grid" | "lined">("obsidian");

  const [postTopic, setPostTopic] = useState("");
  const [postBody, setPostBody] = useState("");

  const saveBoard = useMutation({
    mutationFn: async (state: { elements: WhiteboardElement[]; bg: "obsidian" | "grid" | "lined" }) => {
      if (!configured || !userId) {
        throw new Error("Connect Supabase and sign in to save whiteboard sessions.");
      }
      if (activeBoardId) {
        const { error } = await academicDb()
          .from("classroom_whiteboards")
          .update({
            title: boardTitle.trim() || "Untitled Board",
            grade: Number(boardGrade),
            subject: boardSubject,
            topic: boardTopic.trim() || null,
            board_state: state,
            updated_at: new Date().toISOString(),
          })
          .eq("id", activeBoardId);
        if (error) throw new Error(error.message ?? "Could not update whiteboard.");
      } else {
        const { error } = await academicDb().from("classroom_whiteboards").insert({
          class_id: activeClassId || null,
          created_by: userId,
          title: boardTitle.trim() || "Untitled Board",
          grade: Number(boardGrade),
          subject: boardSubject,
          topic: boardTopic.trim() || null,
          board_state: state,
          is_shared: true,
        });
        if (error) throw new Error(error.message ?? "Could not save whiteboard.");
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["whiteboards"] });
      toast.success("Whiteboard session saved for revision");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteBoard = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await academicDb().from("classroom_whiteboards").delete().eq("id", id);
      if (error) throw new Error(error.message ?? "Could not delete session.");
    },
    onSuccess: async (_, id) => {
      if (activeBoardId === id) {
        setActiveBoardId(null);
        setLoadedElements([]);
      }
      await queryClient.invalidateQueries({ queryKey: ["whiteboards"] });
      toast.success("Whiteboard session deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const postDiscussion = useMutation({
    mutationFn: async () => {
      if (!configured || !userId || !activeClassId) {
        throw new Error("Join or select a class with Supabase connected to post.");
      }
      const { error } = await academicDb().from("classroom_discussions").insert({
        class_id: activeClassId,
        author_id: userId,
        topic: postTopic.trim() || null,
        body: postBody.trim(),
      });
      if (error) throw new Error(error.message ?? "Could not post message.");
    },
    onSuccess: async () => {
      setPostTopic("");
      setPostBody("");
      await queryClient.invalidateQueries({ queryKey: ["discussions", activeClassId] });
      toast.success("Question posted to classroom");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const moderatePost = useMutation({
    mutationFn: async (input: { id: string; patch?: Record<string, unknown>; remove?: boolean }) => {
      if (input.remove) {
        const { error } = await academicDb().from("classroom_discussions").delete().eq("id", input.id);
        if (error) throw new Error(error.message);
      } else if (input.patch) {
        const { error } = await academicDb()
          .from("classroom_discussions")
          .update(input.patch)
          .eq("id", input.id);
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["discussions", activeClassId] });
      toast.success("Discussion updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function loadSession(s: WhiteboardSession) {
    setActiveBoardId(s.id);
    setBoardTitle(s.title);
    setBoardGrade(String(s.grade));
    setBoardSubject(s.subject);
    setBoardTopic(s.topic ?? "");
    setLoadedElements(Array.isArray(s.board_state?.elements) ? s.board_state.elements : []);
    setLoadedBg(s.board_state?.bg ?? "obsidian");
    toast.success(`Loaded "${s.title}"`);
  }

  function onPostSubmit(e: FormEvent) {
    e.preventDefault();
    if (!postBody.trim()) {
      toast.error("Write a question or comment first.");
      return;
    }
    postDiscussion.mutate();
  }

  const classMaterials = activeClass
    ? resources.filter(
        (r) =>
          r.subject.toLowerCase() === activeClass.subject.toLowerCase() ||
          r.grade === activeClass.grade,
      )
    : resources;

  return (
    <AppPage
      title="Digital Classroom & Whiteboard"
      intro="Teach interactively with drawing tools, equations, annotated lesson images, saved boards, and moderated class Q&A."
      action={
        classes.length > 0 ? (
          <Select value={activeClassId} onValueChange={setSelectedClassId}>
            <SelectTrigger className="w-60 bg-background/60">
              <SelectValue placeholder="Select classroom" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  Grade {c.grade} · {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Button asChild variant="outline" size="sm">
            <Link to="/classes">Manage Classes</Link>
          </Button>
        )
      }
    >
      <Tabs defaultValue="whiteboard" className="grid gap-5">
        <TabsList className="flex w-fit flex-wrap bg-panel/90">
          <TabsTrigger value="whiteboard">
            <Presentation className="mr-1.5 size-4" /> Whiteboard
          </TabsTrigger>
          <TabsTrigger value="saved">Saved Boards ({whiteboards.length})</TabsTrigger>
          <TabsTrigger value="discussions">
            <MessageSquare className="mr-1.5 size-4" /> Discussions ({discussions.length})
          </TabsTrigger>
          <TabsTrigger value="materials">
            <FolderOpen className="mr-1.5 size-4" /> Materials ({classMaterials.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="whiteboard" className="grid gap-4">
          <Panel>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="grid gap-1">
                <Label htmlFor="wb-title">Session Title</Label>
                <Input
                  id="wb-title"
                  value={boardTitle}
                  onChange={(e) => setBoardTitle(e.target.value)}
                  className="bg-background/60"
                />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="wb-grade">Grade</Label>
                <Select value={boardGrade} onValueChange={setBoardGrade}>
                  <SelectTrigger id="wb-grade" className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GRADES.map((g) => (
                      <SelectItem key={g} value={String(g)}>
                        Grade {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="wb-subject">Subject</Label>
                <Select value={boardSubject} onValueChange={setBoardSubject}>
                  <SelectTrigger id="wb-subject" className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CBC_SUBJECTS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="wb-topic">Topic / Strand</Label>
                <Input
                  id="wb-topic"
                  placeholder="e.g. Linear Equations"
                  value={boardTopic}
                  onChange={(e) => setBoardTopic(e.target.value)}
                  className="bg-background/60"
                />
              </div>
            </div>
          </Panel>

          <WhiteboardCanvas
            roomId={activeBoardId ?? (activeClassId || null)}
            initialElements={loadedElements}
            initialBg={loadedBg}
            saving={saveBoard.isPending}
            onSave={(state) => saveBoard.mutate(state)}
          />
        </TabsContent>

        <TabsContent value="saved">
          <Panel title="Saved Whiteboard Sessions" subtitle="Reload any saved board for revision.">
            {whiteboards.length === 0 ? (
              <EmptyState
                icon={Presentation}
                title="No saved whiteboard sessions yet"
                description="Draw on the Interactive Whiteboard and click Save to store sessions in Supabase for future revision."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {whiteboards.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background/50 p-4"
                  >
                    <div>
                      <h3 className="font-semibold">{s.title}</h3>
                      <p className="text-xs text-muted-foreground">
                        Grade {s.grade} · {s.subject}
                        {s.topic ? ` · ${s.topic}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Updated {new Date(s.updated_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => loadSession(s)}>
                        Open
                      </Button>
                      {canModerate || s.created_by === userId ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label="Delete whiteboard"
                          onClick={() => deleteBoard.mutate(s.id)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="discussions" className="grid gap-4">
          <Panel title="Ask a Question or Start a Discussion">
            <form onSubmit={onPostSubmit} className="grid gap-3">
              <Input
                placeholder="Topic (optional, e.g. Question 4 on Quadratic Graphs)"
                value={postTopic}
                onChange={(e) => setPostTopic(e.target.value)}
                className="bg-background/60"
              />
              <Textarea
                rows={3}
                placeholder="Share a question, explanation, or classroom note…"
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                className="bg-background/60"
              />
              <div>
                <Button type="submit" variant="hero" disabled={!configured || !activeClassId || postDiscussion.isPending}>
                  <Send className="mr-1.5 size-4" /> Post to Class
                </Button>
              </div>
            </form>
          </Panel>

          <Panel title="Classroom Feed">
            {discussions.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title="No classroom discussions yet"
                description="Join a class and post a question to start a moderated Q&A thread."
              />
            ) : (
              <div className="grid gap-3">
                {[...discussions]
                  .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
                  .map((post) => (
                    <article
                      key={post.id}
                      className="rounded-xl border border-border bg-background/50 p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {post.topic ? <span className="font-semibold">{post.topic}</span> : null}
                          {post.is_pinned ? <Badge variant="secondary">Pinned</Badge> : null}
                          {post.is_resolved ? (
                            <Badge variant="outline" className="border-emerald-accent/40 text-emerald-accent">
                              Resolved
                            </Badge>
                          ) : null}
                        </div>
                        {canModerate || post.author_id === userId ? (
                          <div className="flex items-center gap-1">
                            {canModerate ? (
                              <>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-7"
                                  title="Pin/Unpin"
                                  onClick={() =>
                                    moderatePost.mutate({ id: post.id, patch: { is_pinned: !post.is_pinned } })
                                  }
                                >
                                  <Pin className="size-3.5" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-7"
                                  title="Mark Resolved"
                                  onClick={() =>
                                    moderatePost.mutate({
                                      id: post.id,
                                      patch: { is_resolved: !post.is_resolved },
                                    })
                                  }
                                >
                                  <CheckCircle2 className="size-3.5 text-emerald-accent" />
                                </Button>
                              </>
                            ) : null}
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7"
                              title="Delete"
                              onClick={() => moderatePost.mutate({ id: post.id, remove: true })}
                            >
                              <Trash2 className="size-3.5 text-destructive" />
                            </Button>
                          </div>
                        ) : null}
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-foreground/90">{post.body}</p>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {new Date(post.created_at).toLocaleString()}
                      </p>
                    </article>
                  ))}
              </div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="materials">
          <Panel
            title="Classroom Materials"
            subtitle="Organized by subject, grade, and strand."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/library">Open Digital Library</Link>
              </Button>
            }
          >
            {classMaterials.length === 0 ? (
              <EmptyState
                icon={FolderOpen}
                title="No classroom materials linked yet"
                description="Approved resources matching this class subject and grade appear automatically from the Digital Library."
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {classMaterials.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-xl border border-border bg-background/50 p-4 text-sm"
                  >
                    <p className="font-semibold">{res.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Grade {res.grade} · {res.subject}
                      {res.strand ? ` · ${res.strand}` : ""}
                    </p>
                    {res.description ? (
                      <p className="mt-1.5 text-xs text-muted-foreground">{res.description}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </AppPage>
  );
}
