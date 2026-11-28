// FamChat · ligação com o Supabase (banco, login, fotos, tempo real).
// Todas as telas falam com o banco só por aqui.
window.makeApi = function (cfg) {
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });
  const ok = r => { if (r.error) throw new Error(r.error.message); return r.data; };
  const urlCache = {};

  return {
    async session() { const { data } = await sb.auth.getSession(); return data.session ? { userId: data.session.user.id, anon: !!data.session.user.is_anonymous, email: data.session.user.email } : null; },
    async signUp(email, password) { ok(await sb.auth.signUp({ email, password })); },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async anon() { ok(await sb.auth.signInAnonymously()); },
    async signOut() { await sb.auth.signOut(); },
    async redeem(code) { return ok(await sb.rpc('redeem_access_code', { c: code })); },
    async createFamily(famName, myName) { return ok(await sb.rpc('create_family', { fam_name: famName, my_name: myName })); },
    async makeCode(memberId) { return ok(await sb.rpc('make_access_code', { mid: memberId })); },

    async myMemberships(userId) { return ok(await sb.from('members').select('*, families(*)').eq('user_id', userId)); },
    async family(fid) { return ok(await sb.from('families').select('*').eq('id', fid).single()); },
    async updateFamily(fid, patch) { ok(await sb.from('families').update(patch).eq('id', fid)); },
    async members(fid) { return ok(await sb.from('members').select('*').eq('family_id', fid).order('created_at')); },
    async addMember(fid, m) { return ok(await sb.from('members').insert({ family_id: fid, ...m }).select().single()); },
    async updateMember(id, patch) { ok(await sb.from('members').update(patch).eq('id', id)); },
    async removeMember(id) { ok(await sb.from('members').delete().eq('id', id)); },

    async messages(fid, limit = 80) {
      const d = ok(await sb.from('messages').select('*').eq('family_id', fid).eq('channel', 'familia').order('created_at', { ascending: false }).limit(limit));
      return d.reverse();
    },
    async send(fid, authorId, body, kind = 'text') { return ok(await sb.from('messages').insert({ family_id: fid, author_id: authorId, body, kind }).select().single()); },

    async tasks(fid, day) { return ok(await sb.from('tasks').select('*').eq('family_id', fid).eq('day', day).order('created_at')); },
    async addTask(t) { return ok(await sb.from('tasks').insert(t).select().single()); },
    async updateTask(id, patch) { ok(await sb.from('tasks').update(patch).eq('id', id)); },
    async removeTask(id) { ok(await sb.from('tasks').delete().eq('id', id)); },

    async checks(fid, day) { return ok(await sb.from('daily_checks').select('*').eq('family_id', fid).eq('day', day)); },
    async saveCheck(row) { ok(await sb.from('daily_checks').upsert(row, { onConflict: 'kid_id,day' })); },

    async sos(fid) { return ok(await sb.from('sos_requests').select('*').eq('family_id', fid).order('created_at', { ascending: false }).limit(20)); },
    async sendSos(fid, by, note) { ok(await sb.from('sos_requests').insert({ family_id: fid, by_member: by, note })); },
    async resolveSos(id, by) { ok(await sb.from('sos_requests').update({ resolved_at: new Date().toISOString(), resolved_by: by }).eq('id', id)); },

    async upload(fid, blob) {
      const path = fid + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
      ok(await sb.storage.from('fotos').upload(path, blob, { contentType: 'image/jpeg' }));
      return path;
    },
    async photoUrl(path) {
      if (!path) return '';
      const c = urlCache[path]; if (c && c.until > Date.now()) return c.url;
      const d = ok(await sb.storage.from('fotos').createSignedUrl(path, 3600));
      urlCache[path] = { url: d.signedUrl, until: Date.now() + 3000 * 1000 };
      return d.signedUrl;
    },

    async notify(fid, kind, extra) { try { await sb.functions.invoke('notify', { body: { family_id: fid, kind, extra } }); } catch (e) { } },
    async vapidKey() { const r = await sb.functions.invoke('notify', { body: { action: 'key' } }); if (r.error) throw new Error(r.error.message); return r.data.publicKey; },
    async savePush(memberId, sub) { const j = sub.toJSON(); ok(await sb.from('push_subscriptions').upsert({ member_id: memberId, endpoint: j.endpoint, keys: j.keys }, { onConflict: 'endpoint' })); },
    listen(fid, onChange) {
      const ch = sb.channel('fam-' + fid);
      ['messages', 'tasks', 'sos_requests', 'daily_checks', 'members'].forEach(table =>
        ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: 'family_id=eq.' + fid }, p => onChange(table, p)));
      ch.subscribe();
      return () => sb.removeChannel(ch);
    }
  };
};
