const BLOCKED_WORDS = [
  "fuck", "shit", "damn", "ass", "bitch", "bastard", "crap", "dick",
  "piss", "cock", "cunt", "whore", "slut", "nigger", "faggot", "retard",
  "wanker", "twat", "bollocks", "arsehole", "asshole", "motherfucker",
  "bullshit", "horseshit", "dipshit", "dumbass", "jackass", "goddamn",
  "stfu", "gtfo", "lmfao", "wtf", "ffs"
];

const PATTERNS = BLOCKED_WORDS.map((w) => {
  const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const flexible = escaped.split("").join("[^a-zA-Z]*");
  return new RegExp(`\\b${flexible}\\b`, "gi");
});

export function containsProfanity(text: string): boolean {
  const normalized = text.toLowerCase();
  return PATTERNS.some((p) => p.test(normalized));
}

export function censorText(text: string): string {
  let result = text;
  for (const pattern of PATTERNS) {
    result = result.replace(pattern, (match) => match[0] + "*".repeat(match.length - 1));
  }
  return result;
}
