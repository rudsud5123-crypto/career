(() => {
  const ROOT = document.getElementById("lk-root");
  if (!ROOT) return;
  const $ = (s) => ROOT.querySelector(s);
  const $$ = (s) => Array.from(ROOT.querySelectorAll(s));
  const PEOPLE = window.LIFE_PEOPLE || [];
  const ARTS = window.LIFE_ARTS || [];
  const IDIOMS = window.LIFE_IDIOMS || [];
  const CURRICULUM = window.LIFE_CURRICULUM || [];

  const isDone = (prefix, id) => localStorage.getItem(prefix + id) === "1";
  const toggleDone = (prefix, id) => {
    const next = !isDone(prefix, id);
    if (next) localStorage.setItem(prefix + id, "1");
    else localStorage.removeItem(prefix + id);
  };

  let pCat = "전체";
  let pQ = "";
  let aKind = "전체";
  let aQ = "";
  let iKind = "전체";
  let iQ = "";
  let cSubj = "전체";
  let cQ = "";

  const notesView = $("#notes-view");
  const cardsView = $("#cards-view");
  const peopleView = $("#people-view");
  const artsView = $("#arts-view");
  const idiomsView = $("#idioms-view");
  const curriculumView = $("#curriculum-view");

  function setMainTab(tab) {
    notesView.hidden = tab !== "notes";
    cardsView.hidden = tab !== "cards";
    peopleView.hidden = tab !== "people";
    artsView.hidden = tab !== "arts";
    if (idiomsView) idiomsView.hidden = tab !== "idioms";
    if (curriculumView) curriculumView.hidden = tab !== "curriculum";
    const activeBtn = ROOT.querySelector('.mode-btn[data-mode="' + tab + '"]');
    $$(".mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === tab);
    });
    // Keep the active tab visible when the 6-tab strip scrolls horizontally on narrow phones
    const strip = ROOT.querySelector(".mode-switch");
    if (strip && activeBtn && strip.scrollWidth > strip.clientWidth) {
      const sr = strip.getBoundingClientRect();
      const ar = activeBtn.getBoundingClientRect();
      if (ar.left < sr.left || ar.right > sr.right) {
        strip.scrollLeft += ar.left + ar.width / 2 - (sr.left + sr.width / 2);
      }
    }
    if (tab === "people") renderPeople();
    if (tab === "arts") renderArts();
    if (tab === "idioms") renderIdioms();
    if (tab === "curriculum") renderCurriculum();
  }

  // Override mode-btn click binding so all 4 tabs switch cleanly
  $$(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.dataset.mode;
      sessionStorage.setItem("lk_mode", m);
      setMainTab(m);
    });
  });

  // PEOPLE
  function renderPeople() {
    const count = PEOPLE.filter((p) => isDone("ppl_", p.id)).length;
    const pct = PEOPLE.length ? Math.round((count / PEOPLE.length) * 100) : 0;
    $("#ppl-prog-text").textContent = `알아둔 위인 ${count} / ${PEOPLE.length}명 (${pct}%)`;
    $("#ppl-prog-bar").style.width = pct + "%";

    const cats = ["전체", ...Array.from(new Set(PEOPLE.map((p) => p.cat)))];
    const catsEl = $("#ppl-cats");
    catsEl.innerHTML = cats
      .map((c) => `<button class="chip ${pCat === c ? "active" : ""}" data-pcat="${c}" type="button">${c}</button>`)
      .join("");
    catsEl.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        pCat = b.dataset.pcat;
        renderPeople();
      });
    });

    const q = pQ.trim().toLowerCase();
    const list = PEOPLE.filter((p) => {
      if (pCat !== "전체" && p.cat !== pCat) return false;
      if (q && !(p.name + p.era + p.role + p.core + p.work + p.cat).toLowerCase().includes(q)) return false;
      return true;
    });

    $("#ppl-count").textContent = `${list.length}명`;
    $("#ppl-list").innerHTML = list
      .map((p) => {
        const done = isDone("ppl_", p.id);
        return `
          <button class="enc-card ${done ? "is-done" : ""}" data-pid="${p.id}" type="button">
            <div class="enc-top">
              <span class="enc-badge">${p.cat} · ${p.era}</span>
              <span class="enc-year">${p.year}</span>
            </div>
            <div class="enc-name">${p.name} <span class="enc-role">${p.role}</span></div>
            <div class="enc-core">${p.core}</div>
            <div class="enc-work">대표: ${p.work}${done ? " · ✓ 체크함" : ""}</div>
          </button>`;
      })
      .join("");

    $("#ppl-list").querySelectorAll(".enc-card").forEach((el) => {
      el.addEventListener("click", () => {
        toggleDone("ppl_", el.dataset.pid);
        renderPeople();
      });
    });
  }

  // ARTS
  function renderArts() {
    const count = ARTS.filter((a) => isDone("art_", a.id)).length;
    const pct = ARTS.length ? Math.round((count / ARTS.length) * 100) : 0;
    $("#art-prog-text").textContent = `체크한 명작 ${count} / ${ARTS.length}선 (${pct}%)`;
    $("#art-prog-bar").style.width = pct + "%";

    const kinds = ["전체", "미술", "음악"];
    const kindsEl = $("#art-kinds");
    kindsEl.innerHTML = kinds
      .map((k) => `<button class="chip ${aKind === k ? "active" : ""}" data-akind="${k}" type="button">${k}</button>`)
      .join("");
    kindsEl.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        aKind = b.dataset.akind;
        renderArts();
      });
    });

    const q = aQ.trim().toLowerCase();
    const list = ARTS.filter((a) => {
      if (aKind !== "전체" && a.kind !== aKind) return false;
      if (q && !(a.title + a.creator + a.era + a.point + a.kind).toLowerCase().includes(q)) return false;
      return true;
    });

    $("#art-count").textContent = `${list.length}선`;
    $("#art-list").innerHTML = list
      .map((a) => {
        const done = isDone("art_", a.id);
        const isMusic = a.kind === "음악";
        const extUrl = isMusic
          ? `https://www.youtube.com/results?search_query=${encodeURIComponent(a.creator + " " + a.title)}`
          : `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(a.creator + " " + a.title)}`;
        const extLabel = isMusic ? "유튜브에서 듣기 ↗" : "작품 그림 보기 ↗";
        return `
          <div class="enc-card enc-card-wrap ${done ? "is-done" : ""}" data-aid="${a.id}" role="button" tabindex="0">
            <div class="enc-top">
              <span class="enc-badge ${isMusic ? "music" : "art"}">${a.kind} · ${a.era}</span>
              ${done ? `<span class="enc-year" style="color:var(--ok);font-weight:700">✓ 감상함</span>` : ""}
            </div>
            <div class="enc-name">${a.title}</div>
            <div class="enc-role" style="margin:0">${a.creator}</div>
            <div class="enc-core">${a.point}</div>
            <a class="enc-link-btn" href="${extUrl}" target="_blank" rel="noopener noreferrer">${extLabel}</a>
          </div>`;
      })
      .join("");

    $("#art-list").querySelectorAll(".enc-card").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("a.enc-link-btn")) return;
        toggleDone("art_", el.dataset.aid);
        renderArts();
      });
    });
  }

  // IDIOMS
  function renderIdioms() {
    if (!idiomsView) return;
    const count = IDIOMS.filter((it) => isDone("idm_", it.id)).length;
    const pct = IDIOMS.length ? Math.round((count / IDIOMS.length) * 100) : 0;
    $("#idm-prog-text").textContent = `체크한 문구 ${count} / ${IDIOMS.length}선 (${pct}%)`;
    $("#idm-prog-bar").style.width = pct + "%";

    const kinds = ["전체", "사자성어", "속담", "명언"];
    const kindsEl = $("#idm-kinds");
    kindsEl.innerHTML = kinds
      .map((k) => `<button class="chip ${iKind === k ? "active" : ""}" data-ikind="${k}" type="button">${k}</button>`)
      .join("");
    kindsEl.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        iKind = b.dataset.ikind;
        renderIdioms();
      });
    });

    const q = iQ.trim().toLowerCase();
    const list = IDIOMS.filter((it) => {
      if (iKind !== "전체" && it.kind !== iKind) return false;
      if (q && !(it.text + it.meaning + it.kind).toLowerCase().includes(q)) return false;
      return true;
    });

    $("#idm-count").textContent = `${list.length}선`;
    $("#idm-list").innerHTML = list
      .map((it) => {
        const done = isDone("idm_", it.id);
        return `
          <button class="enc-card ${done ? "is-done" : ""}" data-iid="${it.id}" type="button">
            <div class="enc-top">
              <span class="enc-badge ${it.kind === "사자성어" ? "" : it.kind === "속담" ? "art" : "music"}">${it.kind}</span>
              ${done ? `<span class="enc-year" style="color:var(--ok);font-weight:700">✓ 체크함</span>` : ""}
            </div>
            <div class="enc-name">${it.text}</div>
            <div class="enc-core">${it.meaning}</div>
          </button>`;
      })
      .join("");

    $("#idm-list").querySelectorAll(".enc-card").forEach((el) => {
      el.addEventListener("click", () => {
        toggleDone("idm_", el.dataset.iid);
        renderIdioms();
      });
    });
  }

  // CURRICULUM (교과과정 100)
  function renderCurriculum() {
    if (!curriculumView) return;
    const count = CURRICULUM.filter((c) => isDone("cur_", c.id)).length;
    const pct = CURRICULUM.length ? Math.round((count / CURRICULUM.length) * 100) : 0;
    $("#cur-prog-text").textContent = `학습한 단원 ${count} / ${CURRICULUM.length}단원 (${pct}%)`;
    $("#cur-prog-bar").style.width = pct + "%";

    const subjects = ["전체", ...Array.from(new Set(CURRICULUM.map((c) => c.subject)))];
    const subjEl = $("#cur-subjects");
    subjEl.innerHTML = subjects
      .map((s) => `<button class="chip ${cSubj === s ? "active" : ""}" data-csubj="${s}" type="button">${s}</button>`)
      .join("");
    subjEl.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        cSubj = b.dataset.csubj;
        renderCurriculum();
      });
    });

    const q = cQ.trim().toLowerCase();
    const list = CURRICULUM.filter((c) => {
      if (cSubj !== "전체" && c.subject !== cSubj) return false;
      if (q && !(c.subject + c.level + c.title + c.core + (c.example || "")).toLowerCase().includes(q)) return false;
      return true;
    });

    $("#cur-count").textContent = `${list.length}단원`;
    $("#cur-list").innerHTML = list
      .map((c) => {
        const done = isDone("cur_", c.id);
        return `
          <button class="enc-card ${done ? "is-done" : ""}" data-cid="${c.id}" type="button">
            <div class="enc-top">
              <span class="enc-badge">${c.subject} · ${c.level}</span>
              ${done ? `<span class="enc-year" style="color:var(--ok);font-weight:700">✓ 완료</span>` : ""}
            </div>
            <div class="enc-name">${c.title}</div>
            <div class="enc-core">${c.core}</div>
            ${c.example ? `<div class="enc-work">예시: ${c.example}</div>` : ""}
          </button>`;
      })
      .join("");

    $("#cur-list").querySelectorAll(".enc-card").forEach((el) => {
      el.addEventListener("click", () => {
        toggleDone("cur_", el.dataset.cid);
        renderCurriculum();
      });
    });
  }

  const cSearch = $("#cur-search");
  if (cSearch) {
    cSearch.addEventListener("input", () => {
      cQ = cSearch.value;
      renderCurriculum();
    });
  }

  const iSearch = $("#idm-search");
  if (iSearch) {
    iSearch.addEventListener("input", () => {
      iQ = iSearch.value;
      renderIdioms();
    });
  }

  const pSearch = $("#ppl-search");
  if (pSearch) {
    pSearch.addEventListener("input", () => {
      pQ = pSearch.value;
      renderPeople();
    });
  }
  const aSearch = $("#art-search");
  if (aSearch) {
    aSearch.addEventListener("input", () => {
      aQ = aSearch.value;
      renderArts();
    });
  }

  // Restore saved tab if people, arts, idioms, or curriculum
  const saved = sessionStorage.getItem("lk_mode");
  if (saved === "people" || saved === "arts" || saved === "idioms" || saved === "curriculum") {
    setMainTab(saved);
  }
})();
