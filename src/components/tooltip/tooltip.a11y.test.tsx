import { useState } from "react";
import type { ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "../button";
import { Modal } from "../modal";
import { TextBox } from "../textbox";
import { Tooltip } from "./tooltip";

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const tip = () => document.querySelector<HTMLElement>('[role="tooltip"]')!;
const visible = () => getComputedStyle(tip()).visibility === "visible";
const descriptionOf = (el: Element) =>
  (el.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent)
    .join(" ");

describe("Tooltip description", () => {
  test.each<{ name: string; child: ReactNode }>([
    { name: "a native button", child: <button data-testid="trigger">Save</button> },
    { name: "a Button", child: <Button data-testid="trigger">Save</Button> },
    { name: "a TextBox", child: <TextBox data-testid="trigger" /> },
  ])("describes $name", async ({ child }) => {
    await render(<Tooltip content="Saves your work">{child}</Tooltip>);
    expect(descriptionOf(byId("trigger"))).toBe("Saves your work");
  });

  test("keeps a description the trigger already has", async () => {
    await render(
      <>
        <p id="hint">Hint</p>
        <Tooltip content="Tip"><button data-testid="trigger" aria-describedby="hint">Save</button></Tooltip>
      </>
    );
    expect(descriptionOf(byId("trigger"))).toBe("Hint Tip");
  });

  test("two tooltips describe their own triggers", async () => {
    await render(
      <>
        <Tooltip content="First"><button data-testid="one">1</button></Tooltip>
        <Tooltip content="Second"><button data-testid="two">2</button></Tooltip>
      </>
    );
    expect(descriptionOf(byId("one"))).toBe("First");
    expect(descriptionOf(byId("two"))).toBe("Second");
  });

  test("still renders text and fragment children", async () => {
    const { container } = await render(
      <>
        <Tooltip content="Tip">Plain text</Tooltip>
        <Tooltip content="Tip"><><b>One</b><b>Two</b></></Tooltip>
      </>
    );
    expect(container.textContent).toContain("Plain text");
    expect(container.querySelectorAll("b").length).toBe(2);
  });
});

describe("Tooltip visibility", () => {
  test("the text is hidden from assistive technology until shown", async () => {
    await render(<Tooltip content="Tip" delay={0}><button data-testid="trigger">Save</button></Tooltip>);
    expect(visible()).toBe(false);
    byId("trigger").focus();
    await expect.poll(visible).toBe(true);
  });

  test("Escape dismisses it without moving focus", async () => {
    await render(<Tooltip content="Tip" delay={0}><button data-testid="trigger">Save</button></Tooltip>);
    byId("trigger").focus();
    await expect.poll(visible).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(visible).toBe(false);
    expect(document.activeElement).toBe(byId("trigger"));
  });

  test("Escape dismisses the tooltip first, and only then a surrounding Modal", async () => {
    function InModal() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <style>{`[role="dialog"] { transition: none !important; }`}</style>
          <Modal open={open} onClose={() => setOpen(false)} title="Example" showCloseButton={false}>
            <Tooltip content="Tip" delay={0}><button data-testid="trigger">Save</button></Tooltip>
          </Modal>
        </>
      );
    }
    const dialogs = () => document.querySelectorAll('[role="dialog"]').length;
    await render(<InModal />);
    await expect.poll(dialogs).toBe(1);
    byId("trigger").focus();
    await expect.poll(visible).toBe(true);
    await userEvent.keyboard("{Escape}");
    await expect.poll(visible).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(dialogs()).toBe(1);
    await userEvent.keyboard("{Escape}");
    await expect.poll(dialogs).toBe(0);
  });

  test.each(["top", "bottom", "left", "right"] as const)(
    "the pointer can cross the gap onto a %s tooltip",
    async (placement) => {
      await render(
        <div style={{ padding: 100 }}>
          <Tooltip content="Tip" delay={0} placement={placement}><button data-testid="trigger">Save</button></Tooltip>
        </div>
      );
      await userEvent.hover(byId("trigger"));
      await expect.poll(visible).toBe(true);
      await expect.poll(() => tip().getAnimations().length).toBe(0);
      const a = byId("trigger").getBoundingClientRect();
      const b = tip().getBoundingClientRect();
      const midX = (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2;
      const midY = (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2;
      expect(tip().contains(document.elementFromPoint(midX, midY))).toBe(true);
      await userEvent.hover(tip());
      await new Promise((resolve) => setTimeout(resolve, 250));
      expect(visible()).toBe(true);
    }
  );
});
