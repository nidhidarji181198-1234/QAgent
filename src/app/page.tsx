import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { MarketingHome } from "@/components/marketing/marketing-home";

export default async function RootPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/dashboard");
  return <MarketingHome />;
}
