import { Eye, Flame } from "lucide-react";
import { useEffect, useState } from "react";
import type { DailySeriesPoint, DashboardOverview, ProductStatRow } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { AdminSkeleton } from "@/shared/ui/Skeleton";
import { formatMoney, resolveAssetUrl } from "@/shared/utils/format";
import { useAdmin } from "@/features/admin/AdminContext";

function DailyChart({
  series,
  storeSettings,
}: {
  series: DailySeriesPoint[];
  storeSettings: ReturnType<typeof useAdmin>["storeSettings"];
}) {
  const { t } = useI18n();
  if (series.length === 0) {
    return <p className="text-[13px] text-[var(--hint-color)]">{t("adminNoData")}</p>;
  }

  const w = 680;
  const h = 200;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const maxRev = Math.max(10, ...series.map((d) => d.revenue));
  const maxViews = Math.max(5, ...series.map((d) => d.views));
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const step = innerW / series.length;
  const barW = Math.max(6, Math.min(22, step * 0.52));

  const viewPoints = series
    .map((d, i) => {
      const x = padL + i * step + step / 2;
      const y = padT + innerH - (d.views / maxViews) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="block h-[210px] w-full min-w-[460px]">
        <line
          x1={padL}
          y1={padT + innerH}
          x2={w - padR}
          y2={padT + innerH}
          stroke="var(--border-strong)"
        />
        {series.map((d, i) => {
          const x = padL + i * step + (step - barW) / 2;
          const bh = Math.round((d.revenue / maxRev) * innerH);
          const y = padT + innerH - bh;
          const label = d.date.slice(5);
          const showLabel = series.length <= 14 || i % 3 === 0 || i === series.length - 1;
          return (
            <g key={d.date}>
              <rect
                x={x.toFixed(1)}
                y={y}
                width={barW.toFixed(1)}
                height={Math.max(2, bh)}
                rx="4"
                fill="var(--primary-blue)"
                opacity="0.86"
              >
                <title>
                  {d.date}: {formatMoney(d.revenue, storeSettings)} ({d.orders} orders, {d.views}{" "}
                  views)
                </title>
              </rect>
              {showLabel ? (
                <text
                  x={(x + barW / 2).toFixed(1)}
                  y={h - 8}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--hint-color)"
                >
                  {label}
                </text>
              ) : null}
            </g>
          );
        })}
        <polyline
          fill="none"
          stroke="var(--warning-color)"
          strokeWidth="2.2"
          points={viewPoints}
        />
      </svg>
    </div>
  );
}

export function DashboardTab() {
  const { adminFetch, storeSettings } = useAdmin();
  const { t } = useI18n();

  const [days, setDays] = useState(14);
  const [sortBy, setSortBy] = useState("revenue");
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [productStats, setProductStats] = useState<ProductStatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      adminFetch<DashboardOverview>(`/api/admin/dashboard/overview?days=${days}`),
      adminFetch<ProductStatRow[]>(`/api/admin/dashboard/products-stats?sort_by=${sortBy}`),
    ])
      .then(([ov, stats]) => {
        if (cancelled) return;
        setOverview(ov);
        setProductStats(stats);
        setError("");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load dashboard");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [adminFetch, days, sortBy]);

  if (loading && !overview) return <AdminSkeleton />;
  if (error) {
    return (
      <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 text-[14px] font-bold text-[var(--danger-color)]">
        {error}
      </div>
    );
  }
  if (!overview) return null;

  const k = overview.kpis;
  const sb = overview.status_breakdown;

  const kpiCards = [
    {
      label: t("adminTotalRevenue"),
      value: formatMoney(k.total_revenue, storeSettings),
      sub: `${t("adminAvgOrder")}: ${formatMoney(k.avg_order_value, storeSettings)}`,
    },
    {
      label: t("adminTotalOrders"),
      value: String(k.total_orders),
      sub: `${t("adminStatusNew")}: ${sb.new || 0} • ${t("adminStatusCompleted")}: ${sb.completed || 0}`,
    },
    {
      label: t("adminViewsCart"),
      value: `${k.total_views} / ${k.total_cart_adds}`,
      sub: `${t("adminConversion")}: ${k.conversion_rate}%`,
    },
    {
      label: t("adminActiveProducts"),
      value: String(k.active_products),
      sub: `${t("adminDiscounted")}: ${k.discounted_products}`,
    },
    {
      label: t("adminUsersCount"),
      value: `${k.registered_users} / ${k.total_users}`,
      sub: t("adminRegTotal"),
    },
  ];

  const sortOptions = [
    ["revenue", "Tushum"],
    ["sold", "Sotilgan"],
    ["views", "Ko'rishlar"],
    ["conversion", "Konversiya"],
    ["stock", "Kam qoldiq"],
  ] as const;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs"
          >
            <div className="text-[12px] font-semibold text-[var(--hint-color)]">{card.label}</div>
            <div className="mt-1.5 text-[21px] font-extrabold tabular-nums">{card.value}</div>
            <div className="mt-1 text-[11.5px] text-[var(--hint-color)]">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Daily Chart */}
      <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs md:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-[15.5px] font-extrabold">{t("adminDailyChart")}</h3>
            <span className="text-[12.5px] text-[var(--hint-color)]">{t("adminChartLegend")}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`min-h-9 rounded-full border px-3 text-[12px] font-bold transition-colors ${
                  days === d
                    ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                    : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
                }`}
              >
                {d} {t("adminDays")}
              </button>
            ))}
          </div>
        </div>
        <DailyChart series={overview.daily_series} storeSettings={storeSettings} />
      </section>

      {/* Top Selling & Top Viewed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs">
          <h3 className="mb-3 flex items-center gap-2 text-[15.5px] font-extrabold">
            <Flame className="h-4.5 w-4.5 text-orange-500" aria-hidden="true" />
            <span>{t("adminTopSelling")}</span>
          </h3>
          {overview.top_selling.length === 0 ? (
            <p className="text-[13px] text-[var(--hint-color)]">{t("adminNoData")}</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {overview.top_selling.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={resolveAssetUrl(p.primary_image)}
                      alt={p.name}
                      className="h-11 w-11 shrink-0 rounded-[10px] bg-[var(--media-bg)] object-cover"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-bold">{p.name}</div>
                      <div className="text-[11.5px] text-[var(--hint-color)] tabular-nums">
                        {formatMoney(p.price, storeSettings)}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <strong className="text-[13px]">{p.units_sold} ta</strong>
                    <div className="text-[11.5px] text-[var(--hint-color)]">
                      {formatMoney(p.revenue_total, storeSettings)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs">
          <h3 className="mb-3 flex items-center gap-2 text-[15.5px] font-extrabold">
            <Eye className="h-4.5 w-4.5 text-[var(--primary-blue)]" aria-hidden="true" />
            <span>{t("adminTopViewed")}</span>
          </h3>
          {overview.top_viewed.length === 0 ? (
            <p className="text-[13px] text-[var(--hint-color)]">{t("adminNoData")}</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {overview.top_viewed.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src={resolveAssetUrl(p.primary_image)}
                      alt={p.name}
                      className="h-11 w-11 shrink-0 rounded-[10px] bg-[var(--media-bg)] object-cover"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-bold">{p.name}</div>
                      <div className="text-[11.5px] text-[var(--hint-color)] tabular-nums">
                        {formatMoney(p.price, storeSettings)}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <strong className="text-[13px]">{p.views_count} views</strong>
                    <div className="text-[11.5px] text-[var(--hint-color)]">
                      Cart: {p.cart_adds_count}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* All Products Stats Table */}
      <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h3 className="m-0 text-[15.5px] font-extrabold">{t("adminAllProductStats")}</h3>
          <div className="flex flex-wrap gap-1.5">
            {sortOptions.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSortBy(key)}
                className={`min-h-9 rounded-full border px-3 text-[12px] font-bold transition-colors ${
                  sortBy === key
                    ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                    : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11.5px] font-bold uppercase tracking-wider text-[var(--hint-color)]">
                <th className="px-2.5 py-2.5">Tovar</th>
                <th className="px-2.5 py-2.5">Narx</th>
                <th className="px-2.5 py-2.5">Ko'rish</th>
                <th className="px-2.5 py-2.5">Savatga</th>
                <th className="px-2.5 py-2.5">Sotilgan</th>
                <th className="px-2.5 py-2.5">Tushum</th>
                <th className="px-2.5 py-2.5">Konversiya</th>
                <th className="px-2.5 py-2.5">Qoldiq</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {productStats.map((r) => (
                <tr key={r.id}>
                  <td className="px-2.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolveAssetUrl(r.primary_image)}
                        alt={r.name}
                        className="h-10 w-10 shrink-0 rounded-[10px] bg-[var(--media-bg)] object-cover"
                      />
                      <div>
                        <div className="font-bold">{r.name}</div>
                        <div className="text-[11.5px] text-[var(--hint-color)]">
                          {r.brand_slug} {!r.is_active ? "• Arxiv" : ""}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-2.5 py-2.5">
                    <strong>{formatMoney(r.price, storeSettings)}</strong>
                    {r.discount_percent > 0 ? (
                      <span className="ml-1.5 rounded-full bg-red-500/12 px-2 py-0.5 text-[10.5px] font-bold text-[var(--danger-color)]">
                        -{r.discount_percent}%
                      </span>
                    ) : null}
                  </td>
                  <td className="px-2.5 py-2.5">{r.views_count}</td>
                  <td className="px-2.5 py-2.5">{r.cart_adds_count}</td>
                  <td className="px-2.5 py-2.5 font-bold">{r.units_sold}</td>
                  <td className="px-2.5 py-2.5 font-bold">
                    {formatMoney(r.revenue_total, storeSettings)}
                  </td>
                  <td className="px-2.5 py-2.5">{r.conversion_rate}%</td>
                  <td className="px-2.5 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        r.stock_qty <= 5
                          ? "bg-amber-500/14 text-[var(--warning-color)]"
                          : "bg-emerald-500/12 text-[var(--success-color)]"
                      }`}
                    >
                      {r.stock_qty} ta
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
