(() => {
  const ROOT = document.getElementById("lk-root");
  if (!ROOT) return;
  const $ = (s) => ROOT.querySelector(s);
  const $$ = (s) => Array.from(ROOT.querySelectorAll(s));
  const TERMS = window.LIFE_TERMS || [];
  if (!TERMS.length) return;

  const getStatus = (id) => localStorage.getItem("term_" + id) || ""; // "ok" | "hard" | ""
  const setStatus = (id, v) => {
    if (v) localStorage.setItem("term_" + id, v);
    else localStorage.removeItem("term_" + id);
  };

  let mode = sessionStorage.getItem("lk_mode") || "notes"; // "notes" | "cards" | "quiz"
  let cat = sessionStorage.getItem("lk_tcat") || "전체";
  let onlyHard = sessionStorage.getItem("lk_thard") === "1";
  let order = TERMS.map((_, i) => i);
  let idx = 0;
  let flipped = false;

  // Quiz state
  let qIdx = 0;
  let qAnswered = null;
  let qOptions = [];
  let qScore = 0;
  let qTotal = 0;

  const notesView = $("#notes-view");
  const cardsView = $("#cards-view");
  const modeBtns = $$(".mode-btn");
  const subBtns = $$(".tmode-btn");
  const tCatsEl = $("#term-cats");
  const tHardBtn = $("#term-hard-btn");
  const tShuffleBtn = $("#term-shuffle-btn");
  const tProgText = $("#term-prog-text");
  const tProgBar = $("#term-prog-bar");
  const flashWrap = $("#flash-wrap");
  const quizWrap = $("#quiz-wrap");

  const getCategories = () => ["전체", ...Array.from(new Set(TERMS.map((t) => t.cat)))];

  const getFiltered = () => {
    const base = order.map((i) => TERMS[i]);
    return base.filter((t) => {
      if (cat !== "전체" && t.cat !== cat) return false;
      if (onlyHard && getStatus(t.id) !== "hard") return false;
      return true;
    });
  };

  const renderProgress = () => {
    const okCount = TERMS.filter((t) => getStatus(t.id) === "ok").length;
    const hardCount = TERMS.filter((t) => getStatus(t.id) === "hard").length;
    const pct = Math.round((okCount / TERMS.length) * 100);
    tProgText.textContent = `외운 용어 ${okCount} / ${TERMS.length}개 (${pct}%) · 헷갈림 ${hardCount}개`;
    tProgBar.style.width = `${pct}%`;
  };

  const renderCats = () => {
    tCatsEl.innerHTML = getCategories()
      .map(
        (c) =>
          `<button class="chip ${cat === c ? "active" : ""}" data-tcat="${c}" type="button">${c}</button>`
      )
      .join("");
    tCatsEl.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", () => {
        cat = b.dataset.tcat;
        sessionStorage.setItem("lk_tcat", cat);
        idx = 0;
        flipped = false;
        setupQuizQuestion();
        renderCardsArea();
      });
    });
    tHardBtn.classList.toggle("active", onlyHard);
  };

  const renderFlash = () => {
    const list = getFiltered();
    if (!list.length) {
      flashWrap.innerHTML = `<div class="fc-empty"><p>${onlyHard ? "헷갈림으로 표시한 용어가 아직 없어요!" : "조건에 맞는 용어가 없어요."}</p></div>`;
      return;
    }
    if (idx >= list.length) idx = 0;
    if (idx < 0) idx = list.length - 1;
    const t = list[idx];
    const st = getStatus(t.id);

    flashWrap.innerHTML = `
      <div class="fc-counter">${idx + 1} / ${list.length} · ${t.cat}${st === "ok" ? " · 외움" : st === "hard" ? " · 헷갈림" : ""}</div>
      <button class="fc-card ${flipped ? "is-flipped" : ""}" id="fc-card-btn" type="button" aria-label="카드 뒤집기">
        ${
          !flipped
            ? `<div class="fc-badge">질문 · 탭해서 뜻 보기</div>
               <div class="fc-term">${t.term}</div>
               <div class="fc-hint">생각해 본 뒤 화면을 눌러 보세요</div>`
            : `<div class="fc-badge ok">뜻 · 다시 탭하면 앞면</div>
               <div class="fc-term sm">${t.term}</div>
               <div class="fc-def">${t.def}</div>
               ${t.ex ? `<div class="fc-ex">예) ${t.ex}</div>` : ""}`
        }
      </button>
      <div class="fc-actions">
        <button class="fc-btn" id="fc-prev" type="button">이전</button>
        <button class="fc-btn hard ${st === "hard" ? "on" : ""}" id="fc-hard" type="button">헷갈려요</button>
        <button class="fc-btn ok ${st === "ok" ? "on" : ""}" id="fc-ok" type="button">알고 있어요</button>
        <button class="fc-btn" id="fc-next" type="button">다음</button>
      </div>
    `;

    $("#fc-card-btn").addEventListener("click", () => {
      flipped = !flipped;
      renderFlash();
    });
    $("#fc-prev").addEventListener("click", () => {
      idx = (idx - 1 + list.length) % list.length;
      flipped = false;
      renderFlash();
    });
    $("#fc-next").addEventListener("click", () => {
      idx = (idx + 1) % list.length;
      flipped = false;
      renderFlash();
    });
    $("#fc-hard").addEventListener("click", () => {
      setStatus(t.id, st === "hard" ? "" : "hard");
      renderProgress();
      if (idx < list.length - 1 && st !== "hard") {
        idx++;
        flipped = false;
      }
      renderFlash();
    });
    $("#fc-ok").addEventListener("click", () => {
      setStatus(t.id, st === "ok" ? "" : "ok");
      renderProgress();
      if (idx < list.length - 1 && st !== "ok") {
        idx++;
        flipped = false;
      }
      renderFlash();
    });
  };

  const setupQuizQuestion = () => {
    const list = getFiltered();
    if (!list.length) {
      qOptions = [];
      return;
    }
    if (qIdx >= list.length) qIdx = 0;
    const correct = list[qIdx];
    const pool = TERMS.filter((x) => x.id !== correct.id);
    // shuffle pool and take 3 distractors
    const picked = [];
    const copy = pool.slice();
    while (picked.length < 3 && copy.length) {
      const r = Math.floor(Math.random() * copy.length);
      picked.push(copy.splice(r, 1)[0]);
    }
    qOptions = [correct, ...picked].sort(() => Math.random() - 0.5);
    qAnswered = null;
  };

  const renderQuiz = () => {
    const list = getFiltered();
    if (!list.length) {
      quizWrap.innerHTML = `<div class="fc-empty"><p>퀴즈로 풀 용어가 없어요. 필터를 조정해 주세요.</p></div>`;
      return;
    }
    const target = list[qIdx % list.length];
    if (!qOptions.length || !qOptions.some((o) => o.id === target.id)) {
      setupQuizQuestion();
    }

    quizWrap.innerHTML = `
      <div class="fc-counter">문제 ${qIdx + 1} / ${list.length} · ${target.cat} · 현재 점수 ${qScore}/${qTotal}</div>
      <div class="qz-card">
        <div class="fc-badge">다음 설명이 뜻하는 용어는?</div>
        <div class="qz-def">${target.def}</div>
        ${target.ex ? `<div class="fc-ex">힌트) ${target.ex}</div>` : ""}
        <div class="qz-opts">
          ${qOptions
            .map((o, i) => {
              let cls = "qz-opt";
              if (qAnswered !== null) {
                if (o.id === target.id) cls += " right";
                else if (i === qAnswered) cls += " wrong";
              }
              return `<button class="${cls}" data-qi="${i}" type="button" ${qAnswered !== null ? "disabled" : ""}>${o.term}</button>`;
            })
            .join("")}
        </div>
        ${
          qAnswered !== null
            ? `<div class="qz-after">
                 <p class="qz-msg">${qOptions[qAnswered].id === target.id ? "정답이에요! 자동으로 '외움'에 기록했어요." : `아쉬워요! 정답은 '${target.term}'이에요. '헷갈림'에 넣어 둘게요.`}</p>
                 <button class="btn-primary" id="qz-next-btn" type="button" style="width:100%">다음 문제</button>
               </div>`
            : ""
        }
      </div>
    `;

    quizWrap.querySelectorAll(".qz-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedIdx = Number(btn.dataset.qi);
        qAnswered = pickedIdx;
        qTotal++;
        const isRight = qOptions[pickedIdx].id === target.id;
        if (isRight) {
          qScore++;
          setStatus(target.id, "ok");
        } else {
          setStatus(target.id, "hard");
        }
        renderProgress();
        renderQuiz();
      });
    });

    const nextBtn = $("#qz-next-btn");
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        qIdx = (qIdx + 1) % list.length;
        setupQuizQuestion();
        renderQuiz();
      });
    }
  };

  const renderCardsArea = () => {
    renderProgress();
    renderCats();
    const isQuiz = mode === "quiz";
    flashWrap.hidden = isQuiz;
    quizWrap.hidden = !isQuiz;
    subBtns.forEach((b) => b.classList.toggle("active", b.dataset.tmode === (isQuiz ? "quiz" : "cards")));
    if (isQuiz) renderQuiz();
    else renderFlash();
  };

  const setMode = (m, persist = true) => {
    mode = m;
    if (persist) sessionStorage.setItem("lk_mode", m);
    const showNotes = m === "notes";
    notesView.hidden = !showNotes;
    cardsView.hidden = showNotes;
    modeBtns.forEach((b) => {
      const bm = b.dataset.mode;
      b.classList.toggle("active", showNotes ? bm === "notes" : bm === "cards");
    });
    if (!showNotes) {
      if (m === "quiz") setupQuizQuestion();
      renderCardsArea();
    }
  };

  // 위인·명작·명언 탭은 culture.js가 전환하므로 여기서는 용어 관련 탭만 처리
  const isTermMode = (m) => m === "notes" || m === "cards" || m === "quiz";
  modeBtns.forEach((b) => {
    b.addEventListener("click", () => {
      const m = b.dataset.mode;
      if (!isTermMode(m)) return;
      setMode(m === "notes" ? "notes" : "cards");
    });
  });
  subBtns.forEach((b) => {
    b.addEventListener("click", () => {
      mode = b.dataset.tmode;
      sessionStorage.setItem("lk_mode", mode);
      if (mode === "quiz") setupQuizQuestion();
      renderCardsArea();
    });
  });

  tHardBtn.addEventListener("click", () => {
    onlyHard = !onlyHard;
    sessionStorage.setItem("lk_thard", onlyHard ? "1" : "0");
    idx = 0;
    qIdx = 0;
    flipped = false;
    setupQuizQuestion();
    renderCardsArea();
  });

  tShuffleBtn.addEventListener("click", () => {
    order = order.slice().sort(() => Math.random() - 0.5);
    idx = 0;
    qIdx = 0;
    flipped = false;
    setupQuizQuestion();
    renderCardsArea();
  });

  // Boot (위인·명작·명언 탭이 저장돼 있으면 culture.js가 이어서 해당 화면을 보여 준다)
  const savedMode = mode;
  setMode(isTermMode(savedMode) ? savedMode : "notes", isTermMode(savedMode));
})();
