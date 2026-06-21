/** DatePicker — COMPOSED from Calendar + Popover + Button (shadcn's standard
 *  date-picker recipe). For meeting scheduling + the deadline layer. */
import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "./button.js";
import { Calendar } from "./calendar.js";
import { Popover, PopoverContent, PopoverTrigger } from "./popover.js";
import { cn } from "../../lib/cn.js";

export function DatePicker(props: {
  readonly value?: Date;
  readonly onChange?: (date?: Date) => void;
  readonly placeholder?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn("w-56 justify-start gap-2 font-normal", !props.value && "text-muted-foreground")}
        >
          <CalendarIcon className="size-4" />
          {props.value ? format(props.value, "PPP") : (props.placeholder ?? "Pick a date")}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          {...(props.value ? { selected: props.value } : {})}
          {...(props.onChange ? { onSelect: props.onChange } : {})}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
