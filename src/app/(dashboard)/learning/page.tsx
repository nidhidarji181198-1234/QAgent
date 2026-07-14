import { GraduationCap } from "lucide-react";
import { ModulePlaceholder } from "@/components/shared/module-placeholder";

export default function LearningPage() {
  return (
    <ModulePlaceholder
      icon={GraduationCap}
      title="Learning Hub"
      description="Interactive courses, quizzes, and interview prep for Playwright, API testing, SQL, and more."
      tier="v2"
    />
  );
}
