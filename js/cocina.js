(function () {
  "use strict";

  var SH = window.SH;
  var POLL_MS = 2000;
  var FLASH_MS = 9000;
  var seen = {};
  var flashing = null;
  var flashTimer = null;
  var rows = [];

  function $(id) { return document.getElementById(id); }

  function money(cents) {
    return typeof SH.money === "function" ? SH.money(cents) : ("$" + ((cents || 0) / 100).toFixed(2));
  }

  function openDesk() {
    try { sessionStorage.setItem("sh.caja", "1"); } catch (e) {}
    $("lock").hidden = true;
    $("desk").hidden = false;
    tickClock();
    setInterval(tickClock, 1000);
    refresh();
    setInterval(refresh, POLL_MS);
  }

  function tickClock() {
    var node = $("clock");
    if (!node) return;
    node.textContent = new Date().toLocaleTimeString("es", { hour: "numeric", minute: "2-digit", second: "2-digit" });
  }

  function live(list) {
    return (list || []).filter(function (order) {
      if (order.status === "plancha" || order.status === "lista") return true;
      // Cocina solo ve "nueva" cuando ya está pagada (mostrador al colocar, o caja).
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
      // Pantalla completa solo cuando el pago quedó listo → llega a cocina.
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
    if ($("auto-print") && $("auto-print").checked) printTicket(order);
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
    if (!rows.length) {
      rail.innerHTML = "";
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    rail.innerHTML = rows.map(function (order) {
      var badge =
        order.paid ? '<span class="badge paid">Pagado</span>' :
        order.status === "plancha" ? '<span class="badge plancha">Plancha</span>' :
        order.status === "lista" ? '<span class="badge">Lista</span>' :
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

  function printTicket(order) {
    var frame = $("print-frame");
    if (!frame) return;
    var items = itemLines(order).map(function (row) {
      return "<div style='margin:6px 0;font-size:15px'><b>" + escapeHtml(row.name) + "</b>" +
        (row.note ? "<div style='font-style:italic;color:#444'>" + escapeHtml(row.note) + "</div>" : "") +
        "</div>";
    }).join("");
    var html =
      "<!doctype html><html><head><title>" + escapeHtml(order.id) + "</title>" +
      "<style>body{font-family:Arial,sans-serif;padding:12px;color:#000}h1{font-size:22px;margin:0 0 6px}" +
      "p{margin:4px 0;font-size:13px}.big{font-size:18px;font-weight:700}</style></head><body>" +
      "<p>SNACK HUNTER · COCINA</p>" +
      "<h1>" + escapeHtml((order.guest && order.guest.name) || "") + "</h1>" +
      "<p class='big'>" + escapeHtml(order.id) + "</p>" +
      "<p>" + escapeHtml(where(order)) + "</p>" +
      "<p>" + when(order) + (order.guest && order.guest.phone ? " · " + escapeHtml(order.guest.phone) : "") + "</p>" +
      "<hr>" + items + "<hr>" +
      "<p class='big'>" + money(order.total) + " · " + escapeHtml(order.pay || "") +
      (order.paid ? " · PAGADO" : "") + "</p>" +
      "<script>window.onload=function(){window.focus();window.print()}<\/script>" +
      "</body></html>";
    frame.srcdoc = html;
  }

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

  $("flash-ack").addEventListener("click", function () {
    if (!flashing) { hideFlash(); return; }
    var id = flashing.id;
    hideFlash();
    if (findOrder(id) && findOrder(id).status === "nueva") {
      SH.patchOrder(id, { status: "plancha" }).then(refresh);
    }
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

  if (sessionStorage.getItem("sh.caja") === "1" && sessionStorage.getItem("sh.cajaPin")) {
    openDesk();
  }
})();
