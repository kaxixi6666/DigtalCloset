import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { api } from "../../api";
import { isValidEmail, normalizeJapaneseMobile } from "../../auth-validation";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { clearAuthSession, hasAuthSession, setAuthSession } from "../../auth";
import { AuthLanguageSelector } from "../auth/AuthLanguageSelector";

/** Renders email and phone registration through verification codes. */
export function RegisterScreen() {
  type RegisterMode = "email" | "phone";

  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();
  const { reloadBootstrap } = useAppData();
  const [registerMode, setRegisterMode] = useState<RegisterMode>("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [password, setPassword] = useState("");
  const [targetError, setTargetError] = useState("");
  const [verificationCodeError, setVerificationCodeError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [sendCodeError, setSendCodeError] = useState("");
  const [sendCodeSuccess, setSendCodeSuccess] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const redirectTarget =
    typeof location.state?.from === "string" && location.state.from.length > 0
      ? location.state.from
      : "/profile";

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

  const targetValue = registerMode === "email" ? email : phone;

  function clearTargetStatus() {
    setTargetError("");
    setSendCodeError("");
    setSendCodeSuccess("");
    setCountdown(0);
  }

  async function handleSendCode() {
    const trimmedTarget = targetValue.trim();

    if (!trimmedTarget) {
      setTargetError(registerMode === "email" ? t("emailRequired") : t("auth.phoneRequired"));
      setSendCodeError("");
      setSendCodeSuccess("");
      return;
    }

    if (registerMode === "email" ? !isValidEmail(trimmedTarget) : !normalizeJapaneseMobile(trimmedTarget)) {
      setTargetError(t(registerMode === "email" ? "auth.emailInvalid" : "auth.phoneInvalid"));
      return;
    }

    try {
      setIsSendingCode(true);
      setTargetError("");
      setSendCodeError("");
      const response = await api.sendRegisterCode(
        registerMode === "email"
          ? { type: "email", email: trimmedTarget }
          : { type: "phone", phone: trimmedTarget },
      );
      if (response.delivery === "mock" && response.mockCode) {
        setVerificationCode(response.mockCode);
        setCountdown(60);
        setSendCodeSuccess(t("auth.mockCodeReady", { code: response.mockCode }));
        return;
      }
      if (registerMode === "email" && response.delivery !== "smtp") {
        setSendCodeError(t("auth.emailDeliveryNotConfigured"));
        return;
      }
      setCountdown(60);
      setSendCodeSuccess(t("auth.codeSent"));
    } catch (error) {
      setSendCodeSuccess("");
      setSendCodeError(error instanceof Error && error.message ? error.message : t("auth.sendCodeFailed"));
    } finally {
      setIsSendingCode(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTarget = targetValue.trim();
    const trimmedCode = verificationCode.trim();
    let hasError = false;

    if (!trimmedTarget) {
      setTargetError(registerMode === "email" ? t("emailRequired") : t("auth.phoneRequired"));
      hasError = true;
    } else if (registerMode === "email" ? !isValidEmail(trimmedTarget) : !normalizeJapaneseMobile(trimmedTarget)) {
      setTargetError(t(registerMode === "email" ? "auth.emailInvalid" : "auth.phoneInvalid"));
      hasError = true;
    } else {
      setTargetError("");
    }

    if (!trimmedCode) {
      setVerificationCodeError(t("auth.codeRequired"));
      hasError = true;
    } else {
      setVerificationCodeError("");
    }

    if (!password.trim()) {
      setPasswordError(t("passwordRequired"));
      hasError = true;
    } else {
      setPasswordError("");
    }

    if (hasError) {
      setSendCodeError("");
      setSendCodeSuccess("");
      setSubmitError("");
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitError("");

      const response = await api.registerWithCode(
        registerMode === "email"
          ? {
              type: "email",
              email: trimmedTarget,
              code: trimmedCode,
              password,
            }
          : {
              type: "phone",
              phone: trimmedTarget,
              code: trimmedCode,
              password,
            },
      );

      const loginResponse = await api.login({
        email: response.email,
        password,
      });

      setAuthSession(loginResponse.token, loginResponse.email);
      await reloadBootstrap();
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      clearAuthSession();
      await reloadBootstrap();
      setSubmitError(error instanceof Error && error.message ? error.message : t("registerFailed"));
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
          <p className="mt-3 text-xl font-medium text-slate-500 sm:text-2xl">{t("registerTitle")}</p>
          <p className="mt-3 text-sm text-slate-400 sm:text-base">{t("registerSubtitle")}</p>
        </div>

        <form className="mx-auto mt-8 grid gap-5 sm:mt-10 sm:gap-6" onSubmit={handleSubmit}>
          <div className="inline-flex w-fit items-center gap-1 rounded-xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => {
                setRegisterMode("email");
                clearTargetStatus();
              }}
              className={`h-9 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition ${
                registerMode === "email"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t("auth.emailRegister")}
            </button>
            <button
              type="button"
              onClick={() => {
                setRegisterMode("phone");
                clearTargetStatus();
              }}
              className={`h-9 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition ${
                registerMode === "phone"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t("auth.phoneRegister")}
            </button>
          </div>

          <label className="grid gap-2.5">
            <span className="text-sm font-medium text-slate-700">
              {registerMode === "email" ? t("auth.email") : t("auth.phone")}
            </span>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_132px]">
              <input
                aria-label={registerMode === "email" ? t("auth.email") : t("auth.phone")}
                type={registerMode === "email" ? "email" : "tel"}
                value={targetValue}
                onChange={(event) => {
                  if (registerMode === "email") {
                    setEmail(event.target.value);
                  } else {
                    setPhone(event.target.value);
                  }
                  if (targetError) setTargetError("");
                  if (sendCodeError) setSendCodeError("");
                  if (sendCodeSuccess) setSendCodeSuccess("");
                }}
                className="h-12 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm text-slate-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de] sm:h-14 sm:px-5 sm:text-base"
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
            {targetError ? <span className="text-sm text-red-500">{targetError}</span> : null}
            {sendCodeError ? <span className="text-sm text-red-500">{sendCodeError}</span> : null}
            {sendCodeSuccess ? <span className="text-sm text-green-600">{sendCodeSuccess}</span> : null}
            {registerMode === "phone" ? (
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
              className="h-12 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-sm text-slate-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de] sm:h-14 sm:px-5 sm:text-base"
            />
            {passwordError ? <span className="text-sm text-red-500">{passwordError}</span> : null}
          </label>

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
            {isSubmitting ? t("loading") : t("createAccount")}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500 sm:mt-8 sm:text-base">
          {t("haveAccount")}{" "}
          <Link
            to="/login"
            state={location.state}
            className="font-semibold text-[#84b56b] underline-offset-4 hover:underline"
          >
            {t("auth.login")}
          </Link>
        </div>
      </div>
    </div>
  );
}
