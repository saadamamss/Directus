import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("test foundation", () => {
  it("renders React into jsdom and applies jest-dom matchers", () => {
    render(<p>RTL is wired up</p>);

    expect(screen.getByText("RTL is wired up")).toBeInTheDocument();
  });
});
