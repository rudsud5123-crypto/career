/* ============================================================================
   Supabase 클라이언트 (SDK 없이 REST/GoTrue 직접 호출)
   - 이메일 매직링크 로그인 · 세션 갱신 · 로그아웃
   - PostgREST select / upsert
   ========================================================================== */
(function (global) {
  'use strict';

  var SESSION_KEY = 'career.session.v1';

  function nowSec() { return Math.floor(Date.now() / 1000); }

  function readSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !s.access_token) return null;
      return s;
    } catch (e) { return null; }
  }

  function writeSession(s) {
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* 저장 실패는 무시 */ }
  }

  var SB = {
    url: '',
    anonKey: '',
    session: null,
    _refreshing: null,

    init: function (url, anonKey) {
      this.url = (url || '').replace(/\/+$/, '');
      this.anonKey = anonKey || '';
      this.session = readSession();
      return this;
    },

    get configured() { return !!(this.url && this.anonKey); },
    get signedIn() { return !!(this.configured && this.session && this.session.access_token); },

    _headers: function (extra) {
      var h = { apikey: this.anonKey, 'Content-Type': 'application/json' };
      if (this.session && this.session.access_token) {
        h.Authorization = 'Bearer ' + this.session.access_token;
      }
      return Object.assign(h, extra || {});
    },

    _request: async function (path, opts) {
      opts = opts || {};
      var res = await fetch(this.url + path, {
        method: opts.method || 'GET',
        headers: this._headers(opts.headers),
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
      });
      var text = await res.text();
      var data = null;
      if (text) {
        try { data = JSON.parse(text); } catch (e) { data = text; }
      }
      if (!res.ok) {
        var msg = (data && (data.msg || data.message || data.error_description || data.error)) || ('HTTP ' + res.status);
        var err = new Error(msg);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    },

    sendMagicLink: async function (email) {
      var redirectTo = location.origin + location.pathname;
      var path = '/auth/v1/otp?redirect_to=' + encodeURIComponent(redirectTo);
      return this._request(path, { method: 'POST', body: { email: email, create_user: false } });
    },

    consumeRedirect: async function () {
      if (!this.configured) return false;
      if (!location.hash) return false;
      var raw = location.hash.charAt(0) === '#' ? location.hash.slice(1) : location.hash;
      if (raw.indexOf('access_token=') === -1) return false;
      var p = new URLSearchParams(raw);
      var access = p.get('access_token');
      var refresh = p.get('refresh_token');
      if (!access) return false;
      var expiresIn = parseInt(p.get('expires_in') || '3600', 10);
      this.session = {
        access_token: access,
        refresh_token: refresh || '',
        expires_at: nowSec() + expiresIn,
        email: ''
      };
      writeSession(this.session);
      var clean = location.origin + location.pathname + location.search;
      history.replaceState(null, '', clean);
      try {
        var user = await this._request('/auth/v1/user');
        if (user) {
          if (user.email) this.session.email = user.email;
          if (user.id) this.session.user_id = user.id;
          writeSession(this.session);
        }
      } catch (e) { /* 이메일만 못 가져와도 로그인 상태 유지 */ }
      return true;
    },

    email: function () { return (this.session && this.session.email) || ''; },

    userId: function () {
      try {
        if (this.session && this.session.user_id) return this.session.user_id;
        var tok = this.session && this.session.access_token;
        if (!tok) return '';
        var part = tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        var json = decodeURIComponent(atob(part).split('').map(function (c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(json).sub || '';
      } catch (e) { return ''; }
    },

    _refresh: async function () {
      if (!this.session || !this.session.refresh_token) throw new Error('세션이 없습니다');
      if (this._refreshing) return this._refreshing;
      var self = this;
      this._refreshing = (async function () {
        var data = await self._request('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', body: { refresh_token: self.session.refresh_token }
        });
        self.session = {
          access_token: data.access_token,
          refresh_token: data.refresh_token || self.session.refresh_token,
          expires_at: nowSec() + (data.expires_in || 3600),
          email: self.session.email,
          user_id: self.session.user_id
        };
        writeSession(self.session);
        return self.session;
      })();
      try { return await this._refreshing; } finally { this._refreshing = null; }
    },

    ensureFresh: async function () {
      if (!this.session) return;
      if ((this.session.expires_at || 0) - 90 < nowSec()) {
        try { await this._refresh(); } catch (e) { /* 만료 시 로그아웃 처리 */ }
      }
    },

    signOut: async function () {
      try { if (this.session) await this._request('/auth/v1/logout', { method: 'POST' }); } catch (e) { }
      this.session = null;
      writeSession(null);
    },

    select: async function (table, query) {
      await this.ensureFresh();
      return this._request('/rest/v1/' + table + '?' + (query || 'select=*'));
    },

    upsert: async function (table, rows, onConflict) {
      await this.ensureFresh();
      var path = '/rest/v1/' + table + (onConflict ? '?on_conflict=' + encodeURIComponent(onConflict) : '');
      return this._request(path, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: rows
      });
    },

    /* ---------- Storage (비공개 버킷 · 아기 성장일기 사진함) ----------
       경로 예: baby-diary-photos/{user_id}/{YYYY-MM}/{00..23}.jpg
       버킷이 public=false 이고 RLS 가 본인 폴더만 허용하므로,
       로그인 토큰(Authorization: Bearer)이 있어야만 업로드·다운로드·삭제가 됩니다. */
    _storageUrl: function (bucket, path) {
      var enc = String(path || '').split('/').map(encodeURIComponent).join('/');
      return this.url + '/storage/v1/object/' + encodeURIComponent(bucket) + '/' + enc;
    },

    _storageHeaders: function (extra) {
      var h = { apikey: this.anonKey };
      if (this.session && this.session.access_token) h.Authorization = 'Bearer ' + this.session.access_token;
      return Object.assign(h, extra || {});
    },

    /* 사진 올리기(같은 경로면 덮어쓰기) — blob + contentType */
    uploadObject: async function (bucket, path, blob, contentType) {
      await this.ensureFresh();
      var res = await fetch(this._storageUrl(bucket, path), {
        method: 'POST',
        headers: this._storageHeaders({
          'Content-Type': contentType || (blob && blob.type) || 'application/octet-stream',
          'x-upsert': 'true',
          'cache-control': '3600'
        }),
        body: blob
      });
      var text = await res.text();
      var data = null;
      if (text) { try { data = JSON.parse(text); } catch (e) { data = text; } }
      if (!res.ok) {
        var msg = (data && (data.message || data.msg || data.error || data.error_description)) || ('HTTP ' + res.status);
        var err = new Error(msg);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    },

    /* 사진 내려받기 — 있으면 Blob, 없으면(null/404) null */
    downloadObject: async function (bucket, path) {
      await this.ensureFresh();
      var enc = String(path || '').split('/').map(encodeURIComponent).join('/');
      var res = await fetch(this.url + '/storage/v1/object/authenticated/' + encodeURIComponent(bucket) + '/' + enc, {
        method: 'GET',
        headers: this._storageHeaders({ 'Accept': 'image/*,*/*' })
      });
      if (res.status === 400 || res.status === 404) {
        var t = await res.text().catch(function () { return ''; });
        if (/not.?found|NoSuchKey|NoSuchBucket|Bucket not found/i.test(t || '')) return null;
        return null;
      }
      if (!res.ok) {
        var txt = await res.text().catch(function () { return ''; });
        var err = new Error('HTTP ' + res.status + (txt ? ' · ' + txt.slice(0, 120) : ''));
        err.status = res.status;
        throw err;
      }
      return await res.blob();
    },

    /* 사진 여러 장 지우기 — DELETE /storage/v1/object/{bucket} { prefixes: [...] } */
    removeObjects: async function (bucket, paths) {
      await this.ensureFresh();
      var list = Array.isArray(paths) ? paths : [paths];
      return this._request('/storage/v1/object/' + encodeURIComponent(bucket), {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: { prefixes: list }
      });
    }
  };

  global.SB = SB;
})(window);
