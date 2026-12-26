import { Search } from "lucide-react";
import { useState, type ReactNode } from "react";

import { authInputClass } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADMIN_PAGE_SIZE, pageCount } from "@/lib/admin-search";

export function AdminSearch({
  initial,
  label,
  onSearch,
  children,
}: {
  initial: string;
  label: string;
  onSearch: (text: string) => void;
  children?: ReactNode;
}) {
  const [text, setText] = useState(initial);
  return (
    <form
      noValidate
      className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(text.trim());
      }}
    >
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={80}
        className={authInputClass}
      />
      {children}
      <Button type="submit" variant="hero" size="lg">
        <Search aria-hidden /> Search
      </Button>
    </form>
  );
}

export function Pager({
  page,
  total,
  shown,
  noun,
  onPage,
}: {
  page: number;
  total: number;
  shown: number;
  noun: string;
  onPage: (page: number) => void;
}) {
  const pages = pageCount(total);
  const from = (page - 1) * ADMIN_PAGE_SIZE + 1;
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <p className="min-w-0 text-sm text-muted-foreground">
        {shown > 0 ? `Showing ${from}–${from + shown - 1} of ${total} ${noun}` : `No ${noun} to show`}
      </p>
      {pages > 1 || page > 1 ? (
        <div className="grid grid-cols-[auto_auto_auto] items-center justify-start gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const pill = "inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold";

export function RoleBadge({ roles }: { roles: string[] }) {
  if (roles.includes("super_admin"))
    return <span className={`${pill} border-accent-strong text-foreground`}>Super admin</span>;
  if (roles.includes("admin")) return <span className={`${pill} border-lilac/50 text-lilac`}>Admin</span>;
  return <span className="text-muted-foreground">—</span>;
}

export function accountTypeLabel(type: string | null) {
  return type === "teacher" ? "Teacher" : type === "student" ? "Student" : "Not set";
}
