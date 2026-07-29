/**
 * Models are instructed to output raw code but often wrap it in a markdown
 * fence anyway (```typescript ... ```). Strip that off if present.
 */
export function stripCodeFence(text: string): string {
  const trimmed = text.trim();
  // Not anchored to the whole string — models frequently add a preamble/trailing sentence
  // around the fence (e.g. "Here's your Playwright test:\n\n```ts\n...\n```") despite being
  // told not to, so find the fenced block wherever it appears rather than requiring an exact
  // fence-only response.
  const fenceMatch = trimmed.match(/```[a-zA-Z0-9]*\n([\s\S]*?)\n?```/);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}
