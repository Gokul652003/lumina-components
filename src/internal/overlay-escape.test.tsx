import { useCallback, useState } from "react";
import { describe, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Drawer } from "../components/drawer";
import { Modal } from "../components/modal";

const openTitles = () =>
  [...document.querySelectorAll('[role="dialog"]')].map((el) => el.getAttribute("aria-label"));

describe.each([
  { outer: "Modal", inner: "Modal", Outer: Modal, Inner: Modal },
  { outer: "Modal", inner: "Drawer", Outer: Modal, Inner: Drawer },
  { outer: "Drawer", inner: "Modal", Outer: Drawer, Inner: Modal },
  { outer: "Drawer", inner: "Drawer", Outer: Drawer, Inner: Drawer },
])("Escape with a $inner over a $outer", ({ Outer, Inner }) => {
  function Stacked({ nested = false, innerCloseOnEsc = true }) {
    const [outer, setOuter] = useState(true);
    const [inner, setInner] = useState(false);
    const [count, setCount] = useState(0);
    const innerOverlay = (
      <Inner open={inner} onClose={() => setInner(false)} title="Inner" closeOnEsc={innerCloseOnEsc}>
        <button data-testid="rerender" onClick={() => setCount(count + 1)}>Rerender {count}</button>
      </Inner>
    );
    return (
      <>
        <style>{`[role="dialog"] { transition: none !important; }`}</style>
        <Outer open={outer} onClose={() => setOuter(false)} title="Outer">
          <button data-testid="open-inner" onClick={() => setInner(true)}>Open inner</button>
          {nested && innerOverlay}
        </Outer>
        {!nested && innerOverlay}
      </>
    );
  }

  const click = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click();
  const openBoth = async () => {
    await expect.poll(openTitles).toEqual(["Outer"]);
    click("open-inner");
    await expect.poll(openTitles).toEqual(["Outer", "Inner"]);
  };

  test("closes one overlay per press, topmost first", async () => {
    await render(<Stacked />);
    await openBoth();
    await userEvent.keyboard("{Escape}");
    await expect.poll(openTitles).toEqual(["Outer"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(openTitles).toEqual([]);
  });

  test("closes only the topmost when the onClose handlers are stable", async () => {
    function Stable() {
      const [outer, setOuter] = useState(true);
      const [inner, setInner] = useState(true);
      const closeOuter = useCallback(() => setOuter(false), []);
      const closeInner = useCallback(() => setInner(false), []);
      return (
        <>
          <style>{`[role="dialog"] { transition: none !important; }`}</style>
          <Outer open={outer} onClose={closeOuter} title="Outer" />
          <Inner open={inner} onClose={closeInner} title="Inner" />
        </>
      );
    }
    await render(<Stable />);
    await expect.poll(openTitles).toEqual(["Outer", "Inner"]);
    await userEvent.keyboard("{Escape}");
    await expect.poll(openTitles).toEqual(["Outer"]);
  });

  test("closes only the inner overlay when it is rendered inside the outer one", async () => {
    await render(<Stacked nested />);
    await openBoth();
    await userEvent.keyboard("{Escape}");
    await expect.poll(openTitles).toEqual(["Outer"]);
  });

  test("still closes the topmost first after the overlays re-render", async () => {
    await render(<Stacked />);
    await openBoth();
    click("rerender");
    await expect.poll(() => document.body.textContent).toContain("Rerender 1");
    await userEvent.keyboard("{Escape}");
    await expect.poll(openTitles).toEqual(["Outer"]);
  });

  test("does not close the outer overlay through an inner one with closeOnEsc off", async () => {
    await render(<Stacked innerCloseOnEsc={false} />);
    await openBoth();
    await userEvent.keyboard("{Escape}");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(openTitles()).toEqual(["Outer", "Inner"]);
  });
});
