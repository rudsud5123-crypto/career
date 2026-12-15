/* ============================================================================
   진로계획 저장소 v3
   - 로컬 우선(localStorage) → 로그인하면 Supabase(career_state)와 동기화
   - v1(기관 구분 없음) → v2(기관별 분리) → v3(학력·스펙 상세 + 1~4순위 기관)
     순서로 마이그레이션하며, 사용자가 체크한 진도·메모는 최대한 그대로 옮깁니다
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_KEY = 'career.state.v1';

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

  /* v1 → v2 : 기관 개념이 없던 데이터를 코라드 기관으로 옮깁니다 */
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

  function migrate(s) {
    if (!s || typeof s !== 'object') return s;
    var v = s.version || 1;
    if (v >= 4) return s;
    if (v === 3) return migrateV3toV4(s);
    if (v === 2) return migrateV3toV4(migrateV2toV3(s));
    return migrateV3toV4(migrateV2toV3(migrateV1toV2(s)));
  }

  function mergeDefaults(state, seed) {
    state = migrate(state);
    if (!state) return clone(seed);
    if (state.version === undefined) state.version = 4;
    state.version = 4;
    if (!state.profile) state.profile = clone(seed.profile);
    if (state.selectedOrgId === undefined) state.selectedOrgId = null;
    if (!state.common) state.common = clone(seed.common);
    if (!Array.isArray(state.common.education)) state.common.education = clone(seed.common.education);
    if (!Array.isArray(state.common.specs)) state.common.specs = specsFromOwned(state.common.owned || []);
    ['goals', 'links'].forEach(function (k) {
      if (!Array.isArray(state.common[k])) state.common[k] = clone(seed.common[k]);
    });
    if (!Array.isArray(state.orgs)) state.orgs = clone(seed.orgs);
    state.orgs.forEach(function (o, oi) {
      if (!o.rankLabel) o.rankLabel = String(oi + 1);
      /* 시드에 있는 기관이면 나중에 추가된 필드(채용 홈페이지 주소 등)를 채워 넣습니다 */
      var sd = (seed.orgs || []).filter(function (x) { return x.id === o.id; })[0];
      if (sd && !o.placeholder) {
        ['sub', 'recruitUrl', 'recruitNote', 'focusNote'].forEach(function (k) {
          if (o[k] === undefined && sd[k] !== undefined) o[k] = sd[k];
        });
      }
      if (!o.bonus) o.bonus = { note: '', items: [] };
      if (!Array.isArray(o.bonus.items)) o.bonus.items = [];
      if (!Array.isArray(o.recSpecs)) o.recSpecs = [];
      if (!Array.isArray(o.certs)) o.certs = [];
      if (!Array.isArray(o.books)) o.books = [];
      if (!Array.isArray(o.stages)) o.stages = [];
      if (!Array.isArray(o.facts)) o.facts = [];
      if (!o.curriculum || typeof o.curriculum.done !== 'object') o.curriculum = emptyCurriculum();
      if (o.memo === undefined) o.memo = '';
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
          return self.pull();
        }).then(function () { self.emit(); }).catch(function () { self.emit(); });
      }
      return this;
    },

    onChange: function (fn) { this.listeners.push(fn); },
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

    pull: async function () {
      if (!this.signedIn || !global.SB) return false;
      this.syncing = true;
      this.emit();
      try {
        var rows = await SB.select('career_state', 'select=payload,updated_at&limit=1');
        var row = rows && rows[0];
        var remoteTime = row && row.updated_at ? new Date(row.updated_at).getTime() : 0;
        if (row && row.payload) {
          if ((this.state.updatedAt || 0) > remoteTime) {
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
    }
  };

  global.Store = Store;
})(window);
