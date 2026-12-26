import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import ServiceBadge from "../../features/subscriptions/components/ServiceBadge";

vi.mock("../../features/subscriptions/hooks/useServiceCatalog", () => ({
  useServiceCatalog: () => [],
}));
afterEach(cleanup);

test("긴 서비스 글자는 배지 크기에 맞춰 줄어드는 SVG로 그린다", () => {
  render(<ServiceBadge name="티빙" />);
  const mark = screen.getByText("TVING");
  expect(mark.tagName.toLowerCase()).toBe("text");
  expect(mark.getAttribute("textLength")).toBe("25");
});

test("짧은 서비스 글자는 그대로 표시한다", () => {
  const { container } = render(<ServiceBadge name="멜론" />);
  expect(container.textContent).toBe("M");
  expect(container.querySelector("svg")).toBeNull();
});
