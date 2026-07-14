import { getWorkspaceData } from "./actions";
import { WorkspaceClient } from "./workspace-client";

export default async function WorkspacePage() {
  const { org, memberships, canManage } = await getWorkspaceData();

  return (
    <WorkspaceClient
      orgName={org.name}
      orgSlug={org.slug}
      members={memberships}
      canManage={canManage}
    />
  );
}
