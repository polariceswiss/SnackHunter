/* Shared EN/ES for caja + cocina desks — modern top switcher. */
(function (root) {
  var STORE = "sh.deskLang";
  var dict = {
    es: {
      langEs: "ES",
      langEn: "EN",
      live: "Live",
      bridge: "Puente…",
      out: "Salir",
      kitchenCrew: "Kitchen Crew",
      bigBoss: "The Big Boss",
      barSub: "Caja · puente vivo",
      crewSub: "Cocina · cola viva",
      tabPedidos: "Pedidos",
      tabPorCobrar: "Por cobrar",
      tabPorCerrar: "Pendientes por recoger",
      tabHistorial: "Historial",
      tabCarta: "Carta",
      tabCasa: "Casa",
      tabCola: "Cola",
      tabPend: "Pendientes por recoger",
      panel: "Panel",
      liveQueue: "Cola en vivo.",
      statUnpaid: "Por cobrar",
      statPrep: "Preparando",
      statCook: "En cola",
      statReady: "Por recoger",
      payTitle: "Pendientes de pago.",
      payLede: "Efectivo / Zelle / tarjeta esperan aquí. Confirma el cobro para mandar a cocina e imprimir.",
      closeTitle: "Listos de cocina.",
      closeLede: "Pedidos listos esperando entrega/recogida. Ciérralos aquí — no ocupan la cola de cocina.",
      closeAllReady: "Cerrar todos",
      statNotes: "Con notas",
      chatTitle: "Snack",
      chatClose: "Cerrar",
      chatPlaceholder: "Escribe a Kitchen Crew…",
      chatSend: "Enviar",
      chatPlaceholderCrew: "Escribe a The Big Boss…",
      readyStar: "¡Listo!",
      closedStar: "Cerrado",
      newOrder: "Nuevo pedido",
      newOrderPay: "Nuevo pedido · por cobrar",
      newOrderCook: "Nuevo en cocina",
      toastPrep: "preparando",
      toastReady: "LISTO → Pendientes por recoger",
      toastReadyNotes: "LISTO · notas → Pendientes",
      toastChatCrew: "Kitchen Crew · mensaje nuevo"
    },
    en: {
      langEs: "ES",
      langEn: "EN",
      live: "Live",
      bridge: "Bridge…",
      out: "Sign out",
      kitchenCrew: "Kitchen Crew",
      bigBoss: "The Big Boss",
      barSub: "Cashier · live bridge",
      crewSub: "Kitchen · live rail",
      tabPedidos: "Orders",
      tabPorCobrar: "Unpaid",
      tabPorCerrar: "Ready for pickup",
      tabHistorial: "History",
      tabCarta: "Menu book",
      tabCasa: "House",
      tabCola: "Queue",
      tabPend: "Ready for pickup",
      panel: "Board",
      liveQueue: "Live queue.",
      statUnpaid: "Unpaid",
      statPrep: "Cooking",
      statCook: "In queue",
      statReady: "Pickup",
      payTitle: "Awaiting payment.",
      payLede: "Cash / Zelle / card wait here. Confirm payment to send to kitchen and print.",
      closeTitle: "Kitchen ready.",
      closeLede: "Ready tickets waiting for pickup/delivery. Close them here — they stay out of the cook queue.",
      closeAllReady: "Close all",
      statNotes: "Notes",
      chatTitle: "Snack",
      chatClose: "Close",
      chatPlaceholder: "Message Kitchen Crew…",
      chatSend: "Send",
      chatPlaceholderCrew: "Message The Big Boss…",
      readyStar: "Ready!",
      closedStar: "Closed",
      newOrder: "New order",
      newOrderPay: "New order · unpaid",
      newOrderCook: "New in kitchen",
      toastPrep: "cooking",
      toastReady: "READY → Pickup tab",
      toastReadyNotes: "READY · notes → Pickup",
      toastChatCrew: "Kitchen Crew · new message"
    }
  };

  function getLang() {
    try {
      var v = localStorage.getItem(STORE);
      if (v === "en" || v === "es") return v;
    } catch (e) {}
    return "es";
  }

  function setLang(lang) {
    lang = lang === "en" ? "en" : "es";
    try { localStorage.setItem(STORE, lang); } catch (e) {}
    apply(lang);
    try {
      document.dispatchEvent(new CustomEvent("sh:desk-lang", { detail: { lang: lang } }));
    } catch (e) {}
    return lang;
  }

  function t(key, lang) {
    lang = lang || getLang();
    var pack = dict[lang] || dict.es;
    return pack[key] != null ? pack[key] : (dict.es[key] || key);
  }

  function apply(lang) {
    lang = lang || getLang();
    document.documentElement.setAttribute("data-desk-lang", lang);
    document.documentElement.lang = lang === "en" ? "en" : "es";
    document.querySelectorAll("[data-desk]").forEach(function (node) {
      var key = node.getAttribute("data-desk");
      if (!key) return;
      var val = t(key, lang);
      if (node.tagName === "INPUT" || node.tagName === "TEXTAREA") {
        node.setAttribute("placeholder", val);
      } else {
        node.textContent = val;
      }
    });
    document.querySelectorAll(".desk-lang-btn").forEach(function (btn) {
      btn.classList.toggle("is-on", btn.getAttribute("data-lang") === lang);
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === lang ? "true" : "false");
    });
  }

  function mount(bar) {
    if (!bar || bar.querySelector(".desk-lang")) return;
    var wrap = document.createElement("div");
    wrap.className = "desk-lang";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Language");
    wrap.innerHTML =
      '<button type="button" class="desk-lang-btn" data-lang="es" aria-pressed="false">ES</button>' +
      '<button type="button" class="desk-lang-btn" data-lang="en" aria-pressed="false">EN</button>';
    wrap.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-lang]");
      if (!btn) return;
      setLang(btn.getAttribute("data-lang"));
    });
    bar.appendChild(wrap);
    apply(getLang());
  }

  root.SHDeskI18n = { getLang: getLang, setLang: setLang, t: t, apply: apply, mount: mount };
})(window);
