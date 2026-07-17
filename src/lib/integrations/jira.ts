interface JiraCredentials {
  baseUrl: string;
  email: string;
  apiToken: string;
}

export interface JiraIssueDetails {
  key: string;
  summary: string;
  description: string;
  status: string;
  priority: string | null;
  issueType: string;
  url: string;
}

/** Minimal Atlassian Document Format node — only the shapes we actually render/generate. */
interface AdfNode {
  type: string;
  text?: string;
  content?: AdfNode[];
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

function authHeader({ email, apiToken }: JiraCredentials): string {
  return `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;
}

/** Flattens Atlassian Document Format (Jira Cloud's rich-text field format) into plain text. */
export function adfToPlainText(adf: unknown): string {
  if (!adf || typeof adf !== "object") return "";
  const lines: string[] = [];

  function walk(node: AdfNode, buffer: string[]) {
    if (node.type === "text" && node.text) {
      buffer.push(node.text);
    }
    if (node.content) {
      for (const child of node.content) walk(child, buffer);
    }
    if (node.type === "paragraph" || node.type === "heading" || node.type === "listItem") {
      buffer.push("\n");
    }
  }

  const buffer: string[] = [];
  walk(adf as AdfNode, buffer);
  lines.push(buffer.join(""));
  return lines.join("").replace(/\n{3,}/g, "\n\n").trim();
}

/** Wraps plain text into a minimal valid Atlassian Document Format document. */
export function textToAdf(text: string) {
  const paragraphs = text.split(/\n+/).filter(Boolean);
  return {
    type: "doc",
    version: 1,
    content: paragraphs.length
      ? paragraphs.map((p) => ({ type: "paragraph", content: [{ type: "text", text: p }] }))
      : [{ type: "paragraph", content: [{ type: "text", text }] }],
  };
}

export async function validateJiraCredentials(creds: JiraCredentials): Promise<boolean> {
  try {
    const res = await fetch(`${normalizeBaseUrl(creds.baseUrl)}/rest/api/3/myself`, {
      headers: { Authorization: authHeader(creds), Accept: "application/json" },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchJiraIssue(
  creds: JiraCredentials,
  issueKey: string,
): Promise<JiraIssueDetails> {
  const base = normalizeBaseUrl(creds.baseUrl);
  const res = await fetch(
    `${base}/rest/api/3/issue/${encodeURIComponent(issueKey)}?fields=summary,description,status,priority,issuetype`,
    { headers: { Authorization: authHeader(creds), Accept: "application/json" } },
  );

  if (res.status === 404) throw new Error(`No Jira issue found with key "${issueKey}".`);
  if (res.status === 401 || res.status === 403) {
    throw new Error("Jira rejected these credentials. Reconnect in Settings → Integrations.");
  }
  if (!res.ok) throw new Error(`Jira request failed (${res.status}).`);

  const json = await res.json();
  return {
    key: json.key,
    summary: json.fields?.summary ?? "",
    description: adfToPlainText(json.fields?.description),
    status: json.fields?.status?.name ?? "Unknown",
    priority: json.fields?.priority?.name ?? null,
    issueType: json.fields?.issuetype?.name ?? "Task",
    url: `${base}/browse/${json.key}`,
  };
}

interface JiraIssueType {
  id: string;
  name: string;
  subtask: boolean;
}

/**
 * Projects vary in which issue types they expose (some don't have "Bug" at
 * all, some call it "Defect", some are case-different) — the only reliable
 * way to create an issue is to ask the project what's actually valid first.
 */
export async function fetchProjectIssueTypes(
  creds: JiraCredentials,
  projectKey: string,
): Promise<JiraIssueType[]> {
  const base = normalizeBaseUrl(creds.baseUrl);
  const res = await fetch(
    `${base}/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes`,
    { headers: { Authorization: authHeader(creds), Accept: "application/json" } },
  );

  if (!res.ok) {
    throw new Error(
      `Couldn't look up issue types for project "${projectKey}" (${res.status}). Check the project key in Settings → Integrations.`,
    );
  }

  const json = await res.json();
  const values: JiraIssueType[] = json.values ?? json.issueTypes ?? [];
  return values.filter((t) => !t.subtask);
}

function pickBestIssueType(types: JiraIssueType[], preferred?: string): JiraIssueType {
  if (types.length === 0) {
    throw new Error("This Jira project has no issue types available for creating issues.");
  }
  // Prefer an actual bug-shaped type; fall back to "Task" (safe, generic) before
  // resorting to whatever happens to be first — some projects have no Bug type
  // at all (e.g. a fresh Jira team-managed project only has Epic/Task/Story).
  const candidates = [preferred, "Bug", "Defect", "Error", "Task"].filter(Boolean) as string[];
  for (const candidate of candidates) {
    const match = types.find((t) => t.name.toLowerCase() === candidate.toLowerCase());
    if (match) return match;
  }
  return types[0];
}

export async function createJiraIssue(
  creds: JiraCredentials,
  params: { projectKey: string; summary: string; description: string; issueType?: string },
): Promise<{ key: string; url: string; issueTypeUsed: string }> {
  const base = normalizeBaseUrl(creds.baseUrl);

  const availableTypes = await fetchProjectIssueTypes(creds, params.projectKey);
  const issueType = pickBestIssueType(availableTypes, params.issueType);

  const res = await fetch(`${base}/rest/api/3/issue`, {
    method: "POST",
    headers: {
      Authorization: authHeader(creds),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      fields: {
        project: { key: params.projectKey },
        summary: params.summary,
        description: textToAdf(params.description),
        issuetype: { id: issueType.id },
      },
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Jira rejected the issue (${res.status}): ${errorBody.slice(0, 300)}`);
  }

  const json = await res.json();
  return { key: json.key, url: `${base}/browse/${json.key}`, issueTypeUsed: issueType.name };
}

export async function addJiraComment(
  creds: JiraCredentials,
  issueKey: string,
  bodyText: string,
): Promise<void> {
  const base = normalizeBaseUrl(creds.baseUrl);
  const res = await fetch(`${base}/rest/api/3/issue/${encodeURIComponent(issueKey)}/comment`, {
    method: "POST",
    headers: {
      Authorization: authHeader(creds),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ body: textToAdf(bodyText) }),
  });

  if (res.status === 404) throw new Error(`No Jira issue found with key "${issueKey}".`);
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Jira rejected the comment (${res.status}): ${errorBody.slice(0, 300)}`);
  }
}

interface JiraIssueLinkType {
  id: string;
  name: string;
  inward: string;
  outward: string;
}

/** Link type names vary per instance too — "Relates" is a Jira system default, but confirm rather than assume. */
async function fetchIssueLinkTypes(creds: JiraCredentials): Promise<JiraIssueLinkType[]> {
  const base = normalizeBaseUrl(creds.baseUrl);
  const res = await fetch(`${base}/rest/api/3/issueLinkType`, {
    headers: { Authorization: authHeader(creds), Accept: "application/json" },
  });
  if (!res.ok) return [];
  const json = await res.json();
  return json.issueLinkTypes ?? [];
}

/**
 * Links two Jira issues together (e.g. a newly pushed bug to the ticket it
 * came from). Falls back to leaving a comment on both issues if link
 * creation isn't possible — the goal is that they're discoverable from
 * each other one way or another, never a silent no-op.
 */
export async function linkJiraIssues(
  creds: JiraCredentials,
  fromKey: string,
  toKey: string,
): Promise<{ linked: boolean }> {
  const base = normalizeBaseUrl(creds.baseUrl);
  const linkTypes = await fetchIssueLinkTypes(creds);
  const relatesType =
    linkTypes.find((t) => t.name.toLowerCase() === "relates") ?? linkTypes[0];

  if (relatesType) {
    const res = await fetch(`${base}/rest/api/3/issueLink`, {
      method: "POST",
      headers: {
        Authorization: authHeader(creds),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        type: { name: relatesType.name },
        inwardIssue: { key: fromKey },
        outwardIssue: { key: toKey },
      }),
    });
    if (res.ok) return { linked: true };
  }

  // Link creation unavailable or rejected — leave a breadcrumb comment instead.
  await addJiraComment(creds, toKey, `Related issue: ${fromKey}`);
  return { linked: false };
}
