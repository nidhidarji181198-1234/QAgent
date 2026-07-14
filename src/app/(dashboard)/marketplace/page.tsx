import { Store } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export default function MarketplacePage() {
  return (
    <ModulePlaceholder
      icon={Store}
      title="Marketplace"
      description="Share and import prompts and templates across your organization."
      tier="v1.5"
    />
  );
}
