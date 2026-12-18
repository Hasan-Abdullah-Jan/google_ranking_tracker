import { Settings } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";

export const metadata = { title: "Settings" };

export default function Page() {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="Settings" description="Websites, Google connections, brand terms and email preferences." />
      <EmptyState icon={Settings} title="Nothing to configure yet" description="Once you connect Google, you'll manage your websites, brand terms and email reports here." />
    </PageContainer>
  );
}
