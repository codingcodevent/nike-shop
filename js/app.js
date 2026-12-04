/* ==========================================================================
   ATLETE TREND — Main Application Logic (Mobile-Only Telegram Mini App)
   ========================================================================== */

(function () {
  const DATA = window.STORE_DATA;
  const TG = window.TG_APP;

  const STORAGE_KEYS = {
    CART: "atlete_cart_v1",
    FAVS: "atlete_favs_v1",
    LANG: "atlete_lang_v1",
    ONBOARDED: "atlete_onboarded_v1",
    ORDERS: "atlete_orders_v1"
  };

  // Seed initial state matching the design showcase on very first launch
  const DEFAULT_CART = [
    { productId: "af1-07", colorIndex: 0, size: 42, qty: 1 },
    { productId: "nb-530", colorIndex: 0, size: 40, qty: 1 },
    { productId: "campus-00s", colorIndex: 0, size: 41, qty: 1 }
  ];

  const DEFAULT_FAVS = ["dunk-low", "nb-2002r", "samba-og", "airmax-270", "af1-07", "nb-530"];

  const state = {
    lang: resolveInitialLang(),
    view: "home",
    previousView: "home",
    shopMode: "categories", // "categories" | "catalog"
    activeCategory: "all",
    activeBrand: "all",
    sortBy: "featured", // "featured" | "price-asc" | "price-desc" | "rating"
    searchQuery: "",
    onboardingSlide: 0,
    detail: {
      productId: "af1-07",
      colorIndex: 0,
      size: 38,
      qty: 1
    },
    cart: loadOrSeed(STORAGE_KEYS.CART, DEFAULT_CART),
    favorites: loadOrSeed(STORAGE_KEYS.FAVS, DEFAULT_FAVS),
    orders: loadOrSeed(STORAGE_KEYS.ORDERS, []),
    storeSettings: {
      store_name: "ATLETE TREND",
      currency: "EUR",
      currency_symbol: "€",
      delivery_fee: 0,
      free_delivery_threshold: 0
    },
    viewerRole: "customer",
    appliedPromo: null,
    myOrdersLoaded: false
  };

  const els = {
    viewOnboarding: document.getElementById("view-onboarding"),
    mainShell: document.getElementById("main-shell"),
    appHeader: document.getElementById("app-header"),
    viewContainer: document.getElementById("view-container"),
    bottomNav: document.getElementById("bottom-nav"),
    navActivePill: document.getElementById("nav-active-pill"),
    cartBadge: document.getElementById("cart-badge"),
    searchInput: document.getElementById("home-search-input"),
    clearSearchBtn: document.getElementById("btn-clear-search"),
    brandStrip: document.getElementById("brand-strip"),
    homeSectionTitle: document.getElementById("home-section-title"),
    homeGrid: document.getElementById("home-product-grid"),
    shopCategoriesMode: document.getElementById("shop-categories-mode"),
    shopCatalogMode: document.getElementById("shop-catalog-mode"),
    categoriesGrid: document.getElementById("categories-grid"),
    catalogFilterBar: document.getElementById("catalog-filter-bar"),
    catalogGrid: document.getElementById("catalog-product-grid"),
    productDetailContent: document.getElementById("product-detail-content"),
    favoritesGrid: document.getElementById("favorites-grid"),
    favoritesEmpty: document.getElementById("favorites-empty"),
    cartItemsList: document.getElementById("cart-items-list"),
    cartSummaryCard: document.getElementById("cart-summary-card"),
    cartEmpty: document.getElementById("cart-empty"),
    profileContent: document.getElementById("profile-content"),
    aboutContent: document.getElementById("about-content"),
    contactContent: document.getElementById("contact-content"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalBody: document.getElementById("modal-body"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;
  let navMorphTimer = null;
  let lastScrollY = 0;

  /* --------------------------------------------------------------------------
     Liquid Glass Floating Navbar Pill & Scroll Minimize Helpers
     -------------------------------------------------------------------------- */
  function syncNavPill(animate = true) {
    const pill = els.navActivePill;
    const nav = els.bottomNav;
    if (!pill || !nav || nav.classList.contains("hidden")) return;

    const activeTab = nav.querySelector(".nav-tab.active");
    if (!activeTab) return;

    const navWidth = nav.clientWidth;
    const tabWidth = activeTab.offsetWidth;
    const tabLeft = activeTab.offsetLeft;
    if (navWidth <= 0 || tabWidth <= 0) return;

    if (!animate) {
      pill.classList.add("nav-active-pill--no-anim");
    }
    pill.style.setProperty("--pill-w", `${tabWidth}px`);
    pill.style.setProperty("--pill-x", `${tabLeft}px`);

    if (!animate) {
      void pill.offsetWidth;
      pill.classList.remove("nav-active-pill--no-anim");
    } else {
      pill.classList.add("is-morphing");
      clearTimeout(navMorphTimer);
      navMorphTimer = setTimeout(() => {
        pill.classList.remove("is-morphing");
      }, 280);
    }
  }

  function setBottomNavCompact(compact) {
    if (!els.bottomNav) return;
    els.bottomNav.classList.toggle("bottom-nav--compact", Boolean(compact));
    requestAnimationFrame(() => syncNavPill(false));
  }

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */
  function resolveInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get("lang");
    if (paramLang === "uz" || paramLang === "en") {
      return paramLang;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.LANG);
      if (!raw) return "en";
      const parsed = raw.startsWith('"') ? JSON.parse(raw) : raw;
      if (parsed === "uz" || parsed === "en") {
        return parsed;
      }
    } catch (_) {
      // Ignore malformed storage
    }
    return "en";
  }

  function loadOrSeed(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        return JSON.parse(raw);
      }
      localStorage.setItem(key, JSON.stringify(fallback));
      return JSON.parse(JSON.stringify(fallback));
    } catch (_) {
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  function saveState(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function t(key) {
    const dict = DATA.i18n[state.lang] || DATA.i18n.en;
    return dict[key] || DATA.i18n.en[key] || key;
  }

  function loc(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[state.lang] || obj.en || "";
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatEuro(amount) {
    const val = Number(amount || 0);
    const currency = (state.storeSettings && state.storeSettings.currency) || "EUR";
    const sym = (state.storeSettings && state.storeSettings.currency_symbol) || "€";
    if (currency === "UZS") {
      return `${Math.round(val).toLocaleString("ru-RU")} ${sym}`;
    }
    return `${sym}${val.toFixed(2)}`;
  }

  function findProductExact(id) {
    if (id === undefined || id === null) return null;
    return DATA.products.find((p) => String(p.id) === String(id) || p.slug === String(id)) || null;
  }

  function getProductById(id) {
    return findProductExact(id) || DATA.products[0];
  }

  function getCartCount() {
    return state.cart.reduce((sum, item) => sum + item.qty, 0);
  }

  function getCartTotal() {
    return state.cart.reduce((sum, item) => {
      const product = findProductExact(item.productId);
      return sum + (product ? product.price * item.qty : 0);
    }, 0);
  }

  function getCartPromoDiscount(subtotal) {
    if (!state.appliedPromo || !state.appliedPromo.valid) return 0;
    const p = state.appliedPromo;
    if (p.discount_type === "percent") {
      return Math.min(subtotal, Number(((subtotal * p.discount_value) / 100).toFixed(2)));
    }
    return Math.min(subtotal, Number(p.discount_amount || p.discount_value || 0));
  }

  function getCartDeliveryFee(afterDiscount, method = "courier") {
    if (method !== "courier") return 0;
    const fee = Number((state.storeSettings && state.storeSettings.delivery_fee) || 0);
    const threshold = Number((state.storeSettings && state.storeSettings.free_delivery_threshold) || 0);
    if (fee <= 0) return 0;
    if (threshold > 0 && afterDiscount >= threshold) return 0;
    return fee;
  }

  function getCartFinalTotal(method = "courier") {
    const subtotal = getCartTotal();
    const discount = getCartPromoDiscount(subtotal);
    const after = Math.max(0, subtotal - discount);
    return Number((after + getCartDeliveryFee(after, method)).toFixed(2));
  }

  function apiHeaders(extra = {}) {
    const headers = { ...extra };
    const initData = TG.getInitData();
    if (initData) {
      headers["X-Telegram-Init-Data"] = initData;
    }
    return headers;
  }

  function trackStoreEvent(productId, eventType) {
    if (!productId) return;
    fetch("/api/store/events", {
      method: "POST",
      headers: apiHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ product_id: productId, event_type: eventType })
    }).catch(() => {});
  }

  async function loadStoreCatalogFromApi() {
    try {
      const res = await fetch("/api/store/bootstrap", { headers: apiHeaders() });
      if (!res.ok) return;
      const payload = await res.json();
      if (Array.isArray(payload.brands) && payload.brands.length > 0) {
        DATA.brands = payload.brands.map((b) => {
          if (b.icon_svg) {
            DATA.brandIcons[b.slug] = b.icon_svg;
          }
          return { id: b.slug, label: { en: b.name, uz: b.name } };
        });
      }
      if (Array.isArray(payload.categories) && payload.categories.length > 0) {
        DATA.categories = payload.categories.map((c) => ({
          id: c.slug,
          title: c.title,
          subtitle: c.subtitle,
          image: c.image || "./assets/images/sneaker-af1-bone.jpg"
        }));
      }
      if (Array.isArray(payload.products)) {
        DATA.products = payload.products;
        // Remove stale cart/favorite items pointing to archived/deleted products
        const validCart = state.cart.filter((item) => Boolean(findProductExact(item.productId)));
        if (validCart.length !== state.cart.length) {
          state.cart = validCart;
          saveState(STORAGE_KEYS.CART, state.cart);
        }
      }
      if (payload.settings) {
        state.storeSettings = payload.settings;
      }
      if (payload.viewer_role) {
        state.viewerRole = payload.viewer_role;
      }
      updateCartBadge();
      if (!els.mainShell.classList.contains("hidden")) {
        renderCurrentView();
        syncTelegramChrome();
      }
    } catch (_) {
      // Fallback gracefully to bundled js/data.js if offline
    }
  }

  async function applyPromoCode(code) {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return;
    const subtotal = getCartTotal();
    try {
      const res = await fetch("/api/store/promo/validate", {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ code: clean, subtotal })
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        state.appliedPromo = null;
        showToast(data.message || data.detail || "Promo kod yaroqsiz");
        renderCart();
        syncTelegramChrome();
        return;
      }
      state.appliedPromo = data;
      TG.hapticSuccess();
      showToast(data.message);
      renderCart();
      syncTelegramChrome();
    } catch (_) {
      showToast("Promo kodni tekshirib bo'lmadi");
    }
  }

  async function loadMyOrders() {
    if (!TG.getInitData()) return;
    try {
      const res = await fetch("/api/store/orders/my", { headers: apiHeaders() });
      if (!res.ok) return;
      const list = await res.json();
      state.orders = list;
      state.myOrdersLoaded = true;
      if (state.view === "profile") {
        renderProfile();
      }
    } catch (_) {
      // Ignore network errors
    }
  }

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 2100);
  }

  function applyStaticTranslations() {
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      node.textContent = t(key);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
      const key = node.getAttribute("data-i18n-placeholder");
      node.setAttribute("placeholder", t(key));
    });
    renderOnboardingSlide(state.onboardingSlide);
  }

  /* --------------------------------------------------------------------------
     Onboarding Flow
     -------------------------------------------------------------------------- */
  function showOnboarding() {
    els.viewOnboarding.classList.remove("hidden");
    els.mainShell.classList.add("hidden");
    renderOnboardingSlide(state.onboardingSlide);
    TG.setMainButton({ visible: false });
    TG.setBackButton({ visible: false });
  }

  function finishOnboarding() {
    TG.haptic("light");
    try {
      localStorage.setItem(STORAGE_KEYS.ONBOARDED, "1");
    } catch (_) {}
    els.viewOnboarding.classList.add("hidden");
    els.mainShell.classList.remove("hidden");
    navigate("home");
  }

  function renderOnboardingSlide(index) {
    state.onboardingSlide = index;
    const slide = DATA.onboardingSlides[index] || DATA.onboardingSlides[0];
    const titleEl = document.getElementById("onboarding-title");
    const subEl = document.getElementById("onboarding-subtitle");
    if (titleEl) titleEl.innerHTML = escapeHtml(loc(slide.title)).replace(/\n/g, "<br />");
    if (subEl) subEl.innerHTML = escapeHtml(loc(slide.subtitle)).replace(/\n/g, "<br />");

    document.querySelectorAll(".onboarding-dots .dot").forEach((dot, idx) => {
      dot.classList.toggle("active", idx === index);
    });
  }

  /* --------------------------------------------------------------------------
     Navigation & Telegram Native Buttons Sync
     -------------------------------------------------------------------------- */
  function navigate(viewName, options = {}) {
    if (viewName !== state.view && viewName !== "product") {
      state.previousView = state.view;
    } else if (viewName === "product" && state.view !== "product") {
      state.previousView = state.view;
    }

    state.view = viewName;

    if (options.shopMode) {
      state.shopMode = options.shopMode;
    }
    if (options.category) {
      state.activeCategory = options.category;
    }

    document.querySelectorAll(".view-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `view-${viewName}`);
    });

    const hideNav = viewName === "product" || viewName === "about" || viewName === "contact";
    els.bottomNav.classList.toggle("hidden", hideNav);
    els.viewContainer.classList.toggle("view-container--no-nav", hideNav);
    const scrollEdgeBottom = document.querySelector(".scroll-edge-bottom");
    if (scrollEdgeBottom) {
      scrollEdgeBottom.classList.toggle("hidden", hideNav);
    }
    setBottomNavCompact(false);
    lastScrollY = 0;

    const navTabTarget = viewName === "about" || viewName === "contact" ? "profile" : viewName;
    document.querySelectorAll(".bottom-nav .nav-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.tab === navTabTarget);
    });

    renderCurrentView();
    syncTelegramChrome();
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => syncNavPill(true));
  }

  function goBack() {
    TG.haptic("light");
    if (state.view === "shop" && state.shopMode === "catalog") {
      state.shopMode = "categories";
      renderCurrentView();
      syncTelegramChrome();
      return;
    }
    if (state.view === "product" || state.view === "about" || state.view === "contact") {
      navigate(state.previousView || "home");
      return;
    }
    navigate("home");
  }

  function syncTelegramChrome() {
    const isSubScreen =
      state.view === "product" ||
      state.view === "about" ||
      state.view === "contact" ||
      (state.view === "shop" && state.shopMode === "catalog") ||
      state.view !== "home";

    TG.setBackButton({
      visible: isSubScreen,
      onClick: goBack
    });

    if (state.view === "cart" && state.cart.length > 0) {
      TG.setMainButton({
        visible: true,
        text: `${t("tgMainBtnCheckout")} • ${formatEuro(getCartFinalTotal())}`,
        onClick: () => openCheckoutModal()
      });
    } else if (state.view === "product") {
      const p = getProductById(state.detail.productId);
      TG.setMainButton({
        visible: true,
        text: `${t("addToCart")} • ${formatEuro(p.price * state.detail.qty)}`,
        onClick: () => addDetailProductToCart()
      });
    } else {
      TG.setMainButton({ visible: false });
    }
  }

  /* --------------------------------------------------------------------------
     Header Renderer
     -------------------------------------------------------------------------- */
  function backIconBtnHtml() {
    return `<button type="button" class="icon-btn" data-action="go-back" aria-label="Back">
      <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
        <path d="M15 18l-6-6 6-6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>`;
  }

  function renderHeader() {
    const user = TG.getUser();
    const initials = `${(user.first_name || "A")[0]}${(user.last_name || "")[0] || ""}`.toUpperCase();
    const avatarInner = user.photo_url
      ? `<img src="${escapeHtml(user.photo_url)}" alt="${escapeHtml(user.first_name)}" />`
      : `<span>${escapeHtml(initials)}</span>`;

    if (state.view === "home") {
      els.appHeader.className = "app-header";
      els.appHeader.innerHTML = `
        <div class="header-left">
          <div class="brand-lockup brand-lockup--compact">
            <span class="brand-monogram">AT</span>
            <span class="brand-name">ATLETE TREND</span>
          </div>
        </div>
        <div class="header-right">
          <button type="button" class="icon-btn" data-action="open-notifications" aria-label="Notifications">
            <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
              <path d="M18 8.5a6 6 0 1 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5Z" stroke-linejoin="round"/>
              <path d="M10.3 21a2 2 0 0 0 3.4 0" stroke-linecap="round"/>
            </svg>
            <span class="notif-dot"></span>
          </button>
          <button type="button" class="header-avatar-btn" data-action="goto-profile" aria-label="Profile">
            ${avatarInner}
          </button>
        </div>
      `;
      return;
    }

    if (state.view === "product") {
      const p = getProductById(state.detail.productId);
      const isFav = state.favorites.some((fid) => String(fid) === String(p.id) || String(fid) === String(p.slug));
      els.appHeader.className = "app-header";
      els.appHeader.innerHTML = `
        <div class="header-left">${backIconBtnHtml()}</div>
        <div class="header-title"></div>
        <div class="header-right">
          <button type="button" class="icon-btn" data-action="toggle-detail-fav" aria-label="Favorite">
            <svg class="icon-md" viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.9">
              <path d="M12 20.4s-7-4.6-9.2-8.7C1.1 8.5 2.7 4.8 6.3 4.2c2-.3 4 .6 5.7 2.4 1.7-1.8 3.7-2.7 5.7-2.4 3.6.6 5.2 4.3 3.5 7.5-2.2 4.1-9.2 8.7-9.2 8.7Z" stroke-linejoin="round"/>
            </svg>
          </button>
          <button type="button" class="icon-btn" data-action="share-product" aria-label="Share">
            <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
              <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      `;
      return;
    }

    if (state.view === "about") {
      els.appHeader.className = "app-header";
      els.appHeader.innerHTML = `
        <div class="header-left">${backIconBtnHtml()}</div>
        <div class="brand-lockup brand-lockup--compact">
          <span class="brand-monogram">AT</span>
          <span class="brand-name">ATLETE TREND</span>
        </div>
        <div class="header-right">
          <button type="button" class="icon-btn" data-action="goto-contact" aria-label="Contact">
            <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
      `;
      return;
    }

    let title = "";
    let rightHtml = "";

    if (state.view === "shop") {
      if (state.shopMode === "categories") {
        title = t("categoriesTitle");
      } else {
        const cat = DATA.categories.find((c) => c.id === state.activeCategory);
        title = cat ? loc(cat.title) : t("categoriesTitle");
      }
    } else if (state.view === "favorites") {
      title = `${t("favoritesTitle")} (${state.favorites.length})`;
    } else if (state.view === "cart") {
      title = `${t("cartTitle")} (${getCartCount()})`;
      if (state.cart.length > 0) {
        rightHtml = `<button type="button" class="header-text-action" data-action="clear-cart">${escapeHtml(t("clearAll"))}</button>`;
      }
    } else if (state.view === "profile") {
      title = t("profileTitle");
    } else if (state.view === "contact") {
      title = t("contactTitle");
    }

    els.appHeader.className = "app-header app-header--bordered";
    els.appHeader.innerHTML = `
      <div class="header-left">${backIconBtnHtml()}</div>
      <h1 class="header-title">${escapeHtml(title)}</h1>
      <div class="header-right">${rightHtml}</div>
    `;
  }

  /* --------------------------------------------------------------------------
     Shared Product Card Renderer (No duplication across Home / Shop / Favs)
     -------------------------------------------------------------------------- */
  function renderProductCardHtml(product) {
    const isFav = state.favorites.some((fid) => String(fid) === String(product.id) || String(fid) === String(product.slug));
    const primaryImg = (product.colors && product.colors[0] && product.colors[0].image) || product.primaryImage;
    const oldPriceHtml = product.originalPrice
      ? `<span class="product-card-oldprice">${formatEuro(product.originalPrice)}</span>`
      : "";
    const saleBadgeHtml = product.originalPrice
      ? `<span class="product-badge-sale">${product.discountPercent ? `-${product.discountPercent}%` : "SALE"}</span>`
      : "";

    return `
      <article class="product-card" data-product-id="${escapeHtml(product.id)}">
        <div class="product-card-media">
          ${saleBadgeHtml}
          <img
            src="${escapeHtml(primaryImg)}"
            alt="${escapeHtml(product.name)}"
            class="product-card-img"
            loading="lazy"
          />
          <button
            type="button"
            class="fav-float-btn ${isFav ? "is-fav" : ""}"
            data-action="toggle-fav"
            data-product-id="${escapeHtml(product.id)}"
            aria-label="Toggle favorite"
          >
            <svg viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
              <path d="M12 20.4s-7-4.6-9.2-8.7C1.1 8.5 2.7 4.8 6.3 4.2c2-.3 4 .6 5.7 2.4 1.7-1.8 3.7-2.7 5.7-2.4 3.6.6 5.2 4.3 3.5 7.5-2.2 4.1-9.2 8.7-9.2 8.7Z" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
        <h4 class="product-card-title">${escapeHtml(product.shortName || product.name)}</h4>
        <div class="product-card-meta">
          <div>
            <span class="product-card-price">${formatEuro(product.price)}</span>
            ${oldPriceHtml}
          </div>
        </div>
      </article>
    `;
  }

  function sortProducts(list) {
    const copy = [...list];
    if (state.sortBy === "price-asc") {
      copy.sort((a, b) => a.price - b.price);
    } else if (state.sortBy === "price-desc") {
      copy.sort((a, b) => b.price - a.price);
    } else if (state.sortBy === "rating") {
      copy.sort((a, b) => b.rating - a.rating);
    }
    return copy;
  }

  /* --------------------------------------------------------------------------
     Home View
     -------------------------------------------------------------------------- */
  function renderHome() {
    // Brand strip
    els.brandStrip.innerHTML = DATA.brands
      .map((brand) => {
        const active = state.activeBrand === brand.id ? "active" : "";
        return `
          <button type="button" class="brand-chip ${active}" data-brand="${escapeHtml(brand.id)}">
            <span class="brand-chip-box">${DATA.brandIcons[brand.id] || ""}</span>
            <span class="brand-chip-label">${escapeHtml(loc(brand.label))}</span>
          </button>
        `;
      })
      .join("");

    const query = state.searchQuery.trim().toLowerCase();
    els.clearSearchBtn.classList.toggle("hidden", query.length === 0);

    let filtered = DATA.products.filter((p) => {
      const matchesBrand = state.activeBrand === "all" || p.brand === state.activeBrand;
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.categories.some((c) => c.toLowerCase().includes(query));
      return matchesBrand && matchesQuery;
    });

    if (!query && state.activeBrand === "all" && state.sortBy === "featured") {
      els.homeSectionTitle.textContent = t("trendingNow");
      filtered = filtered.filter((p) => p.trending);
    } else {
      els.homeSectionTitle.textContent = query ? t("searchResults") : t("trendingNow");
      filtered = sortProducts(filtered);
    }

    if (filtered.length === 0) {
      els.homeGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon">
            <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="7.5"/><path d="m20 20-3.5-3.5" stroke-linecap="round"/>
            </svg>
          </div>
          <h4 class="empty-state-title">${escapeHtml(t("noResultsTitle"))}</h4>
          <p class="empty-state-desc">${escapeHtml(t("noResultsDesc"))}</p>
        </div>
      `;
      return;
    }

    els.homeGrid.innerHTML = filtered.map(renderProductCardHtml).join("");
  }

  /* --------------------------------------------------------------------------
     Shop / Categories View
     -------------------------------------------------------------------------- */
  function renderShop() {
    const isCatMode = state.shopMode === "categories";
    els.shopCategoriesMode.classList.toggle("hidden", !isCatMode);
    els.shopCatalogMode.classList.toggle("hidden", isCatMode);

    if (isCatMode) {
      els.categoriesGrid.innerHTML = DATA.categories
        .map(
          (cat) => `
          <button type="button" class="category-card" data-category="${escapeHtml(cat.id)}">
            <div class="category-card-thumb">
              <img src="${escapeHtml(cat.image)}" alt="${escapeHtml(loc(cat.title))}" loading="lazy" />
            </div>
            <h4 class="category-card-title">${escapeHtml(loc(cat.title))}</h4>
            <p class="category-card-sub">${escapeHtml(loc(cat.subtitle))}</p>
          </button>
        `
        )
        .join("");
      return;
    }

    // Catalog mode with filter pills
    els.catalogFilterBar.innerHTML = DATA.categories
      .map(
        (cat) => `
        <button
          type="button"
          class="filter-pill ${state.activeCategory === cat.id ? "active" : ""}"
          data-filter-cat="${escapeHtml(cat.id)}"
        >
          ${escapeHtml(loc(cat.title))}
        </button>
      `
      )
      .join("");

    const filtered = sortProducts(
      DATA.products.filter((p) => state.activeCategory === "all" || p.categories.includes(state.activeCategory))
    );
    els.catalogGrid.innerHTML = filtered.map(renderProductCardHtml).join("");
  }

  /* --------------------------------------------------------------------------
     Product Detail View
     -------------------------------------------------------------------------- */
  function openProductDetail(productId) {
    TG.haptic("light");
    const product = getProductById(productId);
    if (!product) return;
    trackStoreEvent(product.id, "view");
    state.detail = {
      productId: product.id,
      colorIndex: 0,
      size: product.sizes.includes(38) ? 38 : product.sizes[0],
      qty: 1
    };
    navigate("product");
  }

  function renderProductDetail() {
    const p = getProductById(state.detail.productId);
    const activeColor = p.colors[state.detail.colorIndex] || p.colors[0];
    const totalSlides = p.colors.length;

    const thumbsHtml = p.colors
      .map(
        (col, idx) => `
        <button
          type="button"
          class="detail-thumb-btn ${idx === state.detail.colorIndex ? "active" : ""}"
          data-color-index="${idx}"
          aria-label="${escapeHtml(col.name)}"
        >
          <img src="${escapeHtml(col.image)}" alt="${escapeHtml(col.name)}" />
        </button>
      `
      )
      .join("");

    const sizesHtml = p.sizes
      .map(
        (sz) => `
        <button
          type="button"
          class="size-chip ${sz === state.detail.size ? "active" : ""}"
          data-size="${sz}"
        >
          ${sz}
        </button>
      `
      )
      .join("");

    const swatchesHtml = p.colors
      .map(
        (col, idx) => `
        <button
          type="button"
          class="color-swatch-btn ${idx === state.detail.colorIndex ? "active" : ""}"
          data-color-index="${idx}"
          aria-label="${escapeHtml(col.name)}"
        >
          <span class="color-swatch-fill" style="background-color: ${escapeHtml(col.hex)};"></span>
        </button>
      `
      )
      .join("");

    els.productDetailContent.innerHTML = `
      <div class="detail-gallery">
        <img
          src="${escapeHtml(activeColor.image)}"
          alt="${escapeHtml(p.name)}"
          class="detail-main-img"
        />
        <span class="detail-counter">${state.detail.colorIndex + 1}/${totalSlides}</span>
      </div>

      <div class="detail-thumbs">${thumbsHtml}</div>

      <h2 class="detail-title">${escapeHtml(p.name)}</h2>

      <div class="detail-price-rating">
        <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
          <span class="detail-price">${formatEuro(p.price)}</span>
          ${p.originalPrice ? `<span class="product-card-oldprice" style="font-size:14px;">${formatEuro(p.originalPrice)}</span>` : ""}
          ${p.discountPercent ? `<span class="product-badge-sale" style="position:static;">-${p.discountPercent}%</span>` : ""}
        </div>
        <span class="detail-rating">
          <span class="stars">★★★★★</span>
          <span>${Number(p.rating || 4.8).toFixed(1)}</span>
          <span class="detail-rating-count">(${p.reviews || 0})</span>
        </span>
      </div>

      <p class="detail-desc">${escapeHtml(loc(p.description))}</p>

      <div class="detail-label-row">
        <span class="detail-label">${escapeHtml(t("size"))}</span>
        <button type="button" class="size-guide-link" data-action="open-size-guide">
          ${escapeHtml(t("sizeGuide"))}
        </button>
      </div>

      <div class="size-grid">${sizesHtml}</div>

      <div class="detail-label-row">
        <span class="detail-label">
          ${escapeHtml(t("color"))}:
          <span class="detail-label-muted">${escapeHtml(activeColor.name)}</span>
        </span>
      </div>

      <div class="color-swatches">${swatchesHtml}</div>

      <div class="detail-bottom-actions">
        <div class="qty-stepper">
          <button type="button" class="qty-btn" data-action="detail-qty-dec" aria-label="Decrease">−</button>
          <span class="qty-val">${state.detail.qty}</span>
          <button type="button" class="qty-btn" data-action="detail-qty-inc" aria-label="Increase">+</button>
        </div>
        <button type="button" class="primary-cta-btn" data-action="add-to-cart">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 8h12l1 12H5L6 8Z" stroke-linejoin="round"/>
            <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke-linecap="round"/>
          </svg>
          <span>${escapeHtml(t("addToCart"))}</span>
        </button>
      </div>
    `;
  }

  function addDetailProductToCart() {
    const { productId, colorIndex, size, qty } = state.detail;
    const existing = state.cart.find(
      (item) => String(item.productId) === String(productId) && item.colorIndex === colorIndex && item.size === size
    );

    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({ productId, colorIndex, size, qty });
    }

    saveState(STORAGE_KEYS.CART, state.cart);
    updateCartBadge();
    trackStoreEvent(productId, "cart_add");
    TG.hapticSuccess();
    showToast(t("addedToCart"));
    syncTelegramChrome();
  }

  /* --------------------------------------------------------------------------
     Favorites View
     -------------------------------------------------------------------------- */
  function toggleFavorite(productId) {
    TG.haptic("light");
    const prod = findProductExact(productId);
    const targetId = prod ? prod.id : productId;
    const idx = state.favorites.findIndex((fid) => String(fid) === String(targetId) || (prod && String(fid) === String(prod.slug)));
    if (idx === -1) {
      state.favorites.push(targetId);
    } else {
      state.favorites.splice(idx, 1);
    }
    saveState(STORAGE_KEYS.FAVS, state.favorites);
    renderCurrentView();
  }

  function renderFavorites() {
    const favProducts = state.favorites
      .map((id) => findProductExact(id))
      .filter(Boolean);

    if (favProducts.length === 0) {
      els.favoritesGrid.innerHTML = "";
      els.favoritesEmpty.classList.remove("hidden");
      els.favoritesEmpty.innerHTML = `
        <div class="empty-state-icon">
          <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 20.4s-7-4.6-9.2-8.7C1.1 8.5 2.7 4.8 6.3 4.2c2-.3 4 .6 5.7 2.4 1.7-1.8 3.7-2.7 5.7-2.4 3.6.6 5.2 4.3 3.5 7.5-2.2 4.1-9.2 8.7-9.2 8.7Z" stroke-linejoin="round"/>
          </svg>
        </div>
        <h3 class="empty-state-title">${escapeHtml(t("emptyFavTitle"))}</h3>
        <p class="empty-state-desc">${escapeHtml(t("emptyFavDesc"))}</p>
        <button type="button" class="primary-cta-btn" style="padding: 0 22px; flex: none;" data-action="browse-shop">
          ${escapeHtml(t("browseSneakers"))}
        </button>
      `;
      return;
    }

    els.favoritesEmpty.classList.add("hidden");
    els.favoritesGrid.innerHTML = favProducts.map(renderProductCardHtml).join("");
  }

  /* --------------------------------------------------------------------------
     Cart View
     -------------------------------------------------------------------------- */
  function updateCartBadge() {
    const count = getCartCount();
    els.cartBadge.textContent = count > 99 ? "99+" : String(count);
    els.cartBadge.classList.toggle("hidden", count === 0);
  }

  function updateCartQty(index, delta) {
    TG.haptic("light");
    const item = state.cart[index];
    if (!item) return;

    item.qty += delta;
    if (item.qty <= 0) {
      state.cart.splice(index, 1);
      showToast(t("removedFromCart"));
    }

    saveState(STORAGE_KEYS.CART, state.cart);
    updateCartBadge();
    renderCurrentView();
    syncTelegramChrome();
  }

  function clearCart() {
    TG.haptic("light");
    state.cart = [];
    saveState(STORAGE_KEYS.CART, state.cart);
    updateCartBadge();
    renderCurrentView();
    syncTelegramChrome();
  }

  function renderCart() {
    if (state.cart.length === 0) {
      els.cartItemsList.innerHTML = "";
      els.cartSummaryCard.classList.add("hidden");
      els.cartEmpty.classList.remove("hidden");
      els.cartEmpty.innerHTML = `
        <div class="empty-state-icon">
          <svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="9" cy="20" r="1.4"/><circle cx="17.5" cy="20" r="1.4"/>
            <path d="M2.5 3.5h3l2.1 10.7a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2l1.3-6.7H6.4" stroke-linecap="round"/>
          </svg>
        </div>
        <h3 class="empty-state-title">${escapeHtml(t("emptyCartTitle"))}</h3>
        <p class="empty-state-desc">${escapeHtml(t("emptyCartDesc"))}</p>
        <button type="button" class="primary-cta-btn" style="padding: 0 22px; flex: none;" data-action="browse-shop">
          ${escapeHtml(t("browseSneakers"))}
        </button>
      `;
      return;
    }

    els.cartEmpty.classList.add("hidden");
    els.cartSummaryCard.classList.remove("hidden");

    els.cartItemsList.innerHTML = state.cart
      .map((item, idx) => {
        const product = getProductById(item.productId);
        const color = product.colors[item.colorIndex] || product.colors[0];
        return `
          <div class="cart-item" data-cart-index="${idx}">
            <div class="cart-item-img-wrap" data-product-id="${escapeHtml(product.id)}">
              <img src="${escapeHtml(color.image)}" alt="${escapeHtml(product.name)}" />
            </div>
            <div class="cart-item-body">
              <div class="cart-item-top">
                <div>
                  <h4 class="cart-item-title">${escapeHtml(product.name)}</h4>
                  <p class="cart-item-variant">${escapeHtml(color.name)} • ${escapeHtml(item.size)}</p>
                </div>
                <button type="button" class="cart-remove-btn" data-action="cart-remove" data-index="${idx}" aria-label="Remove item">
                  <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" stroke-linecap="round"/>
                  </svg>
                </button>
              </div>
              <div class="cart-item-bottom">
                <span class="cart-item-price">${formatEuro(product.price * item.qty)}</span>
                <div class="qty-stepper qty-stepper--sm">
                  <button type="button" class="qty-btn" data-action="cart-dec" data-index="${idx}" aria-label="Decrease">−</button>
                  <span class="qty-val">${item.qty}</span>
                  <button type="button" class="qty-btn" data-action="cart-inc" data-index="${idx}" aria-label="Increase">+</button>
                </div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    const subtotal = getCartTotal();
    const promoDiscount = getCartPromoDiscount(subtotal);
    const afterDiscount = Math.max(0, subtotal - promoDiscount);
    const deliveryFee = getCartDeliveryFee(afterDiscount, "courier");
    const finalTotal = Number((afterDiscount + deliveryFee).toFixed(2));
    const promoHtml = state.appliedPromo && state.appliedPromo.valid
      ? `
        <div class="promo-applied-pill">
          <span>🎟 ${escapeHtml(state.appliedPromo.code)} • -${formatEuro(promoDiscount)}</span>
          <button type="button" class="promo-remove-btn" data-action="remove-promo">${escapeHtml(t("removePromo"))}</button>
        </div>
      `
      : `
        <div class="promo-box">
          <input id="cart-promo-input" type="text" class="promo-input" placeholder="${escapeHtml(t("promoPlaceholder"))}" autocomplete="off" />
          <button type="button" class="promo-apply-btn" data-action="apply-promo">${escapeHtml(t("applyPromo"))}</button>
        </div>
      `;

    els.cartSummaryCard.innerHTML = `
      <h3 class="summary-heading">${escapeHtml(t("orderSummary"))}</h3>
      ${promoHtml}
      <div class="summary-row">
        <span>${escapeHtml(t("subtotal"))}</span>
        <strong>${formatEuro(subtotal)}</strong>
      </div>
      ${
        promoDiscount > 0
          ? `<div class="summary-row summary-discount">
              <span>${escapeHtml(t("promoDiscount"))}</span>
              <strong>-${formatEuro(promoDiscount)}</strong>
            </div>`
          : ""
      }
      <div class="summary-row">
        <span>${escapeHtml(t("shipping"))}</span>
        <strong>${deliveryFee > 0 ? formatEuro(deliveryFee) : escapeHtml(t("free"))}</strong>
      </div>
      <div class="summary-divider"></div>
      <div class="summary-total">
        <span>${escapeHtml(t("total"))}</span>
        <span>${formatEuro(finalTotal)}</span>
      </div>
      <button type="button" class="checkout-btn" data-action="open-checkout">
        <span>${escapeHtml(t("checkout"))}</span>
        <span aria-hidden="true">→</span>
      </button>
    `;
  }

  /* --------------------------------------------------------------------------
     Profile, About & Contact Views
     -------------------------------------------------------------------------- */
  function renderProfile() {
    const user = TG.getUser();
    const fullName = user.isReal
      ? `${user.first_name}${user.last_name ? " " + user.last_name : ""}`
      : t("guestShopper");
    const initials = user.isReal
      ? `${(user.first_name || "A")[0]}${(user.last_name || "")[0] || ""}`.toUpperCase()
      : "GS";
    const currentTheme = TG.getTheme();
    const tgModeLabel = TG.isTelegramEnv()
      ? `Telegram ID: ${user.id}`
      : t("browserPreviewMode");

    if (!state.myOrdersLoaded && TG.getInitData()) {
      state.myOrdersLoaded = true;
      loadMyOrders();
    }

    const staffCardHtml =
      state.viewerRole === "admin" || state.viewerRole === "moderator"
        ? `
          <a href="/admin" class="admin-entry-card">
            <div>
              <p class="admin-entry-title">${escapeHtml(t("openAdminPanel"))}</p>
              <p class="admin-entry-sub">${escapeHtml(t("openAdminPanelSub"))}</p>
            </div>
            <span class="admin-entry-badge">${escapeHtml(state.viewerRole)}</span>
          </a>
        `
        : "";

    const ordersHtml =
      state.orders && state.orders.length > 0
        ? state.orders
            .slice(0, 5)
            .map((o) => {
              const num = o.order_number || `#${(o.date || "").slice(0, 10)}`;
              const amt = o.total_amount !== undefined ? o.total_amount : o.total;
              const st = o.status || "new";
              return `
                <div class="order-mini-card">
                  <div>
                    <div class="order-mini-num">${escapeHtml(num)}</div>
                    <div class="order-mini-meta">${escapeHtml((o.items || []).length)} ta mahsulot</div>
                  </div>
                  <div class="order-mini-right">
                    <div class="order-mini-num">${formatEuro(amt || 0)}</div>
                    <span class="order-mini-status">${escapeHtml(st)}</span>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<p class="menu-row-sub" style="padding: 4px 6px;">${escapeHtml(t("noOrdersYet"))}</p>`;

    els.profileContent.innerHTML = `
      ${staffCardHtml}
      <div class="profile-card">
        <div class="profile-avatar">
          ${user.photo_url ? `<img src="${escapeHtml(user.photo_url)}" alt="${escapeHtml(fullName)}" />` : escapeHtml(initials)}
        </div>
        <div>
          <h3 class="profile-name">${escapeHtml(fullName)}</h3>
          <p class="profile-sub">${user.username ? "@" + escapeHtml(user.username) : escapeHtml(t("telegramShopper"))}</p>
          <span class="tg-pill">${escapeHtml(tgModeLabel)}</span>
        </div>
      </div>

      <div class="menu-group">
        <div class="menu-row">
          <div class="menu-row-left">
            <span class="menu-icon-circle">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>
              </svg>
            </span>
            <div>
              <div class="menu-row-title">${escapeHtml(t("language"))}</div>
              <div class="menu-row-sub">${escapeHtml(t("langDesc"))}</div>
            </div>
          </div>
          <div class="segmented-toggle">
            <button type="button" class="segmented-btn ${state.lang === "en" ? "active" : ""}" data-set-lang="en">EN</button>
            <button type="button" class="segmented-btn ${state.lang === "uz" ? "active" : ""}" data-set-lang="uz">UZ</button>
          </div>
        </div>

        <div class="menu-row">
          <div class="menu-row-left">
            <span class="menu-icon-circle">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" stroke-linejoin="round"/>
              </svg>
            </span>
            <div>
              <div class="menu-row-title">${escapeHtml(t("themeMode"))}</div>
              <div class="menu-row-sub">tg.colorScheme: ${escapeHtml(currentTheme)}</div>
            </div>
          </div>
          <div class="segmented-toggle">
            <button type="button" class="segmented-btn ${currentTheme === "light" ? "active" : ""}" data-set-theme="light">${escapeHtml(t("light"))}</button>
            <button type="button" class="segmented-btn ${currentTheme === "dark" ? "active" : ""}" data-set-theme="dark">${escapeHtml(t("dark"))}</button>
          </div>
        </div>
      </div>

      <div class="menu-group">
        <button type="button" class="menu-row" data-action="goto-about">
          <div class="menu-row-left">
            <span class="menu-icon-circle">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01" stroke-linecap="round"/>
              </svg>
            </span>
            <div>
              <div class="menu-row-title">${escapeHtml(t("aboutTitle"))}</div>
              <div class="menu-row-sub">${escapeHtml(t("aboutStorySub"))}</div>
            </div>
          </div>
          <span>›</span>
        </button>

        <button type="button" class="menu-row" data-action="goto-contact">
          <div class="menu-row-left">
            <span class="menu-icon-circle">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 21s-6-5.3-6-10.5a6 6 0 1 1 12 0C18 15.7 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2"/>
              </svg>
            </span>
            <div>
              <div class="menu-row-title">${escapeHtml(t("contactTitle"))}</div>
              <div class="menu-row-sub">${escapeHtml(t("contactSub"))}</div>
            </div>
          </div>
          <span>›</span>
        </button>

        <button type="button" class="menu-row" data-action="replay-onboarding">
          <div class="menu-row-left">
            <span class="menu-icon-circle">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </span>
            <div>
              <div class="menu-row-title">${escapeHtml(t("welcomeScreen"))}</div>
              <div class="menu-row-sub">${escapeHtml(t("welcomeScreenSub"))}</div>
            </div>
          </div>
          <span>›</span>
        </button>
      </div>

      <div class="orders-history-section">
        <h4 class="orders-history-heading">${escapeHtml(t("myOrders"))}</h4>
        ${ordersHtml}
      </div>
    `;
  }

  function renderAbout() {
    els.aboutContent.innerHTML = `
      <div class="about-hero">
        <img src="./assets/images/hero-sneaker.jpg" alt="Atlete Trend Store" />
        <div class="about-hero-overlay"></div>
      </div>

      <h2 class="about-heading">${escapeHtml(t("moreThanStore")).replace(/\n/g, "<br />")}</h2>
      <p class="about-body">${escapeHtml(t("aboutDesc"))}</p>

      <div class="trust-grid">
        <div class="trust-badge">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
            <path d="M12 3 4 6v6c0 5 3.4 8.5 8 9.8 4.6-1.3 8-4.8 8-9.8V6l-8-3Z"/><path d="m9 12 2 2 4-4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>${escapeHtml(t("trustOriginal"))}</span>
        </div>
        <div class="trust-badge">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
            <path d="M3 7h11v10H3zM14 10h4l3 3v4h-7v-7Z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="17.5" cy="17.5" r="1.5"/>
          </svg>
          <span>${escapeHtml(t("trustDelivery"))}</span>
        </div>
        <div class="trust-badge">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
            <rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>
          </svg>
          <span>${escapeHtml(t("trustPay"))}</span>
        </div>
        <div class="trust-badge">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">
            <path d="M4 12a8 8 0 0 1 16 0v5a2 2 0 0 1-2 2h-2v-6h4M4 13h4v6H6a2 2 0 0 1-2-2v-4Z"/>
          </svg>
          <span>${escapeHtml(t("trustSupport"))}</span>
        </div>
      </div>

      <button type="button" class="checkout-btn" data-action="goto-contact">
        <span>${escapeHtml(t("learnMore"))}</span>
        <span aria-hidden="true">→</span>
      </button>
    `;
  }

  function renderContact() {
    els.contactContent.innerHTML = `
      <div class="contact-list">
        <a href="tel:+998901234567" class="contact-card">
          <span class="contact-icon-circle">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L9.1 11a16 16 0 0 0 3.9 3.9l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7A2 2 0 0 1 22 16.9Z"/>
            </svg>
          </span>
          <div>
            <h4 class="contact-card-title">+998 90 123 45 67</h4>
            <p class="contact-card-sub">${escapeHtml(t("contactHours"))}</p>
          </div>
        </a>

        <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" class="contact-card">
          <span class="contact-icon-circle">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/>
            </svg>
          </span>
          <div>
            <h4 class="contact-card-title">@atlete_trend</h4>
            <p class="contact-card-sub">${escapeHtml(t("contactInsta"))}</p>
          </div>
        </a>

        <a href="mailto:info@atletetrend.uz" class="contact-card">
          <span class="contact-icon-circle">
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>
            </svg>
          </span>
          <div>
            <h4 class="contact-card-title">info@atletetrend.uz</h4>
            <p class="contact-card-sub">${escapeHtml(t("contactEmail"))}</p>
          </div>
        </a>
      </div>

      <h3 class="location-heading">${escapeHtml(t("ourLocation"))}</h3>

      <div class="map-card">
        <svg class="map-svg" viewBox="0 0 360 170" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="170" fill="#ebe9e4"/>
          <path d="M-10 45 L160 25 L370 65" stroke="#ffffff" stroke-width="10" fill="none"/>
          <path d="M50 0 L120 170" stroke="#ffffff" stroke-width="8" fill="none"/>
          <path d="M210 0 L245 170" stroke="#ffffff" stroke-width="9" fill="none"/>
          <path d="M0 120 L360 105" stroke="#ffffff" stroke-width="12" fill="none"/>
          <rect x="75" y="45" width="46" height="32" rx="4" fill="#dcd9d0"/>
          <rect x="260" y="25" width="60" height="44" rx="4" fill="#dcd9d0"/>
          <rect x="135" y="118" width="62" height="38" rx="4" fill="#d3e3d0"/>
        </svg>
        <div class="map-pin">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="#111111">
            <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/>
          </svg>
          <span class="map-pin-label">Atlete Trend</span>
        </div>
      </div>

      <div class="location-meta">
        <div class="location-meta-row">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 21s-6-5.3-6-10.5a6 6 0 1 1 12 0C18 15.7 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2"/>
          </svg>
          <span>${escapeHtml(t("storeAddress"))}</span>
        </div>
        <div class="location-meta-row">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2" stroke-linecap="round"/>
          </svg>
          <span>${escapeHtml(t("storeHours"))}</span>
        </div>
      </div>

      <button type="button" class="checkout-btn" data-action="open-directions">
        <span>${escapeHtml(t("getDirections"))}</span>
        <span aria-hidden="true">→</span>
      </button>
    `;
  }

  /* --------------------------------------------------------------------------
     Modals: Checkout 5-Field Form, Size Guide, Filter, Notifications
     -------------------------------------------------------------------------- */
  function openModal(html) {
    els.modalBody.innerHTML = html;
    els.modalBackdrop.classList.remove("hidden");
    els.modalBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    els.modalBackdrop.classList.add("hidden");
    els.modalBackdrop.setAttribute("aria-hidden", "true");
    els.modalBody.innerHTML = "";
  }

  function openSizeGuideModal() {
    TG.haptic("light");
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(t("sizeGuide"))}</h3>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>
      <table class="size-table">
        <thead>
          <tr><th>EU</th><th>US (M)</th><th>UK</th><th>CM</th></tr>
        </thead>
        <tbody>
          <tr><td>36</td><td>4.5</td><td>4</td><td>22.5</td></tr>
          <tr><td>37</td><td>5.5</td><td>5</td><td>23.5</td></tr>
          <tr><td>38</td><td>6</td><td>5.5</td><td>24.0</td></tr>
          <tr><td>39</td><td>6.5</td><td>6</td><td>24.5</td></tr>
          <tr><td>40</td><td>7</td><td>6.5</td><td>25.0</td></tr>
          <tr><td>41</td><td>8</td><td>7</td><td>26.0</td></tr>
          <tr><td>42</td><td>8.5</td><td>7.5</td><td>26.5</td></tr>
          <tr><td>43</td><td>9.5</td><td>8.5</td><td>27.5</td></tr>
        </tbody>
      </table>
    `);
  }

  function openFilterModal() {
    TG.haptic("light");
    const opts = [
      { id: "featured", label: t("sortFeatured") },
      { id: "price-asc", label: t("sortPriceAsc") },
      { id: "price-desc", label: t("sortPriceDesc") },
      { id: "rating", label: t("sortRating") }
    ];
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(t("sortTitle"))}</h3>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>
      <div class="menu-group" style="margin-bottom: 0;">
        ${opts
          .map(
            (o) => `
          <button type="button" class="menu-row" data-sort-by="${o.id}">
            <span class="menu-row-title">${escapeHtml(o.label)}</span>
            <span>${state.sortBy === o.id ? "✓" : ""}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `);
  }

  function openNotificationsModal() {
    TG.haptic("light");
    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(t("notificationsTitle"))}</h3>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>
      <div class="menu-group" style="margin-bottom: 0;">
        <div class="menu-row">
          <div>
            <div class="menu-row-title">${escapeHtml(t("notif1Title"))}</div>
            <div class="menu-row-sub">${escapeHtml(t("notif1Sub"))}</div>
          </div>
        </div>
        <div class="menu-row">
          <div>
            <div class="menu-row-title">${escapeHtml(t("notif2Title"))}</div>
            <div class="menu-row-sub">${escapeHtml(t("notif2Sub"))}</div>
          </div>
        </div>
      </div>
    `);
  }

  function openCheckoutModal() {
    if (state.cart.length === 0) return;
    TG.haptic("light");
    const user = TG.getUser();
    const defaultName = user.isReal ? `${user.first_name}${user.last_name ? " " + user.last_name : ""}` : "";
    const total = getCartFinalTotal("courier");

    openModal(`
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(t("checkoutSheetTitle"))}</h3>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
      </div>
      <form id="checkout-form" class="form-stack">
        <div class="form-field">
          <label for="co-name">${escapeHtml(t("fullName"))}</label>
          <input id="co-name" name="name" class="form-input" type="text" required value="${escapeHtml(defaultName)}" placeholder="Azizbek Karimov" />
        </div>
        <div class="form-field">
          <label for="co-phone">${escapeHtml(t("phone"))}</label>
          <input id="co-phone" name="phone" class="form-input" type="tel" required placeholder="+998 90 123 45 67" />
        </div>
        <div class="form-field">
          <label for="co-address">${escapeHtml(t("address"))}</label>
          <input id="co-address" name="address" class="form-input" type="text" required placeholder="Tashkent, Chilonzor 7" />
        </div>
        <div class="form-field">
          <label for="co-delivery">${escapeHtml(t("deliveryMethod"))}</label>
          <select id="co-delivery" name="delivery" class="form-select">
            <option value="courier">${escapeHtml(t("courierDelivery"))}</option>
            <option value="pickup">${escapeHtml(t("storePickup"))}</option>
          </select>
        </div>
        <div class="form-field">
          <label for="co-note">${escapeHtml(t("noteOptional"))}</label>
          <textarea id="co-note" name="note" class="form-textarea" placeholder="${escapeHtml(t("notePlaceholder"))}"></textarea>
        </div>

        <button type="submit" id="checkout-submit-btn" class="checkout-btn">
          <span>${escapeHtml(t("sendToBot"))} • ${formatEuro(total)}</span>
        </button>
      </form>
    `);

    const form = document.getElementById("checkout-form");
    form.addEventListener("submit", handleCheckoutSubmit);
  }

  async function handleCheckoutSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.target);
    const submitBtn = document.getElementById("checkout-submit-btn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = t("submittingOrder");
    }

    const items = state.cart.map((item) => {
      const p = getProductById(item.productId);
      const color = (p.colors && p.colors[item.colorIndex]) || (p.colors && p.colors[0]) || { name: "Default" };
      return {
        product_id: typeof p.id === "number" ? p.id : null,
        slug: p.slug || String(p.id),
        color: color.name,
        size: item.size,
        qty: item.qty
      };
    });

    const deliveryMethod = String(formData.get("delivery") || "courier");
    const apiBody = {
      customer_name: String(formData.get("name") || "").trim(),
      customer_phone: String(formData.get("phone") || "").trim(),
      customer_address: String(formData.get("address") || "").trim(),
      delivery_method: deliveryMethod,
      note: String(formData.get("note") || "").trim() || null,
      promo_code: state.appliedPromo && state.appliedPromo.valid ? state.appliedPromo.code : null,
      items
    };

    try {
      const res = await fetch("/api/store/orders", {
        method: "POST",
        headers: apiHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(apiBody)
      });
      const data = await res.json();
      if (!res.ok) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = `${t("sendToBot")} • ${formatEuro(getCartFinalTotal(deliveryMethod))}`;
        }
        showToast(data.detail || "Buyurtma yuborishda xatolik");
        return;
      }

      TG.hapticSuccess();
      state.orders.unshift(data);
      saveState(STORAGE_KEYS.ORDERS, state.orders.slice(0, 10));
      state.appliedPromo = null;
      clearCart();

      openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(t("orderConfirmedTitle"))}</h3>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
        </div>
        <p style="margin: 0 0 12px; font-size: 13.5px; color: var(--hint-color);">
          ${escapeHtml(t("orderConfirmedSub"))}
        </p>
        <div class="menu-group" style="margin-bottom: 14px;">
          <div class="menu-row">
            <span class="menu-row-title">${escapeHtml(t("orderNumberLabel"))}</span>
            <strong>${escapeHtml(data.order_number)}</strong>
          </div>
          <div class="menu-row">
            <span class="menu-row-title">${escapeHtml(t("total"))}</span>
            <strong>${formatEuro(data.total_amount)}</strong>
          </div>
        </div>
        <button type="button" class="checkout-btn" data-action="close-modal">${escapeHtml(t("done"))}</button>
      `);
      return;
    } catch (_) {
      // Fallback when opened completely statically outside FastAPI server
      const user = TG.getUser();
      const payload = {
        action: "order",
        store: "ATLETE TREND",
        currency: state.storeSettings.currency || "EUR",
        total: getCartFinalTotal(deliveryMethod),
        user: { id: user.id, first_name: user.first_name, username: user.username },
        customer: apiBody,
        items
      };
      TG.hapticSuccess();
      const result = TG.sendOrderData(payload);
      clearCart();
      if (result.sentViaTelegram) return;
      openModal(`
        <div class="modal-header">
          <h3 class="modal-title">${escapeHtml(t("orderSentTitle"))}</h3>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close">✕</button>
        </div>
        <pre class="payload-preview">${escapeHtml(JSON.stringify(payload, null, 2))}</pre>
        <button type="button" class="primary-cta-btn" data-action="close-modal">${escapeHtml(t("done"))}</button>
      `);
    }
  }

  /* --------------------------------------------------------------------------
     Master View Render Dispatcher
     -------------------------------------------------------------------------- */
  function renderCurrentView() {
    renderHeader();

    switch (state.view) {
      case "home":
        renderHome();
        break;
      case "shop":
        renderShop();
        break;
      case "product":
        renderProductDetail();
        break;
      case "favorites":
        renderFavorites();
        break;
      case "cart":
        renderCart();
        break;
      case "profile":
        renderProfile();
        break;
      case "about":
        renderAbout();
        break;
      case "contact":
        renderContact();
        break;
      default:
        renderHome();
    }
  }

  /* --------------------------------------------------------------------------
     Event Wiring
     -------------------------------------------------------------------------- */
  function bindEvents() {
    // Onboarding buttons & dots
    document.getElementById("btn-skip-onboarding").addEventListener("click", finishOnboarding);
    document.getElementById("btn-explore-now").addEventListener("click", finishOnboarding);
    document.querySelectorAll(".onboarding-dots .dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        TG.haptic("light");
        renderOnboardingSlide(Number(dot.dataset.slide || 0));
      });
    });

    // Bottom navigation tabs
    els.bottomNav.addEventListener("click", (e) => {
      const tab = e.target.closest(".nav-tab");
      if (!tab) return;
      TG.haptic("light");
      const target = tab.dataset.tab;
      if (target === "shop") {
        navigate("shop", { shopMode: "categories" });
      } else {
        navigate(target);
      }
    });

    // Search input
    els.searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderHome();
    });

    els.clearSearchBtn.addEventListener("click", () => {
      state.searchQuery = "";
      els.searchInput.value = "";
      renderHome();
    });

    document.getElementById("btn-open-filter").addEventListener("click", openFilterModal);
    document.getElementById("btn-hero-shop").addEventListener("click", () => {
      TG.haptic("light");
      navigate("shop", { shopMode: "catalog", category: "all" });
    });
    document.getElementById("btn-see-all").addEventListener("click", () => {
      TG.haptic("light");
      navigate("shop", { shopMode: "catalog", category: "all" });
    });

    // Modal backdrop close
    els.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === els.modalBackdrop) {
        closeModal();
      }
    });

    // Delegated clicks inside App Shell
    document.getElementById("app").addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (actionEl) {
        const action = actionEl.dataset.action;
        if (action === "go-back") return goBack();
        if (action === "goto-profile") {
          TG.haptic("light");
          return navigate("profile");
        }
        if (action === "goto-about") {
          TG.haptic("light");
          return navigate("about");
        }
        if (action === "goto-contact") {
          TG.haptic("light");
          return navigate("contact");
        }
        if (action === "replay-onboarding") {
          TG.haptic("light");
          return showOnboarding();
        }
        if (action === "browse-shop") {
          TG.haptic("light");
          return navigate("shop", { shopMode: "categories" });
        }
        if (action === "open-notifications") return openNotificationsModal();
        if (action === "open-size-guide") return openSizeGuideModal();
        if (action === "close-modal") return closeModal();
        if (action === "open-checkout") return openCheckoutModal();
        if (action === "apply-promo") {
          const input = document.getElementById("cart-promo-input");
          return applyPromoCode(input ? input.value : "");
        }
        if (action === "remove-promo") {
          state.appliedPromo = null;
          renderCart();
          syncTelegramChrome();
          return;
        }
        if (action === "clear-cart") {
          state.appliedPromo = null;
          return clearCart();
        }
        if (action === "add-to-cart") return addDetailProductToCart();
        if (action === "toggle-fav") {
          e.stopPropagation();
          return toggleFavorite(actionEl.dataset.productId);
        }
        if (action === "toggle-detail-fav") {
          return toggleFavorite(state.detail.productId);
        }
        if (action === "share-product") {
          TG.haptic("light");
          const p = getProductById(state.detail.productId);
          if (!TG.showAlert(`${p.name} — ${formatEuro(p.price)}`)) {
            showToast(`${p.name} • ${formatEuro(p.price)}`);
          }
          return;
        }
        if (action === "detail-qty-dec") {
          TG.haptic("light");
          if (state.detail.qty > 1) {
            state.detail.qty -= 1;
            renderProductDetail();
            syncTelegramChrome();
          }
          return;
        }
        if (action === "detail-qty-inc") {
          TG.haptic("light");
          state.detail.qty += 1;
          renderProductDetail();
          syncTelegramChrome();
          return;
        }
        if (action === "cart-dec") return updateCartQty(Number(actionEl.dataset.index), -1);
        if (action === "cart-inc") return updateCartQty(Number(actionEl.dataset.index), 1);
        if (action === "cart-remove") {
          const idx = Number(actionEl.dataset.index);
          const item = state.cart[idx];
          if (item) updateCartQty(idx, -item.qty);
          return;
        }
        if (action === "open-directions") {
          TG.haptic("light");
          const url = "https://maps.google.com/?q=Tashkent+Amir+Temur+Avenue";
          if (TG.raw && typeof TG.raw.openLink === "function" && TG.isTelegramEnv()) {
            TG.raw.openLink(url);
          } else {
            window.open(url, "_blank", "noopener,noreferrer");
          }
          return;
        }
      }

      // Brand pill click
      const brandBtn = e.target.closest("[data-brand]");
      if (brandBtn) {
        TG.haptic("light");
        state.activeBrand = brandBtn.dataset.brand;
        renderHome();
        return;
      }

      // Category card click
      const catCard = e.target.closest("[data-category]");
      if (catCard) {
        TG.haptic("light");
        state.activeCategory = catCard.dataset.category;
        state.shopMode = "catalog";
        renderCurrentView();
        syncTelegramChrome();
        return;
      }

      // Catalog filter pill click
      const filterPill = e.target.closest("[data-filter-cat]");
      if (filterPill) {
        TG.haptic("light");
        state.activeCategory = filterPill.dataset.filterCat;
        renderShop();
        renderHeader();
        return;
      }

      // Sort option click
      const sortBtn = e.target.closest("[data-sort-by]");
      if (sortBtn) {
        TG.haptic("light");
        state.sortBy = sortBtn.dataset.sortBy;
        closeModal();
        renderCurrentView();
        return;
      }

      // Product Detail: Size selection
      const sizeBtn = e.target.closest("[data-size]");
      if (sizeBtn) {
        TG.haptic("light");
        state.detail.size = Number(sizeBtn.dataset.size);
        renderProductDetail();
        return;
      }

      // Product Detail: Color / thumbnail selection
      const colorBtn = e.target.closest("[data-color-index]");
      if (colorBtn) {
        TG.haptic("light");
        state.detail.colorIndex = Number(colorBtn.dataset.colorIndex);
        renderProductDetail();
        return;
      }

      // Language toggle
      const langBtn = e.target.closest("[data-set-lang]");
      if (langBtn) {
        TG.haptic("light");
        state.lang = langBtn.dataset.setLang;
        saveState(STORAGE_KEYS.LANG, state.lang);
        applyStaticTranslations();
        renderCurrentView();
        return;
      }

      // Theme preview toggle
      const themeBtn = e.target.closest("[data-set-theme]");
      if (themeBtn) {
        TG.haptic("light");
        TG.setManualTheme(themeBtn.dataset.setTheme);
        renderProfile();
        return;
      }

      // Product card or Cart thumbnail click -> open Product Detail
      const productCard = e.target.closest("[data-product-id]");
      if (productCard) {
        openProductDetail(productCard.dataset.productId);
      }
    });

    // Listen to Telegram theme changes dynamically
    window.addEventListener("atlete:themeChanged", () => {
      if (state.view === "profile") {
        renderProfile();
      }
      requestAnimationFrame(() => syncNavPill(false));
    });

    // Keep floating Liquid Glass navbar pill aligned on resize
    if (typeof ResizeObserver === "function" && els.bottomNav) {
      const navObserver = new ResizeObserver(() => syncNavPill(false));
      navObserver.observe(els.bottomNav);
    } else {
      window.addEventListener("resize", () => syncNavPill(false));
    }

    // Apple Liquid Glass scroll-down compacting behavior
    window.addEventListener(
      "scroll",
      () => {
        if (els.bottomNav.classList.contains("hidden")) return;
        const y = Math.max(0, window.scrollY || window.pageYOffset || 0);
        const delta = y - lastScrollY;
        if (y < 48 || delta < -8) {
          setBottomNavCompact(false);
        } else if (y > 110 && delta > 10) {
          setBottomNavCompact(true);
        }
        lastScrollY = y;
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */
  function bootstrap() {
    TG.init();
    applyStaticTranslations();
    updateCartBadge();
    bindEvents();
    loadStoreCatalogFromApi();

    const hasOnboarded = localStorage.getItem(STORAGE_KEYS.ONBOARDED) === "1";
    if (!hasOnboarded) {
      showOnboarding();
    } else {
      els.viewOnboarding.classList.add("hidden");
      els.mainShell.classList.remove("hidden");
      navigate("home");
      requestAnimationFrame(() => syncNavPill(false));
    }
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
