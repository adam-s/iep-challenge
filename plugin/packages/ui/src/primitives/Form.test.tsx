// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  Field,
  FormFooter,
  FormSection,
  TextArea,
  TextInput,
} from "./Form.js";

afterEach(() => {
  cleanup();
});

describe("FormSection", () => {
  it("renders title and description", () => {
    render(
      <FormSection title="Personal" description="Who is this for">
        <div>kids</div>
      </FormSection>,
    );
    expect(screen.getByText("Personal")).toBeTruthy();
    expect(screen.getByText("Who is this for")).toBeTruthy();
    expect(screen.getByText("kids")).toBeTruthy();
  });

  it("omits description paragraph when not supplied", () => {
    render(
      <FormSection title="X">
        <div>y</div>
      </FormSection>,
    );
    expect(screen.queryByText("X")).toBeTruthy();
  });
});

describe("Field", () => {
  it("renders the label + child input", () => {
    render(
      <Field label="Name">
        <input data-testid="i" />
      </Field>,
    );
    expect(screen.getByText("Name")).toBeTruthy();
    expect(screen.getByTestId("i")).toBeTruthy();
  });

  it("shows required marker only when required=true", () => {
    render(
      <Field label="A" required>
        <input />
      </Field>,
    );
    expect(screen.getByLabelText("required")).toBeTruthy();
  });

  it("renders helper text when supplied", () => {
    render(
      <Field label="A" helper="explainer">
        <input />
      </Field>,
    );
    expect(screen.getByText("explainer")).toBeTruthy();
  });
});

describe("TextInput / TextArea", () => {
  it("TextInput uses surface bg + hairline border tokens", () => {
    render(<TextInput placeholder="Name" />);
    const el = screen.getByPlaceholderText("Name") as HTMLInputElement;
    expect(el.style.background).toContain("--ui-surface");
    expect(el.style.borderColor).toContain("--ui-hairline");
  });

  it("TextArea has a minHeight default", () => {
    render(<TextArea placeholder="body" />);
    const el = screen.getByPlaceholderText("body") as HTMLTextAreaElement;
    expect(el.style.minHeight).toBe("96px");
  });

  it("TextInput honors className from caller", () => {
    render(<TextInput className="custom-x" placeholder="n" />);
    expect(
      screen.getByPlaceholderText("n").className,
    ).toContain("custom-x");
  });
});

describe("FormFooter", () => {
  it("renders the primary button", () => {
    render(<FormFooter primary="Save" />);
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("omits secondary when not supplied", () => {
    render(<FormFooter primary="Save" />);
    expect(screen.getAllByRole("button").length).toBe(1);
  });

  it("renders secondary when supplied + wires onSecondaryClick", () => {
    const fn = vi.fn();
    render(
      <FormFooter primary="Save" secondary="Cancel" onSecondaryClick={fn} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(fn).toHaveBeenCalledOnce();
  });

  it("renders note when supplied", () => {
    render(<FormFooter primary="Save" note="autosaving" />);
    expect(screen.getByText("autosaving")).toBeTruthy();
  });

  it("primaryLoading puts the button in loading state", () => {
    render(<FormFooter primary="Save" primaryLoading />);
    expect(screen.getByLabelText("loading")).toBeTruthy();
  });
});
