import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { api } from "../../api";
import { isValidEmail, normalizeJapaneseMobile } from "../../auth-validation";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { clearAuthSession, hasAuthSession, setAuthSession } from "../../auth";
import { AuthLanguageSelector } from "../auth/AuthLanguageSelector";

/** Renders password and verification-code login flows. */
export function LoginScreen() {
  type LoginMode = "password" | "code";
  type CodeTargetMode = "email" | "phone";

  const navigate = useNavigate();
  const { t } = useI18n();
  const { reloadBootstrap } = useAppData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginMode, setLoginMode] = useState<LoginMode>("password");
  const [codeTargetMode, setCodeTargetMode] = useState<CodeTargetMode>("email");
  const [phone, setPhone] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [verificationCodeError, setVerificationCodeError] = useState("");
  const [sendCodeError, setSendCodeError] = useState("");
  const [sendCodeSuccess, setSendCodeSuccess] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const redirectTarget = "/profile";

  useEffect(() => {
    // The resend timer only runs while a code cooldown is active.
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  if (hasAuthSession() && !isSubmitting) {
    return <Navigate to={redirectTarget} replace />;
  }

  const codeTargetValue = codeTargetMode === "email" ? email : phone;

  function clearCodeStatus() {
    setEmailError("");
    setPhoneError("");
    setVerificationCodeError("");
    setSendCodeError("");
    setSendCodeSuccess("");
    setCountdown(0);
  }

  async function handleSendCode() {
    const trimmedTarget = codeTargetValue.trim();

    if (!trimmedTarget) {
      if (codeTargetMode === "email") {
        setEmailError(t("emailRequired"));
      } else {
        setPhoneError(t("auth.phoneRequired"));
      }
      setSendCodeError("");
      setSendCodeSuccess("");
      return;
    }

    if (codeTargetMode === "email" ? !isValidEmail(trimmedTarget) : !normalizeJapaneseMobile(trimmedTarget)) {
      if (codeTargetMode === "email") setEmailError(t("auth.emailInvalid"));
      else setPhoneError(t("auth.phoneInvalid"));
      return;
    }

    try {
      setIsSendingCode(true);
      setEmailError("");
      setPhoneError("");
      setSendCodeError("");
      const response = await api.sendLoginCode(
        codeTargetMode === "email"
          ? { type: "email", email: trimmedTarget }
          : { type: "phone", phone: trimmedTarget },
      );
      setCountdown(60);
      if (response.delivery === "mock" && response.mockCode) {
        setVerificationCode(response.mockCode);
        setSendCodeSuccess(t("auth.mockCodeReady", { code: response.mockCode }));
      } else {
        setSendCodeSuccess(t("auth.codeSent"));
      }
    } catch (error) {
      setSendCodeSuccess("");
      setSendCodeError(error instanceof Error && error.message ? error.message : t("auth.sendCodeFailed"));
    } finally {
      setIsSendingCode(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    let hasError = false;

    if (loginMode === "password") {
      const trimmedEmail = email.trim();

      if (!trimmedEmail) {
        setEmailError(t("emailRequired"));
        hasError = true;
      } else if (!isValidEmail(trimmedEmail)) {
        setEmailError(t("auth.emailInvalid"));
        hasError = true;
      } else {
        setEmailError("");
      }

      if (!password.trim()) {
        setPasswordError(t("passwordRequired"));
        hasError = true;
      } else {
        setPasswordError("");
      }
    } else {
      const trimmedTarget = codeTargetValue.trim();
      const trimmedCode = verificationCode.trim();

      if (!trimmedTarget) {
        if (codeTargetMode === "email") {
          setEmailError(t("emailRequired"));
        } else {
          setPhoneError(t("auth.phoneRequired"));
        }
        hasError = true;
      } else if (codeTargetMode === "email" ? !isValidEmail(trimmedTarget) : !normalizeJapaneseMobile(trimmedTarget)) {
        if (codeTargetMode === "email") setEmailError(t("auth.emailInvalid"));
        else setPhoneError(t("auth.phoneInvalid"));
        hasError = true;
      } else {
        setEmailError("");
        setPhoneError("");
      }

      if (!trimmedCode) {
        setVerificationCodeError(t("auth.codeRequired"));
        hasError = true;
      } else {
        setVerificationCodeError("");
      }
    }

    if (hasError) {
      setSubmitError("");
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitError("");
      const response =
        loginMode === "password"
          ? await api.login({
              email: email.trim(),
              password,
            })
          : await api.loginWithCode(
              codeTargetMode === "email"
                ? {
                    type: "email",
                    email: email.trim(),
                    code: verificationCode.trim(),
                  }
                : {
                    type: "phone",
                    phone: phone.trim(),
                    code: verificationCode.trim(),
                  },
            );

      setAuthSession(response.token, response.email);
      await reloadBootstrap();
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      clearAuthSession();
      await reloadBootstrap();
      setSubmitError(error instanceof Error && error.message ? error.message : t("loginFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-8 sm:px-6">
      <div className="w-full max-w-[560px] rounded-[32px] border border-black/5 bg-white px-5 py-6 shadow-[0_16px_40px_rgba(15,23,42,0.06)] sm:px-8 sm:py-8">
        <div className="flex items-start justify-end">
          <AuthLanguageSelector />
        </div>

        <div className="mx-auto mt-6 text-center sm:mt-8">
          <p className="text-[46px] font-bold tracking-[-0.05em] text-stone-950 sm:text-[56px]">Closet+</p>
          <p className="mt-3 text-xl font-medium text-slate-500 sm:text-2xl">{t("loginSubtitle")}</p>
          <p className="mt-3 text-sm text-slate-400 sm:text-base">{t("loginPrompt")}</p>
        </div>

        <form className="mx-auto mt-8 grid gap-5 sm:mt-10 sm:gap-6" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => {
                setLoginMode("password");
                setSubmitError("");
                setSendCodeError("");
                setSendCodeSuccess("");
              }}
              className={`h-11 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition sm:h-12 sm:text-base ${
                loginMode === "password"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t("auth.passwordLogin")}
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode("code");
                clearCodeStatus();
                setSubmitError("");
              }}
              className={`h-11 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition sm:h-12 sm:text-base ${
                loginMode === "code"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t("auth.codeLogin")}
            </button>
          </div>

          {loginMode === "password" ? (
            <>
              <label className="grid gap-2.5">
                <span className="text-sm font-medium text-slate-700">{t("auth.email")}</span>
                <input
                  aria-label={t("auth.email")}
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) setEmailError("");
                  }}
                  placeholder="you@example.com"
                  className="h-12 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de] sm:h-14 sm:px-5 sm:text-base"
                />
                {emailError ? <span className="text-sm text-red-500">{emailError}</span> : null}
              </label>

              <label className="grid gap-2.5">
                <span className="text-sm font-medium text-slate-700">{t("auth.password")}</span>
                <input
                  aria-label={t("auth.password")}
                  type="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError("");
                  }}
                  placeholder="••••••••"
                  className="h-12 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de] sm:h-14 sm:px-5 sm:text-base"
                />
                {passwordError ? <span className="text-sm text-red-500">{passwordError}</span> : null}
              </label>
            </>
          ) : (
            <>
              <div className="inline-flex w-fit items-center gap-1 rounded-xl bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setCodeTargetMode("email");
                    clearCodeStatus();
                  }}
                  className={`h-9 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition ${
                    codeTargetMode === "email"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {t("auth.emailLogin")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodeTargetMode("phone");
                    clearCodeStatus();
                  }}
                  className={`h-9 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition ${
                    codeTargetMode === "phone"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {t("auth.phoneLogin")}
                </button>
              </div>

              <p className="text-sm text-slate-400">{t("auth.codeLoginHint")}</p>

              <label className="grid gap-2.5">
                <span className="text-sm font-medium text-slate-700">
                  {codeTargetMode === "email" ? t("auth.email") : t("auth.phone")}
                </span>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_132px]">
                  <input
                    aria-label={codeTargetMode === "email" ? t("auth.email") : t("auth.phone")}
                    type={codeTargetMode === "email" ? "email" : "tel"}
                    value={codeTargetMode === "email" ? email : phone}
                    onChange={(event) => {
                      if (codeTargetMode === "email") {
                        setEmail(event.target.value);
                        if (emailError) setEmailError("");
                      } else {
                        setPhone(event.target.value);
                        if (phoneError) setPhoneError("");
                      }
                      if (sendCodeError) setSendCodeError("");
                      if (sendCodeSuccess) setSendCodeSuccess("");
                    }}
                    className="h-12 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de] sm:h-14 sm:px-5 sm:text-base"
                  />
                  <button
                    type="button"
                    disabled={isSendingCode || countdown > 0}
                    onClick={handleSendCode}
                    className="h-12 rounded-2xl border border-stone-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60 sm:h-14 sm:px-5"
                  >
                    {countdown > 0 ? t("auth.resendIn", { seconds: countdown }) : t("auth.sendCode")}
                  </button>
                </div>
                {codeTargetMode === "email" && emailError ? <span className="text-sm text-red-500">{emailError}</span> : null}
                {codeTargetMode === "phone" && phoneError ? <span className="text-sm text-red-500">{phoneError}</span> : null}
                {sendCodeError ? <span className="text-sm text-red-500">{sendCodeError}</span> : null}
                {sendCodeSuccess ? <span className="text-sm text-green-600">{sendCodeSuccess}</span> : null}
                {codeTargetMode === "phone" ? (
                  <span className="text-xs text-stone-500">{t("auth.phoneMockHint")}</span>
                ) : null}
              </label>

              <label className="grid gap-2.5">
                <span className="text-sm font-medium text-slate-700">{t("auth.verificationCode")}</span>
                <input
                  aria-label={t("auth.verificationCode")}
                  value={verificationCode}
                  onChange={(event) => {
                    setVerificationCode(event.target.value);
                    if (verificationCodeError) setVerificationCodeError("");
                  }}
                  className="h-12 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm text-slate-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de] sm:h-14 sm:px-5 sm:text-base"
                />
                {verificationCodeError ? <span className="text-sm text-red-500">{verificationCodeError}</span> : null}
              </label>
            </>
          )}

          {submitError ? (
            <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
              {submitError}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 h-12 rounded-2xl bg-[#9ac67f] px-4 text-sm font-semibold text-white transition hover:bg-[#8fb975] disabled:cursor-not-allowed disabled:opacity-70 sm:h-14 sm:text-base"
          >
            {isSubmitting ? t("loading") : t("signIn")}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500 sm:mt-8 sm:text-base">
          {t("noAccount")}{" "}
          <Link to="/register" className="font-semibold text-[#84b56b] underline-offset-4 hover:underline">
            {t("auth.register")}
          </Link>
        </div>
      </div>
    </div>
  );
}
