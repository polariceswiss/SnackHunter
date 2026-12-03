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
  var chatSeen = 0;
  var deskReady = false;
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
    root.setAttribute("data-cocina-skin", theme.skin || "ember");
    root.style.setProperty("--text-scale", String(theme.textScale || 1));
    root.style.setProperty("--radius-scale", String(theme.radiusScale || 1));
    if (theme.accent) root.style.setProperty("--ember", theme.accent);
    else root.style.removeProperty("--ember");
    root.setAttribute("data-ticket-density", theme.density || "cozy");
  }

  function paintConfigBtn() {
    var btn = $("config-btn");
    var dot = $("config-dot");
    if (!btn) return;
    var ready = cfg.setupDone && printerReady();
    var warn = !printerReady() || (cfg.tech === "serial" && !serialPort);
    btn.classList.toggle("is-ready", ready && !warn);
    btn.classList.toggle("is-warn", !!warn);
    btn.title = ready ? "Configuración · impresora lista" : "Configuración · impresora";
    if (dot) {
      dot.classList.toggle("is-ready", ready && !warn);
      dot.classList.toggle("is-warn", !!warn);
    }
  }

  function paintHint() {
    var hint = $("print-hint");
    if (!hint) return;
    if (cfg.setupDone && printerReady()) {
      hint.hidden = true;
      hint.textContent = "";
      return;
    }
    hint.hidden = false;
    hint.textContent = cfg.tech === "none"
      ? "Solo pantalla · abre ⚙ Config si quieres imprimir"
      : "Abre ⚙ Config para dejar la impresora lista";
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

  var ackedLista = {};

  function paintFromLocal() {
    rows = live(typeof SH.localOrders === "function" ? SH.localOrders() : rows);
    paintRail();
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
    return (list || []).filter(function (order) {
      if (ackedLista[order.id] && order.status === "lista") return false;
      // Only after caja "Enviar a cocina" — paid alone does not enter the rail.
      if (!order.kitchenSent) return false;
      if (order.status === "plancha" || order.status === "lista") return true;
      return order.status === "nueva";
    }).sort(function (a, b) {
      // Top of screen = next action / newest arrivals.
      var ra = queueRank(a);
      var rb = queueRank(b);
      if (ra !== rb) return ra - rb;
      var ta = String(a.kitchenSentAt || a.created || "");
      var tb = String(b.kitchenSentAt || b.created || "");
      // Newest drop in at the top within each lane.
      return tb.localeCompare(ta);
    });
  }

  function leaveRail(id, after) {
    var card = document.querySelector('.ticket-card[data-id="' + id + '"]');
    if (card) {
      card.classList.add("is-closing");
      setTimeout(function () {
        if (typeof after === "function") after();
      }, 300);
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
        refresh().then(function () { paintLink(meta && meta.link, meta && meta.reason === "sse"); });
      }, {
        visibleMs: POLL_MS,
        hiddenMs: 7000,
        onStatus: function (link) { paintLink(link, false); }
      });
      stopRealtime = typeof realtimeHandle === "function" ? realtimeHandle : realtimeHandle.stop;
    } else if (typeof SH.onHouseChange === "function") {
      SH.onHouseChange(function (event) {
        var key = event && event.detail && event.detail.key;
        if (!key || key === "sh.orders") {
          if (deskReady) refresh();
        }
      });
      paintLink({ mode: "bus", label: "Puente local · bus", ok: true, sse: false });
    }
  }

  function refresh() {
    return SH.loadOrders().then(function (all) {
      var next = live(all);
      var nextIds = {};
      next.forEach(function (o) { if (o && o.id) nextIds[o.id] = true; });
      var leaving = (rows || []).filter(function (o) { return o && o.id && !nextIds[o.id]; });
      detectNew(all);
      if (leaving.length) {
        leaving.forEach(function (o) {
          var card = document.querySelector('.ticket-card[data-id="' + o.id + '"]');
          if (card) card.classList.add("is-closing");
        });
        return new Promise(function (resolve) {
          setTimeout(function () {
            rows = next;
            paintRail();
            resolve(rows);
          }, 300);
        });
      }
      rows = next;
      paintRail();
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
      // Only caja "Enviar a cocina" → flash + silent auto-print on kitchen printer.
      var justSent = order.kitchenSent && (!was || !was.kitchenSent);
      if (justSent) showFlash(order);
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
      return {
        name: (line.qty || 1) + "× " + (line.name || line.id || ""),
        note: line.note || "",
        expand: lineNeedsExpand(line),
        parts: buildBits(line),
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
          detail += '<span class="parts">' + escapeHtml(row.parts.join(" · ")) + "</span>";
        }
      }
      return "<li><strong>" + escapeHtml(row.name) + "</strong>" + detail + "</li>";
    }).join("");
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
    $("flash-total").textContent = money(order.total);
    $("flash").hidden = false;
    if (window.SH && typeof SH.playSfx === "function") SH.playSfx("new");
    if (canAutoPrint() && !printed[order.id]) {
      printed[order.id] = true;
      printTicket(order, { silent: true });
    }
    flashTimer = setTimeout(function () {
      if (flashing && flashing.id === order.id) hideFlash();
    }, FLASH_MS);
  }

  function hideFlash() {
    $("flash").hidden = true;
    flashing = null;
  }

  function paintRail() {
    var rail = $("rail");
    var empty = $("empty");
    var count = $("queue-count");
    if (count) count.textContent = rows.length + (rows.length === 1 ? " en cola" : " en cola");
    if (!rows.length) {
      rail.innerHTML = "";
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    rail.innerHTML = rows.map(function (order, index) {
      var lines = itemLines(order);
      var title = lines.map(function (row) { return row.name; }).join(" · ") || "Pedido";
      var open = !!expanded[order.id];
      var badge = order.status === "plancha" ? '<span class="badge plancha">Preparando</span>' :
        order.status === "lista" ? '<span class="badge lista">Listo · caja</span>' :
        '<span class="badge paid">Nuevo</span>';
      var actions = "";
      if (order.status === "nueva" || order.status === "plancha") {
        if (order.status !== "plancha") {
          actions += '<button type="button" data-prep="' + order.id + '">Preparar</button>';
        }
        actions += '<button type="button" class="ready" data-ready="' + order.id + '">Listo</button>';
        actions += '<button type="button" class="ghost notes" data-notes="' + order.id + '">Listo + notas</button>';
      }
      if (order.status === "lista") {
        actions += '<button type="button" class="ghost" data-ack="' + order.id + '">Ya lo vio caja</button>';
      }
      actions += '<button class="ghost" type="button" data-print="' + order.id + '">Imprimir</button>';
      var kitchenBit = order.kitchenNote
        ? '<p class="kitchen-note">Nota a caja: ' + escapeHtml(order.kitchenNote) + "</p>"
        : (order.status === "lista"
          ? '<p class="kitchen-note is-ok">Avisado a caja · esperando cierre</p>'
          : (order.status === "plancha" ? '<p class="kitchen-note is-prep">En plancha · caja lo ve en naranja</p>' : ""));
      var allergy = allergyBanner(order);
      var allergyBit = allergy
        ? '<p class="allergy-banner" role="status">' + escapeHtml(allergy) + "</p>"
        : "";
      var stamp = stampLine(order);
      var detail =
        '<div class="ticket-detail' + (open ? " is-open" : "") + '" id="detail-' + order.id + '"' + (open ? "" : " hidden") + ">" +
          allergyBit +
          '<p class="detail-kicker">Qué pidió</p>' +
          "<ol>" + renderItems(lines, true) + "</ol>" +
          '<p class="detail-meta">' + escapeHtml(where(order)) + " · " + escapeHtml(order.pay || "") + " · " + money(order.total) + "</p>" +
          (stamp ? '<p class="detail-stamp">' + escapeHtml(stamp) + "</p>" : "") +
          kitchenBit +
        "</div>";
      var guestName = ((order.guest && order.guest.name) || "Sin nombre").toUpperCase();
      return (
        '<article class="ticket-card' +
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
          '<h3 class="dish-title">' + escapeHtml(title) + "</h3>" +
          (allergy && !open ? '<p class="allergy-banner is-compact">' + escapeHtml(allergy) + "</p>" : "") +
          '<p class="meta stamp">' + escapeHtml(stamp || when(order)) + "</p>" +
          '<p class="meta soft">' + lines.length + (lines.length === 1 ? " ítem" : " ítems") + " · " + escapeHtml(where(order)) + "</p>" +
          '<button type="button" class="expand-btn" data-expand="' + order.id + '" aria-expanded="' + (open ? "true" : "false") + '">' +
            (open ? "Cerrar pedido" : "Ver pedido") +
          "</button>" +
          detail +
          '<div class="actions">' + actions + "</div>" +
        "</article>"
      );
    }).join("");
  }

  function findOrder(id) {
    var hit = null;
    rows.forEach(function (order) { if (order.id === id) hit = order; });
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
    var guest = ((order.guest && order.guest.name) || "SIN NOMBRE").toUpperCase();
    var stamp = stampLine(order) || when(order) || "";
    var parts = [
      bytes(0x1b, 0x40),
      bytes(0x1b, 0x61, 0x01),
      bytes(0x1d, 0x21, 0x00), bytes("SNACK HUNTER\n"),
      bytes("COMANDA DE COCINA\n"),
      bytes("--------------------------------\n"),
      bytes(0x1d, 0x21, 0x11), bytes(String(order.id || "") + "\n"),
      bytes(0x1d, 0x21, 0x00),
      bytes("--------------------------------\n"),
      bytes(0x1d, 0x21, 0x11), bytes(guest + "\n"),
      bytes(0x1d, 0x21, 0x00),
      bytes(0x1b, 0x61, 0x00),
      bytes((stamp ? stamp + "\n" : "") + where(order) + " · " + (order.pay || "") + "\n"),
      bytes("--------------------------------\n")
    ];
    var allergy = allergyBanner(order);
    if (allergy) {
      parts.push(bytes(0x1d, 0x21, 0x11), bytes(allergy + "\n"), bytes(0x1d, 0x21, 0x00), bytes("\n"));
    }
    itemLines(order).forEach(function (row) {
      parts.push(bytes(0x1d, 0x21, 0x01), bytes(row.name + "\n"), bytes(0x1d, 0x21, 0x00));
      if (row.note) parts.push(bytes("  " + row.note + "\n"));
      if (row.expand && row.parts.length) parts.push(bytes("  " + row.parts.join(", ") + "\n"));
    });
    parts.push(bytes("--------------------------------\n"), bytes("TOTAL  " + money(order.total) + "\n\n\n"));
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
      return "<div style='margin:6px 0'><b style='font-size:15px'>" + escapeHtml(row.name) + "</b>" +
        (row.note ? "<div style='opacity:.75'>" + escapeHtml(row.note) + "</div>" : "") +
        (row.expand && row.parts.length ? "<div style='opacity:.65;font-size:12px'>" + escapeHtml(row.parts.join(" · ")) + "</div>" : "") +
        "</div>";
    }).join("");
    var allergy = allergyBanner(order);
    var stamp = stampLine(order) || when(order) || "";
    frame.srcdoc = "<!doctype html><html><body style='font-family:ui-monospace,Menlo,Consolas,monospace;padding:14px;color:#111;max-width:320px'>" +
      "<div style='text-align:center;letter-spacing:.18em;font-size:11px;font-weight:700'>SNACK HUNTER</div>" +
      "<div style='text-align:center;font-size:11px;margin:2px 0 10px;opacity:.7'>COMANDA DE COCINA</div>" +
      "<div style='text-align:center;font-size:28px;font-weight:800;letter-spacing:.04em'>" + escapeHtml(order.id || "") + "</div>" +
      "<div style='text-align:center;font-size:22px;font-weight:800;margin:8px 0 4px'>" + escapeHtml(guest) + "</div>" +
      "<div style='text-align:center;font-size:12px;opacity:.7;margin-bottom:10px'>" + escapeHtml(stamp) + " · " + escapeHtml(where(order)) + "</div>" +
      (allergy ? "<div style='font-weight:800;margin:8px 0;letter-spacing:.05em;border:1px solid #111;padding:6px'>" + escapeHtml(allergy) + "</div>" : "") +
      "<hr style='border:0;border-top:1px solid #111'>" + items +
      "<hr style='border:0;border-top:1px solid #111'>" +
      "<div style='display:flex;justify-content:space-between;font-weight:800;margin-top:8px'><span>TOTAL</span><span>" + money(order.total) + "</span></div>" +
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

  /* chat — same local+server bridge as caja */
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

  function paintChat(msgs) {
    var log = $("chat-log");
    if (!log) return;
    msgs = msgs || [];
    if (msgs.length > chatSeen && chatSeen > 0) {
      var last = msgs[msgs.length - 1];
      if (last && last.role === "boss") {
        if ($("chat")) $("chat").hidden = false;
        if (window.SH && typeof SH.playSfx === "function") SH.playSfx("new");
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
    var sender = window.SH && typeof SH.postChat === "function"
      ? SH.postChat({ role: ROLE, text: text, name: "Kitchen Crew" })
      : fetch("/api/chat", {
        method: "POST",
        headers: pinHeaders(),
        body: JSON.stringify({ role: ROLE, text: text, name: "Kitchen Crew", created: new Date().toISOString() })
      });
    return sender.then(function () { return refreshChat(); });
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
      skin: skinNode ? skinNode.getAttribute("data-skin") : (theme.skin || "ember"),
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
    if ($("tab-print")) $("tab-print").hidden = name !== "print";
    if ($("tab-look")) $("tab-look").hidden = name !== "look";
  }
  function toggleTechFields() {
    var tech = (document.querySelector('input[name="tech"]:checked') || {}).value;
    if ($("network-fields")) $("network-fields").hidden = tech !== "network";
    if ($("serial-fields")) $("serial-fields").hidden = tech !== "serial";
  }
  function openSettings(tab) {
    syncSettingsForm();
    syncLookForm();
    showSettingsTab(tab === "look" ? "look" : (cfg.setupDone ? "look" : "print"));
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
    saveCfg(Object.assign(readSettingsForm(), { setupDone: true }));
    saveTheme(readLookForm());
    closeSettings();
  });
  document.querySelectorAll(".settings-tab").forEach(function (tab) {
    tab.addEventListener("click", function () { showSettingsTab(tab.getAttribute("data-tab")); });
  });
  document.querySelectorAll('input[name="tech"]').forEach(function (n) { n.addEventListener("change", toggleTechFields); });
  document.querySelectorAll(".skin-card").forEach(function (card) {
    card.addEventListener("click", function () {
      document.querySelectorAll(".skin-card").forEach(function (node) { node.classList.remove("is-on"); });
      card.classList.add("is-on");
    });
  });
  $("save-print").addEventListener("click", function () {
    saveCfg(readSettingsForm());
    $("settings-msg").textContent = "Impresora guardada. Queda detrás de ⚙.";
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
  $("test-print").addEventListener("click", function () {
    saveCfg(readSettingsForm());
    printTicket({ id: "SH-DEMO", guest: { name: "Prueba" }, allergy: "HUEVO", pay: "mostrador", total: 1000, items: [{ name: "Cubano", qty: 1, note: "" }], service: "recoger" });
  });
  $("serial-connect").addEventListener("click", function () {
    if (!("serial" in navigator)) return;
    navigator.serial.requestPort().then(function (port) {
      return port.open({ baudRate: Number($("baud").value) || 9600 }).then(function () {
        serialPort = port;
        serialWriter = port.writable.getWriter();
        $("serial-status").textContent = "USB listo.";
        paintConfigBtn();
      });
    }).catch(function () {});
  });

  $("chat-toggle").addEventListener("click", function () {
    $("chat").hidden = !$("chat").hidden;
    if (!$("chat").hidden) refreshChat();
  });
  $("chat-close").addEventListener("click", function () { $("chat").hidden = true; });
  $("chat-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var text = $("chat-text").value.trim();
    if (!text) return;
    $("chat-text").value = "";
    sendChat(text);
  });

  $("rail").addEventListener("click", function (event) {
    var exp = event.target.closest("button[data-expand]");
    if (exp) {
      var eid = exp.getAttribute("data-expand");
      expanded[eid] = !expanded[eid];
      paintRail();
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
      // Mark listo — card stays in rail (waiting for caja) but bumps to ready lane.
      if (window.SH && typeof SH.markKitchenProgress === "function") {
        SH.markKitchenProgress(rid, "lista", { kitchenResult: "ok", kitchenNote: "" }).then(function () {
          paintFromLocal();
          showStar("¡Listo!");
          return refresh();
        });
      } else {
        setStatus(rid, {
          status: "lista",
          kitchenResult: "ok",
          kitchenNote: "",
          readyAt: new Date().toISOString()
        }, "¡Listo!");
      }
      return;
    }
    var notes = event.target.closest("button[data-notes]");
    if (notes) {
      openNoteModal(notes.getAttribute("data-notes"));
      return;
    }
    var ack = event.target.closest("button[data-ack]");
    if (ack) {
      var aid = ack.getAttribute("data-ack");
      leaveRail(aid, function () {
        ackedLista[aid] = true;
        paintFromLocal();
      });
      return;
    }
    var btn = event.target.closest("button[data-print]");
    if (!btn) return;
    var order = findOrder(btn.getAttribute("data-print"));
    if (order) printTicket(order);
  });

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
      if (window.SH && typeof SH.markKitchenProgress === "function") {
        SH.markKitchenProgress(nid, "lista", { kitchenResult: "notes", kitchenNote: text }).then(function () {
          paintFromLocal();
          showStar("Con notas");
          return refresh();
        });
      } else {
        setStatus(nid, {
          status: "lista",
          kitchenResult: "notes",
          kitchenNote: text,
          readyAt: new Date().toISOString()
        }, "Con notas");
      }
      closeNoteModal();
    });
  }

  $("settings").addEventListener("click", function (event) {
    if (event.target === $("settings")) { saveCfg(readSettingsForm()); closeSettings(); }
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
