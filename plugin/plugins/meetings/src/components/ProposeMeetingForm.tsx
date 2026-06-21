"use client";

/**
 * ProposeMeetingForm — the inline form that wires the
 * `createMeeting` server action into the case page.
 *
 * Journey A's cold walk discovered that `createMeeting` existed in
 * `@plugin/plugin-meetings` with zero in-app callers — admins and
 * case managers had no UI path to schedule a meeting. This form
 * fills that gap.
 *
 * Fields:
 *   - Scheduled date (optional — meetings can be created in a
 *     "proposed" state without a date and dated later in
 *     iter-2; the action allows it).
 *   - Required attendee roles (multi-select with sensible defaults
 *     for an initial IEP meeting: parent, sped teacher, gen-ed
 *     teacher, evaluator). Federal IDEA §300.321 requires at minimum
 *     a parent + a special-ed teacher + a representative of the LEA
 *     for an IEP team; the defaults here cover that floor and add
 *     the gen-ed teacher because most IEPs include classroom
 *     placement.
 *
 * The organizer is passed as the current persona's id when known —
 * cm-driven meetings record the cm as organizer, admin-driven ones
 * the admin. Optional so the action can fall back to "no recorded
 * organizer" for legacy callers.
 */
import { useState, useTransition } from "react";
import {
  Button,
  ButtonBar,
  Field,
  FormError,
  TextInput,
  useNavigation,
  useServerAction,
} from "@plugin/ui";
import { createMeetingActionRef } from "../apiRefs.js";

const REQUIRED_ROLE_OPTIONS = [
  { value: "parent", label: "Parent / guardian", defaultChecked: true },
  {
    value: "special_ed_teacher",
    label: "Special-ed teacher",
    defaultChecked: true,
  },
  {
    value: "gen_ed_teacher",
    label: "Gen-ed teacher",
    defaultChecked: true,
  },
  { value: "evaluator", label: "Evaluator", defaultChecked: true },
  {
    value: "related_service_provider",
    label: "Related-service provider",
    defaultChecked: false,
  },
  {
    value: "interpreter",
    label: "Interpreter",
    defaultChecked: false,
  },
  {
    value: "transition_designee",
    label: "Transition designee (age 16+)",
    defaultChecked: false,
  },
  {
    value: "advocate",
    label: "Advocate / parent representative",
    defaultChecked: false,
  },
  { value: "child", label: "Student themselves", defaultChecked: false },
] as const;

export interface ProposeMeetingFormProps {
  readonly studentId: string;
  /**
   * Persona id of whoever's opening the form. Recorded as the
   * meeting's organizer so audit can trace "who scheduled this."
   * Optional because the action allows undefined; pass when known.
   */
  readonly organizerPersonId?: string;
  /** Called when the create-meeting action succeeds + state updates. */
  readonly onSuccess?: () => void;
}

export function ProposeMeetingForm(
  props: ProposeMeetingFormProps,
): React.ReactElement {
  const router = useNavigation();
  const createMeeting = useServerAction(createMeetingActionRef);
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("14:00");
  const [roles, setRoles] = useState<Set<string>>(
    () =>
      new Set(
        REQUIRED_ROLE_OPTIONS.filter((o) => o.defaultChecked).map(
          (o) => o.value,
        ),
      ),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggleRole = (v: string): void => {
    setRoles((cur) => {
      const next = new Set(cur);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next;
    });
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    setError(null);
    if (roles.size === 0) {
      setError("Pick at least one required attendee role.");
      return;
    }
    if (scheduledDate.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      setError("Date must be YYYY-MM-DD.");
      return;
    }
    startTransition(async () => {
      const scheduledAt =
        scheduledDate.length > 0
          ? new Date(`${scheduledDate}T${scheduledTime}:00`).toISOString()
          : undefined;
      const result = await createMeeting({
        studentId: props.studentId,
        requiredRoles: [...roles] as Parameters<
          typeof createMeeting
        >[0]["requiredRoles"],
        ...(props.organizerPersonId !== undefined
          ? { organizerPersonId: props.organizerPersonId }
          : {}),
        ...(scheduledAt !== undefined ? { scheduledAt } : {}),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
      props.onSuccess?.();
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      data-form="propose-meeting"
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Date">
          <TextInput
            name="scheduledDate"
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Time">
          <TextInput
            name="scheduledTime"
            type="time"
            value={scheduledTime}
            onChange={(e) => setScheduledTime(e.target.value)}
            autoComplete="off"
          />
        </Field>
      </div>
      <Field label="Required attendees" required>
        <ul className="flex flex-col gap-1.5">
          {REQUIRED_ROLE_OPTIONS.map((o) => {
            const checked = roles.has(o.value);
            return (
              <li key={o.value}>
                <label className="flex items-center gap-2 text-meta text-ink-soft">
                  <input
                    type="checkbox"
                    name="requiredRoles"
                    value={o.value}
                    checked={checked}
                    onChange={() => toggleRole(o.value)}
                  />
                  {o.label}
                </label>
              </li>
            );
          })}
        </ul>
      </Field>
      <FormError error={error} />
      <ButtonBar>
        <Button
          type="submit"
          variant="solid"
          loading={pending}
          disabled={roles.size === 0}
        >
          Propose meeting
        </Button>
      </ButtonBar>
    </form>
  );
}
