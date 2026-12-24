import { cn } from "@/lib/utils";

/** Stand-in brand mark (open book + graduation cap) until the approved logo file is supplied. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <img src="/favicon.svg" alt="" width={36} height={36} className="size-9 shrink-0 rounded-xl" />
      <span className="font-display text-lg font-bold tracking-tight">
        CBC <span className="text-lilac">NEXUS</span>
      </span>
    </span>
  );
}
