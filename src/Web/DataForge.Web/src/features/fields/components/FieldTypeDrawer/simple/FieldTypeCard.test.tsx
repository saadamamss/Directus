import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import FieldTypeCard from "./FieldTypeCard";

describe("FieldTypeCard", () => {
  it("renders the field type label", () => {
    render(<FieldTypeCard label="Input" />);

    expect(screen.getByRole("button", { name: "Input" })).toBeInTheDocument();
    expect(screen.getByText("Input")).toBeInTheDocument();
  });

  it("fires onClick when clicked", async () => {
    const onClick = vi.fn();
    render(<FieldTypeCard label="Input" onClick={onClick} />);

    await userEvent.click(screen.getByRole("button", { name: "Input" }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("applies the selected classes only when selected", () => {
    const { rerender } = render(<FieldTypeCard label="Input" />);

    const button = screen.getByRole("button", { name: "Input" });
    expect(button.className).toContain("border-[#E2E8F0]");
    expect(button.className).not.toContain("bg-[#FEF2F2]");

    rerender(<FieldTypeCard label="Input" selected />);

    expect(screen.getByRole("button", { name: "Input" }).className).toContain(
      "border-primary bg-[#FEF2F2]",
    );
  });
});
