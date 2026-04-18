import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { api } from "../../api";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { hasAuthToken, setAuthSession } from "../../auth";
import { AuthLanguageSelector } from "../auth/AuthLanguageSelector";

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
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  if (hasAuthToken()) {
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

    try {
      setIsSendingCode(true);
      setTargetError("");
      setSendCodeError("");
      await api.sendRegisterCode(
        registerMode === "email"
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

    const trimmedTarget = targetValue.trim();
    const trimmedCode = verificationCode.trim();
    let hasError = false;

    if (!trimmedTarget) {
      setTargetError(registerMode === "email" ? t("emailRequired") : t("auth.phoneRequired"));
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
      setSubmitError(error instanceof Error && error.message ? error.message : t("registerFailed"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f1ea] px-4 py-8">
      <div className="w-full max-w-[420px] rounded-[28px] border border-stone-200/80 bg-white p-7 shadow-[0_20px_60px_rgba(43,37,28,0.10)]">
        <div className="flex justify-end">
          <AuthLanguageSelector />
        </div>

        <div className="text-center">
          <p className="text-[32px] font-semibold tracking-[-0.04em] text-stone-900">Closet+</p>
          <p className="mt-2 text-sm text-stone-500">{t("registerSubtitle")}</p>
        </div>

        <form className="mt-8 grid gap-4" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setRegisterMode("email");
                clearTargetStatus();
              }}
              className={`rounded-[8px] border px-4 py-3 text-sm font-semibold ${
                registerMode === "email"
                  ? "border-[#a9c8b5] bg-[#eef4ef] text-stone-900"
                  : "border-stone-200 bg-[#fcfbf8] text-stone-700"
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
              className={`rounded-[8px] border px-4 py-3 text-sm font-semibold ${
                registerMode === "phone"
                  ? "border-[#a9c8b5] bg-[#eef4ef] text-stone-900"
                  : "border-stone-200 bg-[#fcfbf8] text-stone-700"
              }`}
            >
              {t("auth.phoneRegister")}
            </button>
          </div>

          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">
              {registerMode === "email" ? t("auth.email") : t("auth.phone")}
            </span>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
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
                className="rounded-[8px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
              />
              <button
                type="button"
                disabled={isSendingCode || countdown > 0}
                onClick={handleSendCode}
                className="rounded-[8px] border border-stone-200 bg-white px-4 py-3 text-sm font-semibold text-stone-900 disabled:cursor-not-allowed disabled:opacity-60"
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

          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("auth.verificationCode")}</span>
            <input
              aria-label={t("auth.verificationCode")}
              value={verificationCode}
              onChange={(event) => {
                setVerificationCode(event.target.value);
                if (verificationCodeError) setVerificationCodeError("");
              }}
              className="rounded-[8px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
            />
            {verificationCodeError ? <span className="text-sm text-red-500">{verificationCodeError}</span> : null}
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
              className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
            />
            {passwordError ? <span className="text-sm text-red-500">{passwordError}</span> : null}
          </label>

          {submitError ? (
            <div className="rounded-[8px] border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
              {submitError}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 rounded-[8px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900 transition hover:bg-[#9fc1b0] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? t("loading") : t("createAccount")}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-stone-500">
          {t("haveAccount")}{" "}
          <Link
            to="/login"
            state={location.state}
            className="font-semibold text-stone-900 underline-offset-4 hover:underline"
          >
            {t("auth.login")}
          </Link>
        </div>
      </div>
    </div>
  );
}
