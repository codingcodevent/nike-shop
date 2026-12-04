import { ArrowRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { useI18n } from "@/shared/i18n/useI18n";
import { haptic, openExternalUrl } from "@/shared/telegram/tgClient";
import { useStore } from "@/features/store/StoreContext";

export function ContactView() {
  const { settings } = useStore();
  const { t } = useI18n();

  const phoneDisplay = settings.contact_phone || "+998 90 123 45 67";
  const phoneHref = `tel:${phoneDisplay.replace(/\s+/g, "")}`;
  const instaDisplay = settings.instagram_handle || "@atlete_trend";
  const instaSlug = instaDisplay.replace(/^@/, "");
  const addressDisplay = settings.store_address || t("storeAddress");

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="space-y-2.5">
        <a
          href={phoneHref}
          className="flex items-center gap-3.5 rounded-[20px] bg-[var(--secondary-bg)] p-4 transition-transform active:scale-[0.99]"
        >
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)]">
            <Phone className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <h4 className="m-0 text-[14.5px] font-bold">{phoneDisplay}</h4>
            <p className="m-0 text-[12.5px] text-[var(--hint-color)]">{t("contactHours")}</p>
          </div>
        </a>

        <a
          href={`https://instagram.com/${instaSlug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3.5 rounded-[20px] bg-[var(--secondary-bg)] p-4 transition-transform active:scale-[0.99]"
        >
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)]">
            <svg
              className="h-4.5 w-4.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" />
            </svg>
          </span>
          <div>
            <h4 className="m-0 text-[14.5px] font-bold">{instaDisplay}</h4>
            <p className="m-0 text-[12.5px] text-[var(--hint-color)]">{t("contactInsta")}</p>
          </div>
        </a>

        <a
          href="mailto:info@atletetrend.uz"
          className="flex items-center gap-3.5 rounded-[20px] bg-[var(--secondary-bg)] p-4 transition-transform active:scale-[0.99]"
        >
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)]">
            <Mail className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <h4 className="m-0 text-[14.5px] font-bold">info@atletetrend.uz</h4>
            <p className="m-0 text-[12.5px] text-[var(--hint-color)]">{t("contactEmail")}</p>
          </div>
        </a>
      </div>

      <div>
        <h3 className="mb-3 text-[16px] font-bold">{t("ourLocation")}</h3>

        <div className="relative mb-3.5 aspect-[2/1] overflow-hidden rounded-[22px] border border-[var(--border-subtle)] bg-[#ebe9e4]">
          <svg
            className="h-full w-full"
            viewBox="0 0 360 170"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <rect width="360" height="170" fill="#ebe9e4" />
            <path d="M-10 45 L160 25 L370 65" stroke="#ffffff" strokeWidth="10" fill="none" />
            <path d="M50 0 L120 170" stroke="#ffffff" strokeWidth="8" fill="none" />
            <path d="M210 0 L245 170" stroke="#ffffff" strokeWidth="9" fill="none" />
            <path d="M0 120 L360 105" stroke="#ffffff" strokeWidth="12" fill="none" />
            <rect x="75" y="45" width="46" height="32" rx="4" fill="#dcd9d0" />
            <rect x="260" y="25" width="60" height="44" rx="4" fill="#dcd9d0" />
            <rect x="135" y="118" width="62" height="38" rx="4" fill="#d3e3d0" />
          </svg>
          <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
            <MapPin className="h-7 w-7 fill-[#111111] text-white drop-shadow" aria-hidden="true" />
            <span className="mt-1 rounded-full bg-[#111111] px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
              {settings.store_name}
            </span>
          </div>
        </div>

        <div className="mb-4 space-y-2 text-[13.5px] text-[var(--hint-color)]">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{addressDisplay}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("storeHours")}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            haptic("light");
            openExternalUrl("https://maps.google.com/?q=Tashkent+Amir+Temur+Avenue");
          }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--btn-color)] px-5 text-[14.5px] font-bold text-[var(--btn-text-color)] shadow-lg"
        >
          <span>{t("getDirections")}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
