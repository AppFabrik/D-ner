"use strict";

/* Döner Nr. 1 – Bestell-App */

const WHATSAPP_NUMBER = "491727167684";
const ADDRESS_STORAGE_KEY = "doenerNr1CustomerAddress";
const THEME_STORAGE_KEY = "doenerNr1LightTheme";
const APP_SHARE_URL = "https://appfabrik.github.io/D-ner/";

const OPENING_HOURS = {
  openMinutes: 11 * 60,
  deliveryCloseMinutes: 20 * 60 + 30,
  pickupCloseMinutes: 21 * 60
};

const STORE_LOCATION = {
  query: "Blankenburger Str. 1, 38895 Derenburg, Germany",
  lat: 51.8726,
  lon: 10.9167,
  maxRadiusKm: 10
};

const state = {
  menu: [],
  cart: [],
  orderType: "delivery",
  address: null,
  activeCategory: null,
  lightTheme: false
};

const $ = (id) => document.getElementById(id);

function euro(value) {
  const number = Number(value);
  return Number.isFinite(number)
    ? number.toLocaleString("de-DE", { style: "currency", currency: "EUR" })
    : "Preis auf Anfrage";
}

function safeText(value) {
  return value === undefined || value === null ? "" : String(value);
}

function getTodayInGermany() {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    weekday: "long"
  }).format(new Date());
}

function getCurrentMinutesInGermany() {
  const parts = new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(new Date());

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

function isWithinOpeningHours(orderType = state.orderType) {
  if (getTodayInGermany() === "Tuesday") return false;
  const nowMinutes = getCurrentMinutesInGermany();
  const closeMinutes =
    orderType === "delivery" ? OPENING_HOURS.deliveryCloseMinutes : OPENING_HOURS.pickupCloseMinutes;
  return nowMinutes >= OPENING_HOURS.openMinutes && nowMinutes <= closeMinutes;
}

function checkRestDay() {
  if (getTodayInGermany() === "Tuesday") {
    $("closedOverlay").classList.remove("hidden");
    document.querySelectorAll("button, input, select, textarea").forEach((el) => {
      el.disabled = true;
    });
    return true;
  }
  return false;
}

/* -------------------------------------------------------
   THEME (DUNKEL / HELL BEIGE)
------------------------------------------------------- */

function applyTheme(isLight) {
  state.lightTheme = Boolean(isLight);
  document.body.classList.toggle("light-theme", state.lightTheme);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", state.lightTheme ? "#efe5d1" : "#171717");
  }

  const toggle = $("lightThemeToggle");
  if (toggle) {
    toggle.checked = state.lightTheme;
  }
}

function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    applyTheme(saved === "true");
  } catch {
    applyTheme(false);
  }
}

function onThemeToggleChange() {
  const toggle = $("lightThemeToggle");
  const isLight = Boolean(toggle && toggle.checked);
  applyTheme(isLight);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, String(isLight));
  } catch {
    // Speicherung ignorieren, falls nicht verfügbar
  }
}

/* -------------------------------------------------------
   ABHOLZEITEN IM 15-MINUTEN-TAKT (NACH ÖFFNUNGSZEITEN)
   Mo-So (außer Di Ruhetag): Abholung 11:00 - 21:00 Uhr
   Di: Ruhetag
------------------------------------------------------- */

function buildQuarterHourSlots(startMinutes, endMinutes) {
  const slots = [];
  for (let mins = startMinutes; mins <= endMinutes; mins += 15) {
    const h = String(Math.floor(mins / 60)).padStart(2, "0");
    const m = String(mins % 60).padStart(2, "0");
    slots.push(`${h}:${m}`);
  }
  return slots;
}

function populatePickupTimes() {
  const select = $("pickupTime");
  if (!select) return;

  const slots = buildQuarterHourSlots(OPENING_HOURS.openMinutes, OPENING_HOURS.pickupCloseMinutes);

  select.replaceChildren();

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Bitte Abholzeit wählen";
  select.appendChild(placeholder);

  slots.forEach((slot) => {
    const option = document.createElement("option");
    option.value = slot;
    option.textContent = `${slot} Uhr`;
    select.appendChild(option);
  });
}

/* -------------------------------------------------------
   SPEISEKARTE
   Unterstützte Strukturen:
   - Array mit Gerichten und category/Kategorie
   - { items: [...] }
   - { categories: [{ name, items: [...] }] }
   - Objekt mit Kategorien als Eigenschaften
------------------------------------------------------- */

function normalizeMenu(data) {
  const result = [];

  function addCategory(name, items) {
    if (!Array.isArray(items)) return;

    const cleanItems = items
      .filter((item) => item && typeof item === "object")
      .map((item, index) => ({
        ...item,
        _id: safeText(item.id || item.number || item.nr || `${name}-${index}`),
        _name: safeText(item.name || item.title || item.bezeichnung || item.gericht || "Gericht"),
        _description: safeText(
          item.description || item.descriptionText || item.ingredients ||
          item.zutaten || item.beschreibung || ""
        ),
        _category: name
      }));

    if (cleanItems.length) result.push({ name, items: cleanItems });
  }

  if (Array.isArray(data)) {
    const grouped = new Map();

    data.forEach((item) => {
      const category = safeText(
        item.category || item.kategorie || item.group || item.gruppe || "Speisekarte"
      );
      if (!grouped.has(category)) grouped.set(category, []);
      grouped.get(category).push(item);
    });

    grouped.forEach((items, name) => addCategory(name, items));
    return result;
  }

  if (!data || typeof data !== "object") return result;

  const categoryArray = data.categories || data.kategorien;

  if (Array.isArray(categoryArray)) {
    categoryArray.forEach((category, index) => {
      if (Array.isArray(category)) {
        addCategory(`Kategorie ${index + 1}`, category);
        return;
      }

      if (!category || typeof category !== "object") return;

      const name = safeText(
        category.name || category.title || category.category ||
        category.kategorie || `Kategorie ${index + 1}`
      );

      const items = category.items || category.products ||
        category.gerichte || category.artikel || category.speisen;

      addCategory(name, items);
    });

    return result;
  }

  if (Array.isArray(data.items)) {
    return normalizeMenu(data.items);
  }

  if (Array.isArray(data.gerichte)) {
    return normalizeMenu(data.gerichte);
  }

  Object.entries(data).forEach(([name, value]) => {
    if (Array.isArray(value)) addCategory(name, value);
    else if (value && typeof value === "object") {
      const items = value.items || value.products || value.gerichte || value.artikel;
      if (Array.isArray(items)) {
        addCategory(value.name || name, items);
      }
    }
  });

  return result;
}

function getVariants(item) {
  const raw = item.variants || item.varianten || item.prices ||
    item.preise || item.sizes || item.groessen;

  if (Array.isArray(raw) && raw.length) {
    return raw.map((variant, index) => {
      if (typeof variant === "number" || typeof variant === "string") {
        let defaultLabel = "";
        if (raw.length === 2) {
          defaultLabel = index === 0 ? "Normale Portion" : "Große Portion";
        } else if (raw.length > 2) {
          defaultLabel = `Variante ${index + 1}`;
        }
        return {
          label: defaultLabel,
          price: Number(String(variant).replace(",", "."))
        };
      }

      return {
        label: safeText(
          variant.label || variant.name || variant.size ||
          variant.groesse || variant.bezeichnung
        ),
        price: Number(
          variant.price ?? variant.preis ?? variant.amount ?? variant.betrag
        )
      };
    }).filter((variant) => Number.isFinite(variant.price));
  }

  const price = Number(item.price ?? item.preis ?? item.amount ?? item.betrag);
  if (Number.isFinite(price)) return [{ label: "", price }];

  return [];
}

async function loadMenu() {
  const container = $("menuContainer");

  try {
    const response = await fetch("./menu.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    state.menu = normalizeMenu(data);

    if (!state.menu.length) {
      throw new Error("Keine Menüeinträge in der erwarteten Struktur gefunden.");
    }

    renderMenu();
  } catch (error) {
    console.error("Speisekarte konnte nicht geladen werden:", error);
    container.replaceChildren();

    const message = document.createElement("p");
    message.className = "empty";
    message.textContent =
      "Die Speisekarte konnte nicht geladen werden. Bitte prüfe, ob menu.json im gleichen Ordner liegt und gültiges JSON enthält.";
    container.appendChild(message);
  }
}

function renderMenu() {
  const container = $("menuContainer");
  container.replaceChildren();

  const list = document.createElement("div");
  list.className = "category-list";

  state.menu.forEach((category, index) => {
    const isActive = state.activeCategory === index;

    const button = document.createElement("button");
    button.type = "button";
    button.className = `category-button${isActive ? " active" : ""}`;
    button.setAttribute("aria-expanded", String(isActive));

    const name = document.createElement("span");
    name.textContent = category.name;

    const arrow = document.createElement("span");
    arrow.textContent = isActive ? "−" : "+";

    button.append(name, arrow);
    button.addEventListener("click", () => {
      state.activeCategory = isActive ? null : index;
      renderMenu();
    });

    list.appendChild(button);

    if (isActive) {
      const content = document.createElement("div");
      content.className = "category-content";

      category.items.forEach((item, itemIndex) => {
        content.appendChild(createMenuItem(item, index, itemIndex));
      });

      list.appendChild(content);
    }
  });

  container.appendChild(list);
}

function createMenuItem(item, categoryIndex, itemIndex) {
  const card = document.createElement("article");
  card.className = "menu-item";

  const heading = document.createElement("div");
  heading.className = "item-heading";

  const title = document.createElement("div");
  title.className = "item-name";

  const number = document.createElement("span");
  number.className = "item-number";
  number.textContent = item.number || item.nr || item.nummer || item._id;

  const name = document.createElement("span");
  name.textContent = item._name;

  title.append(number, name);

  const variants = getVariants(item);
  const price = document.createElement("div");
  price.className = "item-price";
  price.textContent = variants.length === 1 ? euro(variants[0].price) :
    (variants.length > 1 ? "ab " + euro(Math.min(...variants.map(v => v.price))) : "");

  heading.append(title, price);
  card.appendChild(heading);

  if (item._description) {
    const description = document.createElement("p");
    description.className = "item-description";
    description.textContent = item._description;
    card.appendChild(description);
  }

  const controls = document.createElement("div");
  controls.className = "item-controls";

  const variantField = document.createElement("div");
  variantField.className = "field";

  const variantLabel = document.createElement("label");
  variantLabel.textContent = variants.length > 1 ? "Auswahl" : "Preis";
  variantField.appendChild(variantLabel);

  const variantSelect = document.createElement("select");

  if (!variants.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Preis nicht hinterlegt";
    variantSelect.appendChild(option);
    variantSelect.disabled = true;
  } else {
    variants.forEach((variant, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent =
        (variant.label ? `${variant.label} – ` : "") + euro(variant.price);
      variantSelect.appendChild(option);
    });
  }

  variantField.appendChild(variantSelect);

  const quantityField = document.createElement("div");
  quantityField.className = "field";

  const quantityLabel = document.createElement("label");
  quantityLabel.textContent = "Anzahl";

  const quantityInput = document.createElement("input");
  quantityInput.type = "number";
  quantityInput.min = "1";
  quantityInput.max = "99";
  quantityInput.step = "1";
  quantityInput.value = "1";
  quantityInput.inputMode = "numeric";

  quantityField.append(quantityLabel, quantityInput);
  controls.append(variantField, quantityField);
  card.appendChild(controls);

  const noteField = document.createElement("div");
  noteField.className = "field";

  const noteLabel = document.createElement("label");
  noteLabel.textContent = "Sonderwünsche (optional)";

  const noteInput = document.createElement("input");
  noteInput.type = "text";
  noteInput.maxLength = 180;
  noteInput.placeholder = "z. B. ohne Zwiebeln";

  noteField.append(noteLabel, noteInput);
  card.appendChild(noteField);

  const addButton = document.createElement("button");
  addButton.type = "button";
  addButton.className = "add-button";
  addButton.textContent = "＋ In den Warenkorb";

  addButton.disabled = variants.length === 0;

  addButton.addEventListener("click", () => {
    const selected = variants[Number(variantSelect.value)];
    const quantity = Math.max(1, Math.min(99, Number(quantityInput.value) || 1));

    if (!selected) return;

    addToCart({
      id: `${categoryIndex}-${itemIndex}`,
      number: safeText(item.number || item.nr || item.nummer || item._id),
      name: item._name,
      variant: selected.label,
      price: selected.price,
      quantity,
      note: noteInput.value.trim()
    });

    addButton.textContent = "✓ Hinzugefügt";
    setTimeout(() => { addButton.textContent = "＋ In den Warenkorb"; }, 1200);
  });

  card.appendChild(addButton);
  return card;
}

/* -------------------------------------------------------
   WARENKORB
------------------------------------------------------- */

function addToCart(entry) {
  state.cart.push({ ...entry, cartId: `${Date.now()}-${Math.random()}` });
  renderCart();
}

function removeFromCart(cartId) {
  state.cart = state.cart.filter((entry) => entry.cartId !== cartId);
  renderCart();
}

function renderCart() {
  const container = $("cartItems");
  container.replaceChildren();

  if (!state.cart.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Du hast noch nichts ausgewählt.";
    container.appendChild(empty);
  } else {
    state.cart.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "cart-row";

      const details = document.createElement("div");

      const title = document.createElement("div");
      title.className = "cart-name";
      title.textContent =
        `${entry.quantity} × ${entry.number ? entry.number + " " : ""}${entry.name}`;

      const info = document.createElement("div");
      info.className = "cart-detail";
      info.textContent = [
        entry.variant,
        entry.note ? `Wunsch: ${entry.note}` : ""
      ].filter(Boolean).join(" · ");

      const amount = document.createElement("div");
      amount.className = "cart-detail";
      amount.textContent = euro(entry.price * entry.quantity);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove-button";
      remove.textContent = "Entfernen";
      remove.addEventListener("click", () => removeFromCart(entry.cartId));

      details.append(title, info, remove);
      row.append(details, amount);
      container.appendChild(row);
    });
  }

  const total = state.cart.reduce(
    (sum, entry) => sum + entry.price * entry.quantity, 0
  );

  $("cartTotal").textContent = euro(total);
}

/* -------------------------------------------------------
   LIEFERADRESSE & 10-KM-RADIUSSPERRUNG
------------------------------------------------------- */

function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function geocodeAddress(address) {
  const fullQuery = `${address.street}, ${address.postcode} ${address.city}, Germany`;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=de&q=${encodeURIComponent(fullQuery)}`;

  const response = await fetch(url, {
    headers: {
      "Accept": "application/json"
    }
  });

  if (!response.ok) {
    throw new Error(`Geocoding HTTP ${response.status}`);
  }

  const results = await response.json();
  if (!Array.isArray(results) || !results.length) {
    return null;
  }

  const lat = Number(results[0].lat);
  const lon = Number(results[0].lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  return { lat, lon };
}

function syncPickupNameFromAddress(force = false) {
  const pickupInput = $("pickupName");
  if (!pickupInput) return;
  if (force || !pickupInput.value.trim()) {
    pickupInput.value = state.address?.name || "";
  }
}

function loadAddress() {
  try {
    const stored = localStorage.getItem(ADDRESS_STORAGE_KEY);
    state.address = stored ? JSON.parse(stored) : null;
  } catch {
    state.address = null;
  }
  renderAddress();
  syncPickupNameFromAddress(true);
}

function renderAddress() {
  const display = $("addressDisplay");

  if (!state.address) {
    display.textContent = "Noch keine Lieferadresse hinterlegt.";
    return;
  }

  display.textContent = [
    state.address.name,
    state.address.street,
    state.address.extra,
    `${state.address.postcode} ${state.address.city}`
  ].filter(Boolean).join(", ");
}

function openAddressModal() {
  $("lightThemeToggle").checked = state.lightTheme;
  $("customerName").value = state.address?.name || "";
  $("street").value = state.address?.street || "";
  $("addressExtra").value = state.address?.extra || "";
  $("postcode").value = state.address?.postcode || "";
  $("city").value = state.address?.city || "";
  $("addressModal").classList.remove("hidden");
}

async function saveAddress() {
  const address = {
    name: $("customerName").value.trim(),
    street: $("street").value.trim(),
    extra: $("addressExtra").value.trim(),
    postcode: $("postcode").value.trim(),
    city: $("city").value.trim()
  };

  if (!address.name || !address.street || !address.postcode || !address.city) {
    alert("Bitte fülle alle Pflichtfelder der Lieferadresse aus.");
    return;
  }

  const saveBtn = $("saveAddress");
  const originalText = saveBtn.textContent;
  saveBtn.disabled = true;
  saveBtn.textContent = "Prüfe Entfernung…";

  try {
    const coords = await geocodeAddress(address);
    if (!coords) {
      alert("Die eingegebene Lieferadresse konnte nicht gefunden werden. Bitte prüfe Straße, PLZ und Ort.");
      return;
    }

    const distanceKm = haversineDistanceKm(
      STORE_LOCATION.lat,
      STORE_LOCATION.lon,
      coords.lat,
      coords.lon
    );

    if (distanceKm > STORE_LOCATION.maxRadiusKm) {
      alert(
        `Die Lieferadresse liegt mit ca. ${distanceKm.toFixed(1).replace(".", ",")} km außerhalb unseres Lieferbereichs von ${STORE_LOCATION.maxRadiusKm} km ab Döner Nr. 1 in Derenburg. Die Adresse wurde nicht gespeichert.`
      );
      return;
    }

    state.address = address;
    localStorage.setItem(ADDRESS_STORAGE_KEY, JSON.stringify(address));
    renderAddress();
    syncPickupNameFromAddress(true);
    $("addressModal").classList.add("hidden");
  } catch (error) {
    console.error("Entfernungsprüfung fehlgeschlagen:", error);
    alert("Die Entfernung zum Liefergebiet konnte aktuell nicht geprüft werden. Bitte versuche es in einem Moment erneut.");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = originalText;
  }
}

/* -------------------------------------------------------
   LIEFERUNG / ABHOLUNG
------------------------------------------------------- */

function setOrderType(type) {
  state.orderType = type;

  const delivery = type === "delivery";

  $("deliveryBtn").classList.toggle("active", delivery);
  $("pickupBtn").classList.toggle("active", !delivery);

  $("deliveryFields").classList.toggle("hidden", !delivery);
  $("pickupFields").classList.toggle("hidden", delivery);

  if (!delivery) {
    syncPickupNameFromAddress(false);
  }
}

/* -------------------------------------------------------
   APP TEILEN
------------------------------------------------------- */

async function shareApp() {
  const btn = $("shareAppBtn");
  const shareUrl = location.href.startsWith("http") ? location.href : APP_SHARE_URL;
  const shareData = {
    title: "Döner Nr. 1 – Online bestellen",
    text: "Frisch, lecker & direkt bestellen bei Döner Nr. 1 in Derenburg:",
    url: shareUrl
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }
  } catch (error) {
    if (error && error.name === "AbortError") return;
  }

  try {
    await navigator.clipboard.writeText(shareUrl);
    const oldText = btn.textContent;
    btn.textContent = "✓ Link kopiert!";
    setTimeout(() => {
      btn.textContent = oldText;
    }, 1800);
  } catch {
    prompt("Link zum Teilen kopieren:", shareUrl);
  }
}

/* -------------------------------------------------------
   WHATSAPP-BESTELLUNG
------------------------------------------------------- */

function openDeliveryCutoffModal() {
  $("deliveryCutoffModal").classList.remove("hidden");
}

function closeDeliveryCutoffModal() {
  $("deliveryCutoffModal").classList.add("hidden");
}

function buildWhatsAppMessage() {
  if (!state.cart.length) {
    alert("Dein Warenkorb ist noch leer.");
    return null;
  }

  if (!isWithinOpeningHours(state.orderType)) {
    if (state.orderType === "delivery") {
      openDeliveryCutoffModal();
      return null;
    }

    alert(
      "Abholbestellungen sind nur von 11:00 bis 21:00 Uhr (außer dienstags Ruhetag) möglich."
    );
    return null;
  }

  const lines = [];

  if (state.orderType === "delivery") {
    if (!state.address) {
      alert("Bitte gib zuerst deine Lieferadresse ein.");
      openAddressModal();
      return null;
    }

    lines.push("Hallo, wir möchten gern bestellen zum *liefern*.");
    lines.push("");
    lines.push("Lieferadresse:");
    lines.push(state.address.name);
    lines.push(state.address.street);
    if (state.address.extra) {
      lines.push("");
      lines.push("");
      lines.push(`*Zusatzinformation:* ${state.address.extra}`);
    }
    lines.push(`${state.address.postcode} ${state.address.city}`);
  } else {
    const pickupNameInput = $("pickupName");
    const pickupName = (pickupNameInput ? pickupNameInput.value.trim() : "") || state.address?.name || "";
    const pickupTime = $("pickupTime").value;

    if (!pickupName) {
      alert("Bitte gib deinen Namen für die Abholung ein.");
      if (pickupNameInput) pickupNameInput.focus();
      return null;
    }

    if (!pickupTime) {
      alert("Bitte wähle eine gewünschte Abholzeit aus.");
      $("pickupTime").focus();
      return null;
    }

    lines.push("Hallo, wir möchten gern bestellen zur *Abholung*.");
    lines.push(`Name: ${pickupName}`);
    lines.push(`Gewünschte Abholzeit: ${pickupTime} Uhr`);
  }

  lines.push("");
  lines.push("*Unsere Bestellung:*");

  state.cart.forEach((entry) => {
    const variantText = entry.variant ? ` (${entry.variant})` : "";
    lines.push(
      `${entry.quantity} x ${entry.number ? entry.number + " " : ""}${entry.name}${variantText}`
    );

    if (entry.note) lines.push(`   Sonderwunsch: ${entry.note}`);
  });

  lines.push("");
  lines.push("Vielen Dank!");

  return lines.join("\n");
}

function sendOrder() {
  const message = buildWhatsAppMessage();
  if (!message) return;

  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

function handleCancelCutoffOrder() {
  closeDeliveryCutoffModal();
}

function handleOrderPickupInstead() {
  closeDeliveryCutoffModal();
  setOrderType("pickup");
  sendOrder();
}

/* -------------------------------------------------------
   START
------------------------------------------------------- */

function registerServiceWorker() {
  const isSecureContext =
    location.protocol === "https:" ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  if ("serviceWorker" in navigator && isSecureContext) {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service Worker konnte nicht registriert werden:", error);
    });
  }
}

function init() {
  loadTheme();
  if (checkRestDay()) return;

  populatePickupTimes();
  loadAddress();
  loadMenu();
  renderCart();

  $("lightThemeToggle").addEventListener("change", onThemeToggleChange);

  $("deliveryBtn").addEventListener("click", () => setOrderType("delivery"));
  $("pickupBtn").addEventListener("click", () => setOrderType("pickup"));

  $("editAddress").addEventListener("click", openAddressModal);
  $("saveAddress").addEventListener("click", saveAddress);
  $("skipAddress").addEventListener("click", () => {
    $("addressModal").classList.add("hidden");
  });

  $("cancelOrderBtn").addEventListener("click", handleCancelCutoffOrder);
  $("orderPickupBtn").addEventListener("click", handleOrderPickupInstead);

  $("sendOrder").addEventListener("click", sendOrder);
  $("shareAppBtn").addEventListener("click", shareApp);

  if (!state.address) openAddressModal();

  registerServiceWorker();
}

document.addEventListener("DOMContentLoaded", init);
