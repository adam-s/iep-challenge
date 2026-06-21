import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pager({
  basePath,
  page,
  total,
  pageSize,
}: {
  basePath: string;
  page: number;
  total: number;
  pageSize: number;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const prev = page > 1 ? `${basePath}?page=${page - 1}` : null;
  const next = page < totalPages ? `${basePath}?page=${page + 1}` : null;
  return (
    <div
      className="mt-4 flex items-center justify-between text-xs"
      style={{ color: "var(--shell-muted)" }}
    >
      <span className="font-mono tabular-nums">
        {start}–{end} of {total}
      </span>
      <div className="flex items-center gap-1">
        <NavLink href={prev} label="Previous" icon={<ChevronLeft size={13} />} />
        <span className="px-2 font-mono tabular-nums">
          {page} / {totalPages}
        </span>
        <NavLink href={next} label="Next" icon={<ChevronRight size={13} />} trailing />
      </div>
    </div>
  );
}

function NavLink({
  href,
  label,
  icon,
  trailing,
}: {
  href: string | null;
  label: string;
  icon: React.ReactNode;
  trailing?: boolean;
}) {
  const base =
    "inline-flex items-center gap-1 rounded-md border bg-white px-2 py-1";
  if (!href) {
    return (
      <span
        className={base}
        style={{
          borderColor: "var(--shell-hairline)",
          color: "var(--shell-muted)",
          opacity: 0.5,
        }}
      >
        {!trailing && icon}
        {label}
        {trailing && icon}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className={base}
      style={{
        borderColor: "var(--shell-hairline)",
        color: "var(--shell-ink)",
      }}
    >
      {!trailing && icon}
      {label}
      {trailing && icon}
    </Link>
  );
}
