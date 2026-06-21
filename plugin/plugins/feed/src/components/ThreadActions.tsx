"use client";

/**
 * ThreadActions — pin / snooze (24h) / archive gestures on
 * the currently open thread (M5b). Renders as small icon
 * buttons in the thread detail header. Each calls the feed
 * plugin's lifecycle server action; router.refresh re-renders
 * the page so the new state appears in the rail counts +
 * thread list immediately.
 */
import { useTransition } from "react";
import { Button, useNavigation, useServerAction } from "@plugin/ui";
import {
  archivePostActionRef,
  pinPostActionRef,
  snoozePostActionRef,
} from "../apiRefs.js";

export interface ThreadActionsProps {
  readonly postId: string;
  readonly pinned: boolean;
  readonly snoozed: boolean;
  readonly archived: boolean;
}

const SNOOZE_DEFAULT_HOURS = 24;

export function ThreadActions(props: ThreadActionsProps): React.ReactElement {
  const router = useNavigation();
  const pin = useServerAction(pinPostActionRef);
  const snooze = useServerAction(snoozePostActionRef);
  const archive = useServerAction(archivePostActionRef);
  const [pending, startTransition] = useTransition();

  const fire = (
    fn: () => Promise<{ ok: true } | { ok: false; error: string }>,
  ): void => {
    startTransition(async () => {
      const result = await fn();
      if (result.ok) router.refresh();
    });
  };

  return (
    <div className="flex items-center gap-1">
      <Button
        variant={props.pinned ? "solid" : "outline"}
        size="sm"
        loading={pending}
        onClick={() => fire(() => pin({ postId: props.postId, pin: !props.pinned }))}
      >
        {props.pinned ? "Unpin" : "Pin"}
      </Button>
      <Button
        variant={props.snoozed ? "solid" : "outline"}
        size="sm"
        loading={pending}
        onClick={() =>
          fire(() =>
            snooze({
              postId: props.postId,
              hours: props.snoozed ? 0 : SNOOZE_DEFAULT_HOURS,
            }),
          )
        }
      >
        {props.snoozed ? "Unsnooze" : `Snooze ${String(SNOOZE_DEFAULT_HOURS)}h`}
      </Button>
      <Button
        variant={props.archived ? "solid" : "outline"}
        size="sm"
        loading={pending}
        onClick={() =>
          fire(() => archive({ postId: props.postId, archive: !props.archived }))
        }
      >
        {props.archived ? "Unarchive" : "Archive"}
      </Button>
    </div>
  );
}
