(function () {
  var SH = window.SH;
  var HOUSE = SH.HOUSE;
  var map, layer;

  var deskReady = false;

  function showDesk() {
    if (deskReady) return;
    deskReady = true;
    try { sessionStorage.setItem("sh.caja", "1"); } catch (e) {}
    var lock = document.getElementById("lock");
    var desk = document.getElementById("desk");
    if (lock) lock.hidden = true;
    if (desk) {
      desk.hidden = false;
      desk.classList.remove("is-enter");
      void desk.offsetWidth;
      desk.classList.add("is-enter");
    }
    fillHouse();
    fillPrices();
    var fab = document.getElementById("chat-fab");
    if (fab) {
      fab.hidden = false;
      fab.classList.add("is-alive");
    }
    if (window.SHDeskI18n && typeof SHDeskI18n.mount === "function") {
      var bar = document.querySelector("#desk > .bar");
      if (bar) SHDeskI18n.mount(bar);
    }
    // Drop stale seed demos that used to reopen the print dialog on every reload.
    try {
      if (typeof SH.clearTestOrders === "function") {
        /* keep user sims unless they ask — only wipe server seed leftovers below */
      }
      var local = JSON.parse(localStorage.getItem("sh.orders") || "[]");
      if (Array.isArray(local) && local.length) {
        var cleaned = local.filter(function (o) {
          if (!o || !o.id) return false;
          return String(o.id).indexOf("SH-TEST") !== 0;
        });
        if (cleaned.length !== local.length) {
          localStorage.setItem("sh.orders", JSON.stringify(cleaned));
        }
      }
    } catch (e) {}
    switchTab("pedidos");
    refresh();
    refreshChat();
    armRealtime();
    // Map must init after desk is visible or Leaflet gets a 0×0 box.
    setTimeout(mountMap, 40);
    setTimeout(mountMap, 400);
  }

  function openDesk() {
    try {
      new Audio("assets/sfx/bell-new.wav").load();
      new Audio("assets/sfx/bell-ready.wav").load();
    } catch (e) {}
    var lock = document.getElementById("lock");
    if (lock && !lock.hidden) {
      lock.classList.add("is-leaving");
      setTimeout(showDesk, 420);
    } else {
      showDesk();
    }
  }

  var chatSeen = 0;
  var chatUnread = 0;
  var ROLE = "boss";
  var BOSS_PRESETS = [
    "Pedido nuevo · revisa cola",
    "Cliente en mostrador",
    "¿Cuánto falta?",
    "Prioriza este pedido",
    "Cancelado · no prepares",
    "Pago confirmado · adelante",
    "Carrito saliendo",
    "OK · recibido",
    "Imprime de nuevo",
    "Gracias"
  ];
  var expanded = {};
  var allOrders = [];
  var ledgerRange = "day";
  var seenKitchen = {};
  var stopRealtime = null;
  var realtimeHandle = null;
  var activeTab = "pedidos";
  var calCursor = new Date();
  var calSelected = "";
  var starTimer = null;
  calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth(), 1);

  function showStar(label) {
    var burst = document.getElementById("star-burst");
    var text = document.getElementById("star-label");
    if (!burst) return;
    if (text) text.textContent = label || "¡Listo!";
    clearTimeout(starTimer);
    burst.hidden = false;
    burst.classList.remove("is-on");
    void burst.offsetWidth;
    burst.classList.add("is-on");
    starTimer = setTimeout(function () {
      burst.classList.remove("is-on");
      burst.hidden = true;
    }, 2000);
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function tileLayer(Leaflet) {
    // Esri dark gray — no API key (CARTO basemaps now require one).
    return Leaflet.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 16
      }
    );
  }

  var pinRevealed = false;

  function paintCurrentPin() {
    var node = document.getElementById("current-pin");
    var btn = document.getElementById("reveal-pin");
    var pin = String((SH.settings() && SH.settings().pin) || HOUSE.pin || "");
    if (!node) return;
    node.textContent = pinRevealed ? pin : "••••";
    if (btn) btn.textContent = pinRevealed ? "Ocultar" : "Mostrar";
  }

  function fillHouse() {
    var cfg = SH.settings();
    document.getElementById("delivery").checked = cfg.delivery;
    document.getElementById("fee").value = (cfg.fee / 100).toFixed(2);
    document.getElementById("tax").value = Math.round(cfg.tax * 1000) / 10;
    document.getElementById("zelle").value = cfg.zelle || "";
    var gid = cfg.googleClientId || HOUSE.googleClientId || "";
    var googleInput = document.getElementById("google-client");
    googleInput.value = gid;
    if (gid) {
      googleInput.placeholder = "Conectado desde la casa / Desktop";
    }
    document.getElementById("new-pin").value = "";
    document.getElementById("new-pin").placeholder = "Nueva (vacío = no cambiar)";
    paintCurrentPin();
  }

  function wirePinEye(inputId, btnId) {
    var input = document.getElementById(inputId);
    var btn = document.getElementById(btnId);
    if (!input || !btn) return;
    btn.addEventListener("click", function () {
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-label", show ? "Ocultar clave" : "Mostrar clave");
    });
  }

  function pinHeaders() {
    var pin = "";
    try { pin = sessionStorage.getItem("sh.cajaPin") || ""; } catch (e) {}
    return { "X-House-Pin": pin, "Content-Type": "application/json" };
  }

  function chatOpen() {
    var panel = document.getElementById("chat");
    return !!(panel && !panel.hidden);
  }

  function paintChatPresets() {
    var box = document.getElementById("chat-presets");
    if (!box) return;
    box.innerHTML = BOSS_PRESETS.map(function (text) {
      return '<button type="button" class="chat-chip" data-preset="' + escapeHtml(text) + '">' + escapeHtml(text) + "</button>";
    }).join("");
  }

  function setChatOpen(open) {
    var panel = document.getElementById("chat");
    var fab = document.getElementById("chat-fab");
    var scrim = document.getElementById("chat-scrim");
    if (panel) panel.hidden = !open;
    if (scrim) scrim.hidden = !open;
    if (fab) {
      fab.classList.toggle("is-open", !!open);
      fab.classList.add("is-alive");
    }
    if (open) {
      chatUnread = 0;
      paintChatBadge();
      paintChatPresets();
      refreshChat();
      setTimeout(function () {
        var input = document.getElementById("chat-text");
        if (input) input.focus();
      }, 40);
    }
  }

  function pulseChat(kind) {
    var fab = document.getElementById("chat-fab");
    if (!fab) return;
    fab.classList.add("is-alive");
    fab.classList.remove("is-hot", "is-ping");
    void fab.offsetWidth;
    if (kind === "hot" || kind === "ping") {
      fab.classList.add(kind === "ping" ? "is-ping" : "is-hot");
      setTimeout(function () {
        if (!chatUnread || chatOpen()) fab.classList.remove("is-hot", "is-ping");
      }, 1600);
    }
  }

  function paintChatBadge() {
    var badge = document.getElementById("chat-badge");
    var fab = document.getElementById("chat-fab");
    if (!badge || !fab) return;
    fab.classList.add("is-alive");
    if (chatUnread > 0 && !chatOpen()) {
      badge.hidden = false;
      badge.textContent = chatUnread > 9 ? "9+" : String(chatUnread);
      fab.classList.add("is-ping");
    } else {
      badge.hidden = true;
      fab.classList.remove("is-ping", "is-hot");
    }
  }

  function refreshChat() {
    var loader = typeof SH.loadChat === "function"
      ? SH.loadChat()
      : fetch("/api/chat", { headers: pinHeaders() }).then(function (res) {
        if (!res.ok) throw new Error("no");
        return res.json();
      }).catch(function () { return []; });
    return loader.then(function (data) {
      paintChat(Array.isArray(data) ? data : []);
    });
  }

  function paintChat(msgs) {
    var log = document.getElementById("chat-log");
    if (!log) return;
    msgs = msgs || [];
    if (msgs.length > chatSeen && chatSeen > 0) {
      var last = msgs[msgs.length - 1];
      if (last && last.role === "crew") {
        if (chatOpen()) {
          pulseChat("hot");
        } else {
          chatUnread += Math.max(1, msgs.length - chatSeen);
          paintChatBadge();
          pulseChat("ping");
          toast(deskT("toastChatCrew"), "prep");
        }
      } else if (last) {
        pulseChat("hot");
      }
    }
    chatSeen = msgs.length;
    log.innerHTML = msgs.map(function (m) {
      return '<div class="chat-bubble is-' + escapeHtml(m.role || "") + '"><b>' +
        escapeHtml(m.name || (m.role === "boss" ? "The Big Boss" : "Kitchen Crew")) +
        "</b><p>" + escapeHtml(m.text || "") + "</p></div>";
    }).join("");
    log.scrollTop = log.scrollHeight;
  }

  function sendChat(text) {
    pulseChat("hot");
    var sender = typeof SH.postChat === "function"
      ? SH.postChat({ role: ROLE, text: text, name: "The Big Boss" })
      : fetch("/api/chat", {
        method: "POST",
        headers: pinHeaders(),
        body: JSON.stringify({ role: ROLE, text: text, name: "The Big Boss" })
      });
    return sender.then(function () {
      return refreshChat().then(function () {
        pulseChat("hot");
      });
    });
  }

  var idleHomeTimer = null;
  var IDLE_HOME_MS = 18000;

  function bumpDeskIdle() {
    clearTimeout(idleHomeTimer);
    if (!deskReady) return;
    idleHomeTimer = setTimeout(function () {
      if (!deskReady) return;
      if (activeTab === "pedidos") return;
      // Don't yank while typing or chatting.
      var ae = document.activeElement;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) {
        bumpDeskIdle();
        return;
      }
      if (typeof chatOpen === "function" && chatOpen()) {
        bumpDeskIdle();
        return;
      }
      switchTab("pedidos");
    }, IDLE_HOME_MS);
  }

  function switchTab(name) {
    activeTab = name || "pedidos";
    document.querySelectorAll(".desk-tab").forEach(function (btn) {
      var on = btn.getAttribute("data-tab") === activeTab;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      var on = panel.getAttribute("data-panel") === activeTab;
      panel.hidden = !on;
      panel.classList.toggle("is-on", on);
    });
    if (activeTab === "pedidos") {
      setTimeout(mountMap, 60);
      setTimeout(mountMap, 320);
    }
    if (activeTab === "historial") paintCalendar();
    bumpDeskIdle();
  }

  function fillPrices() {
    var box = document.getElementById("prices");
    box.innerHTML = SH.menu().map(function (item) {
      return '<label class="price-row"><span>' + item.name + '</span><input data-price="' + item.id + '" value="' + (item.cents / 100).toFixed(2) + '" inputmode="decimal"></label>';
    }).join("");
  }

  function dollarsToCents(value) {
    var n = Number(String(value).replace(",", "."));
    if (!isFinite(n) || n < 0) return null;
    return Math.round(n * 100);
  }

  var autoDispatched = {};

  function isClosedStatus(order) {
    return order.status === "cancelada" || order.status === "recogida" || order.status === "entregada";
  }

  function payVerifyHint(order) {
    var map = {
      efectivo: "Efectivo · verifica el cobro en mostrador",
      tarjeta: "Tarjeta · confirma el lector",
      zelle: "Zelle · confirma la transferencia",
      mostrador: "Mostrador · confirma el cobro"
    };
    return map[order.pay] || "Verifica el pago";
  }

  function statusButtons(order) {
    var bits = [];
    var open = !isClosedStatus(order);
    if (open && !order.kitchenSent && !order.paid) {
      bits.push(
        '<button type="button" class="boss" data-confirm-pay="' + order.id + '">' +
          "Confirmar cobro y enviar" +
        "</button>"
      );
      bits.push('<button class="ghost" type="button" data-cancel="' + order.id + '">Cancelar</button>');
    } else if (open && !order.kitchenSent && order.paid) {
      bits.push('<button type="button" class="boss" data-dispatch="' + order.id + '">Enviar a cocina</button>');
      bits.push('<button class="ghost" type="button" data-cancel="' + order.id + '">Cancelar</button>');
    }
    if (order.kitchenSent && open) {
      bits.push('<button class="ghost" type="button" data-reprint="' + order.id + '">Reimprimir comanda</button>');
    }
    if (order.status === "lista") {
      bits.push('<button type="button" class="boss ready" data-close="' + order.id + '" data-how="recogida">Cerrar · recogido</button>');
      if (order.service === "carrito") {
        bits.push('<button type="button" class="boss ready" data-close="' + order.id + '" data-how="entregada">Cerrar · entregado</button>');
      }
    } else if (order.status === "plancha") {
      bits.push('<button type="button" data-mark-ready="' + order.id + '">Marcar listo</button>');
    } else if (order.status === "carrito") {
      bits.push('<button type="button" class="boss ready" data-close="' + order.id + '" data-how="entregada">Cerrar · entregado</button>');
    }
    if (order.test) {
      bits.push('<button class="ghost danger" type="button" data-del="' + order.id + '">Borrar prueba</button>');
    }
    return bits.join("");
  }

  /** Paid orders go straight to kitchen + printer. Unpaid stay in caja until confirm. */
  function sendPaidToKitchen(order, opts) {
    opts = opts || {};
    if (!order || !order.id) return Promise.resolve();
    if (isClosedStatus(order)) return Promise.resolve();
    if (order.kitchenSent) return Promise.resolve();
    if (!order.paid && !opts.forcePaid) {
      toast("Primero confirma el cobro (" + payVerifyHint(order) + ")", "notes");
      return Promise.resolve();
    }
    autoDispatched[order.id] = true;
    var hold = Object.assign({}, order, { paid: true });
    var start = opts.forcePaid && !order.paid
      ? SH.patchOrder(order.id, { paid: true }).then(function (res) {
        return (res && res.order) || hold;
      })
      : Promise.resolve(hold);
    return start.then(function (paidOrder) {
      var fn = typeof SH.dispatchToKitchen === "function"
        ? SH.dispatchToKitchen(paidOrder.id)
        : SH.patchOrder(paidOrder.id, {
          paid: true,
          kitchenSent: true,
          kitchenSentAt: new Date().toISOString(),
          status: "nueva"
        });
      return fn.then(function (sent) {
        if (window.SH && typeof SH.playSfx === "function") SH.playSfx("new");
        toast(
          opts.fromClick ? "Pagado · enviado a cocina + impresora" : "Pagado · en cola de cocina",
          "prep"
        );
        var ticket = (sent && sent.order) || paidOrder;
        ticket = Object.assign({}, ticket, {
          paid: true,
          kitchenSent: true,
          kitchenSentAt: ticket.kitchenSentAt || new Date().toISOString(),
          status: ticket.status === "lista" ? ticket.status : "nueva"
        });
        // Print ONLY on explicit caja click (Enviar / Confirmar). Never on reload drain.
        var after = opts.fromClick
          ? printComanda(ticket, { force: true })
          : Promise.resolve();
        return after.then(function () {
          return refresh();
        });
      });
    });
  }

  function drainPaidToKitchen(live) {
    // Disabled: auto-drain on paint/reload was opening the print dialog and
    // re-sending Alex Test / paid sims every refresh. Paid tickets wait for
    // Confirmar cobro / Enviar a cocina (explicit click).
    return;
  }

  function printComanda(order, opts) {
    opts = typeof opts === "string" ? { label: opts, force: true } : (opts || {});
    if (!order || typeof SH.printKitchenTicket !== "function") return Promise.resolve();
    var cfg = typeof SH.printerCfg === "function" ? SH.printerCfg() : {};
    if (cfg.tech === "none") return Promise.resolve();
    // Hard gate: browser print dialog only after a real staff click.
    if (!opts.force) return Promise.resolve();
    return SH.printKitchenTicket(order, { userGesture: true }).then(function (res) {
      if (res && res.ok === false) toast("No se pudo imprimir la comanda", "notes");
      else if (opts.label) toast(opts.label, "prep");
      return res;
    });
  }

  function simNote(text) {
    var node = document.getElementById("sim-note");
    if (node) node.textContent = text || "";
  }

  function simDropNearHouse() {
    var spots = [
      { label: "NW 7th St & 37th Ave", door: "Apt 2", dLat: 0.006, dLng: -0.008 },
      { label: "Flagler & 42nd Ave", door: "Lobby", dLat: -0.004, dLng: 0.01 },
      { label: "Coral Way & 27th Ave", door: "", dLat: 0.009, dLng: 0.005 },
      { label: "SW 8th St · Little Havana", door: "Casa azul", dLat: -0.008, dLng: -0.006 },
      { label: "NW 12th Ave & 20th", door: "Suite 4", dLat: 0.003, dLng: 0.012 }
    ];
    var spot = spots[Math.floor(Math.random() * spots.length)];
    var lat = Number(HOUSE.lat) + spot.dLat;
    var lng = Number(HOUSE.lng) + spot.dLng;
    var miles = typeof SH.milesBetween === "function"
      ? Number(SH.milesBetween(HOUSE.lat, HOUSE.lng, lat, lng).toFixed(2))
      : 1.2;
    var eta = typeof SH.eta === "function" ? SH.eta(miles) : (HOUSE.prepMin || 18) + 8;
    return {
      drop: { label: spot.label, lat: lat, lng: lng, door: spot.door },
      miles: miles,
      eta: eta
    };
  }

  function buildTestOrder(kind) {
    var id = typeof SH.newTestId === "function" ? SH.newTestId() : ("SH-T" + Math.floor(1000 + Math.random() * 9000));
    var guests = ["Alex Test", "María Sim", "Luis Demo", "Ana Prueba"];
    var guest = guests[Math.floor(Math.random() * guests.length)];
    var packs = {
      flash: {
        items: [{ id: "cubano", name: "El cubano", qty: 1, note: "", cents: 1300 }],
        sub: 1300, tax: 91, total: 1391
      },
      extras: {
        items: [
          { id: "bistec", name: "Pan con bistec", qty: 1, note: "+queso, sin cebolla", cents: 1550 },
          { id: "jugo-mango", name: "Jugo de mango", qty: 1, note: "", cents: 500 }
        ],
        sub: 2050, tax: 144, total: 2194
      },
      multi: {
        items: [
          { id: "pollo", name: "Sándwich de pollo", qty: 1, note: "bien tostado", cents: 1300 },
          { id: "cortadito", name: "Cortadito", qty: 2, note: "", cents: 400 },
          { id: "croqueta-fritas", name: "Pan con croqueta y papas", qty: 1, note: "", cents: 800 }
        ],
        sub: 2500, tax: 175, total: 2675
      },
      cart: {
        items: [
          { id: "medianoche", name: "Media noche", qty: 1, note: "", cents: 1300 },
          { id: "colada", name: "Colada", qty: 1, note: "", cents: 300 }
        ],
        sub: 1600, tax: 112, fee: 250, total: 1962
      }
    };
    var wantCart = kind === "cart" || kind === "carrito";
    var pack = packs[wantCart ? "cart" : kind] || packs.flash;
    var dropInfo = wantCart ? simDropNearHouse() : null;
    var fee = dropInfo ? (pack.fee != null ? pack.fee : 250) : 0;
    return {
      id: id,
      purchaseId: typeof SH.newPurchaseId === "function" ? SH.newPurchaseId() : ("pi_sh_test_" + id),
      created: new Date().toISOString(),
      items: pack.items,
      service: dropInfo ? "carrito" : "recoger",
      drop: dropInfo ? dropInfo.drop : null,
      miles: dropInfo ? dropInfo.miles : 0,
      eta: dropInfo ? dropInfo.eta : (HOUSE.prepMin || 18),
      guest: { name: guest, phone: "7865550199", email: "", google: false },
      pay: "efectivo",
      // Sims default unpaid so caja can practice Confirmar cobro → cocina.
      paid: false,
      kitchenSent: false,
      kitchenSentAt: "",
      status: "nueva",
      test: true,
      sub: pack.sub,
      fee: fee,
      tax: pack.tax,
      total: pack.total
    };
  }

  function sendSim(kind) {
    var order = buildTestOrder(kind);
    return SH.postOrder(order).then(function () {
      var where = order.service === "carrito" && order.drop
        ? " · mapa " + order.drop.label
        : "";
      simNote("En caja · toca Enviar a cocina para imprimir: " + order.id + " · " + ((order.guest && order.guest.name) || "test") + where);
      toast(order.guest.name + (order.service === "carrito" ? " · carrito → mapa" : " · por despachar"), "prep");
      return refresh();
    });
  }

  function closeAllReady() {
    var live = (allOrders || []).filter(function (order) {
      return order && order.status === "lista";
    });
    if (!live.length) {
      toast("No hay listos para cerrar", "notes");
      return Promise.resolve();
    }
    live.forEach(function (order) {
      var card = document.querySelector('.ticket[data-order="' + order.id + '"]');
      if (card) card.classList.add("is-closing");
    });
    showStar(live.length === 1 ? "Cerrado" : live.length + " cerrados");
    return new Promise(function (resolve) {
      setTimeout(resolve, 280);
    }).then(function () {
      var chain = Promise.resolve();
      live.forEach(function (order) {
        chain = chain.then(function () {
          return typeof SH.closeReadyOrder === "function"
            ? SH.closeReadyOrder(order.id, order.service === "carrito" ? "entregada" : "recogida")
            : SH.patchOrder(order.id, { status: order.service === "carrito" ? "entregada" : "recogida" });
        });
      });
      return chain;
    }).then(function () {
      toast(live.length + (live.length === 1 ? " listo cerrado" : " listos cerrados"), "ok");
      return refresh();
    });
  }

  function sendBurst() {
    var kinds = ["cart", "cart", "cart"];
    var chain = Promise.resolve();
    kinds.forEach(function (kind, i) {
      chain = chain.then(function () {
        return new Promise(function (resolve) {
          setTimeout(function () {
            sendSim(kind).then(resolve);
          }, i * 900);
        });
      });
    });
    return chain.then(function () {
      simNote("Ráfaga ×3 carrito enviada · 3 pines en el mapa. Abre Kitchen Crew para la cola.");
    });
  }

  function clearSims() {
    if (!window.confirm("¿Borrar todos los pedidos de prueba del historial?")) return;
    var clear = typeof SH.clearTestOrders === "function"
      ? SH.clearTestOrders()
      : Promise.resolve();
    return clear.then(function (res) {
      var n = res && typeof res.removed === "number" ? res.removed : "";
      simNote(n !== "" ? ("Pruebas borradas: " + n) : "Pruebas borradas del historial.");
      toast("Historial de pruebas limpio", "ok");
      return refresh();
    });
  }

  function when(order) {
    var d = new Date(order.created);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("es", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }

  function itemBuckets(order) {
    var buckets = [];
    (order.items || []).forEach(function (line) {
      var key = (line.name || "") + "|" + (line.note || "") + "|" + (line.id || "");
      var found = null;
      buckets.forEach(function (row) { if (row.key === key) found = row; });
      var qty = line.qty || 1;
      if (!found) {
        buckets.push({
          key: key,
          id: line.id || "",
          name: line.name || line.id || "Plato",
          note: line.note || "",
          qty: qty,
          cents: line.cents || 0
        });
      } else {
        found.qty += qty;
        found.cents += line.cents || 0;
      }
    });
    return buckets;
  }

  function dishTitle(order) {
    var buckets = itemBuckets(order);
    if (!buckets.length) return "Pedido vacío";
    return buckets.map(function (row) {
      return (row.qty > 1 ? row.qty + "× " : "") + row.name;
    }).join(" · ");
  }

  function buildParts(lineId) {
    if (!lineId || !SH.buildOf) return [];
    return (SH.buildOf(lineId) || []).map(function (key) {
      return SH.partLabel ? SH.partLabel(key) : key;
    });
  }

  function itemsExpandedHtml(order) {
    return itemBuckets(order).map(function (row) {
      var parts = buildParts(row.id);
      return (
        '<li class="dish-block">' +
          '<div class="dish-top">' +
            '<strong>' + escapeHtml((row.qty > 1 ? row.qty + "× " : "") + row.name) + "</strong>" +
            (row.cents ? '<span class="dish-price">' + SH.money(row.cents) + "</span>" : "") +
          "</div>" +
          (row.note ? '<p class="dish-note">' + escapeHtml(row.note) + "</p>" : "") +
          (parts.length
            ? '<ul class="dish-parts-list">' + parts.map(function (p) {
              return "<li>+ " + escapeHtml(p) + "</li>";
            }).join("") + "</ul>"
            : '<p class="dish-parts">Sin desglose de ingredientes</p>') +
        "</li>"
      );
    }).join("");
  }

  function whereLine(order) {
    return order.service === "carrito" && order.drop
      ? order.drop.label + " · " + order.miles + " mi · " + order.eta + " min"
      : "Recoge en la casa";
  }

  function statusLabel(order) {
    var map = {
      nueva: "Nueva",
      plancha: "Preparando",
      carrito: "Carrito",
      lista: "Listo",
      entregada: "Entregada",
      recogida: "Recogida",
      cancelada: "Cancelada"
    };
    return map[order.status] || order.status || "";
  }

  function orderCard(order, actions, index) {
    var open = !!expanded[order.id];
    var guest = order.guest || {};
    var title = dishTitle(order);
    var delay = Math.min(index || 0, 8) * 45;
    var prepBit = window.SH && typeof SH.prepLabel === "function" ? SH.prepLabel(order) : "";
    var kitchen = "";
    if (order.kitchenNote) {
      kitchen = '<p class="ticket-kitchen is-notes">Cocina: ' + escapeHtml(order.kitchenNote) +
        (prepBit ? " · " + escapeHtml(prepBit) : "") + "</p>";
    } else if (order.status === "lista" || order.kitchenResult === "ok") {
      kitchen = '<p class="ticket-kitchen is-ok ready-chip">' +
        "Pedido " + escapeHtml(order.id) + " · " + escapeHtml(guest.name || "cliente") + " · LISTO" +
        (prepBit ? " · prep " + escapeHtml(prepBit) : "") + "</p>";
    } else if (order.status === "plancha" || order.kitchenResult === "prep") {
      kitchen = '<p class="ticket-kitchen is-prep">PREPARANDO' +
        (prepBit ? " · " + escapeHtml(prepBit) : "") + "</p>";
    } else if (!order.kitchenSent && !order.paid) {
      kitchen = '<p class="ticket-kitchen is-wait">Por cobrar · ' + escapeHtml(payVerifyHint(order)) +
        " · no va a cocina hasta confirmar</p>";
    } else if (!order.kitchenSent && order.paid) {
      kitchen = '<p class="ticket-kitchen is-prep">Pagado · enviando a cocina e impresora…</p>';
    } else if (prepBit) {
      kitchen = '<p class="ticket-kitchen is-prep">En cocina · ' + escapeHtml(prepBit) + "</p>";
    }
    var stamp = "";
    try {
      var created = new Date(order.created);
      if (!isNaN(created.getTime())) {
        stamp = created.toLocaleString("es", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      }
    } catch (e) {}
    var primary = actions ? statusButtons(order) : "";
    return (
      '<article class="ticket' + (open ? " is-open" : "") + (order.paid ? " is-paid" : "") +
        (order.status === "plancha" ? " is-prep" : "") +
        (order.status === "lista" ? " is-ready" : "") +
        (!order.kitchenSent && order.status === "nueva" ? " is-hold" : "") +
        (order.test ? " is-test" : "") +
        (order.kitchenResult === "notes" ? " has-notes" : "") +
        '" data-order="' + escapeHtml(order.id) + '" style="--delay:' + delay + 'ms">' +
        '<div class="ticket-face">' +
          '<button type="button" class="ticket-hit" data-expand="' + escapeHtml(order.id) + '" aria-expanded="' + (open ? "true" : "false") + '">' +
            '<div class="ticket-rail">' +
              '<span class="ticket-id">' + escapeHtml(order.id) + "</span>" +
              (order.test ? '<span class="badge badge-test">Prueba</span>' : "") +
              '<span class="badge status-' + escapeHtml(order.status || "") + '">' + escapeHtml(statusLabel(order)) + "</span>" +
              (order.paid ? '<span class="badge badge-paid">Pagado</span>' : '<span class="badge badge-wait">Por cobrar</span>') +
              '<span class="badge badge-pay">' + escapeHtml((SH.payLabel && SH.payLabel(order.pay)) || order.pay || "") + "</span>" +
              (order.kitchenSent ? '<span class="badge badge-sent">Cocina</span>' : '<span class="badge badge-hold">Caja</span>') +
            "</div>" +
            '<p class="ticket-guest-name">' + escapeHtml(guest.name || "Sin nombre") + "</p>" +
            '<h3 class="ticket-dish">' + escapeHtml(title) + "</h3>" +
            '<p class="ticket-meta">' +
              (guest.phone ? escapeHtml(guest.phone) + " · " : "") +
              (stamp ? escapeHtml(stamp) : escapeHtml(when(order))) +
              " · <b>" + SH.money(order.total) + "</b>" +
              (order.purchaseId ? " · <code class='meta-code'>" + escapeHtml(order.purchaseId) + "</code>" : "") +
            "</p>" +
            (order.allergy
              ? '<p class="allergy-banner" role="status">ALÉRGICO A: ' + escapeHtml(order.allergy) + "</p>"
              : "") +
            kitchen +
            '<span class="ticket-chevron" aria-hidden="true"></span>' +
          "</button>" +
          (primary ? '<div class="actions actions-primary">' + primary + "</div>" : "") +
        "</div>" +
        '<div class="ticket-body"' + (open ? "" : " hidden") + ">" +
          '<ol class="dish-list">' + itemsExpandedHtml(order) + "</ol>" +
          '<p class="ticket-sum">' + escapeHtml(whereLine(order)) + " · " +
            escapeHtml((SH.payLabel && SH.payLabel(order.pay)) || order.pay || "") +
            (order.paid ? " · cobrado" : " · por cobrar") +
            (order.token ? " · token …" + escapeHtml(String(order.token).slice(-6)) : "") +
          "</p>" +
        "</div>" +
      "</article>"
    );
  }

  function focusReceiptHit(order) {
    if (!order || !order.id) return;
    expanded[order.id] = true;
    var tab = "pedidos";
    if (order.status === "lista") tab = "por-cerrar";
    else if (!order.kitchenSent) tab = "por-cobrar";
    if (activeTab !== tab) switchTab(tab);
    paint(allOrders);
    setTimeout(function () {
      var card = document.querySelector('.ticket[data-order="' + order.id + '"]');
      if (card) {
        card.classList.add("is-receipt-hit");
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(function () { card.classList.remove("is-receipt-hit"); }, 2600);
      }
    }, 60);
  }

  function lookupReceipt() {
    var input = document.getElementById("receipt-lookup");
    var raw = input ? String(input.value || "").trim() : "";
    if (!raw) {
      toast("Pega el QR / código del cliente", "notes");
      return;
    }
    var hit = typeof SH.findOrderByReceipt === "function" ? SH.findOrderByReceipt(raw) : null;
    if (!hit) {
      toast("No hay pedido con ese comprobante", "notes");
      return;
    }
    toast(
      hit.id + " · " + ((hit.guest && hit.guest.name) || "") + " · " +
        ((SH.payLabel && SH.payLabel(hit.pay)) || hit.pay || "") +
        (hit.paid ? " · ya cobrado" : " · por cobrar") +
        " · " + SH.money(hit.total),
      hit.paid ? "ok" : "prep"
    );
    focusReceiptHit(hit);
  }

  function toast(message, kind) {
    var box = document.getElementById("toasts");
    if (!box || !message) return;
    var node = document.createElement("div");
    node.className = "toast" + (kind ? " is-" + kind : "");
    node.textContent = message;
    box.appendChild(node);
    setTimeout(function () {
      node.classList.add("is-out");
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 320);
    }, 4200);
  }

  function deskT(key) {
    if (window.SHDeskI18n && typeof SHDeskI18n.t === "function") return SHDeskI18n.t(key);
    return key;
  }

  function pulsePayTab() {
    var tab = document.querySelector('.desk-tab[data-tab="por-cobrar"]');
    var count = document.getElementById("tab-pay-count");
    if (tab) {
      tab.classList.remove("is-ping");
      void tab.offsetWidth;
      tab.classList.add("is-ping");
      setTimeout(function () { tab.classList.remove("is-ping"); }, 2800);
    }
    if (count) count.classList.add("is-hot");
  }

  function pulsePedidosTab() {
    var tab = document.querySelector('.desk-tab[data-tab="pedidos"]');
    var count = document.getElementById("tab-cook-count");
    if (tab) {
      tab.classList.remove("is-ping", "is-live");
      void tab.offsetWidth;
      tab.classList.add("is-ping", "is-live");
      setTimeout(function () { tab.classList.remove("is-ping"); }, 3200);
    }
    if (count) {
      count.classList.add("is-hot");
      setTimeout(function () { count.classList.remove("is-hot"); }, 4000);
    }
  }

  function notifyKitchen(rows) {
    var boot = !Object.keys(seenKitchen).length;
    (rows || []).forEach(function (order) {
      if (!order || !order.id) return;
      var unpaidHold = !order.kitchenSent && order.status !== "lista" && order.status !== "entregada" &&
        order.status !== "recogida" && order.status !== "cancelada";
      var sig = (order.status || "") + "|" + (order.kitchenResult || "") + "|" + (order.kitchenNote || "") +
        "|" + (order.kitchenSent ? "1" : "0") + "|" + (order.paid ? "1" : "0");
      var prev = seenKitchen[order.id];
      var prevSent = false;
      if (prev) {
        var bits = String(prev).split("|");
        prevSent = bits.length >= 4 && bits[bits.length - 2] === "1";
      }
      seenKitchen[order.id] = sig;
      if (boot) return;
      var name = (order.guest && order.guest.name) || order.id;
      // Brand-new ticket landing in Por cobrar
      if (!prev && unpaidHold) {
        if (window.SH && typeof SH.playSfx === "function") SH.playSfx("new");
        showStar(deskT("newOrder"));
        toast(deskT("newOrderPay") + " · " + name, "prep");
        pulsePayTab();
        if (activeTab === "pedidos" || activeTab === "historial" || activeTab === "carta" || activeTab === "casa") {
          switchTab("por-cobrar");
        }
        return;
      }
      if (!prev || prev === sig) return;
      // Just sent to kitchen → Pedidos / cola viva
      if (order.kitchenSent && !prevSent && order.status !== "lista") {
        if (window.SH && typeof SH.playSfx === "function") SH.playSfx("new");
        showStar(deskT("newOrderCook"));
        toast(deskT("newOrderCook") + " · " + name, "prep");
        pulsePedidosTab();
        if (activeTab !== "pedidos" && activeTab !== "por-cerrar") switchTab("pedidos");
        return;
      }
      if (order.status === "plancha") {
        toast(name + " · " + deskT("toastPrep"), "prep");
        pulsePedidosTab();
        if (activeTab !== "pedidos" && activeTab !== "por-cerrar") switchTab("pedidos");
      } else if (order.kitchenResult === "notes" || order.status === "lista") {
        if (window.SH && typeof SH.playSfx === "function") SH.playSfx("ready");
        showStar(order.kitchenResult === "notes" ? deskT("toastReadyNotes") : deskT("readyStar"));
        toast(order.id + " · " + name + " · " +
          (order.kitchenResult === "notes" ? deskT("toastReadyNotes") : deskT("toastReady")),
          order.kitchenResult === "notes" ? "notes" : "ok");
        if (activeTab !== "por-cerrar") switchTab("por-cerrar");
      }
    });
  }

  function isPreparing(order) {
    if (!order || !order.kitchenSent || order.status === "lista") return false;
    if (order.status === "plancha") return true;
    return String(order.kitchenResult || "").toLowerCase() === "prep";
  }

  function isKitchenQueued(order) {
    if (!order || !order.kitchenSent || order.status === "lista") return false;
    if (isPreparing(order)) return false;
    return order.status === "nueva";
  }

  function paintDash(live) {
    var payPending = live.filter(function (o) { return !o.kitchenSent && o.status !== "lista"; });
    var unpaidOnly = payPending.filter(function (o) { return !o.paid; });
    var preparing = live.filter(isPreparing);
    var cooking = live.filter(isKitchenQueued);
    var ready = live.filter(function (o) { return o.status === "lista"; });
    var q = document.getElementById("stat-queue");
    var p = document.getElementById("stat-prep");
    var c = document.getElementById("stat-cook");
    var r = document.getElementById("stat-ready");
    var tabClose = document.getElementById("tab-close-count");
    var tabPay = document.getElementById("tab-pay-count");
    var tabCook = document.getElementById("tab-cook-count");
    var cookLive = preparing.length + cooking.length;
    var pedidosTab = document.querySelector('.desk-tab[data-tab="pedidos"]');
    if (q) q.textContent = String(unpaidOnly.length);
    if (p) p.textContent = String(preparing.length);
    if (c) c.textContent = String(cooking.length);
    if (r) r.textContent = String(ready.length);
    if (tabClose) {
      tabClose.textContent = String(ready.length);
      tabClose.hidden = ready.length === 0;
      tabClose.classList.toggle("is-hot", ready.length > 0);
    }
    if (tabPay) {
      tabPay.textContent = String(payPending.length);
      tabPay.hidden = payPending.length === 0;
      tabPay.classList.toggle("is-hot", payPending.length > 0);
    }
    if (tabCook) {
      tabCook.textContent = String(cookLive);
      tabCook.hidden = cookLive === 0;
      tabCook.classList.toggle("is-hot", cookLive > 0);
    }
    if (pedidosTab) {
      pedidosTab.classList.toggle("is-live", cookLive > 0);
      pedidosTab.classList.toggle("has-prep", preparing.length > 0);
    }
  }

  function paintReadyOrders(live) {
    var box = document.getElementById("orders-ready");
    if (!box) return;
    var ready = (live || []).filter(function (o) { return o.status === "lista"; })
      .sort(function (a, b) {
        return String(b.readyAt || b.updatedAt || "").localeCompare(String(a.readyAt || a.updatedAt || ""));
      });
    var closeBtn = document.getElementById("close-ready");
    if (closeBtn) closeBtn.disabled = !ready.length;
    if (!ready.length) {
      box.innerHTML = '<p class="empty"><span class="empty-title">Nada pendiente por recoger</span><span class="empty-sub">Cuando cocina marque Listo, el pedido aparece aquí</span></p>';
      return;
    }
    box.innerHTML =
      '<div class="order-lane is-ready">' +
        '<div class="order-lane-head"><h3>Pendientes por recoger</h3><span>' + ready.length + "</span></div>" +
        ready.map(function (order, i) { return orderCard(order, true, i); }).join("") +
      "</div>";
  }

  function paintPayOrders(live) {
    var box = document.getElementById("orders-pay");
    if (!box) return;
    var unpaid = (live || []).filter(function (o) { return !o.kitchenSent && !o.paid && o.status !== "lista"; })
      .sort(function (a, b) {
        return String(a.created || "").localeCompare(String(b.created || ""));
      });
    var paidHold = (live || []).filter(function (o) { return !o.kitchenSent && o.paid && o.status !== "lista"; });
    function lane(title, rows, tone) {
      if (!rows.length) return "";
      return (
        '<div class="order-lane is-' + tone + '">' +
          '<div class="order-lane-head"><h3>' + escapeHtml(title) + "</h3><span>" + rows.length + "</span></div>" +
          rows.map(function (order, i) { return orderCard(order, true, i); }).join("") +
        "</div>"
      );
    }
    var html =
      lane("Por cobrar — verifica pago", unpaid, "hold") +
      lane("Pagado · enviando a cocina", paidHold, "prep");
    box.innerHTML = html ||
      '<p class="empty"><span class="empty-title">Nada por cobrar</span><span class="empty-sub">Los pendientes de pago viven solo en este tab</span></p>';
  }

  function paintOrders(live) {
    var box = document.getElementById("orders");
    if (!box) return;
    var preparing = live.filter(isPreparing)
      .sort(function (a, b) {
        // Most recently put on plancha rises to the top.
        return String(b.prepStartedAt || b.updatedAt || "").localeCompare(String(a.prepStartedAt || a.updatedAt || ""));
      });
    var cooking = live.filter(isKitchenQueued).sort(function (a, b) {
      return String(a.kitchenSentAt || a.created || "").localeCompare(String(b.kitchenSentAt || b.created || ""));
    });
    function lane(title, rows, tone) {
      if (!rows.length) return "";
      return (
        '<div class="order-lane is-' + tone + '">' +
          '<div class="order-lane-head"><h3>' + escapeHtml(title) + "</h3><span>" + rows.length + "</span></div>" +
          rows.map(function (order, i) { return orderCard(order, true, i); }).join("") +
        "</div>"
      );
    }
    var html =
      lane("Preparando", preparing, "prep") +
      lane("En cocina", cooking, "queue");
    box.innerHTML = html ||
      '<p class="empty"><span class="empty-title">Cola de cocina vacía</span><span class="empty-sub">Cobros → Por cobrar · Listos → Pendientes por recoger</span></p>';
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }

  function workYearStart(now) {
    // Año laboral: 1 oct → 30 sep (ciclo típico de negocio).
    var y = now.getFullYear();
    var start = new Date(y, 9, 1);
    if (now < start) start = new Date(y - 1, 9, 1);
    return start.getTime();
  }

  function ledgerTabs() {
    var now = new Date();
    var years = {};
    allOrders.forEach(function (order) {
      var d = new Date(order.created);
      if (!isNaN(d.getTime())) years[d.getFullYear()] = true;
    });
    years[now.getFullYear()] = true;
    var yearList = Object.keys(years).map(Number).sort(function (a, b) { return b - a; });
    var tabs = [
      { id: "day", label: "Hoy" },
      { id: "7d", label: "7 días" },
      { id: "14d", label: "2 semanas" },
      { id: "30d", label: "1 mes" },
      { id: "workyear", label: "Año laboral" }
    ].concat(yearList.map(function (y) {
      return { id: "y:" + y, label: String(y) };
    }));
    var box = document.getElementById("ledger-tabs");
    if (!box) return;
    box.innerHTML = tabs.map(function (tab) {
      return '<button type="button" class="ledger-tab' + (ledgerRange === tab.id ? " is-on" : "") +
        '" data-range="' + tab.id + '" role="tab" aria-selected="' + (ledgerRange === tab.id) + '">' +
        tab.label + "</button>";
    }).join("");
  }

  function inLedgerRange(order) {
    var stamp = new Date(order.closedAt || order.created).getTime();
    if (isNaN(stamp)) return false;
    if (calSelected) return dayKey(new Date(stamp)) === calSelected;
    var now = new Date();
    var today = startOfDay(now);
    if (ledgerRange === "day") return stamp >= today;
    if (ledgerRange === "7d") return stamp >= today - 6 * 86400000;
    if (ledgerRange === "14d") return stamp >= today - 13 * 86400000;
    if (ledgerRange === "30d") return stamp >= today - 29 * 86400000;
    if (ledgerRange === "workyear") return stamp >= workYearStart(now);
    if (ledgerRange.indexOf("y:") === 0) {
      var y = Number(ledgerRange.slice(2));
      return new Date(stamp).getFullYear() === y;
    }
    return true;
  }

  function paintLedger() {
    ledgerTabs();
    var body = document.getElementById("ledger-body");
    var totalNode = document.getElementById("ledger-total");
    var foot = document.getElementById("ledger-foot-label");
    if (!body) return;
    var closed = allOrders.filter(function (order) {
      return order.status === "entregada" || order.status === "recogida" || order.status === "cancelada" || order.paid;
    }).filter(inLedgerRange).sort(function (a, b) {
      return String(b.created || "").localeCompare(String(a.created || ""));
    });
    var sum = 0;
    var countPaid = 0;
    body.innerHTML = closed.length ? closed.map(function (order) {
      var amount = Number(order.total) || 0;
      if (order.status !== "cancelada") {
        sum += amount;
        countPaid += 1;
      }
      var prepLed = window.SH && typeof SH.prepLabel === "function" ? SH.prepLabel(order) : "";
      return (
        "<tr class=\"" + (order.status === "cancelada" ? "is-cancel" : "") + "\">" +
          "<td>" + escapeHtml(when(order)) + "</td>" +
          "<td><code>" + escapeHtml(order.id) + "</code></td>" +
          "<td>" + escapeHtml((order.guest && order.guest.name) || "—") + "</td>" +
          "<td>" + escapeHtml(dishTitle(order)) + (prepLed ? "<br><span class=\"ledger-prep\">prep " + escapeHtml(prepLed) + "</span>" : "") + "</td>" +
          "<td>" + escapeHtml(statusLabel(order)) + (order.paid ? " · pagado" : "") + "</td>" +
          "<td class=\"num\">" + SH.money(amount) + "</td>" +
        "</tr>"
      );
    }).join("") : '<tr class="empty-row"><td colspan="6">No hay compras en este periodo.</td></tr>';
    if (totalNode) totalNode.textContent = SH.money(sum);
    if (foot) foot.textContent = countPaid + (countPaid === 1 ? " compra · total" : " compras · total");
  }

  function paintRecentClosed(rows) {
    var box = document.getElementById("recent-closed-list");
    var section = document.getElementById("recent-closed");
    if (!box) return;
    var cutoff = Date.now() - 36 * 3600000;
    var recent = (rows || []).filter(function (order) {
      if (!order) return false;
      if (order.status !== "entregada" && order.status !== "recogida" && order.status !== "cancelada") return false;
      var t = Date.parse(order.closedAt || order.updatedAt || order.created || "") || 0;
      return t >= cutoff;
    }).sort(function (a, b) {
      return String(b.closedAt || b.updatedAt || b.created || "").localeCompare(String(a.closedAt || a.updatedAt || a.created || ""));
    }).slice(0, 12);
    if (section) section.hidden = !recent.length;
    if (!recent.length) {
      box.innerHTML = '<p class="empty"><span class="empty-title">Nada cerrado aún</span><span class="empty-sub">Si cierras uno por error, vuelve aquí</span></p>';
      return;
    }
    box.innerHTML = recent.map(function (order) {
      var guest = (order.guest && order.guest.name) || "Sin nombre";
      var prep = window.SH && typeof SH.prepLabel === "function" ? SH.prepLabel(order) : "";
      var whenClosed = "";
      try {
        var d = new Date(order.closedAt || order.updatedAt || order.created);
        if (!isNaN(d.getTime())) {
          whenClosed = d.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
        }
      } catch (e) {}
      return (
        '<button type="button" class="recent-closed-card" data-reopen="' + escapeHtml(order.id) + '">' +
          '<span class="recent-closed-top">' +
            '<code>' + escapeHtml(order.id) + "</code>" +
            '<span class="badge status-' + escapeHtml(order.status || "") + '">' + escapeHtml(statusLabel(order)) + "</span>" +
          "</span>" +
          '<strong>' + escapeHtml(guest) + "</strong>" +
          '<span class="recent-closed-meta">' +
            escapeHtml(dishTitle(order)) +
            (whenClosed ? " · " + escapeHtml(whenClosed) : "") +
            (prep ? " · prep " + escapeHtml(prep) : "") +
            " · " + SH.money(order.total) +
          "</span>" +
          '<span class="recent-closed-cta">Reactivar</span>' +
        "</button>"
      );
    }).join("");
  }

  function paintGuests(rows) {
    var box = document.getElementById("guest-roster");
    if (!box) return;
    var stats = typeof SH.guestVisitStats === "function" ? SH.guestVisitStats(rows) : [];
    if (!stats.length) {
      box.innerHTML = '<p class="empty"><span class="empty-title">Sin clientes aún</span><span class="empty-sub">Las compras reales llenan este roster</span></p>';
      return;
    }
    box.innerHTML = stats.slice(0, 40).map(function (guest) {
      return '<article class="guest-card">' +
        "<h3>" + escapeHtml(guest.name) + "</h3>" +
        "<p>" + guest.visits + (guest.visits === 1 ? " compra" : " compras") +
          " · " + SH.money(guest.spent) + "</p>" +
        "<p class=\"guest-meta\">" +
          escapeHtml(guest.email || guest.phone || "—") +
          (guest.lastPurchaseId ? " · <code>" + escapeHtml(guest.lastPurchaseId) + "</code>" : "") +
        "</p>" +
      "</article>";
    }).join("");
  }

  function dayKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function salesByDay() {
    var map = {};
    (allOrders || []).forEach(function (order) {
      if (!order || order.status === "cancelada") return;
      if (!(order.paid || order.status === "entregada" || order.status === "recogida" || order.status === "lista" || order.status === "plancha" || order.status === "nueva")) return;
      var d = new Date(order.closedAt || order.created);
      if (isNaN(d.getTime())) return;
      var key = dayKey(d);
      if (!map[key]) map[key] = { count: 0, cents: 0 };
      map[key].count += 1;
      if (order.status !== "cancelada") map[key].cents += Number(order.total) || 0;
    });
    return map;
  }

  function paintCalendar() {
    var grid = document.getElementById("cal-grid");
    var label = document.getElementById("cal-label");
    var sum = document.getElementById("cal-day-sum");
    if (!grid || !label) return;
    var y = calCursor.getFullYear();
    var m = calCursor.getMonth();
    label.textContent = calCursor.toLocaleDateString("es", { month: "long", year: "numeric" });
    var first = new Date(y, m, 1);
    var startPad = (first.getDay() + 6) % 7; // Monday-first
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var sales = salesByDay();
    var todayKey = dayKey(new Date());
    var heads = ["L", "M", "X", "J", "V", "S", "D"].map(function (d) {
      return '<span class="cal-dow">' + d + "</span>";
    }).join("");
    var cells = "";
    for (var i = 0; i < startPad; i++) cells += '<span class="cal-cell is-pad"></span>';
    for (var day = 1; day <= daysInMonth; day++) {
      var key = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
      var hit = sales[key];
      var cls = "cal-cell";
      if (hit && hit.count) cls += " has-sales";
      if (key === todayKey) cls += " is-today";
      if (calSelected === key) cls += " is-selected";
      cells +=
        '<button type="button" class="' + cls + '" data-cal-day="' + key + '">' +
          "<b>" + day + "</b>" +
          (hit && hit.count
            ? '<span class="cal-amt">' + hit.count + " · " + SH.money(hit.cents) + "</span>"
            : '<span class="cal-amt is-mute">—</span>') +
        "</button>";
    }
    grid.innerHTML = heads + cells;
    if (sum) {
      if (calSelected && sales[calSelected]) {
        sum.textContent = calSelected + " · " + sales[calSelected].count + " ventas · " + SH.money(sales[calSelected].cents);
        ledgerRange = "day";
      } else {
        var monthCents = 0;
        var monthCount = 0;
        Object.keys(sales).forEach(function (k) {
          if (k.indexOf(y + "-" + String(m + 1).padStart(2, "0")) === 0) {
            monthCount += sales[k].count;
            monthCents += sales[k].cents;
          }
        });
        sum.textContent = "Mes · " + monthCount + " ventas · " + SH.money(monthCents);
      }
    }
  }

  function paint(rows) {
    allOrders = rows || [];
    var live = allOrders.filter(function (order) {
      return order.status !== "entregada" && order.status !== "recogida" && order.status !== "cancelada";
    });
    paintOrders(live);
    paintPayOrders(live);
    paintReadyOrders(live);
    paintDash(live);
    notifyKitchen(live);
    paintRecentClosed(allOrders);
    paintGuests(allOrders);
    paintLedger();
    paintCalendar();
    paintMap(live);
    // Already paid (mostrador / confirmed) → kitchen + printer without waiting.
    drainPaidToKitchen(live);
  }

  function refresh() {
    return SH.loadOrders().then(paint);
  }

  function paintLink(status, pulse) {
    var chip = document.getElementById("link-chip");
    var label = document.getElementById("link-label");
    var st = status || (realtimeHandle && realtimeHandle.link && realtimeHandle.link()) || {};
    if (label) label.textContent = st.label || "Puente";
    if (!chip) return;
    chip.classList.toggle("is-live", !!st.sse || st.mode === "bus");
    chip.classList.toggle("is-poll", !st.sse && st.mode === "poll");
    chip.classList.toggle("is-bad", st.ok === false);
    if (pulse) {
      chip.classList.remove("is-pulse");
      void chip.offsetWidth;
      chip.classList.add("is-pulse");
    }
    var dot = document.getElementById("live-dot");
    if (dot) {
      dot.textContent = st.sse ? "Live SSE" : (st.mode === "bus" ? "Live bus" : "Live");
      if (pulse) {
        dot.classList.remove("is-blink");
        void dot.offsetWidth;
        dot.classList.add("is-blink");
      }
    }
  }

  function armRealtime() {
    if (stopRealtime) return;
    if (typeof SH.onHouseChange === "function") {
      SH.onHouseChange(function (event) {
        var key = event && event.detail && event.detail.key;
        if (key === "sh.settings") {
          if (typeof SH.syncStaffPinFromSettings === "function") SH.syncStaffPinFromSettings();
          paintCurrentPin();
        }
      });
    }
    if (typeof SH.startRealtime === "function") {
      realtimeHandle = SH.startRealtime(function (meta) {
        if (!deskReady || document.getElementById("desk").hidden) return;
        if (meta && meta.reason === "ping") {
          paintLink(meta.link, false);
          return;
        }
        if (meta && meta.reason === "chat") {
          refreshChat();
          return;
        }
        if (meta && (meta.reason === "book" || meta.reason === "boot")) {
          paintCurrentPin();
        }
        refresh().then(function () {
          paintLink(meta && meta.link, meta && (meta.reason === "sse" || meta.reason === "bus"));
        });
      }, {
        visibleMs: 1200,
        hiddenMs: 6000,
        onStatus: function (link) { paintLink(link, false); }
      });
      stopRealtime = typeof realtimeHandle === "function" ? realtimeHandle : realtimeHandle.stop;
      paintLink(realtimeHandle && realtimeHandle.link && realtimeHandle.link(), false);
    } else {
      paintLink({ mode: "bus", label: "Puente local · bus", ok: true, sse: false }, false);
    }
  }

  function mountMap() {
    var box = document.getElementById("caja-map");
    var Leaflet = window.MAP && window.MAP.map ? window.MAP : (window.L && window.L.map ? window.L : null);
    if (!box || !Leaflet || map) return;
    map = Leaflet.map(box, { zoomControl: true, scrollWheelZoom: true }).setView([HOUSE.lat, HOUSE.lng], 12);
    tileLayer(Leaflet).addTo(map);
    Leaflet.circle([HOUSE.lat, HOUSE.lng], {
      radius: HOUSE.radiusMi * 1609.344,
      color: "#c6a15b",
      weight: 1.2,
      fillColor: "#c6a15b",
      fillOpacity: 0.12
    }).addTo(map);
    Leaflet.marker([HOUSE.lat, HOUSE.lng], {
      interactive: false,
      icon: Leaflet.divIcon({ className: "", html: '<div class="house-pin"></div>', iconSize: [14, 14] })
    }).addTo(map);
    layer = Leaflet.layerGroup().addTo(map);
    setTimeout(function () { map.invalidateSize(); }, 120);
    setTimeout(function () { map.invalidateSize(); }, 500);
    window.addEventListener("resize", function () { if (map) map.invalidateSize(); });
  }

  function paintMap(live) {
    if (!layer) return;
    var Leaflet = window.MAP && window.MAP.map ? window.MAP : (window.L && window.L.map ? window.L : null);
    if (!Leaflet) return;
    layer.clearLayers();
    live.forEach(function (order) {
      if (!order.drop) return;
      Leaflet.marker([order.drop.lat, order.drop.lng], {
        icon: Leaflet.divIcon({ className: "", html: '<div class="drop-pin"></div>', iconSize: [14, 14] })
      }).bindTooltip(order.id + " · " + order.guest.name).addTo(layer);
    });
  }

  document.getElementById("pin-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var pin = document.getElementById("pin").value.trim();
    var err = document.getElementById("pin-error");
    err.textContent = "";
    if (!pin) {
      err.textContent = "Escribe la clave.";
      return;
    }
    function openWith(ok, offline) {
      if (!ok) {
        err.textContent = "Esa no es la clave.";
        return;
      }
      try {
        sessionStorage.setItem("sh.cajaPin", pin);
        localStorage.setItem("sh.staffPin", pin);
      } catch (e) {}
      openDesk();
    }
    fetch("/api/orders", { headers: { "X-House-Pin": pin } }).then(function (res) {
      if (res.status === 401) { openWith(false, false); return; }
      if (res.ok) { openWith(true, false); return; }
      openWith(pin === String(SH.settings().pin || SH.HOUSE.pin), true);
    }).catch(function () {
      openWith(pin === String(SH.settings().pin || SH.HOUSE.pin), true);
    });
  });

  var openCocina = document.getElementById("open-cocina");
  if (openCocina) {
    openCocina.addEventListener("click", function () {
      try {
        var pin = sessionStorage.getItem("sh.cajaPin") || "";
        if (pin) localStorage.setItem("sh.staffPin", pin);
      } catch (e) {}
    });
  }

  document.getElementById("out").addEventListener("click", function () {
    sessionStorage.removeItem("sh.caja");
    sessionStorage.removeItem("sh.cajaPin");
    location.reload();
  });

  function onTicketClick(event) {
    var expand = event.target.closest("[data-expand]");
    if (expand) {
      var oid = expand.getAttribute("data-expand");
      expanded[oid] = !expanded[oid];
      var card = expand.closest(".ticket");
      if (card) {
        card.classList.toggle("is-open", !!expanded[oid]);
        expand.setAttribute("aria-expanded", expanded[oid] ? "true" : "false");
        var body = card.querySelector(".ticket-body");
        if (body) body.hidden = !expanded[oid];
      }
      return;
    }
    var del = event.target.closest("button[data-del]");
    if (del) {
      SH.deleteOrder(del.getAttribute("data-del")).then(refresh);
      return;
    }
    var reprint = event.target.closest("button[data-reprint]");
    if (reprint) {
      var ridPrint = reprint.getAttribute("data-reprint");
      var reprintOrder = (allOrders || []).find(function (o) { return o && o.id === ridPrint; });
      if (reprintOrder) printComanda(reprintOrder, "Comanda reimpresa");
      return;
    }
    var confirmPay = event.target.closest("button[data-confirm-pay]");
    if (confirmPay) {
      var cidPay = confirmPay.getAttribute("data-confirm-pay");
      var payOrder = (allOrders || []).find(function (o) { return o && o.id === cidPay; });
      if (!payOrder) return;
      toast("Cobro confirmado · " + payVerifyHint(payOrder), "ok");
      sendPaidToKitchen(payOrder, { forcePaid: true, fromClick: true });
      return;
    }
    var dispatch = event.target.closest("button[data-dispatch]");
    if (dispatch) {
      var did = dispatch.getAttribute("data-dispatch");
      var holdOrder = (allOrders || []).find(function (o) { return o && o.id === did; });
      if (!holdOrder) return;
      if (!holdOrder.paid) {
        toast("Primero confirma el cobro", "notes");
        return;
      }
      sendPaidToKitchen(holdOrder, { fromClick: true });
      return;
    }
    var closeBtn = event.target.closest("button[data-close]");
    if (closeBtn) {
      var cid = closeBtn.getAttribute("data-close");
      var how = closeBtn.getAttribute("data-how") || "recogida";
      var card = closeBtn.closest(".ticket");
      if (card) card.classList.add("is-closing");
      showStar(how === "entregada" ? "Entregado" : "Cerrado");
      setTimeout(function () {
        var closer = typeof SH.closeReadyOrder === "function"
          ? SH.closeReadyOrder(cid, how)
          : SH.patchOrder(cid, {
            status: how,
            paid: true,
            closedAt: new Date().toISOString(),
            closedAs: how,
            previousStatus: "lista"
          });
        closer.then(function () {
          toast("Pedido cerrado", "ok");
          return refresh();
        });
      }, 280);
      return;
    }
    var reopen = event.target.closest("[data-reopen]");
    if (reopen) {
      var rid = reopen.getAttribute("data-reopen");
      var before = (allOrders || []).find(function (o) { return o && o.id === rid; });
      var reopenFn = typeof SH.reopenOrder === "function"
        ? SH.reopenOrder(rid)
        : SH.patchOrder(rid, {
          status: "lista",
          kitchenSent: true,
          kitchenResult: "ok",
          closedAt: "",
          closedAs: "",
          previousStatus: "",
          paid: true
        });
      reopenFn.then(function () {
        return refresh().then(function () {
          var now = (allOrders || []).find(function (o) { return o && o.id === rid; }) || before;
          var tab = "pedidos";
          if (now && now.status === "lista") {
            toast("Reactivado · " + rid + " · Pendientes por recoger", "ok");
            tab = "por-cerrar";
          } else if (now && now.status === "plancha") {
            toast("Reactivado · En cola · Preparando", "prep");
            tab = "pedidos";
          } else if (now && now.kitchenSent) {
            toast("Reactivado · En cola de cocina", "prep");
            tab = "pedidos";
          } else {
            toast("Reactivado · Por cobrar", "notes");
            tab = "por-cobrar";
          }
          if (activeTab !== tab) switchTab(tab);
          expanded[rid] = true;
          setTimeout(function () {
            var card = document.querySelector('.ticket[data-order="' + rid + '"]');
            if (card) {
              card.classList.add("is-receipt-hit");
              card.scrollIntoView({ behavior: "smooth", block: "center" });
              setTimeout(function () { card.classList.remove("is-receipt-hit"); }, 2200);
            }
          }, 80);
        });
      });
      return;
    }
    var markReady = event.target.closest("button[data-mark-ready]");
    if (markReady) {
      var mid = markReady.getAttribute("data-mark-ready");
      var readyFn = typeof SH.markKitchenProgress === "function"
        ? SH.markKitchenProgress(mid, "lista", { kitchenResult: "ok" })
        : SH.patchOrder(mid, { status: "lista", kitchenResult: "ok", readyAt: new Date().toISOString() });
      readyFn.then(function () { return refresh(); });
      return;
    }
    var cancelBtn = event.target.closest("button[data-cancel]");
    if (cancelBtn) {
      var xid = cancelBtn.getAttribute("data-cancel");
      var cancelHit = (allOrders || []).find(function (o) { return o && o.id === xid; });
      var cancelBack = (cancelHit && cancelHit.status) || "nueva";
      if (cancelBack === "cancelada" || cancelBack === "recogida" || cancelBack === "entregada") cancelBack = "nueva";
      SH.patchOrder(xid, {
        status: "cancelada",
        closedAt: new Date().toISOString(),
        closedAs: "cancelada",
        previousStatus: cancelBack
      }).then(function () {
        toast("Pedido cancelado", "notes");
        return refresh();
      });
      return;
    }
    var btn = event.target.closest("button[data-id]");
    if (!btn) return;
    var id = btn.getAttribute("data-id");
    var patch = {};
    if (btn.hasAttribute("data-status")) patch.status = btn.getAttribute("data-status");
    if (btn.hasAttribute("data-paid")) {
      // Marking paid always routes to kitchen + printer.
      var paidHit = (allOrders || []).find(function (o) { return o && o.id === id; });
      if (paidHit) {
        sendPaidToKitchen(paidHit, { forcePaid: true, fromClick: true });
        return;
      }
      patch.paid = true;
    }
    SH.patchOrder(id, patch).then(function () { return refresh(); });
  }
  document.getElementById("orders").addEventListener("click", onTicketClick);
  var ordersPay = document.getElementById("orders-pay");
  if (ordersPay) ordersPay.addEventListener("click", onTicketClick);
  var ordersReady = document.getElementById("orders-ready");
  if (ordersReady) ordersReady.addEventListener("click", onTicketClick);
  var historyBox = document.getElementById("history");
  if (historyBox) historyBox.addEventListener("click", onTicketClick);
  var recentClosedBox = document.getElementById("recent-closed-list");
  if (recentClosedBox) recentClosedBox.addEventListener("click", onTicketClick);

  var ledgerTabsBox = document.getElementById("ledger-tabs");
  if (ledgerTabsBox) {
    ledgerTabsBox.addEventListener("click", function (event) {
      var tab = event.target.closest("[data-range]");
      if (!tab) return;
      ledgerRange = tab.getAttribute("data-range");
      calSelected = "";
      paintCalendar();
      paintLedger();
    });
  }

  document.getElementById("save-prices").addEventListener("click", function () {
    var over = {};
    document.querySelectorAll("[data-price]").forEach(function (input) {
      var cents = dollarsToCents(input.value);
      if (cents !== null) over[input.getAttribute("data-price")] = cents;
    });
    localStorage.setItem("sh.prices", JSON.stringify(over));
    var note = document.getElementById("carta-note") || document.getElementById("house-note");
    if (note) note.textContent = "Guardando carta y avisando a Snack AI…";
    SH.pushBook().then(function () {
      if (typeof SH.syncAgentKb === "function") {
        return SH.syncAgentKb().then(function (res) {
          if (!note) return;
          if (res && res.pushed) note.textContent = "Carta guardada · Snack AI ya tiene los precios nuevos.";
          else if (res && res.built) note.textContent = "Carta guardada · KB local lista (Snack AI se actualiza si hay clave ElevenLabs).";
          else note.textContent = "La carta quedó guardada. Quien pida en esta casa la ve.";
        });
      }
      if (note) note.textContent = "La carta quedó guardada. Quien pida en esta casa la ve.";
    });
  });

  document.getElementById("house-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var fee = dollarsToCents(document.getElementById("fee").value);
    var tax = Number(String(document.getElementById("tax").value).replace(",", "."));
    var pin = document.getElementById("new-pin").value.trim();
    var google = document.getElementById("google-client").value.trim();
    var patch = {
      delivery: document.getElementById("delivery").checked,
      fee: fee === null ? 250 : fee,
      tax: isFinite(tax) ? tax / 100 : 0.07,
      zelle: document.getElementById("zelle").value.trim(),
      googleClientId: google
    };
    if (pin) patch.pin = pin;
    // Keep old session PIN for the PUT auth header, then sync after push.
    SH.saveSettings(patch);
    SH.pushBook().then(function () {
      if (pin && typeof SH.rememberStaffPin === "function") SH.rememberStaffPin(pin);
      else if (typeof SH.syncStaffPinFromSettings === "function") SH.syncStaffPinFromSettings();
      paintCurrentPin();
      document.getElementById("new-pin").value = "";
      document.getElementById("house-note").textContent = pin
        ? "Casa guardada · clave nueva activa en caja y cocina."
        : "La casa quedó guardada. Google Client ID activo para pedidos.";
      if (pin) toast("Clave de cocina / caja actualizada", "ok");
    });
  });

  var revealPin = document.getElementById("reveal-pin");
  if (revealPin) {
    revealPin.addEventListener("click", function () {
      pinRevealed = !pinRevealed;
      paintCurrentPin();
    });
  }

  function syncPrinterForm() {
    var cfg = typeof SH.printerCfg === "function" ? SH.printerCfg() : {};
    document.querySelectorAll('input[name="tech"]').forEach(function (node) {
      node.checked = node.value === (cfg.tech || "browser");
    });
    var width = document.getElementById("paper-width");
    var copies = document.getElementById("copies");
    var autoPrint = document.getElementById("auto-print");
    var autoCut = document.getElementById("auto-cut");
    var host = document.getElementById("net-host");
    var port = document.getElementById("net-port");
    var baud = document.getElementById("baud");
    if (width) width.value = String(cfg.width || "80");
    if (copies) copies.value = String(cfg.copies || 1);
    if (autoPrint) autoPrint.checked = cfg.autoPrint !== false;
    if (autoCut) autoCut.checked = cfg.autoCut !== false;
    if (host) host.value = cfg.host || "";
    if (port) port.value = String(cfg.port || 9100);
    if (baud) baud.value = String(cfg.baud || 9600);
    paintPrinterFields();
  }

  function paintPrinterFields() {
    var techNode = document.querySelector('input[name="tech"]:checked');
    var tech = techNode ? techNode.value : "browser";
    var net = document.getElementById("network-fields");
    var ser = document.getElementById("serial-fields");
    if (net) net.hidden = tech !== "network";
    if (ser) ser.hidden = tech !== "serial";
  }

  function readPrinterForm() {
    var techNode = document.querySelector('input[name="tech"]:checked');
    return {
      tech: techNode ? techNode.value : "browser",
      width: (document.getElementById("paper-width") && document.getElementById("paper-width").value) || "80",
      copies: Number(document.getElementById("copies") && document.getElementById("copies").value) || 1,
      autoPrint: !!(document.getElementById("auto-print") && document.getElementById("auto-print").checked),
      autoCut: !!(document.getElementById("auto-cut") && document.getElementById("auto-cut").checked),
      host: (document.getElementById("net-host") && document.getElementById("net-host").value || "").trim(),
      port: Number(document.getElementById("net-port") && document.getElementById("net-port").value) || 9100,
      baud: Number(document.getElementById("baud") && document.getElementById("baud").value) || 9600,
      setupDone: true
    };
  }

  var receiptForm = document.getElementById("receipt-lookup-form");
  if (receiptForm) {
    receiptForm.addEventListener("submit", function (event) {
      event.preventDefault();
      lookupReceipt();
    });
  }

  document.querySelectorAll('input[name="tech"]').forEach(function (node) {
    node.addEventListener("change", paintPrinterFields);
  });
  var savePrint = document.getElementById("save-print");
  if (savePrint) {
    savePrint.addEventListener("click", function () {
      if (typeof SH.savePrinterCfg === "function") SH.savePrinterCfg(readPrinterForm());
      var note = document.getElementById("print-note");
      if (note) note.textContent = "Impresora guardada. Enviar a cocina imprime la comanda.";
    });
  }
  var testPrint = document.getElementById("test-print");
  if (testPrint) {
    testPrint.addEventListener("click", function () {
      if (typeof SH.savePrinterCfg === "function") SH.savePrinterCfg(readPrinterForm());
      printComanda({
        id: "SH-DEMO",
        guest: { name: "Prueba Cocina", phone: "305-000-0000" },
        allergy: "HUEVO",
        pay: "mostrador",
        service: "recoger",
        created: new Date().toISOString(),
        items: [
          { id: "bistec", name: "Pan con bistec", qty: 1, note: "+queso, sin cebolla" },
          { id: "jugo-mango", name: "Jugo de mango", qty: 1, note: "" }
        ]
      }, { label: "Comanda de prueba", force: true });
    });
  }
  var serialBtn = document.getElementById("serial-connect");
  if (serialBtn) {
    serialBtn.addEventListener("click", function () {
      if (typeof SH.savePrinterCfg === "function") SH.savePrinterCfg(readPrinterForm());
      if (typeof SH.connectKitchenSerial !== "function") return;
      SH.connectKitchenSerial().then(function () {
        var st = document.getElementById("serial-status");
        if (st) st.textContent = "USB listo.";
      }).catch(function () {
        var st = document.getElementById("serial-status");
        if (st) st.textContent = "No se pudo conectar USB.";
      });
    });
  }
  syncPrinterForm();

  wirePinEye("pin", "pin-eye");
  wirePinEye("new-pin", "new-pin-eye");

  var deskTabs = document.getElementById("desk-tabs");
  if (deskTabs) {
    deskTabs.addEventListener("click", function (event) {
      var tab = event.target.closest("[data-tab]");
      if (!tab) return;
      switchTab(tab.getAttribute("data-tab"));
    });
  }
  ["pointerdown", "keydown", "touchstart", "scroll"].forEach(function (evt) {
    document.addEventListener(evt, bumpDeskIdle, { passive: true, capture: true });
  });
  bumpDeskIdle();

  var chatFab = document.getElementById("chat-fab");
  if (chatFab) {
    chatFab.hidden = false;
    chatFab.classList.add("is-alive");
    chatFab.addEventListener("click", function () {
      setChatOpen(!chatOpen());
    });
  }
  document.getElementById("chat-close").addEventListener("click", function () {
    setChatOpen(false);
  });
  var chatScrim = document.getElementById("chat-scrim");
  if (chatScrim) {
    chatScrim.addEventListener("click", function () {
      setChatOpen(false);
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (chatOpen()) {
      event.preventDefault();
      setChatOpen(false);
    }
  });
  document.getElementById("chat-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var input = document.getElementById("chat-text");
    var text = input.value.trim();
    if (!text) return;
    input.value = "";
    sendChat(text);
  });
  var chatPresetsBox = document.getElementById("chat-presets");
  if (chatPresetsBox) {
    chatPresetsBox.addEventListener("click", function (event) {
      var chip = event.target.closest("[data-preset]");
      if (!chip) return;
      sendChat(chip.getAttribute("data-preset"));
    });
  }

  var calPrev = document.getElementById("cal-prev");
  var calNext = document.getElementById("cal-next");
  var calGrid = document.getElementById("cal-grid");
  if (calPrev) {
    calPrev.addEventListener("click", function () {
      calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1);
      calSelected = "";
      paintCalendar();
      paintLedger();
    });
  }
  if (calNext) {
    calNext.addEventListener("click", function () {
      calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1);
      calSelected = "";
      paintCalendar();
      paintLedger();
    });
  }
  if (calGrid) {
    calGrid.addEventListener("click", function (event) {
      var cell = event.target.closest("[data-cal-day]");
      if (!cell) return;
      var day = cell.getAttribute("data-cal-day");
      calSelected = calSelected === day ? "" : day;
      paintCalendar();
      paintLedger();
    });
  }

  var simFlash = document.getElementById("sim-flash");
  var simExtras = document.getElementById("sim-extras");
  var simCart = document.getElementById("sim-cart");
  var simBurst = document.getElementById("sim-burst");
  var simClear = document.getElementById("sim-clear");
  if (simFlash) simFlash.addEventListener("click", function () { sendSim("flash"); });
  if (simExtras) simExtras.addEventListener("click", function () { sendSim("extras"); });
  if (simCart) simCart.addEventListener("click", function () { sendSim("cart"); });
  if (simBurst) simBurst.addEventListener("click", sendBurst);
  if (simClear) simClear.addEventListener("click", clearSims);
  var closeReady = document.getElementById("close-ready");
  if (closeReady) closeReady.addEventListener("click", closeAllReady);
  var readyStat = document.getElementById("stat-ready");
  if (readyStat && readyStat.closest(".stat")) {
    readyStat.closest(".stat").addEventListener("click", function () {
      switchTab("por-cerrar");
    });
  }
  var payStat = document.getElementById("stat-queue");
  if (payStat && payStat.closest(".stat")) {
    payStat.closest(".stat").addEventListener("click", function () {
      switchTab("por-cobrar");
    });
    payStat.closest(".stat").style.cursor = "pointer";
  }

  (function bootCaja() {
    var pin = "";
    try {
      pin = sessionStorage.getItem("sh.cajaPin") || localStorage.getItem("sh.staffPin") || "";
    } catch (e) {}
    if (sessionStorage.getItem("sh.caja") === "1" && pin) {
      try { sessionStorage.setItem("sh.cajaPin", pin); } catch (e) {}
      openDesk();
      return;
    }
    if (pin) {
      fetch("/api/orders", { headers: { "X-House-Pin": pin } }).then(function (res) {
        if (res.ok) {
          try {
            sessionStorage.setItem("sh.cajaPin", pin);
            localStorage.setItem("sh.staffPin", pin);
          } catch (e) {}
          openDesk();
        }
      }).catch(function () {
        var expected = String((SH.settings && SH.settings().pin) || (SH.HOUSE && SH.HOUSE.pin) || "");
        if (pin && pin === expected) openDesk();
      });
    }
  })();

  setInterval(function () {
    if (deskReady && !document.getElementById("desk").hidden) refreshChat();
  }, 4000);
})();
