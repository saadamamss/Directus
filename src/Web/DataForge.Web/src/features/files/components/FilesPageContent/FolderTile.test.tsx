import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { FolderMeta } from "@/lib/api/folders";
import FolderTile from "./FolderTile";

const folder: FolderMeta = {
  id: "folder-1",
  name: "Photos",
  parentId: null,
  sortOrder: 0,
  createdAt: "2026-12-11T00:00:00Z",
  children: [],
};

describe("FolderTile", () => {
  it("renders the folder name as a link into the folder", () => {
    render(
      <FolderTile folder={folder} selected={false} onToggleSelect={() => {}} />,
    );

    expect(screen.getByText("Photos")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/admin/files?folder=folder-1",
    );
  });

  it("fires onOpen when the folder is opened", async () => {
    const onOpen = vi.fn();
    const onToggleSelect = vi.fn();
    render(
      <FolderTile
        folder={folder}
        selected={false}
        onOpen={onOpen}
        onToggleSelect={onToggleSelect}
      />,
    );

    await userEvent.click(screen.getByRole("link"));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onToggleSelect).not.toHaveBeenCalled();
  });

  it("toggles selection without opening the folder", async () => {
    const onOpen = vi.fn();
    const onToggleSelect = vi.fn();
    render(
      <FolderTile
        folder={folder}
        selected={false}
        onOpen={onOpen}
        onToggleSelect={onToggleSelect}
      />,
    );

    await userEvent.click(screen.getByRole("button"));

    expect(onToggleSelect).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("shows the checkmark badge when selected", () => {
    const { container, rerender } = render(
      <FolderTile folder={folder} selected={false} onToggleSelect={() => {}} />,
    );

    expect(container.textContent).not.toContain("✓");

    rerender(
      <FolderTile folder={folder} selected onToggleSelect={() => {}} />,
    );

    expect(container.textContent).toContain("✓");
  });
});
