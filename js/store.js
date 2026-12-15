/* ============================================================================
   진로계획 저장소
   - 로컬 우선(localStorage) → 로그인하면 Supabase(career_state)와 동기화
   - 고칠 때마다 저장하고, 0.7초 뒤 한 번만 서버로 올립니다
   ========================================================================== */
(function (global) {
  'use strict';

  var LS_KEY = 'career.state.v1';

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function mergeDefaults(state, seed) {
    Object.keys(seed).forEach(function (k) {
      if (state[k] === undefined) state[k] = clone(seed[k]);
    });
    if (!state.specs) state.specs = clone(seed.specs);
    ['score', 'owned', 'certs', 'books'].forEach(function (k) {
      if (state.specs[k] === undefined) state.specs[k] = clone(seed.specs[k]);
    });
    if (!state.curriculum || typeof state.curriculum.done !== 'object') {
      state.curriculum = clone(seed.curriculum);
    }
    if (!Array.isArray(state.orgs)) state.orgs = clone(seed.orgs);
    if (!Array.isArray(state.goals)) state.goals = clone(seed.goals);
    if (!Array.isArray(state.links)) state.links = clone(seed.links);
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

    /* 화면에서 고친 뒤 호출 — 저장과 다시 그리기를 한 번에 */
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
        if (global.SB && typeof global.SB === 'object') { /* noop */ }
        if (navigator.onLine === false) this.lastError = '오프라인';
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
