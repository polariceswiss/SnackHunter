(function () {
  "use strict";

  var AGENT_ID = "agent_0201m882mk8xf57sqc05ee2k7mz9";
  var widgetEl = null;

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
    if (!window.SH || typeof SH.requireGoogle !== "function") return false;
    var cfg = typeof SH.settings === "function" ? SH.settings() : {};
    var client = (cfg.googleClientId || (SH.HOUSE && SH.HOUSE.googleClientId) || "").trim();
    if (!client) return false;
    if (SH.requireGoogle()) return false;
    document.dispatchEvent(new CustomEvent("sh:need-google"));
    return true;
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
    var detail = event.detail || {};
    var config = detail.config || (detail.config = {});
    config.clientTools = Object.assign({}, config.clientTools, clientTools());
    var vars = dynamicVars();
    config.dynamicVariables = Object.assign({}, config.dynamicVariables || {}, vars);
    // Newer widget shapes
    config.dynamic_variables = Object.assign({}, config.dynamic_variables || {}, vars);
    applyDynamicVars(widgetEl || event.target);
  }

  window.addEventListener("elevenlabs-convai:call", wireCall);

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

  function refreshGuestOnWidget() {
    applyDynamicVars(widgetEl || document.querySelector("elevenlabs-convai"));
  }

  document.addEventListener("sh:profile", refreshGuestOnWidget);
  window.addEventListener("storage", function (event) {
    if (event.key === "sh.profile") refreshGuestOnWidget();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountWidget);
  } else {
    mountWidget();
  }
})();
