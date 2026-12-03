(function () {
  "use strict";

  var SH = window.SH;
  var POLL_MS = 2000;
  var FLASH_MS = 3000;
  var STAR_MS = 2000;
  var STORE = "sh.cocinaPrint";
  var THEME_STORE = "sh.cocinaTheme";
  var ROLE = "crew";
  var seen = {};
  var flashing = null;
  var flashTimer = null;
  var starTimer = null;
  var rows = [];
  var pendingRows = [];
  var activeView = "cola";
  var chatSeen = 0;
  var deskReady = false;
  var CREW_PRESETS = [
    "Pedido listo · cliente puede pasar",
    "Listo en mostrador · avisa al cliente",
    "Retraso ~5 min en plancha",
    "Falta un ítem · revisa el pedido",
    "Alergia confirmada · cuidado",
    "Impresora sin papel / atascada",
    "¿Confirmaste el pago?",
    "Necesito más pan / insumos",
    "Pedido para carrito listo",
    "OK · recibido"
  ];
  var stopRealtime = null;
  var realtimeHandle = null;
  var serialPort = null;
  var serialWriter = null;
  var expanded = {};
  var cfg = loadCfg();
  var theme = loadTheme();

  function $(id) { return document.getElementById(id); }

  function money(cents) {
    return typeof SH.money === "function" ? SH.money(cents) : ("$" + ((cents || 0) / 100).toFixed(2));
  }

  function pinHeaders() {
    var pin = "";
    try { pin = sessionStorage.getItem("sh.cajaPin") || ""; } catch (e) {}
    return { "X-House-Pin": pin, "Content-Type": "application/json" };
  }

  function defaults() {
    return { tech: "browser", width: "80", copies: 1, autoPrint: true, autoCut: true, beep: false, host: "", port: 9100, baud: 9600, setupDone: false };
  }

  function themeDefaults() {
    return { skin: "ember", textScale: 1, radiusScale: 1, accent: "", density: "cozy" };
  }

  function normalizeSkin(name) {
    var allowed = { ember: 1, mustard: 1, sage: 1, char: 1, copper: 1 };
    // Migrate retired skins (midnight/paper) onto the current black-glass set.
    if (name === "midnight") return "char";
    if (name === "paper") return "mustard";
    return allowed[name] ? name : "ember";
  }

  function loadCfg() {
    try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE) || "{}")); }
    catch (e) { return defaults(); }
  }

  function loadTheme() {
    try { return Object.assign(themeDefaults(), JSON.parse(localStorage.getItem(THEME_STORE) || "{}")); }
    catch (e) { return themeDefaults(); }
  }

  function printerReady() {
    if (cfg.tech === "none") return true;
    if (cfg.tech === "network") return !!cfg.host;
    if (cfg.tech === "serial") return !!serialPort;
    return cfg.tech === "browser";
  }

  function saveCfg(next) {
    cfg = Object.assign(defaults(), next || cfg);
    if (printerReady()) cfg.setupDone = true;
    try { localStorage.setItem(STORE, JSON.stringify(cfg)); } catch (e) {}
    // Share printer profile with the house book (staff) — caja never configures it.
    try {
      if (window.SH && typeof SH.saveSettings === "function") {
        SH.saveSettings({
          printer: {
            tech: cfg.tech,
            host: cfg.host || "",
            port: Number(cfg.port) || 9100,
            width: cfg.width || "80",
            copies: Number(cfg.copies) || 1,
            autoPrint: !!cfg.autoPrint,
            autoCut: !!cfg.autoCut,
            setupDone: !!cfg.setupDone
          }
        });
        if (typeof SH.pushBook === "function") SH.pushBook();
      }
    } catch (e) {}
    paintConfigBtn();
    paintHint();
  }

  function saveTheme(next) {
    theme = Object.assign(themeDefaults(), next || theme);
    try { localStorage.setItem(THEME_STORE, JSON.stringify(theme)); } catch (e) {}
    applyTheme();
  }

  function applyTheme() {
    var root = document.documentElement;
    theme.skin = normalizeSkin(theme.skin || "ember");
    root.setAttribute("data-cocina-skin", theme.skin);
    root.style.setProperty("--text-scale", String(theme.textScale || 1));
    root.style.setProperty("--radius-scale", String(theme.radiusScale || 1));
    if (theme.accent) root.style.setProperty("--ember", theme.accent);
    else root.style.removeProperty("--ember");
    root.setAttribute("data-ticket-density", theme.density || "cozy");
    // Force a paint so kitchen staff feel the skin swap immediately.
    var atmo = document.querySelector(".atmosphere");
    if (atmo) {
      atmo.classList.remove("is-skin-flash");
      void atmo.offsetWidth;
      atmo.classList.add("is-skin-flash");
    }
  }

  function paintConfigBtn() {
    var btn = $("config-btn");
    var dot = $("config-dot");
    if (!btn) return;
    btn.classList.add("is-ready");
    btn.classList.remove("is-warn");
    btn.title = "Apariencia de cocina";
    if (dot) {
      dot.classList.add("is-ready");
      dot.classList.remove("is-warn");
    }
  }

  function paintHint() {
    var hint = $("print-hint");
    if (!hint) return;
    hint.hidden = true;
    hint.textContent = "";
  }

  function paintHousePin() {
    var node = $("house-pin-view");
    if (!node) return;
    var pin = String((window.SH && SH.settings && SH.settings().pin) || (SH.HOUSE && SH.HOUSE.pin) || "");
    node.textContent = pin || "—";
  }

  function allergyBanner(order) {
    var raw = (order && order.allergy) || "";
    if (!raw && typeof SH.formatAllergy === "function") raw = "";
    var text = typeof SH.formatAllergy === "function" ? SH.formatAllergy(raw) : String(raw || "").trim().toUpperCase();
    return text ? ("ALÉRGICO A: " + text) : "";
  }

  function wirePinEye(inputId, btnId) {
    var input = $(inputId);
    var btn = $(btnId);
    if (!input || !btn) return;
    btn.addEventListener("click", function () {
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-label", show ? "Ocultar clave" : "Mostrar clave");
    });
  }

  function openDesk() {
    if (deskReady) return;
    deskReady = true;
    try { sessionStorage.setItem("sh.cocina", "1"); } catch (e) {}
    var lock = $("lock");
    var desk = $("desk");
    function showDesk() {
      if (lock) lock.hidden = true;
      if (desk) {
        desk.hidden = false;
        desk.classList.remove("is-enter");
        void desk.offsetWidth;
        desk.classList.add("is-enter");
      }
      try { syncSettingsForm(); syncLookForm(); } catch (e) {}
      applyTheme();
      paintConfigBtn();
      paintHint();
      if (window.SHDeskI18n && typeof SHDeskI18n.mount === "function") {
        var bar = document.querySelector("#desk > .bar");
        if (bar) SHDeskI18n.mount(bar);
      }
      if ($("chat-toggle")) $("chat-toggle").classList.add("is-alive");
      tickClock();
      setInterval(tickClock, 1000);
      refresh();
      refreshChat();
      setInterval(refreshChat, 2500);
      armBridge();
      if (window.SH && typeof SH.playSfx === "function") {
        // Warm local buffers after PIN unlock (user gesture).
        try { new Audio("assets/sfx/bell-new.wav").load(); } catch (e) {}
        try { new Audio("assets/sfx/bell-ready.wav").load(); } catch (e) {}
      }
    }
    if (lock && !lock.hidden) {
      lock.classList.add("is-leaving");
      setTimeout(showDesk, 480);
    } else {
      showDesk();
    }
  }

  function showStar(label) {
    var burst = $("star-burst");
    var text = $("star-label");
    if (!burst) return;
    if (text) text.textContent = label || "Listo";
    if (window.SH && typeof SH.playSfx === "function") SH.playSfx("ready");
    clearTimeout(starTimer);
    burst.hidden = false;
    burst.classList.remove("is-on");
    void burst.offsetWidth;
    burst.classList.add("is-on");
    starTimer = setTimeout(function () {
      burst.classList.remove("is-on");
      burst.hidden = true;
    }, STAR_MS);
  }

  var noteOrderId = "";

  function splitOrders(list) {
    var cook = [];
    var pending = [];
    (list || []).forEach(function (order) {
      if (!order || !order.kitchenSent) return;
      if (order.status === "lista") pending.push(order);
      else if (order.status === "nueva" || order.status === "plancha") cook.push(order);
    });
    // Arrival priority: oldest first fills the left slots; closing one shifts the rest up.
    cook.sort(function (a, b) {
      var ra = queueRank(a);
      var rb = queueRank(b);
      if (ra !== rb) return ra - rb;
      return String(a.kitchenSentAt || a.created || "").localeCompare(String(b.kitchenSentAt || b.created || ""));
    });
    pending.sort(function (a, b) {
      return String(a.readyAt || a.updatedAt || a.created || "").localeCompare(String(b.readyAt || b.updatedAt || b.created || ""));
    });
    return { cook: cook, pending: pending };
  }

  function paintFromLocal() {
    var split = splitOrders(typeof SH.localOrders === "function" ? SH.localOrders() : rows.concat(pendingRows));
    rows = split.cook;
    pendingRows = split.pending;
    paintAll();
  }

  function switchView(name, opts) {
    opts = opts || {};
    // Pendientes is manual-only. Events (pedido nuevo / listo / reactivar) never force that tab.
    if (name === "pendientes" && !opts.manual) {
      name = activeView || "cola";
    }
    if (name !== "pendientes") name = "cola";
    activeView = name;
    document.querySelectorAll("#cocina-tabs .desk-tab").forEach(function (btn) {
      var on = btn.getAttribute("data-view") === activeView;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll("[data-view-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-view-panel") !== activeView;
    });
  }

  function stayOnCola() {
    if (activeView !== "cola") switchView("cola");
  }

  function paintTabCounts() {
    var c = $("tab-cola-count");
    var p = $("tab-pend-count");
    var q = $("queue-count");
    var pendTab = document.querySelector('#cocina-tabs [data-view="pendientes"]');
    if (c) c.textContent = String(rows.length);
    if (p) p.textContent = String(pendingRows.length);
    if (pendTab) pendTab.classList.toggle("has-pend", pendingRows.length > 0);
    if (q) {
      q.textContent = rows.length + " en cola" + (pendingRows.length ? " · " + pendingRows.length + " pendientes" : "");
    }
  }

  function moveToPending(id) {
    var hit = null;
    rows = rows.filter(function (order) {
      if (order.id === id) { hit = order; return false; }
      return true;
    });
    if (hit) {
      hit = Object.assign({}, hit, { status: "lista" });
      pendingRows = [hit].concat(pendingRows.filter(function (o) { return o.id !== id; }));
      expanded[id] = false;
    }
    paintAll();
  }

  function paintAll() {
    paintRail();
    paintPending();
    paintTabCounts();
  }

  function setStatus(id, patch, starLabel) {
    if (!window.SH || typeof SH.patchOrder !== "function") return;
    var body = typeof patch === "string" ? { status: patch } : (patch || {});
    return SH.patchOrder(id, body).then(function (res) {
      // Always paint local first — patchOrder writes the ledger before the wire returns.
      paintFromLocal();
      var ok = !!(res && res.ok === true);
      if (starLabel) showStar(starLabel);
      else if (body.status === "lista") showStar("¡Listo!");
      if (!ok) {
        var hint = $("print-hint");
        if (hint) {
          hint.hidden = false;
          hint.textContent = "Estado en esta pantalla · puente no confirmó (revisa PIN / server.py)";
        }
        return rows;
      }
      return refresh();
    });
  }

  function openNoteModal(id) {
    noteOrderId = id;
    var order = findOrder(id);
    if ($("note-title")) {
      $("note-title").textContent = (order && order.guest && order.guest.name) || id;
    }
    if ($("note-text")) $("note-text").value = (order && order.kitchenNote) || "";
    if ($("note-modal")) $("note-modal").hidden = false;
    setTimeout(function () { if ($("note-text")) $("note-text").focus(); }, 40);
  }

  function closeNoteModal() {
    noteOrderId = "";
    if ($("note-modal")) $("note-modal").hidden = true;
  }

  function rememberPin(pin) {
    try {
      sessionStorage.setItem("sh.cajaPin", pin);
      localStorage.setItem("sh.staffPin", pin);
    } catch (e) {}
  }

  function unlockWithPin(pin, offline) {
    rememberPin(pin);
    try {
      openDesk();
    } catch (err) {
      if ($("pin-error")) {
        $("pin-error").textContent = offline
          ? "Clave ok en local, pero falló la pantalla. Recarga."
          : "El servidor respondió, pero falló la cocina. Recarga.";
      }
    }
  }

  function tickClock() {
    var node = $("clock");
    if (node) node.textContent = new Date().toLocaleTimeString("es", { hour: "numeric", minute: "2-digit", second: "2-digit" });
  }

  function queueRank(order) {
    if (order.status === "nueva") return 0;
    if (order.status === "plancha") return 1;
    if (order.status === "lista") return 2;
    return 3;
  }

  function live(list) {
    return splitOrders(list).cook;
  }

  function pendingLive(list) {
    return splitOrders(list).pending;
  }

  function leaveRail(id, after) {
    var card = document.querySelector('#rail .ticket-card[data-id="' + id + '"]');
    if (card) {
      card.classList.add("is-closing");
      setTimeout(function () {
        if (typeof after === "function") after();
      }, 280);
      return;
    }
    if (typeof after === "function") after();
  }

  function paintLink(status, pulse) {
    var chip = $("link-chip");
    var label = $("link-label");
    if (!chip) return;
    var st = status || (realtimeHandle && realtimeHandle.link && realtimeHandle.link()) || {};
    if (label) label.textContent = st.label || "Puente";
    chip.classList.toggle("is-live", !!st.sse || st.mode === "bus");
    chip.classList.toggle("is-poll", !st.sse && st.mode === "poll");
    chip.classList.toggle("is-bad", st.ok === false);
    if (pulse) {
      chip.classList.remove("is-pulse");
      void chip.offsetWidth;
      chip.classList.add("is-pulse");
    }
  }

  function armBridge() {
    if (stopRealtime || !window.SH) return;
    if (typeof SH.onHouseChange === "function") {
      SH.onHouseChange(function (event) {
        var key = event && event.detail && event.detail.key;
        if (key === "sh.settings" || key === "sh.pin") {
          if (typeof SH.syncStaffPinFromSettings === "function") SH.syncStaffPinFromSettings();
          paintHousePin();
        }
      });
    }
    if (typeof SH.startRealtime === "function") {
      realtimeHandle = SH.startRealtime(function (meta) {
        if (!deskReady) return;
        if (meta && meta.reason === "ping") {
          paintLink(meta.link, false);
          return;
        }
        if (meta && meta.reason === "chat") {
          refreshChat();
          return;
        }
        if (meta && (meta.reason === "book" || meta.reason === "boot")) {
          if (typeof SH.syncStaffPinFromSettings === "function") SH.syncStaffPinFromSettings();
          paintHousePin();
        }
        refresh().then(function () { paintLink(meta && meta.link, meta && meta.reason === "sse"); });
      }, {
        visibleMs: POLL_MS,
        hiddenMs: 7000,
        onStatus: function (link) { paintLink(link, false); }
      });
      stopRealtime = typeof realtimeHandle === "function" ? realtimeHandle : realtimeHandle.stop;
    } else {
      paintLink({ mode: "bus", label: "Puente local · bus", ok: true, sse: false });
    }
  }

  function refresh() {
    return SH.loadOrders().then(function (all) {
      var split = splitOrders(all);
      var next = split.cook;
      var nextPending = split.pending;
      var nextIds = {};
      next.forEach(function (o) { if (o && o.id) nextIds[o.id] = true; });
      nextPending.forEach(function (o) { if (o && o.id) nextIds[o.id] = true; });
      var leavingCook = (rows || []).filter(function (o) { return o && o.id && !next.some(function (n) { return n.id === o.id; }); });
      detectNew(all);
      if (leavingCook.length) {
        leavingCook.forEach(function (o) {
          var card = document.querySelector('#rail .ticket-card[data-id="' + o.id + '"]');
          if (card) card.classList.add("is-closing");
        });
        return new Promise(function (resolve) {
          setTimeout(function () {
            rows = next;
            pendingRows = nextPending;
            paintAll();
            resolve(rows);
          }, 280);
        });
      }
      rows = next;
      pendingRows = nextPending;
      paintAll();
      return rows;
    });
  }

  var printed = {};

  function detectNew(all) {
    var firstBoot = !Object.keys(seen).length;
    (all || []).forEach(function (order) {
      if (!order || !order.id) return;
      var was = seen[order.id];
      seen[order.id] = { status: order.status, paid: !!order.paid, kitchenSent: !!order.kitchenSent };
      if (firstBoot) return;
      var live = order.status === "nueva" || order.status === "plancha" || order.status === "lista";
      var wasClosed = was && (was.status === "recogida" || was.status === "entregada" || was.status === "cancelada");
      // Only caja "Enviar a cocina" → flash + silent auto-print on kitchen printer.
      var justSent = order.kitchenSent && (!was || !was.kitchenSent);
      if (justSent) {
        stayOnCola();
        // Print lives in caja (Enviar a cocina). Cocina only flashes the new ticket.
        showFlash(order);
        return;
      }
      // Reactivado desde caja: siempre a Cola para que el ticket se vea en plancha.
      if (wasClosed && live) {
        stayOnCola();
        showFlash(order);
        if (order.status === "lista") showStar("Listo · reactivado");
        else if (order.status === "plancha") showStar("Preparando · reactivado");
        else showStar("Cola · reactivado");
      }
      // Nuevo listo mientras miras pendientes: badge sube, no se cambia de tab.
      if (was && was.status !== "lista" && order.status === "lista") {
        // leave activeView alone — never auto-open pendientes
      }
    });
  }

  function canAutoPrint() {
    if (!cfg.autoPrint || cfg.tech === "none") return false;
    if (cfg.tech === "network") return !!cfg.host;
    if (cfg.tech === "serial") return !!serialPort;
    // browser print always asks the OS — never auto from dispatch
    return false;
  }

  function lineNeedsExpand(line) {
    var note = String(line.note || "").trim();
    if (note) return true;
    return false;
  }

  function buildBits(line) {
    if (!line || !line.id || !SH.buildOf) return [];
    return (SH.buildOf(line.id) || []).map(function (key) {
      return SH.partLabel ? SH.partLabel(key) : key;
    });
  }

  function itemLines(order) {
    return (order.items || []).map(function (line) {
      var parts = buildBits(line);
      return {
        name: (line.qty || 1) + "× " + (line.name || line.id || ""),
        note: line.note || "",
        // Kitchen always sees build list vertical — never a horizontal · row.
        expand: true,
        parts: parts,
        id: line.id
      };
    });
  }

  function where(order) {
    if (order.service === "carrito" && order.drop) {
      return "Carrito · " + order.drop.label + (order.drop.door ? ", " + order.drop.door : "");
    }
    return "Recoger";
  }

  function when(order) {
    var d = new Date(order.created);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
  }

  function stampLine(order) {
    var created = new Date(order.created);
    var updated = order.updatedAt ? new Date(order.updatedAt) : null;
    var bits = [];
    if (!isNaN(created.getTime())) {
      bits.push(created.toLocaleString("es", {
        month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit"
      }));
      var mins = Math.max(0, Math.round((Date.now() - created.getTime()) / 60000));
      bits.push(mins < 1 ? "ahora" : mins + " min en cola");
    }
    var prep = window.SH && typeof SH.prepLabel === "function" ? SH.prepLabel(order) : "";
    if (prep) {
      bits.push(order.status === "lista" || order.readyAt ? ("prep " + prep) : ("lleva " + prep));
    }
    if (updated && !isNaN(updated.getTime()) && order.status && order.status !== "nueva") {
      bits.push("upd " + updated.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit", second: "2-digit" }));
    }
    return bits.join(" · ");
  }

  function escapeHtml(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderItems(list, expandedPrefer) {
    return list.map(function (row) {
      var expand = expandedPrefer || row.expand;
      var detail = "";
      if (expand) {
        if (row.note) detail += '<span class="note">' + escapeHtml(row.note) + "</span>";
        if (row.parts && row.parts.length) {
          detail += '<ul class="parts-list">' + row.parts.map(function (p) {
            return "<li>" + escapeHtml(p) + "</li>";
          }).join("") + "</ul>";
        }
      }
      return '<li class="dish-line"><strong>' + escapeHtml(row.name) + "</strong>" + detail + "</li>";
    }).join("");
  }

  function wrapPrint(text, width) {
    var w = Math.max(24, Number(width) || 32);
    var words = String(text || "").split(/\s+/);
    var lines = [];
    var cur = "";
    words.forEach(function (word) {
      if (!word) return;
      if (!cur) cur = word;
      else if ((cur + " " + word).length <= w) cur += " " + word;
      else {
        lines.push(cur);
        cur = word;
      }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  function paperCols() {
    return String(cfg.width || "80") === "58" ? 32 : 42;
  }

  function showFlash(order) {
    flashing = order;
    clearTimeout(flashTimer);
    var guest = (order.guest && order.guest.name) || "Sin nombre";
    $("flash-name").textContent = guest;
    $("flash-meta").textContent = order.id + " · " + (stampLine(order) || when(order)) + " · " + where(order);
    var allergy = allergyBanner(order);
    var allergyNode = $("flash-allergy");
    if (allergyNode) {
      allergyNode.hidden = !allergy;
      allergyNode.textContent = allergy;
    }
    $("flash-items").innerHTML = renderItems(itemLines(order), true);
    if ($("flash-total")) {
      $("flash-total").textContent = "";
      $("flash-total").hidden = true;
    }
    $("flash").hidden = false;
    if (window.SH && typeof SH.playSfx === "function") SH.playSfx("new");
    flashTimer = setTimeout(function () {
      if (flashing && flashing.id === order.id) hideFlash();
    }, FLASH_MS);
  }

  function hideFlash() {
    $("flash").hidden = true;
    flashing = null;
  }

  function orderCardHtml(order, index, mode) {
    var lines = itemLines(order);
    var open = !!expanded[order.id];
    var badge = order.status === "plancha" ? '<span class="badge plancha">Preparando</span>' :
      order.status === "lista" ? '<span class="badge lista">Pendiente recoger</span>' :
      '<span class="badge paid">Nuevo</span>';
    var actions = "";
    if (mode === "cook") {
      if (order.status !== "plancha") {
        actions += '<button type="button" data-prep="' + order.id + '">Preparar</button>';
      }
      actions += '<button type="button" class="ready" data-ready="' + order.id + '">Listo</button>';
      actions += '<button type="button" class="ghost notes" data-notes="' + order.id + '">Listo + notas</button>';
    }
    var kitchenBit = order.kitchenNote
      ? '<p class="kitchen-note">Nota a caja: ' + escapeHtml(order.kitchenNote) + "</p>"
      : (order.status === "lista"
        ? '<p class="kitchen-note is-ok">Esperando que caja cierre el pedido</p>'
        : (order.status === "plancha" ? '<p class="kitchen-note is-prep">En plancha</p>' : ""));
    var allergy = allergyBanner(order);
    var stamp = stampLine(order);
    var guestName = ((order.guest && order.guest.name) || "Sin nombre").toUpperCase();
    var prep = window.SH && typeof SH.prepLabel === "function" ? SH.prepLabel(order) : "";
    var preview = lines.length
      ? escapeHtml(lines[0].name) + (lines.length > 1 ? " +" + (lines.length - 1) : "")
      : "Pedido";
    return (
      '<article class="ticket-card is-comanda' +
        (order.status === "nueva" ? " is-hot" : "") +
        (order.status === "plancha" ? " is-prep" : "") +
        (order.status === "lista" ? " is-ready" : "") +
        (allergy ? " has-allergy" : "") +
        (open ? " is-expanded" : "") +
        '" data-id="' + order.id + '" style="--i:' + index + '">' +
        '<div class="ticket-top">' +
          '<span class="ord">#' + ("0" + (index + 1)).slice(-2) + "</span>" +
          badge +
          (allergy ? '<span class="badge allergy">Alergia</span>' : "") +
        "</div>" +
        '<p class="order-num">' + escapeHtml(order.id) + "</p>" +
        '<p class="who">' + escapeHtml(guestName) + "</p>" +
        '<p class="dish-preview">' + preview + "</p>" +
        '<p class="meta stamp">' + escapeHtml(stamp || when(order)) + (prep ? " · prep " + escapeHtml(prep) : "") + "</p>" +
        '<p class="meta soft">' + lines.length + (lines.length === 1 ? " ítem" : " ítems") +
          " · " + escapeHtml(where(order)) + "</p>" +
        (allergy && !open ? '<p class="allergy-banner is-compact">' + escapeHtml(allergy) + "</p>" : "") +
        '<button type="button" class="expand-btn" data-expand="' + order.id + '" aria-expanded="' + (open ? "true" : "false") + '">' +
          (open ? "Cerrar detalle" : "Ver pedido") +
        "</button>" +
        '<div class="ticket-detail' + (open ? " is-open" : "") + '"' + (open ? "" : " hidden") + ">" +
          (allergy ? '<p class="allergy-banner">' + escapeHtml(allergy) + "</p>" : "") +
          '<p class="detail-kicker">Comanda</p>' +
          '<ol class="comanda-list">' + renderItems(lines, true) + "</ol>" +
          kitchenBit +
        "</div>" +
        '<div class="actions">' + actions + "</div>" +
      "</article>"
    );
  }

  function paintRail() {
    var rail = $("rail");
    var empty = $("empty");
    if (!rail) return;
    if (!rows.length) {
      rail.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    rail.innerHTML = rows.map(function (order, index) {
      return orderCardHtml(order, index, "cook");
    }).join("");
  }

  function paintPending() {
    var rail = $("pending-rail");
    var empty = $("pending-empty");
    if (!rail) return;
    if (!pendingRows.length) {
      rail.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    rail.innerHTML = pendingRows.map(function (order, index) {
      return orderCardHtml(order, index, "pending");
    }).join("");
  }

  function findOrder(id) {
    var hit = null;
    rows.concat(pendingRows).forEach(function (order) { if (order.id === id) hit = order; });
    return hit;
  }

  /* print (same ESC/POS helpers, shortened) */
  function enc(text) {
    var out = [];
    String(text || "").split("").forEach(function (ch) {
      var code = ch.charCodeAt(0);
      if (code < 128) out.push(code);
      else out.push(({ "á": 160, "é": 130, "í": 161, "ó": 162, "ú": 163, "ñ": 164, "Ñ": 165, "¿": 168, "¡": 173 })[ch] || 63);
    });
    return out;
  }
  function bytes() {
    var chunks = [];
    for (var i = 0; i < arguments.length; i++) {
      var part = arguments[i];
      if (typeof part === "number") chunks.push(part);
      else if (typeof part === "string") chunks = chunks.concat(enc(part));
      else if (part && part.length) chunks = chunks.concat(Array.prototype.slice.call(part));
    }
    return new Uint8Array(chunks);
  }
  function buildEscPos(order) {
    var cols = paperCols();
    var rule = new Array(cols + 1).join("-") + "\n";
    var guest = ((order.guest && order.guest.name) || "SIN NOMBRE").toUpperCase();
    var stamp = stampLine(order) || when(order) || "";
    var parts = [
      bytes(0x1b, 0x40),
      bytes(0x1b, 0x61, 0x01),
      bytes(0x1d, 0x21, 0x00), bytes("SNACK HUNTER\n"),
      bytes("COMANDA\n"),
      bytes(rule),
      bytes(0x1d, 0x21, 0x11), bytes(String(order.id || "") + "\n"),
      bytes(0x1d, 0x21, 0x00),
      bytes(rule),
      bytes(0x1d, 0x21, 0x11)
    ];
    wrapPrint(guest, Math.max(12, Math.floor(cols / 2))).forEach(function (line) {
      parts.push(bytes(line + "\n"));
    });
    parts.push(
      bytes(0x1d, 0x21, 0x00),
      bytes(0x1b, 0x61, 0x00)
    );
    if (stamp) wrapPrint(stamp, cols).forEach(function (line) { parts.push(bytes(line + "\n")); });
    wrapPrint(where(order) + " / " + (order.pay || ""), cols).forEach(function (line) {
      parts.push(bytes(line + "\n"));
    });
    parts.push(bytes(rule));
    var allergy = allergyBanner(order);
    if (allergy) {
      parts.push(bytes(0x1d, 0x21, 0x11));
      wrapPrint(allergy, Math.max(12, Math.floor(cols / 2))).forEach(function (line) {
        parts.push(bytes(line + "\n"));
      });
      parts.push(bytes(0x1d, 0x21, 0x00), bytes("\n"));
    }
    itemLines(order).forEach(function (row) {
      parts.push(bytes(0x1d, 0x21, 0x01));
      wrapPrint(row.name, Math.max(16, cols - 2)).forEach(function (line) {
        parts.push(bytes(line + "\n"));
      });
      parts.push(bytes(0x1d, 0x21, 0x00));
      if (row.note) wrapPrint("  " + row.note, cols).forEach(function (line) { parts.push(bytes(line + "\n")); });
      if (row.parts && row.parts.length) {
        row.parts.forEach(function (part) {
          wrapPrint("  + " + part, cols).forEach(function (line) { parts.push(bytes(line + "\n")); });
        });
      }
      parts.push(bytes("\n"));
    });
    // Cocina ticket: no price — only the comanda.
    parts.push(bytes(rule), bytes("\n\n"));
    if (cfg.autoCut) parts.push(bytes(0x1d, 0x56, 0x00));
    var total = 0; parts.forEach(function (p) { total += p.length; });
    var out = new Uint8Array(total); var o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }
  function toBase64(u8) {
    var s = ""; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }
  function printBrowser(order) {
    var frame = $("print-frame");
    if (!frame) return Promise.resolve();
    var guest = ((order.guest && order.guest.name) || "Sin nombre").toUpperCase();
    var items = itemLines(order).map(function (row) {
      var extras = "";
      if (row.note) extras += "<div class='note'>" + escapeHtml(row.note) + "</div>";
      if (row.parts && row.parts.length) {
        extras += "<ul class='parts'>" + row.parts.map(function (p) {
          return "<li>+ " + escapeHtml(p) + "</li>";
        }).join("") + "</ul>";
      }
      return "<li><b>" + escapeHtml(row.name) + "</b>" + extras + "</li>";
    }).join("");
    var allergy = allergyBanner(order);
    var stamp = stampLine(order) || when(order) || "";
    var mm = String(cfg.width || "80") === "58" ? "58mm" : "72mm";
    frame.srcdoc = "<!doctype html><html><head><style>" +
      "@page{size:" + mm + " auto;margin:0}" +
      "body{margin:0;padding:10px 8px;font-family:ui-monospace,Menlo,Consolas,monospace;color:#111;width:" + mm + ";max-width:" + mm + ";box-sizing:border-box}" +
      ".brand{text-align:center;letter-spacing:.16em;font-size:10px;font-weight:700}" +
      ".sub{text-align:center;font-size:10px;margin:2px 0 8px;opacity:.7}" +
      ".oid{text-align:center;font-size:22px;font-weight:800}" +
      ".who{text-align:center;font-size:18px;font-weight:800;margin:6px 0 2px;word-break:break-word}" +
      ".meta{text-align:center;font-size:11px;opacity:.7;margin-bottom:8px;line-height:1.35}" +
      ".allergy{font-weight:800;margin:6px 0;border:1px solid #111;padding:5px;font-size:12px;text-align:center}" +
      "hr{border:0;border-top:1px dashed #111;margin:8px 0}" +
      "ol{list-style:none;margin:0;padding:0}" +
      "ol>li{margin:0 0 10px;padding:0 0 8px;border-bottom:1px dotted #bbb}" +
      "ol>li:last-child{border-bottom:0;margin-bottom:0}" +
      "b{display:block;font-size:14px;line-height:1.25}" +
      ".note{margin-top:3px;font-size:12px;opacity:.8}" +
      ".parts{margin:3px 0 0;padding:0;list-style:none;font-size:11px;opacity:.7}" +
      ".parts li{display:block;margin:2px 0}" +
      "</style></head><body>" +
      "<div class='brand'>SNACK HUNTER</div>" +
      "<div class='sub'>COMANDA DE COCINA</div>" +
      "<div class='oid'>" + escapeHtml(order.id || "") + "</div>" +
      "<div class='who'>" + escapeHtml(guest) + "</div>" +
      "<div class='meta'>" + escapeHtml(stamp) + "<br>" + escapeHtml(where(order)) + "</div>" +
      (allergy ? "<div class='allergy'>" + escapeHtml(allergy) + "</div>" : "") +
      "<hr><ol>" + items + "</ol><hr>" +
      "<script>onload=function(){print()}<\/script></body></html>";
    return Promise.resolve();
  }
  function printNetwork(order) {
    return fetch("/api/print", {
      method: "POST",
      headers: pinHeaders(),
      body: JSON.stringify({ host: cfg.host, port: Number(cfg.port) || 9100, data: toBase64(buildEscPos(order)) })
    }).then(function (res) { if (!res.ok) throw new Error("print"); });
  }
  function printOnce(order) {
    if (cfg.tech === "network") return printNetwork(order);
    if (cfg.tech === "serial") {
      if (!serialWriter) return Promise.reject(new Error("serial"));
      return serialWriter.write(buildEscPos(order));
    }
    return printBrowser(order);
  }
  function printTicket(order, opts) {
    opts = opts || {};
    if (cfg.tech === "none") return Promise.resolve();
    if (cfg.tech === "browser") {
      if (opts.silent) return Promise.resolve();
      return printBrowser(order);
    }
    var copies = Math.max(1, Math.min(5, Number(cfg.copies) || 1));
    var chain = Promise.resolve();
    for (var n = 0; n < copies; n++) chain = chain.then(function () { return printOnce(order); });
    return chain.catch(function () {
      // Auto-print from caja dispatch must never ask / open config.
      if (!opts.silent) openSettings();
    });
  }

  /* chat — bot-style presets + local/server bridge */
  function paintChatPresets() {
    var box = $("chat-presets");
    if (!box) return;
    box.innerHTML = CREW_PRESETS.map(function (text) {
      return '<button type="button" class="chat-chip" data-preset="' + escapeHtml(text) + '">' + escapeHtml(text) + "</button>";
    }).join("");
  }

  function refreshChat() {
    var loader = window.SH && typeof SH.loadChat === "function"
      ? SH.loadChat()
      : fetch("/api/chat", { headers: pinHeaders() }).then(function (res) {
        if (!res.ok) throw new Error("no");
        return res.json();
      }).catch(function () { return []; });
    return loader.then(function (msgs) {
      paintChat(Array.isArray(msgs) ? msgs : []);
    });
  }

  function pulseChat(kind) {
    var btn = $("chat-toggle");
    if (!btn) return;
    btn.classList.add("is-alive");
    btn.classList.remove("is-hot", "is-ping");
    void btn.offsetWidth;
    if (kind === "hot" || kind === "ping") {
      btn.classList.add(kind === "ping" ? "is-ping" : "is-hot");
      setTimeout(function () {
        btn.classList.remove("is-hot");
        if (!$("chat") || $("chat").hidden) return;
        btn.classList.remove("is-ping");
      }, 1500);
    }
  }

  function setChatOpen(open) {
    var panel = $("chat");
    var btn = $("chat-toggle");
    if (!panel) return;
    panel.hidden = !open;
    if (btn) {
      btn.classList.add("is-alive");
      btn.classList.toggle("is-open", !!open);
      if (open) btn.classList.remove("is-ping");
    }
    if (open) {
      paintChatPresets();
      refreshChat();
    }
  }

  function paintChat(msgs) {
    var log = $("chat-log");
    if (!log) return;
    msgs = msgs || [];
    if (msgs.length > chatSeen && chatSeen > 0) {
      var last = msgs[msgs.length - 1];
      if (last && last.role === "boss") {
        setChatOpen(true);
        pulseChat("ping");
        if (window.SH && typeof SH.playSfx === "function") SH.playSfx("new");
      } else {
        pulseChat("hot");
      }
    }
    chatSeen = msgs.length;
    log.innerHTML = msgs.map(function (m) {
      return '<div class="chat-bubble is-' + escapeHtml(m.role) + '"><b>' + escapeHtml(m.name || m.role) + "</b><p>" +
        escapeHtml(m.text) + "</p></div>";
    }).join("");
    log.scrollTop = log.scrollHeight;
  }

  function sendChat(text) {
    pulseChat("hot");
    var sender = window.SH && typeof SH.postChat === "function"
      ? SH.postChat({ role: ROLE, text: text, name: "Kitchen Crew" })
      : fetch("/api/chat", {
        method: "POST",
        headers: pinHeaders(),
        body: JSON.stringify({ role: ROLE, text: text, name: "Kitchen Crew", created: new Date().toISOString() })
      });
    return sender.then(function () {
      return refreshChat().then(function () { pulseChat("hot"); });
    });
  }

  /* settings */
  function syncSettingsForm() {
    document.querySelectorAll('input[name="tech"]').forEach(function (n) { n.checked = n.value === cfg.tech; });
    if ($("paper-width")) $("paper-width").value = String(cfg.width || "80");
    if ($("copies")) $("copies").value = String(cfg.copies || 1);
    if ($("auto-print")) $("auto-print").checked = !!cfg.autoPrint;
    if ($("auto-cut")) $("auto-cut").checked = !!cfg.autoCut;
    if ($("beep")) $("beep").checked = !!cfg.beep;
    if ($("net-host")) $("net-host").value = cfg.host || "";
    if ($("net-port")) $("net-port").value = String(cfg.port || 9100);
    if ($("baud")) $("baud").value = String(cfg.baud || 9600);
    toggleTechFields();
  }
  function readSettingsForm() {
    var techNode = document.querySelector('input[name="tech"]:checked');
    return {
      tech: techNode ? techNode.value : "browser",
      width: $("paper-width").value || "80",
      copies: Number($("copies").value) || 1,
      autoPrint: $("auto-print").checked,
      autoCut: $("auto-cut").checked,
      beep: $("beep").checked,
      host: ($("net-host").value || "").trim(),
      port: Number($("net-port").value) || 9100,
      baud: Number($("baud").value) || 9600,
      setupDone: true
    };
  }
  function syncLookForm() {
    document.querySelectorAll(".skin-card").forEach(function (card) {
      card.classList.toggle("is-on", card.getAttribute("data-skin") === (theme.skin || "ember"));
    });
    if ($("text-scale")) $("text-scale").value = String(theme.textScale || 1);
    if ($("radius-scale")) $("radius-scale").value = String(theme.radiusScale || 1);
    if ($("accent-color")) $("accent-color").value = theme.accent || "#e8913a";
    if ($("ticket-density")) $("ticket-density").value = theme.density || "cozy";
  }
  function readLookForm() {
    var skinNode = document.querySelector(".skin-card.is-on");
    return {
      skin: normalizeSkin(skinNode ? skinNode.getAttribute("data-skin") : (theme.skin || "ember")),
      textScale: Number($("text-scale") && $("text-scale").value) || 1,
      radiusScale: Number($("radius-scale") && $("radius-scale").value) || 1,
      accent: ($("accent-color") && $("accent-color").value) || "",
      density: ($("ticket-density") && $("ticket-density").value) || "cozy"
    };
  }
  function showSettingsTab(name) {
    document.querySelectorAll(".settings-tab").forEach(function (tab) {
      var on = tab.getAttribute("data-tab") === name;
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
    if ($("tab-print")) $("tab-print").hidden = true;
    if ($("tab-look")) $("tab-look").hidden = false;
  }
  function toggleTechFields() {
    var tech = (document.querySelector('input[name="tech"]:checked') || {}).value;
    if ($("network-fields")) $("network-fields").hidden = tech !== "network";
    if ($("serial-fields")) $("serial-fields").hidden = tech !== "serial";
  }
  function openSettings() {
    syncLookForm();
    paintHousePin();
    showSettingsTab("look");
    $("settings").hidden = false;
  }
  function closeSettings() { $("settings").hidden = true; }

  /* events */
  wirePinEye("pin", "pin-eye");

  $("pin-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var pin = $("pin").value.trim();
    $("pin-error").textContent = "";
    if (!pin) { $("pin-error").textContent = "Escribe la clave."; return; }
    var expected = String((window.SH && SH.settings && SH.settings().pin) || (SH.HOUSE && SH.HOUSE.pin) || "3799");
    fetch("/api/orders", { headers: { "X-House-Pin": pin } }).then(function (res) {
      if (res.status === 401) {
        $("pin-error").textContent = "Clave incorrecta.";
        return;
      }
      if (res.ok) {
        unlockWithPin(pin, false);
        return;
      }
      // Server up but odd status — still allow local house pin (same as caja).
      if (pin === expected) unlockWithPin(pin, true);
      else $("pin-error").textContent = "Clave incorrecta (servidor " + res.status + ").";
    }).catch(function () {
      if (pin === expected) {
        unlockWithPin(pin, true);
        return;
      }
      $("pin-error").textContent = "Clave incorrecta.";
    });
  });

  $("out").addEventListener("click", function () {
    try {
      sessionStorage.removeItem("sh.cocina");
      sessionStorage.removeItem("sh.cajaPin");
    } catch (e) {}
    location.reload();
  });
  if ($("config-btn")) $("config-btn").addEventListener("click", function () { openSettings(); });
  $("settings-close").addEventListener("click", function () {
    saveTheme(readLookForm());
    closeSettings();
  });
  document.querySelectorAll(".settings-tab").forEach(function (tab) {
    tab.addEventListener("click", function () { showSettingsTab(tab.getAttribute("data-tab")); });
  });
  document.querySelectorAll(".skin-card").forEach(function (card) {
    card.addEventListener("click", function () {
      document.querySelectorAll(".skin-card").forEach(function (node) { node.classList.remove("is-on"); });
      card.classList.add("is-on");
      var next = readLookForm();
      next.skin = normalizeSkin(card.getAttribute("data-skin"));
      saveTheme(next);
      if ($("settings-msg")) $("settings-msg").textContent = "Skin · " + (card.querySelector("b") && card.querySelector("b").textContent || next.skin);
    });
  });
  ["text-scale", "radius-scale", "accent-color", "ticket-density"].forEach(function (id) {
    var node = $(id);
    if (!node) return;
    node.addEventListener("change", function () {
      saveTheme(readLookForm());
    });
    node.addEventListener("input", function () {
      if (id === "accent-color") saveTheme(readLookForm());
    });
  });
  if ($("save-look")) {
    $("save-look").addEventListener("click", function () {
      saveTheme(readLookForm());
      $("settings-msg").textContent = "Look aplicado en esta cocina.";
    });
  }
  if ($("reset-look")) {
    $("reset-look").addEventListener("click", function () {
      saveTheme(themeDefaults());
      syncLookForm();
      $("settings-msg").textContent = "Look de fábrica.";
    });
  }

  var cocinaTabs = $("cocina-tabs");
  if (cocinaTabs) {
    cocinaTabs.addEventListener("click", function (event) {
      var tab = event.target.closest("[data-view]");
      if (!tab) return;
      switchView(tab.getAttribute("data-view"), { manual: true });
    });
  }

  $("chat-toggle").addEventListener("click", function () {
    setChatOpen($("chat").hidden);
  });
  $("chat-close").addEventListener("click", function () { setChatOpen(false); });
  $("chat-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var text = $("chat-text").value.trim();
    if (!text) return;
    $("chat-text").value = "";
    sendChat(text);
  });
  var chatPresets = $("chat-presets");
  if (chatPresets) {
    chatPresets.addEventListener("click", function (event) {
      var chip = event.target.closest("[data-preset]");
      if (!chip) return;
      sendChat(chip.getAttribute("data-preset"));
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if ($("note-modal") && !$("note-modal").hidden) {
      event.preventDefault();
      closeNoteModal();
      return;
    }
    if ($("settings") && !$("settings").hidden) {
      event.preventDefault();
      saveTheme(readLookForm());
      closeSettings();
      return;
    }
    if ($("chat") && !$("chat").hidden) {
      event.preventDefault();
      setChatOpen(false);
    }
  });

  function onCookClick(event) {
    var exp = event.target.closest("button[data-expand]");
    if (exp) {
      var eid = exp.getAttribute("data-expand");
      expanded[eid] = !expanded[eid];
      paintAll();
      return;
    }
    var prep = event.target.closest("button[data-prep]");
    if (prep) {
      var pid = prep.getAttribute("data-prep");
      if (window.SH && typeof SH.markKitchenProgress === "function") {
        SH.markKitchenProgress(pid, "plancha").then(function () {
          paintFromLocal();
          showStar("Preparar");
          return refresh();
        });
      } else {
        setStatus(pid, { status: "plancha", kitchenResult: "prep", prepStartedAt: new Date().toISOString() }, "Preparar");
      }
      return;
    }
    var ready = event.target.closest("button[data-ready]");
    if (ready) {
      var rid = ready.getAttribute("data-ready");
      leaveRail(rid, function () {
        moveToPending(rid);
        // Stay on Cola (principal). Pendientes tab only updates its badge/count.
        var go = window.SH && typeof SH.markKitchenProgress === "function"
          ? SH.markKitchenProgress(rid, "lista", { kitchenResult: "ok", kitchenNote: "" })
          : SH.patchOrder(rid, {
            status: "lista",
            kitchenResult: "ok",
            kitchenNote: "",
            readyAt: new Date().toISOString()
          });
        go.then(function () {
          showStar("¡Listo!");
          return refresh();
        }).then(function () {
          stayOnCola();
        });
      });
      return;
    }
    var notes = event.target.closest("button[data-notes]");
    if (notes) {
      openNoteModal(notes.getAttribute("data-notes"));
      return;
    }
  }
  if ($("rail")) $("rail").addEventListener("click", onCookClick);
  if ($("pending-rail")) $("pending-rail").addEventListener("click", onCookClick);

  if ($("note-cancel")) $("note-cancel").addEventListener("click", closeNoteModal);
  if ($("note-modal")) {
    $("note-modal").addEventListener("click", function (event) {
      if (event.target === $("note-modal")) closeNoteModal();
    });
  }
  if ($("note-form")) {
    $("note-form").addEventListener("submit", function (event) {
      event.preventDefault();
      var text = ($("note-text") && $("note-text").value || "").trim();
      if (!noteOrderId || !text) return;
      var nid = noteOrderId;
      closeNoteModal();
      leaveRail(nid, function () {
        moveToPending(nid);
        var go = window.SH && typeof SH.markKitchenProgress === "function"
          ? SH.markKitchenProgress(nid, "lista", { kitchenResult: "notes", kitchenNote: text })
          : SH.patchOrder(nid, {
            status: "lista",
            kitchenResult: "notes",
            kitchenNote: text,
            readyAt: new Date().toISOString()
          });
        go.then(function () {
          showStar("Con notas");
          return refresh();
        }).then(function () {
          stayOnCola();
        });
      });
    });
  }

  $("settings").addEventListener("click", function (event) {
    if (event.target === $("settings")) {
      saveTheme(readLookForm());
      closeSettings();
    }
  });

  applyTheme();
  paintConfigBtn();
  paintHint();

  (function boot() {
    var pin = "";
    try {
      pin = sessionStorage.getItem("sh.cajaPin") || localStorage.getItem("sh.staffPin") || "";
    } catch (e) {}
    if (sessionStorage.getItem("sh.cocina") === "1" && pin) {
      unlockWithPin(pin, false);
      return;
    }
    // Same browser already unlocked caja — enter Kitchen Crew without retyping.
    if (pin) {
      fetch("/api/orders", { headers: { "X-House-Pin": pin } }).then(function (res) {
        if (res.ok) unlockWithPin(pin, false);
        else paintConfigBtn();
      }).catch(function () {
        var expected = String((window.SH && SH.settings && SH.settings().pin) || (SH.HOUSE && SH.HOUSE.pin) || "3799");
        if (pin === expected) unlockWithPin(pin, true);
        else paintConfigBtn();
      });
      return;
    }
    paintConfigBtn();
  })();
})();
