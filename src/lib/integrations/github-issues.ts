interface GithubCredentials {
  /** owner/repo, e.g. "octocat/hello-world" */
  repo: string;
  token: string;
}

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

export async function validateGithubCredentials(creds: GithubCredentials): Promise<boolean> {
  try {
    const res = await fetch(`https://api.github.com/repos/${creds.repo}`, {
      headers: authHeaders(creds.token),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createGithubIssue(
  creds: GithubCredentials,
  params: { title: string; body: string; labels?: string[] },
): Promise<{ number: number; url: string }> {
  const res = await fetch(`https://api.github.com/repos/${creds.repo}/issues`, {
    method: "POST",
    headers: { ...authHeaders(creds.token), "Content-Type": "application/json" },
    body: JSON.stringify({ title: params.title, body: params.body, labels: params.labels ?? [] }),
  });

  if (res.status === 404) {
    throw new Error(`Repository "${creds.repo}" not found, or this token doesn't have access to it.`);
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error("GitHub rejected this token. Reconnect in Settings → Integrations.");
  }
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`GitHub rejected the issue (${res.status}): ${errorBody.slice(0, 300)}`);
  }

  const json = await res.json();
  return { number: json.number, url: json.html_url };
}

export async function addGithubIssueComment(
  creds: GithubCredentials,
  issueNumber: number,
  body: string,
): Promise<void> {
  const res = await fetch(`https://api.github.com/repos/${creds.repo}/issues/${issueNumber}/comments`, {
    method: "POST",
    headers: { ...authHeaders(creds.token), "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`GitHub rejected the comment (${res.status}): ${errorBody.slice(0, 300)}`);
  }
}
