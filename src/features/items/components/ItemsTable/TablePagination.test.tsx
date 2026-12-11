import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import TablePagination from "./TablePagination";

describe("TablePagination", () => {
  it("renders the plural total label", () => {
    render(
      <TablePagination total={42} totalPages={3} page={1} onPageChange={() => {}} />
    );

    expect(screen.getByText("42 items")).toBeInTheDocument();
  });

  it("renders the singular total label for one item", () => {
    render(
      <TablePagination total={1} totalPages={2} page={1} onPageChange={() => {}} />
    );

    expect(screen.getByText("1 item")).toBeInTheDocument();
  });

  it("renders nothing for a single page", () => {
    const { container } = render(
      <TablePagination total={7} totalPages={1} page={1} onPageChange={() => {}} />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("disables prev on the first page and next on the last page", () => {
    const { rerender } = render(
      <TablePagination total={60} totalPages={4} page={1} onPageChange={() => {}} />
    );

    const [prev, next] = screen.getAllByRole("button");
    expect(prev).toBeDisabled();
    expect(next).toBeEnabled();

    rerender(
      <TablePagination total={60} totalPages={4} page={4} onPageChange={() => {}} />
    );

    expect(screen.getAllByRole("button")[0]).toBeEnabled();
    expect(screen.getAllByRole("button")[1]).toBeDisabled();
  });

  it("calls back with clamped neighbouring pages", async () => {
    const onPageChange = vi.fn();
    render(
      <TablePagination total={60} totalPages={4} page={2} onPageChange={onPageChange} />
    );

    const [prev, next] = screen.getAllByRole("button");

    await userEvent.click(prev);
    expect(onPageChange).toHaveBeenLastCalledWith(1);

    await userEvent.click(next);
    expect(onPageChange).toHaveBeenLastCalledWith(3);

    expect(screen.getByText("Page 2 of 4")).toBeInTheDocument();
  });
});
