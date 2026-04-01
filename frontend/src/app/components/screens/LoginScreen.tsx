import axios from "axios";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";
import { hasAuthToken, setAuthSession } from "../../auth";

export function LoginScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();
  const { reloadBootstrap, setProfile } = useAppData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const redirectTarget =
    typeof location.state?.from === "string" && location.state.from.length > 0
      ? location.state.from
      : "/profile";

  if (hasAuthToken()) {
    return <Navigate to={redirectTarget} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedEmail = email.trim();
    let hasError = false;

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

    if (hasError) {
      setSubmitError("");
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitError("");

      const response = await axios.post<{
        id: number;
        username: string;
        email: string;
        token: string;
      }>("/api/auth/login", {
        email: trimmedEmail,
        password,
      });

      setAuthSession(response.data.token, response.data.email);
      setProfile((current) => ({
        ...current,
        id: response.data.id,
        username: response.data.username,
        email: response.data.email,
      }));
      await reloadBootstrap();
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        setSubmitError(typeof detail === "string" ? detail : t("loginFailed"));
      } else {
        setSubmitError(t("loginFailed"));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f1ea] px-4 py-8">
      <div className="w-full max-w-[420px] rounded-[28px] border border-stone-200/80 bg-white p-7 shadow-[0_20px_60px_rgba(43,37,28,0.10)]">
        <div className="text-center">
          <p className="text-[32px] font-semibold tracking-[-0.04em] text-stone-900">Closet+</p>
          <p className="mt-2 text-sm text-stone-500">{t("loginSubtitle")}</p>
          <p className="mt-1 text-xs text-stone-400">{t("loginPrompt")}</p>
        </div>

        <form className="mt-8 grid gap-4" onSubmit={handleSubmit}>
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("email")}</span>
            <input
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError("");
              }}
              placeholder="you@example.com"
              className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
            />
            {emailError ? <span className="text-sm text-red-500">{emailError}</span> : null}
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("password")}</span>
            <input
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (passwordError) setPasswordError("");
              }}
              placeholder="••••••••"
              className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm text-stone-900 outline-none transition focus:border-[#9fc1b0] focus:ring-2 focus:ring-[#d7e6de]"
            />
            {passwordError ? <span className="text-sm text-red-500">{passwordError}</span> : null}
          </label>

          {submitError ? (
            <div className="rounded-[18px] border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
              {submitError}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900 transition hover:bg-[#9fc1b0] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? t("loading") : t("signIn")}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-stone-500">
          {t("noAccount")}{" "}
          <Link to="/register" className="font-semibold text-stone-900 underline-offset-4 hover:underline">
            {t("signUp")}
          </Link>
        </div>
      </div>
    </div>
  );
}
