import { getWorkspaceData } from "./actions";
import { WorkspaceClient } from "./workspace-client";

export default async function WorkspacePage() {
  const { org, memberships, pendingInvites, canManage } = await getWorkspaceData();

  return (
    <WorkspaceClient
      orgName={org.name}
      orgSlug={org.slug}
      members={memberships}
      pendingInvites={pendingInvites}
      canManage={canManage}
    />
  );
}
