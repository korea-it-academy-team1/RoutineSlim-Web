import React from "react";
import { act, render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import LoginPage from "../../features/auth/pages/LoginPage";
import { apiRequest } from "../../shared/api/apiClient";
vi.mock("../../shared/api/apiClient", () => ({ apiRequest: vi.fn() }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  cleanup();
  apiRequest.mockReset();
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
});

function openSignup() {
  render(<LoginPage onLogin={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "회원가입", exact: true }));
  for (const [label, value] of [
    ["아이디", " member "],
    ["비밀번호", "password123"],
    ["비밀번호 확인", "password123"],
    ["이름", " 홍길동 "],
    ["이메일", "test@example.com"],
    ["전화번호", "010-1234-5678"],
  ]) {
    fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
  }
}
it("submits server fields and returns to login without signing in automatically", async () => {
  apiRequest.mockResolvedValue("01900000-0000-7000-8000-000000000001");
  openSignup();
  fireEvent.click(screen.getByRole("button", { name: "회원가입 완료" }));
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("회원가입이 완료"));
  expect(apiRequest).toHaveBeenCalledTimes(1);
  expect(apiRequest).toHaveBeenCalledWith("/api/signup", {
    method: "POST",
    body: {
      memberName: "member",
      memberPassword: "password123",
      name: "홍길동",
      email: "test@example.com",
      phone: "010-1234-5678",
    },
  });
  expect(screen.getByLabelText("아이디").value).toBe("member");
  expect(screen.getByLabelText("비밀번호").value).toBe("");
});
it("prevents mismatched passwords and whitespace-only required fields", () => {
  openSignup();
  fireEvent.change(screen.getByLabelText("비밀번호 확인"), { target: { value: "different" } });
  fireEvent.click(screen.getByRole("button", { name: "회원가입 완료" }));
  expect(screen.getByRole("alert").textContent).toContain("일치하지");
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("아이디"), { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "회원가입 완료" }));
  expect(screen.getByRole("alert").textContent).toContain("입력해주세요");
});
it("shows server errors and prevents repeated submissions while pending", async () => {
  let reject;
  apiRequest.mockImplementation(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  openSignup();
  fireEvent.click(screen.getByRole("button", { name: "회원가입 완료" }));
  expect(screen.getByRole("button", { name: "가입 중..." }).disabled).toBe(true);
  expect(apiRequest).toHaveBeenCalledTimes(1);
  reject(new Error("이미 사용 중인 아이디입니다."));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe("이미 사용 중인 아이디입니다."),
  );
  expect(screen.getByRole("button", { name: "회원가입 완료" }).disabled).toBe(false);
});

it("displays all three social providers", () => {
  vi.stubEnv("VITE_API_MODE", "original");
  render(<LoginPage onLogin={() => {}} />);
  for (const provider of ["Google", "네이버", "카카오"])
    expect(screen.getByRole("button", { name: `${provider} 로그인` })).toBeTruthy();
  expect(screen.getByText("또는 간편 로그인")).toBeTruthy();
  expect(apiRequest).not.toHaveBeenCalled();
});
it("does not call old OAuth endpoints even when a legacy callback query is present", () => {
  window.history.replaceState({}, "", "/?oauth_error=1");
  render(<LoginPage onLogin={() => {}} />);
  expect(apiRequest).not.toHaveBeenCalled();
  expect(screen.queryByRole("alert")).toBeNull();
});
it("normal login still uses the normalized server identity", async () => {
  const onLogin = vi.fn();
  apiRequest.mockResolvedValue({ id: "normalized" });
  render(<LoginPage onLogin={onLogin} />);
  fireEvent.change(screen.getByLabelText("아이디"), { target: { value: " normalized " } });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "로그인", exact: true }));
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith("normalized"));
  expect(apiRequest).toHaveBeenCalledTimes(1);
  expect(apiRequest.mock.calls[0][0]).toBe("/api/login");
});

function callback(state = "expected") {
  sessionStorage.setItem(
    "routineslim.social.pending.v1",
    JSON.stringify({
      state: "expected",
      provider: "KAKAO",
      redirectUri: window.location.origin + "/login",
      rememberMe: true,
      expiresAt: Date.now() + 600000,
    }),
  );
  window.history.replaceState({}, "", `/login?code=authorization-code&state=${state}`);
}
it("exchanges a valid callback only once under StrictMode and removes code from the URL", async () => {
  callback();
  apiRequest.mockResolvedValue({ id: "member" });
  const onLogin = vi.fn();
  render(
    <React.StrictMode>
      <LoginPage onLogin={onLogin} />
    </React.StrictMode>,
  );
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith("member"));
  expect(apiRequest).toHaveBeenCalledTimes(1);
  expect(apiRequest).toHaveBeenCalledWith("/api/social/code", {
    method: "POST",
    body: {
      code: "authorization-code",
      state: "expected",
      error: null,
      rememberMe: true,
      provider: "KAKAO",
      redirectUri: window.location.origin + "/login",
    },
  });
  expect(window.location.search).toBe("");
  expect(sessionStorage.getItem("routineslim.social.pending.v1")).toBeNull();
});
it("rejects mismatched callback state without contacting the server", async () => {
  callback("wrong");
  render(<LoginPage onLogin={vi.fn()} />);
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("일치하지"));
  expect(apiRequest).not.toHaveBeenCalled();
});
it("shows provider configuration failures from the server", async () => {
  vi.stubEnv("VITE_API_MODE", "original");
  apiRequest.mockRejectedValue(new Error("해당 소셜 로그인의 서버 설정이 필요합니다."));
  render(<LoginPage onLogin={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "카카오 로그인" }));
  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("서버 설정"));
  expect(apiRequest).toHaveBeenCalledWith("/api/social/start", {
    method: "POST",
    body: { provider: "KAKAO" },
  });
});
it("checks only the ID format without making a registration or availability request", () => {
  openSignup();
  fireEvent.click(screen.getByRole("button", { name: "아이디 입력 확인" }));
  expect(screen.getByRole("status").textContent).toContain(
    "중복 여부는 가입 시 서버에서 확인합니다",
  );
  expect(screen.queryByText(/사용 가능한 아이디/)).toBeNull();
  expect(apiRequest).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("아이디", { exact: true }), { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "아이디 입력 확인" }));
  expect(screen.getByRole("alert").textContent).toContain("아이디를 입력해주세요");
  expect(apiRequest).not.toHaveBeenCalled();
});
it("highlights a server-reported duplicate and clears it when the ID changes", async () => {
  apiRequest
    .mockRejectedValueOnce(new Error("이미 사용 중인 아이디입니다."))
    .mockResolvedValueOnce("01900000-0000-7000-8000-000000000001");
  openSignup();
  fireEvent.click(screen.getByRole("button", { name: "회원가입 완료" }));
  await screen.findByRole("alert");
  const input = screen.getByLabelText("아이디", { exact: true });
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(input);
  fireEvent.click(screen.getByRole("button", { name: "회원가입 완료" }));
  expect(apiRequest).toHaveBeenCalledTimes(1);
  fireEvent.change(input, { target: { value: "another-member" } });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(input.getAttribute("aria-invalid")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "회원가입 완료" }));
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("회원가입이 완료"));
  expect(apiRequest).toHaveBeenCalledTimes(2);
});

function openRecovery(button, title = button) {
  render(<LoginPage onLogin={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: button, exact: true }));
  return within(screen.getByRole("dialog", { name: title }));
}

function fill(dialog, entries) {
  for (const [label, value] of Object.entries(entries))
    fireEvent.change(dialog.getByLabelText(label, { exact: true }), { target: { value } });
}

it("looks up the masked ID by name and email and can transfer the email to reset", async () => {
  const dialog = openRecovery("아이디 찾기");
  apiRequest.mockResolvedValueOnce("routine-user");
  expect(apiRequest).not.toHaveBeenCalled();
  fill(dialog, { 이름: " 예시 회원 ", 이메일: "invalid" });
  fireEvent.click(dialog.getByRole("button", { name: "아이디 찾기" }));
  expect(dialog.getByRole("alert").textContent).toContain("이메일 형식");
  expect(apiRequest).not.toHaveBeenCalled();
  fill(dialog, { 이메일: "member@example.test" });
  fireEvent.click(dialog.getByRole("button", { name: "아이디 찾기" }));
  expect(await dialog.findByText("rou*********")).toBeTruthy();
  expect(dialog.queryByText("routine-user")).toBeNull();
  expect(apiRequest).toHaveBeenCalledWith("/api/auth/recovery/find-id", {
    method: "POST",
    body: { name: "예시 회원", email: "member@example.test" },
    signal: expect.any(AbortSignal),
  });
  fireEvent.click(dialog.getByRole("button", { name: "비밀번호 재설정" }));
  const reset = within(screen.getByRole("dialog", { name: "비밀번호 재설정" }));
  expect(reset.getByLabelText("이메일").value).toBe("member@example.test");
  expect(reset.getByLabelText("아이디").value).toBe("");
});

it("keeps the find form available for a blank server result", async () => {
  const dialog = openRecovery("아이디 찾기");
  apiRequest.mockResolvedValueOnce("");
  fill(dialog, { 이름: "예시 회원", 이메일: "member@example.test" });
  fireEvent.click(dialog.getByRole("button", { name: "아이디 찾기" }));
  expect((await dialog.findByRole("alert")).textContent).toContain("가입된 아이디가 없어요");
  fireEvent.click(dialog.getByRole("button", { name: "닫기" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("verifies the email code, resets the password and returns to login", async () => {
  const dialog = openRecovery("비밀번호 찾기", "비밀번호 재설정");
  const account = { memberName: "tester", email: "member@example.test" };
  apiRequest
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error("인증번호가 일치하지 않습니다."))
    .mockResolvedValueOnce("temporary-reset-token")
    .mockResolvedValueOnce(null);
  fill(dialog, { 아이디: ` ${account.memberName} `, 이메일: account.email });
  fireEvent.click(dialog.getByRole("button", { name: "인증번호 받기" }));
  await dialog.findByLabelText("인증번호");
  expect(dialog.getByRole("button", { name: /인증번호 다시 보내기/ }).disabled).toBe(true);
  fill(dialog, { 인증번호: "12345" });
  fireEvent.click(dialog.getByRole("button", { name: "인증번호 확인" }));
  expect(dialog.getByRole("alert").textContent).toContain("6자리");
  expect(apiRequest).toHaveBeenCalledTimes(1);
  fill(dialog, { 인증번호: "123456" });
  fireEvent.click(dialog.getByRole("button", { name: "인증번호 확인" }));
  expect((await dialog.findByRole("alert")).textContent).toBe("인증번호가 일치하지 않습니다.");
  fill(dialog, { 인증번호: "001234" });
  fireEvent.click(dialog.getByRole("button", { name: "인증번호 확인" }));
  await dialog.findByLabelText("새 비밀번호", { exact: true });
  fill(dialog, { "새 비밀번호": "new-valid-password", "새 비밀번호 확인": "different" });
  fireEvent.click(dialog.getByRole("button", { name: "비밀번호 변경" }));
  expect(dialog.getByRole("alert").textContent).toContain("일치하지");
  fill(dialog, { "새 비밀번호 확인": "new-valid-password" });
  fireEvent.click(dialog.getByRole("button", { name: "비밀번호 변경" }));
  expect((await screen.findByRole("status")).textContent).toContain("새 비밀번호로 로그인");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByLabelText("아이디").value).toBe(account.memberName);
  expect(screen.getByLabelText("비밀번호").value).toBe("");
  expect(apiRequest.mock.calls.map(([path, { body }]) => [path, body])).toEqual([
    ["/api/auth/recovery/send-code", account],
    ["/api/auth/recovery/verify-code", { ...account, code: "123456" }],
    ["/api/auth/recovery/verify-code", { ...account, code: "001234" }],
    [
      "/api/auth/recovery/reset",
      { resetToken: "temporary-reset-token", newPassword: "new-valid-password" },
    ],
  ]);
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(
    "temporary-reset-token",
  );
});

it("allows resend after the server cooldown and restarts the flow when the code expires", async () => {
  vi.useFakeTimers();
  const dialog = openRecovery("비밀번호 찾기", "비밀번호 재설정");
  apiRequest.mockResolvedValue(null);
  fill(dialog, { 아이디: "tester", 이메일: "member@example.test" });
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "인증번호 받기" })));
  const resend = dialog.getByRole("button", { name: /인증번호 다시 보내기/ });
  expect(resend.disabled).toBe(true);
  act(() => vi.advanceTimersByTime(60_000));
  expect(resend.disabled).toBe(false);
  await act(async () => fireEvent.click(resend));
  expect(dialog.getByText("재발송 2회 남음")).toBeTruthy();
  expect(resend.disabled).toBe(true);
  expect(apiRequest).toHaveBeenCalledTimes(2);
  act(() => vi.advanceTimersByTime(300_000));
  expect(dialog.getByRole("alert").textContent).toContain("유효 시간");
  expect(dialog.getByLabelText("아이디").value).toBe("tester");
  expect(dialog.queryByLabelText("인증번호")).toBeNull();
});
