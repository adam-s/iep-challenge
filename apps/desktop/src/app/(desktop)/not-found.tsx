import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";

export default function NotFound() {
  return (
    <div>
      <PageHeader
        eyebrow="404"
        title="Not found"
        description="That record doesn't exist on this device."
      />
      <div className="mx-auto max-w-3xl px-5 py-6 md:px-8">
        <Link
          href="/students"
          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ background: "var(--shell-accent)" }}
        >
          Back to students
        </Link>
      </div>
    </div>
  );
}
