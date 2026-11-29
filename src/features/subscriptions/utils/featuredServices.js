export const featuredServices = [
  {
    name: "넷플릭스",
    category: "OTT/영상",
    brand: "netflix",
    background: "#141414",
    aliases: /^(netflix|넷플릭스)/,
  },
  {
    name: "YouTube Premium",
    category: "OTT/영상",
    brand: "youtube",
    background: "#dc4b4b",
    aliases: /^(youtube|유튜브|ytpremium)/,
  },
  {
    name: "디즈니+",
    category: "OTT/영상",
    brand: "disney",
    background: "#242469",
    aliases: /^(disney|디즈니)/,
  },
  {
    name: "티빙",
    category: "OTT/영상",
    brand: "tving",
    background: "#f00037",
    mark: "TVING",
    aliases: /^(tving|티빙)/,
  },
  {
    name: "웨이브",
    category: "OTT/영상",
    brand: "wavve",
    background: "#0057ff",
    mark: "wavve",
    aliases: /^(wavve|웨이브)/,
  },
  {
    name: "스포티파이",
    category: "음악",
    brand: "spotify",
    background: "#141414",
    aliases: /^(spotify|스포티파이)/,
  },
  {
    name: "Apple Music",
    category: "음악",
    brand: "apple-music",
    background: "#d4264b",
    mark: "♫",
    aliases: /^(applemusic|애플뮤직)/,
  },
  {
    name: "iCloud+",
    category: "클라우드",
    brand: "icloud",
    background: "#f0f5ff",
    aliases: /^(icloud|아이클라우드)/,
  },
  {
    name: "Google One",
    category: "클라우드",
    brand: "google-one",
    background: "#315ed4",
    mark: "1",
    aliases: /^(googleone|구글원)/,
  },
  {
    name: "쿠팡 와우",
    category: "쇼핑",
    brand: "coupang",
    background: "#296fdf",
    mark: "WOW",
    aliases: /^(coupangwow|쿠팡와우)/,
  },
];

export function findFeaturedService(name) {
  const normalized = name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s+._-]/g, "");
  return featuredServices.find((service) => service.aliases.test(normalized));
}
