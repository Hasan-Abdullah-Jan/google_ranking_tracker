import { CreditCard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageContainer, PageHeader } from "@/components/page-header";

export const metadata = { title: "Billing" };

export default function Page() {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="Billing" description="Your plan and usage." />
      <EmptyState icon={CreditCard} title="You're on the Free plan" description="Plans and upgrades will appear here when billing launches." />
    </PageContainer>
  );
}
