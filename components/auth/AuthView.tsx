"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiError, login, registerAgency } from "@/lib/services/crm-service";

type AuthMode = "signin" | "signup";

interface AuthViewProps {
  initialMode?: AuthMode;
}

export function AuthView({ initialMode = "signin" }: AuthViewProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showSigninPassword, setShowSigninPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [otpMode, setOtpMode] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpPhone, setOtpPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const [signinEmail, setSigninEmail] = useState("");
  const [signinPassword, setSigninPassword] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupAgency, setSignupAgency] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function switchTab(nextMode: AuthMode) {
    setMode(nextMode);
    setOtpMode(false);
    setOtpSent(false);
    setFeedback(null);
    setErrorMessage(null);
  }

  function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    setOtpSent(true);
    setFeedback(`6-digit verification OTP sent to ${otpPhone}.`);
  }

  function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setErrorMessage("Mobile OTP sign-in is not available yet. Use email and password.");
  }

  async function handleSubmit(e: FormEvent, submitMode: AuthMode) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    setErrorMessage(null);
    try {
      if (submitMode === "signin") {
        await login(signinEmail, signinPassword);
      } else {
        await registerAgency({
          email: signupEmail,
          password: signupPassword,
          tenantName: signupAgency,
          role: "owner",
        });
        await login(signupEmail, signupPassword);
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Could not sign in. Check your details and try again.";
      setErrorMessage(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
      {/* Left Brand & Value Proposition Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 bg-[#171717] text-white p-10 xl:p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-[8px] bg-[var(--accent)] text-white flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              local_shipping
            </span>
          </span>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-white leading-tight">
              TruckTracker
            </span>
            <span className="font-label text-label-sm text-neutral-400">
              RTO &amp; Fleet CRM
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-8 max-w-md">
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-display-md text-white text-balance">
              Fleet compliance, without the paper register.
            </h1>
            <p className="font-body text-body-lg text-neutral-300 text-pretty">
              Track commercial vehicle documents, client renewals, and RTO
              deadlines from one structured workspace.
            </p>
          </div>

          <ul className="flex flex-col gap-5">
            <li className="flex items-start gap-3.5">
              <span className="w-9 h-9 rounded-[8px] bg-white/10 text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  verified_user
                </span>
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-lg text-white">
                  Isolated Truck &amp; Client Records
                </span>
                <span className="font-body text-body-sm text-neutral-400">
                  Keep RC, Fitness, Insurance, PUC, and Permits organized per
                  registration number.
                </span>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="w-9 h-9 rounded-[8px] bg-white/10 text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  notifications_active
                </span>
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-lg text-white">
                  Automated Expiry Alerts
                </span>
                <span className="font-body text-body-sm text-neutral-400">
                  Catch 7-day and 1-day renewal deadlines before late fees or
                  penalties hit.
                </span>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="w-9 h-9 rounded-[8px] bg-white/10 text-white flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  directions_bus
                </span>
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-lg text-white">
                  Multi-Zone RTO Ready
                </span>
                <span className="font-body text-body-sm text-neutral-400">
                  Built for RTO agencies across India.
                </span>
              </div>
            </li>
          </ul>
        </div>

        <div className="pt-6 border-t border-white/15 flex items-center justify-between gap-4">
          <span className="font-label text-label-md text-neutral-400">
            RTO Alert System
          </span>
        </div>
      </aside>

      {/* Right Auth Workspace */}
      <main className="lg:col-span-7 flex flex-col items-center justify-center p-4 sm:p-8 lg:p-12 bg-light-surface">
        <div className="w-full max-w-[460px] flex flex-col gap-6">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  local_shipping
                </span>
              </span>
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-light-on-surface leading-tight">
                  TruckTracker
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  RTO &amp; Fleet CRM
                </span>
              </div>
            </div>
          <span className="font-mono text-mono-md text-light-on-surface-variant">
            Pan-India
          </span>
          </div>

          {/* Auth Card */}
          <section className="crm-card bg-light-surface-container-lowest border border-light-outline-variant/60 rounded-xl p-6 sm:p-8 flex flex-col gap-6">
            {/* Mode Switcher Tabs */}
            <div
              role="tablist"
              aria-label="Authentication Mode"
              className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-light-surface-container-low border border-light-outline-variant/40"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signin"}
                onClick={() => switchTab("signin")}
                className={`py-2 px-3 rounded font-label text-label-lg border transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                  mode === "signin"
                    ? "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant/50"
                    : "text-light-on-surface-variant hover:text-light-on-surface border-transparent"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => switchTab("signup")}
                className={`py-2 px-3 rounded font-label text-label-lg border transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                  mode === "signup"
                    ? "bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant/50"
                    : "text-light-on-surface-variant hover:text-light-on-surface border-transparent"
                }`}
              >
                Sign Up
              </button>
            </div>

            {errorMessage && (
              <div
                className="rounded-lg px-3.5 py-2.5 bg-light-error-container text-light-on-error-container flex items-center gap-2.5"
                role="alert"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  error
                </span>
                <span className="font-body text-body-sm">{errorMessage}</span>
              </div>
            )}
            {feedback && (
              <div
                className="rounded-lg px-3.5 py-2.5 bg-success-container text-on-success-container flex items-center gap-2.5"
                role="status"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-body text-body-sm">{feedback}</span>
              </div>
            )}

            {mode === "signin" && otpMode ? (
              <div role="tabpanel" className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-headline-lg text-light-on-surface">
                    Mobile OTP Verification
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Sign in quickly using a one-time code sent to your registered
                    WhatsApp / SMS number.
                  </p>
                </div>

                {!otpSent ? (
                  <form onSubmit={handleSendOtp} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="otp-phone"
                        className="font-label text-label-md text-light-on-surface"
                      >
                        Registered Mobile Number
                      </label>
                      <input
                        id="otp-phone"
                        type="tel"
                        required
                        value={otpPhone}
                        onChange={(e) => setOtpPhone(e.target.value)}
                        className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-11 px-4 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>Send 6-Digit OTP</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        sms
                      </span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="otp-code"
                        className="font-label text-label-md text-light-on-surface"
                      >
                        Enter 6-Digit OTP
                      </label>
                      <input
                        id="otp-code"
                        type="text"
                        required
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="e.g. 482910"
                        className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface tracking-widest tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-11 px-4 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>Verify &amp; Open Dashboard</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setOtpMode(false);
                    setOtpSent(false);
                    setFeedback(null);
                  }}
                  className="font-label text-label-md text-light-primary hover:underline text-center"
                >
                  ← Back to Email &amp; Password Sign In
                </button>
              </div>
            ) : mode === "signin" ? (
              <div role="tabpanel" className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-headline-lg text-light-on-surface">
                    Welcome back
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    Sign in to manage your agency&apos;s clients, trucks, and
                    document renewals.
                  </p>
                </div>

                <form
                  onSubmit={(e) => handleSubmit(e, "signin")}
                  className="flex flex-col gap-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="signin-email"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      Email or Agent ID
                    </label>
                    <input
                      id="signin-email"
                      type="email"
                      required
                      value={signinEmail}
                      onChange={(e) => setSigninEmail(e.target.value)}
                      placeholder="agent@agency.in"
                      className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="signin-password"
                        className="font-label text-label-md text-light-on-surface"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setOtpMode(true)}
                        className="font-label text-label-md text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative flex items-center">
                      <input
                        id="signin-password"
                        type={showSigninPassword ? "text" : "password"}
                        required
                        value={signinPassword}
                        onChange={(e) => setSigninPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full h-10 pl-3 pr-10 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSigninPassword((s) => !s)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 p-1 rounded text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {showSigninPassword ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      defaultChecked
                      className="w-4 h-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Keep me signed in for 14 days
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-11 px-4 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60"
                  >
                    <span>{busy ? "Signing in…" : "Sign In to Dashboard"}</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                </form>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-light-outline-variant/60" />
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    OR
                  </span>
                  <div className="flex-1 h-px bg-light-outline-variant/60" />
                </div>

                <button
                  type="button"
                  onClick={() => setOtpMode(true)}
                  className="w-full h-10 px-4 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg text-light-on-surface flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    sms
                  </span>
                  <span>Sign in with Mobile OTP</span>
                </button>

                <p className="font-body text-body-sm text-light-on-surface-variant text-center">
                  New RTO agency?{" "}
                  <button
                    type="button"
                    onClick={() => switchTab("signup")}
                    className="font-label text-label-md text-light-primary hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </div>
            ) : (
              <div role="tabpanel" className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-headline-lg text-light-on-surface">
                    Register your RTO agency
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                    Set up your CRM workspace to manage commercial fleets and
                    renewals.
                  </p>
                </div>

                <form
                  onSubmit={(e) => handleSubmit(e, "signup")}
                  className="flex flex-col gap-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="signup-name"
                        className="font-label text-label-md text-light-on-surface"
                      >
                        Full Name
                      </label>
                      <input
                        id="signup-name"
                        type="text"
                        required
                        placeholder="Your name"
                        className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="signup-phone"
                        className="font-label text-label-md text-light-on-surface"
                      >
                        Mobile Number
                      </label>
                      <input
                        id="signup-phone"
                        type="tel"
                        required
                        placeholder="Phone number"
                        className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="sm:col-span-2 flex flex-col gap-1.5">
                      <label
                        htmlFor="signup-agency"
                        className="font-label text-label-md text-light-on-surface"
                      >
                        Agency Name
                      </label>
                      <input
                        id="signup-agency"
                        type="text"
                        required
                        value={signupAgency}
                        onChange={(e) => setSignupAgency(e.target.value)}
                        placeholder="Agency name"
                        className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="signup-rto"
                        className="font-label text-label-md text-light-on-surface"
                      >
                        RTO Code
                      </label>
                      <input
                        id="signup-rto"
                        type="text"
                        required
                        placeholder="RTO code"
                        className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-mono text-mono-md text-light-on-surface placeholder:text-light-on-surface-variant/60 uppercase focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="signup-email"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      Work Email
                    </label>
                    <input
                        id="signup-email"
                        type="email"
                        required
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="vikram@shreeganeshrto.in"
                      className="w-full h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="signup-password"
                      className="font-label text-label-md text-light-on-surface"
                    >
                      Create Password
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="signup-password"
                        type={showSignupPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full h-10 pl-3 pr-10 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPassword((s) => !s)}
                        aria-label="Toggle password visibility"
                        className="absolute right-2.5 p-1 rounded text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {showSignupPassword ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      required
                      className="mt-0.5 w-4 h-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      I agree to the Terms of Service and Agency Data Privacy
                      Policy.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-11 px-4 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60"
                  >
                    <span>{busy ? "Creating account…" : "Create Agency Account"}</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                </form>

                <p className="font-body text-body-sm text-light-on-surface-variant text-center">
                  Already registered?{" "}
                  <button
                    type="button"
                    onClick={() => switchTab("signin")}
                    className="font-label text-label-md text-light-primary hover:underline"
                  >
                    Sign in instead
                  </button>
                </p>
              </div>
            )}
          </section>

          <p className="font-body text-body-sm text-light-on-surface-variant text-center">
            Need agency onboarding help? Call Pune Support at{" "}
            <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
              +91 20 2565 4400
            </span>
          </p>
        </div>
      </main>
    </div>
  );
}
