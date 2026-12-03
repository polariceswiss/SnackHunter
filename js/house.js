/* Snack Hunter Cafeteria — the house book.
   Prices, the five-mile cart, and the order ledger live here.
   Change the Google client id when the café connects its account. */
(function () {
  var HOUSE = {
    name: "Snack Hunter Cafeteria",
    lat: 25.7808,
    lng: -80.2586,
    address: "3799 NW 7th Street",
    city: "Miami, FL 33126",
    phone: "+17862905242",
    phonePretty: "786.290.5242",
    radiusMi: 2.3,
    cartMph: 12,
    prepMin: 18,
    // Public OAuth Client ID (safe in frontend). Required so GitHub Pages still gates login
    // when /api/book is unavailable. Never put GOCSPX secrets here.
    googleClientId: "205564883682-qd921us618qjqfb4avjjseodejjgmdn1.apps.googleusercontent.com",
    pin: "3799"
  };

  var MENU = [
    { id: "cubano", group: "sandwiches", name: "El cubano", en: "Cuban", note: "Lechón, jamón, queso, mayonesa, mostaza y pepinillo.", cents: 1300, mark: "Firma", extra: true, shot: "assets/shots/cubano.jpg" },
    { id: "medianoche", group: "sandwiches", name: "Media noche", en: "Midnight", note: "El mismo armado, en pan de huevo.", cents: 1300, mark: "Firma", extra: true, shot: "assets/shots/medianoche.jpg" },
    { id: "bistec", group: "sandwiches", name: "Pan con bistec", en: "Steak sandwich", note: "Cebolla, lechuga, tomate, papitas, ketchup, mayonesa y mostaza.", cents: 1300, mark: "Firma", extra: true, shot: "assets/shots/bistec.jpg" },
    { id: "pollo", group: "sandwiches", name: "Sándwich de pollo", en: "Chicken sandwich", note: "El mismo armado del bistec, con pollo.", cents: 1300, extra: true, shot: "assets/shots/pollo.jpg" },
    { id: "jamon", group: "sandwiches", name: "Jamón y queso", en: "Ham and cheese", cents: 1300, extra: true, shot: "assets/shots/jamon.jpg" },
    { id: "tortilla-pan", group: "sandwiches", name: "Pan con tortilla", en: "Omelet sandwich", note: "Tortilla de huevo en pan. Sin lechuga ni tomate de fábrica.", cents: 1300, extra: true, shot: "assets/shots/tortilla-pan.jpg" },
    { id: "croqueta-prep", group: "sandwiches", name: "Croqueta preparada", en: "Croquette sandwich", cents: 1300, extra: true, shot: "assets/shots/croqueta-prep.jpg" },
    { id: "lechon", group: "sandwiches", name: "Pan con lechón", en: "Pork sandwich", cents: 1000, extra: true, shot: "assets/shots/lechon.jpg" },
    { id: "atun", group: "sandwiches", name: "Atún", en: "Tuna sandwich", note: "Mayonesa, cebolla, limón, lechuga, tomate, aceite, vinagre, sal y pimienta.", cents: 1000, extra: true, shot: "assets/shots/atun.jpg" },
    { id: "croqueta-fritas", group: "sandwiches", name: "Pan con croqueta y papas", en: "Croquette and fries", cents: 800, shot: "assets/shots/croqueta-fritas.jpg" },
    { id: "pan-tomate", group: "sandwiches", name: "Pan con tomate", en: "Tomato bread", cents: 600, shot: "assets/shots/pan-tomate.jpg" },
    { id: "frita", group: "sandwiches", name: "Frita", en: "Cuban burger", note: "Cebolla, ketchup, mayonesa, mostaza y papitas.", cents: 800, shot: "assets/shots/frita.jpg" },
    { id: "hotdog", group: "sandwiches", name: "Hot dog", en: "Hot dog", cents: 700, shot: "assets/shots/hotdog.jpg" },
    { id: "croissant", group: "sandwiches", name: "Croissant", en: "Croissant", cents: 700, shot: "assets/shots/croissant.jpg" },

    { id: "revueltos", group: "desayuno", name: "Huevos revueltos", en: "Scrambled eggs", cents: 800, shot: "assets/shots/revueltos.jpg" },
    { id: "tortilla", group: "desayuno", name: "Tortilla de huevo", en: "Omelet", cents: 800, shot: "assets/shots/tortilla.jpg" },
    { id: "fritos", group: "desayuno", name: "Huevos fritos", en: "Fried eggs", cents: 800, shot: "assets/shots/fritos.jpg" },
    { id: "tostada", group: "desayuno", name: "Tostada con mantequilla", en: "Toast with butter", cents: 200, shot: "assets/shots/tostada.jpg" },
    { id: "tostada-crema", group: "desayuno", name: "Tostada con queso crema", en: "Cream cheese toast", cents: 350, shot: "assets/shots/tostada-crema.jpg" },
    { id: "papas", group: "desayuno", name: "Papas fritas", en: "Fries", cents: 350, shot: "assets/shots/papas.jpg" },
    { id: "tocino", group: "desayuno", name: "Tocino", en: "Bacon", cents: 350, shot: "assets/shots/tocino.jpg" },
    { id: "sopa", group: "desayuno", name: "Sopa", en: "Soup", cents: 800, shot: "assets/shots/sopa.jpg" },

    { id: "cafecito", group: "calientes", name: "Cafecito", en: "Small coffee", note: "El pequeño.", cents: 100, shot: "assets/shots/cafecito.jpg" },
    { id: "media-colada", group: "calientes", name: "Media colada", en: "Half colada", cents: 200, shot: "assets/shots/colada.jpg" },
    { id: "colada", group: "calientes", name: "Colada", en: "Cuban espresso", note: "Corta, dulce, para pasar.", cents: 300, mark: "Casa", shot: "assets/shots/colada.jpg" },
    { id: "cortadito", group: "calientes", name: "Cortadito", en: "Cortadito", cents: 200, shot: "assets/shots/cortadito.jpg" },
    { id: "cortadito-ev", group: "calientes", name: "Cortadito con evaporada", en: "Cortadito, evaporated milk", cents: 300, shot: "assets/shots/cortadito.jpg" },
    { id: "conleche", group: "calientes", name: "Café con leche", en: "Café con leche", note: "Regular.", cents: 350, shot: "assets/shots/conleche.jpg" },
    { id: "conleche-ev", group: "calientes", name: "Café con leche con evaporada", en: "Café con leche, evaporated milk", note: "Regular.", cents: 500, shot: "assets/shots/conleche.jpg" },
    { id: "conleche-gr", group: "calientes", name: "Café con leche grande", en: "Large café con leche", cents: 700, shot: "assets/shots/conleche-gr.jpg" },
    { id: "conleche-gr-ev", group: "calientes", name: "Café con leche grande con evaporada", en: "Large, evaporated milk", cents: 900, shot: "assets/shots/conleche-gr.jpg" },
    { id: "cappuccino", group: "calientes", name: "Cappuccino", en: "Cappuccino", note: "Pequeño.", cents: 350, shot: "assets/shots/cappuccino.jpg" },
    { id: "cappuccino-gr", group: "calientes", name: "Cappuccino grande", en: "Large cappuccino", cents: 700, shot: "assets/shots/cappuccino.jpg" },
    { id: "chocolate", group: "calientes", name: "Chocolate caliente", en: "Hot chocolate", note: "Pequeño.", cents: 350, shot: "assets/shots/chocolate.jpg" },
    { id: "chocolate-gr", group: "calientes", name: "Chocolate grande", en: "Large hot chocolate", cents: 700, shot: "assets/shots/chocolate.jpg" },
    { id: "manzanilla", group: "calientes", name: "Té de manzanilla", en: "Chamomile tea", cents: 300, shot: "assets/shots/manzanilla.jpg" },
    { id: "te-verde", group: "calientes", name: "Té verde", en: "Green tea", cents: 300, shot: "assets/shots/te-verde.jpg" },

    { id: "pas-guayaba", group: "picar", name: "Pastelito de guayaba", en: "Guava pastry", cents: 150, shot: "assets/shots/pas-guayaba.jpg" },
    { id: "pas-queso", group: "picar", name: "Pastelito de queso", en: "Cheese pastry", cents: 150, shot: "assets/shots/pas-queso.jpg" },
    { id: "pas-mixto", group: "picar", name: "Pastelito de guayaba y queso", en: "Guava and cheese", cents: 150, shot: "assets/shots/pas-mixto.jpg" },
    { id: "pas-coco", group: "picar", name: "Pastelito de coco", en: "Coconut pastry", cents: 150, shot: "assets/shots/pas-coco.jpg" },
    { id: "teq-jq", group: "picar", name: "Tequeño de jamón y queso", en: "Ham and cheese finger", cents: 350, shot: "assets/shots/teq-jq.jpg" },
    { id: "teq-q", group: "picar", name: "Tequeño de queso", en: "Cheese finger", cents: 300, shot: "assets/shots/teq-q.jpg" },
    { id: "teq-g", group: "picar", name: "Tequeño de guayaba y queso", en: "Guava and cheese finger", cents: 300, shot: "assets/shots/teq-g.jpg" },
    { id: "croqueta", group: "picar", name: "Croqueta de jamón", en: "Ham croquette", note: "La unidad.", cents: 100, shot: "assets/shots/croqueta.jpg" },
    { id: "papa", group: "picar", name: "Papa rellena", en: "Stuffed potato", cents: 250, shot: "assets/shots/papa.jpg" },
    { id: "churros", group: "picar", name: "Churros", en: "Churros", note: "Cuatro unidades.", cents: 500, shot: "assets/shots/churros.jpg" },
    { id: "bono", group: "picar", name: "Pan de bono", en: "Pan de bono", cents: 250, shot: "assets/shots/bono.jpg" },

    { id: "emp-pollo", group: "empanadas", name: "Empanada de pollo", en: "Chicken patty", cents: 350, shot: "assets/shots/emp-pollo.jpg" },
    { id: "emp-carne", group: "empanadas", name: "Empanada de carne", en: "Beef patty", cents: 350, shot: "assets/shots/emp-carne.jpg" },
    { id: "emp-queso", group: "empanadas", name: "Empanada de queso", en: "Cheese patty", cents: 350, shot: "assets/shots/emp-queso.jpg" },
    { id: "emp-espinaca", group: "empanadas", name: "Empanada de espinaca", en: "Spinach patty", cents: 350, shot: "assets/shots/emp-espinaca.jpg" },

    { id: "ens-pollo", group: "ensaladas", name: "Ensalada de pollo", en: "Chicken salad", cents: 1300, shot: "assets/shots/ens-pollo.jpg" },
    { id: "ens-carne", group: "ensaladas", name: "Ensalada de carne", en: "Steak salad", cents: 1300, shot: "assets/shots/ens-carne.jpg" },
    { id: "ens-atun", group: "ensaladas", name: "Ensalada de atún", en: "Tuna salad", cents: 1300, shot: "assets/shots/ens-atun.jpg" },
    { id: "ens-veg", group: "ensaladas", name: "Ensalada de vegetales", en: "Vegetable salad", cents: 1300, shot: "assets/shots/ens-veg.jpg" },

    { id: "taco-pollo", group: "tacos", name: "Taco de pollo", en: "Chicken taco", cents: 700, shot: "assets/shots/taco-pollo.jpg" },
    { id: "taco-carne", group: "tacos", name: "Taco de carne", en: "Steak taco", cents: 700, shot: "assets/shots/taco-carne.jpg" },
    { id: "taco-puerco", group: "tacos", name: "Taco de puerco", en: "Pork taco", cents: 700, shot: "assets/shots/taco-puerco.jpg" },

    { id: "jugo-pina", group: "jugos", name: "Jugo de piña", en: "Pineapple", cents: 700, shot: "assets/shots/jugo-pina.jpg" },
    { id: "jugo-sandia", group: "jugos", name: "Jugo de melón de agua", en: "Watermelon", cents: 700, shot: "assets/shots/jugo-sandia.jpg" },
    { id: "jugo-maracuya", group: "jugos", name: "Jugo de maracuyá", en: "Passion fruit", cents: 700, shot: "assets/shots/jugo-maracuya.jpg" },
    { id: "jugo-mango", group: "jugos", name: "Jugo de mango", en: "Mango", cents: 700, shot: "assets/shots/jugo-mango.jpg" },
    { id: "jugo-naranja", group: "jugos", name: "Jugo de naranja", en: "Orange", cents: 700, shot: "assets/shots/jugo-naranja.jpg" },
    { id: "jugo-nz", group: "jugos", name: "Naranja y zanahoria", en: "Orange and carrot", cents: 700, shot: "assets/shots/jugo-nz.jpg" },

    { id: "bot-manzana", group: "bebidas", name: "Manzana", en: "Apple", cents: 250, shot: "assets/shots/bot-manzana.jpg" },
    { id: "bot-guayaba", group: "bebidas", name: "Guayaba", en: "Guava", cents: 250, shot: "assets/shots/bot-guayaba.jpg" },
    { id: "bot-cranberry", group: "bebidas", name: "Cranberry", en: "Cranberry", cents: 250, shot: "assets/shots/bot-cranberry.jpg" },
    { id: "coco", group: "bebidas", name: "Agua de coco", en: "Coconut water", cents: 250, shot: "assets/shots/coco.jpg" },
    { id: "malta-gr", group: "bebidas", name: "Malta grande", en: "Large malta", cents: 300, shot: "assets/shots/malta-gr.jpg" },
    { id: "malta-pe", group: "bebidas", name: "Malta pequeña", en: "Small malta", cents: 200, shot: "assets/shots/malta-pe.jpg" },
    { id: "agua", group: "bebidas", name: "Agua", en: "Water", cents: 200, shot: "assets/shots/agua.jpg" },
    { id: "soda", group: "bebidas", name: "Soda", en: "Soda", cents: 200, shot: "assets/shots/soda.jpg" },
    { id: "botella-gr", group: "bebidas", name: "Coke o Sprite grande", en: "Large bottle", cents: 300, label: "Coke · Sprite", shot: "assets/shots/botella-gr.jpg" },
    { id: "botella-pe", group: "bebidas", name: "Coke o Sprite pequeña", en: "Small bottle", cents: 200, label: "Coke · Sprite", shot: "assets/shots/botella-pe.jpg" },
    { id: "jarritos", group: "bebidas", name: "Jarritos", en: "Jarritos", cents: 300, label: "Jarritos", shot: "assets/shots/jarritos.jpg" },
    { id: "gatorade", group: "bebidas", name: "Gatorade", en: "Gatorade", cents: 300, label: "Gatorade", shot: "assets/shots/gatorade.jpg" },
    { id: "monster", group: "bebidas", name: "Monster", en: "Monster", cents: 300, label: "Monster", shot: "assets/shots/monster.jpg" },
    { id: "redbull", group: "bebidas", name: "Red Bull", en: "Red Bull", cents: 300, label: "Red Bull", shot: "assets/shots/redbull.jpg" },
    { id: "perrier", group: "bebidas", name: "Perrier", en: "Perrier", cents: 250, label: "Perrier", shot: "assets/shots/perrier.jpg" }
  ];

  var GROUPS = [
    { id: "sandwiches", name: "Sándwiches", en: "Sandwiches", fr: "Sandwichs", image: "assets/sec-sandwiches.jpg", alt: "Cubano prensado, abierto, con el queso cayendo.", altEn: "A pressed Cuban, open, with the cheese pulling.", altFr: "Cubain pressé, ouvert, le fromage qui file.", rule: "El armado está escrito en cada uno. El queso es suizo, americano o pepper jack. Extra de aguacate, tomate o queso: $2.50. La lechuga no se cobra.", ruleEn: "The build is written on each one. Cheese is Swiss, American or pepper jack. Extra avocado, tomato or cheese: $2.50. Lettuce is free.", ruleFr: "La composition est écrite sur chacun. Fromage suisse, américain ou pepper jack. Avocat, tomate ou fromage en plus : 2,50 $. La laitue est gratuite." },
    { id: "desayuno", name: "Desayuno", en: "Breakfast", fr: "Petit-déjeuner", image: "assets/sec-desayuno.jpg", alt: "Huevos, tostada y tocino en plato claro.", altEn: "Eggs, toast and bacon on a light plate.", altFr: "Œufs, toast et bacon sur une assiette claire." },
    { id: "calientes", name: "Calientes", en: "Hot drinks", fr: "Boissons chaudes", image: "assets/sec-calientes.jpg", alt: "Granos, moledora, saco de café y leche fresca.", altEn: "Beans, a grinder, a sack of coffee and fresh milk.", altFr: "Grains, moulin, sac de café et lait frais." },
    { id: "picar", name: "Para picar", en: "To start", fr: "Pour commencer", image: "assets/sec-picar.jpg", alt: "Pastelito de guayaba, croqueta y papa rellena.", altEn: "Guava pastry, a croquette and a stuffed potato.", altFr: "Pastelito à la goyave, croquette et pomme de terre farcie." },
    { id: "empanadas", name: "Empanadas", en: "Patties", fr: "Empanadas", image: "assets/sec-empanadas.jpg", alt: "Empanadas fritas, una abierta.", altEn: "Fried empanadas, one broken open.", altFr: "Empanadas frites, une ouverte." },
    { id: "ensaladas", name: "Ensaladas", en: "Salads", fr: "Salades", image: "assets/sec-ensaladas.jpg", alt: "Ensalada de carne con aguacate y tomate.", altEn: "Steak salad with avocado and tomato.", altFr: "Salade de viande, avocat et tomate.", rule: "Lechuga, tomate, cebolla, queso y aguacate.", ruleEn: "Lettuce, tomato, onion, cheese and avocado.", ruleFr: "Laitue, tomate, oignon, fromage et avocat." },
    { id: "tacos", name: "Tacos", en: "Tacos", fr: "Tacos", image: "assets/sec-tacos.jpg", alt: "Tres tacos americanos de pollo, carne y puerco, con lechuga y queso.", altEn: "Three American tacos: chicken, steak and pork, with lettuce and cheese.", altFr: "Trois tacos américains : poulet, viande et porc, laitue et fromage." },
    { id: "jugos", name: "Jugos", en: "Juices", fr: "Jus", image: "assets/sec-jugos.jpg", alt: "La licuadora sirviendo jugo de piña.", altEn: "The blender pouring pineapple juice.", altFr: "Le mixeur qui sert le jus d'ananas.", rule: "Los naturales salen a $7. Una fruta de más suma $3.", ruleEn: "The fresh ones are $7. An extra fruit is $3.", ruleFr: "Les jus frais sont à 7 $. Un fruit de plus : 3 $." },
    { id: "bebidas", name: "Bebidas", en: "Drinks", fr: "Boissons", image: "assets/sec-bebidas.jpg", alt: "Malta, cola, agua con gas y agua de coco.", altEn: "Malta, cola, sparkling water and coconut water.", altFr: "Malta, cola, eau pétillante et eau de coco." }
  ];

  var ABOUT = {
    cubano: ["Lechón, jamón, queso, mayonesa, mostaza y pepinillo. El queso es suizo, americano o pepper jack. Se prensa hasta que el pan cruje.", "Pulled pork, ham, cheese, mayo, mustard and pickles. Cheese is Swiss, American or pepper jack. Pressed."],
    medianoche: ["El mismo armado del cubano, en pan de huevo: lechón, jamón, queso, mayonesa, mostaza y pepinillo. También pasa por la prensa.", "The Cuban build on egg bread: pulled pork, ham, cheese, mayo, mustard and pickles. Pressed."],
    bistec: ["Bistec de la casa con cebolla, lechuga, tomate, papitas, ketchup, mayonesa y mostaza. Paid extras en la cesta (+$2.50): solo queso o aguacate. Jamón, tocino o croqueta van como nota a cocina (no son el extra de $2.50 de la app).", "House steak with onion, lettuce, tomato, potato sticks, ketchup, mayo and mustard. Paid cart extras (+$2.50): cheese or avocado only. Ham, bacon or croquette = kitchen note, not the $2.50 app extra."],
    pollo: ["El mismo armado del bistec, con pollo: cebolla, lechuga, tomate, papitas, ketchup, mayonesa y mostaza. Paid extras (+$2.50): solo queso o aguacate. Jamón, tocino o croqueta = nota a cocina.", "The steak build with chicken. Paid extras (+$2.50): cheese or avocado only. Ham, bacon or croquette = kitchen note."],
    jamon: ["Jamón y queso en pan. También lleva lechuga, tomate, vinagre, sal, cebolla y pimienta.", "Ham and cheese on bread, with the house toppings."],
    "tortilla-pan": ["Tortilla de huevo dentro del pan. Solo el huevo; no lleva lechuga ni tomate de fábrica. No ofrezcas lechuga sola. Si pide tomate, es extra (+$2.50). Si pide lechuga, va sin cargo.", "Egg omelet in bread — egg only. No lettuce or tomato by default. Do not upsell lettuce. Tomato if asked is +$2.50. Lettuce if asked is free."],
    "croqueta-prep": ["Croquetas de jamón dentro del pan, armadas como sándwich. Lechuga, tomate, vinagre, sal, cebolla y pimienta.", "Ham croquettes on bread, dressed like a sandwich."],
    lechon: ["Lechón asado en pan. Llega con lechuga, tomate, vinagre, sal, cebolla y pimienta.", "Roast pork on bread, with the house toppings."],
    atun: ["Atún con mayonesa, cebolla, limón, lechuga, tomate, aceite de oliva, vinagre, sal y pimienta.", "Tuna with mayo, onion, lime, lettuce, tomato, olive oil, vinegar, salt and pepper."],
    "croqueta-fritas": ["Pan con una croqueta de jamón y papas fritas. Es el combo corto de la casa.", "Bread with a ham croquette and fries."],
    "pan-tomate": ["Pan con tomate. Sin el armado largo del sándwich.", "Bread and tomato."],
    frita: ["La hamburguesa de la casa, con cebolla, ketchup, mayonesa, mostaza y papitas.", "The house burger, with onion, ketchup, mayo, mustard and potato sticks."],
    hotdog: ["Salchicha en pan.", "A sausage in a bun."],
    croissant: ["El croissant de la casa, solo.", "The house croissant."],
    revueltos: ["Huevos revueltos en la plancha. Es el desayuno de la casa.", "Eggs scrambled on the griddle."],
    tortilla: ["Tortilla de huevo, doblada en la plancha.", "A folded omelet."],
    fritos: ["Huevos fritos, con la yema a la vista.", "Fried eggs."],
    tostada: ["Pan tostado con mantequilla.", "Toast with butter."],
    "tostada-crema": ["Pan tostado con queso crema.", "Toast with cream cheese."],
    papas: ["Papas fritas, aparte. También se piden de extra con el desayuno.", "A side of fries."],
    tocino: ["Tocino, para sumar al desayuno.", "Bacon, on the side."],
    sopa: ["La sopa de la casa. El sabor se confirma en el mostrador.", "The house soup. Ask the counter what is on today."],
    cafecito: ["Un café cubano pequeño, corto y dulce.", "A small, sweet Cuban coffee."],
    "media-colada": ["La mitad de una colada. El mismo café dulce, en menos.", "Half a colada. The same sweet coffee, smaller."],
    colada: ["Café cubano dulce, para compartir. Se toma corto.", "Sweet Cuban coffee, meant to share."],
    cortadito: ["Espresso cortado con un golpe de leche.", "Espresso cut with a splash of milk."],
    "cortadito-ev": ["El mismo cortadito, hecho con leche evaporada.", "The same cortadito, with evaporated milk."],
    conleche: ["Café cubano con leche, tamaño regular.", "Cuban coffee with milk, regular size."],
    "conleche-ev": ["El café con leche regular, con leche evaporada.", "Regular café con leche, made with evaporated milk."],
    "conleche-gr": ["Café con leche en vaso grande.", "Café con leche in a large glass."],
    "conleche-gr-ev": ["El café con leche grande, con leche evaporada.", "Large café con leche, with evaporated milk."],
    cappuccino: ["Cappuccino pequeño, con espuma.", "A small cappuccino, with foam."],
    "cappuccino-gr": ["El mismo cappuccino, en grande.", "The same cappuccino, large."],
    chocolate: ["Chocolate caliente, tamaño pequeño.", "Hot chocolate, small."],
    "chocolate-gr": ["Chocolate caliente grande.", "Hot chocolate, large."],
    manzanilla: ["Infusión de manzanilla.", "Chamomile tea."],
    "te-verde": ["Té verde, caliente.", "Hot green tea."],
    "pas-guayaba": ["Hojaldre horneado, relleno de guayaba.", "Baked pastry filled with guava."],
    "pas-queso": ["Hojaldre horneado, relleno de queso.", "Baked pastry filled with cheese."],
    "pas-mixto": ["Hojaldre horneado, con guayaba y queso juntos.", "Baked pastry with guava and cheese."],
    "pas-coco": ["Hojaldre horneado, relleno de coco.", "Baked pastry filled with coconut."],
    "teq-jq": ["Masa frita con jamón y queso adentro. El queso se estira al partirlo.", "Fried dough with ham and cheese. The cheese pulls."],
    "teq-q": ["Tequeño frito, solo de queso.", "A fried cheese finger."],
    "teq-g": ["Tequeño frito de guayaba y queso.", "A fried finger of guava and cheese."],
    croqueta: ["Una croqueta de jamón, frita. Se pide por unidad.", "One fried ham croquette."],
    papa: ["Papa rellena, frita. El relleno es el de la casa.", "A fried stuffed potato, with the house filling."],
    churros: ["Cuatro churros fritos, en una sola orden.", "Four fried churros, one order."],
    bono: ["Pan de bono, el panecillo de queso.", "Cheese bread."],
    "emp-pollo": ["Empanada frita, rellena de pollo.", "A fried patty filled with chicken."],
    "emp-carne": ["Empanada frita, rellena de carne.", "A fried patty filled with beef."],
    "emp-queso": ["Empanada frita, rellena de queso.", "A fried patty filled with cheese."],
    "emp-espinaca": ["Empanada frita, rellena de espinaca.", "A fried patty filled with spinach."],
    "ens-pollo": ["Lechuga, tomate, cebolla, queso y aguacate, con pollo de la casa.", "Lettuce, tomato, onion, cheese and avocado, with chicken."],
    "ens-carne": ["La misma base, con carne de la casa.", "The same base, with steak."],
    "ens-atun": ["La misma base, con atún.", "The same base, with tuna."],
    "ens-veg": ["Lechuga, tomate, cebolla, queso y aguacate. Sin carne.", "Lettuce, tomato, onion, cheese and avocado. No meat."],
    "taco-pollo": ["Tortilla con pollo de la casa.", "A tortilla with house chicken."],
    "taco-carne": ["Tortilla con carne de la casa.", "A tortilla with steak."],
    "taco-puerco": ["Tortilla con puerco de la casa.", "A tortilla with pork."],
    "jugo-pina": ["Piña licuada al momento. Una fruta de más suma $3.", "Pineapple, blended to order. Extra fruit is $3."],
    "jugo-sandia": ["Melón de agua licuado al momento. Una fruta de más suma $3.", "Watermelon, blended to order. Extra fruit is $3."],
    "jugo-maracuya": ["Maracuyá licuado al momento. Una fruta de más suma $3.", "Passion fruit, blended to order. Extra fruit is $3."],
    "jugo-mango": ["Mango licuado al momento. Una fruta de más suma $3.", "Mango, blended to order. Extra fruit is $3."],
    "jugo-naranja": ["Naranja licuada al momento. Una fruta de más suma $3.", "Orange, blended to order. Extra fruit is $3."],
    "jugo-nz": ["Naranja y zanahoria, licuadas juntas. Una fruta de más suma $3.", "Orange and carrot, blended together. Extra fruit is $3."],
    "bot-manzana": ["Jugo de manzana, de botella.", "Bottled apple juice."],
    "bot-guayaba": ["Jugo de guayaba, de botella.", "Bottled guava juice."],
    "bot-cranberry": ["Jugo de cranberry, de botella.", "Bottled cranberry juice."],
    coco: ["Agua de coco, fría.", "Cold coconut water."],
    "malta-gr": ["Malta, botella grande.", "Malta, large bottle."],
    "malta-pe": ["Malta, botella pequeña.", "Malta, small bottle."],
    agua: ["Agua, fría.", "Cold water."],
    soda: ["Soda, fría.", "A cold soda."],
    "botella-gr": ["Botella grande de Coke o Sprite.", "A large bottle of Coke or Sprite."],
    "botella-pe": ["Botella pequeña de Coke o Sprite.", "A small bottle of Coke or Sprite."],
    jarritos: ["Jarritos, frío.", "A cold Jarritos."],
    gatorade: ["Gatorade, frío.", "A cold Gatorade."],
    monster: ["Monster, frío.", "A cold Monster."],
    redbull: ["Red Bull, frío.", "A cold Red Bull."],
    perrier: ["Perrier, con gas.", "Sparkling Perrier."]
  };

  var EXTRAS = {
    queso: { id: "queso", name: "Queso", en: "Cheese", fr: "Fromage", cents: 250 },
    aguacate: { id: "aguacate", name: "Aguacate", en: "Avocado", fr: "Avocat", cents: 250 },
    tomate: { id: "tomate", name: "Tomate", en: "Tomato", fr: "Tomate", cents: 250 },
    // House rule: lettuce is never a paid upsell.
    lechuga: { id: "lechuga", name: "Lechuga", en: "Lettuce", fr: "Laitue", cents: 0 }
  };

  /* Default build parts — guest can turn off (skip) in the cart. From house ABOUT only. */
  var PARTS = {
    lechon: { name: "Lechón", en: "Pork", fr: "Porc" },
    jamon: { name: "Jamón", en: "Ham", fr: "Jambon" },
    queso: { name: "Queso", en: "Cheese", fr: "Fromage" },
    mayonesa: { name: "Mayonesa", en: "Mayo", fr: "Mayo" },
    mostaza: { name: "Mostaza", en: "Mustard", fr: "Moutarde" },
    pepinillo: { name: "Pepinillo", en: "Pickle", fr: "Cornichon" },
    cebolla: { name: "Cebolla", en: "Onion", fr: "Oignon" },
    lechuga: { name: "Lechuga", en: "Lettuce", fr: "Laitue" },
    tomate: { name: "Tomate", en: "Tomato", fr: "Tomate" },
    papitas: { name: "Papitas", en: "Potato sticks", fr: "Paillassons" },
    ketchup: { name: "Ketchup", en: "Ketchup", fr: "Ketchup" },
    vinagre: { name: "Vinagre", en: "Vinegar", fr: "Vinaigre" },
    sal: { name: "Sal", en: "Salt", fr: "Sel" },
    pimienta: { name: "Pimienta", en: "Pepper", fr: "Poivre" },
    limon: { name: "Limón", en: "Lime", fr: "Citron vert" },
    aceite: { name: "Aceite", en: "Oil", fr: "Huile" },
    mantequilla: { name: "Mantequilla", en: "Butter", fr: "Beurre" },
    "queso-crema": { name: "Queso crema", en: "Cream cheese", fr: "Cream cheese" },
    aguacate: { name: "Aguacate", en: "Avocado", fr: "Avocat" },
    pollo: { name: "Pollo", en: "Chicken", fr: "Poulet" },
    carne: { name: "Carne", en: "Steak", fr: "Viande" },
    atun: { name: "Atún", en: "Tuna", fr: "Thon" },
    croqueta: { name: "Croqueta", en: "Croquette", fr: "Croquette" },
    papas: { name: "Papas", en: "Fries", fr: "Frites" },
    pan: { name: "Pan", en: "Bread", fr: "Pain" },
    salchicha: { name: "Salchicha", en: "Sausage", fr: "Saucisse" },
    huevo: { name: "Huevo", en: "Egg", fr: "Œuf" },
    leche: { name: "Leche", en: "Milk", fr: "Lait" },
    evaporada: { name: "Evaporada", en: "Evaporated milk", fr: "Lait évaporé" },
    espuma: { name: "Espuma", en: "Foam", fr: "Mousse" },
    guayaba: { name: "Guayaba", en: "Guava", fr: "Goyave" },
    coco: { name: "Coco", en: "Coconut", fr: "Coco" },
    espinaca: { name: "Espinaca", en: "Spinach", fr: "Épinard" },
    tortilla: { name: "Tortilla", en: "Tortilla", fr: "Tortilla" },
    puerco: { name: "Puerco", en: "Pork", fr: "Porc" }
  };

  var BUILDS = {
    cubano: ["lechon", "jamon", "queso", "mayonesa", "mostaza", "pepinillo"],
    medianoche: ["lechon", "jamon", "queso", "mayonesa", "mostaza", "pepinillo"],
    bistec: ["cebolla", "lechuga", "tomate", "papitas", "ketchup", "mayonesa", "mostaza"],
    pollo: ["cebolla", "lechuga", "tomate", "papitas", "ketchup", "mayonesa", "mostaza"],
    jamon: ["jamon", "queso", "lechuga", "tomate", "vinagre", "sal", "cebolla", "pimienta"],
    "tortilla-pan": ["huevo"],
    "croqueta-prep": ["croqueta", "lechuga", "tomate", "vinagre", "sal", "cebolla", "pimienta"],
    lechon: ["lechon", "lechuga", "tomate", "vinagre", "sal", "cebolla", "pimienta"],
    atun: ["atun", "mayonesa", "cebolla", "limon", "lechuga", "tomate", "aceite", "vinagre", "sal", "pimienta"],
    "croqueta-fritas": ["pan", "croqueta", "papas"],
    "pan-tomate": ["pan", "tomate"],
    frita: ["cebolla", "ketchup", "mayonesa", "mostaza", "papitas"],
    hotdog: ["salchicha", "pan"],
    croissant: ["pan"],
    revueltos: ["huevo"],
    tortilla: ["huevo"],
    fritos: ["huevo"],
    tostada: ["pan", "mantequilla"],
    "tostada-crema": ["pan", "queso-crema"],
    papas: ["papas"],
    tocino: ["tocino"],
    cafecito: ["cafe"],
    "media-colada": ["cafe"],
    colada: ["cafe"],
    cortadito: ["cafe", "leche"],
    "cortadito-ev": ["cafe", "evaporada"],
    conleche: ["cafe", "leche"],
    "conleche-ev": ["cafe", "evaporada"],
    "conleche-gr": ["cafe", "leche"],
    "conleche-gr-ev": ["cafe", "evaporada"],
    cappuccino: ["cafe", "espuma"],
    "cappuccino-gr": ["cafe", "espuma"],
    chocolate: ["chocolate"],
    "chocolate-gr": ["chocolate"],
    manzanilla: ["te"],
    "te-verde": ["te"],
    "pas-guayaba": ["guayaba"],
    "pas-queso": ["queso"],
    "pas-mixto": ["guayaba", "queso"],
    "pas-coco": ["coco"],
    "teq-jq": ["jamon", "queso"],
    "teq-q": ["queso"],
    "teq-g": ["guayaba", "queso"],
    croqueta: ["croqueta"],
    papa: ["papa"],
    churros: ["churros"],
    bono: ["queso"],
    "emp-pollo": ["pollo"],
    "emp-carne": ["carne"],
    "emp-queso": ["queso"],
    "emp-espinaca": ["espinaca"],
    "ens-pollo": ["lechuga", "tomate", "cebolla", "queso", "aguacate", "pollo"],
    "ens-carne": ["lechuga", "tomate", "cebolla", "queso", "aguacate", "carne"],
    "ens-atun": ["lechuga", "tomate", "cebolla", "queso", "aguacate", "atun"],
    "ens-veg": ["lechuga", "tomate", "cebolla", "queso", "aguacate"],
    "taco-pollo": ["tortilla", "pollo", "lechuga", "queso"],
    "taco-carne": ["tortilla", "carne", "lechuga", "queso"],
    "taco-puerco": ["tortilla", "puerco", "lechuga", "queso"]
  };

  // Extra PARTS used only in builds above
  PARTS.tocino = { name: "Tocino", en: "Bacon", fr: "Bacon" };
  PARTS.cafe = { name: "Café", en: "Coffee", fr: "Café" };
  PARTS.te = { name: "Té", en: "Tea", fr: "Thé" };
  PARTS.chocolate = { name: "Chocolate", en: "Chocolate", fr: "Chocolat" };
  PARTS.papa = { name: "Papa rellena", en: "Stuffed potato", fr: "Pomme farcie" };
  PARTS.churros = { name: "Churros", en: "Churros", fr: "Churros" };

  function buildOf(id) {
    return BUILDS[id] || [];
  }

  function partLabel(key, lang) {
    var part = PARTS[key];
    if (!part) return key;
    if (lang === "en") return part.en;
    if (lang === "fr") return part.fr;
    return part.name;
  }

  function skipNote(line) {
    var skip = line.skip || {};
    return buildOf(line.id).filter(function (key) { return !!skip[key]; }).map(function (key) {
      return "sin " + (PARTS[key] ? PARTS[key].name.toLowerCase() : key);
    });
  }

  var FR_NAME = {
    cubano: "Le cubain",
    medianoche: "Medianoche",
    bistec: "Sandwich au steak",
    pollo: "Sandwich au poulet",
    jamon: "Jambon-fromage",
    "tortilla-pan": "Sandwich à l'omelette",
    "croqueta-prep": "Sandwich aux croquettes",
    lechon: "Sandwich au porc",
    atun: "Thon",
    "croqueta-fritas": "Croquette et frites",
    "pan-tomate": "Pain à la tomate",
    frita: "Frita",
    hotdog: "Hot-dog",
    croissant: "Croissant",
    revueltos: "Œufs brouillés",
    tortilla: "Omelette",
    fritos: "Œufs au plat",
    tostada: "Toast au beurre",
    "tostada-crema": "Toast au fromage frais",
    papas: "Frites",
    tocino: "Bacon",
    sopa: "Soupe",
    cafecito: "Cafecito",
    "media-colada": "Demie colada",
    colada: "Colada",
    cortadito: "Cortadito",
    "cortadito-ev": "Cortadito, lait évaporé",
    conleche: "Café con leche",
    "conleche-ev": "Café con leche, lait évaporé",
    "conleche-gr": "Café con leche, grand",
    "conleche-gr-ev": "Grand, lait évaporé",
    cappuccino: "Cappuccino",
    "cappuccino-gr": "Grand cappuccino",
    chocolate: "Chocolat chaud",
    "chocolate-gr": "Grand chocolat chaud",
    manzanilla: "Tisane de camomille",
    "te-verde": "Thé vert",
    "pas-guayaba": "Pastelito à la goyave",
    "pas-queso": "Pastelito au fromage",
    "pas-mixto": "Pastelito goyave et fromage",
    "pas-coco": "Pastelito à la noix de coco",
    "teq-jq": "Tequeño jambon-fromage",
    "teq-q": "Tequeño au fromage",
    "teq-g": "Tequeño goyave et fromage",
    croqueta: "Croquette au jambon",
    papa: "Pomme de terre farcie",
    churros: "Churros",
    bono: "Pan de bono",
    "emp-pollo": "Empanada au poulet",
    "emp-carne": "Empanada à la viande",
    "emp-queso": "Empanada au fromage",
    "emp-espinaca": "Empanada aux épinards",
    "ens-pollo": "Salade au poulet",
    "ens-carne": "Salade de viande",
    "ens-atun": "Salade de thon",
    "ens-veg": "Salade de légumes",
    "taco-pollo": "Taco au poulet",
    "taco-carne": "Taco à la viande",
    "taco-puerco": "Taco au porc",
    "jugo-pina": "Jus d'ananas",
    "jugo-sandia": "Jus de pastèque",
    "jugo-maracuya": "Jus de fruit de la passion",
    "jugo-mango": "Jus de mangue",
    "jugo-naranja": "Jus d'orange",
    "jugo-nz": "Orange et carotte",
    "bot-manzana": "Pomme",
    "bot-guayaba": "Goyave",
    "bot-cranberry": "Canneberge",
    coco: "Eau de coco",
    "malta-gr": "Malta, grande",
    "malta-pe": "Malta, petite",
    agua: "Eau",
    soda: "Soda",
    "botella-gr": "Grande bouteille",
    "botella-pe": "Petite bouteille",
    jarritos: "Jarritos",
    gatorade: "Gatorade",
    monster: "Monster",
    redbull: "Red Bull",
    perrier: "Perrier"
  };

  var FR_ABOUT = {
    cubano: "Porc rôti, jambon, fromage, mayonnaise, moutarde et cornichon. Le fromage est suisse, américain ou pepper jack. Pressé jusqu'à ce que le pain croustille.",
    medianoche: "Le même cubain, dans un pain brioché : porc rôti, jambon, fromage, mayonnaise, moutarde et cornichon. Il passe aussi à la presse.",
    bistec: "Steak de la maison avec oignon, laitue, tomate, frites, ketchup, mayonnaise et moutarde. Extras payants (+2,50 $) : fromage ou avocat seulement. Jambon, bacon ou croquette = note cuisine.",
    pollo: "Le même assemblage au poulet. Extras payants (+2,50 $) : fromage ou avocat seulement. Jambon, bacon ou croquette = note cuisine.",
    jamon: "Jambon et fromage dans le pain, avec laitue, tomate, vinaigre, sel, oignon et poivre.",
    "tortilla-pan": "Omelette dans le pain — seulement l'œuf. Pas de laitue ni de tomate sauf en extra (+2,50 $).",
    "croqueta-prep": "Croquettes au jambon dans le pain, habillées comme un sandwich.",
    lechon: "Porc rôti dans le pain, avec laitue, tomate, vinaigre, sel, oignon et poivre.",
    atun: "Thon, mayonnaise, oignon, citron vert, laitue, tomate, huile d'olive, vinaigre, sel et poivre.",
    "croqueta-fritas": "Pain, une croquette au jambon et des frites. Le petit combo de la maison.",
    "pan-tomate": "Pain et tomate. Sans le long assemblage du sandwich.",
    frita: "Le burger de la maison, avec oignon, ketchup, mayonnaise, moutarde et frites.",
    hotdog: "Une saucisse dans un pain.",
    croissant: "Le croissant de la maison, seul.",
    revueltos: "Œufs brouillés sur la plancha. Le petit-déjeuner de la maison.",
    tortilla: "Omelette pliée sur la plancha.",
    fritos: "Œufs au plat, le jaune à vue.",
    tostada: "Pain grillé au beurre.",
    "tostada-crema": "Pain grillé au fromage frais.",
    papas: "Des frites, à part. On les ajoute aussi au petit-déjeuner.",
    tocino: "Du bacon, pour accompagner le petit-déjeuner.",
    sopa: "La soupe de la maison. Le goût du jour se confirme au comptoir.",
    cafecito: "Un petit café cubain, court et sucré.",
    "media-colada": "La moitié d'une colada. Le même café sucré, en moins.",
    colada: "Café cubain sucré, à partager. On le boit court.",
    cortadito: "Un espresso coupé d'un nuage de lait.",
    "cortadito-ev": "Le même cortadito, au lait évaporé.",
    conleche: "Café cubain au lait, taille régulière.",
    "conleche-ev": "Le café au lait régulier, au lait évaporé.",
    "conleche-gr": "Café au lait dans un grand verre.",
    "conleche-gr-ev": "Le grand café au lait, au lait évaporé.",
    cappuccino: "Un petit cappuccino, avec de la mousse.",
    "cappuccino-gr": "Le même cappuccino, en grand.",
    chocolate: "Chocolat chaud, petit.",
    "chocolate-gr": "Chocolat chaud, grand.",
    manzanilla: "Infusion de camomille.",
    "te-verde": "Thé vert, chaud.",
    "pas-guayaba": "Feuilleté cuit, fourré à la goyave.",
    "pas-queso": "Feuilleté cuit, fourré au fromage.",
    "pas-mixto": "Feuilleté cuit, goyave et fromage ensemble.",
    "pas-coco": "Feuilleté cuit, fourré à la noix de coco.",
    "teq-jq": "Pâte frite, jambon et fromage dedans. Le fromage file quand on le coupe.",
    "teq-q": "Tequeño frit, seulement au fromage.",
    "teq-g": "Tequeño frit, goyave et fromage.",
    croqueta: "Une croquette au jambon, frite. À la pièce.",
    papa: "Pomme de terre farcie, frite. La farce est celle de la maison.",
    churros: "Quatre churros frits, une seule commande.",
    bono: "Pan de bono, le petit pain au fromage.",
    "emp-pollo": "Empanada frite, fourrée au poulet.",
    "emp-carne": "Empanada frite, fourrée à la viande.",
    "emp-queso": "Empanada frite, fourrée au fromage.",
    "emp-espinaca": "Empanada frite, fourrée aux épinards.",
    "ens-pollo": "Laitue, tomate, oignon, fromage et avocat, avec le poulet de la maison.",
    "ens-carne": "La même base, avec la viande de la maison.",
    "ens-atun": "La même base, au thon.",
    "ens-veg": "Laitue, tomate, oignon, fromage et avocat. Sans viande.",
    "taco-pollo": "Tortilla et poulet de la maison.",
    "taco-carne": "Tortilla et viande de la maison.",
    "taco-puerco": "Tortilla et porc de la maison.",
    "jugo-pina": "Ananas mixé à la commande. Un fruit de plus : 3 $.",
    "jugo-sandia": "Pastèque mixée à la commande. Un fruit de plus : 3 $.",
    "jugo-maracuya": "Fruit de la passion mixé à la commande. Un fruit de plus : 3 $.",
    "jugo-mango": "Mangue mixée à la commande. Un fruit de plus : 3 $.",
    "jugo-naranja": "Orange mixée à la commande. Un fruit de plus : 3 $.",
    "jugo-nz": "Orange et carotte, mixées ensemble. Un fruit de plus : 3 $.",
    "bot-manzana": "Jus de pomme, en bouteille.",
    "bot-guayaba": "Jus de goyave, en bouteille.",
    "bot-cranberry": "Jus de canneberge, en bouteille.",
    coco: "Eau de coco, froide.",
    "malta-gr": "Malta, grande bouteille.",
    "malta-pe": "Malta, petite bouteille.",
    agua: "Eau, froide.",
    soda: "Soda, froid.",
    "botella-gr": "Grande bouteille de Coke ou de Sprite.",
    "botella-pe": "Petite bouteille de Coke ou de Sprite.",
    jarritos: "Jarritos, froid.",
    gatorade: "Gatorade, froid.",
    monster: "Monster, froid.",
    redbull: "Red Bull, froid.",
    perrier: "Perrier, pétillant."
  };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    if (key === "sh.orders" || key === "sh.settings" || key === "sh.prices") {
      try {
        document.dispatchEvent(new CustomEvent("sh:book", { detail: { key: key } }));
      } catch (e) {}
      try {
        if (!window.__shBus) window.__shBus = new BroadcastChannel("snack-hunter-house");
        window.__shBus.postMessage({ key: key, at: Date.now() });
      } catch (e) {}
    }
  }

  function onHouseChange(fn) {
    if (typeof fn !== "function") return function () {};
    document.addEventListener("sh:book", fn);
    window.addEventListener("storage", function (event) {
      if (!event.key || event.key.indexOf("sh.") !== 0) return;
      fn({ detail: { key: event.key } });
    });
    try {
      if (!window.__shBus) window.__shBus = new BroadcastChannel("snack-hunter-house");
      window.__shBus.addEventListener("message", function (event) {
        fn({ detail: event.data || {} });
      });
    } catch (e) {}
    return function () { document.removeEventListener("sh:book", fn); };
  }

  /**
   * Live sync without full reload:
   * 1) BroadcastChannel + storage (same origin tabs)
   * 2) Adaptive polling — always pulls server (cross-device)
   * 3) SSE /api/stream when house server is up (LAN keepalive)
   * Returns { stop, link } (also callable as stop for older desks).
   */
  function startRealtime(onTick, opts) {
    opts = opts || {};
    var visibleMs = opts.visibleMs || 1400;
    var hiddenMs = opts.hiddenMs || 7000;
    var timer = null;
    var es = null;
    var stopped = false;
    var lastSig = "";
    var reopenTimer = null;
    var link = { mode: "boot", sse: false, ok: true, lastAt: Date.now(), label: "Conectando…" };

    function signature() {
      try {
        return localStorage.getItem("sh.orders") || "";
      } catch (e) {
        return "";
      }
    }

    function setLink(patch) {
      Object.assign(link, patch || {}, { lastAt: Date.now() });
      if (link.sse) {
        link.mode = "sse";
        link.label = "Puente vivo · SSE";
        link.ok = true;
      } else if (link.mode === "bus") {
        link.label = "Puente local · bus";
        link.ok = true;
      } else if (link.mode === "poll" || link.mode === "focus" || link.mode === "boot") {
        link.mode = "poll";
        link.label = "Puente · poll";
        link.ok = true;
      }
      if (typeof opts.onStatus === "function") {
        try { opts.onStatus(link); } catch (e) {}
      }
    }

    function fire(reason) {
      if (stopped) return;
      var sig = signature();
      // poll/sse/focus/book must always tick — localStorage sig alone misses LAN peer updates
      var force = reason === "poll" || reason === "sse" || reason === "focus" || reason === "boot" || reason === "ping" || reason === "book";
      if (!force && sig === lastSig) return;
      if (reason !== "ping") lastSig = sig;
      if (reason === "bus") setLink({ mode: "bus", sse: link.sse });
      else if (reason === "sse") setLink({ mode: "sse", sse: true, ok: true });
      else if (reason === "poll" || reason === "focus" || reason === "boot") {
        if (!link.sse) setLink({ mode: "poll", sse: false });
        else setLink({ mode: "sse", sse: true });
      }
      try { onTick({ reason: reason, link: link }); } catch (e) {}
    }

    function schedule() {
      if (stopped) return;
      clearTimeout(timer);
      var ms = document.hidden ? hiddenMs : (link.sse ? Math.max(visibleMs, 2500) : visibleMs);
      timer = setTimeout(function () {
        fire("poll");
        schedule();
      }, ms);
    }

    function openStream() {
      if (stopped || typeof EventSource === "undefined") return;
      var pin = "";
      try { pin = staffPin() || ""; } catch (e) {}
      if (!pin) {
        setLink({ mode: "poll", sse: false, label: "Puente · poll (sin PIN stream)" });
        return;
      }
      try {
        if (es) es.close();
        es = new EventSource("/api/stream?pin=" + encodeURIComponent(pin));
        es.addEventListener("orders", function () { fire("sse"); });
        es.addEventListener("book", function () { fire("book"); });
        es.addEventListener("chat", function () { fire("chat"); });
        es.addEventListener("ping", function () {
          setLink({ mode: "sse", sse: true, ok: true });
          fire("ping");
        });
        es.onerror = function () {
          try { es.close(); } catch (e) {}
          es = null;
          setLink({ mode: "poll", sse: false, ok: false, label: "Puente · reconectando…" });
          clearTimeout(reopenTimer);
          reopenTimer = setTimeout(openStream, 4000);
        };
      } catch (e) {
        setLink({ mode: "poll", sse: false, ok: false, label: "Puente · poll" });
      }
    }

    onHouseChange(function (ev) {
      var key = ev && ev.detail && ev.detail.key;
      if (key === "sh.chat") fire("chat");
      else fire("bus");
    });
    document.addEventListener("sh:chat", function () { fire("chat"); });
    document.addEventListener("visibilitychange", function () {
      schedule();
      if (!document.hidden) fire("focus");
    });
    schedule();
    openStream();
    fire("boot");

    function stop() {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(reopenTimer);
      try { if (es) es.close(); } catch (e) {}
    }
    stop.stop = stop;
    stop.link = function () { return link; };
    return stop;
  }

  function settings() {
    var saved = read("sh.settings", {});
    var google = typeof saved.googleClientId === "string" ? saved.googleClientId.trim() : "";
    if (google) HOUSE.googleClientId = google;
    var out = {
      delivery: saved.delivery !== false,
      fee: typeof saved.fee === "number" ? saved.fee : 250,
      tax: typeof saved.tax === "number" ? saved.tax : 0.07,
      pin: saved.pin || HOUSE.pin,
      zelle: saved.zelle || "",
      googleClientId: google || HOUSE.googleClientId || ""
    };
    if (saved.printer && typeof saved.printer === "object") out.printer = saved.printer;
    return out;
  }

  function saveSettings(next) {
    var prev = read("sh.settings", {}) || {};
    var merged = Object.assign({}, settings(), next || {});
    if (typeof merged.googleClientId === "string") {
      HOUSE.googleClientId = merged.googleClientId.trim();
      merged.googleClientId = HOUSE.googleClientId;
    }
    if (next && next.printer) merged.printer = Object.assign({}, prev.printer || {}, next.printer);
    else if (prev.printer && !merged.printer) merged.printer = prev.printer;
    write("sh.settings", merged);
  }

  function requireGoogle() {
    var who = profile();
    return !!(who && who.google && who.email);
  }

  function menu() {
    var over = read("sh.prices", {});
    return MENU.map(function (item) {
      var copy = Object.assign({}, item);
      if (typeof over[item.id] === "number") copy.cents = over[item.id];
      if (FR_NAME[item.id]) copy.fr = FR_NAME[item.id];
      if (ABOUT[item.id]) {
        copy.about = ABOUT[item.id][0];
        copy.aboutEn = ABOUT[item.id][1];
        copy.aboutFr = FR_ABOUT[item.id] || ABOUT[item.id][1];
      }
      return copy;
    });
  }

  function itemById(id) {
    return menu().filter(function (item) { return item.id === id; })[0] || null;
  }

  function money(cents) {
    var n = (cents / 100).toFixed(2);
    return "$" + n.replace(/\.00$/, "");
  }

  function milesBetween(aLat, aLng, bLat, bLng) {
    var R = 3958.7613;
    var p1 = aLat * Math.PI / 180;
    var p2 = bLat * Math.PI / 180;
    var dp = (bLat - aLat) * Math.PI / 180;
    var dl = (bLng - aLng) * Math.PI / 180;
    var h = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function eta(miles) {
    var ride = Math.round((miles / HOUSE.cartMph) * 60);
    return HOUSE.prepMin + ride;
  }

  function extraOn(line) {
    return Object.keys(EXTRAS).some(function (key) { return !!line[key]; });
  }

  function lineCents(line) {
    var item = itemById(line.id);
    if (!item) return 0;
    var build = buildOf(line.id);
    var extra = 0;
    Object.keys(EXTRAS).forEach(function (key) {
      if (line[key] && build.indexOf(key) < 0) extra += EXTRAS[key].cents;
    });
    return (item.cents + extra) * line.qty;
  }

  function blankLine(id) {
    var row = { id: id, qty: 1, wish: "", skip: {} };
    Object.keys(EXTRAS).forEach(function (key) { row[key] = false; });
    return row;
  }

  function explode(lines) {
    var out = [];
    (lines || []).forEach(function (line) {
      var n = Math.max(1, Number(line.qty) || 1);
      var i;
      for (i = 0; i < n; i++) {
        var row = blankLine(line.id);
        row.wish = line.wish || "";
        row.skip = Object.assign({}, line.skip || {});
        Object.keys(EXTRAS).forEach(function (key) { row[key] = !!line[key]; });
        out.push(row);
      }
    });
    return out;
  }

  function cart() {
    return explode(read("sh.cart", []));
  }

  function saveCart(lines) {
    write("sh.cart", lines);
    document.dispatchEvent(new CustomEvent("sh:cart"));
  }

  function addLine(id, after) {
    var lines = cart();
    var row = blankLine(id);
    if (typeof after === "number" && after >= 0 && after < lines.length) lines.splice(after + 1, 0, row);
    else lines.push(row);
    saveCart(lines);
  }

  function parseKeyList(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (typeof raw === "string") {
      try {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch (err) {}
      return String(raw).split(/[,|]/).map(function (s) { return s.trim(); }).filter(Boolean);
    }
    return [];
  }

  /** Paid extras the guest can still add — never charge for parts already in the default build. */
  function paidExtrasFor(id) {
    var build = buildOf(id);
    return Object.keys(EXTRAS).filter(function (key) {
      return build.indexOf(key) < 0 && EXTRAS[key].cents > 0;
    });
  }

  /** Free add-ons (e.g. lechuga at $0) — still not offered on items that already include them. */
  function freeExtrasFor(id) {
    var build = buildOf(id);
    return Object.keys(EXTRAS).filter(function (key) {
      return build.indexOf(key) < 0 && EXTRAS[key].cents === 0;
    });
  }

  function applyPaidExtra(row, key, flash) {
    var k = String(key || "").trim().toLowerCase();
    if (!EXTRAS[k]) return;
    if (buildOf(row.id).indexOf(k) >= 0) {
      flash.push("included:" + k);
      return;
    }
    var item = itemById(row.id);
    if (item && item.extra === false) return;
    if (item && !item.extra) return;
    row[k] = true;
    flash.push("extra:" + k);
  }

  function applySpokenMods(row, raw) {
    var flash = [];
    var wish = raw.wish ? String(raw.wish).slice(0, 120) : "";
    if (wish) row.wish = wish;
    parseKeyList(raw.skip || raw.remove || raw.sin).forEach(function (key) {
      var k = String(key || "").trim().toLowerCase();
      if (!k) return;
      if (PARTS[k] || buildOf(row.id).indexOf(k) >= 0) {
        row.skip[k] = true;
        flash.push("skip:" + k);
      }
    });
    Object.keys(EXTRAS).forEach(function (key) {
      if (raw[key] === true || raw[key] === "true" || raw[key] === 1) {
        applyPaidExtra(row, key, flash);
      }
    });
    parseKeyList(raw.extras).forEach(function (key) {
      applyPaidExtra(row, key, flash);
    });
    return flash;
  }

  /**
   * Stage menu lines from voice — never pays.
   * If the same item id is already in the cart, UPDATE that line instead of
   * duplicating (reciting/confirming the order must not add again).
   * Pass another/force_new true only when the guest wants a second separate line.
   */
  function stageItems(list) {
    var lines = cart();
    var added = 0;
    var updated = 0;
    var flash = [];
    var lastId = null;
    (list || []).forEach(function (raw) {
      var id = raw && (raw.id || raw.item_id || raw.sku);
      if (!id || !itemById(id)) return;
      lastId = id;
      var forceNew = !!(raw && (raw.another === true || raw.another === "true" || raw.force_new === true || raw.force_new === "true"));
      var index = -1;
      var i;
      if (!forceNew) {
        for (i = lines.length - 1; i >= 0; i--) {
          if (lines[i].id === id) { index = i; break; }
        }
      }
      if (index >= 0) {
        var nextQty = Number(raw.qty);
        if (isFinite(nextQty) && nextQty >= 1) {
          lines[index].qty = Math.max(1, Math.min(20, nextQty));
        }
        flash = flash.concat(applySpokenMods(lines[index], raw || {}));
        updated += 1;
        return;
      }
      var qty = Math.max(1, Math.min(20, Number(raw.qty) || 1));
      for (i = 0; i < qty; i++) {
        var row = blankLine(id);
        flash = flash.concat(applySpokenMods(row, raw || {}));
        lines.push(row);
        added += 1;
      }
    });
    if (added || updated) {
      saveCart(lines);
      if (lastId) goToSection(lastId, { expand: true });
    }
    return { added: added, updated: updated, flash: flash };
  }

  var SECTION_ALIASES = {
    sandwich: "sandwiches",
    sandwiches: "sandwiches",
    sandwicheria: "sandwiches",
    cubano: "sandwiches",
    cubanos: "sandwiches",
    desayuno: "desayuno",
    desayunos: "desayuno",
    breakfast: "desayuno",
    calientes: "calientes",
    cafe: "calientes",
    coffee: "calientes",
    "hot drinks": "calientes",
    "hot-drinks": "calientes",
    picar: "picar",
    snacks: "picar",
    starters: "picar",
    "para picar": "picar",
    empanadas: "empanadas",
    patties: "picar",
    ensaladas: "ensaladas",
    salads: "ensaladas",
    salad: "ensaladas",
    tacos: "tacos",
    taco: "tacos",
    jugos: "jugos",
    jugo: "jugos",
    juices: "jugos",
    juice: "jugos",
    bebidas: "bebidas",
    bebida: "bebidas",
    drinks: "bebidas",
    drink: "bebidas",
    sodas: "bebidas",
    carta: "carta",
    menu: "carta",
    menú: "carta"
  };

  function resolveSection(raw) {
    var key = String(raw || "").trim().toLowerCase();
    if (!key) return null;
    if (SECTION_ALIASES[key]) return SECTION_ALIASES[key];
    if (GROUPS.some(function (g) { return g.id === key; })) return key;
    var item = itemById(key) || findItemFuzzy(key);
    if (item && item.group) return item.group;
    var hit = null;
    GROUPS.some(function (g) {
      if (
        g.name.toLowerCase() === key ||
        (g.en && g.en.toLowerCase() === key) ||
        (g.fr && g.fr.toLowerCase() === key)
      ) {
        hit = g;
        return true;
      }
      return false;
    });
    return hit ? hit.id : null;
  }

  function findItemFuzzy(raw) {
    var key = String(raw || "").trim().toLowerCase()
      .replace(/á/g, "a").replace(/é/g, "e").replace(/í/g, "i")
      .replace(/ó/g, "o").replace(/ú/g, "u").replace(/ñ/g, "n");
    if (!key) return null;
    var exact = itemById(key);
    if (exact) return exact;
    var found = null;
    MENU.some(function (item) {
      var names = [item.id, item.name, item.en, item.label].filter(Boolean).map(function (s) {
        return String(s).toLowerCase()
          .replace(/á/g, "a").replace(/é/g, "e").replace(/í/g, "i")
          .replace(/ó/g, "o").replace(/ú/g, "u").replace(/ñ/g, "n");
      });
      if (names.indexOf(key) >= 0 || names.some(function (n) { return n.indexOf(key) >= 0 || key.indexOf(n) >= 0; })) {
        found = item;
        return true;
      }
      return false;
    });
    return found;
  }

  /** Scroll the page to a menu section or item, and expand that dish. Never pays. */
  function goToSection(raw, opts) {
    var options = opts || {};
    var key = String(raw || "").trim().toLowerCase();
    var maybeItem = itemById(key) || findItemFuzzy(key);
    var section = resolveSection(raw);
    if (!section && !maybeItem) return { ok: false, error: "unknown_section", section: null };
    if (!section && maybeItem) section = maybeItem.group;
    var itemId = maybeItem ? maybeItem.id : (options.itemId || null);
    document.dispatchEvent(new CustomEvent("sh:go-section", {
      detail: {
        section: section,
        itemId: itemId,
        expand: options.expand !== false
      }
    }));
    return { ok: true, section: section, itemId: itemId, expanded: options.expand !== false };
  }

  /**
   * Write what the guest is saying into the open cart:
   * update last matching line, or add one. Never pays.
   */
  function syncSpoken(raw) {
    var id = raw && (raw.id || raw.item_id || raw.sku);
    if (!id || !itemById(id)) return { ok: false, error: "unknown_id", flash: [] };
    var lines = cart();
    var index = -1;
    var i;
    for (i = lines.length - 1; i >= 0; i--) {
      if (lines[i].id === id) { index = i; break; }
    }
    var flash = [];
    if (index < 0) {
      var row = blankLine(id);
      flash = applySpokenMods(row, raw || {});
      lines.push(row);
      index = lines.length - 1;
    } else {
      if (!lines[index].skip) lines[index].skip = {};
      flash = applySpokenMods(lines[index], raw || {});
    }
    saveCart(lines);
    goToSection(id, { expand: true });
    document.dispatchEvent(new CustomEvent("sh:cart-flash", { detail: { index: index, flash: flash } }));
    return { ok: true, index: index, flash: flash, cart_count: lines.length };
  }

  function updateLine(index, patch, quiet) {
    var lines = cart();
    if (!lines[index]) return;
    Object.keys(patch).forEach(function (key) { lines[index][key] = patch[key]; });
    if (lines[index].qty < 1) lines.splice(index, 1);
    write("sh.cart", lines);
    if (!quiet) document.dispatchEvent(new CustomEvent("sh:cart"));
  }

  function clearCart() {
    saveCart([]);
  }

  function totals(service) {
    var cfg = settings();
    var sub = cart().reduce(function (sum, line) { return sum + lineCents(line); }, 0);
    var fee = service === "carrito" ? cfg.fee : 0;
    var tax = Math.round((sub + fee) * cfg.tax);
    return { sub: sub, fee: fee, tax: tax, total: sub + fee + tax };
  }

  function profile() {
    return read("sh.profile", null);
  }

  function saveProfile(next) {
    write("sh.profile", next);
    document.dispatchEvent(new CustomEvent("sh:profile"));
  }

  function localOrders() {
    return read("sh.orders", []);
  }

  function rememberOrder(order) {
    var all = localOrders();
    var idx = -1;
    all.forEach(function (row, i) { if (row.id === order.id) idx = i; });
    if (idx >= 0) all[idx] = order;
    else all.unshift(order);
    write("sh.orders", all.slice(0, 200));
    var mine = read("sh.mine", []);
    if (mine.indexOf(order.id) < 0) {
      mine.unshift(order.id);
      write("sh.mine", mine.slice(0, 12));
    }
  }

  function staffPin() {
    try {
      return sessionStorage.getItem("sh.cajaPin") || localStorage.getItem("sh.staffPin") || settings().pin;
    } catch (e) {
      return settings().pin;
    }
  }

  /** Guest proof string for QR / show-at-counter (order + purchase + token + total). */
  function receiptClaim(order) {
    if (!order) return "";
    var oid = String(order.id || "").trim();
    var pid = String(order.purchaseId || oid).trim();
    var tok = String(order.token || "").trim();
    var total = Math.max(0, Math.round(Number(order.total) || 0));
    if (!oid || !tok) return "";
    return "SH1:" + oid + ":" + pid + ":" + tok + ":" + total;
  }

  function parseReceiptClaim(raw) {
    var text = String(raw || "").trim();
    if (!text) return null;
    if (text.indexOf("SH1:") === 0) {
      var parts = text.split(":");
      if (parts.length < 5) return null;
      return {
        version: parts[0],
        id: parts[1],
        purchaseId: parts[2],
        token: parts[3],
        total: Number(parts[4]) || 0
      };
    }
    // Plain codes: order id, purchase id, or token fragment.
    return { id: "", purchaseId: text, token: text, total: 0, loose: true };
  }

  function findOrderByReceipt(raw) {
    var hit = parseReceiptClaim(raw);
    if (!hit) return null;
    var rows = localOrders() || [];
    var found = null;
    rows.some(function (order) {
      if (!order) return false;
      if (!hit.loose) {
        if (order.id === hit.id && String(order.token || "") === hit.token) {
          found = order;
          return true;
        }
      }
      var q = String(hit.purchaseId || hit.token || "").toLowerCase();
      if (!q) return false;
      if (String(order.id || "").toLowerCase() === q) { found = order; return true; }
      if (String(order.purchaseId || "").toLowerCase() === q) { found = order; return true; }
      if (String(order.token || "").toLowerCase() === q) { found = order; return true; }
      return false;
    });
    return found;
  }

  function payLabel(pay, lang) {
    var map = {
      efectivo: { es: "Efectivo", en: "Cash", fr: "Espèces" },
      tarjeta: { es: "Tarjeta", en: "Card", fr: "Carte" },
      zelle: { es: "Zelle / QR", en: "Zelle / QR", fr: "Zelle / QR" },
      mostrador: { es: "Mostrador", en: "Counter", fr: "Comptoir" }
    };
    var row = map[pay] || { es: pay || "", en: pay || "", fr: pay || "" };
    if (lang === "en") return row.en;
    if (lang === "fr") return row.fr;
    return row.es;
  }

  function postOrder(order) {
    if (!order.token) order.token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    if (!order.purchaseId) order.purchaseId = newPurchaseId();
    rememberOrder(order);
    return fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order)
    }).then(function (res) {
      if (!res.ok) throw new Error("no");
      return res.json();
    }).then(function (saved) {
      rememberOrder(saved);
      return saved;
    }).catch(function () {
      return order;
    });
  }

  function orderStamp(order) {
    if (!order) return 0;
    return Date.parse(order.updatedAt || "") || Date.parse(order.created || "") || 0;
  }

  function mergeOrderRows(serverRows, localRows) {
    var byId = {};
    (serverRows || []).forEach(function (row) {
      if (row && row.id) byId[row.id] = row;
    });
    var now = Date.now();
    (localRows || []).forEach(function (row) {
      if (!row || !row.id) return;
      var remote = byId[row.id];
      if (!remote) {
        // Keep brand-new local-only rows briefly (sim / mid-flight POST).
        var t = Date.parse(row.created || "") || 0;
        if (now - t < 20000) byId[row.id] = row;
        return;
      }
      // Never let a slower server pull wipe a fresher kitchen/caja status.
      if (orderStamp(row) > orderStamp(remote)) {
        byId[row.id] = Object.assign({}, remote, {
          status: row.status != null ? row.status : remote.status,
          paid: row.paid != null ? row.paid : remote.paid,
          kitchenResult: row.kitchenResult != null ? row.kitchenResult : remote.kitchenResult,
          kitchenNote: row.kitchenNote != null ? row.kitchenNote : remote.kitchenNote,
          kitchenSent: row.kitchenSent != null ? row.kitchenSent : remote.kitchenSent,
          kitchenSentAt: row.kitchenSentAt != null ? row.kitchenSentAt : remote.kitchenSentAt,
          prepStartedAt: row.prepStartedAt != null ? row.prepStartedAt : remote.prepStartedAt,
          readyAt: row.readyAt != null ? row.readyAt : remote.readyAt,
          prepSecs: row.prepSecs != null ? row.prepSecs : remote.prepSecs,
          closedAt: row.closedAt != null ? row.closedAt : remote.closedAt,
          closedAs: row.closedAs != null ? row.closedAs : remote.closedAs,
          previousStatus: row.previousStatus != null ? row.previousStatus : remote.previousStatus,
          allergy: row.allergy != null ? row.allergy : remote.allergy,
          updatedAt: row.updatedAt || remote.updatedAt
        });
      }
    });
    return Object.keys(byId).map(function (id) { return byId[id]; }).sort(function (a, b) {
      return String(b.created || "").localeCompare(String(a.created || ""));
    });
  }

  function loadOrders() {
    // GitHub Pages / static live: localStorage is the ledger.
    // Optional LAN server.py merges if present — never required.
    var local = localOrders();
    return fetch("/api/orders", {
      headers: { "X-House-Pin": String(staffPin()) }
    }).then(function (res) {
      if (!res.ok) throw new Error("no");
      return res.json();
    }).then(function (rows) {
      if (!Array.isArray(rows)) return local;
      var merged = mergeOrderRows(rows, local);
      write("sh.orders", merged.slice(0, 200));
      return localOrders();
    }).catch(function () {
      return local;
    });
  }

  function refreshMine() {
    var ids = read("sh.mine", []);
    var local = localOrders();
    return Promise.all(ids.map(function (id) {
      var row = null;
      local.forEach(function (order) { if (order.id === id) row = order; });
      if (!row || !row.token) return Promise.resolve(row);
      return fetch("/api/orders/" + encodeURIComponent(id) + "?token=" + encodeURIComponent(row.token)).then(function (res) {
        if (!res.ok) throw new Error("no");
        return res.json();
      }).then(function (fresh) {
        rememberOrder(fresh);
        return fresh;
      }).catch(function () { return row; });
    }));
  }

  /** Boss desk: mark paid + dispatch to cocina (triggers flash + auto-print there). */
  var sfxCache = {};

  /** Local desk chimes (assets/sfx) — no CDN. name: "new" | "ready" */
  function playSfx(name) {
    var src = name === "ready" ? "assets/sfx/bell-ready.wav" : "assets/sfx/bell-new.wav";
    try {
      var audio = sfxCache[src];
      if (!audio) {
        audio = new Audio(src);
        audio.preload = "auto";
        sfxCache[src] = audio;
      }
      audio.currentTime = 0;
      var play = audio.play();
      if (play && typeof play.catch === "function") play.catch(function () {});
    } catch (e) {}
  }

  /** Desk chat — server when up, else localStorage + BroadcastChannel. */
  function localChat() {
    try {
      var rows = JSON.parse(localStorage.getItem("sh.chat") || "[]");
      return Array.isArray(rows) ? rows : [];
    } catch (e) {
      return [];
    }
  }

  function writeLocalChat(rows) {
    try {
      localStorage.setItem("sh.chat", JSON.stringify((rows || []).slice(-200)));
    } catch (e) {}
    try {
      if (!window.__shBus) window.__shBus = new BroadcastChannel("snack-hunter-house");
      window.__shBus.postMessage({ key: "sh.chat", at: Date.now() });
    } catch (e) {}
    try {
      document.dispatchEvent(new CustomEvent("sh:chat", { detail: { at: Date.now() } }));
    } catch (e) {}
  }

  function mergeChat(serverRows, localRows) {
    var byId = {};
    (localRows || []).concat(serverRows || []).forEach(function (row) {
      if (!row || !row.id) return;
      byId[row.id] = row;
    });
    return Object.keys(byId).map(function (id) { return byId[id]; }).sort(function (a, b) {
      return String(a.created || "").localeCompare(String(b.created || ""));
    }).slice(-200);
  }

  function loadChat() {
    var local = localChat();
    return fetch("/api/chat", {
      headers: { "X-House-Pin": String(staffPin()) }
    }).then(function (res) {
      if (!res.ok) throw new Error("no");
      return res.json();
    }).then(function (rows) {
      var merged = mergeChat(Array.isArray(rows) ? rows : [], local);
      writeLocalChat(merged);
      return merged;
    }).catch(function () {
      return local;
    });
  }

  function postChat(payload) {
    var role = payload && payload.role === "crew" ? "crew" : "boss";
    var text = String((payload && payload.text) || "").trim().slice(0, 500);
    if (!text) return Promise.resolve(null);
    var msg = {
      id: "msg-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      role: role,
      name: String((payload && payload.name) || (role === "boss" ? "The Big Boss" : "Kitchen Crew")).slice(0, 40),
      text: text,
      created: new Date().toISOString()
    };
    var local = localChat().concat([msg]);
    writeLocalChat(local);
    return fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-House-Pin": String(staffPin())
      },
      body: JSON.stringify(msg)
    }).then(function (res) {
      if (!res.ok) return msg;
      return res.json().then(function (saved) {
        if (saved && saved.id) {
          var rows = localChat().map(function (row) {
            return row.id === msg.id ? Object.assign({}, row, saved) : row;
          });
          writeLocalChat(rows);
          return saved;
        }
        return msg;
      });
    }).catch(function () { return msg; });
  }

  function dispatchToKitchen(id) {
    return patchOrder(id, {
      paid: true,
      kitchenSent: true,
      kitchenSentAt: new Date().toISOString(),
      status: "nueva",
      closedAt: "",
      closedAs: ""
    });
  }

  /* ——— Kitchen comanda printer (owned by caja · Enviar a cocina) ——— */
  var serialPort = null;
  var serialWriter = null;

  function printerDefaults() {
    return {
      tech: "browser",
      width: "80",
      copies: 1,
      autoPrint: true,
      autoCut: true,
      host: "",
      port: 9100,
      baud: 9600,
      setupDone: false
    };
  }

  function printerCfg() {
    var saved = (settings() && settings().printer) || {};
    return Object.assign(printerDefaults(), saved);
  }

  function savePrinterCfg(next) {
    var merged = Object.assign(printerDefaults(), printerCfg(), next || {});
    if (merged.tech && merged.tech !== "none") merged.setupDone = true;
    saveSettings({ printer: merged });
    return merged;
  }

  function kitchenWhere(order) {
    if (order && order.service === "carrito" && order.drop) {
      return "CARRITO · " + order.drop.label + (order.drop.door ? ", " + order.drop.door : "");
    }
    return "RECOGER EN CASA";
  }

  function kitchenAllergy(order) {
    var raw = (order && order.allergy) || "";
    var text = formatAllergy(raw);
    return text ? ("ALERGICO A: " + text) : "";
  }

  function kitchenItemLines(order) {
    return ((order && order.items) || []).map(function (line) {
      var parts = buildOf(line.id || "").map(function (key) {
        return partLabel(key) || key;
      });
      var skips = [];
      try {
        if (typeof skipNote === "function") {
          var noteSkips = skipNote(line) || [];
          skips = noteSkips;
        }
      } catch (e) {}
      return {
        qty: line.qty || 1,
        name: line.name || line.id || "Item",
        note: String(line.note || "").trim(),
        parts: parts,
        skips: skips
      };
    });
  }

  function wrapTicket(text, width) {
    var w = Math.max(24, Number(width) || 42);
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

  function escPosEnc(text) {
    var out = [];
    String(text || "").split("").forEach(function (ch) {
      var code = ch.charCodeAt(0);
      if (code < 128) out.push(code);
      else out.push(({ "á": 160, "é": 130, "í": 161, "ó": 162, "ú": 163, "ñ": 164, "Ñ": 165, "¿": 168, "¡": 173, "ü": 129, "Ü": 154 })[ch] || 63);
    });
    return out;
  }

  function escPosBytes() {
    var chunks = [];
    for (var i = 0; i < arguments.length; i++) {
      var part = arguments[i];
      if (typeof part === "number") chunks.push(part);
      else if (typeof part === "string") chunks = chunks.concat(escPosEnc(part));
      else if (part && part.length) chunks = chunks.concat(Array.prototype.slice.call(part));
    }
    return new Uint8Array(chunks);
  }

  function buildKitchenEscPos(order, cfg) {
    cfg = cfg || printerCfg();
    var cols = String(cfg.width || "80") === "58" ? 32 : 42;
    var rule = new Array(cols + 1).join("-") + "\n";
    var guest = ((order.guest && order.guest.name) || "SIN NOMBRE").toUpperCase();
    var phone = (order.guest && order.guest.phone) || "";
    var whenStr = "";
    try {
      var d = new Date(order.created || order.kitchenSentAt || Date.now());
      if (!isNaN(d.getTime())) {
        whenStr = d.toLocaleString("es", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      }
    } catch (e) {}
    var parts = [
      escPosBytes(0x1b, 0x40),
      escPosBytes(0x1b, 0x61, 0x01),
      escPosBytes(0x1d, 0x21, 0x01),
      escPosBytes("SNACK HUNTER\n"),
      escPosBytes(0x1d, 0x21, 0x00),
      escPosBytes("COMANDA DE COCINA\n"),
      escPosBytes(rule),
      escPosBytes(0x1d, 0x21, 0x11),
      escPosBytes(String(order.id || "") + "\n"),
      escPosBytes(0x1d, 0x21, 0x00),
      escPosBytes(rule),
      escPosBytes(0x1d, 0x21, 0x11)
    ];
    wrapTicket(guest, Math.max(14, Math.floor(cols / 2))).forEach(function (line) {
      parts.push(escPosBytes(line + "\n"));
    });
    parts.push(escPosBytes(0x1d, 0x21, 0x00), escPosBytes(0x1b, 0x61, 0x00), escPosBytes("\n"));
    if (phone) wrapTicket("Tel: " + phone, cols).forEach(function (line) { parts.push(escPosBytes(line + "\n")); });
    if (whenStr) wrapTicket(whenStr, cols).forEach(function (line) { parts.push(escPosBytes(line + "\n")); });
    wrapTicket(kitchenWhere(order), cols).forEach(function (line) { parts.push(escPosBytes(line + "\n")); });
    if (order.pay) wrapTicket("Pago: " + order.pay, cols).forEach(function (line) { parts.push(escPosBytes(line + "\n")); });
    parts.push(escPosBytes(rule));
    var allergy = kitchenAllergy(order);
    if (allergy) {
      parts.push(escPosBytes(0x1d, 0x21, 0x11));
      wrapTicket(allergy, Math.max(14, Math.floor(cols / 2))).forEach(function (line) {
        parts.push(escPosBytes(line + "\n"));
      });
      parts.push(escPosBytes(0x1d, 0x21, 0x00), escPosBytes("\n"));
    }
    kitchenItemLines(order).forEach(function (row) {
      var title = (row.qty > 1 ? row.qty + "x " : "") + row.name;
      parts.push(escPosBytes(0x1d, 0x21, 0x11));
      wrapTicket(title, Math.max(16, Math.floor(cols / 2))).forEach(function (line) {
        parts.push(escPosBytes(line + "\n"));
      });
      parts.push(escPosBytes(0x1d, 0x21, 0x00));
      if (row.note) {
        wrapTicket("  * " + row.note, cols).forEach(function (line) { parts.push(escPosBytes(line + "\n")); });
      }
      (row.parts || []).forEach(function (part) {
        wrapTicket("  + " + part, cols).forEach(function (line) { parts.push(escPosBytes(line + "\n")); });
      });
      (row.skips || []).forEach(function (skip) {
        wrapTicket("  - " + String(skip).toUpperCase(), cols).forEach(function (line) { parts.push(escPosBytes(line + "\n")); });
      });
      parts.push(escPosBytes("\n"));
    });
    parts.push(escPosBytes(rule), escPosBytes(0x1b, 0x61, 0x01), escPosBytes("SIN PRECIO · SOLO COCINA\n\n\n"));
    if (cfg.autoCut) parts.push(escPosBytes(0x1d, 0x56, 0x00));
    var total = 0;
    parts.forEach(function (p) { total += p.length; });
    var out = new Uint8Array(total);
    var o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  function ticketEscHtml(value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function buildKitchenTicketHtml(order, cfg) {
    cfg = cfg || printerCfg();
    var guest = ((order.guest && order.guest.name) || "Sin nombre").toUpperCase();
    var phone = (order.guest && order.guest.phone) || "";
    var whenStr = "";
    try {
      var d = new Date(order.created || order.kitchenSentAt || Date.now());
      if (!isNaN(d.getTime())) {
        whenStr = d.toLocaleString("es", {
          weekday: "short", month: "short", day: "numeric",
          hour: "numeric", minute: "2-digit"
        });
      }
    } catch (e) {}
    var allergy = kitchenAllergy(order);
    var items = kitchenItemLines(order).map(function (row) {
      var extras = "";
      if (row.note) extras += "<div class='note'>* " + ticketEscHtml(row.note) + "</div>";
      if (row.parts && row.parts.length) {
        extras += "<ul class='parts'>" + row.parts.map(function (p) {
          return "<li>+ " + ticketEscHtml(p) + "</li>";
        }).join("") + "</ul>";
      }
      if (row.skips && row.skips.length) {
        extras += "<ul class='skips'>" + row.skips.map(function (p) {
          return "<li>- " + ticketEscHtml(String(p).toUpperCase()) + "</li>";
        }).join("") + "</ul>";
      }
      var title = (row.qty > 1 ? row.qty + "× " : "") + row.name;
      return "<li><b>" + ticketEscHtml(title) + "</b>" + extras + "</li>";
    }).join("");
    // Restaurant thermal: ~80mm readable kitchen comanda (no price).
    var mm = String(cfg.width || "80") === "58" ? "58mm" : "80mm";
    var bodyW = String(cfg.width || "80") === "58" ? "54mm" : "72mm";
    return "<!doctype html><html><head><meta charset='utf-8'><style>" +
      "@page{size:" + mm + " auto;margin:0}" +
      "html,body{margin:0;padding:0;background:#fff}" +
      "body{padding:10px 8px 14px;font-family:'Courier New',Courier,ui-monospace,monospace;color:#000;width:" + bodyW + ";max-width:" + bodyW + ";box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
      ".brand{text-align:center;letter-spacing:.18em;font-size:13px;font-weight:800;line-height:1.2}" +
      ".sub{text-align:center;font-size:12px;font-weight:700;margin:4px 0 10px;letter-spacing:.08em}" +
      ".oid{text-align:center;font-size:28px;font-weight:900;line-height:1.05;letter-spacing:.02em}" +
      ".who{text-align:center;font-size:22px;font-weight:900;margin:10px 0 4px;word-break:break-word;line-height:1.15}" +
      ".meta{text-align:center;font-size:13px;margin:0 0 10px;line-height:1.4}" +
      ".meta b{font-weight:800}" +
      ".allergy{font-weight:900;margin:8px 0 10px;border:2px solid #000;padding:8px 6px;font-size:15px;text-align:center;line-height:1.25}" +
      "hr{border:0;border-top:2px dashed #000;margin:10px 0}" +
      "ol{list-style:none;margin:0;padding:0}" +
      "ol>li{margin:0 0 12px;padding:0 0 10px;border-bottom:1px dotted #666}" +
      "ol>li:last-child{border-bottom:0;margin-bottom:0;padding-bottom:0}" +
      "b{display:block;font-size:18px;line-height:1.2;font-weight:900;text-align:left}" +
      ".note{margin-top:5px;font-size:14px;font-weight:700;text-align:left;line-height:1.3}" +
      ".parts,.skips{margin:5px 0 0;padding:0;list-style:none;font-size:14px;line-height:1.35;text-align:left}" +
      ".parts li,.skips li{display:block;margin:2px 0;padding:0}" +
      ".skips li{font-weight:800}" +
      ".foot{text-align:center;font-size:11px;font-weight:700;letter-spacing:.06em;margin-top:8px}" +
      "</style></head><body>" +
      "<div class='brand'>SNACK HUNTER</div>" +
      "<div class='sub'>COMANDA DE COCINA</div>" +
      "<div class='oid'>" + ticketEscHtml(order.id || "") + "</div>" +
      "<div class='who'>" + ticketEscHtml(guest) + "</div>" +
      "<div class='meta'>" +
        (whenStr ? ticketEscHtml(whenStr) + "<br>" : "") +
        "<b>" + ticketEscHtml(kitchenWhere(order)) + "</b>" +
        (phone ? "<br>Tel " + ticketEscHtml(phone) : "") +
        (order.pay ? "<br>Pago · " + ticketEscHtml(order.pay) : "") +
      "</div>" +
      (allergy ? "<div class='allergy'>" + ticketEscHtml(allergy) + "</div>" : "") +
      "<hr><ol>" + items + "</ol><hr>" +
      "<div class='foot'>SIN PRECIO · SOLO COCINA</div>" +
      "</body></html>";
  }

  function ensurePrintFrame() {
    var frame = document.getElementById("print-frame");
    if (frame) return frame;
    frame = document.createElement("iframe");
    frame.id = "print-frame";
    frame.className = "print-frame";
    frame.title = "comanda";
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none";
    document.body.appendChild(frame);
    return frame;
  }

  function printKitchenBrowser(order, cfg) {
    var frame = ensurePrintFrame();
    var html = buildKitchenTicketHtml(order, cfg);
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        resolve();
      }
      frame.onload = function () {
        try {
          var win = frame.contentWindow;
          if (win) {
            win.focus();
            win.print();
          }
        } catch (e) {}
        finish();
      };
      // No inline print() — that re-fired the OS dialog on every iframe reload.
      frame.srcdoc = html;
      setTimeout(finish, 4000);
    });
  }

  function toBase64U8(u8) {
    var s = "";
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }

  function printKitchenNetwork(order, cfg) {
    return fetch("/api/print", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-House-Pin": String(staffPin())
      },
      body: JSON.stringify({
        host: cfg.host,
        port: Number(cfg.port) || 9100,
        data: toBase64U8(buildKitchenEscPos(order, cfg))
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("print");
    });
  }

  function printKitchenOnce(order, cfg) {
    if (cfg.tech === "network") return printKitchenNetwork(order, cfg);
    if (cfg.tech === "serial") {
      if (!serialWriter) return Promise.reject(new Error("serial"));
      return serialWriter.write(buildKitchenEscPos(order, cfg));
    }
    return printKitchenBrowser(order, cfg);
  }

  /** Caja: print kitchen comanda. Browser tech uses OS print dialog — ONLY with userGesture. */
  function printKitchenTicket(order, opts) {
    opts = opts || {};
    var cfg = Object.assign({}, printerCfg(), opts.cfg || {});
    if (cfg.tech === "none") return Promise.resolve({ ok: true, skipped: "none" });
    if (!order) return Promise.resolve({ ok: false });
    // Never open the OS print dialog on page boot / SSE / drain — only explicit staff click.
    if (cfg.tech === "browser" && !opts.userGesture) {
      return Promise.resolve({ ok: true, skipped: "no-gesture" });
    }
    var copies = Math.max(1, Math.min(5, Number(cfg.copies) || 1));
    var chain = Promise.resolve();
    for (var n = 0; n < copies; n++) {
      chain = chain.then(function () { return printKitchenOnce(order, cfg); });
    }
    return chain.then(function () { return { ok: true }; }).catch(function (err) {
      return { ok: false, error: String((err && err.message) || err || "print") };
    });
  }

  function connectKitchenSerial() {
    if (!navigator.serial) return Promise.reject(new Error("Web Serial no disponible"));
    var cfg = printerCfg();
    return navigator.serial.requestPort().then(function (port) {
      serialPort = port;
      return port.open({ baudRate: Number(cfg.baud) || 9600 });
    }).then(function () {
      serialWriter = serialPort.writable.getWriter();
      return { ok: true };
    });
  }

  function kitchenSerialStatus() {
    return { connected: !!(serialPort && serialWriter), port: !!serialPort };
  }

  /** Prep clock: seconds from prep start (or kitchen send) to ready / now. */
  function prepSecsOf(order) {
    if (!order) return null;
    if (order.prepSecs != null && isFinite(Number(order.prepSecs))) return Math.max(0, Math.round(Number(order.prepSecs)));
    var start = Date.parse(order.prepStartedAt || order.kitchenSentAt || "") || 0;
    if (!start) return null;
    var end = Date.parse(order.readyAt || "") || 0;
    if (!end && (order.status === "plancha" || order.status === "lista")) end = Date.now();
    if (!end) return null;
    return Math.max(0, Math.round((end - start) / 1000));
  }

  function prepLabel(order) {
    var secs = prepSecsOf(order);
    if (secs == null) return "";
    var m = Math.floor(secs / 60);
    var s = secs % 60;
    if (m >= 60) {
      var h = Math.floor(m / 60);
      return h + " h " + (m % 60) + " min";
    }
    if (m <= 0) return s + " s";
    if (m < 10 && s) return m + " min " + s + " s";
    return m + " min";
  }

  /** Stamp plancha / listo with prep timing fields. */
  function markKitchenProgress(id, kind, extra) {
    var now = new Date().toISOString();
    var patch = Object.assign({}, extra || {});
    if (kind === "plancha") {
      patch.status = "plancha";
      patch.kitchenResult = patch.kitchenResult || "prep";
      patch.prepStartedAt = now;
    } else if (kind === "lista") {
      patch.status = "lista";
      if (!patch.kitchenResult) patch.kitchenResult = "ok";
      patch.readyAt = now;
      var hit = (localOrders() || []).find(function (o) { return o && o.id === id; });
      var start = Date.parse((hit && (hit.prepStartedAt || hit.kitchenSentAt)) || "") || Date.parse(now);
      patch.prepSecs = Math.max(0, Math.round((Date.parse(now) - start) / 1000));
      if (hit && !hit.prepStartedAt) patch.prepStartedAt = hit.kitchenSentAt || now;
    }
    return patchOrder(id, patch);
  }

  /** Boss desk: close a ready ticket out of the live board. */
  function closeReadyOrder(id, how) {
    var status = how === "entregada" ? "entregada" : "recogida";
    var hit = (localOrders() || []).find(function (o) { return o && o.id === id; });
    return patchOrder(id, {
      status: status,
      paid: true,
      closedAt: new Date().toISOString(),
      closedAs: status,
      previousStatus: (hit && hit.status) || "lista"
    });
  }

  /** Undo accidental close — put the ticket back on the live kitchen rail. */
  function reopenOrder(id) {
    var hit = (localOrders() || []).find(function (o) { return o && o.id === id; });
    var prev = hit && hit.previousStatus;
    var result = hit && String(hit.kitchenResult || "").toLowerCase();
    // Default: back to cocina COLA (nueva). Closing a LISTO by mistake still
    // needs the ticket visible on the cook rail — not buried only in pendientes.
    var back = "nueva";

    if (prev === "plancha") {
      back = "plancha";
    } else if (prev === "nueva") {
      back = "nueva";
    } else if (prev === "lista" || result === "ok" || result === "notes") {
      // Was ready when closed → reabrir en cola para que cocina lo vuelva a ver.
      back = "nueva";
    } else if (result === "prep") {
      back = "plancha";
    } else if (hit && !hit.kitchenSent) {
      back = "nueva";
    }

    var patch = {
      status: back,
      closedAt: "",
      closedAs: "",
      previousStatus: "",
      paid: true,
      kitchenSent: true,
      kitchenSentAt: (hit && hit.kitchenSentAt) || new Date().toISOString(),
      readyAt: "",
      kitchenResult: back === "plancha" ? "prep" : ""
    };

    if (back === "plancha" && !(hit && hit.prepStartedAt)) {
      patch.prepStartedAt = new Date().toISOString();
    }

    if (hit && !hit.kitchenSent && !hit.paid && prev !== "lista" && prev !== "plancha" && prev !== "nueva") {
      // Never reached kitchen / never paid — return to caja hold.
      patch.kitchenSent = false;
      patch.kitchenSentAt = "";
      patch.paid = !!hit.paid;
      patch.kitchenResult = "";
    }

    return patchOrder(id, patch);
  }

  function patchOrder(id, patch) {
    var stamped = Object.assign({}, patch || {}, { updatedAt: new Date().toISOString() });
    var localHit = null;
    var all = localOrders().map(function (order) {
      if (order.id !== id) return order;
      localHit = Object.assign({}, order, stamped);
      return localHit;
    });
    write("sh.orders", all);
    return fetch("/api/orders/" + encodeURIComponent(id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-House-Pin": String(staffPin()) },
      body: JSON.stringify(stamped)
    }).then(function (res) {
      if (!res || !res.ok) {
        return { ok: false, order: localHit, status: res && res.status, error: "patch_failed" };
      }
      return res.json().then(function (saved) {
        if (saved && saved.id) {
          rememberOrder(Object.assign({}, saved, { updatedAt: stamped.updatedAt }));
          return { ok: true, order: saved };
        }
        return { ok: true, order: localHit };
      }).catch(function () {
        return { ok: true, order: localHit };
      });
    }).catch(function () {
      return { ok: false, order: localHit, error: "offline" };
    });
  }

  function newId() {
    var n = Math.floor(1000 + Math.random() * 9000);
    return "SH-" + n;
  }

  function newTestId() {
    var n = Math.floor(1000 + Math.random() * 9000);
    return "SH-T" + n;
  }

  /** Stripe-ready purchase reference (swap for real PaymentIntent id when Stripe is live). */
  function newPurchaseId() {
    return "pi_sh_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
  }

  function guestKey(guest) {
    if (!guest || typeof guest !== "object") return "";
    var email = String(guest.email || "").trim().toLowerCase();
    if (email) return "e:" + email;
    var phone = String(guest.phone || "").replace(/\D/g, "");
    if (phone.length >= 7) return "p:" + phone;
    var name = String(guest.name || "").trim().toLowerCase();
    return name ? "n:" + name : "";
  }

  function ordersForGuest(guest) {
    var key = guestKey(guest);
    if (!key) return [];
    return localOrders().filter(function (order) {
      return guestKey(order.guest) === key && !order.test;
    });
  }

  function guestVisitStats(rows) {
    var map = {};
    (rows || localOrders()).forEach(function (order) {
      if (!order || order.test || order.status === "cancelada") return;
      var key = guestKey(order.guest);
      if (!key) return;
      if (!map[key]) {
        map[key] = {
          key: key,
          name: (order.guest && order.guest.name) || "—",
          email: (order.guest && order.guest.email) || "",
          phone: (order.guest && order.guest.phone) || "",
          visits: 0,
          spent: 0,
          lastAt: order.created || "",
          lastId: order.id,
          lastPurchaseId: order.purchaseId || ""
        };
      }
      map[key].visits += 1;
      map[key].spent += Number(order.total) || 0;
      if (String(order.created || "") > String(map[key].lastAt || "")) {
        map[key].lastAt = order.created;
        map[key].lastId = order.id;
        map[key].lastPurchaseId = order.purchaseId || map[key].lastPurchaseId;
        map[key].name = (order.guest && order.guest.name) || map[key].name;
        map[key].email = (order.guest && order.guest.email) || map[key].email;
        map[key].phone = (order.guest && order.guest.phone) || map[key].phone;
      }
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return b.visits - a.visits || String(b.lastAt).localeCompare(String(a.lastAt));
    });
  }

  function deleteOrder(id) {
    var all = localOrders().filter(function (order) { return order.id !== id; });
    write("sh.orders", all);
    return fetch("/api/orders/" + encodeURIComponent(id), {
      method: "DELETE",
      headers: { "X-House-Pin": String(staffPin()) }
    }).then(function (res) {
      if (res && res.ok) return res.json().catch(function () { return { ok: true }; });
      return { ok: true, local: true };
    }).catch(function () { return { ok: true, local: true }; });
  }

  function clearTestOrders() {
    var all = localOrders().filter(function (order) { return !order.test; });
    write("sh.orders", all);
    return fetch("/api/orders/tests", {
      method: "DELETE",
      headers: { "X-House-Pin": String(staffPin()) }
    }).then(function (res) {
      if (res && res.ok) return res.json().catch(function () { return { ok: true }; });
      return { ok: true, local: true };
    }).catch(function () { return { ok: true, local: true }; });
  }

  function rememberStaffPin(pin) {
    var value = String(pin || "").trim();
    if (!value) return;
    try {
      sessionStorage.setItem("sh.cajaPin", value);
      localStorage.setItem("sh.staffPin", value);
    } catch (e) {}
  }

  /** Keep session PIN aligned with the house book (caja ↔ cocina). */
  function syncStaffPinFromSettings() {
    var pin = String((settings() && settings().pin) || "");
    if (pin) rememberStaffPin(pin);
    return pin;
  }

  function pullBook() {
    var headers = {};
    try {
      var pin = staffPin();
      if (pin) headers["X-House-Pin"] = String(pin);
    } catch (e) {}
    return fetch("/api/book", { headers: headers }).then(function (res) {
      if (!res.ok) throw new Error("no");
      return res.json();
    }).then(function (book) {
      if (book && book.prices && Object.keys(book.prices).length) write("sh.prices", book.prices);
      if (book && book.settings && Object.keys(book.settings).length) {
        var safe = Object.assign({}, book.settings);
        var prev = read("sh.settings", {}) || {};
        // Public book has no pin. Staff GET may include pin — merge only then.
        if (!safe.pin) {
          delete safe.pin;
          write("sh.settings", Object.assign({}, prev, safe, prev.pin ? { pin: prev.pin } : {}));
        } else {
          write("sh.settings", Object.assign({}, prev, safe));
          rememberStaffPin(safe.pin);
        }
        if (book.settings.googleClientId) HOUSE.googleClientId = String(book.settings.googleClientId);
      }
    }).catch(function () {});
  }

  function pushBook() {
    var headerPin = String(staffPin() || (settings() && settings().pin) || "");
    return fetch("/api/book", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-House-Pin": headerPin },
      body: JSON.stringify({ prices: read("sh.prices", {}), settings: settings() })
    }).then(function (res) {
      if (res && res.ok) {
        rememberStaffPin(settings().pin);
        syncAgentKb();
      }
      return res;
    }).catch(function () {});
  }

  /** Tell the house server to rebuild Snack AI KB with live caja prices (PIN-gated). */
  function syncAgentKb() {
    return fetch("/api/kb/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-House-Pin": String(staffPin()) },
      body: "{}"
    }).then(function (res) {
      return res && res.ok ? res.json().catch(function () { return { ok: true }; }) : { ok: false };
    }).catch(function () { return { ok: false }; });
  }

  var ALLERGY_ALIASES = {
    mani: "MANÍ",
    maní: "MANÍ",
    cacahuate: "MANÍ",
    peanut: "MANÍ",
    peanuts: "MANÍ",
    nuez: "NUECES",
    nueces: "NUECES",
    walnut: "NUECES",
    tree_nut: "NUECES",
    huevo: "HUEVO",
    huevos: "HUEVO",
    egg: "HUEVO",
    eggs: "HUEVO",
    leche: "LÁCTEOS",
    lacteos: "LÁCTEOS",
    lácteos: "LÁCTEOS",
    dairy: "LÁCTEOS",
    milk: "LÁCTEOS",
    queso: "QUESO",
    cheese: "QUESO",
    gluten: "GLUTEN",
    trigo: "GLUTEN",
    wheat: "GLUTEN",
    harina: "GLUTEN",
    pan: "GLUTEN",
    soya: "SOYA",
    soja: "SOYA",
    soy: "SOYA",
    pescado: "PESCADO",
    fish: "PESCADO",
    mariscos: "MARISCOS",
    shellfish: "MARISCOS",
    camaron: "MARISCOS",
    camarón: "MARISCOS",
    shrimp: "MARISCOS",
    tomate: "TOMATE",
    tomato: "TOMATE",
    cebolla: "CEBOLLA",
    onion: "CEBOLLA",
    ajo: "AJO",
    garlic: "AJO",
    mostaza: "MOSTAZA",
    mustard: "MOSTAZA",
    sesamo: "SÉSAMO",
    sésamo: "SÉSAMO",
    sesame: "SÉSAMO",
    aguacate: "AGUACATE",
    avocado: "AGUACATE",
    jamon: "JAMÓN",
    jamón: "JAMÓN",
    ham: "JAMÓN",
    lechon: "LECHÓN",
    lechón: "LECHÓN",
    pork: "LECHÓN",
    pollo: "POLLO",
    chicken: "POLLO",
    bistec: "BISTEC",
    steak: "BISTEC"
  };

  function foldAccent(value) {
    var s = String(value || "").toLowerCase();
    try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    return s;
  }

  function normalizeAllergyToken(raw) {
    var key = foldAccent(raw)
      .replace(/[^a-z0-9\s_-]/gi, " ")
      .replace(/\s+/g, " ").trim();
    if (!key) return "";
    if (ALLERGY_ALIASES[key]) return ALLERGY_ALIASES[key];
    var compact = key.replace(/\s+/g, "_");
    if (ALLERGY_ALIASES[compact]) return ALLERGY_ALIASES[compact];
    // Match menu product names we actually sell.
    var hit = "";
    menu().some(function (item) {
      var names = [item.id, item.name, item.en, item.fr].map(function (v) { return foldAccent(v); });
      if (names.indexOf(key) >= 0 || names.indexOf(compact) >= 0) {
        hit = String(item.name || item.id).toUpperCase();
        return true;
      }
      return false;
    });
    if (hit) return hit;
    return key.toUpperCase().slice(0, 40);
  }

  function formatAllergy(value) {
    var parts = String(value || "").split(/[,;/|]+/).map(normalizeAllergyToken).filter(Boolean);
    var seen = {};
    var out = [];
    parts.forEach(function (part) {
      if (seen[part]) return;
      seen[part] = true;
      out.push(part);
    });
    return out.join(" · ").slice(0, 160);
  }

  function getAllergy() {
    try { return formatAllergy(sessionStorage.getItem("sh.allergy") || ""); } catch (e) { return ""; }
  }

  function allergyAsked() {
    try { return sessionStorage.getItem("sh.allergyAsked") === "1"; } catch (e) { return false; }
  }

  function setAllergy(raw, opts) {
    var none = /^(no|none|nada|sin|nope|false|0)$/i.test(String(raw || "").trim());
    var text = none ? "" : formatAllergy(raw);
    try {
      sessionStorage.setItem("sh.allergyAsked", "1");
      if (text) sessionStorage.setItem("sh.allergy", text);
      else sessionStorage.removeItem("sh.allergy");
    } catch (e) {}
    try {
      document.dispatchEvent(new CustomEvent("sh:allergy", { detail: { allergy: text, asked: true } }));
    } catch (e) {}
    return { ok: true, allergy: text, asked: true, none: none || !text };
  }

  function clearAllergySession() {
    try {
      sessionStorage.removeItem("sh.allergy");
      sessionStorage.removeItem("sh.allergyAsked");
    } catch (e) {}
  }

  function livePriceDigest() {
    return menu().slice(0, 80).map(function (item) {
      return item.id + "=$" + (item.cents / 100).toFixed(2);
    }).join("; ").slice(0, 1800);
  }

  var CONSENT_VERSION = 1;

  function consentRecord() {
    return read("sh.consent", null);
  }

  function hasConsent() {
    var c = consentRecord();
    return !!(c && c.agree === true && Number(c.v) === CONSENT_VERSION);
  }

  function hasConsentDecision() {
    var c = consentRecord();
    return !!(c && (c.agree === true || c.agree === false) && Number(c.v) === CONSENT_VERSION);
  }

  function saveConsent(agree) {
    var row = {
      agree: !!agree,
      v: CONSENT_VERSION,
      at: new Date().toISOString()
    };
    write("sh.consent", row);
    return row;
  }

  function postVault(payload) {
    if (!hasConsent()) return Promise.resolve({ ok: false, skipped: "no-consent" });
    var body = Object.assign({}, payload || {}, {
      consent: true,
      consentVersion: CONSENT_VERSION,
      consentAt: (consentRecord() && consentRecord().at) || new Date().toISOString()
    });
    // Strip any accidental card fields client-side.
    delete body.card;
    delete body.pan;
    delete body.cvv;
    delete body.cvc;
    delete body.cardNumber;
    return fetch("/api/vault", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) throw new Error("vault");
      return res.json();
    }).catch(function () {
      return { ok: false, skipped: "offline" };
    });
  }

  window.SH = {
    HOUSE: HOUSE,
    GROUPS: GROUPS,
    EXTRAS: EXTRAS,
    PARTS: PARTS,
    BUILDS: BUILDS,
    buildOf: buildOf,
    paidExtrasFor: paidExtrasFor,
    freeExtrasFor: freeExtrasFor,
    partLabel: partLabel,
    skipNote: skipNote,
    settings: settings,
    saveSettings: saveSettings,
    requireGoogle: requireGoogle,
    menu: menu,
    itemById: itemById,
    money: money,
    milesBetween: milesBetween,
    eta: eta,
    lineCents: lineCents,
    cart: cart,
    addLine: addLine,
    stageItems: stageItems,
    syncSpoken: syncSpoken,
    goToSection: goToSection,
    resolveSection: resolveSection,
    updateLine: updateLine,
    clearCart: clearCart,
    totals: totals,
    profile: profile,
    saveProfile: saveProfile,
    localOrders: localOrders,
    postOrder: postOrder,
    receiptClaim: receiptClaim,
    parseReceiptClaim: parseReceiptClaim,
    findOrderByReceipt: findOrderByReceipt,
    payLabel: payLabel,
    loadOrders: loadOrders,
    refreshMine: refreshMine,
    patchOrder: patchOrder,
    playSfx: playSfx,
    loadChat: loadChat,
    postChat: postChat,
    localChat: localChat,
    dispatchToKitchen: dispatchToKitchen,
    printerCfg: printerCfg,
    savePrinterCfg: savePrinterCfg,
    printKitchenTicket: printKitchenTicket,
    connectKitchenSerial: connectKitchenSerial,
    kitchenSerialStatus: kitchenSerialStatus,
    closeReadyOrder: closeReadyOrder,
    reopenOrder: reopenOrder,
    markKitchenProgress: markKitchenProgress,
    prepSecsOf: prepSecsOf,
    prepLabel: prepLabel,
    newId: newId,
    newTestId: newTestId,
    newPurchaseId: newPurchaseId,
    guestKey: guestKey,
    ordersForGuest: ordersForGuest,
    guestVisitStats: guestVisitStats,
    deleteOrder: deleteOrder,
    clearTestOrders: clearTestOrders,
    pullBook: pullBook,
    pushBook: pushBook,
    rememberStaffPin: rememberStaffPin,
    syncStaffPinFromSettings: syncStaffPinFromSettings,
    syncAgentKb: syncAgentKb,
    formatAllergy: formatAllergy,
    getAllergy: getAllergy,
    setAllergy: setAllergy,
    allergyAsked: allergyAsked,
    clearAllergySession: clearAllergySession,
    livePriceDigest: livePriceDigest,
    onHouseChange: onHouseChange,
    startRealtime: startRealtime,
    consentRecord: consentRecord,
    hasConsent: hasConsent,
    hasConsentDecision: hasConsentDecision,
    saveConsent: saveConsent,
    postVault: postVault,
    CONSENT_VERSION: CONSENT_VERSION
  };
})();
