export function isEmail(email) {
  return email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePassword(password, confirmation) {
  if (password.length < 8) return "비밀번호는 8자 이상으로 입력해 주세요.";
  if (new TextEncoder().encode(password).length > 72)
    return "비밀번호는 UTF-8 기준 72바이트 이하로 입력해 주세요.";
  if (password !== confirmation) return "비밀번호가 일치하지 않습니다.";
  return "";
}
