"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { IntegrationType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentOrgId } from "@/lib/auth/current-org";
import { encryptApiKey, decryptApiKey } from "@/lib/crypto/encryption";
import { validateJiraCredentials } from "@/lib/integrations/jira";
import { validateGithubCredentials } from "@/lib/integrations/github-issues";
import { validateAzureDevOpsCredentials } from "@/lib/integrations/azure-devops";
import { exchangeGrantToken, validateZohoCredentials, type ZohoStoredCredentials } from "@/lib/integrations/zoho";

export async function listIntegrations() {
  const orgId = await getCurrentOrgId();
  return prisma.integration.findMany({
    where: { orgId },
    select: {
      id: true,
      type: true,
      baseUrl: true,
      email: true,
      defaultProjectKey: true,
      lastValidatedAt: true,
    },
  });
}

const connectJiraSchema = z.object({
  baseUrl: z
    .string()
    .min(1, "Site URL is required")
    .regex(/^https:\/\/[a-zA-Z0-9-]+\.atlassian\.net\/?$/, "Should look like https://yoursite.atlassian.net"),
  email: z.string().email("Enter the email tied to your Atlassian account"),
  apiToken: z.string().min(10, "That doesn't look like a valid API token"),
  defaultProjectKey: z
    .string()
    .min(1, "Project key is required")
    .max(10)
    .regex(/^[A-Za-z0-9]+$/, "Project key should be letters/numbers only, e.g. QA"),
});

export async function connectJira(_prevState: string | undefined, formData: FormData) {
  const parsed = connectJiraSchema.safeParse({
    baseUrl: formData.get("baseUrl"),
    email: formData.get("email"),
    apiToken: formData.get("apiToken"),
    defaultProjectKey: formData.get("defaultProjectKey"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const { baseUrl, email, apiToken, defaultProjectKey } = parsed.data;

  const valid = await validateJiraCredentials({ baseUrl, email, apiToken });
  if (!valid) {
    return "Couldn't authenticate with Jira. Double-check your site URL, email, and API token.";
  }

  const orgId = await getCurrentOrgId();
  await prisma.integration.upsert({
    where: { orgId_type: { orgId, type: IntegrationType.JIRA } },
    update: {
      baseUrl,
      email,
      apiTokenEncrypted: encryptApiKey(apiToken),
      defaultProjectKey: defaultProjectKey.toUpperCase(),
      isActive: true,
      lastValidatedAt: new Date(),
    },
    create: {
      orgId,
      type: IntegrationType.JIRA,
      baseUrl,
      email,
      apiTokenEncrypted: encryptApiKey(apiToken),
      defaultProjectKey: defaultProjectKey.toUpperCase(),
      lastValidatedAt: new Date(),
    },
  });

  revalidatePath("/settings/integrations");
  return "OK";
}

export async function disconnectIntegration(type: IntegrationType) {
  const orgId = await getCurrentOrgId();
  await prisma.integration.deleteMany({ where: { orgId, type } });
  revalidatePath("/settings/integrations");
}

// Every credential getter below resolves its own org from the session rather than accepting
// one as a parameter — these decrypt and return a live integration secret, so they must never
// be reachable with a client-influenced org id, even indirectly through a future caller.
export async function getJiraCredentials() {
  const orgId = await getCurrentOrgId();
  const integration = await prisma.integration.findUnique({
    where: { orgId_type: { orgId, type: IntegrationType.JIRA } },
  });
  if (!integration) return null;
  return {
    baseUrl: integration.baseUrl,
    email: integration.email!,
    apiToken: decryptApiKey(integration.apiTokenEncrypted),
    defaultProjectKey: integration.defaultProjectKey,
  };
}

// ---------------------------------------------------------------------------
// GitHub Issues — same shape as Jira: a repo (owner/repo) + a Personal Access Token.
// ---------------------------------------------------------------------------

const connectGithubSchema = z.object({
  repo: z
    .string()
    .min(1, "Repository is required")
    .regex(/^[\w.-]+\/[\w.-]+$/, "Should look like owner/repo, e.g. octocat/hello-world"),
  token: z.string().min(10, "That doesn't look like a valid token"),
});

export async function connectGithub(_prevState: string | undefined, formData: FormData) {
  const parsed = connectGithubSchema.safeParse({
    repo: formData.get("repo"),
    token: formData.get("token"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const valid = await validateGithubCredentials(parsed.data);
  if (!valid) {
    return "Couldn't authenticate with GitHub. Double-check the repository and token (needs 'repo' or 'issues' scope).";
  }

  const orgId = await getCurrentOrgId();
  await prisma.integration.upsert({
    where: { orgId_type: { orgId, type: IntegrationType.GITHUB } },
    update: {
      baseUrl: `https://github.com/${parsed.data.repo}`,
      apiTokenEncrypted: encryptApiKey(parsed.data.token),
      defaultProjectKey: parsed.data.repo,
      isActive: true,
      lastValidatedAt: new Date(),
    },
    create: {
      orgId,
      type: IntegrationType.GITHUB,
      baseUrl: `https://github.com/${parsed.data.repo}`,
      apiTokenEncrypted: encryptApiKey(parsed.data.token),
      defaultProjectKey: parsed.data.repo,
      lastValidatedAt: new Date(),
    },
  });

  revalidatePath("/settings/integrations");
  return "OK";
}

export async function getGithubCredentials() {
  const orgId = await getCurrentOrgId();
  const integration = await prisma.integration.findUnique({
    where: { orgId_type: { orgId, type: IntegrationType.GITHUB } },
  });
  if (!integration) return null;
  return {
    repo: integration.defaultProjectKey ?? "",
    token: decryptApiKey(integration.apiTokenEncrypted),
  };
}

// ---------------------------------------------------------------------------
// Azure DevOps — organization URL + project + Personal Access Token.
// ---------------------------------------------------------------------------

const connectAzureSchema = z.object({
  organizationUrl: z
    .string()
    .min(1, "Organization URL is required")
    .regex(/^https:\/\/dev\.azure\.com\/[\w.-]+\/?$/, "Should look like https://dev.azure.com/your-org"),
  project: z.string().min(1, "Project name is required"),
  pat: z.string().min(10, "That doesn't look like a valid personal access token"),
});

export async function connectAzureDevOps(_prevState: string | undefined, formData: FormData) {
  const parsed = connectAzureSchema.safeParse({
    organizationUrl: formData.get("organizationUrl"),
    project: formData.get("project"),
    pat: formData.get("pat"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const valid = await validateAzureDevOpsCredentials(parsed.data);
  if (!valid) {
    return "Couldn't authenticate with Azure DevOps. Double-check the organization URL, project name, and PAT.";
  }

  const orgId = await getCurrentOrgId();
  await prisma.integration.upsert({
    where: { orgId_type: { orgId, type: IntegrationType.AZURE } },
    update: {
      baseUrl: parsed.data.organizationUrl,
      apiTokenEncrypted: encryptApiKey(parsed.data.pat),
      defaultProjectKey: parsed.data.project,
      isActive: true,
      lastValidatedAt: new Date(),
    },
    create: {
      orgId,
      type: IntegrationType.AZURE,
      baseUrl: parsed.data.organizationUrl,
      apiTokenEncrypted: encryptApiKey(parsed.data.pat),
      defaultProjectKey: parsed.data.project,
      lastValidatedAt: new Date(),
    },
  });

  revalidatePath("/settings/integrations");
  return "OK";
}

export async function getAzureDevOpsCredentials() {
  const orgId = await getCurrentOrgId();
  const integration = await prisma.integration.findUnique({
    where: { orgId_type: { orgId, type: IntegrationType.AZURE } },
  });
  if (!integration) return null;
  return {
    organizationUrl: integration.baseUrl,
    project: integration.defaultProjectKey ?? "",
    pat: decryptApiKey(integration.apiTokenEncrypted),
  };
}

// ---------------------------------------------------------------------------
// Zoho Projects — OAuth (Self Client). All the extra fields Zoho needs beyond the generic
// Integration shape (clientId/clientSecret/refreshToken/portalId) are packed as one encrypted
// JSON blob in apiTokenEncrypted, rather than adding schema columns only Zoho would ever use.
// ---------------------------------------------------------------------------

const connectZohoSchema = z.object({
  accountsUrl: z.string().min(1).default("https://accounts.zoho.com"),
  clientId: z.string().min(1, "Client ID is required"),
  clientSecret: z.string().min(1, "Client secret is required"),
  grantToken: z.string().min(1, "Grant token is required"),
  portalId: z.string().min(1, "Portal ID is required"),
  projectId: z.string().min(1, "Project ID is required"),
});

export async function connectZoho(_prevState: string | undefined, formData: FormData) {
  const parsed = connectZohoSchema.safeParse({
    accountsUrl: formData.get("accountsUrl") || "https://accounts.zoho.com",
    clientId: formData.get("clientId"),
    clientSecret: formData.get("clientSecret"),
    grantToken: formData.get("grantToken"),
    portalId: formData.get("portalId"),
    projectId: formData.get("projectId"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Invalid input.";

  const exchanged = await exchangeGrantToken({
    accountsUrl: parsed.data.accountsUrl,
    clientId: parsed.data.clientId,
    clientSecret: parsed.data.clientSecret,
    grantToken: parsed.data.grantToken,
  });
  if ("error" in exchanged) return exchanged.error;

  const stored: ZohoStoredCredentials = {
    accountsUrl: parsed.data.accountsUrl,
    clientId: parsed.data.clientId,
    clientSecret: parsed.data.clientSecret,
    refreshToken: exchanged.refreshToken,
    portalId: parsed.data.portalId,
  };

  const valid = await validateZohoCredentials(stored);
  if (!valid) {
    return "Connected to Zoho, but couldn't verify access to that portal. Double-check the portal ID.";
  }

  const orgId = await getCurrentOrgId();
  await prisma.integration.upsert({
    where: { orgId_type: { orgId, type: IntegrationType.ZOHO } },
    update: {
      baseUrl: parsed.data.accountsUrl,
      apiTokenEncrypted: encryptApiKey(JSON.stringify(stored)),
      defaultProjectKey: parsed.data.projectId,
      isActive: true,
      lastValidatedAt: new Date(),
    },
    create: {
      orgId,
      type: IntegrationType.ZOHO,
      baseUrl: parsed.data.accountsUrl,
      apiTokenEncrypted: encryptApiKey(JSON.stringify(stored)),
      defaultProjectKey: parsed.data.projectId,
      lastValidatedAt: new Date(),
    },
  });

  revalidatePath("/settings/integrations");
  return "OK";
}

export async function getZohoCredentials() {
  const orgId = await getCurrentOrgId();
  const integration = await prisma.integration.findUnique({
    where: { orgId_type: { orgId, type: IntegrationType.ZOHO } },
  });
  if (!integration) return null;
  const stored = JSON.parse(decryptApiKey(integration.apiTokenEncrypted)) as ZohoStoredCredentials;
  return { ...stored, projectId: integration.defaultProjectKey ?? "" };
}
