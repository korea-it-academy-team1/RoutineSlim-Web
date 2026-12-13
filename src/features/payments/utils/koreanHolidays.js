import { getHolidayPreset } from "@hyunbinseo/holidays-kr";

const publishedRoot = "https://raw.githubusercontent.com/hyunbinseo/holidays-kr/main/public";
const preliminaryRoot = "https://date.nager.at/api/v3/PublicHolidays";
const datePattern = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;

function isDateInYear(date, year) {
  return typeof date === "string" && date.startsWith(`${year}-`) && datePattern.test(date);
}

async function fetchJson(url, signal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 4000);
  try {
    const response = await fetch(url, {
      cache: "no-cache",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("공휴일 자료를 가져오지 못했습니다.");
    return await response.json();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export async function loadKoreanHolidays(year, signal) {
  try {
    const days = await fetchJson(`${publishedRoot}/${year}.json`, signal);
    const entries = Object.entries(days ?? {});
    if (
      entries.length &&
      entries.every(
        ([date, names]) =>
          isDateInYear(date, year) &&
          Array.isArray(names) &&
          names.length &&
          names.every((name) => typeof name === "string" && name.trim()),
      )
    )
      return { days, source: "published" };
  } catch {
    if (signal?.aborted) throw signal.reason;
  }

  try {
    const days = await getHolidayPreset(String(year));
    return { days, source: "built-in" };
  } catch {
    if (signal?.aborted) throw signal.reason;
  }

  try {
    const records = await fetchJson(`${preliminaryRoot}/${year}/KR`, signal);
    const days = new Map();
    for (const record of Array.isArray(records) ? records : []) {
      if (!record || typeof record !== "object") continue;
      const { date, localName, types, countryCode, global } = record;
      if (
        countryCode !== "KR" ||
        global !== true ||
        !Array.isArray(types) ||
        !types.includes("Public") ||
        !isDateInYear(date, year) ||
        typeof localName !== "string" ||
        !localName.trim()
      )
        continue;
      const names = days.get(date) ?? [];
      if (!names.includes(localName)) days.set(date, [...names, localName]);
    }
    if (days.size) return { days: Object.fromEntries(days), source: "preliminary" };
  } catch {
    if (signal?.aborted) throw signal.reason;
  }
  return { days: {}, source: "unavailable" };
}
