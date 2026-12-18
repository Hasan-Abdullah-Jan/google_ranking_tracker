import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";

export const metadata = { title: "Competitors" };

export default function Page() {
  return (
    <PageContainer>
      <PageHeader title="Competitors" description="See who outranks you, and for which searches." />
      <EmptyState
        icon={Users}
        title="Competitor tracking is coming soon"
        description="Add the sites you compete with and see where they beat you on Google. Join the waitlist to get early access."
        action={<Button disabled>Join waitlist</Button>}
      />
    </PageContainer>
  );
}
