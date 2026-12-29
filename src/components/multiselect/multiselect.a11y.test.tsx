import { useState } from "react";
import axe from "axe-core";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Modal } from "../modal";
import { MultiSelect } from "./multiselect";

const options = [
  { value: "a", label: "Option A" },
  { value: "b", label: "Option B" },
  { value: "c", label: "Option C", disabled: true },
];
const grouped = [
  { label: "Fruits", options: [{ value: "a", label: "Apple" }] },
  { label: "Vegetables", options: [{ value: "c", label: "Carrot" }] },
];

const input = () => document.querySelector<HTMLInputElement>("input")!;
const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]');
const optionLabels = (selector = "") =>
  [...document.querySelectorAll(`[role="option"]${selector}`)].map((el) => el.textContent);
const textOfIds = (ids: string | null | undefined) =>
  (ids ?? "").split(" ").filter(Boolean).map((id) => document.getElementById(id)?.textContent).join(" ");
const activeOption = () => textOfIds(input().getAttribute("aria-activedescendant"));
const expanded = () => input().getAttribute("aria-expanded");
const press = (keys: string) => userEvent.keyboard(keys);

async function open() {
  input().focus();
  await expect.poll(listbox).not.toBeNull();
}

describe("MultiSelect combobox semantics", () => {
  test("the input is a combobox that reports whether the list is open", async () => {
    await render(<MultiSelect options={options} />);
    expect(input().getAttribute("role")).toBe("combobox");
    expect(expanded()).toBe("false");
    await open();
    expect(expanded()).toBe("true");
    expect(document.getElementById(input().getAttribute("aria-controls")!)).toBe(listbox());
  });

  test("the list is a named multi-select listbox", async () => {
    await render(<MultiSelect label="Colors" options={options} />);
    await open();
    expect(listbox()!.getAttribute("aria-multiselectable")).toBe("true");
    expect(textOfIds(listbox()!.getAttribute("aria-labelledby"))).toBe("Colors");
  });

  test("options report their selected and disabled state", async () => {
    await render(<MultiSelect options={options} defaultValue={["b"]} />);
    await open();
    expect(optionLabels('[aria-selected="true"]')).toEqual(["Option B"]);
    expect(optionLabels('[aria-selected="false"]')).toEqual(["Option A", "Option C"]);
    expect(optionLabels('[aria-disabled="true"]')).toEqual(["Option C"]);
  });

  test("groups are named by their label", async () => {
    await render(<MultiSelect options={grouped} />);
    await open();
    const groups = [...document.querySelectorAll('[role="group"]')];
    expect(groups.map((g) => textOfIds(g.getAttribute("aria-labelledby")))).toEqual(["Fruits", "Vegetables"]);
  });

  test("the empty result is announced and is not a listbox", async () => {
    await render(<MultiSelect options={options} />);
    await open();
    await userEvent.fill(input(), "xyz");
    await expect.poll(() => document.querySelector('[role="status"]')?.textContent).toBe("No options found");
    expect(listbox()).toBeNull();
    expect(expanded()).toBe("false");
  });

  test.each([
    { name: "flat", items: options },
    { name: "grouped", items: grouped },
  ])("passes axe while open with $name options", async ({ items }) => {
    const { container } = await render(<MultiSelect label="Items" options={items} defaultValue={["a"]} clearable />);
    await open();
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});

describe("MultiSelect label and messages", () => {
  test("clicking the label focuses the input", async () => {
    const { container } = await render(<MultiSelect label="Colors" options={options} />);
    container.querySelector("label")!.click();
    expect(document.activeElement).toBe(input());
  });

  test("id and aria-label are applied to the input", async () => {
    await render(<MultiSelect id="colors" aria-label="Colors" options={options} />);
    expect(input().id).toBe("colors");
    expect(input().getAttribute("aria-label")).toBe("Colors");
  });

  test("the input is described by the selected options and the error", async () => {
    await render(<MultiSelect options={options} defaultValue={["a", "b"]} error="Too many" />);
    expect(textOfIds(input().getAttribute("aria-describedby"))).toBe("Option A Option B Too many");
    expect(input().getAttribute("aria-invalid")).toBe("true");
  });

  test("the remove and clear buttons have names", async () => {
    const { container } = await render(<MultiSelect options={options} defaultValue={["a"]} clearable />);
    const names = [...container.querySelectorAll("button")].map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Remove Option A", "Clear all"]);
  });

  test("tags can't be removed while disabled", async () => {
    const { container } = await render(<MultiSelect options={options} defaultValue={["a"]} disabled />);
    container.querySelector("button")!.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(container.textContent).toContain("Option A");
  });
});

describe("MultiSelect keyboard", () => {
  test("arrow keys move the active option", async () => {
    await render(<MultiSelect options={options} />);
    await open();
    expect(activeOption()).toBe("Option A");
    await press("{ArrowDown}");
    await expect.poll(activeOption).toBe("Option B");
  });

  test("Enter selects, and keeps the list open on the same option", async () => {
    await render(<MultiSelect options={options} />);
    await open();
    await press("{ArrowDown}{Enter}");
    await expect.poll(() => optionLabels('[aria-selected="true"]')).toEqual(["Option B"]);
    expect(activeOption()).toBe("Option B");
  });

  test("selecting a search result keeps it active in the full list", async () => {
    await render(<MultiSelect options={options} />);
    await open();
    await userEvent.fill(input(), "B");
    await expect.poll(optionLabels).toEqual(["Option B"]);
    await press("{Enter}");
    await expect.poll(() => optionLabels().length).toBe(3);
    expect(activeOption()).toBe("Option B");
  });

  test("Enter doesn't submit the surrounding form", async () => {
    let submits = 0;
    await render(
      <form onSubmit={(e) => { e.preventDefault(); submits++; }}>
        <MultiSelect options={options} />
      </form>
    );
    await open();
    await press("{Enter}");
    await expect.poll(() => optionLabels('[aria-selected="true"]')).toEqual(["Option A"]);
    expect(submits).toBe(0);
  });

  test("is a single tab stop, and closes when tabbing away", async () => {
    await render(
      <>
        <button data-testid="before">Before</button>
        <MultiSelect options={options} defaultValue={["a"]} clearable />
        <button data-testid="after">After</button>
      </>
    );
    document.querySelector<HTMLElement>('[data-testid="before"]')!.focus();
    await press("{Tab}");
    expect(document.activeElement).toBe(input());
    await expect.poll(listbox).not.toBeNull();
    await press("{Tab}");
    expect(document.activeElement?.getAttribute("data-testid")).toBe("after");
    await expect.poll(listbox).toBeNull();
  });

  test("clicking an option with the mouse keeps focus in the input", async () => {
    await render(<MultiSelect options={options} />);
    await open();
    await userEvent.click(document.querySelector('[role="option"]')!);
    await expect.poll(() => optionLabels('[aria-selected="true"]')).toEqual(["Option A"]);
    expect(document.activeElement).toBe(input());
    expect(listbox()).not.toBeNull();
  });

  test("Escape closes the list first, and only then a surrounding Modal", async () => {
    function InModal() {
      const [isOpen, setIsOpen] = useState(true);
      return (
        <>
          <style>{`[role="dialog"] { transition: none !important; }`}</style>
          <Modal open={isOpen} onClose={() => setIsOpen(false)} title="Example" showCloseButton={false}>
            <MultiSelect options={options} />
          </Modal>
        </>
      );
    }
    const dialogs = () => document.querySelectorAll('[role="dialog"]').length;
    await render(<InModal />);
    await expect.poll(dialogs).toBe(1);
    await open();
    await press("{Escape}");
    await expect.poll(listbox).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(dialogs()).toBe(1);
    await press("{Escape}");
    await expect.poll(dialogs).toBe(0);
  });
});
