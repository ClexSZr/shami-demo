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
    return val;
  }

  function fireLeadConversion(type, label, extra = {}) {
    // Meta Pixel #2593433507575301 Lead event hook
    if (typeof window.fbq === "function") {
      window.fbq("track", "Lead", {
        content_name: label,
        content_category: extra.category || "Shami Appliances",
        method: type,
        governorate: extra.gov || ""
      });
    }
    // GA4 G-MS8H5MVW07 conversion event hook
    if (typeof window.gtag === "function") {
      window.gtag("event", "generate_lead", {
        event_category: "engagement",
        event_label: label,
        method: type
      });
    }
  }

  function buildWhatsAppUrl({ name, model, color, gov, note }) {
    const lines = lang === "ar"
      ? [
          "مرحباً شركة شامي للأجهزة الكهربائية، أود الاستفسار عن السعر وأقرب نقطة بيع:",
          `- المنتج: ${name}${model ? " (" + model + ")" : ""}`,
          color ? `- اللون / الإصدار: ${color}` : null,
          gov ? `- المحافظة: ${gov}` : null,
          note ? `- ملاحظة: ${note}` : null,
          "(ملاحظة تجريبية: رسالة معاينة من النسخة التفاعلية المقترحة لموقع شركة شامي)"
        ]
      : [
          "Hello Shami Co., I would like to inquire about price and nearest sales point:",
          `- Product: ${name}${model ? " (" + model + ")" : ""}`,
          color ? `- Finish / Edition: ${color}` : null,
          gov ? `- Governorate: ${gov}` : null,
          note ? `- Note: ${note}` : null,
          "(Preview note: Demo inquiry from the interactive redesign preview for Shami Co.)"
        ];
    const msg = lines.filter(Boolean).join("\n");
    return `https://wa.me/${DATA.whatsappNumber}?text=${encodeURIComponent(msg)}`;
  }

  function openWhatsApp(payload) {
    fireLeadConversion("whatsapp", payload.model || payload.name, payload);
    window.open(buildWhatsAppUrl(payload), "_blank", "noopener");
  }

  function getNearestPoint(govId) {
    const main = DATA.mainSalesPoints.find((m) => m.gov === govId);
    if (main) {
      return {
        name: lang === "ar" ? main.cityAr : main.cityEn,
        addr: lang === "ar" ? main.addrAr : main.addrEn,
        tel: main.displayTel
      };
    }
    const dealer = DATA.dealers.find((d) => d.gov === govId);
    if (dealer) {
      return {
        name: lang === "ar" ? dealer.nameAr : dealer.nameEn,
        addr: lang === "ar" ? dealer.addrAr : dealer.addrEn,
        tel: dealer.displayTel
      };
    }
    const fallback = DATA.mainSalesPoints[0];
    return {
      name: lang === "ar" ? fallback.cityAr : fallback.cityEn,
      addr: lang === "ar" ? fallback.addrAr : fallback.addrEn,
      tel: fallback.displayTel
    };
  }

  function renderProductCard(p) {
    const name = lang === "ar" ? p.nameAr : p.nameEn;
    const tag = lang === "ar" ? p.tagAr : p.tagEn;
    const summary = lang === "ar" ? p.summaryAr : p.summaryEn;
    const wLabel = p.warrantyYears === 3 ? t("card.warranty3") : t("card.warranty1");
    return `
      <article class="product-card">
        <a href="${url(`products/${p.slug}/`)}" class="p-stage">
          ${tag ? `<span class="p-tag">${tag}</span>` : ""}
          <span class="p-warranty-chip">${wLabel}</span>
          <img src="${url(p.gallery[0])}" alt="${name}" loading="lazy" width="320" height="320">
        </a>
        <div class="p-swatches" aria-hidden="true">
          ${p.colors.map((c) => `<span class="p-swatch-dot" style="background:${c.hex}" title="${lang === "ar" ? c.ar : c.en}"></span>`).join("")}
        </div>
        <div class="p-code"><span dir="ltr" style="unicode-bidi:isolate;display:inline-block;" class="mono">${p.model}</span></div>
        <h3 class="p-name"><a href="${url(`products/${p.slug}/`)}">${name}</a></h3>
        <p class="p-specs">${summary}</p>
        <div class="p-actions">
          <a href="${url(`products/${p.slug}/`)}" class="btn-card-detail">${t("card.details")}</a>
          <button type="button" class="btn-card-wa" data-quick-wa="${p.slug}">${t("card.askWa")}</button>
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
      if (/\+\d[\d\s]{7,}/.test(val)) {
        el.innerHTML = formatInlinePhones(val);
      } else {
        el.textContent = val;
      }
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const k = el.getAttribute("data-i18n-placeholder");
      if (DATA.i18n[lang][k]) el.setAttribute("placeholder", DATA.i18n[lang][k]);
    });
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
        heroSpecs.innerHTML = copy.specs
          .map((sp) => `
            <div class="hero-spec-cell" role="listitem">
              <span class="hero-spec-label">${sp.label}</span>
              <span class="hero-spec-val">${sp.val}</span>
            </div>
          `)
          .join("");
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
        ...DATA.categories.map((c) => ({ id: c.id, label: lang === "ar" ? c.nameAr : c.nameEn }))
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

      // Strict category matching with zero cross-category filler
      const list = activePickTab === "highlights"
        ? DATA.products.filter((p) => p.featured).slice(0, 5)
        : DATA.products.filter((p) => p.cat === activePickTab);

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
              <a href="${url(`products/${p.slug}/`)}" class="btn-solid btn-sm">${t("card.details")}</a>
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
            <h3>${lang === "ar" ? c.nameAr : c.nameEn}</h3>
            <span class="cat-banner-pill">${t("home.catExplore")}</span>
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
        openWhatsApp({
          name: s[lang].title,
          model: p ? p.model : "",
          category: p ? p.cat : "hero"
        });
      });
    }

    window._rerenderPage = () => {
      renderSlide(activeSlide);
      renderPicks();
      renderCategories();
    };
    window._rerenderPage();
  }

  /* ================= CATALOG PAGE (/products/) ================= */
  function initCatalog() {
    const grid = document.getElementById("catalogGrid");
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    let activeCat = params.get("category") || "all";
    let activeMount = "all";
    let activeTech = "all";
    let searchQ = params.get("q") || "";
    let sortBy = "featured";

    const searchInput = document.getElementById("catalogSearch");
    const sortSelect = document.getElementById("catalogSort");
    const techSelect = document.getElementById("catalogTech");
    const countEl = document.getElementById("catalogCount");
    const emptyEl = document.getElementById("catalogEmpty");

    if (searchInput && searchQ) searchInput.value = searchQ;

    const renderPills = () => {
      const wrap = document.getElementById("catalogFilters");
      const items = [
        { id: "all", label: t("catalog.all") },
        ...DATA.categories.map((c) => ({ id: c.id, label: lang === "ar" ? c.nameAr : c.nameEn }))
      ];
      wrap.innerHTML = items.map((it) => `
        <button type="button" class="filter-pill ${it.id === activeCat ? "active" : ""}" data-cat="${it.id}">${it.label}</button>
      `).join("");
      wrap.querySelectorAll(".filter-pill").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeCat = btn.dataset.cat;
          render();
        });
      });

      const mountWrap = document.getElementById("mountFilters");
      if (mountWrap) {
        const mounts = [
          { id: "all", label: t("catalog.mountAll") },
          { id: "stand", label: t("catalog.mountStand") },
          { id: "tabletop", label: t("catalog.mountTable") },
          { id: "8-inch", label: t("catalog.mount8") },
          { id: "4-inch", label: t("catalog.mount4") },
          { id: "wall-ceiling", label: t("catalog.mountWall") },
          { id: "kitchen", label: t("catalog.mountKitchen") },
          { id: "electrical", label: t("catalog.mountElec") }
        ];
        mountWrap.innerHTML = `<span class="filter-label">${t("catalog.mountLabel")}</span>` + mounts.map((m) => `
          <button type="button" class="filter-pill sub-pill ${m.id === activeMount ? "active" : ""}" data-mount="${m.id}">${m.label}</button>
        `).join("");
        mountWrap.querySelectorAll("[data-mount]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeMount = btn.dataset.mount;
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

      countEl.textContent = lang === "ar"
        ? `عرض ${list.length} من أصل ${DATA.products.length} منتجاً موثّقاً`
        : `Showing ${list.length} of ${DATA.products.length} verified products`;

      if (!list.length) {
        grid.innerHTML = "";
        emptyEl.hidden = false;
        return;
      }
      emptyEl.hidden = true;
      grid.innerHTML = list.map(renderProductCard).join("");
    };

    searchInput.addEventListener("input", (e) => {
      searchQ = e.target.value;
      render();
    });
    sortSelect.addEventListener("change", (e) => {
      sortBy = e.target.value;
      render();
    });
    if (techSelect) {
      techSelect.addEventListener("change", (e) => {
        activeTech = e.target.value;
        render();
      });
    }
    document.getElementById("catalogResetBtn").addEventListener("click", () => {
      activeCat = "all";
      activeMount = "all";
      activeTech = "all";
      searchQ = "";
      searchInput.value = "";
      sortBy = "featured";
      sortSelect.value = "featured";
      if (techSelect) techSelect.value = "all";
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

      const bcProduct = document.getElementById("pdpBreadcrumbName");
      const bcCat = document.getElementById("pdpBreadcrumbCat");
      if (bcProduct) bcProduct.textContent = name;
      if (bcCat) {
        bcCat.textContent = catName;
        bcCat.href = url(`products/?category=${product.cat}`);
      }

      document.title = lang === "ar"
        ? `${name} (${activeSku}) | شركة شامي`
        : `${name} (${activeSku}) | Shami Co.`;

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
            <div class="pdp-warranty-badge">${wBadge}</div>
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
        btn.addEventListener("click", () => {
          imgIdx = Number(btn.dataset.thumb);
          render();
        });
      });
      root.querySelectorAll("[data-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          colorIdx = Number(btn.dataset.color);
          const targetImg = product.colors[colorIdx]?.imgIdx;
          if (typeof targetImg === "number" && product.gallery[targetImg]) {
            imgIdx = targetImg;
          }
          render();
        });
      });
      document.getElementById("pdpGov").addEventListener("change", (e) => {
        selectedGovId = e.target.value;
        render();
      });
      document.getElementById("pdpWaBtn").addEventListener("click", () => {
        openWhatsApp({
          name,
          model: activeSku,
          color: activeColorName,
          gov: govLabel,
          category: product.cat
        });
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

  /* ================= DEALERS & WARRANTY PAGE (/dealers/) ================= */
  function initDealersPage() {
    const mainGrid = document.getElementById("mainSalesGrid");
    const dealersGrid = document.getElementById("dealersPageGrid");
    if (!mainGrid || !dealersGrid) return;

    let activeGov = "all";

    const render = () => {
      mainGrid.innerHTML = DATA.mainSalesPoints.map((m) => {
        const city = lang === "ar" ? m.cityAr : m.cityEn;
        const addr = lang === "ar" ? m.addrAr : m.addrEn;
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(m.mapQuery)}`;
        const waUrl = buildWhatsAppUrl({
          name: lang === "ar" ? `استفسار عن نقطة بيع ${m.cityAr}` : `Inquiry for ${m.cityEn} Sales Point`,
          gov: city
        });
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
      }).join("");

      const filterWrap = document.getElementById("dealerGovFilters");
      if (filterWrap) {
        const govItems = [
          { id: "all", label: t("dealers.filterAll") },
          ...DATA.governorates.map((g) => {
            const count = DATA.dealers.filter((d) => d.gov === g.id).length;
            return { id: g.id, label: `${lang === "ar" ? g.ar : g.en} (${count})` };
          })
        ];
        filterWrap.innerHTML = govItems.map((it) => `
          <button type="button" class="filter-pill ${it.id === activeGov ? "active" : ""}" data-dealer-gov="${it.id}">${it.label}</button>
        `).join("");
        filterWrap.querySelectorAll("[data-dealer-gov]").forEach((btn) => {
          btn.addEventListener("click", () => {
            activeGov = btn.dataset.dealerGov;
            render();
          });
        });
      }

      const list = activeGov === "all"
        ? DATA.dealers
        : DATA.dealers.filter((d) => d.gov === activeGov);

      dealersGrid.innerHTML = list.map((d) => {
        const govObj = DATA.governorates.find((g) => g.id === d.gov);
        const govLabel = govObj ? (lang === "ar" ? govObj.ar : govObj.en) : "";
        const name = lang === "ar" ? d.nameAr : d.nameEn;
        const addr = lang === "ar" ? d.addrAr : d.addrEn;
        const waUrl = buildWhatsAppUrl({
          name: lang === "ar" ? `استفسار عن توفر منتجات شامي لدى ${d.nameAr}` : `Product availability inquiry at ${d.nameEn}`,
          gov: govLabel
        });
        return `
          <article class="branch-card">
            <div class="branch-head">
              <h3 class="branch-city">${name}</h3>
              <span class="branch-gov-pill">${govLabel}</span>
            </div>
            <p class="branch-addr">${addr}</p>
            <div class="branch-actions">
              <a href="tel:${d.tel}" class="branch-btn-call">${phoneSpan(d.displayTel)}</a>
              <a href="${waUrl}" target="_blank" rel="noopener" class="branch-btn-wa">${t("dealers.wa")}</a>
            </div>
          </article>
        `;
      }).join("");

      const govSel = document.getElementById("warrantyGov");
      if (govSel) {
        const prevVal = govSel.value || "damascus";
        govSel.innerHTML = DATA.governorates.map((g) => `
          <option value="${g.id}">${lang === "ar" ? g.ar : g.en}</option>
        `).join("");
        govSel.value = prevVal;
      }

      const catSel = document.getElementById("warrantyCat");
      if (catSel) {
        const prevCat = catSel.value || DATA.categories[0].id;
        catSel.innerHTML = DATA.categories.map((c) => `
          <option value="${c.id}">${lang === "ar" ? c.nameAr : c.nameEn}</option>
        `).join("");
        catSel.value = prevCat;
      }

      const typeSel = document.getElementById("warrantyType");
      if (typeSel) {
        const prevT = typeSel.value || "warranty";
        const types = lang === "ar"
          ? [
              { id: "warranty", l: "استعلام كفالة وصيانة" },
              { id: "dealer", l: "السؤال عن أقرب نقطة بيع" },
              { id: "wholesale", l: "طلب جملة / اعتماد موزع" }
            ]
          : [
              { id: "warranty", l: "Warranty & Maintenance Service" },
              { id: "dealer", l: "Nearest Sales Point Inquiry" },
              { id: "wholesale", l: "Wholesale / Dealer Partnership" }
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
        openWhatsApp({
          name: `${typeText} | ${catText}`,
          gov: govText,
          note: noteText,
          category: "service-warranty"
        });
      });
    }

    window._rerenderPage = render;
    render();
  }

  /* ================= SHARED HEADER / EVENTS ================= */
  document.addEventListener("DOMContentLoaded", () => {
    applyStaticI18n();

    const govTrigger = document.getElementById("govTrigger");
    const govMenu = document.getElementById("govMenu");
    if (govTrigger && govMenu) {
      govTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = govMenu.classList.toggle("open");
        govTrigger.setAttribute("aria-expanded", String(open));
      });
      document.addEventListener("click", () => {
        govMenu.classList.remove("open");
        govTrigger.setAttribute("aria-expanded", "false");
      });
    }

    const langBtn = document.getElementById("langToggle");
    if (langBtn) {
      langBtn.addEventListener("click", () => {
        lang = lang === "ar" ? "en" : "ar";
        localStorage.setItem("shami_lang", lang);
        applyStaticI18n();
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

    document.querySelectorAll(".header-search-form").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = form.querySelector("input");
        const val = (inp ? inp.value : "").trim();
        window.location.href = val ? url(`products/?q=${encodeURIComponent(val)}`) : url("products/");
      });
    });

    document.body.addEventListener("click", (e) => {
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
      }
      const callLink = e.target.closest("a[href^='tel:']");
      if (callLink) fireLeadConversion("call", callLink.getAttribute("href"));
    });

    initHome();
    initCatalog();
    initProductDetail();
    initDealersPage();
  });
})();
