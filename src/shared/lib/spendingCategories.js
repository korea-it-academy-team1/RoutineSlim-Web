import { findFeaturedService } from "./featuredServices";

const colors = {
  쇼핑: "#b45411",
  영상: "#7245d6",
  운동: "#07805d",
  음악: "#c53774",
  학습: "#2165c4",
  클라우드: "#087e95",
  디자인: "#bc394d",
  생산성: "#5252a3",
  게임: "#94681b",
  통신: "#366f58",
  생활: "#75594d",
  미분류: "#64748b",
};

const aliases = new Map([
  ["ott", "영상"],
  ["ott/영상", "영상"],
  ["비디오", "영상"],
  ["유튜브 구독", "영상"],
  ["헬스", "운동"],
  ["피트니스", "운동"],
  ["교육", "학습"],
  ["디자인 도구", "디자인"],
  ["기타", "미분류"],
]);

const serviceRules = [
  ["운동", /운동|헬스|피트니스|필라테스|요가|fitness|\bgym\b|strava|peloton|classpass/i],
  [
    "학습",
    /학습|교육|강의|영어공부|듀오링고|클래스\s*101|패스트캠퍼스|인프런|duolingo|coursera|udemy|udacity|speak\b/i,
  ],
  ["디자인", /디자인|피그마|캔바|어도비|포토샵|figma|canva|adobe|photoshop/i],
  ["음악", /음악|뮤직|스포티파이|멜론|지니뮤직|벅스|spotify|music|tidal|deezer/i],
  [
    "클라우드",
    /클라우드|저장소|드롭박스|원드라이브|icloud|dropbox|onedrive|google\s*one|cloud\s*storage/i,
  ],
  [
    "영상",
    /영상|비디오|유튜브|넷플릭스|왓챠|쿠팡\s*플레이|티빙|웨이브|디즈니|라프텔|youtube|netflix|watcha|tving|wavve|disney|apple\s*tv|prime\s*video|laftel|\bott\b/i,
  ],
  ["게임", /게임|엑스박스|플레이스테이션|xbox|playstation|game\s*pass|nintendo/i],
  ["생산성", /생산성|노션|notion|chatgpt|microsoft\s*365/i],
  ["쇼핑", /쇼핑|쿠팡\s*와우|네이버\s*플러스|coupang\s*wow|shopping/i],
];

export function categoryLabel(category) {
  const label = String(category ?? "").trim();
  if (!label || /^카테고리\s*(?:\d+|null|undefined)$/i.test(label)) return "미분류";
  return aliases.get(label.toLowerCase()) ?? label;
}

export function classifySpendingCategory(category, serviceName) {
  const label = categoryLabel(category);
  if (!["미분류", "쇼핑", "영상", "음악", "클라우드"].includes(label)) return label;
  const name = String(serviceName ?? "")
    .normalize("NFKC")
    .trim();
  const rule = serviceRules.find(([, matches]) => matches.test(name));
  if (rule) return rule[0];
  const featured = findFeaturedService(name);
  return featured ? categoryLabel(featured.category) : label;
}

export function categoryColor(category) {
  const label = categoryLabel(category);
  if (Object.hasOwn(colors, label)) return colors[label];
  const hue = Array.from(label).reduce(
    (value, char) => (value * 31 + char.codePointAt(0)) % 360,
    0,
  );
  return `hsl(${hue} 58% 38%)`;
}
