import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";

export const metadata = { title: "Website Audit" };

export default function Page() {
  return (
    <PageContainer>
      <PageHeader title="Website Audit" description="Technical problems that stop Google from showing your pages, and how to fix them." />
      <EmptyState
        icon={ShieldCheck}
        title="Your first audit will appear here"
        description="We'll check up to hundreds of pages for broken links, missing titles, slow pages and indexing problems, then explain each fix in plain English."
        action={<Button disabled>Run audit</Button>}
      />
    </PageContainer>
  );
}
