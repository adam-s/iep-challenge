import { AtSign, Paperclip, Smile, Sparkles } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PersonName } from "@/components/ui/person-name";
import { SectionLabel } from "@/components/ui/section";
import { Timestamp } from "@/components/ui/timestamp";
import { chatChannel, chatMessages, people, type ChatMessage } from "@/lib/sample/views";

// Chat view — a channel conversation: a hashed channel header, day-divided
// messages (human + an AI-agent summary in the accent surface), and a composer.
// A reading-measure column rather than a full pane (the existing /chat owns the
// full-pane treatment). Server Component.
export default function ChatView() {
  // Group consecutive messages by day for the dividers.
  const days = [...new Set(chatMessages.map((m) => m.day))];
  return (
    <Page>
      <PageHeader
        eyebrow="Views · Chat"
        title={`#${chatChannel.name}`}
        description={chatChannel.topic}
      />
      <PageBody>
        <div className="max-w-2xl space-y-4">
          {days.map((day) => (
            <div key={day} className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <SectionLabel>{day}</SectionLabel>
                <span className="h-px flex-1 bg-border" />
              </div>
              {chatMessages.filter((m) => m.day === day).map((m) => (
                <Message key={m.id} message={m} />
              ))}
            </div>
          ))}

          {/* composer */}
          <div className="mt-2 overflow-hidden rounded-xl ring-1 ring-foreground/10">
            <p className="px-3 pt-3 text-label text-muted-foreground">Message #{chatChannel.name}</p>
            <div className="flex items-center gap-3 px-3 py-3 text-muted-foreground">
              <Paperclip className="size-4" strokeWidth={1.75} />
              <AtSign className="size-4" strokeWidth={1.75} />
              <Smile className="size-4" strokeWidth={1.75} />
              <Button size="sm" className="ml-auto">Send</Button>
            </div>
          </div>
        </div>
      </PageBody>
    </Page>
  );
}

function Message({ message: m }: { message: ChatMessage }) {
  if (m.bot) {
    return (
      <div className="flex gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-accent text-primary">
          <Sparkles className="size-4" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <PersonName>AI agent</PersonName>
            <Timestamp variant="inline" className="text-micro">{m.when}</Timestamp>
          </div>
          <div className="mt-1 rounded-lg border border-surface-accent-border bg-surface-accent px-3 py-2 text-body leading-relaxed text-foreground">
            {m.body}
          </div>
        </div>
      </div>
    );
  }
  const author = m.authorId ? people[m.authorId] : undefined;
  return (
    <div className="flex gap-3">
      <InitialsAvatar initials={author?.initials} name={author?.name} size="sm" muted className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <PersonName>{author?.name ?? "Someone"}</PersonName>
          <Timestamp variant="inline" className="text-micro">{m.when}</Timestamp>
        </div>
        <p className="mt-0.5 text-body leading-relaxed text-foreground">{m.body}</p>
      </div>
    </div>
  );
}
