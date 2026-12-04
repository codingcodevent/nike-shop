import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { ONBOARDING_SLIDES } from "@/shared/config/fallbackData";
import { useI18n } from "@/shared/i18n/useI18n";
import { haptic } from "@/shared/telegram/tgClient";
import { BrandLockup } from "@/shared/ui/BrandLockup";

interface OnboardingViewProps {
  onFinish: () => void;
}

export function OnboardingView({ onFinish }: OnboardingViewProps) {
  const { t, loc } = useI18n();
  const [slideIndex, setSlideIndex] = useState(0);

  const slide = ONBOARDING_SLIDES[slideIndex] ?? ONBOARDING_SLIDES[0]!;

  const handleFinish = () => {
    haptic("light");
    onFinish();
  };

  return (
    <section
      aria-label="Welcome"
      className="relative flex min-h-dvh w-full items-center justify-center bg-[var(--outer-backdrop)] md:p-6"
    >
      <div className="relative flex min-h-dvh w-full max-w-[460px] flex-col overflow-hidden bg-[#231f1b] md:min-h-[760px] md:rounded-[32px] md:shadow-2xl">
        <div className="absolute inset-0 z-0">
          <img
            src="/assets/images/hero-sneaker.jpg"
            alt="Atlete Trend Featured Sneaker"
            className="h-full w-full object-cover object-[center_40%]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, rgba(255,255,255,0.24) 0%, rgba(20,18,16,0.06) 38%, rgba(16,15,14,0.74) 70%, rgba(10,10,10,0.94) 100%)",
            }}
          />
        </div>

        <div className="relative z-10 flex flex-1 flex-col justify-between px-5 pt-[calc(16px+var(--safe-top))] pb-[calc(24px+var(--safe-bottom))]">
          <div className="grid grid-cols-3 items-start">
            <span />
            <div className="justify-self-center">
              <BrandLockup variant="light" />
            </div>
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-11 justify-self-end rounded-full border border-white/45 bg-gradient-to-b from-white/35 to-white/15 px-4 text-[11px] font-bold tracking-[0.06em] text-white shadow-lg backdrop-blur-xl transition-transform active:scale-95"
            >
              {t("skip")}
            </button>
          </div>

          <div className="text-white">
            <h1 className="mb-2.5 whitespace-pre-line text-[30px] font-extrabold leading-[1.12] tracking-[-0.02em]">
              {loc(slide.title)}
            </h1>
            <p className="mb-5 whitespace-pre-line text-[13.5px] leading-relaxed text-white/82">
              {loc(slide.subtitle)}
            </p>

            <button
              type="button"
              onClick={handleFinish}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[14.5px] font-bold text-[#111111] shadow-xl transition-transform active:scale-[0.98]"
            >
              <span>{t("exploreNow")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <div
              className="mt-2.5 flex items-center justify-center gap-1"
              role="tablist"
              aria-label="Onboarding slides"
            >
              {ONBOARDING_SLIDES.map((_, idx) => {
                const isActive = idx === slideIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => {
                      haptic("light");
                      setSlideIndex(idx);
                    }}
                    className="inline-flex h-11 min-w-8 items-center justify-center"
                  >
                    <span
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        isActive ? "w-5 bg-white" : "w-1.5 bg-white/40"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
