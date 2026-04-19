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
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-6 sm:px-6 lg:px-8">
      <div className="w-full max-w-[1080px] rounded-[40px] border border-black/5 bg-white px-6 py-7 shadow-[0_18px_50px_rgba(15,23,42,0.06)] sm:px-10 sm:py-10 lg:px-16 lg:py-14">
        <div className="flex justify-end">
          <AuthLanguageSelector />
        </div>

        <div className="mx-auto mt-10 max-w-3xl text-center sm:mt-14">
          <p className="text-[52px] font-bold tracking-[-0.05em] text-stone-950 sm:text-[72px]">Closet+</p>
          <p className="mt-4 text-[28px] font-medium text-slate-500 sm:text-[34px]">{t("loginSubtitle")}</p>
          <p className="mt-3 text-lg text-slate-400 sm:text-[22px]">{t("loginPrompt")}</p>
        </div>

        <form className="mx-auto mt-10 grid max-w-[880px] gap-6 sm:mt-12" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-0 rounded-[28px] bg-stone-100 p-1.5 shadow-inner shadow-stone-200/60">
            <button
              type="button"
              onClick={() => {
                setLoginMode("password");
                setSubmitError("");
                setSendCodeError("");
                setSendCodeSuccess("");
              }}
              className={`rounded-[24px] px-4 py-4 text-lg font-semibold transition ${
                loginMode === "password"
                  ? "bg-white text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.08)]"
                  : "text-slate-500"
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
              className={`rounded-[24px] px-4 py-4 text-lg font-semibold transition ${
                loginMode === "code"
                  ? "bg-white text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.08)]"
                  : "text-slate-500"
              }`}
            >
              {t("auth.codeLogin")}
            </button>
          </div>

          {loginMode === "password" ? (
            <>
              <label className="grid gap-3">
                <span className="text-xl font-semibold text-slate-700">{t("auth.email")}</span>
                <input
                  aria-label={t("auth.email")}
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (emailError) setEmailError("");
                  }}
                  placeholder="you@example.com"
                  className="h-20 rounded-[28px] border border-stone-200 bg-stone-50 px-8 text-[20px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
                />
                {emailError ? <span className="text-sm text-red-500">{emailError}</span> : null}
              </label>

              <label className="grid gap-3">
                <span className="text-xl font-semibold text-slate-700">{t("auth.password")}</span>
                <input
                  aria-label={t("auth.password")}
                  type="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (passwordError) setPasswordError("");
                  }}
                  placeholder="••••••••"
                  className="h-20 rounded-[28px] border border-stone-200 bg-stone-50 px-8 text-[20px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
                />
                {passwordError ? <span className="text-sm text-red-500">{passwordError}</span> : null}
              </label>
            </>
          ) : (
            <>
              <div className="flex items-center gap-8 px-1">
                <button
                  type="button"
                  onClick={() => {
                    setCodeTargetMode("email");
                    clearCodeStatus();
                  }}
                  className={`flex items-center gap-3 text-xl font-semibold transition ${
                    codeTargetMode === "email"
                      ? "text-slate-900"
                      : "text-slate-400"
                  }`}
                >
                  <span
                    className={`h-8 w-8 rounded-full border-[3px] ${
                      codeTargetMode === "email" ? "border-[#84b56b]" : "border-slate-300"
                    }`}
                  >
                    <span
                      className={`m-auto mt-[5px] block h-4 w-4 rounded-full ${
                        codeTargetMode === "email" ? "bg-[#84b56b]" : "bg-transparent"
                      }`}
                    />
                  </span>
                  {t("auth.emailLogin")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodeTargetMode("phone");
                    clearCodeStatus();
                  }}
                  className={`flex items-center gap-3 text-xl font-semibold transition ${
                    codeTargetMode === "phone"
                      ? "text-slate-900"
                      : "text-slate-400"
                  }`}
                >
                  <span
                    className={`h-8 w-8 rounded-full border-[3px] ${
                      codeTargetMode === "phone" ? "border-[#84b56b]" : "border-slate-300"
                    }`}
                  >
                    <span
                      className={`m-auto mt-[5px] block h-4 w-4 rounded-full ${
                        codeTargetMode === "phone" ? "bg-[#84b56b]" : "bg-transparent"
                      }`}
                    />
                  </span>
                  {t("auth.phoneLogin")}
                </button>
              </div>

              <p className="text-base text-slate-400">{t("auth.codeLoginHint")}</p>

              <label className="grid gap-3">
                <span className="text-xl font-semibold text-slate-700">
                  {codeTargetMode === "email" ? t("auth.email") : t("auth.phone")}
                </span>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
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
                    className="h-20 rounded-[28px] border border-stone-200 bg-stone-50 px-8 text-[20px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
                  />
                  <button
                    type="button"
                    disabled={isSendingCode || countdown > 0}
                    onClick={handleSendCode}
                    className="h-20 rounded-[28px] border border-stone-200 bg-white px-6 text-base font-semibold text-slate-900 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-60"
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

              <label className="grid gap-3">
                <span className="text-xl font-semibold text-slate-700">{t("auth.verificationCode")}</span>
                <input
                  aria-label={t("auth.verificationCode")}
                  value={verificationCode}
                  onChange={(event) => {
                    setVerificationCode(event.target.value);
                    if (verificationCodeError) setVerificationCodeError("");
                  }}
                  className="h-20 rounded-[28px] border border-stone-200 bg-stone-50 px-8 text-[20px] text-slate-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
                />
                {verificationCodeError ? <span className="text-sm text-red-500">{verificationCodeError}</span> : null}
              </label>
            </>
          )}

          {submitError ? (
            <div className="rounded-[24px] border border-red-100 bg-red-50 px-5 py-4 text-sm text-red-600">
              {submitError}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 h-20 rounded-[28px] bg-[#98c77d] px-4 text-[22px] font-semibold text-white transition hover:bg-[#8fbe74] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? t("loading") : t("signIn")}
          </button>
        </form>

        <div className="mt-10 text-center text-lg text-slate-500 sm:text-[20px]">
          {t("noAccount")}{" "}
          <Link to="/register" className="font-semibold text-[#84b56b] underline-offset-4 hover:underline">
            {t("auth.register")}
          </Link>
        </div>
      </div>
    </div>
  );
}
