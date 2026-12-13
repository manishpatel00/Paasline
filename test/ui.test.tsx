// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Discover } from "../src/discover";
it("paginates matching events and resets to the first page on search", () => {
  const events = Array.from({ length: 8 }, (_, id) => ({
    id,
    date: "2099-12-01T00:00:00Z",
    venue: "Park",
    image: 1,
    price: 50,
    seats: id,
    category: "Sports",
    code: "code" + id,
    name: "Run " + id,
    description: "Race",
  }));
  render(
    <Discover
      events={events}
      initialCategory="Sports"
      saved={[]}
      onlySaved={false}
      book={vi.fn()}
      toggle={vi.fn()}
      filters={{}}
      filter={vi.fn()}
      reset={vi.fn()}
    />,
  );
  expect(screen.getAllByRole("article")).toHaveLength(6);
  expect(screen.getByText("Sold out").hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByText("Next page"));
  expect(screen.getAllByRole("article")).toHaveLength(2);
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "Run 1" },
  });
  expect(screen.getAllByRole("article")).toHaveLength(1);
});
