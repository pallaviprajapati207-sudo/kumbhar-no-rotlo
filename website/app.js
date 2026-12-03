import {
  RESTAURANT_INFO,
  UNLIMITED_THALI,
  MENU_CATEGORIES,
  MENU_ITEMS,
  GALLERY_PHOTOS,
} from "./menu-data.js";

const CART_STORAGE_KEY = "knr_cart_v1";

/** Map of all orderable products (17 menu items + ₹150 Unlimited Thali). */
const ALL_PRODUCTS = new Map([
  [
    UNLIMITED_THALI.id,
    {
      id: UNLIMITED_THALI.id,
      nameGu: UNLIMITED_THALI.nameGu,
      nameEn: UNLIMITED_THALI.nameEn,
      price: UNLIMITED_THALI.price,
    },
  ],
  ...MENU_ITEMS.map((item) => [item.id, item]),
]);

const state = {
  activeCategory: "all",
  activeTiming: "all",
  searchQuery: "",
  cart: loadCartFromStorage(),
};

const dom = {
  header: document.getElementById("site-header"),
  headerCartBtn: document.getElementById("header-cart-btn"),
  headerCartCount: document.getElementById("header-cart-count"),
  mobileMenuToggle: document.getElementById("mobile-menu-toggle"),
  mobileNavBackdrop: document.getElementById("mobile-nav-backdrop"),
  mobileNavDrawer: document.getElementById("mobile-nav-drawer"),
  mobileNavClose: document.getElementById("mobile-nav-close"),
  popularGrid: document.getElementById("popular-menu-grid"),
  thaliComponentsList: document.getElementById("thali-components-list"),
  thaliCartControls: document.getElementById("thali-cart-controls"),
  categoryTabs: document.getElementById("menu-category-tabs"),
  timingPills: document.querySelectorAll(".timing-pill"),
  searchInput: document.getElementById("menu-search-input"),
  fullMenuGrid: document.getElementById("full-menu-grid"),
  menuEmptyState: document.getElementById("menu-empty-state"),
  resetFiltersBtn: document.getElementById("reset-menu-filters-btn"),
  galleryGrid: document.getElementById("food-gallery-grid"),
  cateringForm: document.getElementById("catering-enquiry-form"),
  cateringError: document.getElementById("catering-form-error"),
  copyInstagramBtn: document.getElementById("copy-instagram-btn"),
  mobileStickyCart: document.getElementById("mobile-sticky-cart"),
  mobileStickyCount: document.getElementById("mobile-sticky-count"),
  mobileStickyTotal: document.getElementById("mobile-sticky-total"),
  mobileStickyOpenBtn: document.getElementById("mobile-sticky-open-btn"),
  cartBackdrop: document.getElementById("cart-backdrop"),
  cartDrawer: document.getElementById("cart-drawer"),
  closeCartBtn: document.getElementById("close-cart-btn"),
  cartEmptyView: document.getElementById("cart-empty-view"),
  cartActiveView: document.getElementById("cart-active-view"),
  emptyBrowseMenuBtn: document.getElementById("empty-browse-menu-btn"),
  emptyAddThaliBtn: document.getElementById("empty-add-thali-btn"),
  cartItemsCountLabel: document.getElementById("cart-items-count-label"),
  cartItemsList: document.getElementById("cart-items-list"),
  clearCartBtn: document.getElementById("clear-cart-btn"),
  cartSubtotalAmount: document.getElementById("cart-subtotal-amount"),
  checkoutForm: document.getElementById("checkout-form"),
  customerNameInput: document.getElementById("customer-name"),
  customerPhoneInput: document.getElementById("customer-phone"),
  fulfillmentRadios: document.querySelectorAll('input[name="fulfillment"]'),
  deliveryAvailabilityNote: document.getElementById("delivery-availability-note"),
  deliveryAddressField: document.getElementById("delivery-address-field"),
  customerAddressInput: document.getElementById("customer-address"),
  orderNotesInput: document.getElementById("order-notes"),
  reviewTotalBadge: document.getElementById("review-total-badge"),
  whatsappPreviewText: document.getElementById("whatsapp-preview-text"),
  checkoutError: document.getElementById("checkout-form-error"),
  copyOrderMsgBtn: document.getElementById("copy-order-msg-btn"),
  lightboxModal: document.getElementById("lightbox-modal"),
  lightboxBackdrop: document.getElementById("lightbox-backdrop"),
  lightboxCloseBtn: document.getElementById("lightbox-close-btn"),
  lightboxImg: document.getElementById("lightbox-img"),
  lightboxCaption: document.getElementById("lightbox-caption"),
  toastBanner: document.getElementById("toast-banner"),
};

let toastTimer = null;

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const clean = {};
    for (const [id, qty] of Object.entries(parsed)) {
      if (ALL_PRODUCTS.has(id) && Number.isInteger(qty) && qty > 0) {
        clean[id] = qty;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function saveCartToStorage() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

function showToast(message) {
  if (!dom.toastBanner) return;
  dom.toastBanner.textContent = message;
  dom.toastBanner.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toastBanner.hidden = true;
  }, 2600);
}

function getCartEntries() {
  return Object.entries(state.cart)
    .filter(([id, qty]) => ALL_PRODUCTS.has(id) && qty > 0)
    .map(([id, qty]) => {
      const product = ALL_PRODUCTS.get(id);
      return {
        ...product,
        qty,
        lineTotal: product.price * qty,
      };
    });
}

function getCartTotals() {
  const entries = getCartEntries();
  const itemCount = entries.reduce((sum, entry) => sum + entry.qty, 0);
  const totalAmount = entries.reduce((sum, entry) => sum + entry.lineTotal, 0);
  return { entries, itemCount, totalAmount };
}

function addToCart(productId, delta = 1) {
  if (!ALL_PRODUCTS.has(productId)) return;
  const current = state.cart[productId] || 0;
  const next = current + delta;
  if (next <= 0) {
    delete state.cart[productId];
  } else {
    state.cart[productId] = next;
  }
  saveCartToStorage();
  renderAllCartDependentUI();
  if (delta > 0 && current === 0) {
    const item = ALL_PRODUCTS.get(productId);
    showToast(`Added ${item.nameGu} to cart`);
  }
}

function removeFromCart(productId) {
  if (!(productId in state.cart)) return;
  delete state.cart[productId];
  saveCartToStorage();
  renderAllCartDependentUI();
}

function clearCart() {
  state.cart = {};
  saveCartToStorage();
  renderAllCartDependentUI();
}

function renderQtyControlHtml(productId, addLabel = "+ Add") {
  const qty = state.cart[productId] || 0;
  if (qty <= 0) {
    return `<button type="button" class="add-to-cart-btn" data-add-id="${productId}">${addLabel}</button>`;
  }
  return `
    <div class="qty-stepper" data-product-id="${productId}">
      <button type="button" class="qty-btn" data-qty-delta="-1" data-product-id="${productId}" aria-label="Decrease quantity">−</button>
      <span class="qty-value">${qty}</span>
      <button type="button" class="qty-btn" data-qty-delta="1" data-product-id="${productId}" aria-label="Increase quantity">+</button>
    </div>
  `;
}

function renderMenuCardHtml(item) {
  const timingHtml =
    item.timing === "afternoon"
      ? `<span class="timing-badge afternoon">☀️ ${item.timingLabelGu} • ${item.timingLabelEn}</span>`
      : item.timing === "evening"
      ? `<span class="timing-badge evening">🌙 ${item.timingLabelGu} • ${item.timingLabelEn}</span>`
      : "";

  return `
    <article class="menu-card" data-item-id="${item.id}">
      <div>
        <div class="menu-card-top">
          <div>
            <h3 class="menu-name-gu">${item.nameGu}</h3>
            <p class="menu-name-en">${item.nameEn}</p>
          </div>
          <span class="menu-price-tag">₹${item.price}</span>
        </div>
        ${
          timingHtml
            ? `<div class="menu-badges-row" style="margin-top:0.65rem;">${timingHtml}</div>`
            : ""
        }
      </div>
      <div class="menu-card-footer">
        <span class="oil-mini-tag">🥜 Pure Groundnut Oil</span>
        ${renderQtyControlHtml(item.id)}
      </div>
    </article>
  `;
}

function renderPopularMenu() {
  if (!dom.popularGrid) return;
  const popularIds = [
    "spe-vagharelo-rotlo",
    "bajrino-rotlo",
    "dahi-tikhari",
    "koipan-hajar-shaak",
  ];
  const items = popularIds
    .map((id) => MENU_ITEMS.find((item) => item.id === id))
    .filter(Boolean);
  dom.popularGrid.innerHTML = items.map(renderMenuCardHtml).join("");
}

function renderThaliSection() {
  if (dom.thaliComponentsList) {
    dom.thaliComponentsList.innerHTML = UNLIMITED_THALI.components
      .map(
        (comp) => `
        <li class="thali-component-item">
          <span class="thali-bullet-dot" aria-hidden="true"></span>
          <div>
            <span class="thali-comp-gu">${comp.gu}</span>
            <span class="thali-comp-en">${comp.en}</span>
          </div>
        </li>
      `
      )
      .join("");
  }
  renderThaliControls();
}

function renderThaliControls() {
  if (!dom.thaliCartControls) return;
  dom.thaliCartControls.innerHTML = renderQtyControlHtml(
    UNLIMITED_THALI.id,
    "+ Add ₹150 Thali"
  );
}

function renderCategoryTabs() {
  if (!dom.categoryTabs) return;
  dom.categoryTabs.innerHTML = MENU_CATEGORIES.map((cat) => {
    const activeClass = state.activeCategory === cat.id ? "active" : "";
    const count =
      cat.id === "all"
        ? MENU_ITEMS.length
        : MENU_ITEMS.filter((item) => item.category === cat.id).length;
    return `
      <button
        type="button"
        class="category-tab ${activeClass}"
        role="tab"
        aria-selected="${state.activeCategory === cat.id}"
        data-category="${cat.id}"
      >
        ${cat.labelEn} • ${cat.labelGu} (${count})
      </button>
    `;
  }).join("");
}

function getFilteredMenuItems() {
  const q = state.searchQuery.trim().toLowerCase();
  return MENU_ITEMS.filter((item) => {
    const matchesCategory =
      state.activeCategory === "all" || item.category === state.activeCategory;
    const matchesTiming =
      state.activeTiming === "all" || item.timing === state.activeTiming;
    const matchesSearch =
      !q ||
      item.nameGu.toLowerCase().includes(q) ||
      item.nameEn.toLowerCase().includes(q) ||
      String(item.price).includes(q);
    return matchesCategory && matchesTiming && matchesSearch;
  });
}

function renderFullMenu() {
  if (!dom.fullMenuGrid || !dom.menuEmptyState) return;
  const filtered = getFilteredMenuItems();
  if (filtered.length === 0) {
    dom.fullMenuGrid.innerHTML = "";
    dom.menuEmptyState.hidden = false;
  } else {
    dom.menuEmptyState.hidden = true;
    dom.fullMenuGrid.innerHTML = filtered.map(renderMenuCardHtml).join("");
  }
}

function renderGallery() {
  if (!dom.galleryGrid) return;
  dom.galleryGrid.innerHTML = GALLERY_PHOTOS.map(
    (photo) => `
      <button
        type="button"
        class="gallery-card"
        data-lightbox-src="${photo.src}"
        data-lightbox-title="${photo.titleGu} — ${photo.titleEn}"
      >
        <div class="gallery-img-wrap">
          <img src="${photo.src}" alt="${photo.titleEn}" class="gallery-img" loading="lazy" />
          <span class="gallery-tag">${photo.tag}</span>
        </div>
        <div class="gallery-card-body">
          <h3 class="gallery-title-gu">${photo.titleGu}</h3>
          <p class="gallery-title-en">${photo.titleEn}</p>
        </div>
      </button>
    `
  ).join("");
}

function getSelectedFulfillment() {
  const checked = document.querySelector('input[name="fulfillment"]:checked');
  return checked ? checked.value : "Pickup";
}

function syncFulfillmentVisibility() {
  const fulfillment = getSelectedFulfillment();
  const isDelivery = fulfillment === "Delivery";
  if (dom.deliveryAddressField) dom.deliveryAddressField.hidden = !isDelivery;
  if (dom.deliveryAvailabilityNote) dom.deliveryAvailabilityNote.hidden = !isDelivery;
  if (dom.customerAddressInput) {
    dom.customerAddressInput.required = isDelivery;
  }
  updateWhatsAppPreview();
}

function buildWhatsAppOrderMessage() {
  const { entries, totalAmount } = getCartTotals();
  const name = dom.customerNameInput?.value.trim() || "[Customer Name]";
  const phone = dom.customerPhoneInput?.value.trim() || "[Mobile Number]";
  const fulfillment = getSelectedFulfillment();
  const address = dom.customerAddressInput?.value.trim() || "";
  const notes = dom.orderNotesInput?.value.trim() || "";

  const lines = [
    `*${RESTAURANT_INFO.nameEn} (${RESTAURANT_INFO.nameGu})*`,
    `New Online Order`,
    ``,
    `*Customer:* ${name}`,
    `*Mobile:* ${phone}`,
    `*Preference:* ${fulfillment === "Delivery" ? "Delivery (Subject to Availability)" : "Pickup (Self Collect)"}`,
  ];

  if (fulfillment === "Delivery") {
    lines.push(`*Delivery Address:* ${address || "[Delivery Address]"}`);
  }

  lines.push(``, `*Order Items:*`);
  entries.forEach((entry, idx) => {
    lines.push(
      `${idx + 1}. ${entry.nameGu} (${entry.nameEn}) — ${entry.qty} × ₹${entry.price} = ₹${entry.lineTotal}`
    );
  });

  lines.push(``, `*Total Amount:* ₹${totalAmount}`);

  if (notes) {
    lines.push(`*Notes:* ${notes}`);
  }

  lines.push(``, `Please confirm availability and preparation time. Thank you!`);
  return lines.join("\n");
}

function updateWhatsAppPreview() {
  const { totalAmount } = getCartTotals();
  if (dom.reviewTotalBadge) {
    dom.reviewTotalBadge.textContent = `Total: ₹${totalAmount}`;
  }
  if (dom.whatsappPreviewText) {
    dom.whatsappPreviewText.textContent = buildWhatsAppOrderMessage();
  }
}

function renderCartDrawer() {
  const { entries, itemCount, totalAmount } = getCartTotals();

  if (dom.headerCartCount) dom.headerCartCount.textContent = String(itemCount);
  if (dom.cartItemsCountLabel) dom.cartItemsCountLabel.textContent = String(itemCount);
  if (dom.cartSubtotalAmount) dom.cartSubtotalAmount.textContent = `₹${totalAmount}`;

  if (dom.mobileStickyCart) {
    dom.mobileStickyCart.hidden = itemCount === 0;
  }
  if (dom.mobileStickyCount) {
    dom.mobileStickyCount.textContent = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
  }
  if (dom.mobileStickyTotal) {
    dom.mobileStickyTotal.textContent = `₹${totalAmount}`;
  }

  const isEmpty = entries.length === 0;
  if (dom.cartEmptyView) dom.cartEmptyView.hidden = !isEmpty;
  if (dom.cartActiveView) dom.cartActiveView.hidden = isEmpty;

  if (dom.cartItemsList) {
    dom.cartItemsList.innerHTML = entries
      .map(
        (entry) => `
        <li class="cart-item-row" data-cart-id="${entry.id}">
          <div class="cart-item-info">
            <p class="cart-item-gu">${entry.nameGu}</p>
            <p class="cart-item-meta">${entry.nameEn} • ₹${entry.price} each</p>
          </div>
          <div class="cart-item-controls">
            <span class="cart-item-subtotal">₹${entry.lineTotal}</span>
            <div class="cart-row-actions">
              <div class="qty-stepper">
                <button type="button" class="qty-btn" data-qty-delta="-1" data-product-id="${entry.id}" aria-label="Decrease ${entry.nameEn} quantity">−</button>
                <span class="qty-value">${entry.qty}</span>
                <button type="button" class="qty-btn" data-qty-delta="1" data-product-id="${entry.id}" aria-label="Increase ${entry.nameEn} quantity">+</button>
              </div>
              <button type="button" class="remove-item-btn" data-remove-id="${entry.id}" aria-label="Remove ${entry.nameEn}">Remove</button>
            </div>
          </div>
        </li>
      `
      )
      .join("");
  }

  updateWhatsAppPreview();
}

function renderAllCartDependentUI() {
  renderPopularMenu();
  renderThaliControls();
  renderFullMenu();
  renderCartDrawer();
}

function openCartDrawer() {
  if (!dom.cartDrawer || !dom.cartBackdrop) return;
  dom.cartBackdrop.hidden = false;
  dom.cartDrawer.classList.add("open");
  dom.cartDrawer.setAttribute("aria-hidden", "false");
  dom.headerCartBtn?.setAttribute("aria-expanded", "true");
}

function closeCartDrawer() {
  if (!dom.cartDrawer || !dom.cartBackdrop) return;
  dom.cartBackdrop.hidden = true;
  dom.cartDrawer.classList.remove("open");
  dom.cartDrawer.setAttribute("aria-hidden", "true");
  dom.headerCartBtn?.setAttribute("aria-expanded", "false");
}

function openMobileNav() {
  if (!dom.mobileNavDrawer || !dom.mobileNavBackdrop) return;
  dom.mobileNavBackdrop.hidden = false;
  dom.mobileNavDrawer.classList.add("open");
  dom.mobileNavDrawer.setAttribute("aria-hidden", "false");
  dom.mobileMenuToggle?.setAttribute("aria-expanded", "true");
}

function closeMobileNav() {
  if (!dom.mobileNavDrawer || !dom.mobileNavBackdrop) return;
  dom.mobileNavBackdrop.hidden = true;
  dom.mobileNavDrawer.classList.remove("open");
  dom.mobileNavDrawer.setAttribute("aria-hidden", "true");
  dom.mobileMenuToggle?.setAttribute("aria-expanded", "false");
}

function openLightbox(src, caption, allowZoom = false) {
  if (!dom.lightboxModal || !dom.lightboxImg || !dom.lightboxCaption) return;
  dom.lightboxImg.src = src;
  dom.lightboxImg.alt = caption || "Kumbhar No Rotlo Photo";
  dom.lightboxImg.classList.toggle("menu-poster-lightbox-img", allowZoom);
  dom.lightboxImg.classList.remove("menu-poster-zoomed");
  dom.lightboxImg.tabIndex = allowZoom ? 0 : -1;
  dom.lightboxImg.setAttribute("role", allowZoom ? "button" : "img");
  dom.lightboxImg.setAttribute(
    "aria-label",
    allowZoom ? "Zoom in on the original menu" : dom.lightboxImg.alt
  );
  dom.lightboxImg.closest(".lightbox-dialog")?.classList.remove("menu-poster-zoomed");
  dom.lightboxCaption.textContent = caption || "";
  dom.lightboxModal.hidden = false;
}

function closeLightbox() {
  if (!dom.lightboxModal) return;
  dom.lightboxModal.hidden = true;
  if (dom.lightboxImg) {
    dom.lightboxImg.src = "";
    dom.lightboxImg.classList.remove(
      "menu-poster-lightbox-img",
      "menu-poster-zoomed"
    );
    dom.lightboxImg.closest(".lightbox-dialog")?.classList.remove("menu-poster-zoomed");
  }
}

function toggleMenuPosterZoom() {
  if (!dom.lightboxImg?.classList.contains("menu-poster-lightbox-img")) return;
  const isZoomed = dom.lightboxImg.classList.toggle("menu-poster-zoomed");
  dom.lightboxImg
    .closest(".lightbox-dialog")
    ?.classList.toggle("menu-poster-zoomed", isZoomed);
  dom.lightboxImg.setAttribute(
    "aria-label",
    isZoomed ? "Zoom out on the original menu" : "Zoom in on the original menu"
  );
}

function isValidIndianMobile(raw) {
  const digits = raw.replace(/\D/g, "");
  return digits.length === 10 || (digits.length === 12 && digits.startsWith("91"));
}

function showFormError(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
}

function clearFormError(el) {
  if (!el) return;
  el.textContent = "";
  el.hidden = true;
}

function buildWhatsAppUrl(text) {
  return `https://wa.me/${RESTAURANT_INFO.whatsappInternational}?text=${encodeURIComponent(text)}`;
}

async function copyTextToClipboard(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    showToast("Copy unavailable in this browser — please select and copy manually.");
  }
}

function validateCheckoutForm() {
  const { entries } = getCartTotals();
  if (entries.length === 0) {
    return "Your cart is empty. Please add at least one item.";
  }

  const name = dom.customerNameInput?.value.trim() || "";
  const phone = dom.customerPhoneInput?.value.trim() || "";
  const fulfillment = getSelectedFulfillment();
  const address = dom.customerAddressInput?.value.trim() || "";

  if (name.length < 2) {
    return "Please enter your name.";
  }
  if (!isValidIndianMobile(phone)) {
    return "Please enter a valid 10-digit mobile number.";
  }
  if (fulfillment === "Delivery" && address.length < 6) {
    return "Please enter your complete delivery address.";
  }
  return null;
}

function bindEvents() {
  // Sticky header shadow + active nav highlighting on scroll
  window.addEventListener("scroll", () => {
    dom.header?.classList.toggle("scrolled", window.scrollY > 12);
    const sections = document.querySelectorAll("main section[id]");
    const scrollPos = window.scrollY + 130;
    let activeId = "home";
    sections.forEach((sec) => {
      if (sec.offsetTop <= scrollPos) {
        activeId = sec.id;
      }
    });
    document.querySelectorAll(".desktop-nav .nav-link").forEach((link) => {
      const target = link.getAttribute("href")?.replace("#", "");
      link.classList.toggle("active", target === activeId);
    });
  });

  // Delegated click handler for cart add/qty/remove & lightbox triggers
  document.addEventListener("click", (event) => {
    const addBtn = event.target.closest("[data-add-id]");
    if (addBtn) {
      addToCart(addBtn.dataset.addId, 1);
      return;
    }

    const qtyBtn = event.target.closest("[data-qty-delta]");
    if (qtyBtn) {
      const id = qtyBtn.dataset.productId;
      const delta = Number(qtyBtn.dataset.qtyDelta);
      addToCart(id, delta);
      return;
    }

    const removeBtn = event.target.closest("[data-remove-id]");
    if (removeBtn) {
      removeFromCart(removeBtn.dataset.removeId);
      return;
    }

    const categoryTab = event.target.closest("[data-category]");
    if (categoryTab) {
      state.activeCategory = categoryTab.dataset.category;
      renderCategoryTabs();
      renderFullMenu();
      return;
    }

    const lightboxTrigger = event.target.closest("[data-lightbox-src]");
    if (lightboxTrigger) {
      openLightbox(
        lightboxTrigger.dataset.lightboxSrc,
        lightboxTrigger.dataset.lightboxTitle,
        lightboxTrigger.hasAttribute("data-lightbox-zoom")
      );
    }
  });

  // Timing pills
  dom.timingPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      state.activeTiming = pill.dataset.timing;
      dom.timingPills.forEach((p) => p.classList.toggle("active", p === pill));
      renderFullMenu();
    });
  });

  // Search input
  dom.searchInput?.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    renderFullMenu();
  });

  // Reset filters
  dom.resetFiltersBtn?.addEventListener("click", () => {
    state.activeCategory = "all";
    state.activeTiming = "all";
    state.searchQuery = "";
    if (dom.searchInput) dom.searchInput.value = "";
    dom.timingPills.forEach((p) =>
      p.classList.toggle("active", p.dataset.timing === "all")
    );
    renderCategoryTabs();
    renderFullMenu();
  });

  // Cart drawer open/close
  dom.headerCartBtn?.addEventListener("click", openCartDrawer);
  dom.mobileStickyOpenBtn?.addEventListener("click", openCartDrawer);
  dom.closeCartBtn?.addEventListener("click", closeCartDrawer);
  dom.cartBackdrop?.addEventListener("click", closeCartDrawer);
  dom.clearCartBtn?.addEventListener("click", () => {
    clearCart();
    showToast("Cart cleared");
  });

  dom.emptyBrowseMenuBtn?.addEventListener("click", () => {
    closeCartDrawer();
    document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
  });

  dom.emptyAddThaliBtn?.addEventListener("click", () => {
    addToCart(UNLIMITED_THALI.id, 1);
  });

  // Mobile nav drawer
  dom.mobileMenuToggle?.addEventListener("click", openMobileNav);
  dom.mobileNavClose?.addEventListener("click", closeMobileNav);
  dom.mobileNavBackdrop?.addEventListener("click", closeMobileNav);
  document.querySelectorAll(".mobile-nav-link").forEach((link) => {
    link.addEventListener("click", closeMobileNav);
  });

  // Lightbox close
  dom.lightboxCloseBtn?.addEventListener("click", closeLightbox);
  dom.lightboxBackdrop?.addEventListener("click", closeLightbox);
  dom.lightboxImg?.addEventListener("click", toggleMenuPosterZoom);
  dom.lightboxImg?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleMenuPosterZoom();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeLightbox();
      closeCartDrawer();
      closeMobileNav();
    }
  });

  // Checkout live preview & conditional address
  dom.fulfillmentRadios.forEach((radio) => {
    radio.addEventListener("change", syncFulfillmentVisibility);
  });

  [
    dom.customerNameInput,
    dom.customerPhoneInput,
    dom.customerAddressInput,
    dom.orderNotesInput,
  ].forEach((input) => {
    input?.addEventListener("input", () => {
      clearFormError(dom.checkoutError);
      updateWhatsAppPreview();
    });
  });

  dom.copyOrderMsgBtn?.addEventListener("click", () => {
    const error = validateCheckoutForm();
    if (error) {
      showFormError(dom.checkoutError, error);
      return;
    }
    clearFormError(dom.checkoutError);
    copyTextToClipboard(
      buildWhatsAppOrderMessage(),
      "Formatted order message copied!"
    );
  });

  dom.checkoutForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const error = validateCheckoutForm();
    if (error) {
      showFormError(dom.checkoutError, error);
      return;
    }
    clearFormError(dom.checkoutError);
    const message = buildWhatsAppOrderMessage();
    const url = buildWhatsAppUrl(message);
    window.open(url, "_blank", "noopener,noreferrer");
    showToast("Opening WhatsApp with your formatted order...");
  });

  // Catering enquiry form
  dom.cateringForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const orderType = document.getElementById("catering-type")?.value || "Corporate Order";
    const guests = document.getElementById("catering-guests")?.value.trim() || "";
    const name = document.getElementById("catering-name")?.value.trim() || "";
    const phone = document.getElementById("catering-phone")?.value.trim() || "";
    const notes = document.getElementById("catering-notes")?.value.trim() || "";

    if (name.length < 2) {
      showFormError(dom.cateringError, "Please enter your name.");
      return;
    }
    if (!isValidIndianMobile(phone)) {
      showFormError(dom.cateringError, "Please enter a valid 10-digit mobile number.");
      return;
    }
    clearFormError(dom.cateringError);

    const lines = [
      `*${RESTAURANT_INFO.nameEn} (${RESTAURANT_INFO.nameGu})*`,
      `*${orderType} Enquiry*`,
      ``,
      `*Name:* ${name}`,
      `*Mobile:* ${phone}`,
    ];
    if (guests) lines.push(`*Approx. Guests / Plates:* ${guests}`);
    if (notes) lines.push(`*Details / Notes:* ${notes}`);
    lines.push(``, `Please share availability and menu options. Thank you!`);

    const url = buildWhatsAppUrl(lines.join("\n"));
    window.open(url, "_blank", "noopener,noreferrer");
    showToast("Opening WhatsApp for your catering enquiry...");
  });

  // Copy Instagram handle
  dom.copyInstagramBtn?.addEventListener("click", () => {
    copyTextToClipboard(
      RESTAURANT_INFO.instagramHandle,
      `Copied ${RESTAURANT_INFO.instagramHandle}`
    );
  });
}

function init() {
  renderCategoryTabs();
  renderPopularMenu();
  renderThaliSection();
  renderFullMenu();
  renderGallery();
  renderCartDrawer();
  syncFulfillmentVisibility();
  bindEvents();
}

init();
