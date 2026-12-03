(function () {
  "use strict";

  var SH = window.SH;
  var POLL_MS = 2000;
  var FLASH_MS = 10000;
  var STORE = "sh.cocinaPrint";
  var seen = {};
  var flashing = null;
  var flashTimer = null;
  var rows = [];
  var serialPort = null;
  var serialWriter = null;
  var cfg = loadCfg();

  function $(id) { return document.getElementById(id); }

  function money(cents) {
    return typeof SH.money === "function" ? SH.money(cents) : ("$" + ((cents || 0) / 100).toFixed(2));
  }

  function defaults() {
    return {
      tech: "browser",
      width: "80",
      copies: 1,
      autoPrint: true,
      autoCut: true,
      beep: false,
      host: "",
      port: 9100,
      baud: 9600
    };
  }

  function loadCfg() {
    try {
      return Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE) || "{}"));
    } catch (e) {
      return defaults();
    }
  }

  function saveCfg(next) {
    cfg = Object.assign(defaults(), next || cfg);
    try { localStorage.setItem(STORE, JSON.stringify(cfg)); } catch (e) {}
    paintPrintChip();
    paintHint();
  }

  function techLabel(tech) {
    return ({
      browser: "Sistema / diálogo",
      network: "Térmica de red",
      serial: "USB Serial",
      none: "Solo pantalla"
    })[tech] || "Impresora";
  }

  function paintPrintChip() {
    var chip = $("print-chip");
    var label = $("print-label");
    if (!chip || !label) return;
    label.textContent = techLabel(cfg.tech);
    chip.classList.remove("is-ready", "is-warn");
    if (cfg.tech === "none") return;
    if (cfg.tech === "network" && !cfg.host) {
      chip.classList.add("is-warn");
      return;
    }
    if (cfg.tech === "serial" && !serialPort) {
      chip.classList.add("is-warn");
      return;
    }
    chip.classList.add("is-ready");
  }

  function paintHint() {
    var hint = $("print-hint");
    if (!hint) return;
    if (cfg.tech === "none") {
      hint.textContent = "Sin impresión automática.";
      return;
    }
    if (cfg.tech === "browser") {
      hint.textContent = cfg.autoPrint
        ? "Al llegar imprime · elige la tiquetadora en el diálogo (o déjala como predeterminada)."
        : "Impresión manual · sistema / diálogo.";
      return;
    }
    if (cfg.tech === "network") {
      hint.textContent = cfg.host
        ? ("ESC/POS → " + cfg.host + ":" + (cfg.port || 9100) + " · " + cfg.width + " mm")
        : "Falta la IP de la tiquetadora de red.";
      return;
    }
    hint.textContent = serialPort
      ? ("USB Serial conectado · " + cfg.width + " mm")
      : "Conecta el USB de la tiquetadora en Impresoras.";
  }

  function openDesk() {
    try { sessionStorage.setItem("sh.caja", "1"); } catch (e) {}
    $("lock").hidden = true;
    $("desk").hidden = false;
    syncSettingsForm();
    paintPrintChip();
    paintHint();
    tickClock();
    setInterval(tickClock, 1000);
    refresh();
    setInterval(refresh, POLL_MS);
  }

  function tickClock() {
    var node = $("clock");
    if (!node) return;
    node.textContent = new Date().toLocaleTimeString("es", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  function live(list) {
    return (list || []).filter(function (order) {
      if (order.status === "plancha" || order.status === "lista") return true;
      return order.status === "nueva" && !!order.paid;
    }).sort(function (a, b) {
      return String(a.created || "").localeCompare(String(b.created || ""));
    });
  }

  function refresh() {
    return SH.loadOrders().then(function (all) {
      rows = live(all);
      detectNew(all);
      paintRail();
    });
  }

  function detectNew(all) {
    var firstBoot = !Object.keys(seen).length;
    (all || []).forEach(function (order) {
      if (!order || !order.id) return;
      var key = order.id;
      var was = seen[key];
      seen[key] = { status: order.status, paid: !!order.paid };
      if (firstBoot) return;
      if (order.paid && (!was || !was.paid)) {
        showFlash(order, !was);
      }
    });
  }

  function itemLines(order) {
    return (order.items || []).map(function (line) {
      return {
        name: (line.qty || 1) + "× " + (line.name || line.id || ""),
        note: line.note || ""
      };
    });
  }

  function where(order) {
    if (order.service === "carrito" && order.drop) {
      return "Carrito · " + order.drop.label + (order.drop.door ? ", " + order.drop.door : "");
    }
    return "Recoger en casa";
  }

  function showFlash(order, isNew) {
    flashing = order;
    clearTimeout(flashTimer);
    $("flash-name").textContent = (order.guest && order.guest.name) || "Sin nombre";
    $("flash-meta").textContent =
      (isNew ? "Pedido nuevo · " : "Pagado · ") +
      order.id + " · " + where(order) + " · " + (order.pay || "");
    $("flash-items").innerHTML = itemLines(order).map(function (row) {
      return "<li><span><strong>" + escapeHtml(row.name) + "</strong>" +
        (row.note ? '<span class="note">' + escapeHtml(row.note) + "</span>" : "") +
        "</span></li>";
    }).join("");
    $("flash-total").textContent = money(order.total);
    $("flash").hidden = false;
    if (cfg.autoPrint && cfg.tech !== "none") printTicket(order);
    flashTimer = setTimeout(function () {
      if (flashing && flashing.id === order.id) hideFlash();
    }, FLASH_MS);
  }

  function hideFlash() {
    $("flash").hidden = true;
    flashing = null;
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function paintRail() {
    var rail = $("rail");
    var empty = $("empty");
    var count = $("queue-count");
    if (count) count.textContent = rows.length + (rows.length === 1 ? " en fila" : " en fila");
    if (!rows.length) {
      rail.innerHTML = "";
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    rail.innerHTML = rows.map(function (order, index) {
      var badge =
        order.status === "plancha" ? '<span class="badge plancha">Plancha</span>' :
        order.status === "lista" ? '<span class="badge">Lista</span>' :
        order.paid ? '<span class="badge paid">Pagado</span>' :
        '<span class="badge">Nueva</span>';
      var actions = "";
      if (order.status === "nueva") {
        actions = '<button type="button" data-status="plancha" data-id="' + order.id + '">A la plancha</button>';
      } else if (order.status === "plancha") {
        actions = order.service === "carrito"
          ? '<button type="button" data-status="carrito" data-id="' + order.id + '">Salió carrito</button>'
          : '<button type="button" data-status="lista" data-id="' + order.id + '">Lista</button>';
      } else if (order.status === "lista") {
        actions = '<button type="button" data-status="recogida" data-id="' + order.id + '">Recogida</button>';
      }
      actions += '<button class="ghost" type="button" data-print="' + order.id + '">Imprimir</button>';
      return (
        '<article class="ticket-card' +
          (order.paid ? " is-paid" : "") +
          (order.status === "nueva" ? " is-hot" : "") +
          '" data-id="' + order.id + '">' +
          '<span class="ord">#' + ("0" + (index + 1)).slice(-2) + "</span>" +
          badge +
          '<p class="who">' + escapeHtml((order.guest && order.guest.name) || "—") + "</p>" +
          '<p class="meta">' + escapeHtml(order.id) + " · " + escapeHtml(where(order)) + "</p>" +
          '<p class="when">' + when(order) + (order.guest && order.guest.phone ? " · " + escapeHtml(order.guest.phone) : "") + "</p>" +
          "<ol>" + itemLines(order).map(function (row) {
            return "<li><strong>" + escapeHtml(row.name) + "</strong>" +
              (row.note ? '<span class="note">' + escapeHtml(row.note) + "</span>" : "") +
              "</li>";
          }).join("") + "</ol>" +
          '<p class="meta">' + money(order.total) + " · " + escapeHtml(order.pay || "") + "</p>" +
          '<div class="actions">' + actions + "</div>" +
        "</article>"
      );
    }).join("");
  }

  function when(order) {
    var d = new Date(order.created);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
  }

  function findOrder(id) {
    var hit = null;
    rows.forEach(function (order) { if (order.id === id) hit = order; });
    if (hit) return hit;
    (SH.localOrders ? SH.localOrders() : []).forEach(function (order) {
      if (order.id === id) hit = order;
    });
    return hit;
  }

  /* ---------- ESC/POS helpers ---------- */

  function enc(text) {
    var out = [];
    String(text || "").split("").forEach(function (ch) {
      var code = ch.charCodeAt(0);
      if (code < 128) out.push(code);
      else {
        // CP437-ish fallbacks for Spanish kitchen tickets
        var map = {
          "á": 160, "é": 130, "í": 161, "ó": 162, "ú": 163,
          "Á": 65, "É": 69, "Í": 73, "Ó": 79, "Ú": 85,
          "ñ": 164, "Ñ": 165, "ü": 129, "Ü": 154, "¿": 168, "¡": 173,
          "°": 248, "×": 120
        };
        out.push(map[ch] || 63);
      }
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

  function line(ch, width) {
    var n = width === "58" ? 32 : 42;
    return Array(n + 1).join(ch || "-");
  }

  function buildEscPos(order) {
    var width = String(cfg.width || "80");
    var cols = width === "58" ? 32 : 42;
    var guest = (order.guest && order.guest.name) || "Sin nombre";
    var parts = [];
    parts.push(bytes(0x1b, 0x40)); // init
    parts.push(bytes(0x1b, 0x61, 0x01)); // center
    parts.push(bytes(0x1d, 0x21, 0x11)); // double
    parts.push(bytes("SNACK HUNTER\n"));
    parts.push(bytes(0x1d, 0x21, 0x00));
    parts.push(bytes("COMANDA COCINA\n"));
    parts.push(bytes(line("=", width) + "\n"));
    parts.push(bytes(0x1b, 0x61, 0x00)); // left
    parts.push(bytes(0x1d, 0x21, 0x11));
    parts.push(bytes(guest.slice(0, cols) + "\n"));
    parts.push(bytes(0x1d, 0x21, 0x00));
    parts.push(bytes(order.id + "\n"));
    parts.push(bytes(where(order) + "\n"));
    parts.push(bytes(when(order) + (order.guest && order.guest.phone ? "  " + order.guest.phone : "") + "\n"));
    parts.push(bytes(line("-", width) + "\n"));
    itemLines(order).forEach(function (row) {
      parts.push(bytes(0x1b, 0x45, 0x01));
      parts.push(bytes(row.name + "\n"));
      parts.push(bytes(0x1b, 0x45, 0x00));
      if (row.note) parts.push(bytes("  " + row.note + "\n"));
    });
    parts.push(bytes(line("-", width) + "\n"));
    parts.push(bytes(0x1d, 0x21, 0x01));
    parts.push(bytes(money(order.total) + "  " + (order.pay || "") + (order.paid ? "  PAGADO" : "") + "\n"));
    parts.push(bytes(0x1d, 0x21, 0x00));
    parts.push(bytes("\n\n"));
    if (cfg.beep) parts.push(bytes(0x1b, 0x42, 0x02, 0x02));
    if (cfg.autoCut) parts.push(bytes(0x1d, 0x56, 0x00));
    var total = 0;
    parts.forEach(function (p) { total += p.length; });
    var out = new Uint8Array(total);
    var offset = 0;
    parts.forEach(function (p) {
      out.set(p, offset);
      offset += p.length;
    });
    return out;
  }

  function toBase64(u8) {
    var s = "";
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }

  function printBrowser(order) {
    var frame = $("print-frame");
    if (!frame) return Promise.resolve();
    var mm = String(cfg.width || "80");
    var page = mm === "58" ? "58mm" : "80mm";
    var items = itemLines(order).map(function (row) {
      return "<div class='item'><b>" + escapeHtml(row.name) + "</b>" +
        (row.note ? "<div class='note'>" + escapeHtml(row.note) + "</div>" : "") +
        "</div>";
    }).join("");
    var html =
      "<!doctype html><html><head><title>" + escapeHtml(order.id) + "</title>" +
      "<style>" +
      "@page{size:" + page + " auto;margin:3mm}" +
      "body{font-family:'Courier New',monospace;color:#000;margin:0;padding:2mm;width:" + page + "}" +
      ".brand{text-align:center;font-weight:700;font-size:14px;letter-spacing:.04em}" +
      ".sub{text-align:center;font-size:11px;margin:2px 0 8px}" +
      "h1{font-size:20px;margin:0 0 4px;line-height:1.1}" +
      "p{margin:2px 0;font-size:12px}.item{margin:6px 0;font-size:13px}" +
      ".note{font-style:italic;font-size:11px}.big{font-size:15px;font-weight:700;margin-top:8px}" +
      "hr{border:0;border-top:1px dashed #000;margin:8px 0}" +
      "</style></head><body>" +
      "<div class='brand'>SNACK HUNTER</div>" +
      "<div class='sub'>COMANDA COCINA</div>" +
      "<h1>" + escapeHtml((order.guest && order.guest.name) || "") + "</h1>" +
      "<p><b>" + escapeHtml(order.id) + "</b></p>" +
      "<p>" + escapeHtml(where(order)) + "</p>" +
      "<p>" + when(order) + (order.guest && order.guest.phone ? " · " + escapeHtml(order.guest.phone) : "") + "</p>" +
      "<hr>" + items + "<hr>" +
      "<p class='big'>" + money(order.total) + " · " + escapeHtml(order.pay || "") +
      (order.paid ? " · PAGADO" : "") + "</p>" +
      "<script>window.onload=function(){window.focus();window.print()}<\/script>" +
      "</body></html>";
    frame.srcdoc = html;
    return Promise.resolve();
  }

  function printNetwork(order) {
    var payload = buildEscPos(order);
    var pin = "";
    try { pin = sessionStorage.getItem("sh.cajaPin") || ""; } catch (e) {}
    return fetch("/api/print", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-House-Pin": pin
      },
      body: JSON.stringify({
        host: cfg.host,
        port: Number(cfg.port) || 9100,
        data: toBase64(payload)
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("print");
      return res.json();
    });
  }

  function printSerial(order) {
    if (!serialWriter) return Promise.reject(new Error("serial"));
    return serialWriter.write(buildEscPos(order));
  }

  function printOnce(order) {
    if (cfg.tech === "network") return printNetwork(order);
    if (cfg.tech === "serial") return printSerial(order);
    return printBrowser(order);
  }

  function printTicket(order) {
    var copies = Math.max(1, Math.min(5, Number(cfg.copies) || 1));
    // Browser / solo-pantalla (impresión manual): un solo diálogo del sistema.
    if (cfg.tech === "browser" || cfg.tech === "none") {
      return printBrowser(order).catch(function () {
        setMsg("No salió la comanda del sistema.", true);
      });
    }
    var chain = Promise.resolve();
    var n;
    for (n = 0; n < copies; n++) {
      chain = chain.then(function () { return printOnce(order); });
    }
    return chain.catch(function () {
      setMsg("No salió la comanda. Revisa Impresoras.", true);
      openSettings();
    });
  }

  function sampleOrder() {
    return {
      id: "SH-DEMO",
      created: new Date().toISOString(),
      guest: { name: "Prueba Cocina", phone: "7865550100" },
      service: "recoger",
      pay: "mostrador",
      paid: true,
      total: 1284,
      items: [
        { qty: 1, name: "Cubano", note: "" },
        { qty: 1, name: "Coca Cola", note: "" }
      ]
    };
  }

  /* ---------- settings UI ---------- */

  function syncSettingsForm() {
    var tech = cfg.tech || "browser";
    document.querySelectorAll('input[name="tech"]').forEach(function (node) {
      node.checked = node.value === tech;
    });
    $("paper-width").value = String(cfg.width || "80");
    $("copies").value = String(cfg.copies || 1);
    $("auto-print").checked = !!cfg.autoPrint;
    $("auto-cut").checked = !!cfg.autoCut;
    $("beep").checked = !!cfg.beep;
    $("net-host").value = cfg.host || "";
    $("net-port").value = String(cfg.port || 9100);
    $("baud").value = String(cfg.baud || 9600);
    toggleTechFields();
    paintSerialStatus();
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
      baud: Number($("baud").value) || 9600
    };
  }

  function toggleTechFields() {
    var techNode = document.querySelector('input[name="tech"]:checked');
    var tech = techNode ? techNode.value : "browser";
    $("network-fields").hidden = tech !== "network";
    $("serial-fields").hidden = tech !== "serial";
  }

  function setMsg(text, isError) {
    var node = $("settings-msg");
    if (!node) return;
    node.textContent = text || "";
    node.classList.toggle("is-error", !!isError);
  }

  function openSettings() {
    syncSettingsForm();
    setMsg("");
    $("settings").hidden = false;
  }

  function closeSettings() {
    $("settings").hidden = true;
  }

  function paintSerialStatus() {
    var node = $("serial-status");
    if (!node) return;
    if (!("serial" in navigator)) {
      node.textContent = "Este navegador no soporta Web Serial. Usa Chrome/Edge o elige red / sistema.";
      return;
    }
    node.textContent = serialPort ? "USB conectado en esta sesión." : "Aún no hay puerto USB elegido.";
  }

  function connectSerial() {
    if (!("serial" in navigator)) {
      setMsg("Web Serial no disponible aquí. Usa Chrome o la térmica de red.", true);
      return;
    }
    var baud = Number($("baud").value) || 9600;
    navigator.serial.requestPort().then(function (port) {
      return port.open({ baudRate: baud }).then(function () {
        serialPort = port;
        serialWriter = port.writable.getWriter();
        paintSerialStatus();
        paintPrintChip();
        setMsg("USB listo.");
      });
    }).catch(function () {
      setMsg("No se conectó el USB.", true);
    });
  }

  /* ---------- events ---------- */

  $("pin-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var pin = $("pin").value.trim();
    $("pin-error").textContent = "";
    if (!pin) {
      $("pin-error").textContent = "Escribe la clave.";
      return;
    }
    fetch("/api/orders", { headers: { "X-House-Pin": pin } }).then(function (res) {
      if (res.status === 401) {
        $("pin-error").textContent = "Clave incorrecta.";
        return;
      }
      if (!res.ok) throw new Error("no");
      try { sessionStorage.setItem("sh.cajaPin", pin); } catch (e) {}
      openDesk();
    }).catch(function () {
      $("pin-error").textContent = "Enciende el servidor en esta red: python server.py";
    });
  });

  $("out").addEventListener("click", function () {
    try {
      sessionStorage.removeItem("sh.caja");
      sessionStorage.removeItem("sh.cajaPin");
    } catch (e) {}
    location.reload();
  });

  $("settings-btn").addEventListener("click", openSettings);
  $("print-chip").addEventListener("click", openSettings);
  $("settings-close").addEventListener("click", function () {
    saveCfg(readSettingsForm());
    closeSettings();
  });

  document.querySelectorAll('input[name="tech"]').forEach(function (node) {
    node.addEventListener("change", toggleTechFields);
  });

  $("save-print").addEventListener("click", function () {
    saveCfg(readSettingsForm());
    setMsg("Guardado en esta PC de cocina.");
  });

  $("test-print").addEventListener("click", function () {
    saveCfg(readSettingsForm());
    printTicket(sampleOrder()).then(function () {
      setMsg("Comanda de prueba enviada.");
    });
  });

  $("serial-connect").addEventListener("click", function () {
    saveCfg(readSettingsForm());
    connectSerial();
  });

  $("flash-ack").addEventListener("click", function () {
    if (!flashing) { hideFlash(); return; }
    var id = flashing.id;
    hideFlash();
    if (findOrder(id) && findOrder(id).status === "nueva") {
      SH.patchOrder(id, { status: "plancha" }).then(refresh);
    }
  });

  $("flash-print").addEventListener("click", function () {
    if (flashing) printTicket(flashing);
  });

  $("rail").addEventListener("click", function (event) {
    var btn = event.target.closest("button");
    if (!btn) return;
    var id = btn.getAttribute("data-id") || btn.getAttribute("data-print");
    if (!id) return;
    if (btn.hasAttribute("data-print")) {
      var order = findOrder(id);
      if (order) printTicket(order);
      return;
    }
    var status = btn.getAttribute("data-status");
    if (!status) return;
    SH.patchOrder(id, { status: status }).then(refresh);
  });

  $("settings").addEventListener("click", function (event) {
    if (event.target === $("settings")) {
      saveCfg(readSettingsForm());
      closeSettings();
    }
  });

  if (sessionStorage.getItem("sh.caja") === "1" && sessionStorage.getItem("sh.cajaPin")) {
    openDesk();
  } else {
    paintPrintChip();
  }
})();
