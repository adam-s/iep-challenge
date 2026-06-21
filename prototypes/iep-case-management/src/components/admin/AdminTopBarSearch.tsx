"use client";

import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { useState } from "react";

export function AdminTopBarSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        if (q.length === 0) return;
        router.push(`/ops/search?q=${encodeURIComponent(q)}`);
      }}
      className="relative flex items-center"
      role="search"
    >
      <SearchIcon className="absolute left-2 size-3.5 text-zinc-400" aria-hidden />
      <input
        type="search"
        name="q"
        placeholder="Search students, staff, schools…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-72 rounded-md border border-zinc-200 bg-zinc-50 py-1.5 pl-7 pr-3 text-sm placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900"
      />
    </form>
  );
}
