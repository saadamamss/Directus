import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import NewFolderDialog from "./NewFolderDialog";

function Harness({
  onCreate,
  onClose,
}: {
  onCreate: (name: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState("");
  return (
    <NewFolderDialog
      value={value}
      onChange={setValue}
      onCreate={onCreate}
      onClose={onClose}
    />
  );
}

describe("NewFolderDialog", () => {
  it("disables submit while the name is empty or blank", async () => {
    const onCreate = vi.fn();
    render(<Harness onCreate={onCreate} onClose={() => {}} />);

    const create = screen.getByRole("button", { name: "Create" });
    expect(create).toBeDisabled();

    await userEvent.type(screen.getByPlaceholderText("Folder name..."), "   ");
    expect(create).toBeDisabled();

    await userEvent.click(create);
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("passes the trimmed name to onCreate", async () => {
    const onCreate = vi.fn();
    render(<Harness onCreate={onCreate} onClose={() => {}} />);

    await userEvent.type(
      screen.getByPlaceholderText("Folder name..."),
      "  Projects  ",
    );
    await userEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith("Projects");
  });

  it("submits on Enter and closes on Escape", async () => {
    const onCreate = vi.fn();
    const onClose = vi.fn();
    render(<Harness onCreate={onCreate} onClose={onClose} />);

    const input = screen.getByPlaceholderText("Folder name...");
    await userEvent.type(input, "Reports{Enter}");
    expect(onCreate).toHaveBeenCalledWith("Reports");

    await userEvent.type(input, "{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose from the cancel button", async () => {
    const onClose = vi.fn();
    render(<Harness onCreate={() => {}} onClose={onClose} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
