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

export async function createJiraIssue(
  creds: JiraCredentials,
  params: { projectKey: string; summary: string; description: string; issueType?: string },
): Promise<{ key: string; url: string }> {
  const base = normalizeBaseUrl(creds.baseUrl);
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
        issuetype: { name: params.issueType ?? "Bug" },
      },
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Jira rejected the issue (${res.status}): ${errorBody.slice(0, 300)}`);
  }

  const json = await res.json();
  return { key: json.key, url: `${base}/browse/${json.key}` };
}
