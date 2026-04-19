import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { api } from "../../api";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { hasAuthToken, setAuthSession } from "../../auth";
import { AuthLanguageSelector } from "../auth/AuthLanguageSelector";

export function LoginScreen() {
  type LoginMode = "password" | "code";
  type CodeTargetMode = "email" | "phone";

  const navigate = useNavigate();
  const location = useLocation();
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
  const redirectTarget =
    typeof location.state?.from === "string" && location.state.from.length > 0
      ? location.state.from
      : "/profile";

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  if (hasAuthToken()) {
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

    try {
      setIsSendingCode(true);
      setEmailError("");
      setPhoneError("");
      setSendCodeError("");
      await api.sendLoginCode(
        codeTargetMode === "email"
          ? { type: "email", email: trimmedTarget }
          : { type: "phone", phone: trimmedTarget },
      );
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

    let hasError = false;

    if (loginMode === "password") {
      const trimmedEmail = email.trim();

      if (!trimmedEmail) {
        setEmailError(t("emailRequired"));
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
      setSubmitError(error instanceof Error && error.message ? error.message : t("loginFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-50 px-4 py-8 sm:px-6">
      <div className="w-full max-w-[440px] rounded-3xl border border-black/5 bg-white p-8 shadow-[0_10px_30px_rgba(15,23,42,0.04)] sm:p-10">
        <div className="flex items-start justify-end">
          <div className="w-[132px]">
            <AuthLanguageSelector />
          </div>
        </div>

        <div className="mt-8 text-center">
          <p className="text-[34px] font-semibold tracking-[-0.04em] text-stone-950 sm:text-4xl">Closet+</p>
          <p className="mt-3 text-sm font-medium text-stone-500">{t("loginSubtitle")}</p>
          <p className="mt-1 text-sm leading-6 text-stone-400">{t("loginPrompt")}</p>
        </div>

        <form className="mt-8 grid gap-5" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => {
                setLoginMode("password");
                setSubmitError("");
                setSendCodeError("");
                setSendCodeSuccess("");
              }}
              className={`h-11 rounded-xl px-4 text-sm font-medium transition ${
                loginMode === "password"
                  ? "bg-white text-stone-950 shadow-sm"
                  : "bg-transparent text-stone-500 hover:text-stone-700"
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
              className={`h-11 rounded-xl px-4 text-sm font-medium transition ${
                loginMode === "code"
                  ? "bg-white text-stone-950 shadow-sm"
                  : "bg-transparent text-stone-500 hover:text-stone-700"
              }`}
            >
              {t("auth.codeLogin")}
            </button>
          </div>

          {loginMode === "password" ? (
            <>
              <label className="grid gap-2">
                <span className="text-sm font-medium text-stone-700">{t("auth.email")}</span>
                <input
                  aria-label={t("auth.email")}
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) setEmailError("");
                  }}
                  placeholder="you@example.com"
                  className="h-14 rounded-2xl border border-black/8 bg-stone-50 px-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#9fb6a7] focus:bg-white focus:ring-4 focus:ring-[#edf3ef]"
                />
                {emailError ? <span className="text-sm text-red-500">{emailError}</span> : null}
              </label>

              <label className="grid gap-2">
                <span className="text-sm font-medium text-stone-700">{t("auth.password")}</span>
                <input
                  aria-label={t("auth.password")}
                  type="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError("");
                  }}
                  placeholder="••••••••"
                  className="h-14 rounded-2xl border border-black/8 bg-stone-50 px-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#9fb6a7] focus:bg-white focus:ring-4 focus:ring-[#edf3ef]"
                />
                {passwordError ? <span className="text-sm text-red-500">{passwordError}</span> : null}
              </label>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setCodeTargetMode("email");
                    clearCodeStatus();
                  }}
                  className={`h-11 rounded-xl px-4 text-sm font-medium transition ${
                    codeTargetMode === "email"
                      ? "bg-white text-stone-950 shadow-sm"
                      : "bg-transparent text-stone-500 hover:text-stone-700"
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
                  className={`h-11 rounded-xl px-4 text-sm font-medium transition ${
                    codeTargetMode === "phone"
                      ? "bg-white text-stone-950 shadow-sm"
                      : "bg-transparent text-stone-500 hover:text-stone-700"
                  }`}
                >
                  {t("auth.phoneLogin")}
                </button>
              </div>

              <p className="text-sm leading-6 text-stone-500">{t("auth.codeLoginHint")}</p>

              <label className="grid gap-2">
                <span className="text-sm font-medium text-stone-700">
                  {codeTargetMode === "email" ? t("auth.email") : t("auth.phone")}
                </span>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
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
                    className="h-14 rounded-2xl border border-black/8 bg-stone-50 px-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#9fb6a7] focus:bg-white focus:ring-4 focus:ring-[#edf3ef]"
                  />
                  <button
                    type="button"
                    disabled={isSendingCode || countdown > 0}
                    onClick={handleSendCode}
                    className="h-14 rounded-2xl border border-black/8 bg-white px-4 text-sm font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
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

              <label className="grid gap-2">
                <span className="text-sm font-medium text-stone-700">{t("auth.verificationCode")}</span>
                <input
                  aria-label={t("auth.verificationCode")}
                  value={verificationCode}
                  onChange={(event) => {
                    setVerificationCode(event.target.value);
                    if (verificationCodeError) setVerificationCodeError("");
                  }}
                  className="h-14 rounded-2xl border border-black/8 bg-stone-50 px-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#9fb6a7] focus:bg-white focus:ring-4 focus:ring-[#edf3ef]"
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
            className="mt-1 h-14 rounded-2xl bg-[#a8c4b0] px-4 text-sm font-semibold text-stone-950 transition hover:bg-[#9bb8a4] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? t("loading") : t("signIn")}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-stone-500">
          {t("noAccount")}{" "}
          <Link to="/register" className="font-semibold text-stone-900 underline-offset-4 transition hover:underline">
            {t("auth.register")}
          </Link>
        </div>
      </div>
    </div>
  );
}
