export const formatWon = (n) => Number(n || 0).toLocaleString("ko-KR") + "원";
const serverDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", dateStyle: "short" });
export const getTodayDate = () => serverDate.format(new Date());

export const dateText = (value) => String(value || "").slice(0, 10);
