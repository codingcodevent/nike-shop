import { ArrowRight, Headphones, ShieldCheck, Truck, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { haptic } from "@/shared/telegram/tgClient";

export function AboutView() {
  const navigate = useNavigate();
  const { t } = useI18n();

  const badges = [
    { icon: ShieldCheck, label: t("trustOriginal") },
    { icon: Truck, label: t("trustDelivery") },
    { icon: Wallet, label: t("trustPay") },
    { icon: Headphones, label: t("trustSupport") },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="relative aspect-[1.45] overflow-hidden rounded-[26px] bg-[#1a1a1a]">
        <img
          src="/assets/images/hero-sneaker.jpg"
          alt="ATLETE TREND Store"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      </div>

      <div>
        <h2 className="mb-2.5 whitespace-pre-line text-[26px] font-extrabold leading-tight tracking-tight">
          {t("moreThanStore")}
        </h2>
        <p className="m-0 text-[14px] leading-relaxed text-[var(--hint-color)]">
          {t("aboutDesc")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {badges.map((b) => {
          const Icon = b.icon;
          return (
            <div
              key={b.label}
              className="flex flex-col items-center gap-2 rounded-[20px] bg-[var(--secondary-bg)] p-4 text-center"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-color)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[13px] font-bold">{b.label}</span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          haptic("light");
          navigate("/contact");
        }}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--btn-color)] px-5 text-[14.5px] font-bold text-[var(--btn-text-color)] shadow-lg"
      >
        <span>{t("learnMore")}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
