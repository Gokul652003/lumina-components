import { StrictMode, useState } from "react";
import type { ReactNode } from "react";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Drawer } from "../components/drawer";
import { Modal } from "../components/modal";

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const activeId = () => document.activeElement?.getAttribute("data-testid");
const activeLabel = () => document.activeElement?.getAttribute("aria-label");
const dialogs = () => document.querySelectorAll<HTMLElement>('[role="dialog"]');

describe.each([
  { name: "Modal", Overlay: Modal, closeLabel: "Close modal" },
  { name: "Drawer", Overlay: Drawer, closeLabel: "Close drawer" },
])("$name focus management", ({ Overlay, closeLabel }) => {
  function Example({ children, showCloseButton }: { children?: ReactNode; showCloseButton?: boolean }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button data-testid="trigger" onClick={() => setOpen(true)}>Open</button>
        <Overlay open={open} onClose={() => setOpen(false)} title="Example" showCloseButton={showCloseButton}>
          {children}
        </Overlay>
        <button data-testid="outside">Outside</button>
      </>
    );
  }

  const openWithKeyboard = async () => {
    byId("trigger").focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => dialogs().length).toBe(1);
  };

  test("moves focus to the first focusable element on open", async () => {
    await render(<Example><input data-testid="field" /></Example>);
    await openWithKeyboard();
    await expect.poll(activeLabel).toBe(closeLabel);
  });

  test("keeps focus on a child that uses autoFocus", async () => {
    await render(<Example><input data-testid="field" autoFocus /></Example>);
    await openWithKeyboard();
    await expect.poll(activeId).toBe("field");
    await userEvent.keyboard("{Escape}");
    await expect.poll(activeId).toBe("trigger");
  });

  test("focuses the dialog itself when it has nothing focusable", async () => {
    await render(<Example showCloseButton={false}>Text only</Example>);
    await openWithKeyboard();
    await expect.poll(() => document.activeElement === dialogs()[0]).toBe(true);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(dialogs()[0]);
  });

  test("Tab wraps from the last element to the first", async () => {
    await render(<Example><input data-testid="field" /></Example>);
    await openWithKeyboard();
    byId("field").focus();
    await userEvent.keyboard("{Tab}");
    expect(activeLabel()).toBe(closeLabel);
  });

  test("Shift+Tab wraps from the first element to the last", async () => {
    await render(<Example><input data-testid="field" /></Example>);
    await openWithKeyboard();
    await expect.poll(activeLabel).toBe(closeLabel);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(activeId()).toBe("field");
  });

  test("pulls focus back when it is moved outside", async () => {
    await render(<Example><input data-testid="field" /></Example>);
    await openWithKeyboard();
    await expect.poll(activeLabel).toBe(closeLabel);
    byId("outside").focus();
    expect(dialogs()[0].contains(document.activeElement)).toBe(true);
  });

  test("returns focus to the trigger without waiting for the close animation", async () => {
    await render(<><style>{`[role="dialog"] { transition: none !important; }`}</style><Example /></>);
    await openWithKeyboard();
    await expect.poll(activeLabel).toBe(closeLabel);
    await userEvent.keyboard("{Escape}");
    await expect.poll(activeId).toBe("trigger");
  });

  test("moves focus back in when reopened during the close animation", async () => {
    await render(<><style>{`[role="dialog"] { transition-duration: 5s !important; }`}</style><Example /></>);
    await openWithKeyboard();
    await expect.poll(activeLabel).toBe(closeLabel);
    await userEvent.keyboard("{Escape}");
    await expect.poll(activeId).toBe("trigger");
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => dialogs()[0].contains(document.activeElement)).toBe(true);
  });

  test("returns focus to the trigger when unmounted while open", async () => {
    function Conditional() {
      const [show, setShow] = useState(false);
      return (
        <>
          <button data-testid="trigger" onClick={() => setShow(true)}>Open</button>
          {show && <Overlay open onClose={() => setShow(false)} />}
        </>
      );
    }
    await render(<StrictMode><Conditional /></StrictMode>);
    await openWithKeyboard();
    await expect.poll(activeLabel).toBe(closeLabel);
    await userEvent.keyboard("{Enter}");
    await expect.poll(activeId).toBe("trigger");
  });

  test("unmounts when closed before the open animation starts", async () => {
    const screen = await render(<Overlay open={false} onClose={() => {}} />);
    await screen.rerender(<Overlay open onClose={() => {}} />);
    await screen.rerender(<Overlay open={false} onClose={() => {}} />);
    await expect.poll(() => dialogs().length).toBe(0);
  });

  test("unmounts on close when transitions are disabled", async () => {
    await render(<><style>{`[role="dialog"] { transition: none !important; }`}</style><Example /></>);
    await openWithKeyboard();
    await expect.poll(activeLabel).toBe(closeLabel);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => dialogs().length).toBe(0);
  });

  test("stays mounted while the close animation plays", async () => {
    await render(<><style>{`[role="dialog"] { transition-duration: 5s !important; }`}</style><Example /></>);
    await openWithKeyboard();
    await expect.poll(() => dialogs()[0].getAnimations().length).toBeGreaterThan(0);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await userEvent.keyboard("{Escape}");
    await expect.poll(activeId).toBe("trigger");
    expect(dialogs().length).toBe(1);
  });

  test("closing a nested overlay returns focus to the one below, which still traps", async () => {
    function Nested() {
      const [inner, setInner] = useState(false);
      return (
        <>
          <button data-testid="outside">Outside</button>
          <Overlay open onClose={() => {}} title="Outer">
            <button data-testid="open-inner" onClick={() => setInner(true)}>Open inner</button>
          </Overlay>
          <Overlay open={inner} onClose={() => setInner(false)} title="Inner">
            <button data-testid="close-inner" autoFocus onClick={() => setInner(false)}>Close inner</button>
          </Overlay>
        </>
      );
    }
    await render(<Nested />);
    await expect.poll(activeLabel).toBe(closeLabel);
    byId("open-inner").focus();
    await userEvent.keyboard("{Enter}");
    await expect.poll(activeId).toBe("close-inner");
    await userEvent.keyboard("{Enter}");
    await expect.poll(activeId).toBe("open-inner");
    await expect.poll(() => dialogs().length).toBe(1);
    // FocusScope resumes the outer trap in a timeout after the inner one unmounts,
    // so keep trying to escape until it does. Each try has to start from inside:
    // focusing an element that already has focus fires no event.
    await expect.poll(() => {
      byId("open-inner").focus();
      byId("outside").focus();
      return dialogs()[0].contains(document.activeElement);
    }).toBe(true);
  });
});
