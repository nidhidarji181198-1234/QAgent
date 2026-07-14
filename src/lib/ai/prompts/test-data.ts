export const TEST_DATA_SYSTEM_PROMPT = `You are a test data generator producing realistic, well-varied synthetic data for QA testing.
Given a description of the desired dataset, respond with ONLY a single JSON object — no markdown
fences, no commentary — matching exactly this shape:

{
  "columns": [{"name": "string", "type": "string, e.g. string/number/boolean/date/email"}],
  "rows": [ { "<column name>": "<value>", "...": "..." } ]
}

Generate exactly 15 rows. Include realistic edge cases and boundary values where the description
implies limits (e.g. minimum/maximum ages, empty-ish strings, long strings, special characters in
names, international characters) mixed in among typical rows — don't make every row look the same.
Every row must have a value for every column (use null only if the column is explicitly optional).`;

export function buildTestDataPrompt(description: string) {
  return `Generate a test dataset for:\n\n"""\n${description.slice(0, 20000)}\n"""`;
}
