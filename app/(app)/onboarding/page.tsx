import { Globe } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";

export const metadata = { title: "Add a website" };

export default function Page() {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="Add a website" description="Connect Google Search Console and pick the site to track." />
      <EmptyState icon={Globe} title="Connecting Google arrives next" description="You'll sign in with Google, choose a Search Console property, and see your dashboard in under two minutes." />
    </PageContainer>
  );
}
