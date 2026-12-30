import type { Meta, StoryObj } from "@storybook/react";
import Button from "./Button";


const meta: Meta<typeof Button> = {
  title: "Components/Button",
  component: Button,
};


export default meta;


type Story = StoryObj<typeof Button>;


export const Primary: Story = {
  args: {
    children: "Primary Button",
  },
};


export const Secondary: Story = {
  args: {
    children: "Secondary Button",
    variant: "secondary",
  },
};


export const Outline: Story = {
  args: {
    children: "Outline",
    variant: "outline",
  },
};


export const Danger: Story = {
  args: {
    children: "Delete",
    variant: "danger",
  },
};


export const Loading: Story = {
  args: {
    children: "Saving...",
    loading: true,
  },
};
