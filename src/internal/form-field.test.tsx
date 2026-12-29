import { describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { Select } from "../components/select";
import { TextArea, TextBox } from "../components/textbox";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const fieldIn = (container: Element) => container.querySelector<Field>("input, textarea, select")!;
const descriptionOf = (field: Field) =>
  (field.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(" ");

describe.each([
  { name: "TextBox", Component: TextBox as React.ElementType },
  { name: "TextArea", Component: TextArea as React.ElementType },
  { name: "Select", Component: Select as React.ElementType },
])("$name label and error state", ({ Component }) => {
  test("clicking the label focuses the field", async () => {
    const { container } = await render(<Component label="Email" />);
    container.querySelector("label")!.click();
    expect(document.activeElement).toBe(fieldIn(container));
  });

  test("keeps the label connected when an id is passed", async () => {
    const { container } = await render(<Component label="Email" id="email" />);
    expect(fieldIn(container).id).toBe("email");
    expect(fieldIn(container).labels![0]?.textContent).toBe("Email");
  });

  test("fields with the same label stay separate", async () => {
    const { container } = await render(<><Component label="Email" /><Component label="Email" /></>);
    const labels = container.querySelectorAll("label");
    const fields = container.querySelectorAll("input, textarea, select");
    expect(labels[1].control).toBe(fields[1]);
  });

  test("an error marks the field invalid", async () => {
    const { container } = await render(<Component error="Required" />);
    expect(fieldIn(container).getAttribute("aria-invalid")).toBe("true");
  });

  test("the error describes the field in place of the helper text", async () => {
    const { container } = await render(<Component error="Required" helperText="Work email" />);
    expect(descriptionOf(fieldIn(container))).toBe("Required");
  });

  test("helper text describes the field", async () => {
    const { container } = await render(<Component helperText="Work email" />);
    expect(descriptionOf(fieldIn(container))).toBe("Work email");
  });

  test("keeps a description passed by the consumer", async () => {
    const { container } = await render(
      <><p id="hint">Hint</p><Component error="Required" aria-describedby="hint" /></>
    );
    expect(descriptionOf(fieldIn(container))).toBe("Hint Required");
  });

  test("adds no error or description attributes to a plain field", async () => {
    const { container } = await render(<Component label="Email" />);
    expect(fieldIn(container).hasAttribute("aria-invalid")).toBe(false);
    expect(fieldIn(container).hasAttribute("aria-describedby")).toBe(false);
  });

  test("respects aria-invalid passed without an error message", async () => {
    const { container } = await render(<Component aria-invalid />);
    expect(fieldIn(container).getAttribute("aria-invalid")).toBe("true");
  });
});
