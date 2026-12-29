import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../button";
import { Checkbox } from "../checkbox";
import { Popover } from "./popover";

const meta: Meta<typeof Popover> = {
  title: "Components/Popover",
  component: Popover,
  tags: ["autodocs"],
  argTypes: {
    placement: {
      control: "select",
      options: ["top", "bottom", "left", "right"].flatMap((side) => [side, `${side}-start`, `${side}-end`]),
    },
  },
  args: {
    trigger: <Button variant="outline">Filter</Button>,
    children: "Popover content",
  },
};

export default meta;
type Story = StoryObj<typeof Popover>;

export const Basic: Story = {};

export const WithTitle: Story = {
  args: {
    title: "Filters",
    placement: "bottom-start",
    children: (
      <div style={{ display: "grid", gap: 8 }}>
        <Checkbox label="In stock" />
        <Checkbox label="On sale" />
      </div>
    ),
  },
};

export const Open: Story = {
  args: { defaultOpen: true, title: "Filters", placement: "bottom-start" },
};
