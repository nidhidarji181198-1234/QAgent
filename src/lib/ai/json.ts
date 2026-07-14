/**
 * Models are instructed to return raw JSON, but frequently wrap it in markdown
 * fences or add stray text anyway. Try progressively looser strategies before
 * giving up, so a well-formed-but-fenced response isn't treated as a failure.
 */
export function extractJson<T>(text: string): T | null {
  const attempts = [
    text,
    text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, ""),
    text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
  ];

  for (const attempt of attempts) {
    try {
      const parsed = JSON.parse(attempt.trim());
      if (parsed && typeof parsed === "object") return parsed as T;
    } catch {
      // try next strategy
    }
  }
  return null;
}
