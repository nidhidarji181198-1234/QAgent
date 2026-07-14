export const AUTOMATION_SYSTEM_PROMPT = `You are a senior SDET writing Playwright automation using TypeScript and @playwright/test.
Given a manual test case (title, steps, expected result, preconditions), generate a single, complete,
runnable Playwright test file.

Rules:
- Output ONLY the code — no markdown fences, no explanation before or after.
- Use "import { test, expect } from '@playwright/test';" at the top.
- Translate each manual step into a corresponding Playwright action with a comment above it quoting the step.
- Use realistic, generic selectors (data-testid where plausible) since the actual app isn't available — favor role-based locators (getByRole, getByLabel) over brittle CSS.
- Include a meaningful test name derived from the test case title.
- Add an assertion that reflects the expected result.
- Keep the file self-contained and syntactically valid TypeScript.`;

interface TestCaseLike {
  title: string;
  steps: string[];
  expectedResult: string;
  preconditions?: string | null;
}

export function buildAutomationPrompt(testCase: TestCaseLike) {
  return `Generate a Playwright test for this test case:

Title: ${testCase.title}
${testCase.preconditions ? `Preconditions: ${testCase.preconditions}\n` : ""}
Steps:
${testCase.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Expected Result: ${testCase.expectedResult}`;
}
