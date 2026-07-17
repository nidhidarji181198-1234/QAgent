import { listSharedPrompts, listSharedTemplates } from "./actions";
import { MarketplaceClient } from "./marketplace-client";

export default async function MarketplacePage() {
  const [sharedPrompts, sharedTemplates] = await Promise.all([
    listSharedPrompts(),
    listSharedTemplates(),
  ]);
  return <MarketplaceClient sharedPrompts={sharedPrompts} sharedTemplates={sharedTemplates} />;
}
