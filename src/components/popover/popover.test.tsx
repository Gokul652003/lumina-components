import { useState } from "react";
import type { ComponentProps } from "react";
import axe from "axe-core";
import { describe, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "../button";
import { Modal } from "../modal";
import { Popover } from "./popover";

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const trigger = () => byId("trigger");
const popover = () => byId("content")?.closest<HTMLElement>('[role="dialog"]') ?? null;
const activeId = () => document.activeElement?.getAttribute("data-testid");
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

function Example(props: Partial<ComponentProps<typeof Popover>>) {
  return (
    <Popover trigger={<Button data-testid="trigger">Filter</Button>} {...props}>
      {props.children ?? <button data-testid="content">Apply</button>}
    </Popover>
  );
}

async function open() {
  await userEvent.click(trigger());
  await expect.poll(popover).not.toBeNull();
}

describe("Popover opening and closing", () => {
  test("clicking the trigger opens it, and clicking again closes it", async () => {
    await render(<Example />);
    expect(popover()).toBeNull();
    await open();
    await userEvent.click(trigger());
    await expect.poll(popover).toBeNull();
    await settle();
    expect(popover()).toBeNull();
  });

  test("defaultOpen starts it open", async () => {
    await render(<Example defaultOpen />);
    await expect.poll(popover).not.toBeNull();
  });

  test("when controlled, it only reports changes", async () => {
    const onOpenChange = vi.fn();
    const screen = await render(<Example open={false} onOpenChange={onOpenChange} />);
    await userEvent.click(trigger());
    expect(onOpenChange.mock.calls).toEqual([[true]]);
    await settle();
    expect(popover()).toBeNull();
    await screen.rerender(<Example open onOpenChange={onOpenChange} />);
    await expect.poll(popover).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange.mock.lastCall).toEqual([false]);
    expect(popover()).not.toBeNull();
  });

  test("keeps the trigger's own onClick", async () => {
    const onClick = vi.fn();
    await render(<Example trigger={<button data-testid="trigger" onClick={onClick}>Filter</button>} />);
    await open();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("clicking inside keeps it open", async () => {
    await render(<Example />);
    await open();
    await userEvent.click(byId("content"));
    await settle();
    expect(popover()).not.toBeNull();
  });

  test("clicking outside closes it and focuses what was clicked", async () => {
    await render(<><input data-testid="outside" /><Example placement="bottom" /></>);
    await open();
    await userEvent.click(byId("outside"));
    await expect.poll(popover).toBeNull();
    await settle();
    expect(activeId()).toBe("outside");
  });
});

describe("Popover focus", () => {
  test("moves focus in on open, and back to the trigger on Escape", async () => {
    await render(<Example />);
    await open();
    await expect.poll(activeId).toBe("content");
    await userEvent.keyboard("{Escape}");
    await expect.poll(popover).toBeNull();
    expect(activeId()).toBe("trigger");
  });

  test("respects autoFocus and still returns focus to the trigger", async () => {
    await render(
      <Example><button data-testid="content">First</button><input data-testid="field" autoFocus /></Example>
    );
    await open();
    await expect.poll(activeId).toBe("field");
    await userEvent.keyboard("{Escape}");
    await expect.poll(activeId).toBe("trigger");
  });

  test("returns focus to the trigger when the browser didn't focus it on click", async () => {
    await render(<Example />);
    trigger().click();
    await expect.poll(activeId).toBe("content");
    await userEvent.keyboard("{Escape}");
    await expect.poll(activeId).toBe("trigger");
  });

  test("Tab stays inside", async () => {
    await render(<Example><button data-testid="content">One</button><button data-testid="last">Two</button></Example>);
    await open();
    await expect.poll(activeId).toBe("content");
    await userEvent.keyboard("{Tab}");
    expect(activeId()).toBe("last");
    await userEvent.keyboard("{Tab}");
    expect(activeId()).toBe("content");
  });
});

describe("Popover semantics", () => {
  test("the trigger reports its state and points at the popover", async () => {
    await render(<Example />);
    expect(trigger().getAttribute("aria-haspopup")).toBe("dialog");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(trigger().hasAttribute("aria-controls")).toBe(false);
    await open();
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(trigger().getAttribute("aria-controls")!)).toBe(popover());
  });

  const nameOf = (el: HTMLElement) =>
    el.getAttribute("aria-label") ?? document.getElementById(el.getAttribute("aria-labelledby")!)?.textContent;

  test.each([
    { source: "the title", props: { title: "Filters" }, name: "Filters" },
    { source: "aria-label", props: { "aria-label": "Choose filters" }, name: "Choose filters" },
    { source: "the trigger", props: {}, name: "Filter" },
  ])("is named by $source", async ({ props, name }) => {
    await render(<Example {...props} />);
    await open();
    expect(nameOf(popover()!)).toBe(name);
  });

  test("passes axe while open", async () => {
    await render(<Example title="Filters" />);
    await open();
    const results = await axe.run(document.body, {
      rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
    });
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  });

  test("className and style go to the popover", async () => {
    await render(<Example className="extra" style={{ width: 200 }} />);
    await open();
    expect(popover()!.className).toContain("extra");
    expect(popover()!.offsetWidth).toBe(200);
  });
});

describe("Popover positioning", () => {
  const at = (style: React.CSSProperties, props = {}) => (
    <div style={{ position: "fixed", ...style }}>
      <Example {...props}><div data-testid="content" style={{ width: 200, height: 100 }}>Box</div></Example>
    </div>
  );
  const rects = () => [trigger().getBoundingClientRect(), popover()!.getBoundingClientRect()];

  test("opens below the trigger by default", async () => {
    await render(at({ top: 200, left: 100 }));
    await open();
    await expect.poll(() => { const [t, p] = rects(); return p.top - t.bottom; }).toBeCloseTo(8, 0);
  });

  test("flips above when there is no room below", async () => {
    await render(at({ bottom: 4, left: 100 }));
    await open();
    await expect.poll(() => { const [t, p] = rects(); return p.bottom <= t.top; }).toBe(true);
  });

  test("shifts to stay on screen at the edge", async () => {
    await render(at({ top: 200, right: 0 }));
    await open();
    await expect.poll(() => rects()[1].right).toBeLessThanOrEqual(document.documentElement.clientWidth - 7);
    expect(rects()[1].left).toBeGreaterThanOrEqual(7);
  });

  test("is not clipped by a scroll container, and follows the trigger when it scrolls", async () => {
    await render(
      <div data-testid="scroller" style={{ height: 80, overflow: "auto", marginTop: 200 }}>
        <div style={{ height: 600, paddingTop: 30 }}><Example /></div>
      </div>
    );
    await open();
    const gap = () => { const [t, p] = rects(); return Math.round(p.top - t.bottom); };
    await expect.poll(gap).toBe(8);
    const before = popover()!.getBoundingClientRect().top;
    byId("scroller").scrollTop = 20;
    await expect.poll(() => Math.round(before - popover()!.getBoundingClientRect().top)).toBe(20);
    expect(gap()).toBe(8);
    const box = byId("content").getBoundingClientRect();
    expect(byId("content").contains(document.elementFromPoint(box.x + 2, box.y + 2))).toBe(true);
  });

  test("content taller than the screen scrolls inside the popover", async () => {
    await render(<Example><div data-testid="content" style={{ height: 5000 }}>Tall</div></Example>);
    await open();
    await expect.poll(() => popover()!.getBoundingClientRect().height).toBeLessThan(window.innerHeight);
    expect(popover()!.scrollHeight).toBeGreaterThan(popover()!.clientHeight);
  });
});

describe("Popover with other overlays", () => {
  const isOnTop = (el: HTMLElement) => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  };
  const modal = () => document.querySelector('[role="dialog"][aria-modal="true"]');
  const noTransition = <style>{`[role="dialog"] { transition: none !important; }`}</style>;

  test("inside a Modal it is on top, usable, and Escape closes it first", async () => {
    function InModal() {
      const [isOpen, setIsOpen] = useState(true);
      return (
        <>
          {noTransition}
          <Modal open={isOpen} onClose={() => setIsOpen(false)} title="Example">
            <Example><input data-testid="content" /></Example>
          </Modal>
        </>
      );
    }
    await render(<InModal />);
    await expect.poll(trigger).not.toBeNull();
    await open();
    await expect.poll(activeId).toBe("content");
    await expect.poll(() => isOnTop(byId("content"))).toBe(true);
    await userEvent.keyboard("hi");
    expect((byId("content") as HTMLInputElement).value).toBe("hi");
    await userEvent.keyboard("{Escape}");
    await expect.poll(popover).toBeNull();
    await expect.poll(activeId).toBe("trigger");
    expect(modal()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect.poll(modal).toBeNull();
  });

  test("a nested popover doesn't count as outside its parent", async () => {
    await render(
      <Example>
        <button data-testid="content">Outer</button>
        <Popover trigger={<button data-testid="inner-trigger">More</button>}>
          <button data-testid="inner">Inner</button>
        </Popover>
      </Example>
    );
    await open();
    await userEvent.click(byId("inner-trigger"));
    await expect.poll(() => byId("inner")).not.toBeNull();
    await userEvent.click(byId("inner"));
    await settle();
    expect(popover()).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => byId("inner")).toBeNull();
    expect(popover()).not.toBeNull();
  });

  test("a Modal opened from a popover appears above it", async () => {
    function OpensModal() {
      const [isOpen, setIsOpen] = useState(false);
      return (
        <>
          {noTransition}
          <Example>
            <button data-testid="content" onClick={() => setIsOpen(true)}>Open modal</button>
            <Modal open={isOpen} onClose={() => setIsOpen(false)} title="Example">
              <button data-testid="in-modal">In modal</button>
            </Modal>
          </Example>
        </>
      );
    }
    await render(<OpensModal />);
    await open();
    await userEvent.click(byId("content"));
    await expect.poll(() => byId("in-modal") && isOnTop(byId("in-modal"))).toBe(true);
    await userEvent.click(byId("in-modal"));
    await settle();
    expect(popover()).not.toBeNull();
  });
});
