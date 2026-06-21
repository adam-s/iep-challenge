"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Page, PageBody, PageHeader } from "@/components/page";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/ui/field";
import { Specimen, Variant } from "../gallery-kit";

export default function InputsGalleryPage() {
  const [agreed, setAgreed] = useState(true);
  const [delivery, setDelivery] = useState("email");
  const [reminders, setReminders] = useState(true);

  return (
    <Page>
      <PageHeader
        eyebrow="Components"
        title="Inputs & controls"
        description="The form controls. Each is unstyled state plus the shared token surface — wrap any of them in a Field to get the canonical label, hint, and spacing instead of hand-pairing a label with a control."
      />
      <PageBody>
        <Specimen
          title="Input"
          note="A single-line text control. Always give it a placeholder that shows the expected shape, and a Label or Field so it is reachable. Disabled when the value is blocked."
          api="<Input type placeholder disabled />"
        >
          <div className="flex max-w-md flex-col gap-4">
            <Variant label="text">
              <Input defaultValue="Jordan Rivera" aria-label="Preferred contact name" />
            </Variant>
            <Variant label="placeholder">
              <Input placeholder="Family's preferred contact name" />
            </Variant>
            <Variant label="disabled">
              <Input defaultValue="Locked until consent is on file" disabled aria-label="Disabled field example" />
            </Variant>
          </div>
        </Specimen>

        <Specimen
          title="Textarea"
          note="A multi-line control for notes and longer narrative — present-level summaries, meeting notes. It grows with its content."
          api="<Textarea placeholder />"
        >
          <div className="max-w-md">
            <Textarea placeholder="Summarize the student's present levels of performance." />
          </div>
        </Specimen>

        <Specimen
          title="Select"
          note="A single choice from a closed list. Compose Select › SelectTrigger › SelectValue with the SelectContent › SelectItem options. Use it over a long radio group."
          api="Select / SelectTrigger / SelectValue / SelectContent / SelectItem"
        >
          <div className="max-w-xs">
            <Select defaultValue="annual">
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose a meeting type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="initial">Initial evaluation</SelectItem>
                <SelectItem value="annual">Annual review</SelectItem>
                <SelectItem value="reeval">Reevaluation</SelectItem>
                <SelectItem value="amendment">Amendment</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Specimen>

        <Specimen
          title="Checkbox"
          note="A single on/off agreement. Pair it with a Label tied to the same control so the text is part of the hit target."
          api="<Checkbox /> + <Label>"
        >
          <Label htmlFor="consent-ack" className="cursor-pointer">
            <Checkbox
              id="consent-ack"
              checked={agreed}
              onCheckedChange={(v) => setAgreed(v === true)}
              aria-label="The family has reviewed and agreed to the plan"
            />
            The family has reviewed and agreed to the plan
          </Label>
        </Specimen>

        <Specimen
          title="RadioGroup"
          note="One choice from a short, visible set of options. Each RadioGroupItem pairs with a Label; the group owns the selected value."
          api="RadioGroup / RadioGroupItem"
        >
          <RadioGroup
            value={delivery}
            onValueChange={setDelivery}
            className="max-w-xs"
            aria-label="How to deliver the plan to the family"
          >
            <Label htmlFor="d-email" className="cursor-pointer">
              <RadioGroupItem id="d-email" value="email" aria-label="Email the family" />
              Email the family
            </Label>
            <Label htmlFor="d-mail" className="cursor-pointer">
              <RadioGroupItem id="d-mail" value="mail" aria-label="Mail a printed packet" />
              Mail a printed packet
            </Label>
            <Label htmlFor="d-hand" className="cursor-pointer">
              <RadioGroupItem id="d-hand" value="hand" aria-label="Hand off at the meeting" />
              Hand off at the meeting
            </Label>
          </RadioGroup>
        </Specimen>

        <Specimen
          title="Switch"
          note="A toggle for a setting that takes effect immediately — not a form field you submit. Pair with a Label that names the setting."
          api="<Switch checked onCheckedChange />"
        >
          <Label htmlFor="reminders" className="cursor-pointer">
            <Switch
              id="reminders"
              checked={reminders}
              onCheckedChange={setReminders}
              aria-label="Send the family reminder notices"
            />
            Send the family reminder notices
          </Label>
        </Specimen>

        <Specimen
          title="Progress"
          note="A determinate meter for completion — how much of a plan is drafted, how far an evaluation has come. Pass value 0–100."
          api="<Progress value={n} />"
        >
          <div className="flex max-w-md flex-col gap-6">
            <Variant label="value={40}">
              <Progress value={40} className="w-64" />
            </Variant>
            <Variant label="value={100}">
              <Progress value={100} className="w-64" />
            </Variant>
          </div>
        </Specimen>

        <Specimen
          title="Field"
          note="The one label-plus-control wrapper. Owns the uppercase label (optionally icon-prefixed), an optional trailing action, the control, and a hint below. Reach for this instead of hand-pairing a Label with a control."
          api="{ label, icon?, hint?, htmlFor?, action?, children }"
        >
          <div className="max-w-md">
            <Field
              label="Family email"
              icon={Mail}
              htmlFor="family-email"
              hint="We'll send the notice and a copy of the plan here."
            >
              <Input
                id="family-email"
                type="email"
                placeholder="name@example.com"
              />
            </Field>
          </div>
        </Specimen>
      </PageBody>
    </Page>
  );
}
