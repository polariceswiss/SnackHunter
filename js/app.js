(function () {
  var SH = window.SH;
  var HOUSE = SH.HOUSE;
  function langCode() {
    return window.SHI18n && SHI18n.lang ? SHI18n.lang() : "es";
  }
  function tr(es, en, fr) {
    var code = langCode();
    if (code === "fr") return fr || en;
    if (code === "en") return en;
    return es;
  }
  function markWord(mark) {
    if (mark === "Firma") return tr("Firma", "Signature", "Signature");
    if (mark === "Casa") return tr("Casa", "House", "Maison");
    return mark || "";
  }
  var drop = null;
  try { drop = JSON.parse(localStorage.getItem("sh.drop") || "null"); } catch (e) {}
  var service = "recoger";
  var pay = "efectivo";
  var map, pin, houseMark;

  function el(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  function milesLabel(n) {
    return n.toFixed(1) + tr(" millas", " miles", " milles");
  }

  function renderMenu() {
    var root = document.getElementById("menu-root");
    if (!root) return;
    var items = SH.menu();
    var subLang = langCode() === "es" ? "en" : "es";
    root.innerHTML = SH.GROUPS.map(function (group) {
      var rows = items.filter(function (item) { return item.group === group.id; });
      var photo = group.image
        ? '<figure class="section-photo"><img src="' + group.image + '?v=7" alt="' + tr(group.alt, group.altEn, group.altFr) + '"></figure>'
        : "";
      var rule = tr(group.rule, group.ruleEn, group.ruleFr);
      var sub = langCode() === "es" ? group.en : group.name;
      return (
        '<section class="menu-block" id="' + group.id + '">' +
          '<div class="menu-block-head"><h3>' + tr(group.name, group.en, group.fr) + '</h3><p lang="' + subLang + '">' + sub + "</p></div>" +
          photo +
          '<ul class="dishes">' + rows.map(dishHtml).join("") + "</ul>" +
          (rule ? '<div class="rules"><p>' + rule + "</p></div>" : "") +
        "</section>"
      );
    }).join("") + '<p class="counter-note">' + tr("El carrito de golf cubre 2.3 millas. Más lejos, se recoge en la casa.", "The golf cart covers 2.3 miles. Farther out, you pick it up at the house.", "Le chariot de golf couvre 2,3 milles. Plus loin, on retire à la maison.") + "</p>";
    root.querySelectorAll(".dish-open").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var dish = btn.closest(".dish");
        setDishOpen(dish, !dish.classList.contains("is-open"));
      });
    });
    root.querySelectorAll("[data-add]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (needsGoogleGate()) {
          demandGoogle(tr(
            "Para añadir a la cesta necesitas estar logueado. Puedes seguir mirando la carta.",
            "To add to the basket you need to be signed in. You can keep browsing the menu.",
            "Pour ajouter au panier, il faut être connecté. Tu peux continuer à lire la carte."
          ));
          return;
        }
        SH.addLine(btn.getAttribute("data-add"));
        btn.textContent = tr("Añadido", "Added", "Ajouté");
        setTimeout(function () { btn.textContent = tr("Añadir", "Add", "Ajouter"); }, 700);
      });
    });
  }

  function setDishOpen(dish, open) {
    if (!dish) return;
    var btn = dish.querySelector(".dish-open");
    var more = dish.querySelector(".dish-more");
    dish.classList.toggle("is-open", !!open);
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (more) {
      if (open) more.removeAttribute("hidden");
      else more.setAttribute("hidden", "");
    }
  }

  function dishHtml(item) {
    var subLang = langCode() === "es" ? "en" : "es";
    var sub = langCode() === "es" ? item.en : item.name;
    var aboutSub = langCode() === "es" ? item.aboutEn : item.about;
    var shot = item.shot
      ? '<img class="dish-shot" src="' + item.shot + '?v=9" alt="">'
      : "";
    var plate = item.label ? '<p class="brand-plate">' + esc(item.label) + "</p>" : "";
    var chip = item.label ? '<span class="brand-chip">' + esc(item.label) + "</span>" : "";
    var aboutHtml = item.about
      ? '<p>' + tr(item.about, item.aboutEn, item.aboutFr) + '</p><p class="en" lang="' + subLang + '">' + aboutSub + "</p>"
      : '<p>' + tr(item.name, item.en, item.fr) + "</p>";
    var more = '<div class="dish-more" hidden>' + plate + shot + aboutHtml + "</div>";
    return (
      '<li class="dish' + (item.label ? " dish-brand" : "") + '" id="dish-' + item.id + '" data-dish="' + item.id + '">' +
        '<button class="dish-open" type="button" aria-expanded="false">' +
          '<span class="dish-copy"><h4>' + tr(item.name, item.en, item.fr) + '</h4><p class="en" lang="' + subLang + '">' + sub + "</p>" + chip + "</span>" +
        "</button>" +
        more +
        '<div class="dish-buy"><span class="price">' + SH.money(item.cents) + "</span>" +
        (item.mark ? '<span class="mark">' + markWord(item.mark) + "</span>" : "") +
        '<button class="add" type="button" data-add="' + item.id + '">' + tr("Añadir", "Add", "Ajouter") + "</button></div>" +
      "</li>"
    );
  }

  function esc(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function renderCart() {
    var lines = SH.cart();
    var box = document.getElementById("cart-lines");
    var empty = document.getElementById("cart-empty");
    var rest = document.getElementById("cart-rest");
    if (!box) return;
    empty.hidden = lines.length > 0;
    rest.hidden = lines.length === 0;
    box.innerHTML = lines.map(function (line, index) {
      var item = SH.itemById(line.id);
      if (!item) return "";
      var lang = (window.I18N && I18N.lang) || "es";
      var build = SH.buildOf(line.id);
      var skip = line.skip || {};
      var buildRow = build.length
        ? '<p class="build-label">' + tr("Armado — toca para quitar", "Build — tap to remove", "Composition — touchez pour retirer") + "</p>" +
          '<div class="build">' + build.map(function (key) {
            var on = !skip[key];
            return '<button type="button" data-skip="' + key + '" class="' + (on ? "is-on" : "is-off") + '" aria-pressed="' + (on ? "true" : "false") + '">' +
              esc(SH.partLabel(key, lang)) + "</button>";
          }).join("") + "</div>"
        : "";
      var paidKeys = typeof SH.paidExtrasFor === "function"
        ? SH.paidExtrasFor(line.id)
        : Object.keys(SH.EXTRAS).filter(function (key) { return build.indexOf(key) < 0 && SH.EXTRAS[key].cents > 0; });
      var freeKeys = typeof SH.freeExtrasFor === "function"
        ? SH.freeExtrasFor(line.id)
        : Object.keys(SH.EXTRAS).filter(function (key) { return build.indexOf(key) < 0 && SH.EXTRAS[key].cents === 0; });
      var extras = "";
      if (item.extra && paidKeys.length) {
        extras += '<p class="build-label">' + tr("Extras +$2.50 (solo lo que no trae)", "Extras +$2.50 (only what’s not included)", "Extras +2,50 $ (seulement le surplus)") + "</p>" +
          '<div class="extras">' + paidKeys.map(function (key) {
            var extra = SH.EXTRAS[key];
            return '<button type="button" data-x="' + key + '" class="' + (line[key] ? "is-on" : "") + '">' + tr(extra.name, extra.en, extra.fr) + " " + SH.money(extra.cents) + "</button>";
          }).join("") + "</div>";
      }
      if (item.extra && freeKeys.length) {
        extras += '<p class="build-label">' + tr("Sin cargo", "No charge", "Sans frais") + "</p>" +
          '<div class="extras">' + freeKeys.map(function (key) {
            var extra = SH.EXTRAS[key];
            return '<button type="button" data-x="' + key + '" class="is-free ' + (line[key] ? "is-on" : "") + '">' + tr(extra.name, extra.en, extra.fr) + " · " + tr("gratis", "free", "gratuit") + "</button>";
          }).join("") + "</div>";
      }
      return (
        '<article class="cart-line" data-i="' + index + '"><h3>' + tr(item.name, item.en, item.fr) + '</h3><span class="line-price">' + SH.money(SH.lineCents(line)) + "</span>" +
        '<div class="qty"><button type="button" data-q="-1" aria-label="' + tr("Quitar este", "Remove this one", "Retirer celui-ci") + '">–</button><span>' + line.qty + '</span><button type="button" data-q="1" aria-label="' + tr("Otro igual, para armarlo aparte", "Another one, built on its own", "Un autre pareil, monté à part") + '">+</button></div>' +
        buildRow +
        extras +
        '<input class="wish" data-wish type="text" value="' + esc(line.wish) + '" placeholder="' + esc(tr("Nota: bien tostado…", "Note: well toasted…", "Note : bien grillé…")) + '" aria-label="' + tr("Este, a su gusto", "This one, their way", "Celui-ci, à sa façon") + '">' +
        "</article>"
      );
    }).join("");
    var allergyWrap = document.getElementById("cart-allergy");
    if (allergyWrap) {
      var allergyText = typeof SH.getAllergy === "function" ? SH.getAllergy() : "";
      if (allergyText) {
        allergyWrap.hidden = false;
        allergyWrap.textContent = tr("ALÉRGICO A: ", "ALLERGIC TO: ", "ALLERGIQUE À : ") + allergyText;
      } else {
        allergyWrap.hidden = true;
        allergyWrap.textContent = "";
      }
    }
    var bill = SH.totals(service);
    document.getElementById("sum-sub").textContent = SH.money(bill.sub);
    document.getElementById("sum-fee").textContent = SH.money(bill.fee);
    document.getElementById("sum-tax").textContent = SH.money(bill.tax);
    document.getElementById("sum-total").textContent = SH.money(bill.total);
    var feeRow = document.getElementById("sum-fee-row");
    if (feeRow) feeRow.hidden = !bill.fee;
    var taxPct = document.getElementById("sum-tax-label");
    if (taxPct) {
      var pct = Math.round(SH.settings().tax * 1000) / 10;
      taxPct.textContent = tr("Impuesto", "Tax", "Taxe") + " (" + pct + "%)";
    }
    var payTotal = document.getElementById("pay-total");
    if (payTotal) payTotal.textContent = SH.money(bill.total);
    var payBreak = document.getElementById("pay-break");
    if (payBreak) {
      payBreak.textContent = tr("Carta", "Food", "Carte") + " " + SH.money(bill.sub) +
        (bill.fee ? " · " + tr("Carrito", "Cart fee", "Chariot") + " " + SH.money(bill.fee) : "") +
        " · " + tr("Impuesto", "Tax", "Taxe") + " " + SH.money(bill.tax);
    }
    var count = lines.reduce(function (n, line) { return n + line.qty; }, 0);
    document.querySelectorAll("[data-count]").forEach(function (node) {
      node.textContent = String(count);
      if (node.closest(".dock")) node.hidden = count === 0;
    });
    var bar = document.getElementById("ticket-bar");
    if (bar) {
      bar.hidden = count === 0;
      // Bar shows amount due (with tax). Line items / Carta stay pre-tax.
      bar.querySelector("[data-bar-total]").textContent = SH.money(bill.total);
    }
    paintPay();
  }

  function googleClientId() {
    return (SH.settings().googleClientId || HOUSE.googleClientId || "").trim();
  }

  function needsGoogleGate() {
    return !!googleClientId() && !SH.requireGoogle();
  }

  function softLoginCopy(reason) {
    return reason || tr(
      "Para pedir o hablar con Snack necesitas estar logueado con Google. Si ya entraste antes, te recordamos.",
      "To order or talk with Snack you need to be signed in with Google. If you signed in before, we remember you.",
      "Pour commander ou parler avec Snack, il faut être connecté avec Google. Si tu t'es déjà connecté, on se souvient."
    );
  }

  function showLoginHint(reason) {
    var hint = document.getElementById("login-hint");
    var text = document.getElementById("login-hint-text");
    if (text) text.textContent = softLoginCopy(reason);
    if (hint) {
      hint.hidden = false;
      hint.classList.add("is-on");
    }
  }

  function hideLoginHint() {
    var hint = document.getElementById("login-hint");
    if (!hint) return;
    hint.classList.remove("is-on");
    hint.hidden = true;
  }

  function demandGoogle(reason, opts) {
    if (!needsGoogleGate()) {
      hideLoginHint();
      return;
    }
    showLoginHint(reason);
    var note = document.getElementById("google-note");
    if (note) {
      note.hidden = false;
      note.textContent = softLoginCopy(reason);
    }
    // Soft default: floating hint only. Open account sheet when checkout needs it or guest taps Entrar.
    if (opts && opts.open) {
      openAccount();
      mountGoogle();
    }
  }

  function firstName(who) {
    var raw = (who && (who.name || who.email)) || "";
    return String(raw).trim().split(/\s+/)[0] || "";
  }

  function showWelcome(who) {
    var toast = document.getElementById("welcome-toast");
    if (!toast) return;
    var name = firstName(who);
    toast.textContent = name
      ? tr("Bienvenido, ", "Welcome, ", "Bienvenue, ") + name + "."
      : tr("Bienvenido.", "Welcome.", "Bienvenue.");
    toast.hidden = false;
    toast.classList.remove("is-on");
    void toast.offsetWidth;
    toast.classList.add("is-on");
    clearTimeout(showWelcome._t);
    showWelcome._t = setTimeout(function () {
      toast.classList.remove("is-on");
      toast.hidden = true;
    }, 3200);
  }

  function paintMapDistance(lat, lng) {
    var chip = document.getElementById("map-distance");
    if (!chip) return;
    if (lat == null || lng == null) {
      chip.textContent = tr("Radio 2.3 mi", "Radius 2.3 mi", "Rayon 2,3 mi");
      chip.classList.remove("is-in", "is-out");
      return;
    }
    var miles = SH.milesBetween(HOUSE.lat, HOUSE.lng, lat, lng);
    var inside = miles <= HOUSE.radiusMi + 0.05;
    chip.textContent = milesLabel(miles) + (inside
      ? tr(" · en rango", " · in range", " · dans le rayon")
      : tr(" · fuera de rango", " · out of range", " · hors rayon"));
    chip.classList.toggle("is-in", inside);
    chip.classList.toggle("is-out", !inside);
  }

  function stayOnMap() {
    var stage = document.getElementById("map-stage") || document.getElementById("radio");
    if (stage && stage.scrollIntoView) {
      stage.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (map) setTimeout(function () { map.invalidateSize(); }, 120);
  }

  function openDrawer(view) {
    // Browse + look at basket freely. Google only when checking out (or adding / Snack AI).
    if (needsGoogleGate() && view === "check") {
      demandGoogle(tr(
        "Para dejar el pedido necesitas estar logueado. Si ya entraste antes, te recordamos.",
        "To place the order you need to be signed in. If you signed in before, we remember you.",
        "Pour laisser la commande, il faut être connecté. Si tu t'es déjà connecté, on se souvient."
      ), { open: true });
      return;
    }
    document.getElementById("scrim").hidden = false;
    var drawer = document.getElementById("drawer");
    drawer.hidden = false;
    showView(view || "cart");
    document.documentElement.classList.add("nav-open");
  }

  function closeDrawer() {
    document.getElementById("scrim").hidden = true;
    document.getElementById("drawer").hidden = true;
    document.getElementById("account").hidden = true;
    var panel = document.getElementById("nav-panel");
    if (!panel || panel.hasAttribute("hidden")) document.documentElement.classList.remove("nav-open");
  }

  function showView(name) {
    ["cart", "check", "ticket"].forEach(function (view) {
      document.getElementById("view-" + view).hidden = view !== name;
    });
    document.getElementById("drawer-title").textContent = name === "ticket" ? tr("Tu ticket", "Your ticket", "Ton ticket") : name === "check" ? tr("El pedido", "The order", "La commande") : tr("La cesta", "The cart", "Le panier");
    if (name === "check") fillCheck();
  }

  function doorValue() {
    var door = document.getElementById("check-door");
    return door ? door.value.trim() : "";
  }

  function fillCheck() {
    var who = SH.profile();
    if (who) {
      document.getElementById("who-name").value = who.name || "";
      document.getElementById("who-phone").value = who.phone || "";
    }
    var allergyField = document.getElementById("who-allergy");
    if (allergyField && typeof SH.getAllergy === "function") {
      allergyField.value = SH.getAllergy() || allergyField.value || "";
    }
    var street = document.getElementById("check-street");
    if (street && drop && !street.value && drop.label && drop.label !== "Pin en el mapa" && drop.label !== "Pin on the map" && drop.label !== "Tu ubicación" && drop.label !== "Your location") {
      street.value = drop.label;
    }
    var cfg = SH.settings();
    document.getElementById("opt-carrito").disabled = !cfg.delivery;
    var vaultBox = document.getElementById("vault-consent");
    if (vaultBox && typeof SH.hasConsent === "function") vaultBox.checked = !!SH.hasConsent();
    paintService();
    paintDrop();
    paintPay();
    var bill = SH.totals(service);
    document.getElementById("pay-total").textContent = SH.money(bill.total);
    locateGuest();
  }

  function locateGuest(force) {
    var node = document.getElementById("drop-read");
    var street = document.getElementById("check-street");
    locateGuest.force = !!force;
    if (!navigator.geolocation) {
      if (node && !drop) node.textContent = tr("Este teléfono no da la ubicación. Escribe la calle y el número.", "This phone won't share location. Type the street and the number.", "Ce téléphone ne donne pas la position. Écris la rue et le numéro.");
      return;
    }
    if (node && (locateGuest.force || !(street && street.dataset.touched === "1"))) node.textContent = tr("Marcando tu calle…", "Marking your street…", "Je marque ta rue…");
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude;
      var lng = pos.coords.longitude;
      fetch("https://photon.komoot.io/reverse?lat=" + lat + "&lon=" + lng)
        .then(function (res) { return res.json(); })
        .then(function (data) {
          var feature = (data.features || [])[0];
          var label = tr("Tu ubicación", "Your location", "Ta position");
          if (feature) {
            var p = feature.properties;
            label = [p.housenumber, p.street || p.name, p.city || p.district].filter(Boolean).join(" ") || label;
          }
          applyGps(lat, lng, label);
        })
        .catch(function () { applyGps(lat, lng, tr("Tu ubicación", "Your location", "Ta position")); });
    }, function () {
      if (drop) paintDrop();
      else if (node) node.textContent = tr("No pude leer el GPS. Escribe la calle y el número de la puerta.", "I couldn't read the GPS. Type the street and the door number.", "Je n'ai pas lu le GPS. Écris la rue et le numéro de la porte.");
    }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 20000 });
  }

  function applyGps(lat, lng, label) {
    var street = document.getElementById("check-street");
    var note = document.getElementById("check-error");
    var locked = street && street.dataset.touched === "1";
    var miles = SH.milesBetween(HOUSE.lat, HOUSE.lng, lat, lng);
    locateGuest.force = false;
    if (miles <= 0.12) {
      service = "recoger";
      paintService();
      if (note) note.textContent = tr("Estás en la casa. El pedido queda para recoger.", "You're at the house. The order is for pickup.", "Tu es à la maison. La commande est à retirer.");
      return;
    }
    if (miles > HOUSE.radiusMi + 0.05) {
      service = "recoger";
      paintService();
      if (note) note.textContent = tr("Quedas fuera de las 2.3 millas (", "You're outside the 2.3 miles (", "Tu es hors des 2,3 milles (") + milesLabel(miles) + tr("). Lo preparo para recoger en la casa.", "). I'll set it for pickup at the house.", "). Je la prépare à retirer à la maison.");
      setDrop({ label: label, lat: lat, lng: lng, door: doorValue() });
      stayOnMap();
      return;
    }
    service = "carrito";
    paintService();
    if (locked && street && street.value) label = street.value;
    else if (street) street.value = label;
    setDrop({ label: label, lat: lat, lng: lng, door: doorValue() });
    stayOnMap();
    var read = document.getElementById("drop-read");
    if (read) {
      read.textContent = /\d/.test(label)
        ? label + " · " + milesLabel(miles) + tr(". Si la puerta es otra, escríbela abajo.", ". If the door is different, type it below.", ". Si la porte est autre, écris-la en dessous.")
        : tr("El GPS marcó la calle, sin el número. Escríbelo, y la puerta si hace falta.", "The GPS marked the street, without the number. Type it, and the door if you need it.", "Le GPS a marqué la rue, sans le numéro. Écris-le, et la porte s'il le faut.");
    }
  }

  function paintService() {
    document.getElementById("opt-recoger").classList.toggle("is-on", service === "recoger");
    document.getElementById("opt-carrito").classList.toggle("is-on", service === "carrito");
    document.getElementById("drop-fields").hidden = service !== "carrito";
    var counter = document.querySelector('[data-pay="mostrador"]');
    if (counter) counter.hidden = service === "carrito";
    if (service === "carrito" && pay === "mostrador") pay = "efectivo";
    renderCart();
  }

  function paintPay() {
    document.querySelectorAll("[data-pay]").forEach(function (btn) {
      btn.classList.toggle("is-on", btn.getAttribute("data-pay") === pay);
    });
    var cfg = SH.settings();
    var zelle = document.getElementById("zelle-line");
    if (zelle) {
      zelle.hidden = pay !== "zelle";
      zelle.textContent = cfg.zelle ? "Zelle: " + cfg.zelle : tr("La casa te confirma el Zelle por teléfono.", "The house confirms the Zelle by phone.", "La maison confirme le Zelle par téléphone.");
    }
  }

  function setDrop(next) {
    drop = next;
    try { localStorage.setItem("sh.drop", JSON.stringify(next)); } catch (e) {}
    if (pin && next) {
      pin.setOpacity(1);
      pin.setLatLng([next.lat, next.lng]);
    }
    if (map && next) {
      map.setView([next.lat, next.lng], Math.min(16, Math.max(13, map.getZoom() || 14)), { animate: true });
    }
    paintDrop();
    paintMapDistance(next && next.lat, next && next.lng);
  }

  function paintDrop() {
    var node = document.getElementById("drop-read");
    var live = document.getElementById("radio-live");
    if (!drop) {
      if (node) { node.textContent = tr("Escribe la calle con el número. El GPS la marca, la puerta la pones tú.", "Type the street with the number. The GPS marks it, you add the door.", "Écris la rue avec le numéro. Le GPS la marque, la porte tu l'ajoutes."); node.classList.remove("is-out"); }
      if (live) live.textContent = tr("El carrito cubre 2.3 millas desde la casa. Pon la dirección para ver la distancia.", "The cart covers 2.3 miles from the house. Enter an address to see the distance.", "Le chariot couvre 2,3 milles depuis la maison. Entre une adresse pour voir la distance.");
      paintMapDistance(null, null);
      return;
    }
    var miles = SH.milesBetween(HOUSE.lat, HOUSE.lng, drop.lat, drop.lng);
    var inside = miles <= HOUSE.radiusMi + 0.05;
    var sentence = inside
      ? drop.label + " · " + milesLabel(miles) + tr(" del 3799 · en rango · ~", " from the 3799 · in range · ~", " du 3799 · dans le rayon · ~") + SH.eta(miles) + tr(" min", " min", " min")
      : drop.label + " · " + milesLabel(miles) + tr(" del 3799 · fuera de las 2.3 mi (recoger)", " from the 3799 · outside 2.3 mi (pickup)", " du 3799 · hors 2,3 mi (retrait)");
    if (node) {
      node.textContent = sentence;
      node.classList.toggle("is-out", !inside);
    }
    if (live) live.textContent = sentence;
    paintMapDistance(drop.lat, drop.lng);
  }

  function searchAddress(q) {
    var query = q.trim();
    if (query.length < 4) return Promise.resolve([]);
    var url = "https://photon.komoot.io/api/?limit=5&lat=" + HOUSE.lat + "&lon=" + HOUSE.lng + "&q=" + encodeURIComponent(query + ", Miami");
    return fetch(url).then(function (res) { return res.json(); }).then(function (data) {
      return (data.features || []).map(function (feature) {
        var p = feature.properties;
        var label = [p.housenumber, p.street || p.name, p.city].filter(Boolean).join(" ");
        return { label: label || p.name, lat: feature.geometry.coordinates[1], lng: feature.geometry.coordinates[0] };
      });
    });
  }

  function bindSuggest(input, list) {
    var timer;
    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        searchAddress(input.value).then(function (rows) {
          list.innerHTML = rows.map(function (row, i) {
            return '<li><button type="button" data-i="' + i + '">' + row.label + "</button></li>";
          }).join("");
          list._rows = rows;
        }).catch(function () {
          list.innerHTML = "<li>" + tr("No pude buscar ahora. Toca el mapa y deja el pin.", "I couldn't search just now. Tap the map and drop the pin.", "Je ne peux pas chercher maintenant. Touche la carte et pose le point.") + "</li>";
        });
      }, 280);
    });
    list.addEventListener("click", function (event) {
      var btn = event.target.closest("button");
      if (!btn || !list._rows) return;
      var row = list._rows[Number(btn.getAttribute("data-i"))];
      input.value = row.label;
      input.dataset.touched = "1";
      list.innerHTML = "";
      setDrop(row);
      stayOnMap();
    });
  }

  function placeOrder() {
    if (needsGoogleGate() || (googleClientId() && !SH.requireGoogle())) {
      document.getElementById("check-error").textContent = tr(
        "Para mandar el pedido necesitas estar logueado con Google.",
        "To send the order you need to be signed in with Google.",
        "Pour envoyer la commande, il faut être connecté avec Google."
      );
      demandGoogle(null, { open: true });
      return;
    }
    commitOrder();
  }

  function commitOrder() {
    if (googleClientId() && !SH.requireGoogle()) {
      document.getElementById("check-error").textContent = tr(
        "Entra con Google antes de pedir.",
        "Sign in with Google before ordering.",
        "Connecte-toi avec Google avant de commander."
      );
      demandGoogle(null, { open: true });
      return;
    }
    var name = document.getElementById("who-name").value.trim();
    var phone = document.getElementById("who-phone").value.trim();
    if (name.length < 2 || phone.length < 7) {
      document.getElementById("check-error").textContent = tr("Nombre y teléfono, para que el carrito sepa a quién llama.", "Name and phone, so the cart knows who to call.", "Le nom et le téléphone, pour que le chariot sache qui appeler.");
      return;
    }
    if (service === "carrito") {
      var typed = document.getElementById("check-street").value.trim();
      if (!drop && typed.length < 4) {
        document.getElementById("check-error").textContent = tr("Falta la calle. El GPS la marca, o la escribes tú.", "The street is missing. The GPS marks it, or you type it.", "La rue manque. Le GPS la marque, ou tu l'écris.");
        return;
      }
      if (!drop) {
        document.getElementById("check-error").textContent = tr("Elige la calle de la lista, o usa tu ubicación, para clavar el pin.", "Pick the street from the list, or use your location, to set the pin.", "Choisis la rue dans la liste, ou utilise ta position, pour poser le point.");
        return;
      }
      if (typed) drop = { label: typed, lat: drop.lat, lng: drop.lng, door: doorValue() };
      if (!/\d/.test(drop.label || "")) {
        document.getElementById("check-error").textContent = tr("Falta el número de la casa. El GPS a veces lo deja fuera.", "The house number is missing. The GPS sometimes leaves it out.", "Le numéro de la maison manque. Le GPS l'oublie parfois.");
        return;
      }
      var miles = SH.milesBetween(HOUSE.lat, HOUSE.lng, drop.lat, drop.lng);
      if (miles > HOUSE.radiusMi + 0.05) {
        document.getElementById("check-error").textContent = tr("Esa calle queda a ", "That street is ", "Cette rue est à ") + milesLabel(miles) + tr(" — fuera de 2.3 mi. Pasa a recoger.", " — outside 2.3 mi. Switch to pickup.", " — hors de 2,3 mi. Passe au retrait.");
        service = "recoger";
        paintService();
        return;
      }
    }
    document.getElementById("check-error").textContent = "";
    var bill = SH.totals(service);
    var lines = SH.cart().map(function (line) {
      var item = SH.itemById(line.id);
      var bits = [];
      Object.keys(SH.EXTRAS).forEach(function (key) {
        if (line[key]) bits.push("+" + SH.EXTRAS[key].name.toLowerCase());
      });
      SH.skipNote(line).forEach(function (bit) { bits.push(bit); });
      if (line.wish && line.wish.trim()) bits.push(line.wish.trim());
      return { id: line.id, name: item.name, qty: 1, note: bits.join(", "), cents: SH.lineCents(line) };
    });
    // Mostrador can mark paid at checkout, but kitchen only after caja "Enviar a cocina".
    var paidNow = pay === "mostrador";
    var purchaseId = typeof SH.newPurchaseId === "function" ? SH.newPurchaseId() : ("pi_sh_" + Date.now().toString(36));
    var allergyField = document.getElementById("who-allergy");
    var allergyRaw = allergyField ? allergyField.value : "";
    if (typeof SH.setAllergy === "function" && allergyRaw) SH.setAllergy(allergyRaw);
    var allergy = typeof SH.getAllergy === "function" ? SH.getAllergy() : (typeof SH.formatAllergy === "function" ? SH.formatAllergy(allergyRaw) : "");
    var order = {
      id: SH.newId(),
      purchaseId: purchaseId,
      created: new Date().toISOString(),
      items: lines,
      service: service,
      drop: service === "carrito" ? { label: drop.label, lat: drop.lat, lng: drop.lng, door: doorValue() } : null,
      miles: service === "carrito" && drop ? Number(SH.milesBetween(HOUSE.lat, HOUSE.lng, drop.lat, drop.lng).toFixed(2)) : 0,
      eta: service === "carrito" && drop ? SH.eta(SH.milesBetween(HOUSE.lat, HOUSE.lng, drop.lat, drop.lng)) : SH.HOUSE.prepMin,
      guest: {
        name: name,
        phone: phone,
        email: (SH.profile() && SH.profile().email) || "",
        google: !!(SH.profile() && SH.profile().google)
      },
      allergy: allergy,
      pay: pay,
      paid: paidNow,
      kitchenSent: false,
      kitchenSentAt: "",
      status: "nueva",
      sub: bill.sub,
      fee: bill.fee,
      tax: bill.tax,
      total: bill.total
    };
    SH.saveProfile({ name: name, phone: phone, email: (SH.profile() && SH.profile().email) || "", google: SH.profile() && SH.profile().google });
    var vaultBox = document.getElementById("vault-consent");
    var wantVault = !!(vaultBox && vaultBox.checked);
    if (wantVault && typeof SH.saveConsent === "function") SH.saveConsent(true);
    else if (typeof SH.saveConsent === "function" && !SH.hasConsentDecision()) SH.saveConsent(false);
    SH.postOrder(order).then(function (saved) {
      var ticket = saved && saved.id ? saved : order;
      var vaultPromise = (wantVault && typeof SH.postVault === "function")
        ? SH.postVault({
            orderId: ticket.id,
            pay: ticket.pay,
            totalCents: ticket.total,
            guest: ticket.guest
          })
        : Promise.resolve({ skipped: true });
      return vaultPromise.then(function () {
        SH.clearCart();
        if (typeof SH.clearAllergySession === "function") SH.clearAllergySession();
        renderCart();
        showTicket(ticket);
        paintMine();
        paintOrderLive(ticket);
        paintMyOrders();
      });
    });
  }

  function loadQrLib() {
    return new Promise(function (resolve) {
      if (window.QRCode && typeof window.QRCode.toDataURL === "function") {
        resolve(window.QRCode);
        return;
      }
      var prev = document.querySelector('script[data-sh-qr="1"]');
      if (prev) {
        prev.addEventListener("load", function () { resolve(window.QRCode); });
        return;
      }
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js";
      s.async = true;
      s.setAttribute("data-sh-qr", "1");
      s.onload = function () { resolve(window.QRCode); };
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
  }

  function paintReceiptQr(node, claim) {
    if (!node || !claim) return;
    loadQrLib().then(function (QR) {
      if (!QR || typeof QR.toDataURL !== "function") {
        node.innerHTML = "<code class='receipt-claim-code'>" + escapeHtml(claim) + "</code>";
        return;
      }
      QR.toDataURL(claim, { width: 168, margin: 1, errorCorrectionLevel: "M" }, function (err, url) {
        if (err || !url) {
          node.innerHTML = "<code class='receipt-claim-code'>" + escapeHtml(claim) + "</code>";
          return;
        }
        node.innerHTML = '<img src="' + url + '" width="168" height="168" alt="QR recibo">';
      });
    });
  }

  function showTicket(order) {
    var where = order.service === "carrito"
      ? order.drop.label + (order.drop.door ? ", " + order.drop.door : "")
      : HOUSE.address + ", " + HOUSE.city;
    var how = {
      efectivo: tr("Efectivo al llegar / en la casa", "Cash on arrival / at the house", "Espèces à l'arrivée / à la maison"),
      zelle: tr("Zelle · muestra el QR o el código en caja", "Zelle · show the QR or code at the counter", "Zelle · montre le QR ou le code"),
      tarjeta: tr("Tarjeta al llegar (lector en caja)", "Card on arrival (reader at counter)", "Carte à l'arrivée"),
      mostrador: tr("Pagas en el mostrador al recoger", "Pay at the counter on pickup", "Tu paies au comptoir")
    }[order.pay];
    var payHint = {
      efectivo: tr(
        "Guarda este comprobante. En caja te pedirán el código o el QR para cobrar en efectivo y liberar el pedido.",
        "Keep this receipt. At the counter they will ask for the code or QR to take cash and release the order.",
        "Garde ce reçu. Au comptoir on te demandera le code ou le QR pour encaisser."
      ),
      zelle: tr(
        "Paga por Zelle con el memo del pedido. Muestra este QR en caja para que confirmen tu pago.",
        "Pay by Zelle with the order memo. Show this QR at the counter so they can confirm payment.",
        "Paie par Zelle avec le mémo. Montre ce QR pour confirmer."
      ),
      tarjeta: tr(
        "Muestra este comprobante en caja; pagan con el lector y marcan cobrado.",
        "Show this receipt at the counter; they charge the card reader and mark paid.",
        "Montre ce reçu; ils passent la carte et marquent payé."
      ),
      mostrador: tr(
        "Pagas al recoger. Este papel/QR prueba que el pedido es tuyo.",
        "Pay when you pick up. This paper/QR proves the order is yours.",
        "Tu paies au retrait. Ce reçu/QR prouve que c'est ta commande."
      )
    }[order.pay] || "";
    var items = (order.items || []).map(function (line) {
      return '<li class="ticket-line">' +
        '<div class="ticket-line-main">' +
          '<strong>' + (line.qty || 1) + "× " + (line.name || line.id) + "</strong>" +
          (line.note ? '<span class="ticket-note">' + escapeHtml(line.note) + "</span>" : "") +
        "</div>" +
        '<span class="ticket-line-price">' + SH.money(line.cents || 0) + "</span>" +
      "</li>";
    }).join("");
    var feeLine = order.fee
      ? "<div><span>" + tr("Carrito", "Cart fee", "Chariot") + "</span><span>" + SH.money(order.fee) + "</span></div>"
      : "";
    var when = "";
    try {
      when = new Date(order.created || Date.now()).toLocaleString(langCode() === "en" ? "en-US" : langCode() === "fr" ? "fr-FR" : "es", {
        weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
      });
    } catch (e) {}
    var claim = typeof SH.receiptClaim === "function" ? SH.receiptClaim(order) : "";
    var cfg = SH.settings ? SH.settings() : {};
    var zelleBit = (order.pay === "zelle" && cfg.zelle)
      ? '<p class="ticket-zelle">Zelle: <b>' + escapeHtml(cfg.zelle) + "</b><br><span>" +
        tr("Memo: ", "Memo: ", "Mémo : ") + escapeHtml(order.id) + "</span></p>"
      : "";
    var phoneBit = (order.guest && order.guest.phone)
      ? '<p class="ticket-guest">' + tr("Tel ", "Phone ", "Tél ") + "<b>" + escapeHtml(order.guest.phone) + "</b></p>"
      : "";
    document.getElementById("ticket-body").innerHTML =
      '<div class="ticket ticket-comal" id="guest-receipt">' +
        '<div class="ticket-brand">' +
          '<img src="assets/logo-circle.png" alt="" width="54" height="54">' +
          '<div><p class="ticket-house">Snack Hunter</p><p class="ticket-sub">Cafeteria · Miami</p></div>' +
        "</div>" +
        '<div class="ticket-rule" aria-hidden="true"></div>' +
        '<p class="ticket-kicker">' + tr("Tu comprobante", "Your receipt", "Ton reçu") + "</p>" +
        '<p class="ticket-id">' + escapeHtml(order.id) + "</p>" +
        '<p class="ticket-when">' +
          (when ? escapeHtml(when) + " · " : "") +
          tr("Compra ", "Purchase ", "Achat ") + "<code>" + escapeHtml(order.purchaseId || order.id) + "</code>" +
        "</p>" +
        '<p class="ticket-guest">' + tr("A nombre de ", "Under ", "Au nom de ") + "<b>" + escapeHtml(order.guest && order.guest.name ? order.guest.name : "") + "</b></p>" +
        phoneBit +
        (order.allergy
          ? '<p class="ticket-allergy" role="status">' + tr("ALÉRGICO A: ", "ALLERGIC TO: ", "ALLERGIQUE À : ") + escapeHtml(order.allergy) + "</p>"
          : "") +
        '<p class="ticket-route">' + (order.service === "carrito"
          ? tr("El carrito sale hacia ", "Cart headed to ", "Le chariot part vers ") + escapeHtml(where) + tr(". Unos ", ". About ", ". Environ ") + order.eta + tr(" min.", " min.", " min.")
          : tr("Recoges en la casa · ", "Pickup at the house · ", "Retrait à la maison · ") + escapeHtml(where)) + "</p>" +
        '<p class="ticket-pay"><b>' + escapeHtml(how) + "</b></p>" +
        (payHint ? '<p class="ticket-pay-hint">' + payHint + "</p>" : "") +
        zelleBit +
        '<div class="ticket-qr-block">' +
          '<div id="receipt-qr" class="receipt-qr" aria-label="QR del recibo"></div>' +
          '<p class="ticket-qr-lede">' + tr(
            "Muestra este QR en caja (desde casa o en el local). Es tu prueba de pedido.",
            "Show this QR at the counter (from home or in-store). It proves your order.",
            "Montre ce QR au comptoir. C'est ta preuve."
          ) + "</p>" +
          (claim ? '<p class="ticket-claim"><code>' + escapeHtml(claim) + "</code></p>" : "") +
        "</div>" +
        (items ? '<ul class="ticket-items">' + items + "</ul>" : "") +
        '<div class="ticket-bill">' +
          "<div><span>" + tr("Carta", "Food", "Carte") + "</span><span>" + SH.money(order.sub || 0) + "</span></div>" +
          feeLine +
          "<div><span>" + tr("Impuesto", "Tax", "Taxe") + "</span><span>" + SH.money(order.tax || 0) + "</span></div>" +
          "<div class='ticket-due'><strong>" + tr("Total", "Total", "Total") + "</strong><strong>" + SH.money(order.total) + "</strong></div>" +
          "<div><span>" + tr("Estado cobro", "Payment", "Paiement") + "</span><span>" +
            (order.paid
              ? tr("Marcado en casa", "Marked paid", "Marqué payé")
              : tr("Por cobrar en caja", "Due at counter", "À encaisser")) +
          "</span></div>" +
        "</div>" +
        '<p class="ticket-foot">' + tr(
          "Gracias. Guarda captura o imprime: caja valida el QR / código con tu nombre y total.",
          "Thanks. Keep a screenshot or print: counter validates QR / code with your name and total.",
          "Merci. Garde une capture: le comptoir valide le QR avec ton nom et le total."
        ) + "</p>" +
        '<div class="ticket-actions">' +
          '<button type="button" class="btn" id="print-receipt">' + tr("Imprimir / guardar", "Print / save", "Imprimer / sauver") + "</button>" +
          '<button type="button" class="btn btn-ghost" id="see-my-orders">' +
            tr("Ver mis pedidos", "View my orders", "Voir mes commandes") +
          "</button>" +
        "</div>" +
      "</div>";
    showView("ticket");
    paintReceiptQr(document.getElementById("receipt-qr"), claim);
    var see = document.getElementById("see-my-orders");
    if (see) {
      see.addEventListener("click", function () {
        closeDrawer();
        openAccount();
        paintMyOrders();
      });
    }
    var printBtn = document.getElementById("print-receipt");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        var html = document.getElementById("guest-receipt");
        if (!html) return;
        var frame = document.getElementById("guest-print-frame");
        if (!frame) {
          frame = document.createElement("iframe");
          frame.id = "guest-print-frame";
          frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0";
          document.body.appendChild(frame);
        }
        frame.srcdoc = "<!doctype html><html><head><meta charset='utf-8'><title>Comprobante " +
          escapeHtml(order.id) + "</title><style>" +
          "body{font-family:Georgia,serif;color:#1c1610;padding:16px;max-width:360px;margin:0 auto}" +
          "img{max-width:100%;height:auto} code{font-size:11px;word-break:break-all}" +
          ".ticket-actions{display:none}" +
          "</style></head><body>" + html.outerHTML +
          "<script>onload=function(){print()}<\/script></body></html>";
      });
    }
  }

  var seenGuestStatus = {};

  function liveGuestOrder() {
    var ids = [];
    try { ids = JSON.parse(localStorage.getItem("sh.mine") || "[]"); } catch (e) {}
    var live = null;
    ids.some(function (id) {
      var order = SH.localOrders().filter(function (row) { return row.id === id; })[0];
      if (order && order.status !== "entregada" && order.status !== "recogida" && order.status !== "cancelada") {
        live = order;
        return true;
      }
      return false;
    });
    return live;
  }

  function guestDishLine(order) {
    var items = (order && order.items) || [];
    if (!items.length) return order && order.id ? String(order.id) : "";
    var names = items.slice(0, 2).map(function (line) {
      return (line.qty > 1 ? line.qty + "× " : "") + (line.name || line.id || "");
    });
    var more = items.length > 2 ? " +" + (items.length - 2) : "";
    return names.join(" · ") + more;
  }

  function guestStatusCopy(status) {
    if (langCode() === "fr") {
      return {
        nueva: { kicker: "Ta commande", title: "Reçue en cuisine", cta: "Voir" },
        plancha: { kicker: "Sur la presse", title: "On la prépare", cta: "Voir" },
        lista: { kicker: "Prête", title: "Viens la chercher", cta: "Ticket" },
        carrito: { kicker: "En route", title: "Sur le chariot", cta: "Voir" }
      }[status];
    }
    if (langCode() === "en") {
      return {
        nueva: { kicker: "Your order", title: "Received in kitchen", cta: "View" },
        plancha: { kicker: "On the press", title: "They're making it", cta: "View" },
        lista: { kicker: "Ready", title: "Come pick it up", cta: "Ticket" },
        carrito: { kicker: "On the way", title: "Out on the cart", cta: "View" }
      }[status];
    }
    return {
      nueva: { kicker: "Tu pedido", title: "Recibido en cocina", cta: "Ver" },
      plancha: { kicker: "En la plancha", title: "Lo están preparando", cta: "Ver" },
      lista: { kicker: "Listo", title: "Ven a recogerlo", cta: "Ticket" },
      carrito: { kicker: "En camino", title: "Va en el carrito", cta: "Ver" }
    }[status];
  }

  function tellGuestReadyOnce(order) {
    if (!order || !order.id || order.status !== "lista") return;
    var key = "sh.readyTold:" + order.id;
    try {
      if (sessionStorage.getItem(key) === "1") return;
      sessionStorage.setItem(key, "1");
    } catch (e) {}
    if (window.SH && typeof SH.playSfx === "function") {
      try { SH.playSfx("ready"); } catch (err) {}
    }
    try {
      if (navigator.vibrate) navigator.vibrate([40, 50, 40]);
    } catch (err) {}
    var panel = document.getElementById("order-live");
    if (panel) {
      panel.classList.remove("is-hot");
      void panel.offsetWidth;
      panel.classList.add("is-hot");
      setTimeout(function () { panel.classList.remove("is-hot"); }, 1600);
    }
    var toast = document.getElementById("welcome-toast");
    if (toast) {
      toast.textContent = tr(
        "¡Tu pedido está listo! Ven a recogerlo.",
        "Your order is ready! Come pick it up.",
        "Ta commande est prête ! Viens la chercher."
      );
      toast.hidden = false;
      toast.classList.remove("is-on");
      void toast.offsetWidth;
      toast.classList.add("is-on");
      clearTimeout(showWelcome._t);
      showWelcome._t = setTimeout(function () {
        toast.classList.remove("is-on");
        toast.hidden = true;
      }, 4200);
    }
  }

  function guestFacingOrderId(order) {
    var id = String((order && order.id) || "").trim();
    if (/^SH-/i.test(id)) return id.toUpperCase();
    return tr("Tu pedido", "Your order", "Ta commande");
  }

  function paintOrderLive(order) {
    var panel = document.getElementById("order-live");
    if (!panel) return;
    if (!order || order.status === "entregada" || order.status === "recogida" || order.status === "cancelada") {
      panel.hidden = true;
      panel.classList.remove("is-nueva", "is-plancha", "is-lista", "is-carrito", "is-hot");
      return;
    }
    var status = order.status === "carrito" ? "carrito"
      : order.status === "lista" ? "lista"
      : order.status === "plancha" ? "plancha"
      : "nueva";
    var copy = guestStatusCopy(status) || guestStatusCopy("nueva");
    var prev = seenGuestStatus[order.id];
    seenGuestStatus[order.id] = status;
    panel.hidden = false;
    panel.classList.remove("is-nueva", "is-plancha", "is-lista", "is-carrito");
    panel.classList.add("is-" + status);
    panel.setAttribute("data-order", order.id);
    var kicker = document.getElementById("order-live-kicker");
    var title = document.getElementById("order-live-title");
    var meta = document.getElementById("order-live-meta");
    var cta = document.getElementById("order-live-cta");
    if (kicker) kicker.textContent = copy.kicker;
    if (title) title.textContent = copy.title;
    if (meta) {
      var dishes = guestDishLine(order);
      meta.textContent = dishes
        ? guestFacingOrderId(order) + " · " + dishes
        : guestFacingOrderId(order);
    }
    if (cta) cta.textContent = copy.cta;
    if (prev && prev !== "lista" && status === "lista") tellGuestReadyOnce(order);
    else if (!prev && status === "lista") tellGuestReadyOnce(order);
  }

  function paintMine() {
    var node = document.getElementById("mine");
    if (!node) return;
    var live = liveGuestOrder();
    var labels = langCode() === "fr"
      ? { nueva: "reçue", plancha: "sur la presse", carrito: "sur le chariot", lista: "prête" }
      : langCode() === "en"
      ? { nueva: "received", plancha: "on the press", carrito: "on the cart", lista: "ready" }
      : { nueva: "recibido", plancha: "en la plancha", carrito: "en el carrito", lista: "listo" };
    node.classList.remove("is-prep", "is-ready");
    if (live) {
      node.hidden = false;
      node.textContent = guestFacingOrderId(live) + " · " + (labels[live.status] || live.status);
      if (live.status === "lista") node.classList.add("is-ready");
      else if (live.status === "plancha" || live.status === "nueva") node.classList.add("is-prep");
      paintOrderLive(live);
      return;
    }
    paintOrderLive(null);
    var who = SH.profile();
    var past = typeof SH.ordersForGuest === "function" ? SH.ordersForGuest(who) : [];
    if (who && who.google && past.length) {
      node.hidden = false;
      node.textContent = tr("Mis pedidos · ", "My orders · ", "Mes commandes · ") + past.length;
      return;
    }
    node.hidden = true;
  }

  function openLiveOrderTicket() {
    var live = liveGuestOrder();
    if (!live) return;
    openDrawer("ticket");
    showTicket(live);
  }

  function paintMyOrders() {
    var box = document.getElementById("my-orders");
    if (!box) return;
    var who = SH.profile();
    if (!who || !who.google) {
      box.innerHTML = '<p class="my-orders-empty">' + tr(
        "Entra con Google para ver tus compras anteriores.",
        "Sign in with Google to see your past purchases.",
        "Connecte-toi avec Google pour voir tes achats."
      ) + "</p>";
      return;
    }
    var rows = typeof SH.ordersForGuest === "function" ? SH.ordersForGuest(who) : [];
    if (!rows.length) {
      box.innerHTML = '<p class="my-orders-empty">' + tr(
        "Aún no hay compras en esta casa con tu cuenta.",
        "No purchases on this house with your account yet.",
        "Pas encore d'achats dans cette maison avec ton compte."
      ) + "</p>";
      return;
    }
    box.innerHTML = '<p class="my-orders-head">' + tr("Tus compras", "Your purchases", "Tes achats") +
      " · " + rows.length + "</p>" +
      rows.slice(0, 12).map(function (order) {
        var when = "";
        try {
          when = new Date(order.created).toLocaleString(langCode() === "en" ? "en" : langCode() === "fr" ? "fr" : "es", {
            day: "numeric", month: "short", hour: "numeric", minute: "2-digit"
          });
        } catch (e) {}
        return '<article class="my-order">' +
          "<b>" + escapeHtml(order.purchaseId || order.id) + "</b>" +
          "<span>" + escapeHtml(order.id) + " · " + escapeHtml(statusLabelSafe(order)) + "</span>" +
          "<span>" + escapeHtml(when) + " · " + SH.money(order.total) + "</span>" +
        "</article>";
      }).join("");
  }

  function statusLabelSafe(order) {
    var labels = langCode() === "en"
      ? { nueva: "received", plancha: "grilling", lista: "ready", entregada: "delivered", recogida: "picked up", cancelada: "canceled" }
      : { nueva: "recibido", plancha: "plancha", lista: "listo", entregada: "entregado", recogida: "recogido", cancelada: "cancelado" };
    return labels[order.status] || order.status || "";
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function mountMap() {
    var box = document.getElementById("map");
    var Leaflet = window.MAP && window.MAP.map ? window.MAP : (window.L && window.L.map && !window.L.lang ? window.L : null);
    if (!box || !Leaflet || !Leaflet.map) {
      if (box) box.textContent = tr("El mapa necesita conexión para dibujar el círculo.", "The map needs a connection to draw the circle.", "La carte a besoin d'une connexion pour dessiner le cercle.");
      return;
    }
    map = Leaflet.map(box, { zoomControl: true, scrollWheelZoom: true }).setView([HOUSE.lat, HOUSE.lng], 13);
    Leaflet.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles &copy; Esri", maxZoom: 16 }
    ).addTo(map);
    var circle = Leaflet.circle([HOUSE.lat, HOUSE.lng], {
      radius: HOUSE.radiusMi * 1609.344,
      color: "#8a5a12",
      weight: 2,
      fillColor: "#e0a84a",
      fillOpacity: 0.18
    }).addTo(map);
    map.fitBounds(circle.getBounds(), { padding: [28, 28] });
    houseMark = Leaflet.marker([HOUSE.lat, HOUSE.lng], {
      interactive: false,
      icon: Leaflet.divIcon({ className: "", html: '<div class="house-pin"></div>', iconSize: [18, 18] })
    }).addTo(map);
    var dropIcon = Leaflet.divIcon({ className: "", html: '<div class="drop-pin"></div>', iconSize: [16, 16] });
    pin = Leaflet.marker([HOUSE.lat, HOUSE.lng], { draggable: true, opacity: 0, icon: dropIcon }).addTo(map);
    pin.on("dragend", function () {
      var ll = pin.getLatLng();
      setDrop({ label: tr("Pin en el mapa", "Pin on the map", "Point sur la carte"), lat: ll.lat, lng: ll.lng });
    });
    map.on("click", function (event) {
      pin.setOpacity(1);
      setDrop({ label: tr("Pin en el mapa", "Pin on the map", "Point sur la carte"), lat: event.latlng.lat, lng: event.latlng.lng });
    });
    if (drop) {
      pin.setOpacity(1);
      pin.setLatLng([drop.lat, drop.lng]);
      map.setView([drop.lat, drop.lng], 15);
      paintDrop();
    } else {
      paintMapDistance(null, null);
    }
    function refreshMapSize() {
      if (!map) return;
      map.invalidateSize();
    }
    function showHouse() {
      if (!map) return;
      map.fitBounds(circle.getBounds(), { padding: [28, 28] });
      paintMapDistance(drop && drop.lat, drop && drop.lng);
      stayOnMap();
    }
    var homeBtn = document.getElementById("map-home");
    var meBtn = document.getElementById("map-me");
    if (homeBtn) homeBtn.addEventListener("click", showHouse);
    if (meBtn) meBtn.addEventListener("click", function () {
      stayOnMap();
      locateGuest(true);
    });
    setTimeout(refreshMapSize, 200);
    setTimeout(refreshMapSize, 800);
    window.addEventListener("resize", refreshMapSize);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) refreshMapSize();
        });
      }, { threshold: 0.15 }).observe(box);
    }
  }

  var googleMountTries = 0;

  function applyGoogleProfile(data) {
    if (!data || !data.email) throw new Error("no email");
    var prev = SH.profile() || {};
    var profile = {
      name: data.name || data.email,
      email: data.email,
      phone: prev.phone || "",
      google: true,
      picture: data.picture || ""
    };
    SH.saveProfile(profile);
    hideLoginHint();
    paintAccount();
    renderCart();
    paintMyOrders();
    try {
      if (sessionStorage.getItem("sh.welcomed") !== profile.email) {
        sessionStorage.setItem("sh.welcomed", profile.email);
        showWelcome(profile);
      }
    } catch (e) {
      showWelcome(profile);
    }
  }

  function mountGoogle() {
    var slot = document.getElementById("google-slot");
    if (!slot) return;
    var clientId = googleClientId();
    var who = SH.profile();

    // Already signed in this browser — stay connected, no re-paste.
    if (who && who.google && who.email) {
      slot.innerHTML = '<p class="google-connected">' +
        tr("Conectado con Google", "Connected with Google", "Connecté avec Google") +
        " · " + who.email +
        ' <button type="button" class="google-btn" id="google-switch">' +
        tr("Cambiar cuenta", "Switch account", "Changer de compte") +
        "</button></p>";
      var swap = document.getElementById("google-switch");
      if (swap) swap.addEventListener("click", function () {
        try { SH.saveProfile({ name: "", email: "", phone: who.phone || "", google: false }); } catch (e) {}
        paintAccount();
        mountGoogle();
      });
      return;
    }

    if (!clientId) {
      slot.innerHTML = '<button class="google-btn" type="button" id="google-soon">' + tr("Continuar con Google", "Continue with Google", "Continuer avec Google") + "</button>";
      document.getElementById("google-soon").addEventListener("click", function () {
        var note = document.getElementById("google-note");
        note.hidden = false;
        note.textContent = tr(
          "La casa aún no tiene Client ID. Reinicia server.py — lee Desktop/google.txt solo.",
          "The house has no Client ID yet. Restart server.py — it reads Desktop/google.txt only.",
          "La maison n'a pas encore de Client ID. Relance server.py — il lit Desktop/google.txt."
        );
        SH.pullBook().then(function () { mountGoogle(); });
      });
      return;
    }

    if (!window.google || !google.accounts || !google.accounts.id) {
      if (googleMountTries < 40) {
        googleMountTries += 1;
        setTimeout(mountGoogle, 250);
      }
      slot.innerHTML = '<button class="google-btn" type="button" id="google-soon">' + tr("Continuar con Google", "Continue with Google", "Continuer avec Google") + "</button>";
      var soon = document.getElementById("google-soon");
      if (soon) soon.addEventListener("click", function () {
        var note = document.getElementById("google-note");
        note.hidden = false;
        note.textContent = tr("Espera un segundo a que cargue Google…", "Wait a second for Google to load…", "Attends une seconde que Google charge…");
        mountGoogle();
      });
      return;
    }

    googleMountTries = 0;
    slot.innerHTML = "";
    var returning = !!(who && who.email);
    google.accounts.id.initialize({
      client_id: clientId,
      auto_select: returning,
      cancel_on_tap_outside: true,
      callback: function (resp) {
        try {
          var part = resp.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
          var json = decodeURIComponent(Array.prototype.map.call(atob(part), function (c) {
            return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
          }).join(""));
          applyGoogleProfile(JSON.parse(json));
          closeDrawer();
        } catch (err) {
          var note = document.getElementById("google-note");
          if (note) {
            note.hidden = false;
            note.textContent = tr(
              "No se pudo abrir la sesión guardada. Elige la cuenta otra vez en el botón.",
              "Could not open the saved session. Pick the account again on the button.",
              "Impossible d'ouvrir la session enregistrée. Choisis le compte sur le bouton."
            );
          }
        }
      }
    });
    google.accounts.id.renderButton(slot, {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      text: "continue_with",
      width: 320
    });
    // One Tap / silent reconnect when Google already knows this browser.
    try {
      google.accounts.id.prompt(function (notification) {
        if (!notification) return;
        if (notification.isNotDisplayed && notification.isNotDisplayed() ||
            notification.isSkippedMoment && notification.isSkippedMoment()) {
          // Fall back to the rendered button — already on screen.
        }
      });
    } catch (e) {}
  }

  function paintAccount() {
    var who = SH.profile();
    var node = document.getElementById("account-state");
    var nick = firstName(who);
    var label = who && who.google && nick ? nick : tr("Entrar", "Sign in", "Entrer");
    document.querySelectorAll("[data-account]").forEach(function (btn) {
      var dockLabel = btn.querySelector(".dock-label");
      if (dockLabel) dockLabel.textContent = who && who.google && nick ? nick : tr("Yo", "Me", "Moi");
      else btn.textContent = label;
    });
    var entrar = document.getElementById("entrar");
    if (entrar) {
      entrar.textContent = who && who.google && nick
        ? tr("Hola, ", "Hi, ", "Salut, ") + nick
        : tr("Entrar", "Sign in", "Entrer");
    }
    if (!node) return;
    if (who && who.google) {
      node.textContent = tr("Hola, ", "Hi, ", "Salut, ") + (who.name || nick) +
        tr(". Ya estás logueado — puedes pedir y hablar con Snack.", ". You're signed in — you can order and talk with Snack.", ". Tu es connecté — tu peux commander et parler avec Snack.");
      hideLoginHint();
    } else if (googleClientId()) {
      node.textContent = tr(
        "Puedes mirar la carta libre. Para pedir o usar Snack, entra con Google (te recordamos la próxima vez).",
        "Browse the menu freely. To order or use Snack, sign in with Google (we'll remember you next time).",
        "Tu peux lire la carte librement. Pour commander ou utiliser Snack, connecte-toi avec Google (on s'en souvient)."
      );
    } else {
      node.textContent = tr("Todavía sin nombre. El teléfono basta.", "No name yet. The phone is enough.", "Pas encore de nom. Le téléphone suffit.");
    }
    paintMyOrders();
  }

  function openAccount() {
    document.getElementById("scrim").hidden = false;
    document.getElementById("account").hidden = false;
    document.documentElement.classList.add("nav-open");
    paintAccount();
  }

  function bind() {
    document.getElementById("cesta") && document.getElementById("cesta").addEventListener("click", function () { openDrawer("cart"); });
    document.getElementById("dock-cesta") && document.getElementById("dock-cesta").addEventListener("click", function () { openDrawer("cart"); });
    document.getElementById("ticket-bar") && document.getElementById("ticket-bar").addEventListener("click", function () { openDrawer("cart"); });
    document.getElementById("drawer-x").addEventListener("click", closeDrawer);
    document.getElementById("scrim").addEventListener("click", closeDrawer);
    document.getElementById("to-check").addEventListener("click", function () { openDrawer("check"); });
    document.getElementById("back-cart").addEventListener("click", function () { showView("cart"); });
    document.getElementById("place").addEventListener("click", placeOrder);
    document.getElementById("opt-recoger").addEventListener("click", function () { service = "recoger"; paintService(); });
    document.getElementById("opt-carrito").addEventListener("click", function () {
      if (this.disabled) return;
      service = "carrito";
      paintService();
      locateGuest();
    });
    var locate = document.getElementById("locate");
    if (locate) locate.addEventListener("click", function () {
      var street = document.getElementById("check-street");
      if (street) delete street.dataset.touched;
      locateGuest(true);
    });
    var streetInput = document.getElementById("check-street");
    if (streetInput) streetInput.addEventListener("input", function () { this.dataset.touched = "1"; });
    document.querySelectorAll("[data-pay]").forEach(function (btn) {
      btn.addEventListener("click", function () { pay = btn.getAttribute("data-pay"); paintPay(); });
    });
    document.getElementById("cart-lines").addEventListener("input", function (event) {
      var field = event.target.closest("[data-wish]");
      if (!field) return;
      var row = field.closest(".cart-line");
      if (!row) return;
      SH.updateLine(Number(row.getAttribute("data-i")), { wish: field.value }, true);
    });
    document.getElementById("cart-lines").addEventListener("click", function (event) {
      var line = event.target.closest(".cart-line");
      if (!line) return;
      var index = Number(line.getAttribute("data-i"));
      if (event.target.hasAttribute("data-q")) {
        var row = SH.cart()[index];
        if (Number(event.target.getAttribute("data-q")) > 0) SH.addLine(row.id, index);
        else SH.updateLine(index, { qty: 0 });
      }
      if (event.target.hasAttribute("data-x")) {
        var key = event.target.getAttribute("data-x");
        var current = SH.cart()[index];
        var patch = {};
        patch[key] = !current[key];
        SH.updateLine(index, patch);
      }
      if (event.target.hasAttribute("data-skip")) {
        var part = event.target.getAttribute("data-skip");
        var cur = SH.cart()[index];
        var skip = Object.assign({}, cur.skip || {});
        if (skip[part]) delete skip[part];
        else skip[part] = true;
        SH.updateLine(index, { skip: skip });
      }
    });
    document.querySelectorAll("[data-account]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var panel = document.getElementById("nav-panel");
        var toggle = document.querySelector(".nav-toggle");
        if (panel) panel.setAttribute("hidden", "");
        if (toggle) toggle.setAttribute("aria-expanded", "false");
        openAccount();
      });
    });
    document.getElementById("account-x").addEventListener("click", closeDrawer);
    document.getElementById("save-phone").addEventListener("click", function () {
      var name = document.getElementById("acc-name").value.trim();
      var phone = document.getElementById("acc-phone").value.trim();
      if (name.length < 2) return;
      var prev = SH.profile() || {};
      if (googleClientId() && !prev.google) {
        demandGoogle(tr(
          "Primero Google. Después puedes completar el teléfono.",
          "Google first. Then you can add the phone.",
          "Google d'abord. Ensuite tu peux ajouter le téléphone."
        ));
        return;
      }
      SH.saveProfile({ name: name, phone: phone, email: prev.email || "", google: !!prev.google });
      closeDrawer();
      paintAccount();
    });
    bindSuggest(document.getElementById("find-street"), document.getElementById("find-list"));
    bindSuggest(document.getElementById("check-street"), document.getElementById("check-list"));
    document.addEventListener("sh:cart", renderCart);
    document.addEventListener("sh:allergy", renderCart);
    var allergyInput = document.getElementById("who-allergy");
    if (allergyInput) {
      allergyInput.addEventListener("change", function () {
        if (typeof SH.setAllergy === "function") SH.setAllergy(allergyInput.value || "no");
        renderCart();
      });
    }
    document.addEventListener("sh:open-cart", function () {
      openDrawer("cart");
    });
    document.addEventListener("sh:need-google", function (event) {
      var why = event && event.detail && event.detail.reason;
      var copy = why === "voice" || why === "ask"
        ? tr(
          "Para hablar con Snack necesitas entrar con Google.",
          "To talk with Snack you need to sign in with Google.",
          "Pour parler avec Snack, il faut te connecter avec Google."
        )
        : tr(
          "Para pedir con Snack necesitas estar logueado. La carta la puedes seguir viendo.",
          "To order with Snack you need to be signed in. You can keep browsing the menu.",
          "Pour commander avec Snack, il faut être connecté. Tu peux continuer à lire la carte."
        );
      demandGoogle(copy, { open: true });
    });
    var hintGo = document.getElementById("login-hint-go");
    var hintX = document.getElementById("login-hint-x");
    if (hintGo) hintGo.addEventListener("click", function () {
      hideLoginHint();
      openAccount();
      mountGoogle();
    });
    if (hintX) hintX.addEventListener("click", hideLoginHint);
    var mineBtn = document.getElementById("mine");
    if (mineBtn) {
      mineBtn.style.cursor = "pointer";
      mineBtn.addEventListener("click", function () {
        var live = liveGuestOrder();
        if (live) {
          openLiveOrderTicket();
          return;
        }
        openAccount();
        paintMyOrders();
      });
    }
    var orderLive = document.getElementById("order-live");
    if (orderLive) {
      orderLive.addEventListener("click", function () {
        openLiveOrderTicket();
      });
    }
    var findForm = document.getElementById("find-form");
    if (findForm) {
      findForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var input = document.getElementById("find-street");
        var list = document.getElementById("find-list");
        if (!input) return;
        searchAddress(input.value).then(function (rows) {
          if (!rows.length) {
            if (list) list.innerHTML = "<li>" + tr("No encontré esa calle. Prueba otra o toca el mapa.", "I couldn't find that street. Try another or tap the map.", "Rue introuvable. Essaie autre chose ou touche la carte.") + "</li>";
            stayOnMap();
            return;
          }
          if (list) {
            list.innerHTML = rows.map(function (row, i) {
              return '<li><button type="button" data-i="' + i + '">' + row.label + "</button></li>";
            }).join("");
            list._rows = rows;
          }
          setDrop(rows[0]);
          input.value = rows[0].label;
          input.dataset.touched = "1";
          stayOnMap();
        }).catch(function () { stayOnMap(); });
      });
    }
    document.addEventListener("sh:go-section", function (event) {
      var detail = event.detail || {};
      var section = detail.section;
      var itemId = detail.itemId;
      var expand = detail.expand !== false;
      if (!section) return;
      var panel = document.getElementById("nav-panel");
      var toggle = document.querySelector(".nav-toggle");
      if (panel) panel.setAttribute("hidden", "");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      document.documentElement.classList.remove("nav-open");
      document.body.classList.remove("nav-open");
      closeDrawer();

      var sectionNode = document.getElementById(section);
      var dishNode = itemId ? document.getElementById("dish-" + itemId) : null;
      if (!dishNode && expand && sectionNode) {
        dishNode = sectionNode.querySelector(".dish");
        if (dishNode) itemId = dishNode.getAttribute("data-dish") || itemId;
      }

      document.querySelectorAll(".dish.is-open").forEach(function (dish) {
        if (dishNode && dish === dishNode) return;
        setDishOpen(dish, false);
      });

      if (dishNode && expand) setDishOpen(dishNode, true);

      var target = dishNode || sectionNode;
      if (!target) return;
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      function reveal() {
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        if (dishNode && expand) setDishOpen(dishNode, true);
      }
      requestAnimationFrame(function () {
        requestAnimationFrame(reveal);
      });
      var chip = document.querySelector('.carta-index a[href="#' + section + '"]');
      if (chip) {
        document.querySelectorAll(".carta-index a.is-active").forEach(function (a) {
          a.classList.remove("is-active");
        });
        chip.classList.add("is-active");
        var parent = chip.closest(".carta-index");
        if (parent && parent.scrollWidth > parent.clientWidth + 8) {
          parent.scrollTo({
            left: Math.max(0, chip.offsetLeft - (parent.clientWidth - chip.offsetWidth) / 2),
            behavior: reduce ? "auto" : "smooth"
          });
        }
      }
      var flashNode = dishNode || sectionNode;
      if (flashNode) {
        flashNode.classList.add("is-nav-flash");
        setTimeout(function () {
          flashNode.classList.remove("is-nav-flash");
        }, 2200);
      }
    });
    document.addEventListener("sh:cart-flash", function (event) {
      var detail = event.detail || {};
      openDrawer("cart");
      requestAnimationFrame(function () {
        var row = document.querySelector('.cart-line[data-i="' + detail.index + '"]');
        if (!row) return;
        row.classList.add("is-spoken");
        (detail.flash || []).forEach(function (token) {
          var parts = String(token).split(":");
          var kind = parts[0];
          var key = parts[1];
          var node = kind === "extra"
            ? row.querySelector('[data-x="' + key + '"]')
            : row.querySelector('[data-skip="' + key + '"]');
          if (node) node.classList.add("is-flash");
        });
        var wish = row.querySelector("[data-wish]");
        if (wish && wish.value) wish.classList.add("is-flash");
        setTimeout(function () {
          row.classList.remove("is-spoken");
          row.querySelectorAll(".is-flash").forEach(function (node) {
            node.classList.remove("is-flash");
          });
        }, 2200);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeDrawer();
    });
  }

  function bootGateReadout() {
    var read = document.getElementById("gate-mi");
    if (!read || sessionStorage.getItem("sh.gate")) return;
    var start = performance.now();
    function tick(now) {
      if (!document.getElementById("gate")) return;
      var t = Math.min(1, (now - start) / 4600);
      read.textContent = (t * 5).toFixed(1);
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

    renderMenu();
    renderCart();
    paintAccount();
    bind();
    document.addEventListener("sh:lang", function () {
      renderMenu();
      renderCart();
      paintAccount();
      paintDrop();
      paintPay();
      paintMine();
    });
  var lastBookSig = "";
  function bookSig() {
    try {
      return (localStorage.getItem("sh.prices") || "") + "|" + (localStorage.getItem("sh.settings") || "");
    } catch (e) {
      return "";
    }
  }
  function refreshBookLive() {
    return SH.pullBook().then(function () {
      var sig = bookSig();
      if (sig === lastBookSig) return;
      lastBookSig = sig;
      renderMenu();
      renderCart();
      paintDrop();
      paintPay();
      paintAccount();
    });
  }

  SH.pullBook().then(function () {
    lastBookSig = bookSig();
    renderMenu();
    renderCart();
    paintDrop();
    paintAccount();
    mountGoogle();
    paintMine();
    // Already logged in this browser → quiet welcome once, no login drama.
    if (!needsGoogleGate()) {
      var who = SH.profile();
      try {
        if (who && who.google && who.email && sessionStorage.getItem("sh.welcomed") !== who.email) {
          sessionStorage.setItem("sh.welcomed", who.email);
          showWelcome(who);
        }
      } catch (e) {}
    }
  });
  function refreshGuestLive() {
    var go = typeof SH.refreshMine === "function"
      ? SH.refreshMine()
      : Promise.resolve();
    return go.then(function () {
      paintMine();
    }).catch(function () {
      paintMine();
    });
  }

  if (typeof SH.startRealtime === "function") {
    SH.startRealtime(function (meta) {
      var reason = meta && meta.reason;
      if (reason === "ping") return;
      refreshBookLive();
      refreshGuestLive();
    }, { visibleMs: 2500, hiddenMs: 9000 });
  } else if (typeof SH.onHouseChange === "function") {
    SH.onHouseChange(function (event) {
      var key = event && event.detail && event.detail.key;
      if (!key || key === "sh.prices" || key === "sh.settings") refreshBookLive();
      if (!key || key === "sh.orders") refreshGuestLive();
    });
  }
  bootGateReadout();
  mountMap();
  window.addEventListener("load", function () {
    mountGoogle();
    refreshGuestLive();
    setInterval(refreshGuestLive, 4000);
  });
})();
