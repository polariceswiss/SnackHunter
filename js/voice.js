(function () {
  "use strict";

  var AGENT_ID = "agent_0201m882mk8xf57sqc05ee2k7mz9";
  var widgetEl = null;
  var gateEl = null;

  function parseItems(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (typeof raw === "string") {
      try {
        var parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : parsed && parsed.items ? parsed.items : [];
      } catch (err) {
        return [];
      }
    }
    if (raw.items) return parseItems(raw.items);
    return [];
  }

  function googleClientId() {
    try {
      var cfg = typeof SH !== "undefined" && typeof SH.settings === "function" ? SH.settings() : {};
      return String(
        (cfg && cfg.googleClientId) ||
        (SH.HOUSE && SH.HOUSE.googleClientId) ||
        ""
      ).trim();
    } catch (e) {
      return "";
    }
  }

  function isGoogleIn() {
    return !!(window.SH && typeof SH.requireGoogle === "function" && SH.requireGoogle());
  }

  function mustLoginToTalk() {
    return !!googleClientId() && !isGoogleIn();
  }

  function demandLogin() {
    document.dispatchEvent(new CustomEvent("sh:need-google", {
      detail: { reason: "voice" }
    }));
  }

  function guestName() {
    try {
      var who = window.SH && typeof SH.profile === "function" ? SH.profile() : null;
      if (!who || !who.google) return "";
      var raw = String(who.name || "").trim();
      if (!raw) return "";
      return raw.split(/\s+/)[0];
    } catch (e) {
      return "";
    }
  }

  function dynamicVars() {
    var name = guestName();
    // first_message is: Welcome to Snack Hunter Cafeteria{{user_name}}. …
    // so pass ", Maria" or "" (never invent a name).
    var prices = "";
    var allergy = "";
    var allergyAsked = false;
    try {
      if (window.SH && typeof SH.livePriceDigest === "function") prices = SH.livePriceDigest();
      if (window.SH && typeof SH.getAllergy === "function") allergy = SH.getAllergy() || "";
      if (window.SH && typeof SH.allergyAsked === "function") allergyAsked = !!SH.allergyAsked();
    } catch (e) {}
    return {
      user_name: name ? (", " + name) : "",
      guest_first_name: name || "",
      live_prices: prices,
      guest_allergy: allergy,
      allergy_asked: allergyAsked ? "yes" : "no"
    };
  }

  function applyDynamicVars(el) {
    if (!el) return;
    try {
      el.setAttribute("dynamic-variables", JSON.stringify(dynamicVars()));
    } catch (e) {}
  }

  function googleBlocked() {
    if (!mustLoginToTalk()) return false;
    demandLogin();
    return true;
  }

  function killCall(target) {
    var el = target || widgetEl || document.querySelector("elevenlabs-convai");
    if (!el) return;
    try {
      if (typeof el.endSession === "function") el.endSession();
    } catch (e) {}
    try {
      if (typeof el.shadowRoot !== "undefined" && el.shadowRoot) {
        var endBtn = el.shadowRoot.querySelector('[aria-label*="End"], [aria-label*="Hang"], button[class*="end"]');
        if (endBtn) endBtn.click();
      }
    } catch (e) {}
  }

  function openCartWithItems(parameters) {
    if (googleBlocked()) {
      return JSON.stringify({
        ok: false,
        need_google: true,
        message: "Guest must sign in with Google on the page before cart tools. Ask them to tap Continue with Google, then retry."
      });
    }
    var items = parseItems(parameters && (parameters.items || parameters));
    if (!window.SH || typeof SH.stageItems !== "function") {
      return JSON.stringify({
        ok: false,
        error: "Cart bridge not ready. Ask the guest to open the basket on the site."
      });
    }
    var result = SH.stageItems(items);
    var added = typeof result === "number" ? result : (result.added || 0);
    var updated = result && result.updated ? result.updated : 0;
    var flash = result && result.flash ? result.flash : [];
    setTimeout(function () {
      document.dispatchEvent(new CustomEvent("sh:open-cart"));
      if (flash.length) {
        document.dispatchEvent(new CustomEvent("sh:cart-flash", {
          detail: { index: Math.max(0, SH.cart().length - 1), flash: flash }
        }));
      }
    }, 850);
    return JSON.stringify({
      ok: true,
      added: added,
      updated: updated,
      cart_count: SH.cart().length,
      written: flash,
      paid: false,
      placed: false,
      message: updated && !added
        ? "Cart already had those items — updated them, did NOT duplicate. Drawer opened. Do not add again when repeating the order."
        : "Items staged into the guest cart. Drawer opened. Guest reviews and pays themselves. Do not claim paid or sent. Do not call this again just to repeat the ticket."
    });
  }

  function writeSpokenParts(parameters) {
    if (googleBlocked()) {
      return JSON.stringify({
        ok: false,
        need_google: true,
        message: "Guest must sign in with Google before writing items to the cart. Ask them to sign in on the page."
      });
    }
    var raw = parameters || {};
    if (raw.allergy != null || raw.none_allergy === true) {
      setGuestAllergy({ allergy: raw.allergy, none: raw.none_allergy });
    }
    if (!window.SH || typeof SH.syncSpoken !== "function") {
      return JSON.stringify({ ok: false, error: "Cart bridge not ready." });
    }
    var res = SH.syncSpoken(raw);
    setTimeout(function () {
      document.dispatchEvent(new CustomEvent("sh:open-cart"));
    }, 850);
    return JSON.stringify({
      ok: !!res.ok,
      index: res.index,
      written: res.flash || [],
      cart_count: res.cart_count || SH.cart().length,
      paid: false,
      placed: false,
      message:
        "Opened the product on the menu, wrote the spoken parts into the cart. Guest can still edit. Do not claim payment done."
    });
  }

  function navigateMenuSection(parameters) {
    var raw = parameters || {};
    var target = raw.section || raw.id || raw.name || raw.target || "";
    if (!window.SH || typeof SH.goToSection !== "function") {
      return JSON.stringify({ ok: false, error: "Nav bridge not ready." });
    }
    var res = SH.goToSection(target, { expand: true });
    return JSON.stringify({
      ok: !!res.ok,
      section: res.section || null,
      itemId: res.itemId || null,
      expanded: !!res.expanded,
      message: res.ok
        ? (res.itemId
          ? "Opened and expanded " + res.itemId + " on the page in section " + res.section + "."
          : "Scrolled the page to the " + res.section + " menu section so the guest can browse it.")
        : "Unknown section or item. Use section ids (desayuno, jugos…) or exact menu item ids (bistec, jugo-pina…)."
    });
  }

  function setGuestAllergy(parameters) {
    var raw = parameters || {};
    var value = raw.allergy != null ? raw.allergy : (raw.items || raw.text || raw.value || "");
    if (Array.isArray(value)) value = value.join(", ");
    if (!window.SH || typeof SH.setAllergy !== "function") {
      return JSON.stringify({ ok: false, error: "Allergy bridge not ready." });
    }
    var none = raw.none === true || raw.none === "true" || /^(no|none|nada|sin)$/i.test(String(value || "").trim());
    var res = SH.setAllergy(none ? "no" : value);
    return JSON.stringify({
      ok: true,
      allergy: res.allergy || "",
      none: !!res.none,
      asked: true,
      message: res.none
        ? "Marked no allergies. Do NOT ask again this visit. Continue the order."
        : "Saved allergy banner: ALÉRGICO A: " + res.allergy + ". It shows in CAPS on the ticket — not as a normal note. Do NOT ask again this visit."
    });
  }

  function clientTools() {
    return {
      open_cart_with_items: function (parameters) {
        return openCartWithItems(parameters || {});
      },
      write_spoken_parts: function (parameters) {
        return writeSpokenParts(parameters || {});
      },
      navigate_menu_section: function (parameters) {
        return navigateMenuSection(parameters || {});
      },
      set_guest_allergy: function (parameters) {
        return setGuestAllergy(parameters || {});
      }
    };
  }

  window.elevenlabsConvaiClientTools = Object.assign(
    {},
    window.elevenlabsConvaiClientTools || {},
    clientTools()
  );

  function wireCall(event) {
    if (mustLoginToTalk()) {
      try {
        if (event.cancelable) event.preventDefault();
        event.stopImmediatePropagation();
      } catch (e) {}
      demandLogin();
      setTimeout(function () { killCall(event.target); }, 0);
      setTimeout(function () { killCall(event.target); }, 400);
      return;
    }
    var detail = event.detail || {};
    var config = detail.config || (detail.config = {});
    config.clientTools = Object.assign({}, config.clientTools, clientTools());
    var vars = dynamicVars();
    config.dynamicVariables = Object.assign({}, config.dynamicVariables || {}, vars);
    config.dynamic_variables = Object.assign({}, config.dynamic_variables || {}, vars);
    applyDynamicVars(widgetEl || event.target);
  }

  window.addEventListener("elevenlabs-convai:call", wireCall, true);

  function removeGate() {
    if (gateEl && gateEl.parentNode) gateEl.parentNode.removeChild(gateEl);
    gateEl = null;
  }

  function removeWidget() {
    var nodes = document.querySelectorAll("elevenlabs-convai");
    nodes.forEach(function (node) {
      try { killCall(node); } catch (e) {}
      if (node.parentNode) node.parentNode.removeChild(node);
    });
    widgetEl = null;
  }

  function mountGate() {
    if (gateEl && document.body.contains(gateEl)) return;
    removeGate();
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "sh-voice-gate";
    btn.className = "sh-voice-gate";
    btn.setAttribute("aria-label", "Sign in with Google to talk to Snack AI");
    btn.innerHTML =
      '<img src="assets/logo-circle-512.png" alt="" width="52" height="52">' +
      "<span>Entrar para hablar</span>";
    btn.addEventListener("click", function (event) {
      event.preventDefault();
      demandLogin();
    });
    document.body.appendChild(btn);
    gateEl = btn;
  }

  function mountWidget() {
    if (document.querySelector("elevenlabs-convai")) {
      widgetEl = document.querySelector("elevenlabs-convai");
      applyDynamicVars(widgetEl);
      return;
    }
    var el = document.createElement("elevenlabs-convai");
    el.setAttribute("agent-id", AGENT_ID);
    el.setAttribute("variant", "compact");
    el.setAttribute("action-text", "Order with Snack AI");
    el.setAttribute("avatar-image-url", "assets/logo-circle-512.png");
    applyDynamicVars(el);
    el.className = "sh-voice-orb";
    el.addEventListener("elevenlabs-convai:call", wireCall);
    document.body.appendChild(el);
    widgetEl = el;
  }

  function syncVoiceAccess() {
    document.documentElement.classList.toggle("sh-authed", isGoogleIn());
    if (mustLoginToTalk()) {
      removeWidget();
      mountGate();
      return;
    }
    removeGate();
    mountWidget();
  }

  function refreshGuestOnWidget() {
    applyDynamicVars(widgetEl || document.querySelector("elevenlabs-convai"));
    syncVoiceAccess();
  }

  document.addEventListener("sh:profile", refreshGuestOnWidget);
  window.addEventListener("storage", function (event) {
    if (event.key === "sh.profile") refreshGuestOnWidget();
  });

  function boot() {
    // Wait a tick so house.js settings / profile are ready.
    setTimeout(syncVoiceAccess, 0);
    setTimeout(syncVoiceAccess, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
