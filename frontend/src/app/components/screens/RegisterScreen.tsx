import { useNavigate } from "react-router";
import { useState } from "react";
import { api } from "../../api";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

export function RegisterScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { setProfile } = useAppData();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  return (
    <div className="min-h-screen bg-[#f7f4ef] px-4 py-8">
      <div className="mx-auto max-w-[440px] rounded-[28px] bg-white p-6 shadow-[0_16px_40px_rgba(43,37,28,0.08)]">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("registerTitle")}</h1>
        <div className="mt-6 grid gap-4">
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("username")}</span>
            <input value={username} onChange={(event) => setUsername(event.target.value)} className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm outline-none" />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("email")}</span>
            <input value={email} onChange={(event) => setEmail(event.target.value)} className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm outline-none" />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("password")}</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm outline-none" />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("confirmPassword")}</span>
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm outline-none" />
          </label>
        </div>
        <button
          type="button"
          onClick={async () => {
            if (password !== confirmPassword) return;
            const user = await api.register({ username, email, password });
            setProfile((current => ({ ...current, ...user })) as never);
            navigate("/");
          }}
          className="mt-6 w-full rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900"
        >
          {t("createAccount")}
        </button>
        <div className="mt-4 text-center text-sm text-stone-500">
          {t("haveAccount")}{" "}
          <button type="button" onClick={() => navigate("/login")} className="font-semibold text-stone-900">
            {t("login")}
          </button>
        </div>
      </div>
    </div>
  );
}
