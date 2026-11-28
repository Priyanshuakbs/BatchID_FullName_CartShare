/* CartShare – collaborative cart using localStorage + the `storage` event.
   Per-tab identity lives in sessionStorage so two tabs can be two different users. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const KEY = c => `cartshare_room_${c}`;
  const SESSION = 'cartshare_session';
  let user = null, room = null, seen = null, wasReached = null;

  /* ---------- helpers ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => '$' + n.toFixed(2);
  const hue = n => [...n].reduce((a, c) => a + c.charCodeAt(0) * 7, 0) % 360;
  const avatar = n => `<span class="avatar" style="--h:${hue(n)}" title="${esc(n)}">${esc(n[0].toUpperCase())}</span>`;
  const time = t => new Date(t).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'});
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const genCode = () => Array.from({length: 6}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

  /* ---------- storage ---------- */
  const fresh = () => ({items: [], log: [], members: [], threshold: 75});
  function load() { try { return JSON.parse(localStorage.getItem(KEY(room))) || fresh(); } catch { return fresh(); } }
  function mutate(fn) {
    const d = load(); fn(d);
    d.log = d.log.slice(0, 60);
    try { localStorage.setItem(KEY(room), JSON.stringify(d)); } catch { toast('Storage is full or blocked'); }
    render(d);
  }
  const log = (d, msg, icon) => d.log.unshift({msg, by: user, icon, at: Date.now()});

  /* ---------- UI utils ---------- */
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast-x'; t.textContent = msg;
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), 2800);
  }
  function confetti() {
    const cols = ['#ff5c7a', '#2bd9a0', '#ffc845', '#7cc4ff', '#1b1340'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i'); c.className = 'conf';
      c.style.cssText = `left:${Math.random() * 100}vw;background:${cols[i % 5]};animation-delay:${Math.random() * .6}s;animation-duration:${1.8 + Math.random() * 1.5}s`;
      document.body.appendChild(c); setTimeout(() => c.remove(), 4000);
    }
  }
  function tween(el, to) {
    const from = parseFloat(el.dataset.v || 0); el.dataset.v = to; const t0 = performance.now();
    (function f(t) {
      const p = Math.min(1, (t - t0) / 500);
      el.textContent = money(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(f);
    })(t0);
  }

  /* ---------- render ---------- */
  function render(d) {
    const total = d.items.reduce((s, i) => s + i.price * i.qty, 0);
    const pct = Math.min(100, total / d.threshold * 100);
    const reached = total >= d.threshold;

    tween($('#total'), total);
    $('#bar').style.width = pct + '%';
    $('#truck').style.left = pct + '%';
    if (document.activeElement !== $('#threshold')) $('#threshold').value = d.threshold;
    const msg = $('#goalMsg');
    msg.className = 'goal-msg' + (reached ? ' done' : '');
    msg.textContent = reached ? '🎉 Free shipping unlocked! Time to check out.' : `Add ${money(d.threshold - total)} more to unlock free shipping.`;
    if (wasReached === false && reached) { confetti(); toast('🎉 Free shipping unlocked!'); }
    wasReached = reached;

    $('#members').innerHTML = d.members.map(avatar).join('');

    $('#count').textContent = d.items.length;
    $('#items').innerHTML = d.items.length ? d.items.map(i => `
      <li class="item ${seen && !seen.has(i.id) ? 'enter' : ''}" data-id="${i.id}">
        ${avatar(i.by)}
        <div class="info"><div class="nm">${esc(i.name)}</div><div class="by">${money(i.price)} each · added by ${esc(i.by)}</div></div>
        <div class="qty"><button data-act="dec" aria-label="Decrease">−</button>${i.qty}<button data-act="inc" aria-label="Increase">+</button></div>
        <div class="price">${money(i.price * i.qty)}</div>
        <button class="del" data-act="del" aria-label="Remove ${esc(i.name)}">🗑️</button>
      </li>`).join('') : '<li class="empty">The cart is empty. Add the first item above.</li>';
    seen = new Set(d.items.map(i => i.id));

    const per = {}; d.items.forEach(i => per[i.by] = (per[i.by] || 0) + i.price * i.qty);
    $('#split').innerHTML = Object.keys(per).length ? Object.entries(per).map(([n, v]) =>
      `<div class="split-row">${avatar(n)}<span>${esc(n)}</span><div class="bar" style="--h:${hue(n)}"><b style="width:${v / total * 100}%"></b></div><b>${money(v)}</b></div>`).join('')
      : '<span class="muted">Nobody has added anything yet.</span>';

    $('#log').innerHTML = d.log.length ? d.log.slice(0, 25).map(l =>
      `<li>${l.icon} ${esc(l.msg)}<small>${time(l.at)}</small></li>`).join('') : '<li class="muted">No activity yet.</li>';
  }

  /* ---------- actions ---------- */
  function join(name, code) {
    user = name; room = code; seen = null; wasReached = null;
    sessionStorage.setItem(SESSION, JSON.stringify({user, room}));
    $('#roomLabel').textContent = room;
    mutate(d => { if (!d.members.includes(user)) { d.members.push(user); log(d, `${user} joined the room`, '👋'); } });
    $('#joinView').classList.add('d-none'); $('#roomView').classList.remove('d-none');
    toast(`Welcome, ${user}!`);
  }
  function leave() {
    sessionStorage.removeItem(SESSION); user = room = null;
    $('#roomView').classList.add('d-none'); $('#joinView').classList.remove('d-none');
  }

  $('#genCode').onclick = () => { $('#roomCode').value = genCode(); };
  $('#joinForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#userName').value.trim(), code = $('#roomCode').value.trim().toUpperCase();
    const err = $('#joinError');
    if (!name) return err.textContent = 'Enter your name so others can see who added what.';
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return err.textContent = 'Room code needs 4–8 letters or numbers. Tap “New code” to make one.';
    err.textContent = ''; join(name, code);
  });
  $('#leaveBtn').onclick = leave;
  $('#copyCode').onclick = async () => {
    try { await navigator.clipboard.writeText(room); toast('Room code copied'); } catch { toast('Room code: ' + room); }
  };

  $('#addForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#itemName').value.trim(), price = parseFloat($('#itemPrice').value), qty = parseInt($('#itemQty').value, 10);
    const err = $('#addError');
    if (!name) return err.textContent = 'Give the item a name.';
    if (!(price > 0)) return err.textContent = 'Price must be greater than 0.';
    if (!(qty >= 1)) return err.textContent = 'Quantity must be at least 1.';
    err.textContent = '';
    mutate(d => { d.items.push({id: uid(), name, price, qty, by: user, at: Date.now()}); log(d, `${user} added ${qty} × ${name} (${money(price * qty)})`, '➕'); });
    e.target.reset(); $('#itemQty').value = 1; $('#itemName').focus();
  });

  $('#items').addEventListener('click', e => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const li = btn.closest('.item'), id = li.dataset.id, act = btn.dataset.act;
    const apply = () => mutate(d => {
      const i = d.items.find(x => x.id === id); if (!i) return;
      if (act === 'inc') { i.qty++; log(d, `${user} increased ${i.name} to ${i.qty}`, '🔼'); }
      else if (act === 'dec' && i.qty > 1) { i.qty--; log(d, `${user} decreased ${i.name} to ${i.qty}`, '🔽'); }
      else { d.items = d.items.filter(x => x.id !== id); log(d, `${user} removed ${i.name}`, '🗑️'); }
    });
    if (act === 'del') { li.classList.add('leaving'); setTimeout(apply, 280); } else apply();
  });

  $('#threshold').addEventListener('change', e => {
    const v = Math.max(1, parseFloat(e.target.value) || 75);
    mutate(d => { d.threshold = v; log(d, `${user} set the free-shipping goal to ${money(v)}`, '🎯'); });
  });
  $('#clearBtn').onclick = () => {
    if (!load().items.length) return;
    if (confirm('Remove every item from the shared cart?')) mutate(d => { d.items = []; log(d, `${user} cleared the cart`, '🧹'); });
  };

  /* ---------- real-time sync across tabs ---------- */
  window.addEventListener('storage', e => {
    if (room && e.key === KEY(room)) {
      render(load());
      document.querySelectorAll('.item.enter').forEach(el => el.classList.add('flash'));
      if (e.newValue) { const l = JSON.parse(e.newValue).log[0]; if (l && l.by !== user) toast(`${l.icon} ${l.msg}`); }
    }
  });

  /* ---------- printable receipt ---------- */
  function buildReceipt(d) {
    const total = d.items.reduce((s, i) => s + i.price * i.qty, 0);
    const per = {}; d.items.forEach(i => per[i.by] = (per[i.by] || 0) + i.price * i.qty);
    $('#receipt').innerHTML = `
      <div class="c"><h1>CARTSHARE</h1>Group receipt · Room ${esc(room)}<br>${new Date().toLocaleString()}<br>Members: ${d.members.map(esc).join(', ')}</div>
      <table><thead><tr><th>Item</th><th>By</th><th class="r">Qty</th><th class="r">Total</th></tr></thead><tbody>
      ${d.items.map(i => `<tr><td>${esc(i.name)}<br>@ ${money(i.price)}</td><td>${esc(i.by)}</td><td class="r">${i.qty}</td><td class="r">${money(i.price * i.qty)}</td></tr>`).join('') || '<tr><td colspan="4">No items</td></tr>'}
      </tbody></table>
      <div class="grand"><span>GRAND TOTAL</span><span>${money(total)}</span></div>
      <p>Free-shipping goal ${money(d.threshold)}: ${total >= d.threshold ? 'REACHED' : 'not reached'}</p>
      <table><thead><tr><th>Split by person</th><th class="r">Owes</th></tr></thead><tbody>
      ${Object.entries(per).map(([n, v]) => `<tr><td>${esc(n)}</td><td class="r">${money(v)}</td></tr>`).join('')}
      </tbody></table>
      <p class="c">Activity audit (latest 10)</p>
      ${d.log.slice(0, 10).map(l => `<div>${time(l.at)} – ${esc(l.msg)}</div>`).join('')}
      <p class="c">— Thank you for shopping together —</p>`;
  }
  window.addEventListener('beforeprint', () => { if (room) buildReceipt(load()); });
  $('#printBtn').onclick = () => { buildReceipt(load()); window.print(); };

  /* ---------- restore session on refresh ---------- */
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION));
    if (s && s.user && s.room) join(s.user, s.room);
  } catch { /* ignore */ }
})();
