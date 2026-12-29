import { afterEach, describe, expect, test } from "vitest";
import { render } from "vitest-browser-react";
import "../index.css";
import { Button } from "../components/button";
import { IconButton } from "../components/icon-button";

afterEach(() => document.documentElement.removeAttribute("data-theme"));

const SLATE_900 = "rgb(15, 23, 42)";
const SLATE_50 = "rgb(248, 250, 252)";

describe.each([
  { name: "Button", Component: Button },
  { name: "IconButton", Component: IconButton },
])("$name text color", ({ Component }) => {
  describe.each(["secondary", "outline", "ghost"] as const)("%s", (variant) => {
    test.each([
      { theme: "light", color: SLATE_900 },
      { theme: "dark", color: SLATE_50 },
    ])("is readable in the $theme theme", async ({ theme, color }) => {
      document.documentElement.setAttribute("data-theme", theme);
      const { container } = await render(<Component variant={variant}>Text</Component>);
      expect(getComputedStyle(container.querySelector("button")!).color).toBe(color);
    });
  });
});
