/* ============================================================================
   진로계획 저장소 v2
   - 로컬 우선(localStorage) → 로그인하면 Supabase(career_state)와 동기화
   - v1(기관 구분 없음) 데이터는 코라드 기관 데이터로 옮겨 마이그레이션
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_KEY = 'career.state.v1';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function emptyCurriculum() { return { done: {}, note: '' }; }

  function migrate(s) {
    if (!s || typeof s !== 'object') return s;
    if ((s.version || 1) >= 2) return s;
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
        owned: (oldSpecs.owned && oldSpecs.owned.length) ? oldSpecs.owned : clone(seed.common.owned),
        goals: s.goals || clone(seed.common.goals),
        links: s.links || clone(seed.common.links)
      },
      orgs: orgs
    };
  }

  function mergeDefaults(state, seed) {
    state = migrate(state);
    if (!state) return clone(seed);
    if (state.version === undefined) state.version = 2;
    if (!state.profile) state.profile = clone(seed.profile);
    if (state.selectedOrgId === undefined) state.selectedOrgId = null;
    if (!state.common) state.common = clone(seed.common);
    ['owned', 'goals', 'links'].forEach(function (k) {
      if (!Array.isArray(state.common[k])) state.common[k] = clone(seed.common[k]);
    });
    if (!Array.isArray(state.orgs)) state.orgs = clone(seed.orgs);
    state.orgs.forEach(function (o) {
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
    try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch (e) { }
  }

  var Store = {
    state: null,
    listeners: [],
    signedIn: false,
    email: '',
    syncing: false,
    lastSyncAt: 0,
    lastError: '',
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
      writeLocal(this.state);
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
