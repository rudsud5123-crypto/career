"""취득 목표 스펙 · 공부 대시보드 · 앱 새로고침 실서비스 검증 (Playwright)"""
import json
from playwright.sync_api import sync_playwright

URL = "https://rudsud5123-crypto.github.io/career/?_r=537e756#specs"
report = {}

def section(page):
    return page.locator("#screen-specs div.section").filter(has_text="취득 목표 스펙").first

with sync_playwright() as p:
    br = p.chromium.launch()

    # ---------- PC ----------
    ctx = br.new_context(viewport={"width": 1440, "height": 1000}, locale="ko-KR")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector("#screen-specs .tgt-card")

    sec = section(page)
    report["pc_title"] = sec.locator(".sec-title").inner_text()
    cards = sec.locator(".tgt-card")
    report["pc_card_count"] = cards.count()
    report["pc_cards"] = [
        {
            "name": cards.nth(i).locator(".tgt-name").inner_text(),
            "chip": cards.nth(i).locator(".chip").first.inner_text(),
            "dday": cards.nth(i).locator(".tgt-dday .d").inner_text(),
            "date": cards.nth(i).locator(".tgt-dday .u").inner_text(),
            "status": cards.nth(i).locator("select.tgt-select").input_value(),
            "has_dashboard_btn": cards.nth(i).locator('[data-action="study-open"]').count() > 0,
        }
        for i in range(cards.count())
    ]
    report["pc_summary_cells"] = sec.locator(".tgt-bar .sb-cell").all_inner_texts()

    # 카드 이름 영역 클릭 → 공부 대시보드
    cards.nth(0).locator(".tgt-main").click()
    page.wait_for_selector(".modal.study")
    m = page.locator(".modal.study")
    report["study_title"] = m.locator(".modal-head h3").inner_text()
    report["study_dday"] = m.locator(".st-dday .d").inner_text()
    report["study_checklist"] = m.locator(".st-checklist, .st-list").first.locator(".st-check span").all_inner_texts()[:5]
    page.screenshot(path="downloads/career-study-dashboard.png", full_page=False)

    # 체크리스트 1개 체크 → 20%
    m.locator('input[data-stcheck]').first.check()
    page.wait_for_timeout(250)
    m = page.locator(".modal.study")
    report["study_check_pct_after_check"] = m.locator(".st-cell").nth(0).locator("b").inner_text()
    report["study_check_rounds_text"] = m.locator(".st-cell").nth(0).locator(".st-cells").inner_text()

    # 회독 + 2회
    m.locator('[data-action="st-round"][data-dir="1"]').click()
    page.wait_for_timeout(150)
    m = page.locator(".modal.study")
    m.locator('[data-action="st-round"][data-dir="1"]').click()
    page.wait_for_timeout(150)
    m = page.locator(".modal.study")
    report["study_rounds_after_plus2"] = m.locator(".st-cell").nth(1).locator("b").inner_text()

    # 교재 추가
    m.locator('[data-action="st-add-book"]').click()
    page.wait_for_selector("#modal-form")
    page.fill('#modal-form input[name=title]', "기본서 1권")
    page.fill('#modal-form input[name=progress]', "40")
    page.click('#modal-form button[type=submit]')
    page.wait_for_selector(".modal.study")
    m = page.locator(".modal.study")
    report["study_books"] = m.locator(".st-book .st-check span").all_inner_texts()
    report["study_book_pct"] = m.locator(".st-book-pct").first.inner_text()
    report["study_book_summary"] = m.locator(".st-cell").nth(2).locator("b").inner_text()

    # 메모 자동 저장
    m.locator("textarea.st-note").fill("3과목 회계원리 약함 · 기출 3회분 남음")
    page.wait_for_timeout(900)
    page.locator('.modal.study [data-action="close-modal"]').last.click()
    page.wait_for_timeout(200)
    report["card_meta_after_study"] = cards.nth(0).locator(".tgt-meta").inner_text()

    # 상태 변경 → 취득 완료 → 보유 스펙으로 옮기기
    before_specs = page.locator("#screen-specs .spec").count()
    cards.nth(3).locator("select.tgt-select").select_option("done")
    page.wait_for_timeout(250)
    move_btn = cards.nth(3).locator('[data-action="target-to-spec"]')
    report["move_button_visible"] = move_btn.count() > 0
    move_btn.click()
    page.wait_for_timeout(300)
    after_specs = page.locator("#screen-specs .spec").count()
    report["spec_count_before_after_move"] = [before_specs, after_specs]
    report["moved_chip"] = cards.nth(3).locator(".chip.green").count() > 0
    report["toast_after_move"] = page.locator("#toast").inner_text()

    # 목표 스펙 추가 (인라인 폼)
    sec.locator('[data-action="add-target"]').click()
    page.wait_for_selector("#modal-form")
    page.select_option('#modal-form select[name=category]', "어학")
    page.fill('#modal-form input[name=name]', "검증용 목표")
    page.fill('#modal-form input[name=roundOrTarget]', "1회")
    page.click('#modal-form button[type=submit]')
    page.wait_for_timeout(300)
    report["card_count_after_add"] = cards.count()

    # 새로고침 후 유지
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#screen-specs .tgt-card")
    sec = section(page)
    cards = sec.locator(".tgt-card")
    report["after_reload_card_count"] = cards.count()
    report["after_reload_names"] = [cards.nth(i).locator(".tgt-name").inner_text() for i in range(cards.count())]
    report["after_reload_study_meta"] = [
        cards.nth(i).locator(".tgt-meta").inner_text() for i in range(cards.count())
    ]

    # 구름(동기화) 모달의 앱 새로고침 버튼
    page.locator("#sync-chip").click()
    page.wait_for_selector('[data-action="app-reload"]')
    report["reload_button_text"] = page.locator('[data-action="app-reload"]').inner_text()
    url_before = page.url
    page.locator('[data-action="app-reload"]').click()
    page.wait_for_timeout(2500)
    page.wait_for_selector("#screen-specs .tgt-card")
    report["app_reload_url"] = page.url
    report["app_reload_url_changed"] = page.url != url_before
    report["app_reload_kept_data"] = section(page).locator(".tgt-card").count()
    report["page_errors"] = errors

    # 정리: 검증용 항목 삭제
    cards = section(page).locator(".tgt-card")
    for i in range(cards.count()):
        if "검증용" in cards.nth(i).locator(".tgt-name").inner_text():
            cards.nth(i).locator('[data-action="del-target"]').click()
            break
    page.wait_for_timeout(300)
    report["card_count_after_cleanup"] = section(page).locator(".tgt-card").count()

    # PC 스크린샷 (섹션 전체)
    sec = section(page)
    sec.screenshot(path="downloads/career-target-specs-pc.png")
    ctx.close()

    # ---------- 모바일 ----------
    mctx = br.new_context(
        viewport={"width": 390, "height": 844},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
        locale="ko-KR",
        user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    )
    mp = mctx.new_page()
    merrors = []
    mp.on("pageerror", lambda e: merrors.append(str(e)))
    mp.goto(URL, wait_until="networkidle")
    mp.wait_for_selector("#screen-specs .tgt-card")
    msec = mp.locator("#screen-specs div.section").filter(has_text="취득 목표 스펙").first
    report["mobile_card_count"] = msec.locator(".tgt-card").count()
    report["mobile_card_width"] = msec.locator(".tgt-card").first.bounding_box()["width"]
    report["mobile_grid_columns"] = msec.locator(".tgt-grid").evaluate(
        "el => getComputedStyle(el).gridTemplateColumns"
    )
    # 모바일: 공부 대시보드
    msec.locator(".tgt-card").nth(1).locator('[data-action="study-open"]').last.click()
    mp.wait_for_selector(".modal.study")
    mmp = mp.locator(".modal.study")
    report["mobile_study_visible"] = mmp.is_visible()
    report["mobile_study_sum_columns"] = mmp.locator(".st-sum").evaluate("el => getComputedStyle(el).gridTemplateColumns")
    report["mobile_page_width_ok"] = mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    mp.screenshot(path="downloads/career-study-dashboard-mobile.png", full_page=False)
    mp.locator('.modal.study [data-action="close-modal"]').last.click()
    mp.wait_for_timeout(200)
    msec.screenshot(path="downloads/career-target-specs-mobile.png")
    report["mobile_page_errors"] = merrors
    mctx.close()
    br.close()

print(json.dumps(report, ensure_ascii=False, indent=2))
