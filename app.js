"use strict";

const $ = id => document.getElementById(id);
const fmt = new Intl.NumberFormat("nl-NL");
const BASE = "https://fbritoferreira.github.io/gta6";
const normalize = value => String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const tokens = value => normalize(value).trim().split(/\s+/).filter(Boolean);
const text = (tag, content, cls) => {
  const element = document.createElement(tag);
  element.textContent = content;
  if (cls) element.className = cls;
  return element;
};
const button = (label, cls, handler) => {
  const element = text("button", label, cls);
  element.type = "button";
  element.addEventListener("click", handler);
  return element;
};
const link = (label, url) => {
  const element = text("a", label);
  try {
    const target = new URL(url);
    if (target.protocol === "https:") element.href = target.href;
  } catch {
    // Invalid source links are left inactive.
  }
  element.target = "_blank";
  element.rel = "noopener";
  return element;
};

function imageNode(row, photo, eager) {
  const img = document.createElement("img");
  img.alt = photo.caption + " · " + row.name;
  img.loading = eager ? "eager" : "lazy";
  img.decoding = "async";
  img.referrerPolicy = "no-referrer";
  img.src = photo.url;
  return img;
}

function photoFigure(row, photo, enlarged = false) {
  const frame = text("figure", "", "record-photo");
  const caption = text("figcaption", photo.caption + " · ");
  caption.append(link(photo.credit, photo.source));
  const image = imageNode(row, photo, enlarged);
  const placeholder = text("span", "", "photo-placeholder");
  const unavailable = () => {
    placeholder.textContent = "Afbeelding niet beschikbaar";
    image.hidden = true;
  };
  if (enlarged) {
    frame.append(image, placeholder);
  } else {
    const opener = button("", "photo-open", () => {
      $("photoTitle").textContent = row.name;
      $("expandedPhoto").replaceChildren(photoFigure(row, photo, true));
      $("photoDialog").showModal();
    });
    opener.setAttribute("aria-label", "Vergroot afbeelding van " + row.name);
    opener.append(image);
    image.addEventListener("error", () => { opener.hidden = true; }, {once:true});
    frame.append(opener, placeholder);
  }
  image.addEventListener("error", unavailable, {once:true});
  frame.append(caption);
  return frame;
}

function recordPhoto(row, mapOnly = false) {
  if (mapOnly) return row.mapPhoto;
  return row.photo ?? row.mapPhoto;
}

const stockCategoryNames = {
  tops:"Tops en shirts", jackets:"Jassen", bottoms:"Broeken en rokken", shorts:"Korte broeken",
  "one-pieces":"Jurken en eendelige kleding", sets:"Sets en outfits", swimwear:"Badkleding",
  shoes:"Schoenen", headwear:"Hoofddeksels", eyewear:"Brillen", masks:"Maskers",
  jewelry:"Sieraden", watches:"Horloges", accessories:"Accessoires", other:"Overig",
  "head-neck":"Hoofd en nek", torso:"Borst en buik", back:"Rug",
  "left-arm":"Linkerarm", "right-arm":"Rechterarm", "left-leg":"Linkerbeen", "right-leg":"Rechterbeen",
  "back-left-leg":"Achterkant linkerbeen", "back-right-leg":"Achterkant rechterbeen",
  "front-legs":"Voorkant benen", "back-legs":"Achterkant benen",
  hairstyles:"Kapsels", "creative-styles":"Creatieve kapsels"
};
const stockRequests = new Map();
let activeStock, stockLimit;

const stockModes = {
  hair:{key:"hairKey",count:"hairCount",noun:"kapsels",title:"Kapsels bij deze kapper",
    note:"Kapsels uit het bekende salonmenu. De foto's zijn spelbeelden. Sommige kapsels hebben meerdere aanzichten.",
    more:"Toon meer kapsels"},
  tattoo:{key:"tattooKey",count:"tattooCount",noun:"tattoo-ontwerpen",title:"Tattoos in deze studio",
    note:"Bekijk de bekende ontwerpen van deze studio. Als een ontwerp een spelbeeld heeft, kun je het vergroten.",
    more:"Toon meer ontwerpen",credit:["LeonidaKit","https://www.leonidakit.com/en/tatouages/"]},
  clothing:{key:"stockKey",count:"stockCount",noun:"kledingstukken",title:"Kleding in deze winkel",
    note:"Bij filialen van dezelfde keten gebruiken we het bekende ketenassortiment. Een foto toont een voorbeeldkleur.",
    more:"Toon meer kleding",credit:["GTA6Help","https://gta6help.com/clothing/"]}
};

function stockMode(row) {
  return Object.keys(stockModes).find(name => row[stockModes[name].key]);
}

function loadStock(name) {
  if (!stockRequests.has(name)) {
    stockRequests.set(name,fetchJSON("data/" + name + "-stock.json").catch(error => {
      stockRequests.delete(name);
      throw error;
    }));
  }
  return stockRequests.get(name);
}

function stockItem(id, item, mode) {
  if (mode !== "clothing") return {...item,id};
  const page = "https://gta6help.com/clothing/" + encodeURIComponent(id) + "/";
  const photo = item.image ? {
    url:"https://gta6help.com/images/clothing/items/" + encodeURIComponent(id) + "/" + encodeURIComponent(item.image) + ".webp",
    source:page, credit:"GTA6Help", caption:"Kledingstuk in GTA VI · voorbeeldkleur"
  } : null;
  return {...item,id,name:item.name,url:page,photo};
}

function storeButton(row) {
  const mode = stockModes[stockMode(row)];
  const label = fmt.format(row[mode.count]) + " " + mode.noun;
  return button("Bekijk alle " + label, "action", () => openStock(row));
}

function stockPreview(row, compact = false) {
  const panel = text("section", "", "stock-preview");
  const mode = stockMode(row);
  const {key,title} = stockModes[mode];
  if (!compact) panel.append(text("h3",title),storeButton(row));
  else panel.classList.add("stock-preview-compact");
  const preview = button("", "stock-preview-grid", () => openStock(row));
  preview.setAttribute("aria-label", "Open de galerij van " + row.name);
  preview.hidden = true;
  panel.append(preview);
  loadStock(mode).then(data => {
    const store = data.stores[row[key]];
    for (const id of store.items.slice(0,4)) {
      const item = stockItem(id,data.items[id],mode);
      const tile = text("span","","stock-preview-item");
      if (item.photo) {
        const image = imageNode(item,item.photo,false);
        image.alt = "";
        image.addEventListener("error", () => { image.hidden = true; }, {once:true});
        tile.append(image);
      }
      tile.append(text("span",item.name));
      preview.append(tile);
    }
    preview.hidden = false;
  }).catch(() => {
    // The full gallery can retry the stock request.
  });
  return panel;
}

async function openStock(row) {
  const mode = stockMode(row);
  const {key,noun,note,more,credit} = stockModes[mode];
  const request = {mode,noun};
  activeStock = request;
  stockLimit = 24;
  $("stockTitle").textContent = row.name;
  $("stockHeading").textContent = noun;
  $("stockNote").textContent = note;
  $("stockCredit").replaceChildren();
  if (credit) $("stockCredit").append(link(...credit),text("span"," · "));
  $("stockCredit").append(text("span","Spelbeeld © Rockstar Games"));
  $("stockCharacterControl").hidden = mode === "tattoo";
  $("stockMore").textContent = more;
  $("stockQuery").value = "";
  $("stockCategory").replaceChildren(new Option("Alle typen",""));
  $("stockCharacter").value = "";
  $("stockRows").replaceChildren();
  $("stockStatus").textContent = "Assortiment laden…";
  $("stockMore").hidden = true;
  if (!$("stockDialog").open) $("stockDialog").showModal();

  try {
    const data = await loadStock(mode);
    if (activeStock !== request) return;
    const store = data.stores[row[key]];
    if (store.source) $("stockCredit").prepend(link("Bron salonmenu",store.source),text("span"," · "));
    request.items = store.items.map(id => stockItem(id,data.items[id],mode));
    const categories = [...new Set(request.items.map(item => item.category))];
    categories.sort((a,b) => (stockCategoryNames[a] || a).localeCompare(stockCategoryNames[b] || b,"nl"));
    for (const type of categories) {
      $("stockCategory").add(new Option(stockCategoryNames[type] || type,type));
    }
    renderStock();
  } catch {
    if (activeStock !== request) return;
    $("stockStatus").textContent = "Het assortiment kon niet worden geladen.";
    $("stockRows").append(button("Probeer opnieuw","secondary",() => openStock(row)));
  }
}

function renderStock() {
  if (!activeStock?.items) return;
  const query = tokens($("stockQuery").value);
  const type = $("stockCategory").value;
  const who = $("stockCharacter").value;
  const visibleItems = activeStock.items.filter(item => (!type || item.category === type) &&
    (!who || item.who?.includes(who)) &&
    query.every(token => normalize(item.name + " " + (stockCategoryNames[item.category] || item.category)).includes(token)));
  $("stockStatus").textContent = fmt.format(visibleItems.length) + " van " +
    fmt.format(activeStock.items.length) + " " + activeStock.noun;
  const cards = $("stockRows");
  cards.replaceChildren();
  if (!visibleItems.length) cards.append(text("p", "Geen resultaten met deze filters.", "empty"));
  for (const item of visibleItems.slice(0,stockLimit)) {
    const card = text("article","","data-card stock-card");
    if (item.photo) card.append(photoFigure(item,item.photo));
    else card.append(text("p","Er is nog geen beeld bij dit item gekoppeld."));
    card.append(text("h3",item.name));
    if (item.versions?.length) {
      const designs = text("details","","location-photo");
      designs.append(text("summary",activeStock.mode === "hair" ? "Bekijk andere aanzichten" : "Bekijk andere uitvoeringen"));
      for (const photo of item.versions) designs.append(photoFigure(item,photo));
      card.append(designs);
    }
    const wearer = (item.who ?? []).map(person => person === "jason" ? "Jason" : person === "lucia" ? "Lucia" : person).join(" en ");
    card.append(text("p",[stockCategoryNames[item.category] || item.category,wearer].filter(Boolean).join(" · ")));
    if (Number.isFinite(item.price)) card.append(text("p","Vanaf $" + fmt.format(item.price)));
    if (activeStock.mode === "tattoo" && item.url) card.append(link("Bekijk ontwerpbron",item.url));
    cards.append(card);
  }
  $("stockMore").hidden = stockLimit >= visibleItems.length;
}

const regions = {
  vice: "Vice City", keys: "Leonida Keys", grassrivers: "Grassrivers",
  gellhorn: "Port Gellhorn", ambrosia: "Ambrosia", kalaga: "Mount Kalaga",
  hamlet: "Hamlet", capri: "Capri", watson: "Watson Bay", leonard: "Leonard County",
  lummox: "Lummox County", mariana: "Mariana County", kelly: "Kelly County", redhill: "Redhill"
};
const primary = {
  easteregg: ["Easter eggs", "#ffae91"],
  event: ["Random encounters", "#f0acff"],
  vehicle: ["Voertuigspawns", "#76dfde"],
  weapon: ["Wapenvindplaatsen", "#ff7d93"],
  collectible: ["Verzamelobjecten", "#f3ce76"],
  activity: ["Activiteiten", "#a9de87"],
  crime: ["Kluizen en misdaad", "#b3a5ff"],
  place: ["Winkels en diensten", "#a4c4ef"],
  clothingstore: ["Kledingzaken", "#f7ba89"],
  legendaryweapon: ["Legendarische wapens", "#ffcb79"],
  rareanimal: ["Bijzondere dieren", "#a9e3ad"],
  tattooshop: ["Tattooshops", "#d9b2f6"],
  barbershop: ["Kappers", "#ffa5c4"]
};
const names = {
  flamingo:"Cocaïneflamingo’s", card:"Verzamelkaarten", scoop:"SCOOP-containers", waink:"WAiNK-scans", magazine:"Bladen en boeken",
  underwater:"Onderwaterlocaties", playlist:"Unieke afspeellijsten", loot:"Gele buitkisten", doubloon:"Dubloenen", watch:"Horloges",
  clothing:"Kledingstukken", package:"Verborgen pakketten", meteorite:"Meteorieten", treasure:"Schatten", bottle:"Flessenpost",
  bookswap:"Boekenruil", mural:"Muurschilderingen", streetart:"Straatkunst", meditation:"Meditatie", hoop:"Basketbal",
  stunt:"Stuntsprongen", race:"Races", drone:"Droneraces", range:"Schietbanen", arcade:"Arcades en spellen",
  bridge:"Onder bruggen", knife:"Mesvluchten", basejump:"BASE-jumps en parachutes", fishing:"Vissen", hunting:"Jagen",
  gang:"Bendes", bank:"Banken", smash:"Smash ’n’ Grab", store:"Overvallen", fence:"Helers en Pay ’n’ Spray",
  kittylab:"Kitty Litter-labs", safe:"Kluizen", towatm:"Sleepbare geldautomaten", payday:"Kredietzaken",
  safehouse:"Schuilplaatsen", shop:"Winkels", food:"Horeca", hotel:"Hotels", transport:"Vervoer", civic:"Openbare diensten",
  leisure:"Recreatie", nature:"Natuur", building:"Gebouwen en bezienswaardigheden", other:"Overige locaties"
};
const groupFor = {Collectibles:"collectible", Activities:"activity", Crime:"crime", Places:"place", Other:"place"};
const catalogNames = {
  vehicles:"Voertuigen", legendaryWeapons:"Legendarische wapens", legendaryAnimals:"Legendary animals",
  tattoos:"Tattoos", tattooShops:"Tattooshops", hairShops:"Kappers", animals:"Dieren", animalSpots:"Dierenvindplaatsen",
  weapons:"Wapens", clothes:"Kleding", clothingStores:"Kledingzaken",
  clothingFinds:"Kledingvondsten", vehicleSpots:"Voertuigspawns", weaponSpots:"Wapenvindplaatsen", story:"Verhaalmissies", completion:"100%-vereisten",
  trophies:"Trofeeën", characters:"Personages", businesses:"Bedrijven", locations:"Plaatsen",
  radio:"Radio", organizations:"Organisaties", items:"Voorwerpen", missions:"Missiedatabase"
};

function loadFound() {
  try {
    const saved = JSON.parse(localStorage.getItem("leonida-found-v1") ?? "[]");
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}
const found = loadFound();
const selectedLayers = new Set(Object.keys(primary));
const disabledKinds = new Set();
const mapGalleryCategories = {
  vehicle:"vehicleSpots", weapon:"weaponSpots", legendaryweapon:"legendaryWeapons",
  hunting:"animalSpots", rareanimal:"animalSpots", tattooshop:"tattooShops", barbershop:"hairShops",
  clothingstore:"clothingStores", clothing:"clothingFinds"
};
let kinds = new Map(), mapRows = [], catalog = {}, mapGallery = [], mapIndex = new Map(), catalogIndex = new Map();
let visible = [], selected = null, resultLimit = 12, catalogLimit = 24, activeCatalog = "vehicles";
let currentTab = "map", activeTheme = "night", showDetail = false, drawing = false;
const canvas = $("canvas"), ctx = canvas.getContext("2d");
const view = { x: 405, y: 493, scale: 1, width: 0, height: 0 };
const cache = new Map();
let hitboxes = [];

function checked(id) {
  return found.has(id);
}

function toggleFound(id) {
  if (found.has(id)) found.delete(id);
  else found.add(id);
  try {
    localStorage.setItem("leonida-found-v1", JSON.stringify([...found]));
  } catch {
    // The current session still keeps the checklist when browser storage is disabled.
  }
  if (currentTab === "catalog") renderCatalog();
  if (currentTab === "progress") renderProgress();
  refreshMap();
}

function foundButton(id) {
  const control = button(checked(id) ? "✓ Afgevinkt" : "Vink af", "action", () => toggleFound(id));
  control.setAttribute("aria-pressed", String(checked(id)));
  return control;
}

function category(row) {
  return kinds.get(row.kind) ?? { label: row.kind, group: "place" };
}

function layerColor(row) {
  return primary[category(row).group][1];
}

function layerButton(label, color, on, handler) {
  const control = button(label, "layer", handler);
  const marker = text("span", "", "swatch");
  marker.style.setProperty("--color", color);
  control.prepend(marker);
  control.setAttribute("aria-pressed", String(on));
  return control;
}

function drawLayers() {
  const primaryLayers = $("primaryLayers");
  const extraLayers = $("extraLayers");
  const focusKey = document.activeElement?.dataset.layer;
  primaryLayers.replaceChildren();
  extraLayers.replaceChildren();
  for (const [key, [label, color]] of Object.entries(primary)) {
    const tile = layerButton(label, color, selectedLayers.has(key), () => {
      if (selectedLayers.has(key)) selectedLayers.delete(key);
      else {
        selectedLayers.add(key);
        for (const [kind, data] of kinds) if (data.group === key) disabledKinds.delete(kind);
      }
      resultLimit = 12;
      drawLayers();
      refreshMap();
    });
    tile.dataset.layer = key;
    primaryLayers.append(tile);
  }
  const enabledKinds = new Set(mapRows.map(row => row.kind));
  for (const [kind, data] of Array.from(kinds).sort((a,b) => a[1].label.localeCompare(b[1].label, "nl"))) {
    if (!enabledKinds.has(kind) || Object.hasOwn(primary, kind)) continue;
    const tile = layerButton(data.label, primary[data.group][1], selectedLayers.has(data.group) && !disabledKinds.has(kind), () => {
      if (!selectedLayers.has(data.group)) {
        selectedLayers.add(data.group);
        for (const [other, meta] of kinds) if (meta.group === data.group && other !== kind) disabledKinds.add(other);
        disabledKinds.delete(kind);
      } else if (disabledKinds.has(kind)) disabledKinds.delete(kind);
      else disabledKinds.add(kind);
      resultLimit = 12;
      drawLayers();
      refreshMap();
    });
    tile.dataset.layer = kind;
    extraLayers.append(tile);
  }
  if (focusKey) Array.from(document.querySelectorAll("[data-layer]")).find(el => el.dataset.layer === focusKey)?.focus();
}

let openPanel = null;
const mapPanels = {
  search: {panel:"searchPanel",trigger:"openSearch"},
  filters: {panel:"filterPanel",trigger:"openFilters"}
};

function showMapPanel(name, focus = false) {
  openPanel = name;
  for (const [key,{panel,trigger}] of Object.entries(mapPanels)) {
    $(panel).hidden = key !== name;
    $(trigger).setAttribute("aria-expanded", String(key === name));
  }
  if (name === "search") {
    renderResults();
    if (focus) $("query").focus({preventScroll:true});
  }
}

function updateMapControls() {
  const count = Object.keys(primary).length - selectedLayers.size + disabledKinds.size +
    Number(Boolean($("region").value)) + Number($("hideFound").checked);
  $("filterCount").hidden = !count;
  $("filterCount").textContent = fmt.format(count);
  $("searchLabel").textContent = $("query").value.trim() || "Zoek een plek";
  for (const control of document.querySelectorAll("[data-quick-layer]")) {
    const key = control.dataset.quickLayer;
    control.setAttribute("aria-pressed", String(selectedLayers.size === 1 && selectedLayers.has(key)));
  }
}


function refreshMap() {
  const query = tokens($("query").value);
  const region = $("region").value;
  const hide = $("hideFound").checked;
  visible = mapRows.filter(row => selectedLayers.has(category(row).group) && !disabledKinds.has(row.kind) &&
    (!region || region === row.region) && (!hide || !checked(row.id)) &&
    query.every(token => row.search.includes(token)));
  if (query.length) visible.sort((a,b) => Number(b.search.startsWith(query[0])) - Number(a.search.startsWith(query[0])));
  if (selected && !visible.includes(selected)) {
    selected = null;
    showDetail = false;
  }
  if (openPanel === "search") renderResults();
  updateMapControls();
  renderPin();
  requestDraw();
}

function renderResults() {
  $("matchCount").textContent = fmt.format(visible.length);
  const results = $("results");
  results.replaceChildren();
  if (!visible.length) results.append(text("p", "Geen locaties met deze filters.", "empty"));
  for (const row of visible.slice(0, resultLimit)) {
    const item = button("", "result", () => {
      selectPin(row,true);
      $("pin").focus({preventScroll:true});
    });
    const marker = text("span", "", "swatch");
    marker.style.setProperty("--color", layerColor(row));
    const info = text("span", "");
    info.append(text("strong", row.name), text("small", [category(row).label, row.area].filter(Boolean).join(" · ")));
    const photo = recordPhoto(row, true);
    if (photo) {
      const thumb = imageNode(row, photo, false);
      thumb.alt = "";
      thumb.className = "result-thumb";
      thumb.addEventListener("error", () => { thumb.hidden = true; }, {once:true});
      item.append(thumb);
    } else item.append(marker);
    item.append(info);
    if (checked(row.id)) item.append(text("span", "✓", "found-tick"));
    if (row === selected) item.setAttribute("aria-current", "true");
    results.append(item);
  }
  $("more").hidden = resultLimit >= visible.length;
}

function copyURL(btn, row) {
  const url = new URL(location.href);
  url.hash = "plek=" + encodeURIComponent(row.id);
  if (!navigator.clipboard) {
    window.prompt("Kopieer deze link", url.href);
    return;
  }
  navigator.clipboard.writeText(url.href).then(() => { btn.textContent = "Link gekopieerd"; })
    .catch(() => { window.prompt("Kopieer deze link", url.href); });
}

function renderPin() {
  const panel = $("pin");
  panel.hidden = !selected || !showDetail;
  panel.replaceChildren();
  if (panel.hidden) return;
  const row = selected;
  const close = button("×", "close", () => {
    showDetail = false;
    renderPin();
    canvas.focus({preventScroll:true});
  });
  close.setAttribute("aria-label", "Locatiedetails sluiten");
  const confidence = row.confidence === "community" ? "Communitymelding" : "Bronstatus niet opgegeven";
  panel.append(close, text("div", category(row).label + " · " + confidence, "pin-meta"), text("h2", row.name));
  const place = [row.type, row.area || regions[row.region], row.edition === "ultimate" ? "Ultimate Edition" : ""].filter(Boolean);
  if (place.length) panel.append(text("p", place.join(" · ")));
  if (row.description) panel.append(text("p", row.description));
  if (stockMode(row)) panel.append(stockPreview(row));
  const foregroundPhoto = recordPhoto(row);
  if (foregroundPhoto && stockMode(row)) {
    const storefront = text("details","","location-photo");
    storefront.append(text("summary","Bekijk de winkelpui"),photoFigure(row,foregroundPhoto));
    panel.append(storefront);
  } else if (foregroundPhoto) panel.append(photoFigure(row,foregroundPhoto));
  else if (!stockMode(row) && mapGalleryCategories[row.kind]) panel.append(text("p", "Nog geen spelbeeld bij deze vindplaats."));
  if (row.photo && row.mapPhoto && row.photo.url !== row.mapPhoto.url) {
    const details = text("details", "", "location-photo");
    details.append(text("summary", "Bekijk ook de vindplaats"), photoFigure(row, row.mapPhoto));
    panel.append(details);
  }
  const actions = text("div", "", "actions");
  const share = button("Kopieer link", "secondary", () => copyURL(share, row));
  actions.append(foundButton(row.id), share);
  panel.append(actions, link(row.source_urls?.length ? "Bekijk locatiebron" : "Bekijk bronkaart", row.source_urls?.[0] ?? BASE + "/"));
}

function selectPin(row, center) {
  selected = row;
  showDetail = true;
  showMapPanel(null);
  if (center) {
    view.x = row.x;
    view.y = row.y;
    view.scale = Math.max(view.scale, 5);
  }
  renderPin();
  requestDraw();
}

function overview() {
  if (!view.width || !view.height) return;
  view.x = 404; view.y = 485;
  view.scale = Math.max(.39, Math.min(view.width / 490, view.height / 590));
  requestDraw();
}

function fitRegion(region) {
  if (!region) { overview(); return; }
  const rows = mapRows.filter(row => row.region === region);
  if (!rows.length) return;
  const xs = rows.map(row => row.x), ys = rows.map(row => row.y);
  const lx = Math.min(...xs), hx = Math.max(...xs), ly = Math.min(...ys), hy = Math.max(...ys);
  view.x = (lx + hx) / 2;
  view.y = (ly + hy) / 2;
  view.scale = Math.min(7, view.width / (hx - lx + 60), view.height / (hy - ly + 65));
  requestDraw();
}

function clampView() {
  view.x = Math.min(1024, Math.max(0, view.x));
  view.y = Math.min(1024, Math.max(0, view.y));
}

function zoom(factor, x = view.width / 2, y = view.height / 2) {
  const previous = view.scale;
  view.scale = Math.min(55, Math.max(.38, previous * factor));
  view.x += (x - view.width / 2) * (1 / previous - 1 / view.scale);
  view.y += (y - view.height / 2) * (1 / previous - 1 / view.scale);
  clampView();
  requestDraw();
}

function requestDraw() {
  if (drawing) return;
  drawing = true;
  requestAnimationFrame(() => { drawing = false; draw(); });
}

function imageTile(level, x, y) {
  const path = `tiles/${activeTheme}/${level}/${level},${y},${x}.webp`;
  if (cache.has(path)) return cache.get(path);
  const image = new Image();
  image.onload = requestDraw;
  image.onerror = () => {
    if (level <= 2 && !image.dataset.remote) {
      image.dataset.remote = "1";
      image.src = BASE + "/" + path;
    }
  };
  image.src = BASE + "/" + path;
  cache.set(path, image);
  return image;
}

function drawTiles(level, left, top) {
  const step = 256 / 2 ** level, size = 4 * 2 ** level;
  const startX = Math.max(0, Math.floor(left / step));
  const startY = Math.max(0, Math.floor(top / step));
  const endX = Math.min(size - 1, Math.floor((left + view.width / view.scale) / step));
  const endY = Math.min(size - 1, Math.floor((top + view.height / view.scale) / step));
  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const image = imageTile(level, x, y);
      if (!image.complete || !image.naturalWidth) continue;
      const posX = Math.round((x * step - left) * view.scale);
      const posY = Math.round((y * step - top) * view.scale);
      const nextX = Math.round(((x + 1) * step - left) * view.scale);
      const nextY = Math.round(((y + 1) * step - top) * view.scale);
      ctx.drawImage(image, posX, posY, nextX - posX, nextY - posY);
    }
  }
}

function draw() {
  if (!view.width || !view.height || currentTab !== "map") return;
  const dpr = canvas.width / view.width;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = activeTheme === "night" ? "#09182c" : "#bcdce6";
  ctx.fillRect(0, 0, view.width, view.height);
  const left = view.x - view.width / (2 * view.scale);
  const top = view.y - view.height / (2 * view.scale);
  const target = Math.min(5, Math.max(0, Math.ceil(Math.log2(view.scale))));
  for (const level of new Set([0, Math.min(2, target), target])) drawTiles(level, left, top);

  const cellSize = view.scale < 2 ? 42 : view.scale < 7 ? 35 : view.scale < 18 ? 25 : 16;
  const groups = new Map();
  for (const row of visible) {
    if (row === selected) continue;
    const x = (row.x - left) * view.scale, y = (row.y - top) * view.scale;
    if (x < -18 || y < -18 || x > view.width + 18 || y > view.height + 18) continue;
    const key = Math.floor(row.x * view.scale / cellSize) + ":" + Math.floor(row.y * view.scale / cellSize);
    const group = groups.get(key);
    if (group) {
      group.rows.push(row);
      group.x += x;
      group.y += y;
    } else groups.set(key, {rows:[row], x, y});
  }
  hitboxes = [];
  for (const group of groups.values()) {
    const n = group.rows.length;
    const first = group.rows[0];
    const x = group.x / n, y = group.y / n;
    const radius = n > 1 ? (n > 99 ? 16 : n > 9 ? 14 : 12) : 5.5;
    const color = group.rows.every(row => category(row).group === category(first).group) ? layerColor(first) : "#92e3d1";
    plot(x,y,radius,n > 1 ? color : checked(first.id) ? "#77939a" : color, n > 1 ? String(n) : checked(first.id) ? "✓" : "");
    hitboxes.push({x,y,radius,rows:group.rows});
  }
  if (selected) {
    const x = (selected.x - left) * view.scale, y = (selected.y - top) * view.scale;
    plot(x,y,10,"#fff4d7",checked(selected.id) ? "✓" : "");
    hitboxes.push({x,y,radius:10,rows:[selected]});
  }
}

function plot(x, y, radius, color, label) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#13212b";
  ctx.stroke();
  if (label) {
    ctx.fillStyle = "#13212b";
    ctx.font = "700 11px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label,x,y+.5);
  }
}

function localPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {x:event.clientX - bounds.left,y:event.clientY - bounds.top};
}
function activatePoint(point) {
  const hit = hitboxes.slice().reverse().find(item => Math.hypot(item.x - point.x, item.y - point.y) <= item.radius + 5);
  if (!hit) {
    showDetail = false;
    renderPin();
    return;
  }
  if (hit.rows.length === 1) {
    selectPin(hit.rows[0], false);
    return;
  }
  if (view.scale < 50) {
    view.x += (hit.x - view.width / 2) / view.scale;
    view.y += (hit.y - view.height / 2) / view.scale;
    zoom(1.9);
  } else {
    selected = null;
    showDetail = false;
    renderPin();
    renderCluster(hit.rows);
  }
}

function renderCluster(rows) {
  const panel = $("pin");
  panel.hidden = false;
  const close = button("×","close",() => { panel.hidden = true; canvas.focus({preventScroll:true}); });
  close.setAttribute("aria-label","Locaties sluiten");
  panel.append(close,text("h2",fmt.format(rows.length) + " locaties op deze plek"));
  for (const row of rows) panel.append(button(row.name,"result",() => selectPin(row,false)));
}

const pointers = new Map();
let moved = false;
canvas.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  if (!pointers.size) moved = false;
  else moved = true;
  pointers.set(event.pointerId, localPoint(event));
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("dragging");
});
canvas.addEventListener("pointermove", event => {
  const previous = pointers.get(event.pointerId);
  if (!previous) return;
  const now = localPoint(event);
  const other = Array.from(pointers).find(([id]) => id !== event.pointerId)?.[1];
  const dx = now.x - previous.x, dy = now.y - previous.y;
  if (other) {
    const before = Math.hypot(other.x - previous.x,other.y - previous.y);
    const after = Math.hypot(other.x - now.x,other.y - now.y);
    if (before > 8 && after > 8) zoom(after / before,(other.x + previous.x) / 2,(other.y + previous.y) / 2);
  }
  const divisor = other ? 2 : 1;
  if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
  moved = true;
  pointers.set(event.pointerId,now);
  view.x -= dx / view.scale / divisor;
  view.y -= dy / view.scale / divisor;
  clampView();
  requestDraw();
});
function endPointer(event) {
  if (!pointers.delete(event.pointerId)) return;
  if (!pointers.size) {
    canvas.classList.remove("dragging");
    if (!moved && event.type === "pointerup") activatePoint(localPoint(event));
  }
}
canvas.addEventListener("pointerup",endPointer);
canvas.addEventListener("pointercancel",endPointer);
canvas.addEventListener("lostpointercapture",endPointer);
canvas.addEventListener("wheel", event => {
  event.preventDefault();
  const point = localPoint(event);
  zoom(Math.exp(-Math.max(-125, Math.min(125,event.deltaY)) * .0035),point.x,point.y);
},{passive:false});
canvas.addEventListener("keydown", event => {
  const steps = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if (steps[event.key]) {
    const [dx,dy] = steps[event.key];
    view.x += dx * 55 / view.scale;
    view.y += dy * 55 / view.scale;
    clampView();
    requestDraw();
  } else if (["+", "="].includes(event.key)) zoom(1.45);
  else if (event.key === "-") zoom(1 / 1.45);
  else if (event.key === "0") overview();
  else if (event.key === "Escape") { showDetail = false; renderPin(); }
  else return;
  event.preventDefault();
});

new ResizeObserver(() => {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const first = !view.width;
  view.width = width;
  view.height = height;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  if (first) overview();
  requestDraw();
}).observe(canvas);

function openTab(tab) {
  currentTab = tab;
  $("mapView").hidden = tab !== "map";
  $("guideView").hidden = tab !== "catalog";
  $("progressView").hidden = tab !== "progress";
  document.querySelectorAll("[data-tab]").forEach(control => {
    if (control.dataset.tab === tab) control.setAttribute("aria-current","page");
    else control.removeAttribute("aria-current");
  });
  if (tab === "catalog") {
    $("guideIndex").open = !window.matchMedia?.("(max-width:760px)").matches;
    renderCatalog();
  }
  if (tab === "progress") renderProgress();
  if (tab === "map") requestDraw();
}

function resetFilters() {
  $("query").value = "";
  $("region").value = "";
  $("hideFound").checked = false;
  disabledKinds.clear();
  Object.keys(primary).forEach(key => selectedLayers.add(key));
  resultLimit = 12;
  drawLayers();
  refreshMap();
}

function catalogCard(row, isMap = false) {
  const box = text("article", "", "data-card");
  const section = isMap ? category(row).label : catalogNames[row.catalogGroup];
  const photo = recordPhoto(row);
  if (photo) box.append(photoFigure(row, photo));
  box.append(text("div",section,"pin-meta"),text("h2",row.name));
  if (row.hairKey) box.append(stockPreview(row,true));
  if (!photo && !row.hairKey && (isMap || ["vehicles","weapons","clothes","animals","legendaryAnimals","tattoos"].includes(row.catalogGroup))) {
    box.append(text("p","Nog geen gekoppeld spelbeeld."));
  }
  if (isMap && row.area) box.append(text("p",row.area));
  if (isMap && ["legendaryweapon","rareanimal","hunting"].includes(row.kind) && row.description) {
    box.append(text("p",row.description));
  }
  if (!isMap) {
    if (row.confirmed !== undefined) box.append(text("p",row.confirmed ? "Bevestigd volgens de bron" : "Onbevestigd volgens de bron"));
    if (row.type) box.append(text("p",row.type));
    if (Number.isFinite(row.price)) box.append(text("p","Spelprijs · $" + fmt.format(row.price)));
    if (row.realWorldMatch) box.append(text("p","Mogelijk echt voorbeeld · " + row.realWorldMatch));
    if (row.description) box.append(text("p",row.description));
  }
  const actions = text("div","","actions");
  actions.append(foundButton(row.id));
  if (stockMode(row)) actions.append(storeButton(row));
  const mapped = isMap ? mapIndex.get(row.id) : mapIndex.get(row.pinId);
  if (mapped) {
    actions.append(button("Bekijk op kaart","secondary",() => {
      openTab("map");
      resetFilters();
      selectPin(mapped,true);
    }));
  } else if (["vehicles","weapons","animals","legendaryAnimals","locations","businesses"].includes(row.catalogGroup)) {
    actions.append(button("Zoek op kaart","secondary",() => {
      openTab("map");
      resetFilters();
      $("query").value = row.name;
      refreshMap();
      showMapPanel("search",true);
    }));
  }
  box.append(actions,link(isMap ? "Open bronkaart" : "Bekijk bron",isMap ? BASE + "/" : row.url));
  return box;
}

const catalogSections = {
  "Vervoer en wapens": ["vehicles","vehicleSpots","weapons","weaponSpots","legendaryWeapons"],
  "Kleding en uiterlijk": ["clothes","clothingStores","clothingFinds","tattoos","tattooShops","hairShops"],
  "Leonida": ["animals","animalSpots","legendaryAnimals","locations","businesses","organizations","characters","radio"],
  "Voortgang": ["story","missions","completion","trophies","items"]
};

function renderCatalog() {
  const nav = $("catalogTabs");
  if (!nav.children.length) {
    for (const [heading,groups] of Object.entries(catalogSections)) {
      const section = text("section","");
      section.append(text("h3",heading));
      for (const key of groups) {
        const control = button(catalogNames[key],"layer",() => {
          activeCatalog = key;
          catalogLimit = 24;
          $("catalogQuery").value = "";
          renderCatalog();
          if (window.matchMedia?.("(max-width:760px)").matches) {
            $("guideIndex").open = false;
            $("guideHeading").focus();
          }
        });
        control.dataset.group = key;
        section.append(control);
      }
      nav.append(section);
    }
  }
  const query = tokens($("catalogQuery").value);
  $("guideCategory").textContent = catalogNames[activeCatalog];
  $("guideHeading").textContent = query.length ? "Zoekresultaten" : catalogNames[activeCatalog];
  for (const control of nav.querySelectorAll("[data-group]")) {
    control.setAttribute("aria-pressed",String(!query.length && control.dataset.group === activeCatalog));
  }
  const allowSpoilers = $("spoilers").checked;
  const photosOnly = $("photosOnly").checked;
  const hasImage = row => Boolean(row.hairKey || recordPhoto(row));
  const result = Object.values(catalog).flat().concat(mapGallery).filter(row =>
    (query.length || row.catalogGroup === activeCatalog) && (allowSpoilers || !row.hidden) &&
    (!photosOnly || hasImage(row)) && query.every(token => row.search.includes(token)));
  const withPhotos = result.filter(hasImage).length;
  result.sort((a,b) => Number(hasImage(b)) - Number(hasImage(a)));
  $("clothingInfo").hidden = !["clothes","clothingStores","clothingFinds"].includes(activeCatalog);
  $("catalogStatus").textContent = fmt.format(result.length) + " resultaten" + (query.length ? " in de hele gids" : "") +
    " · " + fmt.format(withPhotos) + " met beeld";
  const cards = $("catalogRows");
  cards.replaceChildren();
  if (!result.length) {
    const allHidden = !allowSpoilers && activeCatalog === "story" && !query.length;
    const message = allHidden ? "Zet spoilers aan om verhaalmissies te bekijken." :
      photosOnly ? "Geen vermeldingen met beeld voor deze selectie." : "Geen vermeldingen gevonden.";
    cards.append(text("p",message,"empty"));
  }
  for (const row of result.slice(0,catalogLimit)) cards.append(catalogCard(row,mapIndex.has(row.id)));
  $("catalogMore").hidden = catalogLimit >= result.length;
}

function renderProgress() {
  const mapDone = Array.from(found,id => mapIndex.get(id)).filter(Boolean);
  const allGuideDone = Array.from(found,id => catalogIndex.get(id)).filter(Boolean);
  const guideDone = allGuideDone.filter(row => $("spoilers").checked || !row.hidden);
  const list = $("progressRows");
  const stats = text("div","","progress-stats");
  for (const [count,label] of [[mapDone.length,"Afgevinkte kaartlocaties"],[allGuideDone.length,"Afgevinkte gidsvermeldingen"]]) {
    const stat = text("div","","progress-stat");
    stat.append(text("strong",fmt.format(count)),text("span",label));
    stats.append(stat);
  }
  $("progressSummary").replaceChildren(stats);
  list.replaceChildren();
  if (!mapDone.length && !allGuideDone.length) {
    const empty = text("div","","progress-empty");
    empty.append(text("p","Kies een locatie of gidsvermelding en vink die af."),
      button("Open de kaart","secondary",() => openTab("map")));
    list.append(empty);
  }
  if (guideDone.length < allGuideDone.length) list.append(text("p","Sommige gidsvermeldingen zijn verborgen. Zet spoilers aan in de gids om ze te zien.","empty"));
  for (const row of mapDone) list.append(catalogCard(row,true));
  for (const row of guideDone) list.append(catalogCard(row));
}

for (const [name,{trigger}] of Object.entries(mapPanels)) {
  $(trigger).addEventListener("click",() => showMapPanel(openPanel === name ? null : name,true));
}
for (const [id,name] of [["closeSearch","search"],["closeFilters","filters"]]) {
  $(id).addEventListener("click",() => {
    showMapPanel(null);
    $(mapPanels[name].trigger).focus();
  });
}
for (const control of document.querySelectorAll("[data-quick-layer]")) {
  const key = control.dataset.quickLayer;
  control.style.setProperty("--shortcut-color",primary[key][1]);
  control.addEventListener("click",() => {
    const wasOnly = selectedLayers.size === 1 && selectedLayers.has(key);
    selectedLayers.clear();
    disabledKinds.clear();
    if (wasOnly) Object.keys(primary).forEach(layer => selectedLayers.add(layer));
    else selectedLayers.add(key);
    resultLimit = 12;
    drawLayers();
    refreshMap();
  });
}
$("query").addEventListener("input",() => { resultLimit = 12; refreshMap(); });
$("query").addEventListener("keydown",event => {
  if (event.key === "Enter" && visible.length) {
    selectPin(visible[0],true);
    $("pin").focus({preventScroll:true});
  }
});
$("region").addEventListener("change",() => { resultLimit = 12; refreshMap(); fitRegion($("region").value); });
$("hideFound").addEventListener("change",refreshMap);
$("resetFilters").addEventListener("click",() => { resetFilters(); overview(); });
$("more").addEventListener("click",() => { resultLimit += 24; renderResults(); });
$("catalogQuery").addEventListener("input",() => { catalogLimit = 24; renderCatalog(); });
$("spoilers").addEventListener("change",renderCatalog);
$("photosOnly").addEventListener("change",() => { catalogLimit = 24; renderCatalog(); });
$("photoDialog").addEventListener("close",() => $("expandedPhoto").replaceChildren());
for (const [id,event] of [["stockQuery","input"],["stockCategory","change"],["stockCharacter","change"]]) {
  $(id).addEventListener(event,() => { stockLimit = 24; renderStock(); });
}
$("stockMore").addEventListener("click",() => { stockLimit += 24; renderStock(); });
$("stockDialog").addEventListener("close",() => {
  activeStock = null;
  $("stockRows").replaceChildren();
});

$("catalogMore").addEventListener("click",() => { catalogLimit += 24; renderCatalog(); });
$("sources").addEventListener("click",() => $("sourceDialog").showModal());
$("zoomIn").addEventListener("click",() => zoom(1.45));
$("zoomOut").addEventListener("click",() => zoom(1 / 1.45));
$("home").addEventListener("click",overview);
$("theme").addEventListener("click",() => {
  const day = activeTheme === "night";
  activeTheme = day ? "day" : "night";
  $("theme").textContent = day ? "Nachtkaart" : "Dagkaart";
  $("theme").setAttribute("aria-pressed",String(day));
  requestDraw();
});
document.querySelectorAll("[data-tab]").forEach(control => control.addEventListener("click",() => {
  openTab(control.dataset.tab);
  window.scrollTo(0,0);
}));
document.querySelector(".brand").addEventListener("click",event => {
  event.preventDefault();
  openTab("map");
  overview();
  window.scrollTo(0,0);
});
document.addEventListener("keydown",event => {
  if ($("sourceDialog").open || $("stockDialog").open || $("photoDialog").open) return;
  if (event.key === "Escape" && currentTab === "map" && openPanel) {
    const trigger = mapPanels[openPanel].trigger;
    showMapPanel(null);
    $(trigger).focus();
    return;
  }
  if (event.key !== "/" || event.metaKey || event.ctrlKey ||
    ["INPUT","TEXTAREA","SELECT"].includes(event.target.tagName) || currentTab === "progress") return;
  event.preventDefault();
  if (currentTab === "map") showMapPanel("search",true);
  else $("catalogQuery").focus();
});

async function fetchJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status + " " + path);
  const data = await response.json();
  if (!data.gzipParts) return data;
  const parts = await Promise.all(data.gzipParts.map(async url => {
    const part = await fetch(url);
    if (!part.ok) throw new Error(part.status + " " + url);
    return part.text();
  }));
  const compressed = Uint8Array.from(atob(parts.join("")), character => character.charCodeAt(0));
  const decoded = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(decoded).json();
}

function hashPin() {
  const id = new URLSearchParams(location.hash.slice(1)).get("plek");
  const row = mapIndex.get(id);
  if (!row) return;
  openTab("map");
  resetFilters();
  requestAnimationFrame(() => selectPin(row,true));
}
window.addEventListener("hashchange",hashPin);

Promise.all([fetchJSON("categories.json"),fetchJSON("data/map.json")]).then(([definitions,rows]) => {
  kinds = new Map(definitions.kinds.map(kind => [kind.key, {
    label: names[kind.key] || primary[kind.key]?.[0] || kind.name,
    group: Object.hasOwn(primary,kind.key) ? kind.key : groupFor[kind.group] || "place"
  }]));
  mapRows = rows.map(row => ({...row,search:normalize([row.name,row.type,row.area,regions[row.region],
    category(row).label,primary[category(row).group][0],row.description].filter(Boolean).join(" "))}));
  mapIndex = new Map(mapRows.map(row => [row.id,row]));
  mapGallery = mapRows.filter(row => mapGalleryCategories[row.kind]).map(row => {
    const catalogGroup = mapGalleryCategories[row.kind];
    return {...row,catalogGroup,search:row.search + " " + normalize(catalogNames[catalogGroup])};
  });
  const knownRegions = new Set(mapRows.map(row => row.region));
  for (const [key,name] of Object.entries(regions)) if (knownRegions.has(key)) $("region").add(new Option(name,key));
  $("mapTotal").textContent = fmt.format(mapRows.length);
  $("mapTotalSuffix").textContent = " locaties en vindplaatsen";
  document.querySelector(".map").dataset.ready = "true";
  const initialLayer = new URLSearchParams(location.search).get("laag");
  if (Object.hasOwn(primary,initialLayer)) {
    selectedLayers.clear();
    selectedLayers.add(initialLayer);
  }
  drawLayers();
  refreshMap();
  hashPin();
  if (currentTab === "catalog") renderCatalog();
  if (currentTab === "progress") renderProgress();
}).catch(() => {
  $("mapTotal").textContent = "Locaties konden niet worden geladen";
  $("results").replaceChildren(text("p","Vernieuw de pagina om opnieuw te proberen.","empty"));
});

fetchJSON("data/catalog.json").then(data => {
  catalog = Object.fromEntries(Object.entries(data).map(([key,rows]) => [key,rows.map(row => ({
    ...row,catalogGroup:key, hidden:row.hidden || key === "missions",
    search:normalize([row.name,row.type,row.description,row.realWorldMatch,catalogNames[key],...(row.aliases || [])].filter(Boolean).join(" "))
  }))]));
  catalogIndex = new Map(Object.values(catalog).flat().map(row => [row.id,row]));
  if (currentTab === "catalog") renderCatalog();
  if (currentTab === "progress") renderProgress();
}).catch(() => {
  $("catalogStatus").textContent = "De gids kon niet worden geladen.";
});
