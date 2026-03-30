import { useNavigate } from "react-router";
import { useState } from "react";
import { api } from "../../api";
import { useAppData } from "../../app-data";
import { useI18n } from "../../i18n";

export function LoginScreen() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { setProfile } = useAppData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="min-h-screen bg-[#f7f4ef] px-4 py-8">
      <div className="mx-auto max-w-[440px] rounded-[28px] bg-white p-6 shadow-[0_16px_40px_rgba(43,37,28,0.08)]">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-stone-900">{t("loginTitle")}</h1>
        <div className="mt-6 grid gap-4">
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("email")}</span>
            <input value={email} onChange={(event) => setEmail(event.target.value)} className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm outline-none" />
          </label>
          <label className="grid gap-2">
            <span className="text-sm font-medium text-stone-700">{t("password")}</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="rounded-[18px] border border-stone-200 bg-[#fcfbf8] px-4 py-3.5 text-sm outline-none" />
          </label>
        </div>
        <button
          type="button"
          onClick={async () => {
            const user = await api.login({ email, password });
            setProfile((current => ({ ...current, ...user })) as never);
            navigate("/");
          }}
          className="mt-6 w-full rounded-[18px] bg-[#a9c8b5] px-4 py-4 text-sm font-semibold text-stone-900"
        >
          {t("signIn")}
        </button>
        <div className="mt-4 text-center text-sm text-stone-500">
          {t("noAccount")}{" "}
          <button type="button" onClick={() => navigate("/register")} className="font-semibold text-stone-900">
            {t("register")}
          </button>
        </div>
      </div>
    </div>
  );
}
