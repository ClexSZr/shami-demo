(() => {
  const DATA = window.SHAMI_DATA;
  if (!DATA) return;

  const ROOT = document.body.dataset.root || "./";
  const url = (p) => ROOT + String(p).replace(/^\/+/, "");

  let lang = localStorage.getItem("shami_lang") || "ar";
  if (lang !== "ar" && lang !== "en") lang = "ar";

  const t = (key) => (DATA.i18n[lang] && DATA.i18n[lang][key]) || key;

  const phoneSpan = (tel) =>
    `<span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">${tel}</span>`;

  const formatInlinePhones = (str) =>
    String(str).replace(/\+\d[\d\s]{7,}/g, (m) => phoneSpan(m.trim()));

  function formatSpecValue(row, val) {
    const enKey = (row.en || "").toLowerCase();
    if (enKey.includes("sku")) {
      return `<span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">${val}</span>`;
    }
    if (enKey === "dimensions" || enKey === "weight") {
      if (lang === "en") {
        return `<span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">${val}</span>`;
      }
      return String(val).replace(/(\d+(?:\.\d+)?(?:\s*×\s*\d+(?:\.\d+)?)*)/g, (m) =>
        `<span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">${m}</span>`
      );
    }
    return formatInlinePhones(val);
  }

  /* ================= PERSISTENT ORDER CART & WISHLIST ================= */
  const CART_KEY = "shami_cart_v1";
  const WISH_KEY = "shami_wish_v1";

  function loadJson(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || "null");
      return Array.isArray(v) ? v : fallback;
    } catch {
      return fallback;
    }
  }
  function saveCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateHeaderBadges();
    renderCartDrawer();
  }
  function saveWish(slugs) {
    localStorage.setItem(WISH_KEY, JSON.stringify(slugs));
    updateHeaderBadges();
  }
  function getCart() { return loadJson(CART_KEY, []); }
  function getWish() { return loadJson(WISH_KEY, []); }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toastMsg");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
      el.hidden = true;
    }, 2200);
  }

  function addToCartItem({ slug, sku, nameAr, nameEn, colorAr, colorEn, img, qty = 1, isSwitch = false }) {
    const cart = getCart();
    const key = `${slug}::${sku || ""}::${colorAr || ""}`;
    const existing = cart.find((x) => x.key === key);
    if (existing) existing.qty += Math.max(1, Number(qty) || 1);
    else {
      cart.push({
        key,
        slug,
        sku: sku || "",
        nameAr,
        nameEn: nameEn || nameAr,
        colorAr: colorAr || "",
        colorEn: colorEn || colorAr || "",
        img: img || "/assets/tija-717-ti.webp",
        qty: Math.max(1, Number(qty) || 1),
        isSwitch: !!isSwitch
      });
    }
    saveCart(cart);
    fireLeadConversion("add_to_cart", sku || nameEn || nameAr);
    showToast(lang === "ar" ? `تمت الإضافة إلى سلة الطلبات: ${nameAr}` : `Added to Order Cart: ${nameEn || nameAr}`);
  }

  function toggleWishSlug(slug) {
    const wish = getWish();
    const idx = wish.indexOf(slug);
    if (idx === -1) {
      wish.push(slug);
      saveWish(wish);
      showToast(t("card.saved"));
      return true;
    }
    wish.splice(idx, 1);
    saveWish(wish);
    return false;
  }

  function updateHeaderBadges() {
    const cartTotal = getCart().reduce((s, x) => s + (Number(x.qty) || 1), 0);
    const wishTotal = getWish().length;
    const cb = document.getElementById("cartBadge");
    const wb = document.getElementById("wishBadge");
    const dc = document.getElementById("cartDrawerCount");
    if (cb) {
      cb.textContent = String(cartTotal);
      cb.classList.toggle("has-items", cartTotal > 0);
    }
    if (wb) {
      wb.textContent = String(wishTotal);
      wb.classList.toggle("has-items", wishTotal > 0);
    }
    if (dc) dc.textContent = String(cartTotal);
  }

  /* ================= CONVERSION TRACKING & WHATSAPP / EMAIL ================= */
  function fireLeadConversion(type, label, extra = {}) {
    if (typeof window.fbq === "function") {
      window.fbq("track", "Lead", {
        content_name: label,
        content_category: extra.category || "Shami Appliances",
        method: type,
        governorate: extra.gov || ""
      });
    }
    if (typeof window.gtag === "function") {
      window.gtag("event", "generate_lead", {
        event_category: "engagement",
        event_label: label,
        method: type
      });
    }
  }

  function buildWhatsAppUrl({ name, model, color, gov, note, customLines }) {
    const lines = customLines || (lang === "ar"
      ? [
          "مرحباً شركة شامي للأجهزة الكهربائية، أود الاستفسار عن السعر وأقرب نقطة بيع:",
          `- المنتج: ${name}${model ? " (" + model + ")" : ""}`,
          color ? `- اللون / الإصدار: ${color}` : null,
          gov ? `- المنطقة: ${gov}` : null,
          note ? `- ملاحظة: ${note}` : null,
          "(ملاحظة تجريبية: رسالة معاينة من النسخة التفاعلية المقترحة لموقع شركة شامي)"
        ]
      : [
          "Hello Shami Co., I would like to inquire about price and nearest sales point:",
          `- Product: ${name}${model ? " (" + model + ")" : ""}`,
          color ? `- Finish / Edition: ${color}` : null,
          gov ? `- Region: ${gov}` : null,
          note ? `- Note: ${note}` : null,
          "(Preview note: Demo inquiry from the interactive redesign preview for Shami Co.)"
        ]);
    const msg = lines.filter(Boolean).join("\n");
    return `https://wa.me/${DATA.whatsappNumber}?text=${encodeURIComponent(msg)}`;
  }

  function openWhatsApp(payload) {
    fireLeadConversion("whatsapp", payload.model || payload.name || "cart", payload);
    window.open(buildWhatsAppUrl(payload), "_blank", "noopener");
  }

  function buildCartMessage(countryLabel, note) {
    const cart = getCart();
    const header = lang === "ar"
      ? "مرحباً شركة شامي للأجهزة الكهربائية، أرجو تزويدي بعرض سعر وتوفر سلة الطلبات التالية:"
      : "Hello Shami Co., please send pricing and availability for the following Order Cart:";
    const rows = cart.map((item, idx) => {
      const nm = lang === "ar" ? item.nameAr : item.nameEn;
      const cl = lang === "ar" ? item.colorAr : item.colorEn;
      return `${idx + 1}. ${nm}${item.sku ? " [" + item.sku + "]" : ""}${cl ? " - " + cl : ""} × ${item.qty}`;
    });
    return [
      header,
      ...rows,
      countryLabel ? (lang === "ar" ? `الدولة / السوق: ${countryLabel}` : `Country / Market: ${countryLabel}`) : null,
      note ? (lang === "ar" ? `ملاحظة: ${note}` : `Note: ${note}`) : null,
      lang === "ar"
        ? "(ملاحظة تجريبية: رسالة معاينة من النسخة التفاعلية المقترحة لموقع شركة شامي)"
        : "(Preview note: Demo cart inquiry from the interactive preview for Shami Co.)"
    ].filter(Boolean);
  }

  function submitCartViaWhatsApp(countryLabel, note) {
    if (!getCart().length) return;
    openWhatsApp({
      name: "Order Cart",
      model: `${getCart().length} items`,
      gov: countryLabel,
      customLines: buildCartMessage(countryLabel, note)
    });
  }

  function submitCartViaEmail(countryLabel, note) {
    if (!getCart().length) return;
    fireLeadConversion("email_quote", `${getCart().length} items`, { gov: countryLabel });
    const subject = lang === "ar" ? "طلب عرض سعر - سلة منتجات شامي" : "Quote Request - SHAMI Order Cart";
    const body = buildCartMessage(countryLabel, note).join("\n");
    window.location.href = `mailto:${DATA.officialEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function getNearestPoint(govId) {
    if (govId === "jordan") {
      const m = DATA.regionalDealers.jordan.mainPoints[0];
      return { name: lang === "ar" ? m.cityAr : m.cityEn, addr: lang === "ar" ? m.addrAr : m.addrEn, tel: m.displayTel };
    }
    if (govId === "egypt") {
      const m = DATA.regionalDealers.egypt.mainPoints[0];
      return { name: lang === "ar" ? m.cityAr : m.cityEn, addr: lang === "ar" ? m.addrAr : m.addrEn, tel: m.displayTel };
    }
    if (govId === "iraq") {
      const m = DATA.regionalDealers.iraq.mainPoints[0];
      return { name: lang === "ar" ? m.cityAr : m.cityEn, addr: lang === "ar" ? m.addrAr : m.addrEn, tel: m.displayTel };
    }
    const main = DATA.mainSalesPoints.find((m) => m.gov === govId);
    if (main) {
      return { name: lang === "ar" ? main.cityAr : main.cityEn, addr: lang === "ar" ? main.addrAr : main.addrEn, tel: main.displayTel };
    }
    const dealer = DATA.dealers.find((d) => d.gov === govId);
    if (dealer) {
      return { name: lang === "ar" ? dealer.nameAr : dealer.nameEn, addr: lang === "ar" ? dealer.addrAr : dealer.addrEn, tel: dealer.displayTel };
    }
    const fallback = DATA.mainSalesPoints[0];
    return { name: lang === "ar" ? fallback.cityAr : fallback.cityEn, addr: lang === "ar" ? fallback.addrAr : fallback.addrEn, tel: fallback.displayTel };
  }

  function renderProductCard(p) {
    const name = lang === "ar" ? p.nameAr : p.nameEn;
    const tag = lang === "ar" ? p.tagAr : p.tagEn;
    const summary = lang === "ar" ? p.summaryAr : p.summaryEn;
    const wLabel = p.warrantyYears === 3 ? t("card.warranty3") : t("card.warranty1");
    const isSaved = getWish().includes(p.slug);
    return `
      <article class="product-card">
        <div class="p-stage">
          <a href="${url(`products/${p.slug}/`)}" class="p-stage-link">
            ${tag ? `<span class="p-tag">${tag}</span>` : ""}
            <span class="p-warranty-chip">${wLabel}</span>
            <img src="${url(p.gallery[0])}" alt="${name}" loading="lazy" width="320" height="320">
          </a>
          <button type="button" class="p-wish-btn ${isSaved ? "saved" : ""}" data-toggle-wish="${p.slug}" aria-label="${t("card.save")}" aria-pressed="${isSaved}">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
          </button>
        </div>
        <div class="p-swatches" aria-hidden="true">
          ${p.colors.slice(0, 5).map((c) => `<span class="p-swatch-dot" style="background:${c.hex}" title="${lang === "ar" ? c.ar : c.en}"></span>`).join("")}
        </div>
        <div class="p-code"><span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">${p.model}</span></div>
        <h3 class="p-name"><a href="${url(`products/${p.slug}/`)}">${name}</a></h3>
        <p class="p-specs">${summary}</p>
        <div class="p-actions">
          <button type="button" class="btn-card-detail" data-add-cart="${p.slug}">${t("card.addCart")}</button>
          <div class="p-actions-row">
            <a href="${url(`products/${p.slug}/`)}" class="btn-card-spec">${t("card.details")}</a>
            <button type="button" class="btn-card-wa" data-quick-wa="${p.slug}">${t("card.askWa")}</button>
          </div>
        </div>
      </article>
    `;
  }

  function applyStaticI18n() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    const langBtn = document.getElementById("langToggle");
    if (langBtn) langBtn.textContent = lang === "ar" ? "English" : "العربية";

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      const val = DATA.i18n[lang][k];
      if (!val) return;
      if (/\+\d[\d\s]{7,}/.test(val)) el.innerHTML = formatInlinePhones(val);
      else el.textContent = val;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const k = el.getAttribute("data-i18n-placeholder");
      if (DATA.i18n[lang][k]) el.setAttribute("placeholder", DATA.i18n[lang][k]);
    });
    // Sync category labels in nav dropdown and footer
    document.querySelectorAll("[data-cat-link]").forEach((el) => {
      const cat = DATA.categories.find((c) => c.id === el.dataset.catLink);
      if (cat) {
        const nameEl = el.querySelector(".nav-dd-name");
        if (nameEl) nameEl.textContent = lang === "ar" ? cat.nameAr : cat.nameEn;
      }
    });
    document.querySelectorAll("[data-cat-footer]").forEach((el) => {
      const cat = DATA.categories.find((c) => c.id === el.dataset.catFooter);
      if (cat) el.textContent = `${lang === "ar" ? cat.nameAr : cat.nameEn} (${cat.count})`;
    });
  }

  /* ================= CART DRAWER ================= */
  function openCartDrawer() {
    const dr = document.getElementById("cartDrawer");
    const bd = document.getElementById("cartBackdrop");
    if (!dr || !bd) return;
    renderCartDrawer();
    bd.hidden = false;
    dr.classList.add("open");
    dr.setAttribute("aria-hidden", "false");
  }
  function closeCartDrawer() {
    const dr = document.getElementById("cartDrawer");
    const bd = document.getElementById("cartBackdrop");
    if (!dr || !bd) return;
    dr.classList.remove("open");
    dr.setAttribute("aria-hidden", "true");
    bd.hidden = true;
  }
  function renderCartDrawer() {
    const body = document.getElementById("cartDrawerBody");
    const foot = document.getElementById("cartDrawerFoot");
    if (!body || !foot) return;
    const cart = getCart();
    if (!cart.length) {
      body.innerHTML = `
        <div class="cart-empty-box">
          <p>${t("cart.empty")}</p>
          <a href="${url("products/")}" class="btn-shami btn-sm">${t("cart.browse")}</a>
        </div>
      `;
      foot.innerHTML = "";
      return;
    }
    body.innerHTML = cart.map((item) => `
      <div class="cart-item-row">
        <img src="${url(item.img)}" alt="${lang === "ar" ? item.nameAr : item.nameEn}" width="56" height="56">
        <div class="cart-item-info">
          <div class="cart-item-sku mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${item.sku}</div>
          <div class="cart-item-name">${lang === "ar" ? item.nameAr : item.nameEn}</div>
          ${item.colorAr ? `<div class="cart-item-color">${lang === "ar" ? item.colorAr : item.colorEn}</div>` : ""}
          <div class="cart-qty-ctrl">
            <button type="button" data-cart-dec="${item.key}" aria-label="Decrease">-</button>
            <span class="mono">${item.qty}</span>
            <button type="button" data-cart-inc="${item.key}" aria-label="Increase">+</button>
            <button type="button" class="cart-rm-btn" data-cart-rm="${item.key}" aria-label="Remove">×</button>
          </div>
        </div>
      </div>
    `).join("");

    const totalUnits = cart.reduce((s, x) => s + x.qty, 0);
    foot.innerHTML = `
      <div class="cart-foot-summary">
        <span>${t("cart.itemsCount")}</span>
        <strong class="mono">${totalUnits}</strong>
      </div>
      <div class="cart-foot-actions">
        <button type="button" class="btn-wa-primary" id="drawerWaSubmit">${t("cart.sendWa")}</button>
        <button type="button" class="btn-outline" id="drawerMailSubmit">${t("cart.sendEmail")}</button>
        <a href="${url("cart/")}" class="btn-white btn-sm">${t("cart.openPage")}</a>
      </div>
    `;
    const waBtn = document.getElementById("drawerWaSubmit");
    const mailBtn = document.getElementById("drawerMailSubmit");
    if (waBtn) waBtn.addEventListener("click", () => submitCartViaWhatsApp("", ""));
    if (mailBtn) mailBtn.addEventListener("click", () => submitCartViaEmail("", ""));
  }

  /* ================= HOME PAGE ================= */
  let activeSlide = 0;
  let activePickTab = "highlights";
  function initHome() {
    const heroTitle = document.getElementById("heroTitle");
    if (!heroTitle) return;

    const heroLearnLink = document.getElementById("heroLearnLink");
    const waHero = document.getElementById("heroWaCta");
    const heroSpecs = document.getElementById("heroSpecs");
    const heroSku = document.getElementById("heroSku");

    const renderSlide = (idx) => {
      activeSlide = (idx + DATA.heroSlides.length) % DATA.heroSlides.length;
      const s = DATA.heroSlides[activeSlide];
      const copy = s[lang];
      if (waHero) waHero.className = "btn-shami";
      if (heroLearnLink && s.slug) heroLearnLink.href = url(`products/${s.slug}/`);

      document.getElementById("heroLabel").textContent = copy.label;
      if (heroSku) heroSku.textContent = s.dims ? `${s.sku} · ${s.dims}` : (s.sku || "");
      heroTitle.textContent = copy.title;
      document.getElementById("heroSub").textContent = copy.sub;
      if (heroSpecs && Array.isArray(copy.specs)) {
        heroSpecs.innerHTML = copy.specs.map((sp) => `
          <div class="hero-spec-cell" role="listitem">
            <span class="hero-spec-label">${sp.label}</span>
            <span class="hero-spec-val">${sp.val}</span>
          </div>
        `).join("");
      }

      const img = document.getElementById("heroImage");
      img.style.opacity = "0.25";
      img.style.transform = "scale(0.97)";
      setTimeout(() => {
        img.src = url(s.img);
        img.alt = copy.title;
        img.style.opacity = "1";
        img.style.transform = "scale(1)";
      }, 110);

      document.querySelectorAll(".hero-prog-btn").forEach((b, i) => {
        b.classList.toggle("active", i === activeSlide);
        b.setAttribute("aria-selected", String(i === activeSlide));
      });
    };

    const renderPicks = () => {
      const tabWrap = document.getElementById("homePickTabs");
      const grid = document.getElementById("homeBentoGrid");
      if (!tabWrap || !grid) return;

      const tabs = [
        { id: "highlights", label: t("home.picksAll") },
        ...DATA.categories.map((c) => ({ id: c.id, label: `${lang === "ar" ? c.nameAr : c.nameEn} (${c.count})` }))
      ];
      tabWrap.innerHTML = tabs.map((tb) => `
        <button type="button" class="shami-tab ${tb.id === activePickTab ? "active" : ""}" data-pick-tab="${tb.id}" role="tab" aria-selected="${tb.id === activePickTab}">${tb.label}</button>
      `).join("");

      tabWrap.querySelectorAll("[data-pick-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activePickTab = btn.dataset.pickTab;
          renderPicks();
        });
      });

      const list = activePickTab === "highlights"
        ? DATA.products.filter((p) => p.featured).slice(0, 5)
        : DATA.products.filter((p) => p.cat === activePickTab).slice(0, 4);

      grid.className = list.length >= 5 ? "bento-showcase" : "bento-showcase count-4";

      grid.innerHTML = list.map((p, i) => {
        const name = lang === "ar" ? p.nameAr : p.nameEn;
        const tag = lang === "ar" ? p.tagAr : p.tagEn;
        const isBig = list.length >= 5 && i === 0;
        return `
          <article class="bento-card ${isBig ? "featured" : ""}">
            ${tag ? `<span class="bento-badge">${tag}</span>` : ""}
            <a href="${url(`products/${p.slug}/`)}" class="bento-img-wrap">
              <img src="${url(p.gallery[0])}" alt="${name}" loading="lazy" width="320" height="320">
            </a>
            <div class="bento-sku"><span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">${p.model}</span></div>
            <h3 class="bento-title"><a href="${url(`products/${p.slug}/`)}">${name}</a></h3>
            <p class="bento-meta">${lang === "ar" ? p.summaryAr : p.summaryEn}</p>
            <div class="bento-actions">
              <button type="button" class="btn-solid btn-sm" data-add-cart="${p.slug}">${t("card.addCart")}</button>
              <a href="${url(`products/${p.slug}/`)}" class="btn-white btn-sm">${t("card.details")}</a>
              <button type="button" class="btn-wa-primary btn-sm" data-quick-wa="${p.slug}">${t("card.askWa")}</button>
            </div>
          </article>
        `;
      }).join("");
    };

    const renderCategories = () => {
      const el = document.getElementById("homeCategories");
      if (!el) return;
      el.innerHTML = DATA.categories.map((c) => `
        <a href="${url(`products/?category=${c.id}`)}" class="cat-banner-card">
          <img src="${url(c.banner)}" alt="${lang === "ar" ? c.nameAr : c.nameEn}" loading="lazy" width="460" height="345">
          <div class="cat-banner-overlay"></div>
          <div class="cat-banner-content">
            <span>${lang === "ar" ? c.kickerAr : c.kickerEn}</span>
            <h3>${lang === "ar" ? c.nameAr : c.nameEn} <small class="mono">(${c.count})</small></h3>
            <span class="cat-banner-pill">${t("home.catExplore")}</span>
          </div>
        </a>
      `).join("");
    };

    const renderHomeBlog = () => {
      const el = document.getElementById("homeBlogGrid");
      if (!el) return;
      el.innerHTML = DATA.blogPosts.map((post) => `
        <a href="${url(`blog/#${post.slug}`)}" class="blog-card">
          <div class="blog-thumb"><img src="${url(post.img)}" alt="${lang === "ar" ? post.titleAr : post.titleEn}" loading="lazy" width="360" height="240"></div>
          <div class="blog-body">
            <span class="blog-date mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${post.date}</span>
            <h3>${lang === "ar" ? post.titleAr : post.titleEn}</h3>
            <p>${lang === "ar" ? post.excerptAr : post.excerptEn}</p>
          </div>
        </a>
      `).join("");
    };

    document.querySelectorAll(".hero-prog-btn").forEach((b) => {
      b.addEventListener("click", () => renderSlide(Number(b.dataset.slide)));
    });
    const prevBtn = document.getElementById("heroPrev");
    const nextBtn = document.getElementById("heroNext");
    if (prevBtn) prevBtn.addEventListener("click", () => renderSlide(activeSlide - 1));
    if (nextBtn) nextBtn.addEventListener("click", () => renderSlide(activeSlide + 1));

    if (waHero) {
      waHero.addEventListener("click", () => {
        const s = DATA.heroSlides[activeSlide];
        const p = DATA.products.find((x) => x.slug === s.slug);
        openWhatsApp({ name: s[lang].title, model: p ? p.model : "", category: p ? p.cat : "hero" });
      });
    }

    window._rerenderPage = () => {
      renderSlide(activeSlide);
      renderPicks();
      renderCategories();
      renderHomeBlog();
    };
    window._rerenderPage();
  }

  /* ================= FULL 76-PRODUCT STORE PAGE (/products/) ================= */
  function initCatalog() {
    const grid = document.getElementById("catalogGrid");
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    let activeCat = params.get("category") || "all";
    let activeMount = "all";
    let activeTech = "all";
    let searchQ = params.get("q") || "";
    let sortBy = "featured";
    let currentPage = 1;
    const PER_PAGE = 16;

    const searchInput = document.getElementById("catalogSearch");
    const sortSelect = document.getElementById("catalogSort");
    const techSelect = document.getElementById("catalogTech");
    const countEl = document.getElementById("catalogCount");
    const emptyEl = document.getElementById("catalogEmpty");
    const pagEl = document.getElementById("catalogPagination");

    if (searchInput && searchQ) searchInput.value = searchQ;

    const renderPills = () => {
      const wrap = document.getElementById("catalogFilters");
      const items = [
        { id: "all", label: t("catalog.all") },
        ...DATA.categories.map((c) => ({ id: c.id, label: `${lang === "ar" ? c.nameAr : c.nameEn} (${c.count})` }))
      ];
      wrap.innerHTML = items.map((it) => `
        <button type="button" class="filter-pill ${it.id === activeCat ? "active" : ""}" data-cat="${it.id}">${it.label}</button>
      `).join("");
      wrap.querySelectorAll(".filter-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCat = btn.dataset.cat;
          currentPage = 1;
          render();
        });
      });

      const mountWrap = document.getElementById("mountFilters");
      if (mountWrap) {
        const mounts = [
          { id: "all", label: t("catalog.mountAll") },
          { id: "stand", label: t("catalog.mountStand") },
          { id: "tabletop", label: t("catalog.mountTable") },
          { id: "4-inch", label: t("catalog.mount4") },
          { id: "6-inch", label: t("catalog.mount6") },
          { id: "8-inch", label: t("catalog.mount8") },
          { id: "10-inch", label: t("catalog.mount10") },
          { id: "wall-ceiling", label: t("catalog.mountWall") },
          { id: "kitchen", label: t("catalog.mountKitchen") },
          { id: "accessory", label: t("catalog.mountAcc") },
          { id: "electrical", label: t("catalog.mountElec") }
        ];
        mountWrap.innerHTML = `<span class="filter-label">${t("catalog.mountLabel")}</span>` + mounts.map((m) => `
          <button type="button" class="filter-pill sub-pill ${m.id === activeMount ? "active" : ""}" data-mount="${m.id}">${m.label}</button>
        `).join("");
        mountWrap.querySelectorAll("[data-mount]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeMount = btn.dataset.mount;
            currentPage = 1;
            render();
          });
        });
      }
    };

    const render = () => {
      renderPills();
      const q = searchQ.trim().toLowerCase();
      let list = DATA.products.filter((p) => {
        if (activeCat !== "all" && p.cat !== activeCat) return false;
        if (activeMount !== "all" && p.mountType !== activeMount) return false;
        if (activeTech === "warranty3" && p.warrantyYears !== 3) return false;
        if (activeTech === "lg" && p.techTag !== "lg-compressor") return false;
        if (activeTech === "inverter" && p.techTag !== "inverter-dc") return false;
        if (!q) return true;
        return `${p.nameAr} ${p.nameEn} ${p.model} ${p.summaryAr} ${p.summaryEn}`.toLowerCase().includes(q);
      });

      if (sortBy === "name") list = [...list].sort((a, b) => (lang === "ar" ? a.nameAr.localeCompare(b.nameAr, "ar") : a.nameEn.localeCompare(b.nameEn)));
      else if (sortBy === "category") list = [...list].sort((a, b) => a.cat.localeCompare(b.cat));
      else list = [...list].sort((a, b) => a.order - b.order);

      const totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
      if (currentPage > totalPages) currentPage = totalPages;
      const start = (currentPage - 1) * PER_PAGE;
      const pageItems = list.slice(start, start + PER_PAGE);

      countEl.textContent = lang === "ar"
        ? `عرض ${pageItems.length ? start + 1 : 0} - ${start + pageItems.length} من أصل ${list.length} منتجاً (إجمالي الكتالوج: ${DATA.products.length})`
        : `Showing ${pageItems.length ? start + 1 : 0} - ${start + pageItems.length} of ${list.length} products (Total catalog: ${DATA.products.length})`;

      if (!list.length) {
        grid.innerHTML = "";
        if (pagEl) pagEl.innerHTML = "";
        emptyEl.hidden = false;
        return;
      }
      emptyEl.hidden = true;
      grid.innerHTML = pageItems.map(renderProductCard).join("");

      if (pagEl) {
        if (totalPages <= 1) {
          pagEl.innerHTML = "";
        } else {
          pagEl.innerHTML = Array.from({ length: totalPages }, (_, i) => i + 1)
            .map((pg) => `<button type="button" class="page-btn mono ${pg === currentPage ? "active" : ""}" data-page="${pg}">${pg}</button>`)
            .join("");
          pagEl.querySelectorAll("[data-page]").forEach((btn) => {
            btn.addEventListener("click", () => {
              currentPage = Number(btn.dataset.page);
              render();
              window.scrollTo({ top: 180, behavior: "smooth" });
            });
          });
        }
      }
    };

    searchInput.addEventListener("input", (e) => { searchQ = e.target.value; currentPage = 1; render(); });
    sortSelect.addEventListener("change", (e) => { sortBy = e.target.value; currentPage = 1; render(); });
    if (techSelect) techSelect.addEventListener("change", (e) => { activeTech = e.target.value; currentPage = 1; render(); });
    document.getElementById("catalogResetBtn").addEventListener("click", () => {
      activeCat = "all"; activeMount = "all"; activeTech = "all"; searchQ = ""; searchInput.value = "";
      sortBy = "featured"; sortSelect.value = "featured"; if (techSelect) techSelect.value = "all"; currentPage = 1;
      render();
    });

    window._rerenderPage = render;
    render();
  }

  /* ================= PRODUCT DETAIL PAGE (/products/[slug]/) ================= */
  function initProductDetail() {
    const root = document.getElementById("pdpRoot");
    if (!root) return;

    const slug = root.dataset.slug;
    const product = DATA.products.find((p) => p.slug === slug);
    if (!product) return;

    let imgIdx = 0;
    let colorIdx = 0;
    let qty = 1;
    let selectedGovId = "damascus";

    const render = () => {
      const name = lang === "ar" ? product.nameAr : product.nameEn;
      const desc = lang === "ar" ? product.descAr : product.descEn;
      const catObj = DATA.categories.find((c) => c.id === product.cat);
      const catName = catObj ? (lang === "ar" ? catObj.nameAr : catObj.nameEn) : "";
      const activeColor = product.colors[colorIdx] || product.colors[0];
      const activeColorName = lang === "ar" ? activeColor.ar : activeColor.en;
      const activeSku = activeColor.sku || product.model;
      const govObj = DATA.governorates.find((g) => g.id === selectedGovId) || DATA.governorates[0];
      const govLabel = lang === "ar" ? govObj.ar : govObj.en;
      const nearest = getNearestPoint(selectedGovId);
      const isSaved = getWish().includes(product.slug);

      const bcProduct = document.getElementById("pdpBreadcrumbName");
      const bcCat = document.getElementById("pdpBreadcrumbCat");
      if (bcProduct) bcProduct.textContent = name;
      if (bcCat) {
        bcCat.textContent = catName;
        bcCat.href = url(`products/?category=${product.cat}`);
      }

      document.title = lang === "ar" ? `${name} (${activeSku}) | شركة شامي` : `${name} (${activeSku}) | Shami Co.`;
      const wBadge = product.warrantyYears === 3 ? t("pdp.warranty3") : t("pdp.warranty1");

      root.innerHTML = `
        <div class="pdp-grid">
          <div class="pdp-gallery">
            <div class="pdp-main-stage">
              <img id="pdpMainImg" src="${url(product.gallery[imgIdx])}" alt="${name}" width="500" height="500">
              <span class="pdp-slide-count mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${imgIdx + 1} / ${product.gallery.length}</span>
            </div>
            ${product.gallery.length > 1 ? `
              <div class="pdp-thumbs">
                ${product.gallery.map((src, i) => `
                  <button type="button" class="pdp-thumb ${i === imgIdx ? "active" : ""}" data-thumb="${i}" aria-label="${name} view ${i + 1}">
                    <img src="${url(src)}" alt="${name}" width="120" height="120">
                  </button>
                `).join("")}
              </div>
            ` : ""}
          </div>

          <div class="pdp-info">
            <div class="pdp-top-meta">
              <div class="pdp-warranty-badge">${wBadge}</div>
              <button type="button" class="pdp-wish-toggle ${isSaved ? "saved" : ""}" id="pdpWishBtn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                <span>${isSaved ? t("card.saved") : t("card.save")}</span>
              </button>
            </div>
            <div class="pdp-model-code"><span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">SKU: ${activeSku}</span></div>
            <h1 class="pdp-title">${name}</h1>
            <p class="pdp-desc">${desc}</p>

            <div class="pdp-step">
              <div class="pdp-step-head">
                <span class="pdp-step-title">${t("pdp.step1")}</span>
                <span class="pdp-step-val">${activeColorName}</span>
              </div>
              <div class="color-ring-row">
                ${product.colors.map((c, i) => `
                  <button type="button" class="color-ring-btn ${i === colorIdx ? "active" : ""}" data-color="${i}">
                    <span class="color-ring-fill" style="background:${c.hex}"></span>
                    <span>${lang === "ar" ? c.ar : c.en}</span>
                  </button>
                `).join("")}
              </div>
            </div>

            <div class="pdp-step">
              <div class="pdp-step-head">
                <label class="pdp-step-title" for="pdpGov">${t("pdp.step2")}</label>
                <span class="pdp-step-val">${govLabel}</span>
              </div>
              <select id="pdpGov" class="pdp-gov-select">
                ${DATA.governorates.map((g) => `
                  <option value="${g.id}" ${g.id === selectedGovId ? "selected" : ""}>${lang === "ar" ? g.ar : g.en}</option>
                `).join("")}
              </select>
              <div class="nearest-dealer-box">
                <div><strong>${t("pdp.nearestLabel")}</strong> ${nearest.name}</div>
                <div>${nearest.addr} | ${phoneSpan(nearest.tel)}</div>
              </div>
            </div>

            <div class="pdp-summary-card">
              <div class="pdp-summary-line">
                <span>${t("pdp.selected")}</span>
                <span>${activeColorName} | ${govLabel}</span>
              </div>
              <div class="pdp-buy-row">
                <div class="pdp-qty-box">
                  <button type="button" id="pdpQtyDec" aria-label="Decrease">-</button>
                  <span class="mono" id="pdpQtyVal">${qty}</span>
                  <button type="button" id="pdpQtyInc" aria-label="Increase">+</button>
                </div>
                <button type="button" class="btn-shami" id="pdpAddCartBtn">${t("pdp.addToCart")}</button>
              </div>
              <button type="button" class="btn-wa-primary" id="pdpWaBtn">${t("pdp.waCta")}</button>
              <p class="pdp-cta-note">${formatInlinePhones(t("pdp.waNote"))}</p>
            </div>
          </div>
        </div>

        <div class="specs-table-wrap">
          <h2 class="specs-table-head">${t("pdp.specsTitle")}</h2>
          <table class="specs-table">
            <tbody>
              ${product.specs.map((row) => `
                <tr>
                  <th>${lang === "ar" ? row.ar : row.en}</th>
                  <td>${formatSpecValue(row, lang === "ar" ? row.vAr : row.vEn)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;

      root.querySelectorAll("[data-thumb]").forEach((btn) => {
        btn.addEventListener("click", () => { imgIdx = Number(btn.dataset.thumb); render(); });
      });
      root.querySelectorAll("[data-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          colorIdx = Number(btn.dataset.color);
          const targetImg = product.colors[colorIdx]?.imgIdx;
          if (typeof targetImg === "number" && product.gallery[targetImg]) imgIdx = targetImg;
          render();
        });
      });
      document.getElementById("pdpGov").addEventListener("change", (e) => { selectedGovId = e.target.value; render(); });
      document.getElementById("pdpQtyDec").addEventListener("click", () => { qty = Math.max(1, qty - 1); render(); });
      document.getElementById("pdpQtyInc").addEventListener("click", () => { qty += 1; render(); });
      document.getElementById("pdpWishBtn").addEventListener("click", () => { toggleWishSlug(product.slug); render(); });
      document.getElementById("pdpAddCartBtn").addEventListener("click", () => {
        addToCartItem({
          slug: product.slug,
          sku: activeSku,
          nameAr: product.nameAr,
          nameEn: product.nameEn,
          colorAr: activeColor.ar,
          colorEn: activeColor.en,
          img: product.gallery[imgIdx] || product.gallery[0],
          qty
        });
        openCartDrawer();
      });
      document.getElementById("pdpWaBtn").addEventListener("click", () => {
        openWhatsApp({ name, model: activeSku, color: activeColorName, gov: govLabel, category: product.cat });
      });

      const relEl = document.getElementById("pdpRelatedGrid");
      if (relEl) {
        const sameCat = DATA.products.filter((p) => p.slug !== product.slug && p.cat === product.cat);
        relEl.innerHTML = sameCat.slice(0, 4).map(renderProductCard).join("");
      }
    };

    window._rerenderPage = render;
    render();
  }

  /* ================= ELECTRICAL SWITCHES PAGE (/electrical-switches/) ================= */
  function initSwitchesPage() {
    const modGrid = document.getElementById("switchModulesGrid");
    if (!modGrid) return;

    let activeGroup = "all";
    const sd = DATA.switchesData;

    const render = () => {
      const fWrap = document.getElementById("switchGroupFilters");
      const groups = [
        { id: "all", ar: `الكل (${sd.modules.length})`, en: `All (${sd.modules.length})` },
        { id: "switches", ar: "المفاتيح والكبسات", en: "Switches & Push Buttons" },
        { id: "sockets", ar: "أباريز الطاقة 16A", en: "16A Power Sockets" },
        { id: "data", ar: "USB وبيانات و CAT 6", en: "USB, TV & CAT 6 Data" },
        { id: "control", ar: "الديمر والحساسات والملحقات", en: "Dimmers, Sensors & Control" }
      ];
      fWrap.innerHTML = groups.map((g) => `
        <button type="button" class="filter-pill ${g.id === activeGroup ? "active" : ""}" data-sw-group="${g.id}">${lang === "ar" ? g.ar : g.en}</button>
      `).join("");
      fWrap.querySelectorAll("[data-sw-group]").forEach((btn) => {
        btn.addEventListener("click", () => { activeGroup = btn.dataset.swGroup; render(); });
      });

      const mods = activeGroup === "all" ? sd.modules : sd.modules.filter((m) => m.group === activeGroup);
      modGrid.innerHTML = mods.map((m) => {
        const swatches = m.colors.map((code) => {
          const c = sd.moduleColors.find((x) => x.code === code) || { hex: code === "RD" ? "#C53030" : "#CBD5E1", ar: code, en: code };
          return `<span class="p-swatch-dot" style="background:${c.hex}" title="${lang === "ar" ? c.ar : c.en}"></span>`;
        }).join("");
        return `
          <article class="switch-card">
            <div class="switch-card-top">
              <span class="switch-sku mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${m.sku}</span>
              <span class="switch-rating mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${m.rating}</span>
            </div>
            <h3>${lang === "ar" ? m.ar : m.en}</h3>
            <div class="switch-colors">${swatches}</div>
            <button type="button" class="btn-outline btn-sm" data-add-switch="${m.sku}">${t("card.addCart")}</button>
          </article>
        `;
      }).join("");

      modGrid.querySelectorAll("[data-add-switch]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const m = sd.modules.find((x) => x.sku === btn.dataset.addSwitch);
          if (!m) return;
          addToCartItem({
            slug: `switch-${m.sku.toLowerCase()}`,
            sku: m.sku,
            nameAr: `مفتاح / وحدة ${m.ar}`,
            nameEn: `Switch Module ${m.en}`,
            colorAr: m.rating,
            colorEn: m.rating,
            img: "/assets/switches-sheet-1.webp",
            qty: 1,
            isSwitch: true
          });
        });
      });

      const pGrid = document.getElementById("switchPlatesGrid");
      pGrid.innerHTML = sd.plateSeries.map((pl) => `
        <article class="plate-card">
          <div class="switch-card-top">
            <span class="switch-sku mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${pl.codes}</span>
          </div>
          <h3>${lang === "ar" ? pl.nameAr : pl.nameEn}</h3>
          <div class="plate-sizes">${lang === "ar" ? pl.sizesAr : pl.sizesEn}</div>
          <p>${lang === "ar" ? pl.noteAr : pl.noteEn}</p>
          <div class="plate-finishes">
            ${pl.finishes.map((f) => `<span class="finish-chip"><span class="p-swatch-dot" style="background:${f.hex}"></span>${lang === "ar" ? f.ar : f.en}</span>`).join("")}
          </div>
          <button type="button" class="btn-shami btn-sm" data-add-plate="${pl.id}">${t("card.addCart")}</button>
        </article>
      `).join("");
      pGrid.querySelectorAll("[data-add-plate]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pl = sd.plateSeries.find((x) => x.id === btn.dataset.addPlate);
          if (!pl) return;
          addToCartItem({
            slug: `plate-${pl.id}`,
            sku: pl.codes,
            nameAr: pl.nameAr,
            nameEn: pl.nameEn,
            colorAr: pl.sizesAr,
            colorEn: pl.sizesEn,
            img: "/assets/switches-sheet-2.webp",
            qty: 1,
            isSwitch: true
          });
        });
      });

      const sGrid = document.getElementById("switchSheetsGrid");
      sGrid.innerHTML = sd.sheets.map((sh) => `
        <figure class="sheet-card">
          <figcaption>${lang === "ar" ? sh.titleAr : sh.titleEn}</figcaption>
          <a href="${url(sh.src)}" target="_blank" rel="noopener">
            <img src="${url(sh.src)}" alt="${lang === "ar" ? sh.titleAr : sh.titleEn}" loading="lazy">
          </a>
        </figure>
      `).join("");
    };

    window._rerenderPage = render;
    render();
  }

  /* ================= 3D CATALOG & PORTFOLIO PAGE (/catalog/) ================= */
  function initPortfolioPage() {
    const grid = document.getElementById("portfolioGrid");
    if (!grid) return;

    let activeCat = "all";
    const printBtn = document.getElementById("printPortfolioBtn");
    if (printBtn) printBtn.addEventListener("click", () => window.print());

    const render = () => {
      const wrap = document.getElementById("portfolioCatFilters");
      const cats = [
        { id: "all", label: t("catalog.all") },
        ...DATA.categories.map((c) => ({ id: c.id, label: `${lang === "ar" ? c.nameAr : c.nameEn} (${c.count})` }))
      ];
      wrap.innerHTML = cats.map((c) => `
        <button type="button" class="filter-pill ${c.id === activeCat ? "active" : ""}" data-pf-cat="${c.id}">${c.label}</button>
      `).join("");
      wrap.querySelectorAll("[data-pf-cat]").forEach((btn) => {
        btn.addEventListener("click", () => { activeCat = btn.dataset.pfCat; render(); });
      });

      const list = activeCat === "all" ? DATA.products : DATA.products.filter((p) => p.cat === activeCat);
      grid.innerHTML = list.map((p) => {
        const name = lang === "ar" ? p.nameAr : p.nameEn;
        const catObj = DATA.categories.find((c) => c.id === p.cat);
        const catName = catObj ? (lang === "ar" ? catObj.nameAr : catObj.nameEn) : "";
        return `
          <article class="portfolio-row-card">
            <a href="${url(`products/${p.slug}/`)}" class="portfolio-thumb">
              <img src="${url(p.gallery[0])}" alt="${name}" loading="lazy" width="120" height="120">
            </a>
            <div class="portfolio-info">
              <div class="portfolio-top">
                <span class="switch-sku mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${p.model}</span>
                <span class="branch-gov-pill">${catName}</span>
              </div>
              <h3><a href="${url(`products/${p.slug}/`)}">${name}</a></h3>
              <p>${lang === "ar" ? p.summaryAr : p.summaryEn}</p>
            </div>
            <div class="portfolio-actions">
              <button type="button" class="btn-shami btn-sm" data-add-cart="${p.slug}">${t("card.addCart")}</button>
              <a href="${url(`products/${p.slug}/`)}" class="btn-outline btn-sm">${t("card.details")}</a>
            </div>
          </article>
        `;
      }).join("");
    };

    window._rerenderPage = render;
    render();
  }

  /* ================= MULTI-COUNTRY DEALERS PAGE (/dealers/) ================= */
  function initDealersPage() {
    const tabsWrap = document.getElementById("countryTabs");
    const content = document.getElementById("countryContent");
    if (!tabsWrap || !content) return;

    const countryOrder = ["syria", "jordan", "iraq", "egypt", "other"];
    let activeCountry = "syria";
    let activeCity = "all";
    let dealerQuery = "";

    const renderCountry = () => {
      tabsWrap.innerHTML = countryOrder.map((cid) => {
        const c = DATA.regionalDealers[cid];
        const count = c.mainPoints.length + c.dealers.length;
        return `
          <button type="button" class="country-tab ${cid === activeCountry ? "active" : ""}" data-country="${cid}" role="tab" aria-selected="${cid === activeCountry}">
            <span>${lang === "ar" ? c.nameAr : c.nameEn}</span>
            ${count ? `<span class="country-tab-count mono">${count}</span>` : ""}
          </button>
        `;
      }).join("");
      tabsWrap.querySelectorAll("[data-country]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCountry = btn.dataset.country;
          activeCity = "all";
          dealerQuery = "";
          renderCountry();
        });
      });

      const c = DATA.regionalDealers[activeCountry];
      if (activeCountry === "other") {
        content.innerHTML = `
          <div class="export-card">
            <h2>${lang === "ar" ? "التصدير والموزعون في الدول الأخرى" : "Export & International Distribution"}</h2>
            <p>${lang === "ar"
              ? "ليس لدينا نقاط بيع معتمدة في الدول الأخرى حالياً، لكن يسعدنا استقبال طلبات التصدير والوكالات التجارية مباشرة عبر الهاتف أو واتساب أو النموذج أدناه."
              : "We do not currently list retail showrooms in other countries, but our export desk handles distributor and wholesale orders directly via phone, WhatsApp, or the form below."}</p>
            <div class="export-actions">
              <a href="tel:${c.hotlineHref}" class="btn-outline">${phoneSpan(c.hotline)}</a>
              <a href="${buildWhatsAppUrl({ name: lang === "ar" ? "طلب تصدير / اعتماد موزع دولي" : "International Export / Distributor Inquiry" })}" target="_blank" rel="noopener" class="btn-wa-primary">${t("dealers.wa")}</a>
              <a href="${url("contact/")}" class="btn-shami">${t("nav.contact")}</a>
            </div>
          </div>
        `;
        return;
      }

      const mainHtml = c.mainPoints.length ? `
        <div class="section-header" style="margin-top:8px">
          <h2 class="section-title">${t("dealers.mainTitle")} - ${lang === "ar" ? c.nameAr : c.nameEn}</h2>
        </div>
        <div class="branches-grid">
          ${c.mainPoints.map((m) => {
            const city = lang === "ar" ? m.cityAr : m.cityEn;
            const addr = lang === "ar" ? m.addrAr : m.addrEn;
            const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.mapQuery)}`;
            const waUrl = buildWhatsAppUrl({ name: lang === "ar" ? `استفسار عن نقطة بيع ${m.cityAr}` : `Inquiry for ${m.cityEn}`, gov: city });
            return `
              <article class="branch-card main-point">
                <div class="branch-head">
                  <h3 class="branch-city">${city}</h3>
                  ${m.hq ? `<span class="branch-badge">${t("dealers.hq")}</span>` : ""}
                </div>
                <p class="branch-addr">${addr}</p>
                <div class="branch-actions">
                  <a href="tel:${m.tel}" class="branch-btn-call">${phoneSpan(m.displayTel)}</a>
                  <a href="${waUrl}" target="_blank" rel="noopener" class="branch-btn-wa">${t("dealers.wa")}</a>
                  <a href="${mapUrl}" target="_blank" rel="noopener" class="branch-btn-map">${t("dealers.map")}</a>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      ` : "";

      let dealersHtml = "";
      if (c.dealers.length) {
        const cities = [...new Map(c.dealers.map((d) => [d.cityAr, { ar: d.cityAr, en: d.cityEn }])).values()];
        const q = dealerQuery.trim().toLowerCase();
        const filtered = c.dealers.filter((d) => {
          if (activeCity !== "all" && d.cityAr !== activeCity) return false;
          if (!q) return true;
          return `${d.nameAr} ${d.nameEn} ${d.addrAr} ${d.addrEn} ${d.cityAr} ${d.cityEn} ${d.displayTel}`.toLowerCase().includes(q);
        });

        dealersHtml = `
          <div class="dealers-sub-block">
            <div class="section-header">
              <h2 class="section-title">${t("dealers.authorizedTitle")} (${filtered.length})</h2>
              <input type="search" id="dealerSearchInput" class="catalog-search-input" value="${dealerQuery}" placeholder="${t("dealers.searchPh")}" aria-label="Search dealers">
            </div>
            <div class="filter-pills" id="dealerCityPills" style="margin-bottom:20px">
              <button type="button" class="filter-pill ${activeCity === "all" ? "active" : ""}" data-city="all">${t("dealers.filterAll")} (${c.dealers.length})</button>
              ${cities.map((ct) => {
                const cnt = c.dealers.filter((d) => d.cityAr === ct.ar).length;
                return `<button type="button" class="filter-pill ${activeCity === ct.ar ? "active" : ""}" data-city="${ct.ar}">${lang === "ar" ? ct.ar : ct.en} (${cnt})</button>`;
              }).join("")}
            </div>
            <div class="branches-grid">
              ${filtered.map((d) => {
                const cityLabel = lang === "ar" ? d.cityAr : d.cityEn;
                const name = lang === "ar" ? d.nameAr : d.nameEn;
                const addr = lang === "ar" ? d.addrAr : d.addrEn;
                const waUrl = buildWhatsAppUrl({ name: lang === "ar" ? `استفسار عن توفر منتجات شامي لدى ${d.nameAr}` : `Availability at ${d.nameEn}`, gov: cityLabel });
                return `
                  <article class="branch-card">
                    <div class="branch-head">
                      <h3 class="branch-city">${name}</h3>
                      <span class="branch-gov-pill">${cityLabel}</span>
                    </div>
                    <p class="branch-addr">${addr}</p>
                    <div class="branch-actions">
                      <a href="tel:${d.tel}" class="branch-btn-call">${phoneSpan(d.displayTel)}</a>
                      <a href="${waUrl}" target="_blank" rel="noopener" class="branch-btn-wa">${t("dealers.wa")}</a>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          </div>
        `;
      }

      content.innerHTML = mainHtml + dealersHtml;

      const sInp = document.getElementById("dealerSearchInput");
      if (sInp) {
        sInp.addEventListener("input", (e) => {
          dealerQuery = e.target.value;
          const pos = sInp.selectionStart;
          renderCountry();
          const next = document.getElementById("dealerSearchInput");
          if (next) { next.focus(); next.setSelectionRange(pos, pos); }
        });
      }
      content.querySelectorAll("[data-city]").forEach((btn) => {
        btn.addEventListener("click", () => { activeCity = btn.dataset.city; renderCountry(); });
      });
    };

    const renderWarrantySelects = () => {
      const govSel = document.getElementById("warrantyGov");
      if (govSel) {
        const prevVal = govSel.value || "damascus";
        govSel.innerHTML = DATA.governorates.map((g) => `<option value="${g.id}">${lang === "ar" ? g.ar : g.en}</option>`).join("");
        govSel.value = prevVal;
      }
      const catSel = document.getElementById("warrantyCat");
      if (catSel) {
        const prevCat = catSel.value || DATA.categories[0].id;
        catSel.innerHTML = DATA.categories.map((c) => `<option value="${c.id}">${lang === "ar" ? c.nameAr : c.nameEn}</option>`).join("");
        catSel.value = prevCat;
      }
      const typeSel = document.getElementById("warrantyType");
      if (typeSel) {
        const prevT = typeSel.value || "warranty";
        const types = lang === "ar"
          ? [
              { id: "warranty", l: "استعلام كفالة وصيانة" },
              { id: "dealer", l: "السؤال عن أقرب نقطة بيع" },
              { id: "wholesale", l: "طلب جملة / اعتماد موزع" },
              { id: "export", l: "طلب تصدير دولي" }
            ]
          : [
              { id: "warranty", l: "Warranty & Maintenance Service" },
              { id: "dealer", l: "Nearest Sales Point Inquiry" },
              { id: "wholesale", l: "Wholesale / Dealer Partnership" },
              { id: "export", l: "International Export Inquiry" }
            ];
        typeSel.innerHTML = types.map((x) => `<option value="${x.id}">${x.l}</option>`).join("");
        typeSel.value = prevT;
      }
    };

    const form = document.getElementById("warrantyInquiryForm");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const typeText = document.getElementById("warrantyType").selectedOptions[0]?.textContent || "";
        const catText = document.getElementById("warrantyCat").selectedOptions[0]?.textContent || "";
        const govText = document.getElementById("warrantyGov").selectedOptions[0]?.textContent || "";
        const noteText = (document.getElementById("warrantyNote").value || "").trim();
        openWhatsApp({ name: `${typeText} | ${catText}`, gov: govText, note: noteText, category: "service-warranty" });
      });
    }

    window._rerenderPage = () => { renderCountry(); renderWarrantySelects(); };
    window._rerenderPage();
  }

  /* ================= ABOUT US PAGE (/about/) ================= */
  function initAboutPage() {
    const storyRoot = document.getElementById("aboutStoryRoot");
    const facGrid = document.getElementById("factoriesGrid");
    if (!storyRoot || !facGrid) return;

    const ad = DATA.aboutData;
    const render = () => {
      const paras = lang === "ar" ? ad.storyAr : ad.storyEn;
      storyRoot.innerHTML = `
        <div class="about-story-copy">
          <div class="hero-eyebrow mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">EST. 1959 · DAMASCUS · IRBID · 10TH OF RAMADAN</div>
          ${paras.map((p) => `<p>${p}</p>`).join("")}
          <div class="about-motto">${lang === "ar" ? "«نحو حياة أفضل...»" : '"Upgrade Your Lifestyle..."'}</div>
        </div>
        <figure class="founder-card">
          <img src="${url(ad.founderImg)}" alt="${t("about.founderName")}" width="320" height="360">
          <figcaption>
            <strong>${t("about.founderName")}</strong>
            <span>${t("about.founderRole")}</span>
          </figcaption>
        </figure>
      `;

      facGrid.innerHTML = ad.factories.map((f, i) => `
        <article class="factory-card">
          <div class="heritage-top">
            <span class="heritage-num">0${i + 1}</span>
            <span class="branch-gov-pill mono">${lang === "ar" ? f.areaAr : f.areaEn}</span>
          </div>
          <h3>${lang === "ar" ? f.countryAr : f.countryEn}</h3>
          <div class="factory-entity">${lang === "ar" ? f.entityAr : f.entityEn}</div>
          <p class="factory-loc">${lang === "ar" ? f.locationAr : f.locationEn}</p>
          <p class="factory-desc">${lang === "ar" ? f.descAr : f.descEn}</p>
          <div class="factory-phones">
            ${f.phones.map((ph) => `<a href="tel:${ph.href}" class="branch-btn-call"><span>${lang === "ar" ? ph.labelAr : ph.labelEn}:</span> ${phoneSpan(ph.display)}</a>`).join("")}
          </div>
        </article>
      `).join("");
    };
    window._rerenderPage = render;
    render();
  }

  /* ================= FAQ PAGE (/faq/) ================= */
  function initFaqPage() {
    const root = document.getElementById("faqRoot");
    if (!root) return;

    const render = () => {
      root.innerHTML = DATA.faqs.map((item, idx) => `
        <details class="faq-item" ${idx < 2 ? "open" : ""}>
          <summary>
            <span class="faq-num mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${String(idx + 1).padStart(2, "0")}</span>
            <span class="faq-q">${lang === "ar" ? item.qAr : item.qEn}</span>
          </summary>
          <div class="faq-a">${formatInlinePhones(lang === "ar" ? item.aAr : item.aEn)}</div>
        </details>
      `).join("");
    };
    window._rerenderPage = render;
    render();
  }

  /* ================= BLOG PAGE (/blog/) ================= */
  function initBlogPage() {
    const listEl = document.getElementById("blogListGrid");
    const readerEl = document.getElementById("blogReaderCard");
    if (!listEl || !readerEl) return;

    let activeSlug = window.location.hash.replace(/^#/, "") || DATA.blogPosts[0]?.slug || "";

    const render = () => {
      listEl.innerHTML = DATA.blogPosts.map((post) => `
        <article class="blog-card ${post.slug === activeSlug ? "active" : ""}" data-blog-slug="${post.slug}">
          <div class="blog-thumb"><img src="${url(post.img)}" alt="${lang === "ar" ? post.titleAr : post.titleEn}" loading="lazy" width="360" height="240"></div>
          <div class="blog-body">
            <span class="blog-date mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${post.date}</span>
            <h3>${lang === "ar" ? post.titleAr : post.titleEn}</h3>
            <p>${lang === "ar" ? post.excerptAr : post.excerptEn}</p>
            <button type="button" class="btn-outline btn-sm">${lang === "ar" ? "قراءة الدليل الكامل" : "Read Full Guide"}</button>
          </div>
        </article>
      `).join("");

      listEl.querySelectorAll("[data-blog-slug]").forEach((card) => {
        card.addEventListener("click", () => {
          activeSlug = card.dataset.blogSlug;
          window.location.hash = activeSlug;
          render();
          readerEl.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });

      const post = DATA.blogPosts.find((p) => p.slug === activeSlug) || DATA.blogPosts[0];
      if (!post) return;
      readerEl.hidden = false;
      const blocks = lang === "ar" ? post.blocksAr : post.blocksEn;
      readerEl.innerHTML = `
        <div class="blog-reader-head">
          <span class="blog-date mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${post.date}</span>
          <h2>${lang === "ar" ? post.titleAr : post.titleEn}</h2>
        </div>
        <div class="blog-reader-body">
          ${blocks.map((b) => `<${b.tag === "li" ? "p class=\"blog-bullet\"" : b.tag}>${formatInlinePhones(b.text)}</${b.tag === "li" ? "p" : b.tag}>`).join("")}
        </div>
      `;
    };
    window._rerenderPage = render;
    render();
  }

  /* ================= CONTACT PAGE (/contact/) ================= */
  function initContactPage() {
    const form = document.getElementById("contactPageForm");
    const cards = document.getElementById("contactRegionalCards");
    if (!form || !cards) return;

    const countries = [
      { id: "syria", ar: "سوريا", en: "Syria" },
      { id: "jordan", ar: "الأردن", en: "Jordan" },
      { id: "egypt", ar: "مصر", en: "Egypt" },
      { id: "iraq", ar: "العراق", en: "Iraq" },
      { id: "saudi", ar: "المملكة العربية السعودية", en: "Saudi Arabia" },
      { id: "uae", ar: "الإمارات العربية المتحدة", en: "United Arab Emirates" },
      { id: "lebanon", ar: "لبنان", en: "Lebanon" },
      { id: "other", ar: "دولة أخرى", en: "Other Country" }
    ];

    const render = () => {
      const sel = document.getElementById("cCountry");
      if (sel) {
        const prev = sel.value || "syria";
        sel.innerHTML = countries.map((c) => `<option value="${c.id}">${lang === "ar" ? c.ar : c.en}</option>`).join("");
        sel.value = prev;
      }

      const lines = ["syria", "jordan", "egypt", "iraq"].map((cid) => DATA.regionalDealers[cid]);
      cards.innerHTML = lines.map((c) => `
        <article class="branch-card main-point">
          <div class="branch-head">
            <h3 class="branch-city">${lang === "ar" ? c.nameAr : c.nameEn}</h3>
            <span class="branch-gov-pill">${lang === "ar" ? "خط رسمي" : "Official Line"}</span>
          </div>
          <p class="branch-addr" style="min-height:0">${c.mainPoints[0] ? (lang === "ar" ? c.mainPoints[0].addrAr : c.mainPoints[0].addrEn) : ""}</p>
          <div class="branch-actions">
            <a href="tel:${c.hotlineHref}" class="branch-btn-call">${phoneSpan(c.hotline)}</a>
            <a href="${buildWhatsAppUrl({ name: lang === "ar" ? `تواصل مباشر - ${c.nameAr}` : `Direct Contact - ${c.nameEn}` })}" target="_blank" rel="noopener" class="branch-btn-wa">${t("dealers.wa")}</a>
          </div>
        </article>
      `).join("");
    };

    const gather = () => ({
      name: (document.getElementById("cName").value || "").trim(),
      email: (document.getElementById("cEmail").value || "").trim(),
      phone: (document.getElementById("cPhone").value || "").trim(),
      country: document.getElementById("cCountry").selectedOptions[0]?.textContent || "",
      msg: (document.getElementById("cMessage").value || "").trim()
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = gather();
      openWhatsApp({
        name: "Contact Form",
        gov: v.country,
        customLines: [
          lang === "ar" ? "رسالة جديدة من صفحة تواصل معنا (موقع شامي):" : "New message from SHAMI Contact Us page:",
          `- ${v.name} | ${v.email} | ${v.phone}`,
          `- ${v.country}`,
          `- ${v.msg}`
        ]
      });
    });

    const mailBtn = document.getElementById("contactMailBtn");
    if (mailBtn) {
      mailBtn.addEventListener("click", () => {
        const v = gather();
        const body = `${v.name}\n${v.email}\n${v.phone}\n${v.country}\n\n${v.msg}`;
        window.location.href = `mailto:${DATA.officialEmail}?subject=${encodeURIComponent("SHAMI Contact Inquiry")}&body=${encodeURIComponent(body)}`;
      });
    }

    window._rerenderPage = render;
    render();
  }

  /* ================= FULL CART PAGE (/cart/) ================= */
  function initCartPage() {
    const root = document.getElementById("cartPageRoot");
    if (!root) return;

    const render = () => {
      const cart = getCart();
      if (!cart.length) {
        root.innerHTML = `
          <div class="empty-state">
            <p>${t("cart.empty")}</p>
            <a href="${url("products/")}" class="btn-shami">${t("cart.browse")}</a>
          </div>
        `;
        return;
      }
      const totalUnits = cart.reduce((s, x) => s + x.qty, 0);
      root.innerHTML = `
        <div class="cart-page-grid">
          <div class="cart-items-list">
            ${cart.map((item) => `
              <div class="cart-page-row">
                <img src="${url(item.img)}" alt="${lang === "ar" ? item.nameAr : item.nameEn}" width="84" height="84">
                <div class="cart-page-info">
                  <div class="cart-item-sku mono" dir="ltr" style="unicode-bidi:isolate;display:inline-block;">${item.sku}</div>
                  <h3>${item.isSwitch ? (lang === "ar" ? item.nameAr : item.nameEn) : `<a href="${url(`products/${item.slug}/`)}">${lang === "ar" ? item.nameAr : item.nameEn}</a>`}</h3>
                  ${item.colorAr ? `<p>${lang === "ar" ? item.colorAr : item.colorEn}</p>` : ""}
                </div>
                <div class="cart-qty-ctrl">
                  <button type="button" data-cart-dec="${item.key}">-</button>
                  <span class="mono">${item.qty}</span>
                  <button type="button" data-cart-inc="${item.key}">+</button>
                  <button type="button" class="cart-rm-btn" data-cart-rm="${item.key}">×</button>
                </div>
              </div>
            `).join("")}
            <div style="margin-top:12px">
              <button type="button" class="btn-outline btn-sm" id="cartClearBtn">${t("cart.clear")}</button>
            </div>
          </div>

          <div class="warranty-form-card">
            <div class="pdp-summary-line">
              <span>${t("cart.itemsCount")}</span>
              <strong class="mono">${totalUnits}</strong>
            </div>
            <div class="form-field" style="margin-top:14px">
              <label for="cartCountry">${t("cart.countryLabel")}</label>
              <select id="cartCountry">
                ${DATA.governorates.map((g) => `<option value="${g.id}">${lang === "ar" ? g.ar : g.en}</option>`).join("")}
              </select>
            </div>
            <div class="form-field" style="margin-top:12px">
              <label for="cartNote">${t("cart.noteLabel")}</label>
              <input type="text" id="cartNote" placeholder="${t("cart.notePh")}">
            </div>
            <div class="cart-foot-actions" style="margin-top:16px">
              <button type="button" class="btn-wa-primary" id="cartPageWa">${t("cart.sendWa")}</button>
              <button type="button" class="btn-outline" id="cartPageMail">${t("cart.sendEmail")}</button>
            </div>
            <p class="pdp-cta-note" style="margin-top:12px">${formatInlinePhones(t("pdp.waNote"))}</p>
          </div>
        </div>
      `;

      document.getElementById("cartClearBtn").addEventListener("click", () => { saveCart([]); render(); });
      document.getElementById("cartPageWa").addEventListener("click", () => {
        const cLabel = document.getElementById("cartCountry").selectedOptions[0]?.textContent || "";
        const note = (document.getElementById("cartNote").value || "").trim();
        submitCartViaWhatsApp(cLabel, note);
      });
      document.getElementById("cartPageMail").addEventListener("click", () => {
        const cLabel = document.getElementById("cartCountry").selectedOptions[0]?.textContent || "";
        const note = (document.getElementById("cartNote").value || "").trim();
        submitCartViaEmail(cLabel, note);
      });
    };

    window._rerenderPage = render;
    render();
  }

  /* ================= WISHLIST PAGE (/wishlist/) ================= */
  function initWishlistPage() {
    const root = document.getElementById("wishlistPageRoot");
    if (!root) return;

    const render = () => {
      const slugs = getWish();
      const items = slugs.map((s) => DATA.products.find((p) => p.slug === s)).filter(Boolean);
      if (!items.length) {
        root.innerHTML = `
          <div class="empty-state">
            <p>${t("wish.empty")}</p>
            <a href="${url("products/")}" class="btn-shami">${t("cart.browse")}</a>
          </div>
        `;
        return;
      }
      root.innerHTML = `
        <div style="margin-bottom:18px;display:flex;justify-content:flex-end">
          <button type="button" class="btn-shami btn-sm" id="wishMoveAll">${t("wish.moveAll")}</button>
        </div>
        <div class="product-grid">${items.map(renderProductCard).join("")}</div>
      `;
      document.getElementById("wishMoveAll").addEventListener("click", () => {
        items.forEach((p) => addToCartItem({
          slug: p.slug,
          sku: p.model,
          nameAr: p.nameAr,
          nameEn: p.nameEn,
          colorAr: p.colors[0]?.ar || "",
          colorEn: p.colors[0]?.en || "",
          img: p.gallery[0],
          qty: 1
        }));
        openCartDrawer();
      });
    };

    window._rerenderPage = render;
    render();
  }

  /* ================= LEGAL PAGE (/legal/) ================= */
  function initLegalPage() {
    const tabsEl = document.getElementById("legalTabs");
    const docEl = document.getElementById("legalDocRoot");
    if (!tabsEl || !docEl) return;

    let activeTab = window.location.hash === "#privacy" ? "privacy" : "terms";

    const render = () => {
      tabsEl.innerHTML = `
        <button type="button" class="filter-pill ${activeTab === "terms" ? "active" : ""}" data-legal="terms">${lang === "ar" ? DATA.legalData.terms.titleAr : DATA.legalData.terms.titleEn}</button>
        <button type="button" class="filter-pill ${activeTab === "privacy" ? "active" : ""}" data-legal="privacy">${lang === "ar" ? DATA.legalData.privacy.titleAr : DATA.legalData.privacy.titleEn}</button>
      `;
      tabsEl.querySelectorAll("[data-legal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeTab = btn.dataset.legal;
          window.location.hash = activeTab;
          render();
        });
      });

      const doc = DATA.legalData[activeTab];
      const blocks = lang === "ar" ? doc.blocksAr : doc.blocksEn;
      docEl.innerHTML = `
        <h2>${lang === "ar" ? doc.titleAr : doc.titleEn}</h2>
        ${blocks.map((b) => `<${b.tag === "li" ? "p class=\"blog-bullet\"" : b.tag}>${formatInlinePhones(b.text)}</${b.tag === "li" ? "p" : b.tag}>`).join("")}
      `;
    };
    window._rerenderPage = render;
    render();
  }

  /* ================= SHARED HEADER / GLOBAL EVENTS ================= */
  document.addEventListener("DOMContentLoaded", () => {
    applyStaticI18n();
    updateHeaderBadges();

    const govTrigger = document.getElementById("govTrigger");
    const govMenu = document.getElementById("govMenu");
    if (govTrigger && govMenu) {
      govTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = govMenu.classList.toggle("open");
        govTrigger.setAttribute("aria-expanded", String(open));
      });
    }

    const shopTrigger = document.getElementById("shopNavTrigger");
    const shopMenu = document.getElementById("shopNavMenu");
    if (shopTrigger && shopMenu) {
      shopTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = shopMenu.classList.toggle("open");
        shopTrigger.setAttribute("aria-expanded", String(open));
      });
    }

    document.addEventListener("click", () => {
      if (govMenu) { govMenu.classList.remove("open"); govTrigger?.setAttribute("aria-expanded", "false"); }
      if (shopMenu) { shopMenu.classList.remove("open"); shopTrigger?.setAttribute("aria-expanded", "false"); }
    });

    const langBtn = document.getElementById("langToggle");
    if (langBtn) {
      langBtn.addEventListener("click", () => {
        lang = lang === "ar" ? "en" : "ar";
        localStorage.setItem("shami_lang", lang);
        applyStaticI18n();
        renderCartDrawer();
        if (typeof window._rerenderPage === "function") window._rerenderPage();
      });
    }

    const mobileBtn = document.getElementById("mobileMenuBtn");
    const mobileDrawer = document.getElementById("mobileDrawer");
    if (mobileBtn && mobileDrawer) {
      mobileBtn.addEventListener("click", () => {
        const open = mobileDrawer.classList.toggle("open");
        mobileBtn.setAttribute("aria-expanded", String(open));
      });
    }

    const cartBtn = document.getElementById("cartDrawerTrigger");
    const cartClose = document.getElementById("cartDrawerClose");
    const cartBackdrop = document.getElementById("cartBackdrop");
    if (cartBtn) cartBtn.addEventListener("click", openCartDrawer);
    if (cartClose) cartClose.addEventListener("click", closeCartDrawer);
    if (cartBackdrop) cartBackdrop.addEventListener("click", closeCartDrawer);

    document.querySelectorAll(".header-search-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = form.querySelector("input");
        const val = (inp ? inp.value : "").trim();
        window.location.href = val ? url(`products/?q=${encodeURIComponent(val)}`) : url("products/");
      });
    });

    document.body.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-add-cart]");
      if (addBtn) {
        const p = DATA.products.find((x) => x.slug === addBtn.dataset.addCart);
        if (p) {
          addToCartItem({
            slug: p.slug,
            sku: p.model,
            nameAr: p.nameAr,
            nameEn: p.nameEn,
            colorAr: p.colors[0]?.ar || "",
            colorEn: p.colors[0]?.en || "",
            img: p.gallery[0],
            qty: 1
          });
        }
        return;
      }

      const wishBtn = e.target.closest("[data-toggle-wish]");
      if (wishBtn) {
        const saved = toggleWishSlug(wishBtn.dataset.toggleWish);
        wishBtn.classList.toggle("saved", saved);
        wishBtn.setAttribute("aria-pressed", String(saved));
        const svg = wishBtn.querySelector("svg");
        if (svg) svg.setAttribute("fill", saved ? "currentColor" : "none");
        if (document.getElementById("wishlistPageRoot") && typeof window._rerenderPage === "function") {
          window._rerenderPage();
        }
        return;
      }

      const incBtn = e.target.closest("[data-cart-inc]");
      if (incBtn) {
        const cart = getCart();
        const it = cart.find((x) => x.key === incBtn.dataset.cartInc);
        if (it) { it.qty += 1; saveCart(cart); if (document.getElementById("cartPageRoot")) window._rerenderPage(); }
        return;
      }
      const decBtn = e.target.closest("[data-cart-dec]");
      if (decBtn) {
        let cart = getCart();
        const it = cart.find((x) => x.key === decBtn.dataset.cartDec);
        if (it) {
          it.qty -= 1;
          if (it.qty <= 0) cart = cart.filter((x) => x.key !== it.key);
          saveCart(cart);
          if (document.getElementById("cartPageRoot")) window._rerenderPage();
        }
        return;
      }
      const rmBtn = e.target.closest("[data-cart-rm]");
      if (rmBtn) {
        const cart = getCart().filter((x) => x.key !== rmBtn.dataset.cartRm);
        saveCart(cart);
        if (document.getElementById("cartPageRoot")) window._rerenderPage();
        return;
      }

      const waBtn = e.target.closest("[data-quick-wa]");
      if (waBtn) {
        const p = DATA.products.find((x) => x.slug === waBtn.dataset.quickWa);
        if (p) {
          openWhatsApp({
            name: lang === "ar" ? p.nameAr : p.nameEn,
            model: p.model,
            color: p.colors[0] ? (lang === "ar" ? p.colors[0].ar : p.colors[0].en) : "",
            category: p.cat
          });
        }
        return;
      }

      const callLink = e.target.closest("a[href^='tel:']");
      if (callLink) fireLeadConversion("call", callLink.getAttribute("href"));
    });

    initHome();
    initCatalog();
    initProductDetail();
    initSwitchesPage();
    initPortfolioPage();
    initDealersPage();
    initAboutPage();
    initFaqPage();
    initBlogPage();
    initContactPage();
    initCartPage();
    initWishlistPage();
    initLegalPage();
  });
})();
