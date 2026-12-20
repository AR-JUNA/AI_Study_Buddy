import { startDirectGoogleLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import {
  passwordFailureMessage,
  shouldOfferPasswordReset,
} from "@/lib/passwordResetPrompt";
import {
  getPasswordStrength,
  PASSWORD_STRENGTH_MAX_SCORE,
} from "@/lib/passwordStrength";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Mail,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { BrandLogo } from "./BrandLogo";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

type AccessMode =
  | "email-sign-in"
  | "create-account"
  | "verify-email"
  | "password-reset";
type PreviewMode = "understand" | "practice" | "plan";

const initialDetails = { name: "", email: "", password: "" };

const previewContent: Record<
  PreviewMode,
  { label: string; title: string; summary: string; bullets: string[]; icon: typeof Brain }
> = {
  understand: {
    label: "Material summary",
    title: "Understand the big idea first.",
    summary:
      "AI Study Buddy turns a dense upload into clear, age-friendly notes and key ideas.",
    bullets: ["Plain-language explanation", "Key concepts highlighted", "Ready to review"],
    icon: Brain,
  },
  practice: {
    label: "Quick practice",
    title: "Check what you remember.",
    summary:
      "Try a short, material-grounded quiz with multiple choice, true/false, and written answers.",
    bullets: ["Grounded in your uploads", "Mixed question types", "Helpful feedback"],
    icon: BookOpen,
  },
  plan: {
    label: "Study plan",
    title: "Turn goals into small steps.",
    summary:
      "Set a study task, schedule it, and keep your next focused learning action visible.",
    bullets: ["Simple study tasks", "Gentle reminders", "Progress you can see"],
    icon: CalendarDays,
  },
};

export function AuthAccessPanel() {
  const [accessMode, setAccessMode] = useState<AccessMode>("email-sign-in");
  const [previewMode, setPreviewMode] = useState<PreviewMode>("understand");
  const [details, setDetails] = useState(initialDetails);
  const [verificationCode, setVerificationCode] = useState("");
  const [passwordResetCode, setPasswordResetCode] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [failedPasswordAttempts, setFailedPasswordAttempts] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const emailAuthStatus = trpc.auth.emailAuthStatus.useQuery();
  const emailAuthReady = emailAuthStatus.data?.ready ?? false;
  const preview = previewContent[previewMode];
  const PreviewIcon = preview.icon;

  const completeSignIn = async (user: unknown) => {
    utils.auth.me.setData(undefined, user as never);
    window.location.assign("/");
  };
  const emailSignIn = trpc.auth.signInWithEmail.useMutation({
    onSuccess: response => {
      if (response.status === "signed_in") {
        setFailedPasswordAttempts(0);
        void completeSignIn(response.user);
        return;
      }
      if (response.status === "account_not_found") {
        setFailedPasswordAttempts(0);
        setAccessMode("create-account");
        setDetails(current => ({ ...current, name: "", password: "" }));
        setMessage(
          "We could not find an account for that email. Create an account to get started."
        );
        return;
      }
      if (response.status === "use_google") {
        setFailedPasswordAttempts(0);
        setMessage(
          "This email is connected through Google. Continue with Google to sign in."
        );
        return;
      }
      setFailedPasswordAttempts(current => {
        const next = current + 1;
        setMessage(passwordFailureMessage(next));
        return next;
      });
    },
    onError: () =>
      setMessage("We could not complete email sign-in right now. Please try again."),
  });
  const beginRegistration = trpc.auth.beginEmailRegistration.useMutation({
    onSuccess: response => {
      if (response.status === "existing_account") {
        setAccessMode("email-sign-in");
        setMessage("This email already has an account. Sign in with your password.");
        return;
      }
      setAccessMode("verify-email");
      setMessage(
        response.status === "verification_pending"
          ? `A code was already sent. Try again in ${response.retryAfterSeconds} seconds.`
          : "We sent a 6-digit code to your email. It expires in 10 minutes."
      );
    },
    onError: error => setMessage(error.message),
  });
  const verifyRegistration = trpc.auth.verifyEmailRegistration.useMutation({
    onSuccess: completeSignIn,
    onError: error => setMessage(error.message),
  });
  const beginPasswordReset = trpc.auth.beginPasswordReset.useMutation({
    onSuccess: response => {
      setResetCodeSent(true);
      setMessage(
        response.status === "verification_pending"
          ? `A reset code was already sent. Try again in ${response.retryAfterSeconds} seconds.`
          : "If an email-password account exists for that address, we sent a 6-digit reset code. It expires in 10 minutes."
      );
    },
    onError: error => setMessage(error.message),
  });
  const verifyPasswordReset = trpc.auth.verifyPasswordReset.useMutation({
    onSuccess: () => {
      setAccessMode("email-sign-in");
      setPasswordResetCode("");
      setPasswordConfirmation("");
      setResetCodeSent(false);
      setFailedPasswordAttempts(0);
      setDetails(current => ({ ...current, password: "" }));
      setMessage("Your password has been reset. Sign in with your new password.");
    },
    onError: error => setMessage(error.message),
  });

  const busy =
    emailSignIn.isPending ||
    beginRegistration.isPending ||
    verifyRegistration.isPending ||
    beginPasswordReset.isPending ||
    verifyPasswordReset.isPending;
  const updateDetail = (key: keyof typeof details, value: string) => {
    setDetails(current => ({ ...current, [key]: value }));
    if (key === "email") setFailedPasswordAttempts(0);
    setMessage(null);
  };
  const changeAccessMode = (next: AccessMode) => {
    setAccessMode(next);
    if (next !== "password-reset") {
      setPasswordResetCode("");
      setPasswordConfirmation("");
      setResetCodeSent(false);
      setFailedPasswordAttempts(0);
    }
    setMessage(null);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7faf9] text-[#183b46]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_7%_20%,rgba(214,241,235,0.92),transparent_26%),radial-gradient(circle_at_65%_14%,rgba(236,246,244,0.9),transparent_30%),radial-gradient(circle_at_91%_79%,rgba(246,235,218,0.54),transparent_24%)]" />
      <div className="relative mx-auto flex min-h-screen max-w-[1280px] flex-col px-5 sm:px-8 lg:px-10">
        <header className="flex min-h-[76px] items-center justify-between gap-4 py-3">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-10 w-10 rounded-xl shadow-[0_8px_18px_rgba(40,119,109,0.13)]" />
            <div>
              <p className="text-base font-semibold tracking-[-0.03em] text-[#183b46]">AI Study Buddy</p>
              <p className="text-xs text-[#7c9297]">Learn with a clearer next step</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => document.getElementById("access")?.scrollIntoView({ behavior: "smooth" })}
              className="rounded-full bg-[#183b46] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_rgba(24,59,70,0.16)] transition hover:-translate-y-0.5 hover:bg-[#234e59]"
            >
              Get started
            </button>
            <button
              type="button"
              onClick={() => document.getElementById("access")?.scrollIntoView({ behavior: "smooth" })}
              aria-label="Open sign-in options"
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-[#dbe8e5] bg-white text-[#315962] transition hover:border-[#9ec8bf] hover:text-[#28776d] sm:inline-flex"
            >
              <UserRound className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="grid flex-1 items-center gap-10 py-10 lg:h-[calc(100vh-76px)] lg:min-h-[660px] lg:grid-cols-[1.16fr_0.84fr] lg:gap-12 lg:overflow-hidden lg:py-8">
          <section className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#cfe0dd] bg-white/85 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#28776d] shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#2d8476]" />
              Your personal learning space
            </div>
            <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-[1.05] tracking-[-0.05em] text-[#183b46] sm:text-5xl lg:text-[58px]">
              Start with a small <span className="text-[#2d8476]">study moment.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#627b80] sm:text-lg">
              Upload material, make sense of it, practice it, and plan your next focused learning step.
            </p>

            <div id="features" className="mt-8 grid gap-3 sm:grid-cols-3">
              {(Object.keys(previewContent) as PreviewMode[]).map(mode => {
                const item = previewContent[mode];
                const ItemIcon = item.icon;
                const active = previewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPreviewMode(mode)}
                    className={`min-h-[142px] rounded-2xl border p-4 text-left shadow-[0_12px_28px_rgba(48,82,79,0.08)] transition duration-200 ${
                      active
                        ? "border-[#9ec8bf] bg-white shadow-[inset_4px_0_0_#2d8476,0_14px_30px_rgba(45,132,118,0.12)]"
                        : "border-white/90 bg-white/75 hover:border-[#b8d8d1] hover:bg-white"
                    }`}
                  >
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${active ? "border-[#d9ece7] bg-[#eff8f5] text-[#28776d]" : "border-[#e3eeeb] bg-[#fbfdfc] text-[#77949a]"}`}>
                      <ItemIcon className="h-5 w-5" />
                    </span>
                    <p className="mt-4 text-sm font-semibold text-[#315962]">{item.label}</p>
                    <p className="mt-1 text-xs leading-5 text-[#71898e]">
                      {mode === "understand" ? "Make it click" : mode === "practice" ? "Test it gently" : "Keep moving"}
                    </p>
                  </button>
                );
              })}
            </div>

            <div id="how-it-works" className="mt-5 rounded-[24px] border border-white/90 bg-white/90 p-5 shadow-[0_18px_42px_rgba(48,82,79,0.1)] backdrop-blur sm:p-6">
              <div className="flex items-start justify-between gap-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#2d8476]">{preview.label}</p>
                  <h2 className="mt-2 text-xl font-semibold tracking-[-0.035em] text-[#183b46] sm:text-2xl">{preview.title}</h2>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#183b46] text-white shadow-lg shadow-[#183b46]/20">
                  <PreviewIcon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#607a7f]">{preview.summary}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {preview.bullets.map(item => (
                  <span key={item} className="inline-flex items-center gap-1.5 rounded-full bg-[#edf6f3] px-3 py-1.5 text-xs font-medium text-[#315962]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#28776d]" />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section id="access" className="w-full lg:justify-self-end lg:max-w-md">
            <div className="rounded-[28px] border border-white/90 bg-white/95 p-6 shadow-[0_24px_60px_rgba(34,70,69,0.15)] backdrop-blur sm:p-7">
              <p className="text-center text-xs font-bold uppercase tracking-[0.18em] text-[#28776d]">Your workspace is ready</p>
              <h2 className="mt-3 text-center text-2xl font-semibold tracking-[-0.04em] text-[#183b46] sm:text-[28px]">
                {accessMode === "verify-email"
                  ? "Verify your email."
                  : accessMode === "password-reset"
                    ? "Reset your password."
                    : "Begin your study session."}
              </h2>
              <p className="mt-2 text-center text-sm leading-6 text-[#71898e]">
                {accessMode === "verify-email"
                  ? `Enter the code sent to ${details.email || "your email address"}.`
                  : accessMode === "password-reset"
                    ? resetCodeSent
                      ? `Enter the reset code sent to ${details.email || "your email address"}, then choose a new password.`
                      : "Enter your email to receive a secure password-reset code."
                  : "Choose Google, sign in with email, or create an account right here."}
              </p>

              {message ? (
                <p className="mt-5 rounded-xl bg-[#edf5f3] px-4 py-3 text-sm leading-5 text-[#315962]" role="status">
                  {message}
                </p>
              ) : null}

              {accessMode !== "verify-email" ? (
                <>
                  <Button
                    onClick={startDirectGoogleLogin}
                    size="lg"
                    className="mt-6 h-12 w-full rounded-xl border border-[#dbe8e5] bg-white text-[#315962] shadow-sm hover:border-[#9ec8bf] hover:bg-[#fbfdfc]"
                  >
                    <span className="mr-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#4285f4]">G</span>
                    Continue with Google
                  </Button>

                  <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.14em] text-[#a0afb1]">
                    <span className="h-px flex-1 bg-[#e1eae8]" />
                    Or with email
                    <span className="h-px flex-1 bg-[#e1eae8]" />
                  </div>

                  <div className="grid grid-cols-2 rounded-xl border border-[#dfeae7] bg-[#eff5f3] p-1">
                    <button
                      type="button"
                      onClick={() => changeAccessMode("email-sign-in")}
                      className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                        accessMode === "email-sign-in" ? "bg-white text-[#183b46] shadow-sm" : "text-[#759096]"
                      }`}
                    >
                      Continue with email
                    </button>
                    <button
                      type="button"
                      onClick={() => changeAccessMode("create-account")}
                      className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                        accessMode === "create-account" ? "bg-white text-[#183b46] shadow-sm" : "text-[#759096]"
                      }`}
                    >
                      Create account
                    </button>
                  </div>
                </>
              ) : null}

              {!emailAuthReady && accessMode !== "verify-email" ? (
                <p className="mt-5 rounded-xl bg-[#fff8eb] px-4 py-3 text-sm leading-5 text-[#8a692e]">
                  Email access is being prepared. You can continue with Google for now.
                </p>
              ) : null}

              {emailAuthReady && accessMode === "email-sign-in" ? (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={event => {
                    event.preventDefault();
                    emailSignIn.mutate({ email: details.email, password: details.password });
                  }}
                >
                  <Field label="Email address" htmlFor="email-sign-in-email">
                    <Input id="email-sign-in-email" type="email" autoComplete="email" required value={details.email} onChange={event => updateDetail("email", event.target.value)} />
                  </Field>
                  <Field label="Password" htmlFor="email-sign-in-password">
                    <PasswordField id="email-sign-in-password" autoComplete="current-password" value={details.password} onChange={value => updateDetail("password", value)} />
                  </Field>
                  <Button type="submit" size="lg" disabled={busy} className="h-12 w-full rounded-xl bg-[#183b46] text-white shadow-lg shadow-[#183b46]/20 hover:bg-[#234e59]">
                    {emailSignIn.isPending ? <LoadingLabel text="Signing in" /> : <>Sign in <ArrowRight className="ml-2 h-4 w-4" /></>}
                  </Button>
                  {shouldOfferPasswordReset(failedPasswordAttempts) ? (
                    <button
                      type="button"
                      onClick={() => changeAccessMode("password-reset")}
                      className="block w-full text-center text-sm font-semibold text-[#28776d] underline decoration-[#9ec8bf] underline-offset-4 transition hover:text-[#183b46]"
                    >
                      Forgot your password? Reset it by email
                    </button>
                  ) : null}
                </form>
              ) : null}

              {emailAuthReady && accessMode === "create-account" ? (
                <form
                  className="mt-5 space-y-4"
                  onSubmit={event => {
                    event.preventDefault();
                    beginRegistration.mutate(details);
                  }}
                >
                  <Field label="Display name" htmlFor="create-account-name">
                    <Input id="create-account-name" autoComplete="name" minLength={2} required value={details.name} onChange={event => updateDetail("name", event.target.value)} />
                  </Field>
                  <Field label="Email address" htmlFor="create-account-email">
                    <Input id="create-account-email" type="email" autoComplete="email" required value={details.email} onChange={event => updateDetail("email", event.target.value)} />
                  </Field>
                  <Field label="Password" htmlFor="create-account-password">
                    <PasswordField id="create-account-password" autoComplete="new-password" value={details.password} onChange={value => updateDetail("password", value)} showStrength />
                  </Field>
                  <Button type="submit" size="lg" disabled={busy} className="h-12 w-full rounded-xl bg-[#183b46] text-white shadow-lg shadow-[#183b46]/20 hover:bg-[#234e59]">
                    {beginRegistration.isPending ? <LoadingLabel text="Sending code" /> : <>Create account <ArrowRight className="ml-2 h-4 w-4" /></>}
                  </Button>
                  <p className="text-center text-xs leading-5 text-[#789096]">We verify your email only once before creating your account.</p>
                </form>
              ) : null}

              {accessMode === "verify-email" ? (
                <form
                  className="mt-6 space-y-4"
                  onSubmit={event => {
                    event.preventDefault();
                    verifyRegistration.mutate({ email: details.email, otp: verificationCode });
                  }}
                >
                  <Field label="6-digit verification code" htmlFor="email-verification-code">
                    <Input
                      id="email-verification-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={verificationCode}
                      onChange={event => {
                        setVerificationCode(event.target.value.replace(/\D/g, ""));
                        setMessage(null);
                      }}
                      className="h-12 text-center text-lg tracking-[0.45em]"
                    />
                  </Field>
                  <Button type="submit" size="lg" disabled={busy || verificationCode.length !== 6} className="h-12 w-full rounded-xl bg-[#183b46] text-white shadow-lg shadow-[#183b46]/20 hover:bg-[#234e59]">
                    {verifyRegistration.isPending ? <LoadingLabel text="Verifying" /> : <>Verify and continue <KeyRound className="ml-2 h-4 w-4" /></>}
                  </Button>
                  <button type="button" disabled={busy} onClick={() => beginRegistration.mutate(details)} className="block w-full text-center text-sm font-medium text-[#28776d] disabled:opacity-50">
                    Resend code
                  </button>
                  <button type="button" onClick={() => changeAccessMode("create-account")} className="flex w-full items-center justify-center gap-1 text-sm text-[#71898e] hover:text-[#183b46]">
                    <ChevronLeft className="h-3.5 w-3.5" /> Back to account details
                  </button>
                </form>
              ) : null}

              {emailAuthReady && accessMode === "password-reset" ? (
                <form
                  className="mt-6 space-y-4"
                  onSubmit={event => {
                    event.preventDefault();
                    if (!resetCodeSent) {
                      beginPasswordReset.mutate({ email: details.email });
                      return;
                    }
                    if (details.password !== passwordConfirmation) {
                      setMessage("Your new passwords do not match.");
                      return;
                    }
                    verifyPasswordReset.mutate({
                      email: details.email,
                      otp: passwordResetCode,
                      password: details.password,
                    });
                  }}
                >
                  <Field label="Email address" htmlFor="password-reset-email">
                    <Input id="password-reset-email" type="email" autoComplete="email" required value={details.email} onChange={event => updateDetail("email", event.target.value)} />
                  </Field>
                  {resetCodeSent ? (
                    <>
                      <Field label="6-digit reset code" htmlFor="password-reset-code">
                        <Input id="password-reset-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={passwordResetCode} onChange={event => { setPasswordResetCode(event.target.value.replace(/\D/g, "")); setMessage(null); }} className="h-12 text-center text-lg tracking-[0.45em]" />
                      </Field>
                      <Field label="New password" htmlFor="password-reset-password">
                        <PasswordField id="password-reset-password" autoComplete="new-password" value={details.password} onChange={value => updateDetail("password", value)} showStrength />
                      </Field>
                      <Field label="Confirm new password" htmlFor="password-reset-confirmation">
                        <PasswordField id="password-reset-confirmation" autoComplete="new-password" value={passwordConfirmation} onChange={value => { setPasswordConfirmation(value); setMessage(null); }} />
                      </Field>
                    </>
                  ) : null}
                  <Button type="submit" size="lg" disabled={busy || (resetCodeSent && passwordResetCode.length !== 6)} className="h-12 w-full rounded-xl bg-[#183b46] text-white shadow-lg shadow-[#183b46]/20 hover:bg-[#234e59]">
                    {beginPasswordReset.isPending || verifyPasswordReset.isPending ? <LoadingLabel text={resetCodeSent ? "Resetting password" : "Sending reset code"} /> : resetCodeSent ? <>Reset password <KeyRound className="ml-2 h-4 w-4" /></> : <>Send reset code <Mail className="ml-2 h-4 w-4" /></>}
                  </Button>
                  {resetCodeSent ? (
                    <button type="button" disabled={busy} onClick={() => beginPasswordReset.mutate({ email: details.email })} className="block w-full text-center text-sm font-medium text-[#28776d] disabled:opacity-50">
                      Resend reset code
                    </button>
                  ) : null}
                  <button type="button" onClick={() => changeAccessMode("email-sign-in")} className="flex w-full items-center justify-center gap-1 text-sm text-[#71898e] hover:text-[#183b46]">
                    <ChevronLeft className="h-3.5 w-3.5" /> Back to sign in
                  </button>
                </form>
              ) : null}

              <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs leading-5 text-[#879a9d]">
                <Mail className="h-3.5 w-3.5" /> Your study materials stay private to your account.
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 text-left">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function PasswordField({
  id,
  autoComplete,
  value,
  onChange,
  showStrength = false,
}: {
  id: string;
  autoComplete: "current-password" | "new-password";
  value: string;
  onChange: (value: string) => void;
  showStrength?: boolean;
}) {
  const [isVisible, setIsVisible] = useState(false);
  const strength = getPasswordStrength(value);
  const strengthDescriptionId = `${id}-strength-description`;

  return (
    <div className="space-y-2">
      <div className="relative">
        <Input
          id={id}
          type={isVisible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={8}
          required
          value={value}
          onChange={event => onChange(event.target.value)}
          aria-describedby={showStrength ? strengthDescriptionId : undefined}
          className="h-12 pr-12"
        />
        <button
          type="button"
          onClick={() => setIsVisible(current => !current)}
          aria-label={isVisible ? "Hide password" : "Show password"}
          aria-pressed={isVisible}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-[#71898e] transition hover:text-[#183b46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28776d] focus-visible:ring-inset"
        >
          {isVisible ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
        </button>
      </div>
      {showStrength ? (
        <div id={strengthDescriptionId} className="space-y-1.5" aria-live="polite">
          <div className="flex items-center gap-1.5" role="progressbar" aria-label="Password strength" aria-valuemin={0} aria-valuemax={PASSWORD_STRENGTH_MAX_SCORE} aria-valuenow={strength.score} aria-valuetext={strength.label}>
            {Array.from({ length: PASSWORD_STRENGTH_MAX_SCORE }, (_, index) => (
              <span key={index} className={`h-1.5 flex-1 rounded-full ${index < strength.score ? strength.colorClass : "bg-[#e5eeec]"}`} />
            ))}
          </div>
          <p className="text-xs leading-5 text-[#71898e]">
            <span className="font-semibold text-[#315962]">Password strength: {strength.label}.</span>{" "}
            {strength.summary}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function LoadingLabel({ text }: { text: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LoaderCircle className="h-4 w-4 animate-spin" />
      {text}
    </span>
  );
}
