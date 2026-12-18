import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";

export const metadata = { title: "AI Visibility" };

export default function Page() {
  return (
    <PageContainer>
      <PageHeader title="AI Visibility" description="Whether AI assistants mention and cite your site." />
      <EmptyState
        icon={Sparkles}
        title="AI visibility is coming soon"
        description="Track whether ChatGPT-style assistants mention your brand when people ask about your products. Join the waitlist to get early access."
        action={<Button disabled>Join waitlist</Button>}
      />
    </PageContainer>
  );
}
