import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-16">
      <EmptyState
        className="w-full"
        icon={SearchX}
        title="We couldn't find that page"
        description="The link may be broken, or the website may have been removed from your account."
        action={<Button asChild><Link href="/demo">Go to the demo dashboard</Link></Button>}
      />
    </main>
  );
}
