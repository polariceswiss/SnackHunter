(function () {
  var SH = window.SH;
  var HOUSE = SH.HOUSE;
  var map, layer;

  function openDesk() {
    try { sessionStorage.setItem("sh.caja", "1"); } catch (e) {}
    document.getElementById("lock").hidden = true;
    document.getElementById("desk").hidden = false;
    fillHouse();
    fillPrices();
    refresh();
    // Map must init after desk is visible or Leaflet gets a 0×0 box.
    setTimeout(mountMap, 40);
  }

  function fillHouse() {
    var cfg = SH.settings();
    document.getElementById("delivery").checked = cfg.delivery;
    document.getElementById("fee").value = (cfg.fee / 100).toFixed(2);
    document.getElementById("tax").value = Math.round(cfg.tax * 1000) / 10;
    document.getElementById("zelle").value = cfg.zelle || "";
    document.getElementById("new-pin").value = cfg.pin;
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

  function statusButtons(order) {
    var next = {
      nueva: [["plancha", "A la plancha"], ["cancelada", "Cancelar"]],
      plancha: order.service === "carrito"
        ? [["carrito", "Salió el carrito"], ["cancelada", "Cancelar"]]
        : [["lista", "Lista"], ["cancelada", "Cancelar"]],
      carrito: [["entregada", "Entregada"]],
      lista: [["recogida", "Recogida"]],
      entregada: [],
      recogida: [],
      cancelada: []
    }[order.status] || [];
    return next.map(function (step) {
      return '<button type="button" data-status="' + step[0] + '" data-id="' + order.id + '">' + step[1] + "</button>";
    }).join("") + '<button class="ghost" type="button" data-paid="' + (order.paid ? "0" : "1") + '" data-id="' + order.id + '">' + (order.paid ? "Pagado" : "Marcar pagado") + "</button>";
  }

  function when(order) {
    var d = new Date(order.created);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("es", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }

  function itemLine(order) {
    var buckets = [];
    (order.items || []).forEach(function (line) {
      var key = (line.name || "") + "|" + (line.note || "");
      var found = null;
      buckets.forEach(function (row) { if (row.key === key) found = row; });
      var qty = line.qty || 1;
      if (!found) buckets.push({ key: key, name: line.name, note: line.note, qty: qty });
      else found.qty += qty;
    });
    return buckets.map(function (row) {
      return row.qty + " " + row.name + (row.note ? " (" + row.note + ")" : "");
    }).join(" · ");
  }

  function whereLine(order) {
    return order.service === "carrito" && order.drop
      ? order.drop.label + " · " + order.miles + " mi · " + order.eta + " min"
      : "Recoge en la casa";
  }

  function orderCard(order, actions) {
    return (
      '<article class="order"><h3>' + order.id + "</h3>" +
      '<p class="when">' + when(order) + "</p>" +
      "<p>" + (order.guest ? order.guest.name : "") + " · " + (order.guest ? order.guest.phone : "") + "</p>" +
      "<p>" + itemLine(order) + "</p>" +
      "<p>" + whereLine(order) + " · " + SH.money(order.total) + " · " + order.pay + " · " + order.status + (order.paid ? " · pagado" : "") + "</p>" +
      (actions ? '<div class="actions">' + statusButtons(order) + "</div>" : "") +
      "</article>"
    );
  }

  function paint(rows) {
    var box = document.getElementById("orders");
    var past = document.getElementById("history");
    var live = rows.filter(function (order) {
      return order.status !== "entregada" && order.status !== "recogida" && order.status !== "cancelada";
    });
    var done = rows.filter(function (order) { return live.indexOf(order) < 0; });
    box.innerHTML = live.length
      ? live.map(function (order) { return orderCard(order, true); }).join("")
      : '<p class="empty">Todavía no entra nadie.</p>';
    if (past) {
      past.innerHTML = done.length
        ? done.map(function (order) { return orderCard(order, false); }).join("")
        : '<p class="empty">Todavía no hay compras cerradas.</p>';
    }
    paintMap(live);
  }

  function refresh() {
    SH.loadOrders().then(paint);
  }

  function mountMap() {
    var box = document.getElementById("caja-map");
    var Leaflet = window.MAP && window.MAP.map ? window.MAP : (window.L && window.L.map ? window.L : null);
    if (!box || !Leaflet || map) return;
    map = Leaflet.map(box, { zoomControl: true, scrollWheelZoom: true }).setView([HOUSE.lat, HOUSE.lng], 12);
    Leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19
    }).addTo(map);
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
        err.textContent = offline
          ? "Clave incorrecta, o enciende el server.py en esta PC."
          : "Esa no es la clave.";
        return;
      }
      try { sessionStorage.setItem("sh.cajaPin", pin); } catch (e) {}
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

  document.getElementById("out").addEventListener("click", function () {
    sessionStorage.removeItem("sh.caja");
    sessionStorage.removeItem("sh.cajaPin");
    location.reload();
  });

  document.getElementById("orders").addEventListener("click", function (event) {
    var btn = event.target.closest("button");
    if (!btn) return;
    var id = btn.getAttribute("data-id");
    var patch = {};
    if (btn.hasAttribute("data-status")) patch.status = btn.getAttribute("data-status");
    if (btn.hasAttribute("data-paid")) patch.paid = btn.getAttribute("data-paid") === "1";
    SH.patchOrder(id, patch).then(refresh);
  });

  document.getElementById("save-prices").addEventListener("click", function () {
    var over = {};
    document.querySelectorAll("[data-price]").forEach(function (input) {
      var cents = dollarsToCents(input.value);
      if (cents !== null) over[input.getAttribute("data-price")] = cents;
    });
    localStorage.setItem("sh.prices", JSON.stringify(over));
    SH.pushBook();
    document.getElementById("house-note").textContent = "La carta quedó guardada. Quien pida en esta casa la ve.";
  });

  document.getElementById("house-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var fee = dollarsToCents(document.getElementById("fee").value);
    var tax = Number(String(document.getElementById("tax").value).replace(",", "."));
    var pin = document.getElementById("new-pin").value.trim();
    SH.saveSettings({
      delivery: document.getElementById("delivery").checked,
      fee: fee === null ? 250 : fee,
      tax: isFinite(tax) ? tax / 100 : 0.07,
      zelle: document.getElementById("zelle").value.trim(),
      pin: pin || HOUSE.pin
    });
    document.getElementById("house-note").textContent = "La casa quedó guardada.";
    SH.pushBook();
  });

  if (sessionStorage.getItem("sh.caja") === "1" && sessionStorage.getItem("sh.cajaPin")) openDesk();
  setInterval(function () {
    if (!document.getElementById("desk").hidden) refresh();
  }, 4000);
})();
