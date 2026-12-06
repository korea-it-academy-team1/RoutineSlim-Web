import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SupportChat from "../../features/support/components/SupportChat";
import { askChatbot, getChatHistoryPath } from "../../features/support/api/supportApi";
import { apiRequest } from "../../shared/api/apiClient";

vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
vi.mock("../../features/support/api/supportApi", () => ({
  askChatbot: vi.fn(),
  getChatHistoryPath: vi.fn(() => "/inquiry/history?page=0"),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  getChatHistoryPath.mockReturnValue("/inquiry/history?page=0");
});

it("adds a pending turn at the bottom and replaces it with the server answer", async () => {
  const old = { chatId: 1, question: "지난 질문", answer: "지난 답변" };
  const latest = {
    chatId: 2,
    question: "구독은 어디서 추가해?",
    answer: "구독 관리에서 추가하세요.",
  };
  let reply;
  askChatbot.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        reply = resolve;
      }),
  );
  apiRequest
    .mockResolvedValueOnce({ content: [old], totalPages: 1 })
    .mockResolvedValueOnce({ content: [latest, old], totalPages: 1 });
  render(<SupportChat />);

  await screen.findByText(old.answer);
  expect(getChatHistoryPath).toHaveBeenCalledWith(0);
  fireEvent.change(screen.getByLabelText("루틴슬림 사용법에 관한 질문"), {
    target: { value: latest.question },
  });
  fireEvent.click(screen.getByRole("button", { name: "질문 보내기" }));
  expect(askChatbot).toHaveBeenCalledWith(latest.question);

  const log = within(screen.getByRole("log"));
  expect(log.getAllByRole("article").at(-1).textContent).toContain(latest.question);
  expect(log.getByText("답변을 작성하고 있어요…")).toBeTruthy();
  reply({ choices: [{ message: { content: latest.answer } }] });

  expect(await log.findByText(latest.answer)).toBeTruthy();
  expect(log.getAllByRole("article")).toHaveLength(2);
  expect(log.getAllByRole("article").at(-1).textContent).toContain(latest.answer);
});

it("keeps a failed question and retries the send after a provider authentication error", async () => {
  const question = "예산은 어디에서 바꿔?";
  const answer = "월 예산에서 수정할 수 있습니다.";
  apiRequest.mockResolvedValue({ content: [], totalPages: 0 });
  askChatbot
    .mockRejectedValueOnce(
      Object.assign(new Error("AI 서비스 인증 오류가 발생했습니다."), { status: 500 }),
    )
    .mockResolvedValueOnce({ choices: [{ message: { content: answer } }] });
  render(<SupportChat />);

  const input = screen.getByLabelText("루틴슬림 사용법에 관한 질문");
  const send = screen.getByRole("button", { name: "질문 보내기" });
  fireEvent.change(input, { target: { value: question } });
  fireEvent.click(send);

  expect((await screen.findByRole("alert")).textContent).toContain("GROQ_API_KEY");
  expect(input.value).toBe(question);
  expect(screen.queryByRole("button", { name: "다시 불러오기" })).toBeNull();
  apiRequest.mockResolvedValueOnce({ content: [{ chatId: 3, question, answer }], totalPages: 1 });
  fireEvent.click(send);

  expect(await screen.findByText(answer)).toBeTruthy();
  expect(askChatbot).toHaveBeenLastCalledWith(question);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(input.value).toBe("");
});

it("dates both messages and keeps their deletion independent across remounts", async () => {
  const entry = {
    chatId: 10,
    question: "지난 질문",
    answer: "지난 답변",
    createdAt: "2026-12-06T14:30:00",
  };
  apiRequest.mockResolvedValue({ content: [entry], totalPages: 1 });
  const view = render(<SupportChat user="member-a" />);
  await screen.findByText(entry.answer);
  const log = screen.getByRole("log");
  const times = [...log.querySelectorAll("time")];
  expect(times).toHaveLength(2);
  for (const time of times) {
    expect(time.dateTime).toBe("2026-12-06T05:30:00.000Z");
    expect(time.textContent).toContain("2:30");
  }

  fireEvent.click(screen.getByRole("button", { name: "질문 삭제" }));
  expect(screen.queryByText(entry.question)).toBeNull();
  expect(screen.getByText(entry.answer)).toBeTruthy();
  view.unmount();

  const sameAccount = render(<SupportChat user="member-a" />);
  await screen.findByText(entry.answer);
  expect(screen.queryByText(entry.question)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "답변 삭제" }));
  expect(screen.queryByText(entry.answer)).toBeNull();
  expect(screen.getByText("아직 문의 기록이 없습니다.")).toBeTruthy();
  sameAccount.unmount();

  render(<SupportChat user="member-b" />);
  expect(await screen.findByText(entry.question)).toBeTruthy();
  expect(screen.getByText(entry.answer)).toBeTruthy();
  expect(apiRequest.mock.calls).toEqual(
    Array.from({ length: 3 }, () => ["/inquiry/history?page=0"]),
  );
});
