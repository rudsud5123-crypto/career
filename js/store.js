/* ============================================================================
   진로계획 저장소 v5
   - 로컬 우선(localStorage) → 로그인하면 Supabase(career_state)와 동기화
   - v1(기관 구분 없음) → v2(기관별 분리) → v3(학력·스펙 상세 + 1~4순위 기관)
     → v4(2순위 2-1·2-2·2-3 분리) → v5(자소서·필기·면접·자료실)
     → v6(기관별 월별 로드맵 + 인생계획) → v7(가족 100세 생애표 + 잠금)
     → v8(인생계획 마음 기록 — 일기·중요한 기록·유서) → v9(스펙관리 취득 목표 스펙)
     → v10(인생계획 저축 대시보드 · 아이 성장 대시보드)
     순서로 마이그레이션하며, 사용자가 체크한 진도·메모·스펙·기록은 최대한 그대로 옮깁니다
   - v5에서 31주 커리큘럼은 화면에서 빠졌지만, 저장된 curriculum 값은 지우지 않고
     그대로 보존합니다(데이터 유실 방지 · 화면/계산에서만 사용하지 않음)
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_KEY = 'career.state.v1';
  var STATE_VERSION = 10;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function emptyCurriculum() { return { done: {}, note: '' }; }

  function inferCat(label) {
    var s = String(label || '');
    if (/경력|재직|근무|회사/.test(s)) return '경력';
    if (/토익|TOEIC|JLPT|오픽|OPIc|토플|텝스|어학|일본어|중국어/.test(s)) return '어학';
    if (/수상|공모|표창/.test(s)) return '수상·기타';
    return '자격증';
  }

  /* v2까지 쓰던 한 줄 스펙(owned)을 상세 스펙(specs)으로 옮깁니다 */
  function specsFromOwned(owned) {
    var out = [];
    (owned || []).forEach(function (o, i) {
      if (!o || !o.label) return;
      if (/학력|전공/.test(o.label) && /직접 입력/.test(String(o.value || ''))) return; /* 학력 섹션으로 이동 */
      out.push({
        id: o.id || 'sp' + (i + 1),
        cat: inferCat(o.label),
        name: o.label,
        grade: /보유|경력/.test(String(o.value || '')) ? '' : String(o.value || ''),
        issuer: '',
        acquired: '',
        expire: '',
        number: '',
        current: /재직|경력/.test(String(o.value || o.label || '')),
        note: o.note || ''
      });
    });
    return out;
  }

  /* 기본 스펙에 내가 따로 넣어 둔 스펙을 이름 기준으로 합칩니다 */
  function specTokens(n) {
    return String(n || '').split(/[^0-9A-Za-z가-힣]+/).filter(function (t) { return t.length >= 3; });
  }
  function sameSpecName(a, b) {
    if (String(a).trim() === String(b).trim()) return true;
    var tb = specTokens(b);
    return specTokens(a).some(function (t) { return tb.indexOf(t) >= 0 || String(b).indexOf(t) >= 0; });
  }
  function mergeSeedSpecs(seedSpecs, mine) {
    var out = clone(seedSpecs || []);
    (mine || []).forEach(function (s) {
      if (!s || !s.name) return;
      var dup = out.some(function (x) { return sameSpecName(x.name, s.name); });
      if (!dup) out.push(s);
    });
    return out;
  }

  /* v1 → v2 : 기관 개념이 없던 데이터를 첫 번째 기관으로 옮깁니다 */
  function migrateV1toV2(s) {
    var seed = global.CAREER_SEED;
    var oldSpecs = s.specs || {};
    var orgs = (s.orgs || clone(seed.orgs)).map(function (o, i) {
      var n = o;
      if (i === 0) {
        n.bonus = clone(seed.orgs[0].bonus);
        n.recSpecs = clone(seed.orgs[0].recSpecs);
        n.certs = oldSpecs.certs || [];
        n.books = oldSpecs.books || [];
        n.curriculum = s.curriculum || emptyCurriculum();
      } else {
        n.bonus = { note: '', items: [] };
        n.recSpecs = [];
        n.certs = [];
        n.books = [];
        n.curriculum = emptyCurriculum();
      }
      return n;
    });
    return {
      version: 2,
      updatedAt: s.updatedAt || 0,
      selectedOrgId: null,
      profile: s.profile || seed.profile,
      common: {
        owned: (oldSpecs.owned && oldSpecs.owned.length) ? oldSpecs.owned : clone(seed.common.owned || []),
        goals: s.goals || clone(seed.common.goals),
        links: s.links || clone(seed.common.links)
      },
      orgs: orgs
    };
  }

  /* v2 → v3 : 기관 1~4순위 시드로 맞추고, 학력·상세 스펙을 새로 만듭니다 */
  function migrateV2toV3(s) {
    var seed = global.CAREER_SEED;
    var oldOrgs = Array.isArray(s.orgs) ? s.orgs : [];
    var byId = {}, byName = {};
    oldOrgs.forEach(function (o) {
      if (!o) return;
      if (o.id) byId[o.id] = o;
      if (o.name) byName[o.name] = o;
    });

    var orgs = seed.orgs.map(function (so) {
      var old = byId[so.id] || byName[so.name];
      if (!old || old.placeholder) return clone(so);
      var merged = clone(so);
      /* 사용자가 남긴 진도·체크·메모·편집은 그대로 살립니다 */
      ['curriculum', 'stages', 'books', 'certs', 'memo', 'facts', 'bonus', 'recSpecs', 'note', 'next'].forEach(function (k) {
        if (old[k] !== undefined && old[k] !== null) merged[k] = old[k];
      });
      merged.id = so.id;
      merged.placeholder = false;
      merged.sub = so.sub;
      return merged;
    });

    /* 시드에 없는 기관을 사용자가 직접 만들어 둔 경우에만 뒤에 붙입니다 */
    oldOrgs.forEach(function (o) {
      if (!o || o.placeholder) return;
      var dup = seed.orgs.some(function (so) { return so.id === o.id || so.name === o.name; });
      if (!dup) orgs.push(o);
    });

    var common = s.common || {};
    var specs = Array.isArray(common.specs)
      ? common.specs
      : mergeSeedSpecs(seed.common.specs, specsFromOwned(common.owned || []));

    return {
      version: 3,
      updatedAt: s.updatedAt || 0,
      selectedOrgId: s.selectedOrgId || null,
      profile: s.profile || clone(seed.profile),
      common: {
        education: Array.isArray(common.education) ? common.education : clone(seed.common.education),
        specs: specs,
        goals: Array.isArray(common.goals) ? common.goals : clone(seed.common.goals),
        links: Array.isArray(common.links) ? common.links : clone(seed.common.links)
      },
      orgs: orgs
    };
  }

  /* v3 → v4 : 2순위 묶음 카드를 2-1·2-2·2-3 기관 카드로 나눕니다 */
  function migrateV3toV4(s) {
    var seed = global.CAREER_SEED;
    var old = Array.isArray(s.orgs) ? s.orgs : [];
    var byId = {};
    old.forEach(function (o) { if (o && o.id && !o.placeholder) byId[o.id] = o; });

    var orgs = seed.orgs.map(function (so) {
      var o = byId[so.id];
      if (!o) return clone(so);
      var m = clone(so);
      ['curriculum', 'stages', 'books', 'certs', 'memo', 'facts', 'bonus', 'recSpecs', 'note', 'next', 'recruitUrl', 'recruitNote'].forEach(function (k) {
        if (o[k] !== undefined && o[k] !== null && o[k] !== '') m[k] = o[k];
      });
      m.id = so.id;
      m.placeholder = false;
      m.sub = so.sub;
      m.rankLabel = so.rankLabel;
      return m;
    });

    old.forEach(function (o) {
      if (!o || o.placeholder) return;
      var known = seed.orgs.some(function (so) { return so.id === o.id; });
      if (!known && o.id !== 'pohang') orgs.push(o);
    });

    return {
      version: 4,
      updatedAt: s.updatedAt || 0,
      selectedOrgId: s.selectedOrgId === 'pohang' ? null : (s.selectedOrgId || null),
      profile: s.profile || clone(seed.profile),
      common: s.common || clone(seed.common),
      orgs: orgs
    };
  }

  /* v4 → v5 : 자소서 · 필기 구성 · 면접 · 자료실을 더합니다.
     - 기관별 기존 값(진도·체크·메모·스펙·교재 진행률)은 그대로 덮어써 보존
     - 자소서·필기 구성·면접·예상질문이 없으면 시드 기본값을 넣어 줍니다
     - 31주(curriculum)는 지우지 않고 보존만 합니다 */
  function migrateV4toV5(s) {
    var seed = global.CAREER_SEED;
    var old = Array.isArray(s.orgs) ? s.orgs : [];
    var byId = {};
    old.forEach(function (o) { if (o && o.id) byId[o.id] = o; });

    var orgs = (seed.orgs || []).map(function (so) {
      var o = byId[so.id];
      if (!o) return clone(so);
      var m = clone(so);
      Object.keys(o).forEach(function (k) {
        if (o[k] === undefined || o[k] === null) return;
        m[k] = o[k];
      });
      m.id = so.id;
      m.placeholder = false;
      if (!m.sub) m.sub = so.sub;
      if (!m.rankLabel) m.rankLabel = so.rankLabel;
      return m;
    });

    old.forEach(function (o) {
      if (!o || o.placeholder) return;
      var known = (seed.orgs || []).some(function (so) { return so.id === o.id; });
      if (!known) orgs.push(o);
    });

    var common = s.common || {};
    var c = clone(seed.common);
    ['education', 'specs', 'goals'].forEach(function (k) {
      if (Array.isArray(common[k])) c[k] = common[k];
    });
    if (Array.isArray(common.links)) c.links = common.links;
    c.episodes = Array.isArray(common.episodes) ? common.episodes : clone(seed.common.episodes || []);

    var olib = (common.library && typeof common.library === 'object') ? common.library : {};
    var lib = {
      announcements: Array.isArray(olib.announcements) ? olib.announcements : [],
      sites: Array.isArray(olib.sites) ? olib.sites : [],
      materials: Array.isArray(olib.materials) ? olib.materials : []
    };
    if (!lib.sites.length) {
      var sites = clone((seed.common.library || {}).sites || []);
      (common.links || []).forEach(function (l) {
        if (!l || !l.url) return;
        if (sites.some(function (x) { return x.url === l.url; })) return;
        sites.push({ id: 'st' + (sites.length + 1), label: l.label || l.url, url: l.url, note: '' });
      });
      lib.sites = sites;
    }
    c.library = lib;

    return {
      version: STATE_VERSION,
      updatedAt: s.updatedAt || 0,
      selectedOrgId: s.selectedOrgId || null,
      profile: s.profile || clone(seed.profile),
      common: c,
      orgs: orgs
    };
  }

  /* v5 → v6 : 기관별 월별 로드맵 + 인생계획 대시보드(생애 타임라인·분야 카드)를 더합니다.
     - 기관 값·자소서·필기·면접·자료실은 그대로 보존하고, 로드맵이 비어 있으면 시드로 채웁니다
     - 인생계획은 따로 저장되며, 없는 경우에만 시드 기본값을 넣습니다 */
  function migrateV5toV6(s) {
    var seed = global.CAREER_SEED;
    var old = Array.isArray(s.orgs) ? s.orgs : [];
    var byId = {};
    old.forEach(function (o) { if (o && o.id) byId[o.id] = o; });

    var orgs = (seed.orgs || []).map(function (so) {
      var o = byId[so.id];
      if (!o) return clone(so);
      var m = clone(so);
      Object.keys(o).forEach(function (k) {
        if (o[k] === undefined || o[k] === null) return;
        if (k === 'roadmap') {
          if (Array.isArray(o[k]) && o[k].length) m[k] = o[k]; /* 사용자가 만든 로드맵만 덮어씀 */
          return;
        }
        m[k] = o[k];
      });
      m.id = so.id;
      m.placeholder = false;
      if (!m.sub) m.sub = so.sub;
      if (!m.rankLabel) m.rankLabel = so.rankLabel;
      return m;
    });

    old.forEach(function (o) {
      if (!o || o.placeholder) return;
      var known = (seed.orgs || []).some(function (so) { return so.id === o.id; });
      if (!known) orgs.push(o);
    });

    var life = (s.life && typeof s.life === 'object') ? clone(s.life) : clone(seed.life);
    if (!Array.isArray(life.milestones)) life.milestones = clone(seed.life.milestones);
    if (!Array.isArray(life.areas)) life.areas = clone(seed.life.areas);

    return {
      version: STATE_VERSION,
      updatedAt: s.updatedAt || 0,
      selectedOrgId: s.selectedOrgId || null,
      mode: s.mode === 'life' ? 'life' : 'career',
      lockHash: s.lockHash || '',
      lockSalt: s.lockSalt || '',
      profile: s.profile || clone(seed.profile),
      common: s.common || clone(seed.common),
      life: life,
      orgs: orgs
    };
  }

  /* v6 → v7 : 인생계획에 가족 100세 생애표(구성원 · 연도별 메모)를 더합니다 */
  function migrateV6toV7(s) {
    var seed = global.CAREER_SEED;
    var out = clone(s);
    out.version = STATE_VERSION;
    out.life = out.life || {};
    if (!Array.isArray(out.life.people)) out.life.people = clone((seed.life || {}).people || []);
    if (!out.life.ageNotes || typeof out.life.ageNotes !== 'object') out.life.ageNotes = {};
    return out;
  }

  /* 마음 기록 한 건의 모양을 맞춥니다(예전 백업·직접 만든 JSON도 안전하게) */
  function normalizeMindNote(n) {
    if (!n || typeof n !== 'object') return null;
    var cat = String(n.category || 'diary');
    if (['diary', 'important', 'will'].indexOf(cat) < 0) cat = 'diary';
    return {
      id: n.id || 'mn' + Math.random().toString(36).slice(2, 8),
      date: String(n.date || '').slice(0, 10),
      category: cat,
      title: String(n.title || ''),
      content: String(n.content || ''),
      mood: String(n.mood || ''),
      updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : 0
    };
  }

  /* v7 → v8 : 인생계획에 마음 기록(일기 · 중요한 기록 · 유서)을 더합니다.
     - 기존 마일스톤·분야·100세표·메모는 그대로 두고 mindNotes 배열만 더합니다 */
  function migrateV7toV8(s) {
    var out = clone(s);
    out.version = STATE_VERSION;
    out.life = out.life || {};
    out.life.mindNotes = Array.isArray(out.life.mindNotes)
      ? out.life.mindNotes.map(normalizeMindNote).filter(Boolean)
      : [];
    return out;
  }

  function migrateToV8(s) {
    if (!s || typeof s !== 'object') return s;
    var v = s.version || 1;
    if (v >= 8) return s;
    if (v === 7) return migrateV7toV8(s);
    if (v === 6) return migrateV7toV8(migrateV6toV7(s));
    if (v === 5) return migrateV7toV8(migrateV6toV7(migrateV5toV6(s)));
    if (v === 4) return migrateV7toV8(migrateV6toV7(migrateV5toV6(migrateV4toV5(s))));
    if (v === 3) return migrateV7toV8(migrateV6toV7(migrateV5toV6(migrateV4toV5(migrateV3toV4(s)))));
    if (v === 2) return migrateV7toV8(migrateV6toV7(migrateV5toV6(migrateV4toV5(migrateV3toV4(migrateV2toV3(s))))));
    return migrateV7toV8(migrateV6toV7(migrateV5toV6(migrateV4toV5(migrateV3toV4(migrateV2toV3(migrateV1toV2(s)))))));
  }

  /* 취득 목표 스펙 한 건의 모양을 맞춥니다(예전 백업·직접 만든 JSON도 안전하게) */
  var TARGET_CATS = ['자격증', '어학', '기타'];
  var TARGET_STATUSES = ['planned', 'studying', 'applied', 'done'];
  function normalizeTargetSpec(t) {
    if (!t || typeof t !== 'object') return null;
    var cat = String(t.category || '자격증');
    if (TARGET_CATS.indexOf(cat) < 0) cat = '자격증';
    var st = String(t.status || 'planned');
    if (TARGET_STATUSES.indexOf(st) < 0) st = 'planned';
    var out = {
      id: t.id || 'ts' + Math.random().toString(36).slice(2, 8),
      category: cat,
      name: String(t.name || ''),
      targetDate: String(t.targetDate || '').slice(0, 10),
      roundOrTarget: String(t.roundOrTarget || ''),
      orgNote: String(t.orgNote || ''),
      status: st,
      memo: String(t.memo || '')
    };
    if (t.specId) out.specId = String(t.specId);
    if (t.study && typeof t.study === 'object') out.study = normalizeStudy(t.study);
    return out;
  }

  /* 취득 목표 스펙의 공부 준비 데이터(진도·회독·교재·체크리스트·메모) */
  function normalizeStudy(st) {
    var s = (st && typeof st === 'object') ? st : {};
    var num = function (v, d) { var n = Number(v); return isFinite(n) && n >= 0 ? n : (d || 0); };
    var list = function (arr, kind) {
      return (Array.isArray(arr) ? arr : []).map(function (x, i) {
        if (!x || typeof x !== 'object') return null;
        if (kind === 'book') {
          return {
            id: x.id || 'bk' + (i + 1),
            title: String(x.title || ''),
            progress: Math.max(0, Math.min(100, num(x.progress, 0))),
            done: !!x.done
          };
        }
        return { id: x.id || 'ck' + (i + 1), text: String(x.text || ''), done: !!x.done };
      }).filter(Boolean);
    };
    return {
      targetHours: num(s.targetHours, 0),
      doneHours: num(s.doneHours, 0),
      rounds: num(s.rounds, 0),
      targetRounds: num(s.targetRounds, 3) || 3,
      books: list(s.books, 'book'),
      /* 체크리스트가 아직 없을 때만 시드 기본 단계를 넣습니다(빈 배열은 그대로) */
      checklist: Array.isArray(s.checklist) ? list(s.checklist, 'check') : null,
      notes: String(s.notes || ''),
      updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : 0
    };
  }

  /* v8 → v9 : 스펙관리에 '취득 목표 스펙(targetSpecs)'을 더합니다.
     - 이미 targetSpecs가 배열이면(사용자가 전부 지워 빈 배열인 경우 포함) 손대지 않습니다
     - 없을 때만 시드의 기본 목표를 넣습니다 */
  function migrateV8toV9(s) {
    var seed = global.CAREER_SEED;
    var out = clone(s);
    out.version = STATE_VERSION;
    if (!out.common || typeof out.common !== 'object') out.common = clone(seed.common);
    if (!Array.isArray(out.common.targetSpecs)) {
      out.common.targetSpecs = clone(((seed.common || {}).targetSpecs) || []);
    }
    return out;
  }

  /* ---------- 인생계획 · 저축 대시보드 / 아이 성장 대시보드 ---------- */
  var SAVE_CATS = ['아이들 자산형성', '노후 대비', '주거·목적자금', '비상금', '기타'];
  var KID_PROFILE_KEYS = ['likes', 'interests', 'strengths', 'cautions', 'rhythm'];
  var KID_LOG_TAGS = ['좋아함', '흥미', '건강', '생활', '기타'];

  function posNum(v, d) {
    var n = Number(v);
    return isFinite(n) && n >= 0 ? n : (d || 0);
  }

  /* 저축 목표 한 건의 모양을 맞춥니다(예전 백업·직접 만든 JSON도 안전하게) */
  function normalizeSavingItem(it) {
    if (!it || typeof it !== 'object') return null;
    var cat = String(it.cat || '기타');
    if (SAVE_CATS.indexOf(cat) < 0) cat = '기타';
    var year = parseInt(it.year, 10) || 0;
    if (year && (year < 1950 || year > 2200)) year = 0;
    return {
      id: it.id || 'sv' + Math.random().toString(36).slice(2, 8),
      title: String(it.title || ''),
      cat: cat,
      who: String(it.who || ''),
      year: year,
      goal: Math.round(posNum(it.goal, 0)),
      now: Math.round(posNum(it.now, 0)),
      monthly: Math.round(posNum(it.monthly, 0)),
      rate: Math.min(20, Math.round(posNum(it.rate, 3) * 10) / 10),
      note: String(it.note || '')
    };
  }

  function normalizeSaveCheck(c) {
    if (!c || typeof c !== 'object') return null;
    return {
      id: c.id || 'sk' + Math.random().toString(36).slice(2, 8),
      text: String(c.text || ''),
      done: !!c.done,
      memo: String(c.memo || '')
    };
  }

  function normalizeSavings(sv) {
    var seed = ((global.CAREER_SEED || {}).life || {}).savings || {};
    var s = (sv && typeof sv === 'object') ? sv : {};
    return {
      monthlyBudget: Math.round(posNum(s.monthlyBudget, 0)),
      items: (Array.isArray(s.items) ? s.items : []).map(normalizeSavingItem).filter(Boolean),
      checklist: (Array.isArray(s.checklist) ? s.checklist : clone(seed.checklist || [])).map(normalizeSaveCheck).filter(Boolean),
      lastReview: String(s.lastReview || '').slice(0, 10)
    };
  }

  /* 아이 한 명의 모양을 맞춥니다 — 단계 체크·관찰 프로필·성장 기록 포함 */
  function normalizeKidProfile(pr) {
    var p = (pr && typeof pr === 'object') ? pr : {};
    var out = {};
    KID_PROFILE_KEYS.forEach(function (g) {
      out[g] = (Array.isArray(p[g]) ? p[g] : []).map(function (x) {
        if (!x || typeof x !== 'object') return null;
        var text = String(x.text || '');
        if (!text.trim()) return null;
        return { id: x.id || 'kp' + Math.random().toString(36).slice(2, 8), text: text };
      }).filter(Boolean);
    });
    return out;
  }

  function normalizeKidStages(st) {
    var src = (st && typeof st === 'object') ? st : {};
    var out = {};
    Object.keys(src).forEach(function (key) {
      var v = (src[key] && typeof src[key] === 'object') ? src[key] : {};
      var done = {};
      if (v.done && typeof v.done === 'object') {
        Object.keys(v.done).forEach(function (k) { if (v.done[k]) done[k] = true; });
      }
      out[key] = {
        done: done,
        custom: (Array.isArray(v.custom) ? v.custom : []).map(function (c) {
          if (!c || typeof c !== 'object' || !String(c.text || '').trim()) return null;
          return { id: c.id || 'kc' + Math.random().toString(36).slice(2, 8), text: String(c.text), done: !!c.done };
        }).filter(Boolean),
        memo: String(v.memo || '')
      };
    });
    return out;
  }

  function normalizeKid(k) {
    if (!k || typeof k !== 'object') return null;
    var birth = String(k.birth || '');
    if (!/^\d{4}-\d{2}$/.test(birth)) birth = birth.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(birth)) birth = '';
    return {
      id: k.id || 'kd' + Math.random().toString(36).slice(2, 8),
      name: String(k.name || ''),
      birth: birth,
      stages: normalizeKidStages(k.stages),
      profile: normalizeKidProfile(k.profile),
      logs: (Array.isArray(k.logs) ? k.logs : []).map(function (l) {
        if (!l || typeof l !== 'object') return null;
        var text = String(l.text || '');
        if (!text.trim()) return null;
        var tag = String(l.tag || '기타');
        if (KID_LOG_TAGS.indexOf(tag) < 0) tag = '기타';
        return {
          id: l.id || 'kl' + Math.random().toString(36).slice(2, 8),
          date: String(l.date || '').slice(0, 10),
          tag: tag,
          text: text
        };
      }).filter(Boolean)
    };
  }

  function normalizeChild(ch) {
    var seed = ((global.CAREER_SEED || {}).life || {}).child || {};
    var c = (ch && typeof ch === 'object') ? ch : null;
    if (!c) return clone(seed);
    var kids = (Array.isArray(c.kids) ? c.kids : []).map(normalizeKid).filter(Boolean);
    var out = {
      kids: kids,
      activeId: String(c.activeId || ''),
      lastStage: String(c.lastStage || '')
    };
    var has = kids.some(function (k) { return k.id === out.activeId; });
    if (!has) out.activeId = kids.length ? kids[0].id : '';
    return out;
  }

  /* ---------- 인생계획 · 2027 만다라트(81칸) ----------
     - blocks: 9개 블록 × 9칸 문구(줄바꿈은 \n). blocks[4]가 가운데 블록(8기둥 + 핵심 문장)
     - status: 9개 블록 × 9칸 색칠 상태('' 미시작 · 'doing' △ · 'done' ○ · 'hold' ✕)
     - 기둥 칸(가운데 블록의 각 칸 ↔ 바깥 블록의 가운데 칸)은 문구·색이 항상 같도록 맞춥니다
     - state에 없으면 이 기기의 개별 저장 키(roadmap_mandalart_2027_v1) → 그래도 없으면 시드로 채웁니다 */
  var MANDALA_LS_KEY = 'roadmap_mandalart_2027_v1';

  function normMandalartStatus(v) {
    var s = String(v == null ? '' : v).toLowerCase();
    if (s === 'done' || s === 'o' || s === '○' || s === '완료' || s === '2') return 'done';
    if (s === 'doing' || s === '△' || s === '진행' || s === '1') return 'doing';
    if (s === 'hold' || s === 'x' || s === '✕' || s === '✖' || s === '보류' || s === '3') return 'hold';
    return '';
  }

  function normalizeMandalart(m) {
    var seed = ((global.CAREER_SEED || {}).life || {}).mandalart || {};
    var src = (m && typeof m === 'object') ? m : null;
    if (!src) {
      try {
        var raw = localStorage.getItem(MANDALA_LS_KEY);
        if (raw) { var p = JSON.parse(raw); if (p && typeof p === 'object') src = p; }
      } catch (e) { }
    }
    if (!src || typeof src !== 'object') src = {};
    var sb = Array.isArray(seed.blocks) ? seed.blocks : [];
    var blocks = [], status = [];
    for (var b = 0; b < 9; b++) {
      var brow = (Array.isArray(src.blocks) && Array.isArray(src.blocks[b])) ? src.blocks[b] : [];
      var srow = (Array.isArray(src.status) && Array.isArray(src.status[b])) ? src.status[b] : [];
      var sbrow = Array.isArray(sb[b]) ? sb[b] : [];
      var bcol = [], scol = [];
      for (var c = 0; c < 9; c++) {
        bcol.push(typeof brow[c] === 'string' ? brow[c] : (typeof sbrow[c] === 'string' ? sbrow[c] : ''));
        scol.push(normMandalartStatus(srow[c]));
      }
      blocks.push(bcol); status.push(scol);
    }
    /* 기둥 칸 — 가운데 블록 칸을 기준으로 바깥 블록 가운데 칸과 문구·색을 맞춥니다 */
    for (b = 0; b < 9; b++) {
      if (b === 4) continue;
      blocks[b][4] = blocks[4][b];
      var pst = status[4][b] || status[b][4] || '';
      status[4][b] = status[b][4] = pst;
    }
    var title = typeof src.title === 'string' ? src.title : blocks[4][4];
    blocks[4][4] = title;
    return {
      version: 1,
      title: title,
      blocks: blocks,
      status: status,
      updatedAt: typeof src.updatedAt === 'number' ? src.updatedAt : 0
    };
  }

  /* ---------- 인생계획 · 재난대비 물품 64 체크리스트 ----------
     - items: [{ id, cat('bag'|'baby'|'home'|'info'), ico, name, hint, status(''|'low'|'have'|'na'), note, custom? }]
     - state에 없으면 이 기기의 개별 저장 키(roadmap_disaster_64_v1) → 그래도 없으면 시드(64개)로 채웁니다
     - 처음 만든 뒤에는 사용자가 고친 이름·메모·상태·추가 물품을 그대로 보존합니다 */
  var DISASTER_LS_KEY = 'roadmap_disaster_64_v1';
  var DISASTER_CATS = ['bag', 'baby', 'home', 'info'];

  function normDisasterStatus(v) {
    var s = String(v == null ? '' : v).toLowerCase();
    if (s === 'have' || s === 'o' || s === '○' || s === '보유' || s === '보유완료' || s === '보유 완료' || s === '3') return 'have';
    if (s === 'low' || s === '△' || s === '부족' || s === '부족·임박' || s === '부족임박' || s === '임박' || s === '1') return 'low';
    if (s === 'na' || s === 'x' || s === '✕' || s === '✖' || s === '해당없음' || s === '해당없음' || s === '해당 없음' || s === '2') return 'na';
    return '';
  }

  function normalizeDisaster(d) {
    var seed = ((global.CAREER_SEED || {}).life || {}).disaster || {};
    var src = (d && typeof d === 'object') ? d : null;
    if (!src) {
      try {
        var raw = localStorage.getItem(DISASTER_LS_KEY);
        if (raw) { var p = JSON.parse(raw); if (p && typeof p === 'object') src = p; }
      } catch (e) { }
    }
    if (!src || typeof src !== 'object') src = {};
    var srcItems = Array.isArray(src.items) ? src.items : null;
    var out = [], seen = {};
    if (srcItems && srcItems.length) {
      srcItems.forEach(function (it, i) {
        if (!it || typeof it !== 'object') return;
        var cat = DISASTER_CATS.indexOf(it.cat) >= 0 ? it.cat : 'bag';
        var id = (typeof it.id === 'string' && it.id) ? it.id.slice(0, 48) : ('x-' + cat + '-' + i);
        if (seen[id]) id = id + '-' + i;
        seen[id] = true;
        out.push({
          id: id,
          cat: cat,
          ico: typeof it.ico === 'string' ? it.ico.slice(0, 2) : '',
          name: typeof it.name === 'string' ? it.name.slice(0, 40) : '',
          hint: typeof it.hint === 'string' ? it.hint.slice(0, 80) : '',
          status: normDisasterStatus(it.status),
          note: typeof it.note === 'string' ? it.note.slice(0, 120) : '',
          custom: !!it.custom
        });
      });
    }
    if (!out.length) {
      var si = Array.isArray(seed.items) ? seed.items : [];
      si.forEach(function (it) {
        if (!it || typeof it !== 'object') return;
        out.push({
          id: String(it.id || ''),
          cat: DISASTER_CATS.indexOf(it.cat) >= 0 ? it.cat : 'bag',
          ico: typeof it.ico === 'string' ? it.ico : '',
          name: typeof it.name === 'string' ? it.name : '',
          hint: typeof it.hint === 'string' ? it.hint : '',
          status: '',
          note: '',
          custom: false
        });
      });
    }
    return {
      version: 1,
      items: out,
      updatedAt: typeof src.updatedAt === 'number' ? src.updatedAt : 0
    };
  }

  /* ---------- 진로계획 · 스펙 — AI 시대 평생 자격증 지도 64 ----------
     - items: [{ id, cat('q1'|'q2'|'q3'|'q4'), ico, name, hint, status(''|'doing'|'done'|'skip'), note, custom? }]
     - state.common.certmap64에 저장. 없으면 이 기기의 개별 저장 키(roadmap_cert_map_64_v1) → 시드(64개) 순으로 채웁니다
     - 처음 만든 뒤에는 사용자가 고친 이름·설명·메모·상태·추가 항목을 그대로 보존합니다 (기존 common 값·버전 불변) */
  var CERTMAP_LS_KEY = 'roadmap_cert_map_64_v1';
  var CERTMAP_CATS = ['q1', 'q2', 'q3', 'q4'];

  function normCertmapStatus(v) {
    var s = String(v == null ? '' : v).toLowerCase();
    if (s === 'done' || s === 'o' || s === '○' || s === '보유' || s === '취득' || s === '보유·취득' || s === '보유취득' || s === '3') return 'done';
    if (s === 'doing' || s === '△' || s === '준비' || s === '준비 중' || s === '준비중' || s === '1') return 'doing';
    if (s === 'skip' || s === 'x' || s === '✕' || s === '✖' || s === '보류' || s === '제외' || s === '보류·제외' || s === '2') return 'skip';
    return '';
  }

  function normalizeCertmap(d) {
    var seed = ((global.CAREER_SEED || {}).common || {}).certmap64 || {};
    var src = (d && typeof d === 'object') ? d : null;
    if (!src) {
      try {
        var raw = localStorage.getItem(CERTMAP_LS_KEY);
        if (raw) { var p = JSON.parse(raw); if (p && typeof p === 'object') src = p; }
      } catch (e) { }
    }
    if (!src || typeof src !== 'object') src = {};
    var srcItems = Array.isArray(src.items) ? src.items : null;
    var out = [], seen = {};
    if (srcItems && srcItems.length) {
      srcItems.forEach(function (it, i) {
        if (!it || typeof it !== 'object') return;
        var cat = CERTMAP_CATS.indexOf(it.cat) >= 0 ? it.cat : 'q1';
        var id = (typeof it.id === 'string' && it.id) ? it.id.slice(0, 48) : ('x-' + cat + '-' + i);
        if (seen[id]) id = id + '-' + i;
        seen[id] = true;
        out.push({
          id: id,
          cat: cat,
          ico: typeof it.ico === 'string' ? it.ico.slice(0, 3) : '',
          name: typeof it.name === 'string' ? it.name.slice(0, 40) : '',
          hint: typeof it.hint === 'string' ? it.hint.slice(0, 40) : '',
          status: normCertmapStatus(it.status),
          note: typeof it.note === 'string' ? it.note.slice(0, 120) : '',
          custom: !!it.custom
        });
      });
    }
    if (!out.length) {
      var si = Array.isArray(seed.items) ? seed.items : [];
      si.forEach(function (it) {
        if (!it || typeof it !== 'object') return;
        out.push({
          id: String(it.id || ''),
          cat: CERTMAP_CATS.indexOf(it.cat) >= 0 ? it.cat : 'q1',
          ico: typeof it.ico === 'string' ? it.ico : '',
          name: typeof it.name === 'string' ? it.name : '',
          hint: typeof it.hint === 'string' ? it.hint : '',
          status: normCertmapStatus(it.status),
          note: typeof it.note === 'string' ? it.note : '',
          custom: false
        });
      });
    }
    return {
      version: 1,
      items: out,
      updatedAt: typeof src.updatedAt === 'number' ? src.updatedAt : 0
    };
  }

  /* v9 → v10 : 인생계획에 저축 대시보드 · 아이 성장 대시보드를 더합니다.
     - 이미 있는 값은 그대로 두고, 비어 있을 때만 새 구조를 채웁니다 */
  function migrateV9toV10(s) {
    var out = clone(s);
    out.version = STATE_VERSION;
    out.life = out.life || {};
    out.life.savings = normalizeSavings(out.life.savings);
    out.life.child = normalizeChild(out.life.child);
    return out;
  }

  function migrate(s) {
    if (!s || typeof s !== 'object') return s;
    if ((s.version || 1) >= STATE_VERSION) return s;
    return migrateV9toV10(migrateV8toV9(migrateToV8(s)));
  }

  function normalizeOrg(o, seedOrg) {
    if (!o.letters || !Array.isArray(o.letters)) o.letters = [];
    o.letters.forEach(function (l) {
      if (!l.status) l.status = l.draft ? '작성중' : '미작성';
      if (typeof l.limit !== 'number') l.limit = parseInt(l.limit, 10) || 0;
      if (l.draft === undefined) l.draft = '';
    });
    if (!o.exam || typeof o.exam !== 'object') o.exam = { note: '', parts: [] };
    if (!Array.isArray(o.exam.parts)) o.exam.parts = [];
    if (!Array.isArray(o.interviews)) o.interviews = [];
    if (!Array.isArray(o.questions)) o.questions = [];
    o.questions.forEach(function (q) { if (q.done === undefined) q.done = false; });
    if (!Array.isArray(o.roadmap)) o.roadmap = [];
    o.roadmap.forEach(function (r) {
      if (!r.month) r.month = '';
      if (r.done === undefined) r.done = false;
    });
    if (!Array.isArray(o.books)) o.books = [];
    o.books.forEach(function (b) {
      if (!b.kind) b.kind = '교재';
      if (typeof b.rounds !== 'number') b.rounds = 0;
      if (!b.target) b.target = 3;
    });
    if (!Array.isArray(o.certs)) o.certs = [];
    if (!Array.isArray(o.recSpecs)) o.recSpecs = [];
    if (!Array.isArray(o.stages)) o.stages = [];
    if (!Array.isArray(o.facts)) o.facts = [];
    if (!o.bonus) o.bonus = { note: '', items: [] };
    if (!Array.isArray(o.bonus.items)) o.bonus.items = [];
    if (o.bonus.note === undefined) o.bonus.note = '';
    /* 31주 데이터는 보존만 하고 화면에서는 쓰지 않습니다 */
    if (!o.curriculum || typeof o.curriculum.done !== 'object') o.curriculum = emptyCurriculum();
    if (o.memo === undefined) o.memo = '';
    return o;
  }

  function mergeDefaults(state, seed) {
    state = migrate(state);
    if (!state) return clone(seed);
    state.version = STATE_VERSION;
    if (!state.profile) state.profile = clone(seed.profile);
    if (state.selectedOrgId === undefined) state.selectedOrgId = null;
    if (state.lockHash === undefined || state.lockHash === null) state.lockHash = '';
    if (state.lockSalt === undefined || state.lockSalt === null) state.lockSalt = '';
    if (!state.common) state.common = clone(seed.common);
    if (!Array.isArray(state.common.education)) state.common.education = clone(seed.common.education);
    if (!Array.isArray(state.common.specs)) state.common.specs = specsFromOwned(state.common.owned || []);
    ['goals', 'links'].forEach(function (k) {
      if (!Array.isArray(state.common[k])) state.common[k] = clone(seed.common[k]);
    });
    /* 취득 목표 스펙 — 없을 때만 기본값을 채우고, 빈 배열은 그대로 둡니다 */
    if (!Array.isArray(state.common.targetSpecs)) state.common.targetSpecs = clone((seed.common || {}).targetSpecs || []);
    state.common.targetSpecs = state.common.targetSpecs.map(normalizeTargetSpec).filter(Boolean);
    if (!Array.isArray(state.common.episodes)) state.common.episodes = clone(seed.common.episodes || []);
    if (!state.life || typeof state.life !== 'object') state.life = clone(seed.life || {});
    if (!Array.isArray(state.life.milestones)) state.life.milestones = clone((seed.life || {}).milestones || []);
    if (!Array.isArray(state.life.people)) state.life.people = clone((seed.life || {}).people || []);
    if (!state.life.ageNotes || typeof state.life.ageNotes !== 'object') state.life.ageNotes = {};
    if (!Array.isArray(state.life.mindNotes)) state.life.mindNotes = [];
    state.life.mindNotes = state.life.mindNotes.map(normalizeMindNote).filter(Boolean);
    /* 인생계획 — 저축 대시보드 · 아이 성장 대시보드 (없으면 시드 기본값, 빈 배열은 그대로) */
    state.life.savings = normalizeSavings(state.life.savings);
    state.life.child = normalizeChild(state.life.child);
    /* 인생계획 — 2027 만다라트(81칸). 없으면 개별 저장 키 → 시드 순으로 채웁니다(기존 데이터·버전 불변) */
    state.life.mandalart = normalizeMandalart(state.life.mandalart);
    /* 인생계획 — 재난대비 물품 64. 없으면 개별 저장 키 → 시드 순으로 채웁니다(기존 데이터·버전 불변) */
    state.life.disaster = normalizeDisaster(state.life.disaster);
    /* 진로계획 · 스펙 — AI 시대 평생 자격증 지도 64. 없으면 개별 저장 키 → 시드 순으로 채웁니다(기존 데이터·버전 불변) */
    state.common.certmap64 = normalizeCertmap(state.common.certmap64);
    state.life.people.forEach(function (p) {
      if (p.planned === undefined) p.planned = false;
      if (typeof p.birth !== 'number') p.birth = parseInt(p.birth, 10) || 0;
    });
    if (!Array.isArray(state.life.areas)) state.life.areas = clone((seed.life || {}).areas || []);
    state.life.milestones.forEach(function (m) { if (m.done === undefined) m.done = false; });
    state.life.areas.forEach(function (a) {
      if (!Array.isArray(a.items)) a.items = [];
      a.items.forEach(function (it) { if (typeof it.progress !== 'number') it.progress = parseInt(it.progress, 10) || 0; });
    });
    if (['career', 'life', 'knowledge', 'home'].indexOf(state.mode) < 0) state.mode = 'career';
    if (!state.common.library || typeof state.common.library !== 'object') state.common.library = clone(seed.common.library || {});
    var lib = state.common.library;
    ['announcements', 'sites', 'materials'].forEach(function (k) {
      if (!Array.isArray(lib[k])) lib[k] = [];
    });
    /* 필기 심화교재(PDF 뷰어) 메모·Q&A — 없으면 빈 구조를 만들어 둡니다 */
    if (!state.common.warmupStudy || typeof state.common.warmupStudy !== 'object') {
      state.common.warmupStudy = { book: 'vol1', pages: {}, notes: [], qa: [], draws: {}, texts: {}, model: 'gemini-2.5-flash', includePage: true };
    }
    var wu = state.common.warmupStudy;
    if (!wu.pages || typeof wu.pages !== 'object') wu.pages = {};
    if (!Array.isArray(wu.notes)) wu.notes = [];
    if (!Array.isArray(wu.qa)) wu.qa = [];
    if (!wu.draws || typeof wu.draws !== 'object') wu.draws = {};
    if (!wu.texts || typeof wu.texts !== 'object') wu.texts = {};
    if (!wu.book) wu.book = 'vol1';
    if (!wu.model) wu.model = 'gemini-2.5-flash';
    if (wu.includePage === undefined) wu.includePage = true;

    /* 공부방(S펜 필기 노트 · PDF 주석) — 없으면 빈 구조만 만들어 둡니다 (기존 데이터·버전 불변) */
    if (!state.common.studyRoom || typeof state.common.studyRoom !== 'object') {
      state.common.studyRoom = { notes: [], activeId: '' };
    }
    if (!Array.isArray(state.common.studyRoom.notes)) state.common.studyRoom.notes = [];
    if (!state.common.studyRoom.activeId) state.common.studyRoom.activeId = '';

    if (!Array.isArray(state.orgs)) state.orgs = clone(seed.orgs);
    state.orgs.forEach(function (o, oi) {
      if (!o.rankLabel) o.rankLabel = String(oi + 1);
      /* 시드에 있는 기관이면 나중에 추가된 필드(채용 홈페이지·자소서 문항 등)를 채워 넣습니다 */
      var sd = (seed.orgs || []).filter(function (x) { return x.id === o.id; })[0];
      if (sd && !o.placeholder) {
        ['sub', 'recruitUrl', 'recruitNote'].forEach(function (k) {
          if (o[k] === undefined && sd[k] !== undefined) o[k] = sd[k];
        });
        if (!o.letters || !o.letters.length) {
          if (o.letters === undefined && sd.letters) o.letters = clone(sd.letters);
        }
        if (o.exam === undefined && sd.exam) o.exam = clone(sd.exam);
        if (o.interviews === undefined && sd.interviews) o.interviews = clone(sd.interviews);
        if (o.questions === undefined && sd.questions) o.questions = clone(sd.questions);
        if (o.roadmap === undefined && sd.roadmap) o.roadmap = clone(sd.roadmap);
      }
      normalizeOrg(o, sd);
    });
    return state;
  }

  function readLocal() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return null;
      return mergeDefaults(s, global.CAREER_SEED);
    } catch (e) { return null; }
  }

  function writeLocal(s) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
  }

  var Store = {
    state: null,
    listeners: [],
    signedIn: false,
    email: '',
    syncing: false,
    lastSyncAt: 0,
    lastError: '',
    lastWriteOk: true,
    _pushTimer: null,
    _pushing: false,
    _dirty: false,
    _mergeHooks: [],

    init: function () {
      var cfg = global.CAREER_CONFIG || {};
      if (global.SB && cfg.supabaseUrl) SB.init(cfg.supabaseUrl, cfg.supabaseAnonKey || '');
      var local = readLocal();
      this.state = local || mergeDefaults(clone(global.CAREER_SEED), global.CAREER_SEED);
      if (!local) { this.state.updatedAt = 0; writeLocal(this.state); }
      this.signedIn = !!(global.SB && SB.signedIn);
      this.email = this.signedIn ? SB.email() : '';
      var self = this;
      if (global.SB && SB.configured) {
        SB.consumeRedirect().then(function (ok) {
          if (!ok) return;
          self.signedIn = true;
          self.email = SB.email();
          return self.pull(true);
        }).then(function () { self.emit(); }).catch(function () { self.emit(); });
      }
      return this;
    },

    onChange: function (fn) { this.listeners.push(fn); },
    /* pull() 에서 '이 기기가 더 최신'이라 서버로 올리기 직전, 다른 모듈이 원격 payload 와 합칠 기회 (아기 성장일기 메타 등) */
    onRemoteMerge: function (fn) { if (typeof fn === 'function') this._mergeHooks.push(fn); },
    emit: function () {
      var self = this;
      this.listeners.forEach(function (fn) { try { fn(self); } catch (e) { } });
    },

    save: function () {
      this.state.updatedAt = Date.now();
      this.lastWriteOk = writeLocal(this.state);
      this._dirty = true;
      if (this.signedIn) this.schedulePush();
      this.emit();
    },

    commit: function () { this.save(); },

    schedulePush: function () {
      var self = this;
      if (this._pushTimer) clearTimeout(this._pushTimer);
      this._pushTimer = setTimeout(function () { self.push(); }, 700);
    },

    push: async function () {
      if (!this.signedIn || !global.SB) return;
      if (this._pushing) { this._dirty = true; return; }
      this._pushing = true;
      this.syncing = true;
      this.emit();
      var snapshot = clone(this.state);
      try {
        await SB.upsert('career_state', [{
          user_id: SB.userId(),
          payload: snapshot,
          updated_at: new Date().toISOString()
        }], 'user_id');
        this._dirty = false;
        this.lastSyncAt = Date.now();
        this.lastError = '';
      } catch (e) {
        this.lastError = (e && e.message) || '동기화 실패';
      } finally {
        this._pushing = false;
        this.syncing = false;
        this.emit();
        if (this._dirty && !this.lastError) this.schedulePush();
      }
    },

    pull: async function (preferRemote) {
      if (!this.signedIn || !global.SB) return false;
      this.syncing = true;
      this.emit();
      try {
        var rows = await SB.select('career_state', 'select=payload,updated_at&limit=1');
        var row = rows && rows[0];
        var remoteTime = row && row.updated_at ? new Date(row.updated_at).getTime() : 0;
        if (row && row.payload) {
          if (!preferRemote && (this.state.updatedAt || 0) > remoteTime) {
            var hooks = this._mergeHooks || [];
            for (var hi = 0; hi < hooks.length; hi++) { try { hooks[hi](row.payload, this.state); } catch (e) { } }
            await this.push();
          } else {
            var remote = mergeDefaults(row.payload, global.CAREER_SEED);
            remote.updatedAt = remoteTime;
            this.state = remote;
            writeLocal(this.state);
            this.lastSyncAt = Date.now();
          }
        } else {
          await this.push();
        }
        this.lastError = '';
        return true;
      } catch (e) {
        this.lastError = (e && e.message) || '불러오기 실패';
        return false;
      } finally {
        this.syncing = false;
        this.emit();
      }
    },

    signIn: async function (email) {
      if (!global.SB || !SB.configured) throw new Error('동기화가 설정되지 않았습니다');
      await SB.sendMagicLink(email);
    },

    signOut: async function () {
      if (global.SB) await SB.signOut();
      this.signedIn = false;
      this.email = '';
      this.lastSyncAt = 0;
      this.emit();
    },

    resetLocal: function () {
      this.state = mergeDefaults(clone(global.CAREER_SEED), global.CAREER_SEED);
      this.state.updatedAt = Date.now();
      writeLocal(this.state);
      this.emit();
    },

    importState: async function (raw) {
      if (!raw || typeof raw !== 'object') throw new Error('올바른 백업 파일이 아닙니다');
      var merged = mergeDefaults(clone(raw), global.CAREER_SEED);
      merged.updatedAt = Date.now();
      this.state = merged;
      this.lastWriteOk = writeLocal(this.state);
      if (this.signedIn) await this.push();
      this.emit();
      return true;
    },

    /* 2027 만다라트(81칸) 정규화와 이 기기 개별 저장 키 — js/mandalart.js 에서 사용 */
    normalizeMandalart: normalizeMandalart,
    MANDALA_LS_KEY: MANDALA_LS_KEY,
    /* 재난대비 물품 64 정규화와 이 기기 개별 저장 키 — js/disaster.js 에서 사용 */
    normalizeDisaster: normalizeDisaster,
    DISASTER_LS_KEY: DISASTER_LS_KEY,
    /* AI 시대 평생 자격증 지도 64 정규화와 이 기기 개별 저장 키 — js/certmap64.js 에서 사용 */
    normalizeCertmap: normalizeCertmap,
    CERTMAP_LS_KEY: CERTMAP_LS_KEY
  };

  global.Store = Store;
  global.CAREER_STATE_VERSION = STATE_VERSION;
})(window);
