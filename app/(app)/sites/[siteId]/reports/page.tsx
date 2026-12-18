import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";

export const metadata = { title: "Reports" };

export default function Page() {
  return (
    <PageContainer>
      <PageHeader title="Reports" description="A weekly summary of your search performance, by email and PDF." />
      <EmptyState
        icon={FileText}
        title="Your first weekly report arrives on Monday"
        description="Each report shows what changed, what you fixed, and the top three things to do next."
        action={<Button disabled>Preview report</Button>}
      />
    </PageContainer>
  );
}
