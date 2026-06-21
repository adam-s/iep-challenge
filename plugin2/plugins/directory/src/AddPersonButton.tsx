import type { ReactNode } from "react";
import { Button } from "@plugin/ui";

interface AddPersonButtonProps {
   
  readonly disabledReason?: string;
}

export function AddPersonButton(props: AddPersonButtonProps): ReactNode {
  const disabled = props.disabledReason !== undefined;
  if (disabled) {

    return (
      <Button
        type="button"
        variant="primary"
        disabled
        title={props.disabledReason}
        data-act="directory.addPerson"
      >
        + Add person
      </Button>
    );
  }

  return (
    <a
      href="/people/new"
      data-act="directory.addPerson"
      style={{ textDecoration: "none" }}
    >
      <Button type="button" variant="primary" data-component="add-person-button">
        + Add person
      </Button>
    </a>
  );
}
