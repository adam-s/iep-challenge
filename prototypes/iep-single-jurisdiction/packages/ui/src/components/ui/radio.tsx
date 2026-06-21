import * as React from "react";
import { cn } from "../../lib/cn";

// Native-radio primitive matching the Checkbox shape. Apps that need a
// fieldset of mutually-exclusive choices group two or more Radios under
// a shared `name`. We could lift this to Radix RadioGroup later if we
// need full keyboard support beyond browser-native; the native radio
// already handles arrow-key navigation within a group.
export type RadioProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type"
>;

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      type="radio"
      className={cn(
        "size-4 cursor-pointer border-border-default accent-primary disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Radio.displayName = "Radio";
