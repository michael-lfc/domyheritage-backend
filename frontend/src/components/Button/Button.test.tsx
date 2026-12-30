import { render, screen } from "@testing-library/react";
import Button from "./Button";


describe("Button", () => {
  it("renders button text", () => {
    render(<Button>Click Me</Button>);


    expect(screen.getByText("Click Me")).toBeInTheDocument();
  });


  it("disables when loading", () => {
    render(<Button loading>Loading</Button>);


    expect(screen.getByRole("button")).toBeDisabled();
  });


  it("disables when disabled prop is true", () => {
    render(<Button disabled>Disabled</Button>);


    expect(screen.getByRole("button")).toBeDisabled();
  });
});
