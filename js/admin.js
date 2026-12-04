/* ==========================================================================
   ATLETE TREND — Admin & Moderator Panel Frontend Controller
   ========================================================================== */

(function () {
  const TG = window.TG_APP;
  const TOKEN_KEY = "atlete_admin_bearer_v1";
  const LANG_KEY = "atlete_admin_lang_v1";

  const TEXT = {
    uz: {
      dashboard: "Dashboard",
      products: "Mahsulotlar",
      promos: "Promo kodlar",
      orders: "Buyurtmalar",
      users: "Foydalanuvchilar",
      settings: "Sozlamalar",
      addProduct: "+ Mahsulot qo'shish",
      editProduct: "Tahrirlash",
      discountBtn: "Skidka",
      archiveBtn: "O'chirish",
      restoreBtn: "Tiklash",
      addPromo: "+ Yangi promo kod",
      sendPromo: "Mijozga yuborish",
      noData: "Ma'lumot topilmadi",
      saved: "Muvaffaqiyatli saqlandi",
      roleAdmin: "👑 Admin (To'liq huquq)",
      roleMod: "🛡 Moderator",
      statuses: {
        new: "Yangi",
        confirmed: "Tasdiqlangan",
        delivering: "Yetkazilmoqda",
        completed: "Yakunlangan",
        cancelled: "Bekor qilingan"
      }
    },
    en: {
      dashboard: "Dashboard",
      products: "Products",
      promos: "Promo Codes",
      orders: "Orders",
      users: "Users & Roles",
      settings: "Settings",
      addProduct: "+ Add Product",
      editProduct: "Edit",
      discountBtn: "Discount",
      archiveBtn: "Delete",
      restoreBtn: "Restore",
      addPromo: "+ New Promo Code",
      sendPromo: "Send to Customer",
      noData: "No records found",
      saved: "Saved successfully",
      roleAdmin: "👑 Admin (Full Access)",
      roleMod: "🛡 Moderator",
      statuses: {
        new: "New",
        confirmed: "Confirmed",
        delivering: "Delivering",
        completed: "Completed",
        cancelled: "Cancelled"
      }
    }
  };

  const state = {
    lang: localStorage.getItem(LANG_KEY) === "en" ? "en" : "uz",
    token: localStorage.getItem(TOKEN_KEY) || "",
    user: null,
    activeTab: "dashboard",
    days: 14,
    productFilter: { status: "active", search: "", brand: "all" },
    orderFilter: "all",
    usersSubTab: "users",
    statsSortBy: "revenue",
    meta: { brands: [], categories: [] },
    storeSettings: { currency: "EUR", currency_symbol: "€" },
    overview: null,
    productStats: [],
    products: [],
    promos: [],
    orders: [],
    users: [],
    auditLogs: [],
    recipients: []
  };

  const els = {
    authGate: document.getElementById("auth-gate"),
    authBody: document.getElementById("auth-gate-body"),
    shell: document.getElementById("admin-shell"),
    sidebarNav: document.getElementById("sidebar-nav"),
    mobileNav: document.getElementById("mobile-bottom-nav"),
    pageTitle: document.getElementById("page-title"),
    roleBadge: document.getElementById("role-badge"),
    subtitle: document.getElementById("sidebar-panel-subtitle"),
    content: document.getElementById("admin-content"),
    langBtn: document.getElementById("btn-lang-toggle"),
    themeBtn: document.getElementById("btn-theme-toggle"),
    logoutBtn: document.getElementById("btn-logout"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalTitle: document.getElementById("modal-title"),
    modalBody: document.getElementById("modal-body"),
    modalClose: document.getElementById("modal-close-btn"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  function t(key) {
    return (TEXT[state.lang] && TEXT[state.lang][key]) || TEXT.uz[key] || key;
  }

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function money(amount) {
    const val = Number(amount || 0);
    const sym = (state.storeSettings && state.storeSettings.currency_symbol) || "€";
    const cur = (state.storeSettings && state.storeSettings.currency) || "EUR";
    if (cur === "UZS") return `${Math.round(val).toLocaleString("ru-RU")} ${sym}`;
    return `${sym}${val.toFixed(2)}`;
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2500);
  }

  function openModal(title, html) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = html;
    els.modalBackdrop.classList.remove("hidden");
    els.modalBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    els.modalBackdrop.classList.add("hidden");
    els.modalBackdrop.setAttribute("aria-hidden", "true");
    els.modalBody.innerHTML = "";
  }

  async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const initData = TG.getInitData();
    if (initData) {
      headers["X-Telegram-Init-Data"] = initData;
    }
    const res = await fetch(url, { ...options, headers });
    const isJson = (res.headers.get("content-type") || "").includes("application/json");
    const data = isJson ? await res.json() : await res.text();
    if (!res.ok) {
      throw new Error((data && data.detail) || `HTTP ${res.status}`);
    }
    return data;
  }

  /* --------------------------------------------------------------------------
     Authentication Flow (Telegram Mini App initData OR Browser 6-digit OTP)
     -------------------------------------------------------------------------- */
  async function authenticate() {
    const initData = TG.getInitData();
    if (initData) {
      try {
        const auth = await apiFetch("/api/auth/telegram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ init_data: initData })
        });
        if (auth.role !== "admin" && auth.role !== "moderator") {
          renderAccessDenied(auth.telegram_id);
          return;
        }
        enterPanel(auth);
        return;
      } catch (err) {
        renderOtpLogin(err.message);
        return;
      }
    }

    if (state.token) {
      try {
        const me = await apiFetch("/api/auth/me");
        enterPanel(me);
        return;
      } catch (_) {
        state.token = "";
        localStorage.removeItem(TOKEN_KEY);
      }
    }

    renderOtpLogin();
  }

  function renderAccessDenied(telegramId) {
    els.authGate.classList.remove("hidden");
    els.shell.classList.add("hidden");
    els.authBody.innerHTML = `
      <h2 style="margin:0 0 8px;">⛔ Ruxsat cheklangan</h2>
      <p class="muted-text">
        Sizning Telegram ID (<code>${esc(telegramId)}</code>) Admin yoki Moderator ro'yxatida emas.
      </p>
      <a href="/" class="primary-btn full-width" style="margin-top:16px;">🛍 Do'konga qaytish</a>
    `;
  }

  function renderOtpLogin(errorText = "") {
    els.authGate.classList.remove("hidden");
    els.shell.classList.add("hidden");
    els.authBody.innerHTML = `
      <h2 style="margin:0 0 8px;font-size:18px;">Admin / Moderator kirish</h2>
      <p class="muted-text" style="margin-bottom:16px;">
        Telegram botga <code>/admin</code> buyrug'ini yuboring va
        <b>«🌐 Brauzer uchun kirish kodi»</b> tugmasi orqali olingan 6 xonali kodni kiriting.
      </p>
      ${errorText ? `<p style="color:var(--danger);font-size:12.5px;font-weight:700;">${esc(errorText)}</p>` : ""}
      <form id="otp-form" class="form-grid">
        <input id="otp-input" class="input" type="text" inputmode="numeric" maxlength="10" placeholder="123456" required style="text-align:center;font-size:20px;letter-spacing:0.25em;font-weight:800;" />
        <button type="submit" class="primary-btn full-width">Kirish</button>
      </form>
      <a href="/" class="ghost-btn full-width" style="margin-top:10px;">🛍 Do'konga qaytish</a>
    `;

    document.getElementById("otp-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = document.getElementById("otp-input").value.trim();
      try {
        const auth = await apiFetch("/api/auth/otp-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code })
        });
        enterPanel(auth);
      } catch (err) {
        renderOtpLogin(err.message);
      }
    });
  }

  async function enterPanel(auth) {
    state.user = auth;
    if (auth.token) {
      state.token = auth.token;
      localStorage.setItem(TOKEN_KEY, auth.token);
    }
    els.authGate.classList.add("hidden");
    els.shell.classList.remove("hidden");

    const isAdmin = auth.role === "admin";
    els.roleBadge.textContent = isAdmin ? t("roleAdmin") : t("roleMod");
    els.roleBadge.className = `role-badge ${isAdmin ? "role-badge--admin" : "role-badge--moderator"}`;
    els.subtitle.textContent = isAdmin ? "Admin Control Center" : "Moderator Workspace";
    els.logoutBtn.classList.toggle("hidden", TG.isTelegramEnv());

    state.activeTab = isAdmin ? "dashboard" : "products";
    await loadSharedMeta();
    renderNavigation();
    await loadAndRenderActiveTab();
  }

  async function loadSharedMeta() {
    try {
      state.meta = await apiFetch("/api/admin/products/meta");
      const bootstrap = await apiFetch("/api/store/bootstrap");
      if (bootstrap.settings) {
        state.storeSettings = bootstrap.settings;
      }
    } catch (_) {
      // Non-fatal fallback
    }
  }

  function getNavTabs() {
    if (state.user && state.user.role === "admin") {
      return [
        { id: "dashboard", icon: "📊", label: t("dashboard") },
        { id: "products", icon: "👟", label: t("products") },
        { id: "promos", icon: "🎟", label: t("promos") },
        { id: "orders", icon: "📦", label: t("orders") },
        { id: "users", icon: "👥", label: t("users") },
        { id: "settings", icon: "⚙️", label: t("settings") }
      ];
    }
    return [
      { id: "products", icon: "👟", label: t("products") },
      { id: "promos", icon: "🎟", label: t("promos") }
    ];
  }

  function renderNavigation() {
    const tabs = getNavTabs();
    els.sidebarNav.innerHTML = tabs
      .map(
        (tab) => `
        <button type="button" class="nav-item ${state.activeTab === tab.id ? "active" : ""}" data-tab="${tab.id}">
          <span>${tab.icon}</span>
          <span>${esc(tab.label)}</span>
        </button>
      `
      )
      .join("");

    els.mobileNav.innerHTML = tabs
      .map(
        (tab) => `
        <button type="button" class="mobile-nav-btn ${state.activeTab === tab.id ? "active" : ""}" data-tab="${tab.id}">
          <span>${tab.icon}</span>
          <span>${esc(tab.label)}</span>
        </button>
      `
      )
      .join("");

    const current = tabs.find((item) => item.id === state.activeTab) || tabs[0];
    els.pageTitle.textContent = current ? current.label : "Panel";
  }

  async function loadAndRenderActiveTab() {
    renderNavigation();
    els.content.innerHTML = `<div class="panel-card"><div class="spinner"></div></div>`;
    try {
      if (state.activeTab === "dashboard") {
        const [ov, stats] = await Promise.all([
          apiFetch(`/api/admin/dashboard/overview?days=${state.days}`),
          apiFetch(`/api/admin/dashboard/products-stats?sort_by=${state.statsSortBy}`)
        ]);
        state.overview = ov;
        state.productStats = stats;
        renderDashboard();
      } else if (state.activeTab === "products") {
        await loadProducts();
        renderProducts();
      } else if (state.activeTab === "promos") {
        state.promos = await apiFetch("/api/admin/promos");
        renderPromos();
      } else if (state.activeTab === "orders") {
        state.orders = await apiFetch(`/api/admin/orders?status=${encodeURIComponent(state.orderFilter)}`);
        renderOrders();
      } else if (state.activeTab === "users") {
        const [users, logs] = await Promise.all([
          apiFetch("/api/admin/users"),
          apiFetch("/api/admin/audit-logs?limit=60")
        ]);
        state.users = users;
        state.auditLogs = logs;
        renderUsersAndAudit();
      } else if (state.activeTab === "settings") {
        state.storeSettings = await apiFetch("/api/admin/settings");
        await loadSharedMeta();
        renderSettings();
      }
    } catch (err) {
      els.content.innerHTML = `<div class="panel-card"><p style="color:var(--danger);font-weight:700;">Xatolik: ${esc(err.message)}</p></div>`;
    }
  }

  /* --------------------------------------------------------------------------
     1. ADMIN DASHBOARD & PRODUCT ANALYTICS
     -------------------------------------------------------------------------- */
  function buildDailyChartSvg(series) {
    if (!series || series.length === 0) return `<p class="muted-text">${t("noData")}</p>`;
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

    const bars = series
      .map((d, i) => {
        const x = padL + i * step + (step - barW) / 2;
        const bh = Math.round((d.revenue / maxRev) * innerH);
        const y = padT + innerH - bh;
        const label = d.date.slice(5);
        const showLabel = series.length <= 14 || i % 3 === 0 || i === series.length - 1;
        return `
          <rect x="${x.toFixed(1)}" y="${y}" width="${barW.toFixed(1)}" height="${Math.max(2, bh)}" rx="4" fill="var(--primary)" opacity="0.86">
            <title>${d.date}: ${money(d.revenue)} (${d.orders} buyurtma, ${d.views} ko'rish)</title>
          </rect>
          ${showLabel ? `<text x="${(x + barW / 2).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="10" fill="var(--muted)">${label}</text>` : ""}
        `;
      })
      .join("");

    const viewPoints = series
      .map((d, i) => {
        const x = padL + i * step + step / 2;
        const y = padT + innerH - (d.views / maxViews) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

    return `
      <svg viewBox="0 0 ${w} ${h}" class="chart-svg">
        <line x1="${padL}" y1="${padT + innerH}" x2="${w - padR}" y2="${padT + innerH}" stroke="var(--border-strong)" />
        ${bars}
        <polyline fill="none" stroke="var(--warning)" stroke-width="2.2" points="${viewPoints}" />
      </svg>
    `;
  }

  function renderDashboard() {
    const ov = state.overview;
    const k = ov.kpis;
    const sb = ov.status_breakdown || {};

    els.content.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Jami Tushum</div>
          <div class="kpi-value">${money(k.total_revenue)}</div>
          <div class="kpi-sub">O'rtacha chek: ${money(k.avg_order_value)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Buyurtmalar</div>
          <div class="kpi-value">${k.total_orders}</div>
          <div class="kpi-sub">Yangi: ${sb.new || 0} • Yakunlangan: ${sb.completed || 0}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Ko'rishlar / Savat</div>
          <div class="kpi-value">${k.total_views} / ${k.total_cart_adds}</div>
          <div class="kpi-sub">Konversiya: ${k.conversion_rate}%</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Faol Mahsulotlar</div>
          <div class="kpi-value">${k.active_products}</div>
          <div class="kpi-sub">Skidkada: ${k.discounted_products} ta</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Foydalanuvchilar</div>
          <div class="kpi-value">${k.registered_users} / ${k.total_users}</div>
          <div class="kpi-sub">Ro'yxatdan o'tgan / Jami</div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Kunlik Tushum va Ko'rishlar Dinamikasi</h3>
            <span class="muted-text">Ko'k ustun: Tushum • Sariq chiziq: Ko'rishlar</span>
          </div>
          <div class="chips-wrap">
            ${[7, 14, 30]
              .map(
                (d) => `<button type="button" class="chip-btn ${state.days === d ? "active" : ""}" data-days="${d}">${d} kun</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="chart-wrap">${buildDailyChartSvg(ov.daily_series)}</div>
      </div>

      <div class="dash-grid-2">
        <div class="panel-card">
          <div class="panel-head"><h3 class="panel-title">🔥 Eng ko'p sotilgan tovarlar</h3></div>
          ${renderTopMiniList(ov.top_selling, "sold")}
        </div>
        <div class="panel-card">
          <div class="panel-head"><h3 class="panel-title">👁 Eng ko'p ko'rilgan tovarlar</h3></div>
          ${renderTopMiniList(ov.top_viewed, "views")}
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <h3 class="panel-title">📈 Barcha tovarlar statistikasi</h3>
          <div class="chips-wrap">
            ${[
              ["revenue", "Tushum"],
              ["sold", "Sotilgan"],
              ["views", "Ko'rishlar"],
              ["conversion", "Konversiya"],
              ["stock", "Kam qoldiq"]
            ]
              .map(
                ([kSort, lbl]) =>
                  `<button type="button" class="chip-btn ${state.statsSortBy === kSort ? "active" : ""}" data-stats-sort="${kSort}">${lbl}</button>`
              )
              .join("")}
          </div>
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tovar</th>
                <th>Narx</th>
                <th>Ko'rish</th>
                <th>Savatga</th>
                <th>Sotilgan</th>
                <th>Tushum</th>
                <th>Konversiya</th>
                <th>Qoldiq</th>
              </tr>
            </thead>
            <tbody>
              ${state.productStats
                .map(
                  (r) => `
                  <tr>
                    <td>
                      <div style="display:flex;align-items:center;gap:10px;">
                        <img src="${esc(r.primary_image)}" class="thumb-sm" alt="" />
                        <div>
                          <div style="font-weight:700;">${esc(r.name)}</div>
                          <div class="muted-text" style="font-size:11.5px;">${esc(r.brand_slug)} ${!r.is_active ? "• Arxiv" : ""}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>${money(r.price)}</strong>
                      ${r.discount_percent ? `<span class="pill pill-sale">-${r.discount_percent}%</span>` : ""}
                    </td>
                    <td>${r.views_count}</td>
                    <td>${r.cart_adds_count}</td>
                    <td><strong>${r.units_sold}</strong></td>
                    <td><strong>${money(r.revenue_total)}</strong></td>
                    <td>${r.conversion_rate}%</td>
                    <td><span class="pill ${r.stock_qty <= 5 ? "pill-warn" : "pill-ok"}">${r.stock_qty} ta</span></td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderTopMiniList(items, mode) {
    if (!items || items.length === 0) return `<p class="muted-text">${t("noData")}</p>`;
    return items
      .map(
        (p) => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <img src="${esc(p.primary_image)}" class="thumb-sm" alt="" />
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.name)}</div>
              <div class="muted-text" style="font-size:11.5px;">${money(p.price)}</div>
            </div>
          </div>
          <div style="text-align:right;white-space:nowrap;">
            ${
              mode === "sold"
                ? `<strong>${p.units_sold} dona</strong><div class="muted-text" style="font-size:11.5px;">${money(p.revenue_total)}</div>`
                : `<strong>${p.views_count} ko'rish</strong><div class="muted-text" style="font-size:11.5px;">🛒 ${p.cart_adds_count}</div>`
            }
          </div>
        </div>
      `
      )
      .join("");
  }

  /* --------------------------------------------------------------------------
     2. PRODUCTS MANAGEMENT (ADMIN & MODERATOR)
     -------------------------------------------------------------------------- */
  async function loadProducts() {
    const { status, search, brand } = state.productFilter;
    const qs = new URLSearchParams();
    qs.set("status", status === "discounted" ? "active" : status);
    if (status === "discounted") qs.set("discounted_only", "true");
    if (search) qs.set("search", search);
    if (brand && brand !== "all") qs.set("brand", brand);
    state.products = await apiFetch(`/api/admin/products?${qs.toString()}`);
  }

  function renderProducts() {
    const isAdmin = state.user && state.user.role === "admin";
    const statusTabs = [
      ["active", "Faol"],
      ["discounted", "Skidkadagilar"],
      ["archived", "Arxiv / O'chirilgan"],
      ["all", "Barchasi"]
    ];

    els.content.innerHTML = `
      <div class="panel-card">
        <div class="toolbar">
          <input id="prod-search" class="input toolbar-search" type="search" value="${esc(state.productFilter.search)}" placeholder="Tovar nomi yoki brend bo'yicha qidirish..." />
          <select id="prod-brand-filter" class="select" style="width:auto;min-width:140px;">
            <option value="all">Barcha brendlar</option>
            ${state.meta.brands
              .map(
                (b) => `<option value="${esc(b.slug)}" ${state.productFilter.brand === b.slug ? "selected" : ""}>${esc(b.name)}</option>`
              )
              .join("")}
          </select>
          <button type="button" class="primary-btn" data-action="open-add-product">${t("addProduct")}</button>
        </div>

        <div class="chips-wrap">
          ${statusTabs
            .map(
              ([id, lbl]) =>
                `<button type="button" class="chip-btn ${state.productFilter.status === id ? "active" : ""}" data-prod-status="${id}">${lbl}</button>`
            )
            .join("")}
        </div>
      </div>

      ${
        state.products.length === 0
          ? `<div class="panel-card"><p class="muted-text">${t("noData")}</p></div>`
          : `<div class="cards-grid">
              ${state.products
                .map(
                  (p) => `
                  <article class="product-admin-card ${p.isActive ? "" : "is-archived"}">
                    <div class="pac-top">
                      <img src="${esc(p.primaryImage)}" class="pac-img" alt="${esc(p.name)}" />
                      <div class="pac-meta">
                        <div class="pac-brand">${esc(p.brand)} ${!p.isActive ? "• ARXIV" : ""}</div>
                        <h3 class="pac-title">${esc(p.name)}</h3>
                        <div class="pac-price-row">
                          <span class="pac-price">${money(p.price)}</span>
                          ${p.originalPrice ? `<span class="pac-old">${money(p.originalPrice)}</span>` : ""}
                          ${p.discountPercent ? `<span class="pill pill-sale">-${p.discountPercent}%</span>` : ""}
                        </div>
                      </div>
                    </div>

                    <div class="chips-wrap">
                      <span class="pill pill-muted">Qoldiq: ${p.stockQty}</span>
                      ${p.trending ? `<span class="pill pill-ok">Trend</span>` : ""}
                      ${isAdmin ? `<span class="pill pill-muted">👁 ${p.viewsCount} • 📦 ${p.unitsSold}</span>` : ""}
                    </div>

                    <div class="pac-actions">
                      <button type="button" class="ghost-btn" data-action="edit-product" data-id="${p.id}">✏️ ${t("editProduct")}</button>
                      <button type="button" class="ghost-btn" data-action="discount-product" data-id="${p.id}">🏷 ${t("discountBtn")}</button>
                      ${
                        p.isActive
                          ? `<button type="button" class="danger-btn" data-action="archive-product" data-id="${p.id}">🗑 ${t("archiveBtn")}</button>`
                          : `<button type="button" class="primary-btn" data-action="restore-product" data-id="${p.id}">♻️ ${t("restoreBtn")}</button>`
                      }
                    </div>
                  </article>
                `
                )
                .join("")}
            </div>`
      }
    `;

    let searchDebounce = null;
    document.getElementById("prod-search").addEventListener("input", (e) => {
      state.productFilter.search = e.target.value;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(async () => {
        await loadProducts();
        renderProducts();
      }, 250);
    });
    document.getElementById("prod-brand-filter").addEventListener("change", async (e) => {
      state.productFilter.brand = e.target.value;
      await loadProducts();
      renderProducts();
    });
  }

  function openProductModal(product = null) {
    const isEdit = Boolean(product);
    const defaultImg = (product && product.primaryImage) || "./assets/images/sneaker-af1-bone.jpg";
    const selectedCats = new Set((product && product.categories) || ["lifestyle"]);
    const selectedSizes = new Set((product && product.sizes) || [38, 39, 40, 41, 42, 43]);
    const colors = (product && product.colors && product.colors.length)
      ? product.colors
      : [{ name: "Default", hex: "#18181b", image: defaultImg }];
    const basePrice = product ? product.originalPrice || product.price : "";

    openModal(isEdit ? "Mahsulotni tahrirlash" : "Yangi mahsulot qo'shish", `
      <form id="product-form" class="form-grid">
        <div class="upload-zone">
          <img id="pf-img-preview" src="${esc(defaultImg)}" class="upload-preview" alt="Preview" />
          <div style="flex:1;min-width:0;">
            <label for="pf-file" style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Rasm yuklash (JPG/PNG/WEBP)</label>
            <input id="pf-file" type="file" accept="image/jpeg,image/png,image/webp" class="input" style="padding:6px;" />
          </div>
        </div>

        <div class="field">
          <label for="pf-image">Yoki rasm URL manzili *</label>
          <input id="pf-image" name="primary_image" class="input" type="text" required value="${esc(defaultImg)}" />
        </div>

        <div class="form-row-2">
          <div class="field">
            <label for="pf-name">Mahsulot nomi *</label>
            <input id="pf-name" name="name" class="input" type="text" required value="${esc(product ? product.name : "")}" placeholder="Nike Air Jordan 1" />
          </div>
          <div class="field">
            <label for="pf-short">Qisqa nom</label>
            <input id="pf-short" name="short_name" class="input" type="text" value="${esc(product ? product.shortName : "")}" placeholder="Air Jordan 1" />
          </div>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label for="pf-brand">Brend *</label>
            <select id="pf-brand" name="brand_slug" class="select">
              ${state.meta.brands
                .map(
                  (b) => `<option value="${esc(b.slug)}" ${product && product.brand === b.slug ? "selected" : ""}>${esc(b.name)}</option>`
                )
                .join("")}
            </select>
          </div>
          <div class="field">
            <label for="pf-stock">Ombordagi soni</label>
            <input id="pf-stock" name="stock_qty" class="input" type="number" min="0" value="${product ? product.stockQty : 20}" />
          </div>
        </div>

        <div class="form-row-2">
          <div class="field">
            <label for="pf-price">Asl narx (${esc(state.storeSettings.currency_symbol)}) *</label>
            <input id="pf-price" name="price" class="input" type="number" step="0.01" min="0.01" required value="${esc(basePrice)}" placeholder="129.00" />
          </div>
          <div class="field">
            <label for="pf-discount">Skidka (%)</label>
            <input id="pf-discount" name="discount_percent" class="input" type="number" min="0" max="95" value="${product ? product.discountPercent : 0}" />
          </div>
        </div>

        <div class="field">
          <label>Kategoriyalar</label>
          <div class="chips-wrap" id="pf-cats">
            ${state.meta.categories
              .map(
                (c) => `
                <label class="chip-btn ${selectedCats.has(c.slug) ? "active" : ""}" style="cursor:pointer;">
                  <input type="checkbox" name="cats" value="${esc(c.slug)}" ${selectedCats.has(c.slug) ? "checked" : ""} style="display:none;" />
                  ${esc(c.title.uz || c.title.en)}
                </label>
              `
              )
              .join("")}
          </div>
        </div>

        <div class="field">
          <label>O'lchamlar (EU)</label>
          <div class="chips-wrap" id="pf-sizes">
            ${[35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45]
              .map(
                (sz) => `
                <label class="chip-btn ${selectedSizes.has(sz) ? "active" : ""}" style="cursor:pointer;">
                  <input type="checkbox" name="sizes" value="${sz}" ${selectedSizes.has(sz) ? "checked" : ""} style="display:none;" />
                  ${sz}
                </label>
              `
              )
              .join("")}
          </div>
        </div>

        <div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <label style="margin:0;">Rang variantlari</label>
            <button type="button" id="pf-add-color" class="chip-btn">+ Rang qo'shish</button>
          </div>
          <div id="pf-colors-list" class="form-grid" style="gap:8px;">
            ${colors.map((c) => renderColorRowHtml(c)).join("")}
          </div>
        </div>

        <div class="field">
          <label for="pf-desc-uz">Tavsif (O'zbek tilida) *</label>
          <textarea id="pf-desc-uz" name="description_uz" class="textarea" required placeholder="Mahsulot haqida batafsil ma'lumot...">${esc(product ? product.description.uz : "")}</textarea>
        </div>

        <div class="field">
          <label for="pf-desc-en">Description (English, ixtiyoriy)</label>
          <textarea id="pf-desc-en" name="description_en" class="textarea" placeholder="Optional English description...">${esc(product ? product.description.en : "")}</textarea>
        </div>

        <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;">
          <input type="checkbox" name="is_trending" ${product && product.trending ? "checked" : ""} />
          Bosh sahifada «Ommabop modellar» qatorida ko'rsatish
        </label>

        <button type="submit" class="primary-btn full-width">${isEdit ? "O'zgarishlarni saqlash" : "Mahsulotni qo'shish"}</button>
      </form>
    `);

    const imgInput = document.getElementById("pf-image");
    const preview = document.getElementById("pf-img-preview");
    imgInput.addEventListener("input", () => {
      preview.src = imgInput.value.trim() || defaultImg;
    });

    document.getElementById("pf-file").addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await apiFetch("/api/admin/uploads/image", { method: "POST", body: fd });
        imgInput.value = res.url;
        preview.src = res.url;
        const firstColorImg = document.querySelector("#pf-colors-list .color-img-input");
        if (firstColorImg && (!firstColorImg.value || firstColorImg.value === defaultImg)) {
          firstColorImg.value = res.url;
        }
        showToast("Rasm yuklandi");
      } catch (err) {
        showToast(err.message);
      }
    });

    document.querySelectorAll("#pf-cats label, #pf-sizes label").forEach((lbl) => {
      lbl.addEventListener("change", () => {
        const cb = lbl.querySelector("input");
        lbl.classList.toggle("active", cb.checked);
      });
    });

    document.getElementById("pf-add-color").addEventListener("click", () => {
      const wrap = document.getElementById("pf-colors-list");
      wrap.insertAdjacentHTML(
        "beforeend",
        renderColorRowHtml({ name: "Yangi rang", hex: "#334155", image: imgInput.value || defaultImg })
      );
    });

    document.getElementById("pf-colors-list").addEventListener("click", (e) => {
      if (e.target.closest("[data-remove-color]")) {
        const rows = document.querySelectorAll("#pf-colors-list .color-row");
        if (rows.length > 1) e.target.closest(".color-row").remove();
      }
    });

    document.getElementById("product-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const cats = Array.from(document.querySelectorAll("#pf-cats input:checked")).map((i) => i.value);
      const sizes = Array.from(document.querySelectorAll("#pf-sizes input:checked")).map((i) => Number(i.value));
      const colorRows = Array.from(document.querySelectorAll("#pf-colors-list .color-row")).map((row) => ({
        name: row.querySelector(".color-name-input").value.trim() || "Default",
        hex: row.querySelector(".color-hex-input").value || "#18181b",
        image: row.querySelector(".color-img-input").value.trim() || imgInput.value.trim()
      }));

      const payload = {
        name: String(fd.get("name") || "").trim(),
        short_name: String(fd.get("short_name") || "").trim() || null,
        brand_slug: String(fd.get("brand_slug") || "nike"),
        price: Number(fd.get("price")),
        discount_percent: Number(fd.get("discount_percent") || 0),
        stock_qty: Number(fd.get("stock_qty") || 0),
        primary_image: String(fd.get("primary_image") || "").trim(),
        description_uz: String(fd.get("description_uz") || "").trim(),
        description_en: String(fd.get("description_en") || "").trim(),
        category_slugs: cats.length ? cats : ["lifestyle"],
        sizes: sizes.length ? sizes : [39, 40, 41, 42],
        colors: colorRows,
        is_trending: Boolean(fd.get("is_trending"))
      };

      try {
        if (isEdit) {
          await apiFetch(`/api/admin/products/${product.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
        } else {
          await apiFetch("/api/admin/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
        }
        closeModal();
        showToast(t("saved"));
        await loadProducts();
        renderProducts();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function renderColorRowHtml(c) {
    return `
      <div class="color-row" style="display:grid;grid-template-columns:1fr 44px 1.2fr 34px;gap:6px;align-items:center;">
        <input type="text" class="input color-name-input" value="${esc(c.name)}" placeholder="Rang nomi" />
        <input type="color" class="input color-hex-input" value="${esc(c.hex || "#18181b")}" style="padding:2px;height:38px;" />
        <input type="text" class="input color-img-input" value="${esc(c.image)}" placeholder="Rasm URL" />
        <button type="button" class="danger-btn" data-remove-color="1" style="padding:8px 0;">✕</button>
      </div>
    `;
  }

  function openDiscountModal(product) {
    openModal(`Skidka: ${product.name}`, `
      <form id="discount-form" class="form-grid">
        <p class="muted-text" style="margin:0;">
          Joriy narx: <b>${money(product.price)}</b>
          ${product.originalPrice ? ` (Asl narx: ${money(product.originalPrice)})` : ""}
        </p>
        <div class="chips-wrap">
          ${[0, 10, 15, 20, 30, 50]
            .map(
              (pct) => `<button type="button" class="chip-btn" data-preset-pct="${pct}">${pct === 0 ? "Skidkani olib tashlash" : `-${pct}%`}</button>`
            )
            .join("")}
        </div>
        <div class="field">
          <label for="df-pct">Chegirma foizi (%)</label>
          <input id="df-pct" name="discount_percent" class="input" type="number" min="0" max="95" value="${product.discountPercent}" />
        </div>
        <div class="field">
          <label for="df-price">Yoki aniq yangi narx (ixtiyoriy)</label>
          <input id="df-price" name="new_price" class="input" type="number" step="0.01" min="0.01" placeholder="Masalan: 99.00" />
        </div>
        <button type="submit" class="primary-btn full-width">Skidkani qo'llash</button>
      </form>
    `);

    document.querySelectorAll("[data-preset-pct]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("df-pct").value = btn.dataset.presetPct;
        document.getElementById("df-price").value = "";
      });
    });

    document.getElementById("discount-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pct = Number(document.getElementById("df-pct").value || 0);
      const rawPrice = document.getElementById("df-price").value.trim();
      const body = {
        discount_percent: pct,
        new_price: rawPrice ? Number(rawPrice) : null
      };
      try {
        await apiFetch(`/api/admin/products/${product.id}/discount`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        closeModal();
        showToast("Skidka yangilandi");
        await loadProducts();
        renderProducts();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  /* --------------------------------------------------------------------------
     3. PROMO CODES (ADMIN & MODERATOR)
     -------------------------------------------------------------------------- */
  function renderPromos() {
    els.content.innerHTML = `
      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">Promo kodlar boshqaruvi</h3>
            <span class="muted-text">Kod yarating va Bot API orqali mijozlarga yuboring</span>
          </div>
          <button type="button" class="primary-btn" data-action="open-add-promo">${t("addPromo")}</button>
        </div>

        ${
          state.promos.length === 0
            ? `<p class="muted-text">${t("noData")}</p>`
            : `<div class="cards-grid">
                ${state.promos
                  .map(
                    (pr) => `
                    <article class="product-admin-card">
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <strong style="font-size:16px;letter-spacing:0.06em;">${esc(pr.code)}</strong>
                        <span class="pill ${pr.is_active ? "pill-ok" : "pill-muted"}">${pr.is_active ? "Faol" : "O'chirilgan"}</span>
                      </div>
                      <div style="font-size:14px;font-weight:700;">
                        Chegirma: ${pr.discount_type === "percent" ? `${pr.discount_value}%` : money(pr.discount_value)}
                      </div>
                      <div class="muted-text" style="font-size:12px;">
                        Ishlatildi: <b>${pr.used_count}</b>${pr.max_uses ? ` / ${pr.max_uses}` : " / ∞"} •
                        Min summa: ${money(pr.min_order_amount)}
                        ${pr.expires_at ? `<br/>Muddat: ${esc(pr.expires_at.slice(0, 10))}` : ""}
                      </div>
                      <div class="pac-actions">
                        <button type="button" class="primary-btn" data-action="send-promo" data-id="${pr.id}">🎁 Yuborish</button>
                        <button type="button" class="ghost-btn" data-action="toggle-promo" data-id="${pr.id}" data-active="${pr.is_active ? "1" : "0"}">
                          ${pr.is_active ? "⏸ To'xtatish" : "▶️ Yoqish"}
                        </button>
                        <button type="button" class="danger-btn" data-action="delete-promo" data-id="${pr.id}">🗑</button>
                      </div>
                    </article>
                  `
                  )
                  .join("")}
              </div>`
        }
      </div>
    `;
  }

  function openAddPromoModal() {
    openModal("Yangi promo kod yaratish", `
      <form id="promo-form" class="form-grid">
        <div class="form-row-2">
          <div class="field">
            <label for="pr-code">Promo kod *</label>
            <input id="pr-code" name="code" class="input" type="text" required placeholder="SALE20" style="text-transform:uppercase;" />
          </div>
          <div class="field">
            <label for="pr-type">Chegirma turi</label>
            <select id="pr-type" name="discount_type" class="select">
              <option value="percent">Foiz (%)</option>
              <option value="fixed">Qat'iy summa (${esc(state.storeSettings.currency_symbol)})</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="pr-val">Qiymati *</label>
            <input id="pr-val" name="discount_value" class="input" type="number" step="0.01" min="0.01" required placeholder="15" />
          </div>
          <div class="field">
            <label for="pr-min">Minimal buyurtma</label>
            <input id="pr-min" name="min_order_amount" class="input" type="number" step="0.01" min="0" value="0" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field">
            <label for="pr-max">Umumiy limit (bo'sh = cheksiz)</label>
            <input id="pr-max" name="max_uses" class="input" type="number" min="1" placeholder="100" />
          </div>
          <div class="field">
            <label for="pr-per-user">1 mijoz uchun limit</label>
            <input id="pr-per-user" name="per_user_limit" class="input" type="number" min="1" value="1" />
          </div>
        </div>
        <div class="field">
          <label for="pr-exp">Amal qilish muddati (ixtiyoriy)</label>
          <input id="pr-exp" name="expires_at" class="input" type="datetime-local" />
        </div>
        <div class="field">
          <label for="pr-note">Izoh</label>
          <input id="pr-note" name="note" class="input" type="text" placeholder="Bahorgi aksiya" />
        </div>
        <button type="submit" class="primary-btn full-width">Promo kodni saqlash</button>
      </form>
    `);

    document.getElementById("promo-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const maxUses = String(fd.get("max_uses") || "").trim();
      const exp = String(fd.get("expires_at") || "").trim();
      try {
        await apiFetch("/api/admin/promos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: String(fd.get("code") || "").trim().toUpperCase(),
            discount_type: String(fd.get("discount_type")),
            discount_value: Number(fd.get("discount_value")),
            min_order_amount: Number(fd.get("min_order_amount") || 0),
            max_uses: maxUses ? Number(maxUses) : null,
            per_user_limit: Number(fd.get("per_user_limit") || 1),
            expires_at: exp ? new Date(exp).toISOString() : null,
            note: String(fd.get("note") || "").trim() || null
          })
        });
        closeModal();
        showToast("Promo kod yaratildi");
        state.promos = await apiFetch("/api/admin/promos");
        renderPromos();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  async function openSendPromoModal(promo) {
    try {
      state.recipients = await apiFetch("/api/admin/promos/recipients");
    } catch (_) {
      state.recipients = [];
    }

    openModal(`Promo kod yuborish: ${promo.code}`, `
      <form id="send-promo-form" class="form-grid">
        <div class="field">
          <label for="sp-select">Ro'yxatdan o'tgan mijozni tanlang</label>
          <select id="sp-select" class="select">
            <option value="">-- Mijozni tanlash yoki pastga ID yozish --</option>
            ${state.recipients
              .map(
                (u) => `<option value="${u.telegram_id}">${esc(u.full_name)} ${u.username ? `(@${esc(u.username)})` : ""} — ${u.telegram_id}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="field">
          <label for="sp-tg-id">Telegram ID *</label>
          <input id="sp-tg-id" name="telegram_id" class="input" type="number" required placeholder="Masalan: 123456789" />
        </div>
        <div class="field">
          <label for="sp-msg">Qo'shimcha xabar (ixtiyoriy)</label>
          <textarea id="sp-msg" name="custom_message" class="textarea" placeholder="Maxsus sovg'amizdan foydalaning!"></textarea>
        </div>
        <button type="submit" class="primary-btn full-width">Bot orqali yuborish</button>
      </form>
    `);

    document.getElementById("sp-select").addEventListener("change", (e) => {
      if (e.target.value) {
        document.getElementById("sp-tg-id").value = e.target.value;
      }
    });

    document.getElementById("send-promo-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const tgId = Number(document.getElementById("sp-tg-id").value);
      const customMsg = document.getElementById("sp-msg").value.trim();
      try {
        await apiFetch(`/api/admin/promos/${promo.id}/send`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ telegram_id: tgId, custom_message: customMsg || null })
        });
        closeModal();
        showToast("Promo kod Telegramga yuborildi!");
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  /* --------------------------------------------------------------------------
     4. ADMIN-ONLY: ORDERS, USERS/ROLES, AUDIT & SETTINGS
     -------------------------------------------------------------------------- */
  function renderOrders() {
    const statuses = ["all", "new", "confirmed", "delivering", "completed", "cancelled"];
    const labels = { all: "Barchasi", ...t("statuses") };

    els.content.innerHTML = `
      <div class="panel-card">
        <div class="chips-wrap">
          ${statuses
            .map(
              (st) => `<button type="button" class="chip-btn ${state.orderFilter === st ? "active" : ""}" data-order-filter="${st}">${esc(labels[st] || st)}</button>`
            )
            .join("")}
        </div>
      </div>

      ${
        state.orders.length === 0
          ? `<div class="panel-card"><p class="muted-text">${t("noData")}</p></div>`
          : state.orders
              .map(
                (o) => `
                <div class="panel-card">
                  <div class="panel-head">
                    <div>
                      <strong>${esc(o.order_number)}</strong> • ${esc(o.customer_name)} (${esc(o.customer_phone)})
                      <div class="muted-text" style="font-size:12px;">
                        📍 ${esc(o.customer_address)} • ${o.delivery_method === "courier" ? "Kuryer" : "Olib ketish"}
                        ${o.promo_code_text ? ` • 🎟 ${esc(o.promo_code_text)} (-${money(o.discount_amount)})` : ""}
                      </div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;">
                      <strong style="font-size:16px;">${money(o.total_amount)}</strong>
                      <select class="select order-status-select" data-order-id="${o.id}" style="width:auto;">
                        ${["new", "confirmed", "delivering", "completed", "cancelled"]
                          .map(
                            (st) => `<option value="${st}" ${o.status === st ? "selected" : ""}>${esc(t("statuses")[st] || st)}</option>`
                          )
                          .join("")}
                      </select>
                    </div>
                  </div>
                  <div class="muted-text" style="font-size:12.5px;">
                    ${o.items
                      .map((it) => `${esc(it.product_name)} (${esc(it.color_name)}, ${it.size}) × ${it.qty}`)
                      .join(" • ")}
                  </div>
                </div>
              `
              )
              .join("")
      }
    `;

    document.querySelectorAll(".order-status-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        try {
          await apiFetch(`/api/admin/orders/${sel.dataset.orderId}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: sel.value, notify_customer: true })
          });
          showToast("Buyurtma holati yangilandi");
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  }

  function renderUsersAndAudit() {
    els.content.innerHTML = `
      <div class="panel-card">
        <div class="panel-head">
          <div class="chips-wrap">
            <button type="button" class="chip-btn ${state.usersSubTab === "users" ? "active" : ""}" data-users-sub="users">👥 Foydalanuvchilar (${state.users.length})</button>
            <button type="button" class="chip-btn ${state.usersSubTab === "audit" ? "active" : ""}" data-users-sub="audit">🧾 Audit tarixi</button>
          </div>
        </div>

        ${
          state.usersSubTab === "users"
            ? `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Foydalanuvchi</th>
                      <th>Telegram ID</th>
                      <th>Telefon</th>
                      <th>Holat</th>
                      <th>Rol</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${state.users
                      .map(
                        (u) => `
                        <tr>
                          <td>
                            <div style="font-weight:700;">${esc(u.full_name)}</div>
                            <div class="muted-text" style="font-size:11.5px;">${u.username ? `@${esc(u.username)}` : "-"}</div>
                          </td>
                          <td><code>${u.telegram_id}</code></td>
                          <td>${esc(u.phone_number || "-")}</td>
                          <td>
                            <span class="pill ${u.is_registered ? "pill-ok" : "pill-muted"}">${u.is_registered ? "Ro'yxatda" : "Yangi"}</span>
                          </td>
                          <td>
                            <select class="select user-role-select" data-tg-id="${u.telegram_id}" ${u.is_locked_by_env ? "disabled" : ""} style="width:auto;">
                              <option value="customer" ${u.role === "customer" ? "selected" : ""}>Xaridor</option>
                              <option value="moderator" ${u.role === "moderator" ? "selected" : ""}>Moderator</option>
                              <option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>
                            </select>
                          </td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : `<div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Vaqt</th>
                      <th>Ijrochi</th>
                      <th>Harakat</th>
                      <th>Obyekt</th>
                      <th>Tafsilot</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${state.auditLogs
                      .map(
                        (l) => `
                        <tr>
                          <td style="white-space:nowrap;">${esc(l.created_at.slice(0, 16).replace("T", " "))}</td>
                          <td><code>${l.actor_telegram_id}</code> (${esc(l.actor_role)})</td>
                          <td><strong>${esc(l.action)}</strong></td>
                          <td>${esc(l.entity_type)} #${esc(l.entity_id || "-")}</td>
                          <td class="muted-text">${esc(l.details ? JSON.stringify(l.details) : "-")}</td>
                        </tr>
                      `
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;

    document.querySelectorAll(".user-role-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        try {
          await apiFetch(`/api/admin/users/${sel.dataset.tgId}/role`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ role: sel.value })
          });
          showToast("Rol yangilandi");
        } catch (err) {
          showToast(err.message);
          await loadAndRenderActiveTab();
        }
      });
    });
  }

  function renderSettings() {
    const s = state.storeSettings;
    els.content.innerHTML = `
      <div class="dash-grid-2">
        <div class="panel-card">
          <div class="panel-head"><h3 class="panel-title">Do'kon sozlamalari</h3></div>
          <form id="settings-form" class="form-grid">
            <div class="field">
              <label for="st-name">Do'kon nomi</label>
              <input id="st-name" name="store_name" class="input" value="${esc(s.store_name)}" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="st-currency">Valyuta</label>
                <select id="st-currency" name="currency" class="select">
                  <option value="EUR" ${s.currency === "EUR" ? "selected" : ""}>EUR (€)</option>
                  <option value="USD" ${s.currency === "USD" ? "selected" : ""}>USD ($)</option>
                  <option value="UZS" ${s.currency === "UZS" ? "selected" : ""}>UZS (so'm)</option>
                </select>
              </div>
              <div class="field">
                <label for="st-deliv">Yetkazib berish narxi</label>
                <input id="st-deliv" name="delivery_fee" class="input" type="number" step="0.01" min="0" value="${s.delivery_fee || 0}" />
              </div>
            </div>
            <div class="field">
              <label for="st-free">Bepul yetkazish chegarasi (0 = doim bepul)</label>
              <input id="st-free" name="free_delivery_threshold" class="input" type="number" step="0.01" min="0" value="${s.free_delivery_threshold || 0}" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="st-phone">Telefon</label>
                <input id="st-phone" name="contact_phone" class="input" value="${esc(s.contact_phone)}" />
              </div>
              <div class="field">
                <label for="st-insta">Instagram</label>
                <input id="st-insta" name="instagram_handle" class="input" value="${esc(s.instagram_handle)}" />
              </div>
            </div>
            <div class="field">
              <label for="st-addr">Manzil</label>
              <input id="st-addr" name="store_address" class="input" value="${esc(s.store_address)}" />
            </div>
            <button type="submit" class="primary-btn full-width">Sozlamalarni saqlash</button>
          </form>
        </div>

        <div class="panel-card">
          <div class="panel-head"><h3 class="panel-title">Brendlar va Kategoriyalar</h3></div>
          <form id="brand-form" class="toolbar" style="margin-bottom:10px;">
            <input name="name" class="input toolbar-search" placeholder="Yangi brend (masalan: Puma)" required />
            <button type="submit" class="primary-btn">+ Brend</button>
          </form>
          <div class="chips-wrap" style="margin-bottom:18px;">
            ${state.meta.brands
              .map(
                (b) => `<span class="chip-btn">${esc(b.name)} <button type="button" data-del-brand="${b.id}" style="border:0;background:none;cursor:pointer;color:var(--danger);font-weight:800;">×</button></span>`
              )
              .join("")}
          </div>

          <form id="cat-form" class="toolbar" style="margin-bottom:10px;">
            <input name="title_uz" class="input toolbar-search" placeholder="Yangi kategoriya (masalan: Basketbol)" required />
            <button type="submit" class="primary-btn">+ Kategoriya</button>
          </form>
          <div class="chips-wrap">
            ${state.meta.categories
              .map(
                (c) => `<span class="chip-btn">${esc(c.title.uz || c.title.en)} <button type="button" data-del-cat="${c.id}" style="border:0;background:none;cursor:pointer;color:var(--danger);font-weight:800;">×</button></span>`
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    document.getElementById("settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        state.storeSettings = await apiFetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            store_name: String(fd.get("store_name") || "").trim(),
            currency: String(fd.get("currency")),
            delivery_fee: Number(fd.get("delivery_fee") || 0),
            free_delivery_threshold: Number(fd.get("free_delivery_threshold") || 0),
            contact_phone: String(fd.get("contact_phone") || "").trim(),
            instagram_handle: String(fd.get("instagram_handle") || "").trim(),
            store_address: String(fd.get("store_address") || "").trim()
          })
        });
        showToast(t("saved"));
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById("brand-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiFetch("/api/admin/brands", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: String(fd.get("name")).trim() })
        });
        await loadSharedMeta();
        renderSettings();
      } catch (err) {
        showToast(err.message);
      }
    });

    document.getElementById("cat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiFetch("/api/admin/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title_uz: String(fd.get("title_uz")).trim() })
        });
        await loadSharedMeta();
        renderSettings();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  /* --------------------------------------------------------------------------
     Global Delegated Event Wiring
     -------------------------------------------------------------------------- */
  function bindGlobalEvents() {
    els.modalClose.addEventListener("click", closeModal);
    els.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === els.modalBackdrop) closeModal();
    });

    els.langBtn.addEventListener("click", () => {
      state.lang = state.lang === "uz" ? "en" : "uz";
      localStorage.setItem(LANG_KEY, state.lang);
      els.langBtn.textContent = state.lang.toUpperCase();
      if (state.user) {
        const isAdmin = state.user.role === "admin";
        els.roleBadge.textContent = isAdmin ? t("roleAdmin") : t("roleMod");
      }
      loadAndRenderActiveTab();
    });

    els.themeBtn.addEventListener("click", () => {
      const next = TG.getTheme() === "dark" ? "light" : "dark";
      TG.setManualTheme(next);
      els.themeBtn.textContent = next === "dark" ? "☀️" : "🌙";
    });

    els.logoutBtn.addEventListener("click", () => {
      state.token = "";
      localStorage.removeItem(TOKEN_KEY);
      renderOtpLogin();
    });

    document.addEventListener("click", async (e) => {
      try {
        const tabBtn = e.target.closest("[data-tab]");
        if (tabBtn) {
          state.activeTab = tabBtn.dataset.tab;
          await loadAndRenderActiveTab();
          return;
        }

        const daysBtn = e.target.closest("[data-days]");
        if (daysBtn) {
          state.days = Number(daysBtn.dataset.days);
          await loadAndRenderActiveTab();
          return;
        }

        const sortBtn = e.target.closest("[data-stats-sort]");
        if (sortBtn) {
          state.statsSortBy = sortBtn.dataset.statsSort;
          state.productStats = await apiFetch(`/api/admin/dashboard/products-stats?sort_by=${state.statsSortBy}`);
          renderDashboard();
          return;
        }

        const prodStatusBtn = e.target.closest("[data-prod-status]");
        if (prodStatusBtn) {
          state.productFilter.status = prodStatusBtn.dataset.prodStatus;
          await loadProducts();
          renderProducts();
          return;
        }

        const orderFilterBtn = e.target.closest("[data-order-filter]");
        if (orderFilterBtn) {
          state.orderFilter = orderFilterBtn.dataset.orderFilter;
          await loadAndRenderActiveTab();
          return;
        }

        const usersSubBtn = e.target.closest("[data-users-sub]");
        if (usersSubBtn) {
          state.usersSubTab = usersSubBtn.dataset.usersSub;
          renderUsersAndAudit();
          return;
        }

        const delBrand = e.target.closest("[data-del-brand]");
        if (delBrand) {
          await apiFetch(`/api/admin/brands/${delBrand.dataset.delBrand}`, { method: "DELETE" });
          await loadSharedMeta();
          renderSettings();
          return;
        }

        const delCat = e.target.closest("[data-del-cat]");
        if (delCat) {
          await apiFetch(`/api/admin/categories/${delCat.dataset.delCat}`, { method: "DELETE" });
          await loadSharedMeta();
          renderSettings();
          return;
        }

        const actionEl = e.target.closest("[data-action]");
        if (!actionEl) return;
        const action = actionEl.dataset.action;
        const id = Number(actionEl.dataset.id);

        if (action === "open-add-product") return openProductModal(null);
        if (action === "edit-product") {
          const prod = state.products.find((p) => p.id === id);
          if (prod) openProductModal(prod);
          return;
        }
        if (action === "discount-product") {
          const prod = state.products.find((p) => p.id === id);
          if (prod) openDiscountModal(prod);
          return;
        }
        if (action === "archive-product") {
          if (!window.confirm("Mahsulot do'kondan o'chirilsinmi? (Buyurtma statistikasi saqlanib qoladi)")) return;
          await apiFetch(`/api/admin/products/${id}`, { method: "DELETE" });
          showToast("Mahsulot arxivlandi");
          await loadProducts();
          renderProducts();
          return;
        }
        if (action === "restore-product") {
          await apiFetch(`/api/admin/products/${id}/restore`, { method: "POST" });
          showToast("Mahsulot tiklandi");
          await loadProducts();
          renderProducts();
          return;
        }
        if (action === "open-add-promo") return openAddPromoModal();
        if (action === "send-promo") {
          const promo = state.promos.find((p) => p.id === id);
          if (promo) openSendPromoModal(promo);
          return;
        }
        if (action === "toggle-promo") {
          const currentlyActive = actionEl.dataset.active === "1";
          await apiFetch(`/api/admin/promos/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ is_active: !currentlyActive })
          });
          state.promos = await apiFetch("/api/admin/promos");
          renderPromos();
          return;
        }
        if (action === "delete-promo") {
          if (!window.confirm("Promo kod o'chirilsinmi?")) return;
          await apiFetch(`/api/admin/promos/${id}`, { method: "DELETE" });
          state.promos = await apiFetch("/api/admin/promos");
          renderPromos();
        }
      } catch (err) {
        showToast(err.message || "Xatolik yuz berdi");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    TG.init();
    els.langBtn.textContent = state.lang.toUpperCase();
    els.themeBtn.textContent = TG.getTheme() === "dark" ? "☀️" : "🌙";
    bindGlobalEvents();
    authenticate();
  });
})();
