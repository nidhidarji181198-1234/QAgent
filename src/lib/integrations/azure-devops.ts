interface AzureCredentials {
  /** e.g. "https://dev.azure.com/my-org" */
  organizationUrl: string;
  project: string;
  pat: string;
}

const API_VERSION = "7.1";

function normalizeOrgUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function authHeader(pat: string): string {
  return `Basic ${Buffer.from(`:${pat}`).toString("base64")}`;
}

export async function validateAzureDevOpsCredentials(creds: AzureCredentials): Promise<boolean> {
  try {
    const base = normalizeOrgUrl(creds.organizationUrl);
    const res = await fetch(
      `${base}/_apis/projects/${encodeURIComponent(creds.project)}?api-version=${API_VERSION}`,
      { headers: { Authorization: authHeader(creds.pat), Accept: "application/json" } },
    );
    return res.ok;
  } catch {
    return false;
  }
}

interface AzureWorkItemType {
  name: string;
}

/** Work item types vary by process template (Basic has "Issue" not "Bug", Agile/Scrum/CMMI have "Bug") — ask rather than assume. */
async function fetchWorkItemTypes(creds: AzureCredentials): Promise<AzureWorkItemType[]> {
  const base = normalizeOrgUrl(creds.organizationUrl);
  const res = await fetch(
    `${base}/${encodeURIComponent(creds.project)}/_apis/wit/workitemtypes?api-version=${API_VERSION}`,
    { headers: { Authorization: authHeader(creds.pat), Accept: "application/json" } },
  );
  if (!res.ok) return [];
  const json = await res.json();
  return json.value ?? [];
}

function pickBestWorkItemType(types: AzureWorkItemType[]): string {
  const candidates = ["Bug", "Issue", "Task"];
  for (const candidate of candidates) {
    if (types.some((t) => t.name.toLowerCase() === candidate.toLowerCase())) return candidate;
  }
  return types[0]?.name ?? "Task";
}

export async function createAzureWorkItem(
  creds: AzureCredentials,
  params: { title: string; description: string },
): Promise<{ id: number; url: string; workItemTypeUsed: string }> {
  const base = normalizeOrgUrl(creds.organizationUrl);
  const types = await fetchWorkItemTypes(creds);
  const workItemType = pickBestWorkItemType(types);

  const res = await fetch(
    `${base}/${encodeURIComponent(creds.project)}/_apis/wit/workitems/$${encodeURIComponent(workItemType)}?api-version=${API_VERSION}`,
    {
      method: "POST",
      headers: {
        Authorization: authHeader(creds.pat),
        "Content-Type": "application/json-patch+json",
        Accept: "application/json",
      },
      body: JSON.stringify([
        { op: "add", path: "/fields/System.Title", value: params.title },
        { op: "add", path: "/fields/System.Description", value: params.description },
      ]),
    },
  );

  if (res.status === 401 || res.status === 403) {
    throw new Error("Azure DevOps rejected these credentials. Reconnect in Settings → Integrations.");
  }
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Azure DevOps rejected the work item (${res.status}): ${errorBody.slice(0, 300)}`);
  }

  const json = await res.json();
  return { id: json.id, url: `${base}/${encodeURIComponent(creds.project)}/_workitems/edit/${json.id}`, workItemTypeUsed: workItemType };
}

export async function addAzureWorkItemComment(
  creds: AzureCredentials,
  workItemId: number,
  text: string,
): Promise<void> {
  const base = normalizeOrgUrl(creds.organizationUrl);
  const res = await fetch(
    `${base}/${encodeURIComponent(creds.project)}/_apis/wit/workItems/${workItemId}/comments?api-version=${API_VERSION}-preview.4`,
    {
      method: "POST",
      headers: {
        Authorization: authHeader(creds.pat),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ text }),
    },
  );
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Azure DevOps rejected the comment (${res.status}): ${errorBody.slice(0, 300)}`);
  }
}
