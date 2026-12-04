/* ==========================================================================
   ATLETE TREND — Telegram Mini App (WebApp) SDK Wrapper
   Covers: ready, expand, initDataUnsafe.user, colorScheme, themeChanged,
           MainButton, BackButton, HapticFeedback, sendData, showAlert, close
   ========================================================================== */

(function () {
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  let mainButtonHandler = null;
  let backButtonHandler = null;
  let manualThemeOverride = null;

  function isTelegramEnv() {
    return Boolean(tg && tg.platform && tg.platform !== "unknown");
  }

  function supports(minVersion) {
    return Boolean(
      isTelegramEnv() &&
      tg &&
      typeof tg.isVersionAtLeast === "function" &&
      tg.isVersionAtLeast(minVersion)
    );
  }

  function applyTheme(scheme) {
    const resolved = scheme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", resolved);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const bg =
        (tg && tg.themeParams && tg.themeParams.bg_color) ||
        (resolved === "dark" ? "#111215" : "#ffffff");
      metaTheme.setAttribute("content", bg);
    }

    if (isTelegramEnv()) {
      try {
        if (typeof tg.setHeaderColor === "function") {
          tg.setHeaderColor("bg_color");
        }
        if (typeof tg.setBackgroundColor === "function") {
          tg.setBackgroundColor("bg_color");
        }
      } catch (_) {
        // Ignore on older Telegram clients
      }
    }
  }

  function init() {
    if (tg) {
      try {
        tg.ready();
        tg.expand();
      } catch (_) {
        // Safe guard outside Telegram
      }

      const initialScheme = tg.colorScheme || "light";
      applyTheme(initialScheme);

      if (typeof tg.onEvent === "function") {
        tg.onEvent("themeChanged", () => {
          if (!manualThemeOverride) {
            applyTheme(tg.colorScheme || "light");
            window.dispatchEvent(new CustomEvent("atlete:themeChanged"));
          }
        });
      }

      if (isTelegramEnv() && tg.MainButton && typeof tg.MainButton.onClick === "function") {
        tg.MainButton.onClick(() => {
          if (typeof mainButtonHandler === "function") {
            mainButtonHandler();
          }
        });
      }

      if (supports("6.1") && tg.BackButton && typeof tg.BackButton.onClick === "function") {
        tg.BackButton.onClick(() => {
          if (typeof backButtonHandler === "function") {
            backButtonHandler();
          }
        });
      }
    } else {
      applyTheme("light");
    }
  }

  function setManualTheme(scheme) {
    manualThemeOverride = scheme;
    applyTheme(scheme);
  }

  function getTheme() {
    return document.documentElement.getAttribute("data-theme") || "light";
  }

  function getUser() {
    const user = tg && tg.initDataUnsafe ? tg.initDataUnsafe.user : null;
    if (user && user.id) {
      return {
        isReal: true,
        id: user.id,
        first_name: user.first_name || "Sneaker",
        last_name: user.last_name || "",
        username: user.username || "",
        photo_url: user.photo_url || "",
        language_code: user.language_code || "en"
      };
    }

    return {
      isReal: false,
      id: 0,
      first_name: "Guest",
      last_name: "Shopper",
      username: "atlete_guest",
      photo_url: "",
      language_code: "en"
    };
  }

  function haptic(style = "light") {
    if (!supports("6.1")) return;
    try {
      if (tg && tg.HapticFeedback && typeof tg.HapticFeedback.impactOccurred === "function") {
        tg.HapticFeedback.impactOccurred(style);
      }
    } catch (_) {
      // Ignore if unsupported
    }
  }

  function hapticSuccess() {
    if (!supports("6.1")) return;
    try {
      if (tg && tg.HapticFeedback && typeof tg.HapticFeedback.notificationOccurred === "function") {
        tg.HapticFeedback.notificationOccurred("success");
      }
    } catch (_) {
      // Ignore if unsupported
    }
  }

  function setMainButton({ visible, text, onClick }) {
    mainButtonHandler = onClick || null;
    if (!tg || !tg.MainButton || !isTelegramEnv()) {
      return;
    }

    try {
      if (visible) {
        if (text) {
          tg.MainButton.setText(text);
        }
        tg.MainButton.show();
      } else {
        tg.MainButton.hide();
      }
    } catch (_) {
      // Ignore unsupported versions
    }
  }

  function setBackButton({ visible, onClick }) {
    backButtonHandler = onClick || null;
    if (!supports("6.1") || !tg.BackButton) {
      return;
    }

    try {
      if (visible) {
        tg.BackButton.show();
      } else {
        tg.BackButton.hide();
      }
    } catch (_) {
      // Ignore unsupported versions
    }
  }

  function showAlert(message) {
    if (isTelegramEnv() && tg && typeof tg.showAlert === "function") {
      try {
        tg.showAlert(message);
        return true;
      } catch (_) {
        // Fallback below
      }
    }
    return false;
  }

  function sendOrderData(payloadObject) {
    const jsonString = JSON.stringify(payloadObject);

    if (isTelegramEnv() && tg && typeof tg.sendData === "function") {
      try {
        tg.sendData(jsonString);
        return { sentViaTelegram: true, payload: jsonString };
      } catch (err) {
        return { sentViaTelegram: false, error: err && err.message ? err.message : "sendData unavailable", payload: jsonString };
      }
    }

    return { sentViaTelegram: false, previewMode: true, payload: jsonString };
  }

  function getInitData() {
    return tg && typeof tg.initData === "string" ? tg.initData : "";
  }

  function close() {
    if (isTelegramEnv() && tg && typeof tg.close === "function") {
      try {
        tg.close();
      } catch (_) {
        // Ignore outside Telegram
      }
    }
  }

  window.TG_APP = {
    raw: tg,
    init,
    isTelegramEnv,
    getInitData,
    getUser,
    getTheme,
    setManualTheme,
    haptic,
    hapticSuccess,
    setMainButton,
    setBackButton,
    showAlert,
    sendOrderData,
    close
  };
})();
