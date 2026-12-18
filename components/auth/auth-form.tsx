"use client";

import * as React from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { sendMagicLink, signInWithGoogle, verifyCode, type CodeStepState, type EmailStepState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleIcon } from "./google-icon";

export type AuthMode = "login" | "signup";

const URL_ERRORS: Record<string, string> = {
  google_unavailable: "Google sign-in isn't available yet. Use your email instead.",
  oauth_cancelled: "Google sign-in was cancelled. You can try again or use your email.",
  oauth_failed: "We couldn't finish signing in with Google. Please try again.",
  link_invalid: "That sign-in link isn't valid. Send yourself a new one below.",
  link_expired: "That sign-in link has expired or was already used. Send yourself a new one below.",
};

/** Email (link + code) or Google. One form for both pages; `mode` decides whether an account may be created. */
export function AuthForm({ mode, next, plan, error }: { mode: AuthMode; next?: string; plan?: string; error?: string }) {
  // Bumping the key restarts the email step ("Use a different email").
  const [attempt, setAttempt] = React.useState(0);
  const urlError = error ? (URL_ERRORS[error] ?? "Something went wrong. Please try again.") : null;

  return (
    <div className="flex flex-col gap-5">
      {urlError && attempt === 0 && <FormError message={urlError} />}
      <EmailStep key={attempt} mode={mode} next={next} plan={plan} onRestart={() => setAttempt((a) => a + 1)} />
    </div>
  );
}

function EmailStep({ mode, next, plan, onRestart }: { mode: AuthMode; next?: string; plan?: string; onRestart: () => void }) {
  const [state, action] = React.useActionState<EmailStepState, FormData>(sendMagicLink, { status: "idle" });

  if (state.status === "sent") return <CodeStep email={state.email} next={next} onRestart={onRestart} />;

  const errorMessage = state.status === "error" ? state.message : null;
  const showSignupLink = mode === "login" && errorMessage?.includes("Create one");

  return (
    <>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next ?? ""} />
        <SubmitButton variant="outline" className="w-full" pendingLabel="Opening Google…">
          <GoogleIcon className="size-4" />
          Continue with Google
        </SubmitButton>
      </form>

      <div className="flex items-center gap-3 text-xs text-muted-foreground" role="separator">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>

      <form action={action} className="flex flex-col gap-3" noValidate>
        <input type="hidden" name="mode" value={mode} />
        {next && <input type="hidden" name="next" value={next} />}
        {plan && <input type="hidden" name="plan" value={plan} />}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@company.com"
            required
            defaultValue={state.status === "error" ? state.email : undefined}
            aria-invalid={errorMessage ? true : undefined}
            aria-describedby={errorMessage ? "email-error" : undefined}
          />
        </div>
        {errorMessage && (
          <FormError id="email-error" message={errorMessage}>
            {showSignupLink && (
              <Link href="/signup" className="font-medium underline underline-offset-2">
                Create a free account
              </Link>
            )}
          </FormError>
        )}
        <SubmitButton className="w-full" pendingLabel="Sending…">
          {mode === "signup" ? "Create free account" : "Email me a sign-in link"}
        </SubmitButton>
      </form>
    </>
  );
}

function CodeStep({ email, next, onRestart }: { email: string; next?: string; onRestart: () => void }) {
  const [state, action] = React.useActionState<CodeStepState, FormData>(verifyCode, { status: "idle" });
  const errorMessage = state.status === "error" ? state.message : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-2 text-center" role="status">
        <span className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground">
          <MailCheck className="size-5" aria-hidden />
        </span>
        <h2 className="text-base font-semibold tracking-tight">Check your inbox</h2>
        <p className="text-sm text-muted-foreground">
          We sent a sign-in link to <span className="font-medium text-foreground">{email}</span>. Click it, or enter the code from the
          email here.
        </p>
      </div>
      <form action={action} className="flex flex-col gap-3" noValidate>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next ?? ""} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="token">Sign-in code</Label>
          <Input
            id="token"
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={10}
            placeholder="123456"
            className="text-center text-lg tracking-[0.3em] tabular"
            autoFocus
            required
            aria-invalid={errorMessage ? true : undefined}
            aria-describedby={errorMessage ? "token-error" : undefined}
          />
        </div>
        {errorMessage && <FormError id="token-error" message={errorMessage} />}
        <SubmitButton className="w-full" pendingLabel="Signing in…">
          Sign in
        </SubmitButton>
      </form>
      <p className="text-center text-xs text-muted-foreground">
        No email after a minute? Check spam, or{" "}
        <button type="button" onClick={onRestart} className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline">
          <ArrowLeft className="size-3" aria-hidden />
          use a different email
        </button>
        .
      </p>
    </div>
  );
}

function SubmitButton({
  children,
  pendingLabel,
  ...props
}: React.ComponentProps<typeof Button> & { pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} aria-disabled={pending} {...props}>
      {pending ? (
        <>
          <Loader2 className="animate-spin" aria-hidden />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

function FormError({ id, message, children }: { id?: string; message: string; children?: React.ReactNode }) {
  return (
    <div id={id} role="alert" className="flex items-start gap-2 rounded-md border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        {message} {children}
      </p>
    </div>
  );
}
