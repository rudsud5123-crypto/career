(() => {
  const ROOT = document.getElementById("lk-root");
  if (!ROOT) return;
  const $ = (s) => ROOT.querySelector(s);
  const $$ = (s) => Array.from(ROOT.querySelectorAll(s));
  const CATS = [
    ...(window.LIFE_CATEGORIES_1 || []),
    ...(window.LIFE_CATEGORIES_2 || []),
    ...(window.LIFE_CATEGORIES_3 || []),
    ...(window.LIFE_CATEGORIES_4 || []),
    ...(window.LIFE_CATEGORIES_5 || []),
    ...(window.LIFE_CATEGORIES_6 || []),
    ...(window.LIFE_CATEGORIES_7 || []),
    ...(window.LIFE_CATEGORIES_8 || []),
    // data-part9.js pushes into window.LIFE_DATA with title/short keys
    ...(window.LIFE_DATA || []).map((c) => ({ ...c, name: c.name || c.title, desc: c.desc || c.short })),
  ];

  const ALL_ITEMS = [];
  CATS.forEach((cat) => {
    cat.items.forEach((item) => {
      ALL_ITEMS.push({ ...item, catId: cat.id, catName: cat.name, catPicture: cat.picture, catColor: cat.color });
    });
  });

  // Per-item localStorage helpers (never overwrite on load!)
  const isRead = (id) => localStorage.getItem("read_" + id) === "1";
  const setRead = (id, v) => {
    if (v) localStorage.setItem("read_" + id, "1");
    else localStorage.removeItem("read_" + id);
  };
  const isBm = (id) => localStorage.getItem("bm_" + id) === "1";
  const setBm = (id, v) => {
    if (v) localStorage.setItem("bm_" + id, "1");
    else localStorage.removeItem("bm_" + id);
  };
  const getQuiz = (id) => localStorage.getItem("quiz_" + id);
  const setQuiz = (id, v) => localStorage.setItem("quiz_" + id, v);
  const getMemo = (id) => localStorage.getItem("memo_" + id) || "";
  const setMemo = (id, v) => {
    if (v.trim()) localStorage.setItem("memo_" + id, v);
    else localStorage.removeItem("memo_" + id);
  };

  // Device-local view state in sessionStorage
  let filterMode = sessionStorage.getItem("lk_filter") || "all";
  let selectedCat = sessionStorage.getItem("lk_cat") || "";
  let searchQuery = sessionStorage.getItem("lk_q") || "";
  let activeItemId = sessionStorage.getItem("lk_open") || "";

  // DOM
  const heroRead = $("#hero-read");
  const heroTotal = $("#hero-total");
  const heroBar = $("#hero-bar");
  const heroBm = $("#hero-bm");
  const heroQuiz = $("#hero-quiz");
  const heroPickBtn = $("#hero-pick-btn");
  const heroPickMeta = $("#hero-pick-meta");
  const heroPickTitle = $("#hero-pick-title");

  const searchInput = $("#search-input");
  const searchClear = $("#search-clear");
  const catGridWrap = $("#cat-grid-wrap");
  const catGrid = $("#cat-grid");
  const listSectionTitle = $("#list-section-title");
  const listSectionCount = $("#list-section-count");
  const backCatBtn = $("#back-cat-btn");
  const articleList = $("#article-list");

  const reader = $("#reader");
  const readerBackdrop = $("#reader-backdrop");
  const readerCatPic = $("#reader-cat-pic");
  const readerCatName = $("#reader-cat-name");
  const readerBmBtn = $("#reader-bm-btn");
  const readerCloseBtn = $("#btn-close-reader");
  const readerBody = $("#reader-body");
  const btnPrev = $("#btn-prev");
  const btnNext = $("#btn-next");
  const btnDone = $("#btn-done");
  const btnDoneText = $("#btn-done-text");

  const icon = (name, cls = "") =>
    `<svg class="glyph ${cls}" aria-hidden="true"><use href="#glyph-${name}"></use></svg>`;

  // Inline SVG category badge (uses the #catpic-* sprite symbols; no external images)
  const catSlug = (picture) =>
    typeof picture === "string" && document.getElementById("catpic-" + picture) ? picture : "default";
  const catBadge = (picture, color, cls = "") =>
    `<span class="cat-badge ${cls}" style="background:${color || "#334155"}" aria-hidden="true"><svg><use href="#catpic-${catSlug(picture)}"></use></svg></span>`;
  const catBadgeInner = (picture) =>
    `<svg><use href="#catpic-${catSlug(picture)}"></use></svg>`;

  function pickRecommended() {
    const unread = ALL_ITEMS.filter((x) => !isRead(x.id));
    const pool = unread.length ? unread : ALL_ITEMS;
    const daySeed = Math.floor(Date.now() / 86400000);
    return pool[daySeed % pool.length];
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  function getFilteredItems() {
    const q = searchQuery.trim().toLowerCase();
    return ALL_ITEMS.filter((item) => {
      if (selectedCat && item.catId !== selectedCat) return false;
      if (filterMode === "unread" && isRead(item.id)) return false;
      if (filterMode === "read" && !isRead(item.id)) return false;
      if (filterMode === "bm" && !isBm(item.id)) return false;
      if (filterMode === "req" && item.tag !== "필수") return false;
      if (q) {
        const hay = [
          item.title, item.summary, item.catName, item.tag,
          ...(item.sections || []).map((s) => `${s.h || ""} ${s.p || ""} ${(s.list || []).join(" ")}`),
          item.quiz ? `${item.quiz.q} ${item.quiz.exp}` : ""
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderStats() {
    const readCount = ALL_ITEMS.filter((x) => isRead(x.id)).length;
    const bmCount = ALL_ITEMS.filter((x) => isBm(x.id)).length;
    const quizOkCount = ALL_ITEMS.filter((x) => getQuiz(x.id) === "ok").length;
    const pct = ALL_ITEMS.length ? Math.round((readCount / ALL_ITEMS.length) * 100) : 0;

    heroRead.textContent = readCount;
    heroTotal.textContent = `/ ${ALL_ITEMS.length}편 (${pct}%)`;
    heroBar.style.width = `${pct}%`;
    heroBm.textContent = bmCount;
    heroQuiz.textContent = quizOkCount;

    const pick = pickRecommended();
    if (pick) {
      heroPickMeta.textContent = `오늘의 추천 · ${pick.catName}`;
      heroPickTitle.textContent = pick.title;
      heroPickBtn.dataset.id = pick.id;
    }
  }

  function renderChips() {
    $$(".chip[data-filter]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === filterMode);
    });
  }

  function renderCategories() {
    const showGrid = !selectedCat && !searchQuery.trim() && filterMode === "all";
    catGridWrap.hidden = !showGrid;
    if (!showGrid) return;

    catGrid.innerHTML = CATS.map((cat) => {
      const done = cat.items.filter((x) => isRead(x.id)).length;
      const total = cat.items.length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      return `
        <button class="cat-card" data-cat="${cat.id}" type="button">
          <div class="cat-head">
            ${catBadge(cat.picture, cat.color)}
            <span class="cat-prog">${done}/${total}</span>
          </div>
          <h3 class="cat-name">${escapeHtml(cat.name)}</h3>
          <p class="cat-desc">${escapeHtml(cat.desc)}</p>
          <div class="mini-track"><div class="mini-fill" style="width:${pct}%"></div></div>
        </button>`;
    }).join("");

    catGrid.querySelectorAll(".cat-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCat = btn.dataset.cat;
        sessionStorage.setItem("lk_cat", selectedCat);
        renderAll();
        const target = $("#list-wrap");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function renderList() {
    const items = getFilteredItems();
    const catObj = CATS.find((c) => c.id === selectedCat);
    const labelMap = {
      all: "전체 지식 목록",
      unread: "안 읽은 지식",
      read: "읽음 완료",
      bm: "북마크한 지식",
      req: "필수 핵심만",
    };

    if (catObj) {
      listSectionTitle.textContent = catObj.name;
      backCatBtn.hidden = false;
    } else if (searchQuery.trim()) {
      listSectionTitle.textContent = `'${searchQuery.trim()}' 검색 결과`;
      backCatBtn.hidden = true;
    } else {
      listSectionTitle.textContent = labelMap[filterMode] || "전체 지식 목록";
      backCatBtn.hidden = true;
    }
    listSectionCount.textContent = `${items.length}편`;

    if (!items.length) {
      articleList.innerHTML = `<div class="empty">조건에 맞는 항목이 없어요. 검색어나 필터를 바꿔 보세요.</div>`;
      return;
    }

    articleList.innerHTML = items.map((item) => {
      const done = isRead(item.id);
      const bm = isBm(item.id);
      const tagCls = item.tag === "필수" ? "req" : "";
      return `
        <button class="article-row ${activeItemId === item.id ? "active" : ""}" data-id="${item.id}" type="button">
          <span class="row-dot ${done ? "done" : ""}" data-toggle-read="${item.id}" aria-label="읽음 표시">
            ${done ? icon("check", "sm") : ""}
          </span>
          <span class="row-body">
            <span class="row-title">${escapeHtml(item.title)}</span>
            <span class="row-sub">${escapeHtml(catObj ? item.summary : `${item.catName} · ${item.summary}`)}</span>
          </span>
          <span class="row-right">
            ${bm ? `<span class="bm-indicator">${icon("bookmark", "sm filled")}</span>` : ""}
            <span class="tag ${tagCls}">${escapeHtml(item.tag)}</span>
            ${icon("chevron-right", "sm")}
          </span>
        </button>`;
    }).join("");

    articleList.querySelectorAll(".article-row").forEach((row) => {
      row.addEventListener("click", (e) => {
        const dot = e.target.closest("[data-toggle-read]");
        if (dot) {
          e.stopPropagation();
          const id = dot.dataset.toggleRead;
          setRead(id, !isRead(id));
          renderAll();
          if (activeItemId === id) renderReader(id, false);
          return;
        }
        openReader(row.dataset.id);
      });
    });
  }

  function renderReader(id, shouldOpen = true) {
    const item = ALL_ITEMS.find((x) => x.id === id);
    if (!item) return;

    activeItemId = id;
    sessionStorage.setItem("lk_open", id);

    readerCatPic.style.background = item.catColor || "#334155";
    readerCatPic.innerHTML = catBadgeInner(item.catPicture);
    readerCatName.textContent = item.catName;

    const bm = isBm(id);
    readerBmBtn.classList.toggle("bm-on", bm);
    readerBmBtn.innerHTML = icon("bookmark", bm ? "filled" : "");

    const done = isRead(id);
    btnDone.classList.toggle("is-done", done);
    btnDoneText.textContent = done ? "읽음 완료됨" : "읽음 완료";

    const list = getFilteredItems();
    const pool = list.some((x) => x.id === id) ? list : ALL_ITEMS;
    const idx = pool.findIndex((x) => x.id === id);
    btnPrev.disabled = idx <= 0;
    btnNext.disabled = idx < 0 || idx >= pool.length - 1;
    btnPrev.dataset.target = idx > 0 ? pool[idx - 1].id : "";
    btnNext.dataset.target = idx >= 0 && idx < pool.length - 1 ? pool[idx + 1].id : "";

    const secHtml = (item.sections || []).map((s) => `
      <div class="r-sec">
        <h3>${escapeHtml(s.h || "")}</h3>
        ${s.p ? `<p>${escapeHtml(s.p)}</p>` : ""}
        ${s.list ? `<ul class="r-list">${s.list.map((li) => `<li>${escapeHtml(li)}</li>`).join("")}</ul>` : ""}
      </div>`).join("");

    const savedQuiz = getQuiz(id);
    const quizHtml = item.quiz ? `
      <div class="quiz-box">
        <p class="quiz-q">미니 체크 · ${escapeHtml(item.quiz.q)}</p>
        <div class="quiz-opts">
          ${item.quiz.opts.map((opt, i) => `
            <button class="quiz-opt" data-opt="${i}" type="button">${escapeHtml(opt)}</button>
          `).join("")}
        </div>
        <p class="quiz-exp" id="quiz-exp" ${savedQuiz ? "" : "hidden"}>${savedQuiz ? escapeHtml(item.quiz.exp) : ""}</p>
      </div>` : "";

    readerBody.innerHTML = `
      <span class="tag ${item.tag === "필수" ? "req" : ""}">${escapeHtml(item.tag)}</span>
      <h2 class="reader-title">${escapeHtml(item.title)}</h2>
      <p class="reader-summary">${escapeHtml(item.summary)}</p>
      ${secHtml}
      ${quizHtml}
      <div class="memo-box">
        <label class="memo-label" for="memo-input">내 메모 (자동 저장)</label>
        <textarea class="memo-area" id="memo-input" placeholder="궁금한 점이나 우리 집 기준 숫자를 적어 두세요.">${escapeHtml(getMemo(id))}</textarea>
      </div>`;

    if (item.quiz) {
      const opts = readerBody.querySelectorAll(".quiz-opt");
      const expEl = readerBody.querySelector("#quiz-exp");
      const showQuizState = (chosenIdx) => {
        opts.forEach((b, i) => {
          b.classList.toggle("correct", i === item.quiz.ans);
          if (chosenIdx !== null && i === chosenIdx && i !== item.quiz.ans) {
            b.classList.add("wrong");
          }
        });
        expEl.textContent = (chosenIdx === item.quiz.ans ? "정답! " : "다시 기억해요 · ") + item.quiz.exp;
        expEl.hidden = false;
      };
      if (savedQuiz === "ok") showQuizState(item.quiz.ans);
      opts.forEach((btn) => {
        btn.addEventListener("click", () => {
          const picked = Number(btn.dataset.opt);
          const ok = picked === item.quiz.ans;
          setQuiz(id, ok ? "ok" : "no");
          showQuizState(picked);
          renderStats();
        });
      });
    }

    const memoEl = readerBody.querySelector("#memo-input");
    if (memoEl) {
      let timer;
      memoEl.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => setMemo(id, memoEl.value), 350);
      });
    }

    if (shouldOpen) {
      reader.classList.add("open");
      readerBackdrop.classList.add("open");
      readerBody.scrollTop = 0;
    }
  }

  function openReader(id) {
    renderReader(id, true);
    renderList();
  }

  function closeReader() {
    reader.classList.remove("open");
    readerBackdrop.classList.remove("open");
  }

  function renderAll() {
    renderStats();
    renderChips();
    renderCategories();
    renderList();
  }

  // Events
  searchInput.value = searchQuery;
  searchClear.hidden = !searchQuery;
  searchInput.addEventListener("input", () => {
    searchQuery = searchInput.value;
    sessionStorage.setItem("lk_q", searchQuery);
    searchClear.hidden = !searchQuery;
    renderAll();
  });
  searchClear.addEventListener("click", () => {
    searchQuery = "";
    searchInput.value = "";
    sessionStorage.removeItem("lk_q");
    searchClear.hidden = true;
    renderAll();
  });

  $$(".chip[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      filterMode = btn.dataset.filter;
      sessionStorage.setItem("lk_filter", filterMode);
      renderAll();
    });
  });

  backCatBtn.addEventListener("click", () => {
    selectedCat = "";
    sessionStorage.removeItem("lk_cat");
    renderAll();
  });

  heroPickBtn.addEventListener("click", () => {
    const id = heroPickBtn.dataset.id;
    if (id) openReader(id);
  });

  readerBmBtn.addEventListener("click", () => {
    if (!activeItemId) return;
    setBm(activeItemId, !isBm(activeItemId));
    renderAll();
    renderReader(activeItemId, false);
  });

  btnDone.addEventListener("click", () => {
    if (!activeItemId) return;
    setRead(activeItemId, !isRead(activeItemId));
    renderAll();
    renderReader(activeItemId, false);
  });

  btnPrev.addEventListener("click", () => {
    if (btnPrev.dataset.target) openReader(btnPrev.dataset.target);
  });
  btnNext.addEventListener("click", () => {
    if (btnNext.dataset.target) openReader(btnNext.dataset.target);
  });

  readerCloseBtn.addEventListener("click", closeReader);
  readerBackdrop.addEventListener("click", closeReader);

  // Initial render
  renderAll();
  if (activeItemId && ALL_ITEMS.some((x) => x.id === activeItemId)) {
    renderReader(activeItemId, window.innerWidth >= 760);
  } else if (window.innerWidth >= 760 && ALL_ITEMS.length) {
    renderReader(ALL_ITEMS[0].id, false);
  }

  /* 통합 앱(나의 로드맵 지식도감 모드)용 진행률 노출 */
  window.CAREER_LK_STATS = function () {
    return {
      read: ALL_ITEMS.filter((x) => isRead(x.id)).length,
      total: ALL_ITEMS.length,
      bm: ALL_ITEMS.filter((x) => isBm(x.id)).length,
      quiz: ALL_ITEMS.filter((x) => getQuiz(x.id) === "ok").length
    };
  };

})();
