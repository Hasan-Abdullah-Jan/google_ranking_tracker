import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function AuthCard({ title, description, children, footer }: { title: string; description: React.ReactNode; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="w-full max-w-sm">
      <Card className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
        <div className="mt-6">{children}</div>
      </Card>
      <div className="mt-5 text-center text-sm text-muted-foreground">{footer}</div>
    </div>
  );
}

export function AuthFormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden>
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
