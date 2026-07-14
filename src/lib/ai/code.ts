/**
 * Models are instructed to output raw code but often wrap it in a markdown
 * fence anyway (```typescript ... ```). Strip that off if present.
 */
export function stripCodeFence(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```[a-zA-Z0-9]*\n([\s\S]*?)\n?```$/);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}
