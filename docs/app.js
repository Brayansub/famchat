// FamChat · telas do app (versão enxuta: família primeiro)
(function () {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = 'America/Sao_Paulo';
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
  const hm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const hourNow = () => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date());
  const COLORS = ['#c2410c', '#1d4ed8', '#7c3aed', '#be185d', '#0f766e', '#4d7c0f', '#b45309'];
  const ICON = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/></svg>',
    tasks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="4"/></svg>'
  };
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

  let api, S = { tab: 'hoje', kidF: null };
  const me = () => S.me;
  const isResp = () => S.me && S.me.role === 'resp';
  const kids = () => (S.members || []).filter(m => m.role === 'filho');
  const M = id => (S.members || []).find(m => m.id === id) || { name: 'Alguém', id };
  const av = (m, cls = '') => `<div class="avatar ${cls}" style="background:${color(m.id)}" aria-hidden="true">${esc((m.name || '?').replace(/^(Vó|Vô|Tia|Tio) /, '')[0] || '?')}</div>`;

  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); }
  function busy(on) { document.body.classList.toggle('busy', !!on); }
  async function safe(fn, okMsg) { try { busy(true); const r = await fn(); if (okMsg) toast(okMsg); return r; } catch (e) { toast(nice(e)); console.error(e); } finally { busy(false); } }
  function nice(e) {
    const m = String(e && e.message || e);
    if (/Invalid login/i.test(m)) return 'E-mail ou senha errados.';
    if (m === 'CONFIRMAR' || /not confirmed/i.test(m)) return 'Conta criada, mas o Supabase pediu confirmação por e-mail. Abra seu e-mail e toque no link, ou desligue "Confirm email" no Supabase.';
    if (/Anonymous sign-ins are disabled/i.test(m)) return 'A entrada por código ainda não foi ligada no Supabase ("Allow anonymous sign-ins").';
    if (/Signups not allowed|signup.*disabled/i.test(m)) return 'Criar conta está desligado no Supabase.';
    if (/rate limit/i.test(m)) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
    if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use "Entrar".';
    if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 letras ou números.';
    if (/código inválido|vencido/i.test(m)) return 'Código inválido ou vencido. Peça um novo para seu responsável.';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Sem internet agora. Tente de novo quando o Wi-Fi voltar.';
    return 'Não deu certo: ' + m;
  }

  /* ---------- foto: só câmera, com data e hora carimbadas ---------- */
  function stamp(file) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1280, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
        const txt = new Date().toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        const fs = Math.max(16, Math.round(c.width / 28)); x.font = `bold ${fs}px sans-serif`;
        const w = x.measureText(txt).width + fs; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(c.width - w - 8, c.height - fs * 1.8 - 8, w, fs * 1.8);
        x.fillStyle = '#fff'; x.fillText(txt, c.width - w - 8 + fs / 2, c.height - fs * .6 - 8);
        URL.revokeObjectURL(url); c.toBlob(b => b ? res(b) : rej(new Error('foto')), 'image/jpeg', .72);
      };
      img.onerror = () => rej(new Error('Não consegui abrir a foto'));
      img.src = url;
    });
  }
  const camInput = (attrs, label) => `<label class="upl">${ICON.cam}${label}<input type="file" accept="image/*" capture="environment" ${attrs}></label>`;
  async function takePhoto(input) { const f = input.files && input.files[0]; if (!f) return null; const b = await stamp(f); return api.upload(S.fam.id, b); }

  /* ---------- mensagens guardadas sem internet ---------- */
  const QKEY = 'famchat-fila';
  const queue = () => { try { return JSON.parse(localStorage.getItem(QKEY)) || [] } catch (e) { return [] } };
  const setQueue = q => { try { localStorage.setItem(QKEY, JSON.stringify(q)) } catch (e) { } };
  async function flushQueue() {
    const q = queue(); if (!q.length || !navigator.onLine || !S.fam) return;
    const left = [];
    for (const m of q) { try { await api.send(m.fid, m.author, m.body) } catch (e) { left.push(m) } }
    setQueue(left); if (q.length - left.length) { toast((q.length - left.length) + ' mensagem(ns) guardada(s) foram enviadas'); await load(); }
  }
  window.addEventListener('online', () => { render(); flushQueue(); });
  window.addEventListener('offline', () => render());

  /* ---------- carregar dados ---------- */
  async function load() {
    const fid = S.fam.id, d = today();
    const [fam, members, msgs, tasks, checks, sos] = await Promise.all([api.family(fid), api.members(fid), api.messages(fid), api.tasks(fid, d), api.checks(fid, d), api.sos(fid)]);
    Object.assign(S, { fam, members, msgs, tasks, checks, sos, day: d });
    S.me = members.find(m => m.id === S.me.id) || S.me;
    render();
  }
  let reloadT = null;
  function live() {
    if (S.unlisten) S.unlisten();
    S.unlisten = api.listen(S.fam.id, (table, p) => {
      if (table === 'messages' && p.eventType === 'INSERT') { if (!S.msgs.some(x => x.id === p.new.id)) S.msgs.push(p.new); if (S.tab === 'chat') { render(); return } }
      if (table === 'sos_requests' && p.eventType === 'INSERT' && p.new.by_member !== S.me.id) buzz();
      clearTimeout(reloadT); reloadT = setTimeout(load, 300);
    });
  }
  function buzz() { try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 600]) } catch (e) { } }

  /* ---------- termômetro ---------- */
  function thermo(k) {
    const ck = (S.checks || []).find(c => c.kid_id === k.id) || {};
    const ts = (S.tasks || []).filter(t => t.kid_id === k.id && !t.is_extra), done = ts.filter(t => t.done_at).length;
    const L = [];
    L.push({ t: ck.arrived_at ? 'Chegou em casa às ' + hm(ck.arrived_at) : 'Ainda não avisou que chegou', bad: !ck.arrived_at });
    L.push({ t: ck.agenda_at ? 'Mandou a foto da agenda' + (ck.has_homework === false ? ' (sem dever)' : '') : 'Não mandou a foto da agenda', bad: !ck.agenda_at });
    if (ck.has_homework) L.push({ t: ck.homework_done_at ? 'Dever feito às ' + hm(ck.homework_done_at) : 'Dever ainda não feito', bad: !ck.homework_done_at });
    if (ts.length) L.push({ t: done + ' de ' + ts.length + ' tarefas feitas', bad: done < ts.length });
    const bad = L.filter(x => x.bad).length, late = hourNow() >= 18;
    const c = bad === 0 ? 'g' : (bad >= 2 && late) || bad >= 3 ? 'r' : 'y';
    return { L, c, label: c === 'g' ? 'Tudo certo' : c === 'y' ? 'Atenção' : 'Precisa de você', ck };
  }

  /* ---------- telas sem família ---------- */
  function screenNoConfig() {
    $('#app').innerHTML = `<div class="center px"><h1>FamChat</h1><p>Falta ligar o app ao Supabase. Preencha o arquivo <code>config.js</code>.</p></div>`;
  }
  function screenLogin() {
    S.loginMode = S.loginMode || 'resp';
    const mode = S.loginMode;
    $('#app').innerHTML = `<div class="center px stack">
      <div class="logo">${ICON.home}</div><h1>FamChat</h1>
      <p class="lead">A conversa e a rotina da família, num lugar seguro.</p>
      <div class="seg" role="group" aria-label="Quem é você"><button data-lm="resp" aria-pressed="${mode !== 'code'}">Sou responsável</button><button data-lm="code" aria-pressed="${mode === 'code'}">Tenho um código</button></div>
      ${mode === 'code' ? `<form class="card stack" id="fCode" novalidate>
        <p class="small muted" style="margin:0">Seu responsável gera o código no celular dele, na aba Família.</p>
        <label for="cd">Código</label><input id="cd" autocapitalize="characters" autocomplete="one-time-code" maxlength="8" style="font-size:24px;letter-spacing:.2em;text-transform:uppercase">
        <button class="btn" type="submit">Entrar</button>
      </form>` : `<form class="card stack" id="fAuth" novalidate>
        <h2 style="font-size:19px">${mode === 'novo' ? 'Criar conta nova' : 'Entrar'}</h2>
        <label for="em">E-mail</label><input id="em" type="email" autocomplete="email" inputmode="email">
        <label for="pw">Senha ${mode === 'novo' ? '<span class="small muted">(pelo menos 6 letras ou números)</span>' : ''}</label><input id="pw" type="password" autocomplete="${mode === 'novo' ? 'new-password' : 'current-password'}">
        ${mode === 'novo' ? '<label for="pw2">Repita a senha</label><input id="pw2" type="password" autocomplete="new-password">' : ''}
        <button class="btn" type="submit">${mode === 'novo' ? 'Criar minha conta' : 'Entrar'}</button>
        <button class="linkbtn" type="button" id="bSwap">${mode === 'novo' ? 'Já tenho conta: entrar' : 'Não tenho conta: criar conta nova'}</button>
      </form>`}
    </div>`;
    document.querySelectorAll('[data-lm]').forEach(b => b.onclick = () => { S.loginMode = b.dataset.lm; screenLogin(); });
    const sw = $('#bSwap'); if (sw) sw.onclick = () => { S.loginMode = mode === 'novo' ? 'resp' : 'novo'; screenLogin(); };
    const fa = $('#fAuth');
    if (fa) fa.onsubmit = async e => {
      e.preventDefault();
      const em = $('#em').value.trim(), pw = $('#pw').value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { toast('Escreva um e-mail válido, como nome@gmail.com'); return; }
      if (pw.length < 6) { toast('A senha precisa ter pelo menos 6 letras ou números'); return; }
      if (mode === 'novo') {
        if (pw !== $('#pw2').value) { toast('As duas senhas não estão iguais'); return; }
        const r = await safe(async () => {
          await api.signUp(em, pw);
          if (!(await api.session())) {
            try { await api.signIn(em, pw); }
            catch (x) { if (/confirm/i.test(x.message)) throw new Error('CONFIRMAR'); throw x; }
          }
          return true;
        });
        if (r) boot();
        return;
      }
      const r = await safe(() => api.signIn(em, pw).then(() => true));
      if (r) boot();
    };
    const fc = $('#fCode');
    if (fc) fc.onsubmit = async e => {
      e.preventDefault(); const code = $('#cd').value.trim();
      if (code.length < 6) { toast('Digite o código inteiro'); return; }
      const r = await safe(async () => { if (!(await api.session())) await api.anon(); return api.redeem(code); });
      if (r) { localStorage.setItem('famchat-fid', r); boot(); }
    };
  }
  function screenCreate() {
    S.newKids = S.newKids || [];
    $('#app').innerHTML = `<div class="section px">
      <h1>Vamos criar o FamChat da sua família</h1>
      <form class="card stack" id="fCreate">
        <label for="fn">Nome da família</label><input id="fn" placeholder="Ex.: Família Souza" required>
        <label for="mn">Seu nome</label><input id="mn" placeholder="Ex.: Juliana" required>
        <strong>Seus filhos</strong>
        <div id="kl">${S.newKids.map((k, i) => `<div class="row"><strong class="grow">${esc(k.name)}</strong><span class="small muted">${k.age} anos</span><button type="button" class="linkbtn" data-rk="${i}">Tirar</button></div>`).join('') || '<p class="small muted" style="margin:0">Adicione pelo menos um.</p>'}</div>
        <div class="row"><input id="kn" placeholder="Nome" style="flex:2;min-width:0"><input id="ka" type="number" min="3" max="17" placeholder="Idade" style="flex:1;min-width:0"><button type="button" class="btn small ghost" id="bk">Adicionar</button></div>
        <button class="btn" type="submit">Criar</button>
      </form>
      <button class="linkbtn" id="bOut">Sair</button>
    </div>`;
    const keep = () => { S.fn = $('#fn').value; S.mn = $('#mn').value; };
    $('#fn').value = S.fn || ''; $('#mn').value = S.mn || '';
    $('#bk').onclick = () => { const n = $('#kn').value.trim(), a = parseInt($('#ka').value, 10); if (!n || !(a >= 3 && a <= 17)) { toast('Escreva o nome e a idade (3 a 17)'); return } keep(); S.newKids.push({ name: n, age: a }); screenCreate(); };
    document.querySelectorAll('[data-rk]').forEach(b => b.onclick = () => { keep(); S.newKids.splice(+b.dataset.rk, 1); screenCreate(); });
    $('#bOut').onclick = async () => { await api.signOut(); boot(); };
    $('#fCreate').onsubmit = async e => {
      e.preventDefault(); keep();
      const n = $('#kn').value.trim(), a = parseInt($('#ka').value, 10); if (n && a >= 3 && a <= 17) S.newKids.push({ name: n, age: a });
      if (!S.newKids.length) { toast('Adicione pelo menos um filho'); return }
      let fam = S.fn.trim(); if (!/^fam[ií]lia/i.test(fam)) fam = 'Família ' + fam;
      const fid = await safe(async () => {
        const id = await api.createFamily(fam, S.mn.trim());
        const y = new Date().getFullYear();
        for (const k of S.newKids) await api.addMember(id, { name: k.name, role: 'filho', birth_year: y - k.age });
        return id;
      });
      if (fid) { localStorage.setItem('famchat-fid', fid); S.newKids = []; S.tab = 'familia'; S.justCreated = true; boot(); }
    };
  }

  /* ---------- app ---------- */
  function tabs() {
    return isResp()
      ? [['hoje', 'Hoje', ICON.sun], ['chat', 'Conversa', ICON.chat], ['tarefas', 'Tarefas', ICON.tasks], ['familia', 'Família', ICON.home]]
      : [['hoje', 'Hoje', ICON.sun], ['chat', 'Conversa', ICON.chat], ['familia', 'Família', ICON.home]];
  }
  function render() {
    if (!S.fam || !S.me) return;
    if (!tabs().some(t => t[0] === S.tab)) S.tab = 'hoje';
    const open = (S.sos || []).filter(x => !x.resolved_at);
    $('#app').innerHTML = `
      <header class="top px">${av(S.me)}<div class="brand"><h1>FamChat</h1><p>${esc(S.fam.name)} · ${esc(S.me.name)}</p></div><button class="sos" id="bSos" aria-label="Pedir ajuda urgente">SOS</button></header>
      ${navigator.onLine ? '' : `<div class="banner warn px" role="status">Sem internet. Suas mensagens ficam guardadas e vão sozinhas quando o Wi-Fi voltar.</div>`}
      ${open.length ? `<div class="banner sosb px" role="alert"><span>${esc(M(open[0].by_member).name)} pediu ajuda às ${hm(open[0].created_at)}${open[0].note ? ': “' + esc(open[0].note) + '”' : ''}</span>${isResp() ? `<button data-res="${open[0].id}">Resolvido</button>` : ''}</div>` : ''}
      ${isResp() && kids().length > 1 && S.tab !== 'chat' ? `<nav class="kidbar px" aria-label="Escolher filho"><button data-kf="" aria-pressed="${!S.kidF}">Todos</button>${kids().map(k => `<button data-kf="${k.id}" aria-pressed="${S.kidF === k.id}">${av(k, 'xs')}${esc(k.name)}</button>`).join('')}</nav>` : ''}
      <main id="main"></main>
      <nav class="tabs" aria-label="Seções">${tabs().map(([id, l, ic]) => `<button data-tab="${id}" aria-current="${S.tab === id ? 'page' : 'false'}">${ic}<span>${l}</span></button>`).join('')}</nav>`;
    document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; render(); });
    document.querySelectorAll('[data-kf]').forEach(b => b.onclick = () => { S.kidF = b.dataset.kf || null; render(); });
    document.querySelectorAll('[data-res]').forEach(b => b.onclick = () => safe(() => api.resolveSos(b.dataset.res, S.me.id), 'Marcado como resolvido').then(load));
    $('#bSos').onclick = sosSheet;
    const m = $('#main');
    ({ hoje: isResp() ? hojeResp : hojeKid, chat: chat, tarefas: tarefasResp, familia: familia })[S.tab](m);
    hydratePhotos(m);
  }
  async function hydratePhotos(root) {
    for (const img of root.querySelectorAll('img[data-path]')) { try { img.src = await api.photoUrl(img.dataset.path) } catch (e) { } }
  }
  const shownKids = () => kids().filter(k => !S.kidF || S.kidF === k.id);

  function hojeResp(m) {
    m.innerHTML = `<div class="section px"><h2>Como estão os filhos</h2>
      ${shownKids().map(k => { const th = thermo(k); return `<div class="card thermo"><span class="light ${th.c}" aria-hidden="true"></span><div class="grow">
        <div class="row"><strong class="grow">${esc(k.name)}</strong><span class="pill ${th.c}">${th.label}</span></div>
        <ul class="reasons">${th.L.map(x => `<li class="${x.bad ? 'bad' : ''}">${x.bad ? '○' : '✓'} ${esc(x.t)}</li>`).join('')}</ul>
        ${th.ck.agenda_photo_path ? `<details><summary class="small">Ver foto da agenda</summary><img class="photo" data-path="${esc(th.ck.agenda_photo_path)}" alt="Agenda de ${esc(k.name)}"></details>` : ''}
        ${th.ck.homework_photo_path ? `<details><summary class="small">Ver foto do dever pronto</summary><img class="photo" data-path="${esc(th.ck.homework_photo_path)}" alt="Dever de ${esc(k.name)}"></details>` : ''}
      </div></div>` }).join('') || `<p class="muted">Nenhum filho cadastrado. Adicione em Família.</p>`}
      <div class="card"><h3>Recado fixado</h3><p class="small muted" style="margin:0">Aparece no topo da tela dos filhos.</p>
        <form class="row" id="fPin"><input id="pin" value="${esc(S.fam.pinned_note || '')}" placeholder="Ex.: Almoço na geladeira" style="flex:1;min-width:0"><button class="btn small">Salvar</button></form></div>
    </div>`;
    $('#fPin').onsubmit = e => { e.preventDefault(); safe(() => api.updateFamily(S.fam.id, { pinned_note: $('#pin').value.trim() || null }), 'Recado salvo').then(load); };
  }

  function hojeKid(m) {
    const k = S.me, th = thermo(k), ck = th.ck, mine = (S.tasks || []).filter(t => t.kid_id === k.id);
    m.innerHTML = `<div class="section px"><h2>Oi, ${esc(k.name)}!</h2>
      ${S.fam.pinned_note ? `<div class="pin"><span class="lbl">Recado fixado</span><div>${esc(S.fam.pinned_note)}</div></div>` : ''}
      ${ck.arrived_at ? `<div class="result">${ICON.home}Você avisou que chegou às ${hm(ck.arrived_at)}.</div>` : `<button class="btn big" id="bArr">Cheguei em casa</button>`}
      <div class="card"><h3>Dever de hoje</h3>
        ${!ck.agenda_at ? `<p class="small muted" style="margin:0">Tire uma foto da agenda ou do caderno. Mesmo sem dever, a foto mostra isso.</p>
          <div class="seg" role="group" aria-label="Tem dever hoje?"><button type="button" data-hw="1" aria-pressed="${S.hw !== false}">Tem dever</button><button type="button" data-hw="0" aria-pressed="${S.hw === false}">Não tem dever</button></div>
          ${camInput('id="inAg"', 'Fotografar a agenda')}`
        : `<img class="photo" data-path="${esc(ck.agenda_photo_path)}" alt="Sua agenda de hoje"><div class="small muted">Agenda enviada às ${hm(ck.agenda_at)} · ${ck.has_homework ? 'tem dever' : 'não tem dever'}</div>
          ${ck.has_homework ? (ck.homework_done_at ? `<div class="result">Dever feito às ${hm(ck.homework_done_at)}.</div>` : camInput('id="inHw"', 'Terminei: fotografar o dever pronto')) : ''}`}
      </div>
      <h3>Tarefas de hoje</h3>
      ${mine.map(t => taskCard(t, true)).join('') || '<p class="muted">Nenhuma tarefa hoje.</p>'}
    </div>`;
    const a = $('#bArr'); if (a) a.onclick = () => safe(async () => { await api.saveCheck({ family_id: S.fam.id, kid_id: k.id, day: today(), arrived_at: new Date().toISOString() }); await api.send(S.fam.id, k.id, k.name + ' chegou em casa às ' + hm(Date.now()) + '.', 'system'); api.notify(S.fam.id, 'chegou'); }, 'Aviso enviado para seus pais').then(load);
    m.querySelectorAll('[data-hw]').forEach(b => b.onclick = () => { S.hw = b.dataset.hw === '1'; render(); });
    const ag = $('#inAg'); if (ag) ag.onchange = () => safe(async () => { const p = await takePhoto(ag); if (!p) return; await api.saveCheck({ family_id: S.fam.id, kid_id: k.id, day: today(), agenda_photo_path: p, agenda_at: new Date().toISOString(), has_homework: S.hw !== false }); await api.send(S.fam.id, k.id, k.name + ' mandou a foto da agenda: ' + (S.hw !== false ? 'tem dever' : 'não tem dever') + '.', 'system'); api.notify(S.fam.id, 'agenda', S.hw !== false ? 'Tem dever hoje' : 'Não tem dever hoje'); }, 'Foto da agenda enviada').then(load);
    const hw = $('#inHw'); if (hw) hw.onchange = () => safe(async () => { const p = await takePhoto(hw); if (!p) return; await api.saveCheck({ family_id: S.fam.id, kid_id: k.id, day: today(), homework_photo_path: p, homework_done_at: new Date().toISOString() }); await api.send(S.fam.id, k.id, k.name + ' terminou o dever.', 'system'); api.notify(S.fam.id, 'dever'); }, 'Dever entregue!').then(load);
    wireTasks(m);
  }

  function taskCard(t, asKid) {
    const kid = M(t.kid_id);
    return `<div class="card task ${t.done_at ? 'done' : ''}">
      <div class="row"><strong class="grow">${esc(t.title)}</strong>${asKid ? '' : `<span class="small muted">${esc(kid.name)}</span>`}</div>
      ${t.redo_requested && !t.done_at ? `<div class="small" style="color:var(--warn)">Seus pais pediram para fazer de novo.</div>` : ''}
      ${t.done_at ? `<div class="small muted">Feita às ${hm(t.done_at)}</div>${t.photo_path ? `<img class="photo" data-path="${esc(t.photo_path)}" alt="Foto de ${esc(t.title)}">` : ''}`
        : asKid ? (t.needs_photo ? camInput(`data-tphoto="${t.id}"`, 'Fiz! Tirar a foto') : `<button class="btn small" data-tdone="${t.id}">Fiz!</button>`) : `<div class="small muted">Ainda não feita${t.needs_photo ? ' · precisa de foto' : ''}</div>`}
      ${!asKid ? `<div class="row">${t.done_at ? `<button class="btn small ghost" data-redo="${t.id}">Não ficou bom, pedir de novo</button>` : ''}<button class="linkbtn" data-tdel="${t.id}">Apagar</button></div>` : ''}
    </div>`;
  }
  function wireTasks(m) {
    m.querySelectorAll('[data-tphoto]').forEach(inp => inp.onchange = () => safe(async () => { const p = await takePhoto(inp); if (!p) return; const t = S.tasks.find(x => x.id === inp.dataset.tphoto); await api.updateTask(t.id, { done_at: new Date().toISOString(), photo_path: p }); await api.send(S.fam.id, S.me.id, S.me.name + ' concluiu: ' + t.title + '.', 'system'); api.notify(S.fam.id, 'tarefa', t.title); }, 'Tarefa entregue!').then(load));
    m.querySelectorAll('[data-tdone]').forEach(b => b.onclick = () => safe(async () => { const t = S.tasks.find(x => x.id === b.dataset.tdone); await api.updateTask(t.id, { done_at: new Date().toISOString() }); await api.send(S.fam.id, S.me.id, S.me.name + ' concluiu: ' + t.title + '.', 'system'); api.notify(S.fam.id, 'tarefa', t.title); }, 'Tarefa feita!').then(load));
    m.querySelectorAll('[data-redo]').forEach(b => b.onclick = () => safe(() => api.updateTask(b.dataset.redo, { done_at: null, photo_path: null, redo_requested: true }), 'Pedido enviado').then(load));
    m.querySelectorAll('[data-tdel]').forEach(b => b.onclick = () => safe(() => api.removeTask(b.dataset.tdel), 'Tarefa apagada').then(load));
  }

  function tarefasResp(m) {
    m.innerHTML = `<div class="section px"><h2>Tarefas de hoje</h2>
      <form class="card stack" id="fTask">
        <input id="tt" placeholder="Ex.: Arrumar a cama" aria-label="Tarefa" maxlength="120">
        <div class="row"><select id="tk" aria-label="Para quem" style="flex:1">${kids().map(k => `<option value="${k.id}" ${S.kidF === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select>
        <label class="row small" style="gap:6px"><input type="checkbox" id="tp" checked>Pedir foto</label></div>
        <button class="btn">Criar tarefa</button>
      </form>
      ${shownKids().map(k => { const l = S.tasks.filter(t => t.kid_id === k.id); return `<div class="row" style="margin-top:4px">${av(k)}<h3 class="grow">${esc(k.name)}</h3><span class="small muted">${l.filter(t => t.done_at).length} de ${l.length}</span></div>${l.map(t => taskCard(t, false)).join('')}` }).join('')}
    </div>`;
    $('#fTask').onsubmit = e => { e.preventDefault(); const v = $('#tt').value.trim(); if (!v) { toast('Escreva a tarefa'); return } safe(() => api.addTask({ family_id: S.fam.id, kid_id: $('#tk').value, title: v, needs_photo: $('#tp').checked, created_by: S.me.id, day: today() }), 'Tarefa criada').then(load); };
    wireTasks(m);
  }

  function chat(m) {
    const q = queue().filter(x => x.fid === S.fam.id);
    m.innerHTML = `<div class="chatwrap"><div class="msgs px" id="msgs">
      <div class="daynote">Conversa da família. Ela nunca trava.</div>
      ${S.msgs.map(x => {
        if (x.kind === 'system') return `<div class="msg sys"><div class="b">${esc(x.body)}</div></div>`;
        const a = M(x.author_id), mine = x.author_id === S.me.id;
        return mine ? `<div class="msg me"><div class="b">${esc(x.body)}</div><time>${hm(x.created_at)}</time></div>`
          : `<div class="mrow">${av(a, 'sm')}<div class="msg"><span class="who">${esc(a.name)}</span><div class="b">${esc(x.body)}</div><time>${hm(x.created_at)}</time></div></div>`;
      }).join('')}
      ${q.map(x => `<div class="msg me" style="opacity:.6"><div class="b">${esc(x.body)}</div><time>Esperando o Wi-Fi…</time></div>`).join('')}
    </div>
    <form class="composer px" id="fMsg"><input id="mt" autocomplete="off" placeholder="Escreva para a família…" aria-label="Mensagem" maxlength="2000"><button>Enviar</button></form></div>`;
    const box = $('#msgs'); box.scrollTop = box.scrollHeight;
    $('#fMsg').onsubmit = async e => {
      e.preventDefault(); const v = $('#mt').value.trim(); if (!v) return; $('#mt').value = '';
      if (!navigator.onLine) { setQueue(queue().concat({ fid: S.fam.id, author: S.me.id, body: v })); render(); $('#mt') && $('#mt').focus(); return; }
      try { const r = await api.send(S.fam.id, S.me.id, v); if (!S.msgs.some(x => x.id === r.id)) S.msgs.push(r); render(); $('#mt').focus(); }
      catch (err) { setQueue(queue().concat({ fid: S.fam.id, author: S.me.id, body: v })); toast('Sem internet. A mensagem vai quando o Wi-Fi voltar.'); render(); }
    };
  }

  function familia(m) {
    const appUrl = location.origin + location.pathname;
    m.innerHTML = `<div class="section px"><h2>${esc(S.fam.name)}</h2>
      ${S.justCreated ? `<div class="result">Família criada! Agora gere o código de cada filho e digite no celular dele, em "Tenho um código".</div>` : ''}
      <div class="card"><h3>Quem está na família</h3>
        ${S.members.map(p => `<div class="member">${av(p)}<div class="grow"><strong>${esc(p.name)}</strong> <span class="small muted">${p.role === 'resp' ? 'responsável' : p.role === 'filho' ? 'filho(a)' : 'convidado(a)'}${p.is_admin ? ' · criou o FamChat' : ''}</span>
          <div class="small muted">${p.user_id ? 'Já entrou no app' : 'Ainda não entrou'}${p.phone ? ' · ' + esc(p.phone) : ''}</div>
          ${S.codes && S.codes[p.id] ? `<div class="code">${esc(S.codes[p.id])}</div><div class="small muted">Vale por 24 horas, uma vez só.</div><a class="btn small ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Entra no FamChat da ' + S.fam.name + ': ' + appUrl + ' . Toque em "Tenho um código" e digite ' + S.codes[p.id])}">Mandar pelo WhatsApp</a>` : ''}</div>
          ${isResp() && p.id !== S.me.id ? `<button class="btn small ghost" data-code="${p.id}">${p.user_id ? 'Novo código' : 'Gerar código'}</button>` : ''}</div>`).join('')}
      </div>
      ${isResp() ? `<form class="card stack" id="fAdd"><h3>Adicionar pessoa</h3>
        <div class="seg" style="grid-template-columns:1fr 1fr 1fr" role="group" aria-label="Quem é"><button type="button" data-ar="filho" aria-pressed="${(S.addRole || 'filho') === 'filho'}">Filho(a)</button><button type="button" data-ar="resp" aria-pressed="${S.addRole === 'resp'}">Responsável</button><button type="button" data-ar="conv" aria-pressed="${S.addRole === 'conv'}">Convidado(a)</button></div>
        <input id="an" placeholder="Nome" required maxlength="40">
        ${(S.addRole || 'filho') === 'filho' ? `<input id="aa" type="number" min="3" max="17" placeholder="Idade">` : `<input id="ap" type="tel" placeholder="Celular (aparece no SOS sem internet)">`}
        <button class="btn">Adicionar</button></form>` : ''}
      <div class="card stack"><h3>Avisos neste celular</h3>
        <p class="small muted" style="margin:0">${isResp() ? 'Receba o SOS, o "Cheguei em casa" e as fotos mesmo com o app fechado.' : 'Receba o SOS da família e as mensagens mesmo com o app fechado.'}</p>
        ${pushState() === 'on' ? '<div class="result">Avisos ligados neste celular.</div>' : pushState() === 'blocked' ? '<p class="small">Os avisos estão bloqueados. Abra os ajustes do navegador, em Notificações, e permita o FamChat.</p>' : pushState() === 'no' ? '<p class="small muted">Este navegador não aceita avisos. No iPhone, primeiro adicione o FamChat à tela inicial.</p>' : '<button class="btn" id="bPush">Ligar avisos</button>'}</div>
      <div class="card stack"><h3>Meu celular para o SOS</h3><p class="small muted" style="margin:0">Sem internet, o SOS mostra estes números para ligar.</p>
        <form class="row" id="fPh"><input id="ph" type="tel" value="${esc(S.me.phone || '')}" placeholder="(11) 98765-4321" style="flex:1;min-width:0"><button class="btn small">Salvar</button></form></div>
      <button class="btn ghost" id="bOut">Sair deste celular</button>
    </div>`;
    m.querySelectorAll('[data-code]').forEach(b => b.onclick = async () => { const c = await safe(() => api.makeCode(b.dataset.code)); if (c) { S.codes = S.codes || {}; S.codes[b.dataset.code] = c; S.justCreated = false; render(); } });
    m.querySelectorAll('[data-ar]').forEach(b => b.onclick = () => { S.addRole = b.dataset.ar; render(); });
    const fa = $('#fAdd'); if (fa) fa.onsubmit = e => {
      e.preventDefault(); const role = S.addRole || 'filho', n = $('#an').value.trim(); if (!n) return;
      const row = { name: n, role }; if (role === 'filho') { const a = parseInt($('#aa').value, 10); if (a >= 3 && a <= 17) row.birth_year = new Date().getFullYear() - a; } else { const p = $('#ap').value.trim(); if (p) row.phone = p; }
      safe(() => api.addMember(S.fam.id, row), n + ' adicionado(a). Agora gere o código.').then(load);
    };
    const bp = $('#bPush'); if (bp) bp.onclick = enablePush;
    $('#fPh').onsubmit = e => { e.preventDefault(); safe(() => api.updateMember(S.me.id, { phone: $('#ph').value.trim() || null }), 'Número salvo').then(load); };
    $('#bOut').onclick = async () => { if (S.unlisten) S.unlisten(); await api.signOut(); localStorage.removeItem('famchat-fid'); S = { tab: 'hoje' }; boot(); };
  }

  function pushState() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'no';
    if (Notification.permission === 'denied') return 'blocked';
    return localStorage.getItem('famchat-push') === S.me.id && Notification.permission === 'granted' ? 'on' : 'off';
  }
  function b64(s) { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); }
  async function enablePush() {
    const ok = await safe(async () => {
      if (await Notification.requestPermission() !== 'granted') throw new Error('Você não permitiu os avisos');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(await api.vapidKey()) });
      await api.savePush(S.me.id, sub); return true;
    }, 'Avisos ligados!');
    if (ok) { localStorage.setItem('famchat-push', S.me.id); render(); }
  }
  function sosSheet() {
    const off = !navigator.onLine;
    const nums = (S.members || []).filter(p => p.phone && p.id !== S.me.id).map(p => [p.name, p.phone]).concat([['Polícia', '190'], ['SAMU', '192'], ['Bombeiros', '193']]);
    const v = document.createElement('div'); v.className = 'veil';
    v.innerHTML = `<div class="sheet px" role="dialog" aria-modal="true" aria-labelledby="sosT">
      ${off ? `<h2 id="sosT">Sem internet agora</h2><p><strong>O pedido de ajuda não pode ser enviado.</strong> Ligue para alguém:</p>`
        : `<h2 id="sosT">Pedir ajuda</h2><p class="small muted" style="margin:0">Todos os responsáveis recebem na hora.</p><input id="sosN" placeholder="O que aconteceu? (pode deixar em branco)" maxlength="200"><button class="btn sosbtn" id="sosGo">Enviar pedido de ajuda</button><p class="small muted" style="margin:0">Em perigo, ligue também:</p>`}
      <div class="nums">${nums.map(([a, b]) => `<a href="tel:${esc(String(b).replace(/\D/g, ''))}"><span>${esc(a)}</span><span>${esc(b)}</span></a>`).join('')}</div>
      <button class="btn ghost" id="sosX">Fechar</button></div>`;
    document.body.appendChild(v);
    v.onclick = e => { if (e.target === v) v.remove(); };
    $('#sosX').onclick = () => v.remove();
    const go = $('#sosGo'); if (go) go.onclick = async () => {
      const r = await safe(async () => { await api.sendSos(S.fam.id, S.me.id, $('#sosN').value.trim() || null); await api.send(S.fam.id, S.me.id, S.me.name + ' pediu ajuda (SOS).', 'system'); await api.notify(S.fam.id, 'sos', $('#sosN') && $('#sosN').value.trim()); return true; });
      if (r) { v.remove(); toast('Pedido enviado. Seus responsáveis foram avisados.'); load(); }
    };
  }

  /* ---------- início ---------- */
  async function boot() {
    const cfg = window.FAMCHAT_CONFIG || {};
    if (!api) { if (window.makeApi && cfg.SUPABASE_URL && !/COLE_AQUI/.test(cfg.SUPABASE_URL)) api = window.makeApi(cfg); else if (window.FAMCHAT_TEST_API) api = window.FAMCHAT_TEST_API; else return screenNoConfig(); }
    const sess = await api.session().catch(() => null);
    if (!sess) return screenLogin();
    const mem = await safe(() => api.myMemberships(sess.userId)) || [];
    if (!mem.length) return sess.anon ? (S.loginMode = 'code', screenLogin()) : screenCreate();
    const want = localStorage.getItem('famchat-fid');
    const pick = mem.find(x => x.family_id === want) || mem[0];
    S.me = pick; S.fam = pick.families; delete S.me.families;
    await safe(load); live(); flushQueue();
  }
  window.FamChat = { boot };
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  document.addEventListener('DOMContentLoaded', boot);
})();
