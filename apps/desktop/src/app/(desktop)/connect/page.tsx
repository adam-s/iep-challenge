import { ConnectClient } from "./connect-client";
import { PageHeader } from "@/components/shell/page-header";

export default function ConnectPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Connect a phone"
        description="Open this page on a phone by scanning the code. The code includes a one-time key that pairs that phone with this laptop. Only this laptop ever sees the data."
      />
      <div className="mx-auto max-w-3xl px-5 py-6 md:px-8">
        <ConnectClient />
      </div>
    </div>
  );
}
