import {
  ArrowUpRight,
  Circle,
  Download,
  Eraser,
  Grid3x3,
  Highlighter,
  ImagePlus,
  Minus,
  PenTool,
  Redo2,
  Save,
  Sigma,
  Square,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import type { WhiteboardElement } from "@/lib/academic-queries";
import { cn } from "@/lib/utils";

type Tool = "pen" | "highlighter" | "eraser" | "line" | "rect" | "circle" | "arrow" | "text" | "equation";
type BoardBg = "obsidian" | "grid" | "lined";

const COLORS = [
  "#F8FAFC",
  "#A855F7",
  "#3B82F6",
  "#22D3EE",
  "#F59E0B",
  "#10B981",
  "#F43F5E",
];

const QUICK_EQUATIONS = ["y = mx + c", "a² + b² = c²", "F = m × a", "x = (-b ± √(b²-4ac)) / 2a", "V = πr²h"];

function drawElement(ctx: CanvasRenderingContext2D, el: WhiteboardElement) {
  ctx.save();
  ctx.strokeStyle = el.color;
  ctx.fillStyle = el.color;
  ctx.lineWidth = el.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (el.kind === "stroke") {
    if (el.tool === "highlighter") {
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = el.width * 3.2;
    } else if (el.tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = el.width * 4;
    }
    if (el.points.length === 1 && el.points[0]) {
      ctx.beginPath();
      ctx.arc(el.points[0].x, el.points[0].y, el.width / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (el.points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(el.points[0]!.x, el.points[0]!.y);
      for (let i = 1; i < el.points.length; i += 1) {
        ctx.lineTo(el.points[i]!.x, el.points[i]!.y);
      }
      ctx.stroke();
    }
  } else if (el.kind === "line") {
    ctx.beginPath();
    ctx.moveTo(el.x1, el.y1);
    ctx.lineTo(el.x2, el.y2);
    ctx.stroke();
  } else if (el.kind === "rect") {
    ctx.strokeRect(el.x1, el.y1, el.x2 - el.x1, el.y2 - el.y1);
  } else if (el.kind === "circle") {
    const r = Math.hypot(el.x2 - el.x1, el.y2 - el.y1);
    ctx.beginPath();
    ctx.arc(el.x1, el.y1, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (el.kind === "arrow") {
    const head = Math.max(10, el.width * 4);
    const angle = Math.atan2(el.y2 - el.y1, el.x2 - el.x1);
    ctx.beginPath();
    ctx.moveTo(el.x1, el.y1);
    ctx.lineTo(el.x2, el.y2);
    ctx.moveTo(el.x2, el.y2);
    ctx.lineTo(el.x2 - head * Math.cos(angle - Math.PI / 6), el.y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(el.x2, el.y2);
    ctx.lineTo(el.x2 - head * Math.cos(angle + Math.PI / 6), el.y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  } else if (el.kind === "text" || el.kind === "equation") {
    ctx.font =
      el.kind === "equation"
        ? `600 ${Math.max(18, el.width * 5)}px "JetBrains Mono", monospace`
        : `500 ${Math.max(16, el.width * 4.5)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(el.text, el.x, el.y);
  }

  ctx.restore();
}

export function WhiteboardCanvas({
  roomId,
  initialElements,
  initialBg = "obsidian",
  readOnly = false,
  onSave,
  saving = false,
}: {
  roomId?: string | null;
  initialElements?: WhiteboardElement[];
  initialBg?: BoardBg;
  readOnly?: boolean;
  onSave?: (state: { elements: WhiteboardElement[]; bg: BoardBg }) => void;
  saving?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const activeElementRef = useRef<WhiteboardElement | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const [elements, setElements] = useState<WhiteboardElement[]>(initialElements ?? []);
  const [redoStack, setRedoStack] = useState<WhiteboardElement[]>([]);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#A855F7");
  const [thickness, setThickness] = useState(3);
  const [bg, setBg] = useState<BoardBg>(initialBg);
  const [textDraft, setTextDraft] = useState("");
  const [bgImgUrl, setBgImgUrl] = useState<string | null>(null);

  // Sync incoming session switch
  useEffect(() => {
    setElements(initialElements ?? []);
    setRedoStack([]);
  }, [initialElements]);

  useEffect(() => {
    setBg(initialBg);
  }, [initialBg]);

  // Real-time room broadcast via Supabase Realtime when configured and roomId is present
  useEffect(() => {
    if (!isSupabaseConfigured() || !roomId) return;
    const ch = supabase.channel(`whiteboard:${roomId}`);
    ch.on("broadcast", { event: "element:created" }, ({ payload }) => {
      const el = payload as WhiteboardElement | undefined;
      if (!el?.id) return;
      setElements((prev) => (prev.some((item) => item.id === el.id) ? prev : [...prev, el]));
    });
    ch.on("broadcast", { event: "board:cleared" }, () => {
      setElements([]);
      setRedoStack([]);
    });
    ch.subscribe();
    channelRef.current = ch;
    return () => {
      void supabase.removeChannel(ch);
      channelRef.current = null;
    };
  }, [roomId]);

  const broadcast = useCallback((event: "element:created" | "board:cleared", payload?: unknown) => {
    if (!channelRef.current) return;
    void channelRef.current.send({ type: "broadcast", event, payload: payload ?? {} });
  }, []);

  const renderCanvas = useCallback(
    (preview?: WhiteboardElement | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Background fill
      ctx.fillStyle = "#080B14";
      ctx.fillRect(0, 0, w, h);

      if (bg === "grid") {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += 36) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (bg === "lined") {
        ctx.strokeStyle = "rgba(96, 165, 250, 0.16)";
        ctx.lineWidth = 1;
        for (let y = 40; y <= h; y += 34) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      }

      if (bgImgRef.current) {
        const img = bgImgRef.current;
        const scale = Math.min(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }

      // Draw strokes onto an offscreen-compatible pass (eraser clears only annotations if no bg)
      for (const el of elements) drawElement(ctx, el);
      if (preview) drawElement(ctx, preview);
    },
    [bg, elements],
  );

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas, bgImgUrl]);

  function getPoint(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    if (readOnly) return;
    const pt = getPoint(e);

    if (tool === "text" || tool === "equation") {
      const value = textDraft.trim();
      if (!value) {
        toast.error(tool === "equation" ? "Enter or pick an equation first." : "Enter text first.");
        return;
      }
      const el: WhiteboardElement = {
        id: crypto.randomUUID(),
        kind: tool,
        color,
        width: thickness,
        x: pt.x,
        y: pt.y,
        text: value,
      };
      setElements((prev) => [...prev, el]);
      setRedoStack([]);
      broadcast("element:created", el);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const id = crypto.randomUUID();
    if (tool === "pen" || tool === "highlighter" || tool === "eraser") {
      activeElementRef.current = {
        id,
        kind: "stroke",
        tool,
        color,
        width: thickness,
        points: [pt],
      };
    } else {
      activeElementRef.current = {
        id,
        kind: tool,
        color,
        width: thickness,
        x1: pt.x,
        y1: pt.y,
        x2: pt.x,
        y2: pt.y,
      };
    }
    renderCanvas(activeElementRef.current);
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (readOnly || !activeElementRef.current) return;
    const pt = getPoint(e);
    const current = activeElementRef.current;
    if (current.kind === "stroke") {
      current.points.push(pt);
    } else if (
      current.kind === "line" ||
      current.kind === "rect" ||
      current.kind === "circle" ||
      current.kind === "arrow"
    ) {
      current.x2 = pt.x;
      current.y2 = pt.y;
    }
    renderCanvas(current);
  }

  function onPointerUp() {
    if (readOnly || !activeElementRef.current) return;
    const finalized = activeElementRef.current;
    activeElementRef.current = null;
    setElements((prev) => [...prev, finalized]);
    setRedoStack([]);
    broadcast("element:created", finalized);
  }

  function onImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      bgImgRef.current = img;
      setBgImgUrl(url);
      toast.success("Document image loaded for annotation");
    };
    img.src = url;
    e.target.value = "";
  }

  function undo() {
    setElements((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      setRedoStack((r) => [...r, last]);
      return prev.slice(0, -1);
    });
  }

  function redo() {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1]!;
      setElements((els) => [...els, last]);
      return prev.slice(0, -1);
    });
  }

  function clearBoard() {
    setElements([]);
    setRedoStack([]);
    bgImgRef.current = null;
    setBgImgUrl(null);
    broadcast("board:cleared");
  }

  function exportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `cbc-nexus-whiteboard-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  const tools: { id: Tool; label: string; icon: typeof PenTool }[] = [
    { id: "pen", label: "Pen", icon: PenTool },
    { id: "highlighter", label: "Highlighter", icon: Highlighter },
    { id: "eraser", label: "Eraser", icon: Eraser },
    { id: "line", label: "Line", icon: Minus },
    { id: "rect", label: "Rectangle", icon: Square },
    { id: "circle", label: "Circle", icon: Circle },
    { id: "arrow", label: "Arrow", icon: ArrowUpRight },
    { id: "text", label: "Text", icon: Type },
    { id: "equation", label: "Equation", icon: Sigma },
  ];

  return (
    <div className="grid gap-3">
      {!readOnly ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-panel/90 p-3">
          <div className="flex flex-wrap items-center gap-1">
            {tools.map((t) => (
              <Button
                key={t.id}
                type="button"
                size="sm"
                variant={tool === t.id ? "hero" : "outline"}
                onClick={() => setTool(t.id)}
                title={t.label}
                className="h-8 px-2.5"
              >
                <t.icon className="size-3.5" />
                <span className="ml-1 hidden text-xs sm:inline">{t.label}</span>
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 border-l border-border pl-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setColor(c)}
                className={cn(
                  "size-5 rounded-full border transition-transform",
                  color === c ? "scale-125 border-white" : "border-border",
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <label className="flex items-center gap-1.5 border-l border-border pl-2 text-xs text-muted-foreground">
            <span>Size</span>
            <input
              type="range"
              min={1}
              max={12}
              value={thickness}
              onChange={(e) => setThickness(Number(e.target.value))}
              className="w-20 accent-purple-500"
            />
          </label>

          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setBg((b) => (b === "obsidian" ? "grid" : b === "grid" ? "lined" : "obsidian"))}
              className="h-8 px-2.5"
              title="Toggle board background"
            >
              <Grid3x3 className="mr-1 size-3.5" />
              <span className="text-xs capitalize">{bg}</span>
            </Button>
            <label className="inline-flex h-8 cursor-pointer items-center rounded-md border border-border bg-secondary/40 px-2.5 text-xs font-medium hover:bg-accent">
              <ImagePlus className="mr-1 size-3.5" /> Annotate
              <input type="file" accept="image/*" onChange={onImageUpload} className="sr-only" />
            </label>
            <Button type="button" size="icon" variant="outline" className="size-8" onClick={undo} title="Undo">
              <Undo2 className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="outline" className="size-8" onClick={redo} title="Redo">
              <Redo2 className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="outline" className="size-8" onClick={exportPng} title="Export PNG">
              <Download className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-8 text-destructive" onClick={clearBoard} title="Clear board">
              <Trash2 className="size-3.5" />
            </Button>
            {onSave ? (
              <Button
                type="button"
                size="sm"
                variant="hero"
                disabled={saving}
                onClick={() => onSave({ elements, bg })}
                className="h-8"
              >
                <Save className="mr-1 size-3.5" /> {saving ? "Saving…" : "Save"}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {(tool === "text" || tool === "equation") && !readOnly ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background/50 p-2.5">
          <Input
            value={textDraft}
            onChange={(e) => setTextDraft(e.target.value)}
            placeholder={
              tool === "equation"
                ? "Type equation then click on board to place…"
                : "Type note then click on board to place…"
            }
            className="max-w-sm bg-background/70"
          />
          {tool === "equation"
            ? QUICK_EQUATIONS.map((eq) => (
                <button
                  key={eq}
                  type="button"
                  onClick={() => setTextDraft(eq)}
                  className="rounded-lg border border-border bg-card px-2.5 py-1 font-mono text-xs text-cyan-accent hover:border-primary/50"
                >
                  {eq}
                </button>
              ))
            : null}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border shadow-card">
        <canvas
          ref={canvasRef}
          width={1200}
          height={640}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          className={cn(
            "block aspect-[15/8] w-full touch-none bg-[#080B14]",
            readOnly ? "cursor-default" : "cursor-crosshair",
          )}
        />
      </div>
    </div>
  );
}
