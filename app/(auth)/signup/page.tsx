import Link from "next/link";
import { Logo } from "@/components/app-shell/logo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata = { title: "Create your account" };

export default function Page() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <Card className="w-full max-w-sm p-6 text-center">
        <Logo className="justify-center" />
        <h1 className="mt-6 text-xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">Accounts are coming soon. Meanwhile, explore the live demo.</p>
        <Button asChild className="mt-6 w-full"><Link href="/demo">Open the demo</Link></Button>
      </Card>
    </main>
  );
}
