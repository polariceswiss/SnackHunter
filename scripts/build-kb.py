# -*- coding: utf-8 -*-
import json
import re
import pathlib

root = pathlib.Path(__file__).resolve().parents[1]
src = (root / "js" / "house.js").read_text(encoding="utf-8")


def take(pattern):
    m = re.search(pattern, src, re.S)
    if not m:
        raise SystemExit("miss " + pattern[:60])
    return m.group(1)


def js_to_json(blob):
    blob = re.sub(r"//.*?$", "", blob, flags=re.M)
    blob = re.sub(r"([{,]\s*)([A-Za-z_][\w-]*)\s*:", r'\1"\2":', blob)
    blob = blob.replace("true", "true").replace("false", "false")
    # trailing commas
    blob = re.sub(r",\s*([}\]])", r"\1", blob)
    return json.loads(blob)


MENU = js_to_json(take(r"var MENU = (\[[\s\S]*?\]);\n\n  var GROUPS"))
GROUPS = js_to_json(take(r"var GROUPS = (\[[\s\S]*?\]);\n\n  var ABOUT"))
ABOUT = js_to_json(take(r"var ABOUT = (\{[\s\S]*?\});\n\n  var EXTRAS"))
BUILDS = js_to_json(take(r"var BUILDS = (\{[\s\S]*?\});\n\n  // Extra PARTS"))

# Live caja overrides from data/book.json (when staff saved prices).
book_path = root / "data" / "book.json"
price_over = {}
if book_path.exists():
    try:
        book = json.loads(book_path.read_text(encoding="utf-8"))
        raw = book.get("prices") if isinstance(book, dict) else {}
        if isinstance(raw, dict):
            for key, value in raw.items():
                if isinstance(key, str) and isinstance(value, (int, float)) and not isinstance(value, bool):
                    cents = int(value)
                    if 0 <= cents <= 100000:
                        price_over[key] = cents
    except Exception:
        price_over = {}

if price_over:
    for item in MENU:
        if item.get("id") in price_over:
            item["cents"] = price_over[item["id"]]

lines = [
    "Snack Hunter Cafeteria",
    "Address: 3799 NW 7th St, Miami FL 33126",
    "Phone: 786-290-5242",
    "Golf cart delivery within 2.3 miles; farther = pickup at counter.",
    "LIVE PRICES: Menu $ amounts below include caja overrides when staff saved the book. Never invent prices; prefer these numbers.",
    "ALLERGIES: Ask ONCE per visit if the guest has any food allergy. If no → call set_guest_allergy with none=true (or allergy=no) and never ask again. If yes → ask what (product/ingredient we sell: huevo, maní, gluten/trigo, lácteos/queso, soya, tomate, cebolla, ajo, mostaza, pollo, lechón, jamón, bistec, aguacate…) then call set_guest_allergy. The page shows ALÉRGICO A: … in CAPS on the ticket — not a normal note.",
    "Hours: call first; hours change. Never invent hours.",
    "Payments: cash, card reader on arrival, Zelle (house confirms), counter.",
    "PRICES: Menu $ amounts are CARTA (before tax). Tax is added at checkout on the page. Never invent a total that skips tax; tell guest the menu price is before tax and the cart shows Carta + Tax + Total.",
    "Cart fee applies only for golf-cart delivery (carrito), not pickup.",
    "Paid extras (+$2.50) are ONLY: queso, aguacate, tomate — and ONLY when that key is listed under paid_extras for the item.",
    "LECHUGA IS NEVER $2.50. Lettuce is free (cents=0). Never say 'lechuga por dos cincuenta'. Never charge for lettuce.",
    "Paid extras ONLY when the ingredient is NOT already in that item's default build (parts list).",
    "If lechuga/tomate/queso is already listed in parts, it is INCLUDED — never charge for it, never put it in paid extras.",
    "Example: bistec/pollo already include lechuga+tomate → included. Their paid_extras are queso,aguacate only.",
    "Cubano/medianoche: queso included; paid_extras may include aguacate,tomate. Lechuga on cubano is free if requested, not $2.50.",
    "Only sandwiches with extras=true accept extras. Default build parts can be removed (skip). Never invent prices.",
    "Never invent toppings. Speak ONLY the parts listed for that id. If a topping is not in parts, it is NOT included by default.",
    "Alias: \"pan con huevo\" / \"egg sandwich\" = id tortilla-pan. Default is ONLY huevo. Do NOT offer lechuga or tomate unless the guest asks. If they ask lechuga → free. If they ask tomate → +$2.50 only.",
    "Do not re-ask the same upsell after Sí/No. One paid upsell max per item, then move on. Prefer never upselling lechuga.",
    "",
    "SECTIONS (use navigate_menu_section with these ids when guest asks to see/browse a part of the menu):",
]
PAID_EXTRAS = ["queso", "aguacate", "tomate"]  # lechuga is free — never +2.50
FREE_EXTRAS = ["lechuga"]
for g in GROUPS:
    rule = g.get("rule") or ""
    lines.append("- {0} | {1} | EN: {2}{3}".format(g["id"], g["name"], g["en"], (" | " + rule) if rule else ""))
lines.append("- carta | whole menu scroll | EN: Menu")
lines.append("")
lines.append('When guest says "muéstrame desayunos / show me breakfast / jugos / bebidas", call navigate_menu_section immediately so the page scrolls there, then briefly name what is in that section.')
lines.append("When guest names a specific item, call navigate_menu_section with that exact menu id to open/expand the product card.")

lines.append("")
lines.append("MENU (use exact id with open_cart_with_items):")
for item in MENU:
    price = "{:.2f}".format(item["cents"] / 100.0)
    about = (ABOUT.get(item["id"]) or ["", ""])[0]
    build_parts = BUILDS.get(item["id"]) or []
    parts = ", ".join(build_parts)
    bit = "- id={0} | group={1} | {2} | EN: {3} | ${4}".format(
        item["id"], item["group"], item["name"], item["en"], price
    )
    if about:
        bit += " | build: " + about
    if parts:
        bit += " | parts: " + parts
    if item.get("extra"):
        paid = [k for k in PAID_EXTRAS if k not in build_parts]
        free = [k for k in FREE_EXTRAS if k not in build_parts]
        if paid:
            bit += " | paid_extras=" + ",".join(paid) + " +2.50"
        else:
            bit += " | paid_extras=none"
        if free:
            bit += " | free_extras=" + ",".join(free) + " (no charge)"
    lines.append(bit)

lines += [
    "",
    "JUGOS (fresh juices, group=jugos): Extra fruit +$3. Use MENU $ for each jugo id.",
    "Ids: jugo-pina, jugo-sandia, jugo-maracuya, jugo-mango, jugo-naranja, jugo-nz.",
    "BEBIDAS (bottled drinks, group=bebidas): bot-manzana, bot-guayaba, bot-cranberry, coco, malta-gr, malta-pe, agua, soda, botella-gr, botella-pe, jarritos, gatorade, monster, redbull, perrier.",
    "If asked about jugos or bebidas, answer from this list. Do not say you do not know when the item is listed.",
    "",
    "PRICE SYNC: When caja changes prices, this KB is rebuilt. Dynamic variable live_prices may also list current id=$ amounts during a call — trust live_prices if present.",
]
if price_over:
    lines.append("Active caja overrides: " + ", ".join("{0}=${1:.2f}".format(k, v / 100.0) for k, v in sorted(price_over.items())[:60]))

out = root / "assets" / "snack-kb.txt"
text = "\n".join(lines) + "\n"
out.write_text(text, encoding="utf-8")
print(out, "bytes", out.stat().st_size, "items", len(MENU), "lines", len(lines))
