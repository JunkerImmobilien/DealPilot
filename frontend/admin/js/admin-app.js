// DealPilot Admin V197 — Hauptanwendung mit Test-User-Flag
'use strict';

(function() {

  // ── Helpers ────────────────────────────────────────────
  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return document.querySelectorAll(sel); }

  function fmtMoney(cents) {
    if (cents == null || isNaN(cents)) return '–';
    return (cents / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  }
  function fmtDate(d) {
    if (!d) return '–';
    return new Date(d).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
  }
  function fmtDay(d) {
    if (!d) return '';
    const dt = new Date(d);
    return dt.getDate() + '.' + (dt.getMonth() + 1) + '.';
  }
  function fmtNum(n) {
    if (n == null || isNaN(n)) return '–';
    return Number(n).toLocaleString('de-DE');
  }
  function toast(msg, type = 'info') {
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.textContent = msg;
    $('#toast-container').appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }
  function escapeHtml(s) {
    if (s == null) return '';
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ── Login-Screen ────────────────────────────────────────
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#login-email').value.trim();
    const password = $('#login-password').value;
    const totpCode = $('#login-totp').value;
    const errEl = $('#login-error');
    errEl.style.display = 'none';
    try {
      const r = await Auth.tryLogin(email, password, totpCode);
      if (r.requires_totp) {
        $('#totp-row').style.display = 'block';
        $('#login-totp').focus();
        errEl.style.display = 'none';
        return;
      }
      mountApp(r.admin);
    } catch (err) {
      errEl.textContent = err.data?.message || err.data?.error || err.message || 'Login fehlgeschlagen';
      errEl.style.display = 'block';
    }
  });

  // ── App-Mount nach Login ───────────────────────────────
  async function mountApp(admin) {
    $('#login-screen').style.display = 'none';
    $('#app-shell').style.display = 'block';
    $('#user-email').textContent = admin.email;
    $('#user-role').textContent = admin.role;

    $$('.nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(link.dataset.view);
      });
    });

    $('#logout-link').addEventListener('click', (e) => {
      e.preventDefault();
      Auth.logout();
    });

    $('#open-create-user').addEventListener('click', openCreateUser);
    $('#open-create-user-2').addEventListener('click', openCreateUser);
    $('#cu-cancel').addEventListener('click', () => { $('#modal-create-user').style.display = 'none'; });
    $('#create-user-form').addEventListener('submit', submitCreateUser);
    $('#reveal-close').addEventListener('click', () => { $('#modal-reveal').style.display = 'none'; });
    $('#reveal-copy').addEventListener('click', () => {
      navigator.clipboard.writeText($('#reveal-value').textContent);
      toast('In Zwischenablage kopiert', 'success');
    });

    $('#user-search-btn').addEventListener('click', loadUsers);
    $('#user-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadUsers(); });
    $('#filter-plan').addEventListener('change', loadUsers);
    $('#filter-status').addEventListener('change', loadUsers);
    $('#export-users-csv').addEventListener('click', exportUsersCsv);

    $('#audit-filter-btn').addEventListener('click', loadAudit);
    $('#audit-filter').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadAudit(); });
    $('#export-audit-csv').addEventListener('click', exportAuditCsv);

    $('#back-to-users').addEventListener('click', (e) => { e.preventDefault(); switchView('users'); });

    $$('.range-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('.range-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        loadCharts(parseInt(btn.dataset.days, 10));
      });
    });

    try {
      const plansRes = await API.listPlans();
      window._plans = plansRes.plans || [];
      updatePlanDropdowns();
    } catch (e) { console.warn('Plans laden fehlgeschlagen:', e); }

    loadDashboard();
  }

  function switchView(view) {
    $$('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.view === view));
    $$('.view').forEach(v => v.style.display = 'none');
    $('#view-' + view).style.display = 'block';
    if (view === 'dashboard') loadDashboard();
    if (view === 'users') loadUsers();
    if (view === 'audit') loadAudit();
    if (view === 'credits') loadCredits();
    if (view === 'lifecycle') loadLifecycle();
    if (view === 'broadcast') loadBroadcast();
    if (view === 'support') loadTickets();
    if (view === 'satisfaction') loadFeedback();
    if (view === 'invoices') loadInvoices();
  }

  // ── v554: Guthaben & Kosten ────────────────
  // v776: Rechnungen
  async function loadInvoices() {
    var tbody = document.getElementById('invoices-tbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7">L\u00e4dt\u2026</td></tr>';
    var from = (document.getElementById('inv-from') || {}).value || '';
    var to = (document.getElementById('inv-to') || {}).value || '';
    try {
      var r = await API.invoices({ from: from, to: to });
      var rows = (r && r.invoices) || [];
      if (!tbody) return;
      if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" style="color:var(--text-muted)">Keine Rechnungen</td></tr>'; return; }
      tbody.innerHTML = rows.map(function (i) {
        var d = i.invoice_date ? new Date(i.invoice_date).toLocaleDateString('de-DE') : '\u2013';
        var amt = (i.amount_total != null) ? (Number(i.amount_total) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (i.currency || 'EUR').toUpperCase() : '\u2013';
        var pdf = i.has_pdf
          ? '<a href="#" onclick="return window._invPdf(\'' + i.id + '\')">PDF</a>'
          : (i.hosted_invoice_url ? '<a href="' + i.hosted_invoice_url + '" target="_blank" rel="noopener">Stripe</a>' : '\u2013');
        return '<tr><td>' + (i.invoice_number || '\u2013') + '</td><td>' + d + '</td><td>' + amt + '</td><td>' + (i.status || '\u2013') + '</td><td>' + escapeHtml(i.user_email || '\u2013') + '</td><td>' + pdf + '</td><td class="dpx-del-td"><button type="button" class="dpx-row-del" title="Rechnung l\u00f6schen" onclick="window._dpxRowDel(this)" data-del-kind="invoice" data-del-id="' + i.id + '"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></td></tr>';
      }).join('');
    } catch (e) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="7"><div class="error-msg">' + escapeHtml(e.message || 'Fehler') + '</div></td></tr>';
    }
  }
  function _invPdf(id) { try { API.downloadInvoicePdf(id); } catch (e) {} return false; }
  function _invCsv() { var f = (document.getElementById('inv-from') || {}).value || ''; var t = (document.getElementById('inv-to') || {}).value || ''; try { API.invoiceCsv(f, t); } catch (e) {} }
  window._invPdf = _invPdf; window._invReload = loadInvoices; window._invCsv = _invCsv; // v776-invoices

  // v777-support: Support-Tickets + Kundenzufriedenheit
  function _tkAge(iso, status) {
    if (status === 'closed') return '<span style="color:#999">\u25cf</span>';
    var days = (Date.now() - new Date(iso).getTime()) / 86400000;
    if (days < 1) return '<span style="color:#3FA56C">\u25cf</span>';
    if (days < 3) return '<span style="color:#C9A84C">\u25cf</span>';
    return '<span style="color:#B86250">\u25cf</span>';
  }
  function _tkStatusLabel(s) {
    var L = ({ 'new': 'Neu', open: 'Offen', waiting: 'Wartet', closed: 'Geschlossen' })[s] || s;
    var C = ({ 'new': '#3FA56C', open: '#3FA56C', waiting: '#C9A84C', closed: '#9a9184' })[s] || '#9a9184';
    return '<span style="display:inline-flex;align-items:center;gap:6px;"><span style="width:9px;height:9px;border-radius:50%;background:' + C + ';display:inline-block;flex:none;"></span>' + L + '</span>'; // v777e-status-dot
  }
  /* v2935 · Marke in der Liste: Fehler-Backlog / Rueckfrage-Entwurf */
  function _tkMarke(t) {
    var m = '';
    if (t.fehler_backlog) m += '<span style="font-size:11px;padding:1px 6px;border-radius:6px;background:#FAF6EC;border:1px solid #C9A84C;margin-right:6px;">Backlog · ' + escapeHtml(t.fehler_backlog) + '</span>';
    if (t.rueckfrage_status === 'entwurf') m += '<span style="font-size:11px;padding:1px 6px;border-radius:6px;background:#fff4e5;border:1px solid #d9a441;margin-right:6px;">Rückfrage-Entwurf</span>';
    return m;
  }
  function _tkEinstufungBlock(t) {
    var e = t.einstufung || null;
    var h = '<div style="border:1px solid #e7e1d4;background:#fbf8f1;border-radius:8px;padding:10px 12px;margin:10px 0;font-size:13px;">';
    h += '<div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8a7a50;margin-bottom:6px;">KI-Einstufung</div>';
    if (!e) {
      h += '<div style="color:#888;">Noch nicht eingestuft.</div>';
    } else {
      h += '<div><b>' + escapeHtml(e.art || '') + '</b> · Priorität ' + escapeHtml(e.prioritaet || '') + ' · ' + (e.genau_genug ? 'genau genug fürs Fehler-Backlog' : 'nicht genau genug') + '</div>';
      if (t.fehler_titel) h += '<div style="margin-top:6px;"><b>' + escapeHtml(t.fehler_titel) + '</b></div>';
      if (t.fehler_beschreibung) h += '<div style="white-space:pre-wrap;margin-top:4px;color:#3a3326;">' + escapeHtml(t.fehler_beschreibung) + '</div>';
      if (e.fehlt && e.fehlt.length) h += '<div style="margin-top:6px;color:#8a5a2a;">Fehlt: ' + e.fehlt.map(escapeHtml).join(' · ') + '</div>';
    }
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center;">'
      + '<span style="font-size:12px;color:#6f675b;">Fehler-Backlog:</span>'
      + ['offen', 'in_arbeit', 'erledigt', 'kein_fehler'].map(function (s) {
          var akt = t.fehler_backlog === s;
          return '<button class="btn" style="padding:3px 9px;font-size:12px;' + (akt ? 'background:#C9A84C;color:#050505;' : '') + '" onclick="window._tkBacklog(\'' + t.id + '\',\'' + s + '\')">' + s.replace('_', ' ') + '</button>';
        }).join('')
      + '<button class="btn" style="padding:3px 9px;font-size:12px;" onclick="window._tkEinstufen(\'' + t.id + '\')">Neu einstufen</button>'
      + '</div>';
    if (t.rueckfrage_entwurf && t.rueckfrage_status === 'entwurf') {
      h += '<div style="margin-top:10px;border-top:1px dashed #d9cfb8;padding-top:8px;">'
        + '<div style="font-size:12px;color:#6f675b;margin-bottom:4px;">Rückfrage-Entwurf (geht erst raus, wenn du ihn sendest):</div>'
        + '<div style="white-space:pre-wrap;background:#fff;border:1px solid #eee;border-radius:6px;padding:8px;">' + escapeHtml(t.rueckfrage_entwurf) + '</div>'
        + '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">'
        + '<button class="btn btn-primary" style="font-size:12px;" onclick="window._tkEntwurfUebernehmen()">In Antwortfeld übernehmen</button>'
        + '<button class="btn" style="font-size:12px;" onclick="window._tkEntwurfVerwerfen(\'' + t.id + '\')">Verwerfen</button>'
        + '</div></div>';
    } else if (t.rueckfrage_status) {
      h += '<div style="margin-top:8px;font-size:12px;color:#6f675b;">Rückfrage: ' + escapeHtml(t.rueckfrage_status) + '</div>';
    }
    return h + '</div>';
  }
  var _tkEntwurf = '';
  window._tkEntwurfUebernehmen = function () { var ta = document.getElementById('tk-reply-body'); if (ta) { ta.value = _tkEntwurf; ta.focus(); ta.scrollIntoView({ block: 'center' }); } };
  window._tkEntwurfVerwerfen = async function (id) { try { await API.rueckfrageVerwerfen(id); } catch (e) {} _tkOpen(id); };
  window._tkBacklog = async function (id, s) { try { await API.fehlerBacklogSetzen(id, s); } catch (e) { alert(e.message || 'Fehler'); } _tkOpen(id); };
  window._tkEinstufen = async function (id) {
    var msg = document.getElementById('tk-msg'); if (msg) { msg.style.color = '#888'; msg.textContent = 'Wird eingestuft…'; }
    try { await API.einstufen(id); _tkOpen(id); } catch (e) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Fehler: ' + (e.message || ''); } }
  };
  async function loadTickets() {
    var listEl = document.getElementById('tickets-list');
    var detEl = document.getElementById('ticket-detail');
    if (detEl) detEl.style.display = 'none';
    if (listEl) listEl.style.display = 'block';
    var tbody = document.getElementById('tickets-tbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7">L\u00e4dt\u2026</td></tr>';
    var status = (document.getElementById('tk-status-filter') || {}).value || 'all';
    try {
      var r = await API.tickets({ status: status });
      var rows = (r && r.tickets) || [];
      if (!tbody) return;
      if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" style="color:var(--text-muted)">Keine Tickets</td></tr>'; return; }
      tbody.innerHTML = rows.map(function (t) {
        var d = t.last_activity_at ? new Date(t.last_activity_at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '\u2013';
        var mail = escapeHtml(t.user_email || t.contact_email || '\u2013');
        return '<tr style="cursor:pointer" onclick="window._tkOpen(\'' + t.id + '\')">' +
          '<td>' + _tkAge(t.last_activity_at, t.status) + '</td>' +
          '<td>' + _tkMarke(t) + escapeHtml(t.subject || '(ohne Betreff)') + '</td>' +
          '<td>' + escapeHtml(t.category || '\u2013') + '</td>' +
          '<td>' + mail + '</td>' +
          '<td>' + _tkStatusLabel(t.status) + ' \u00b7 ' + t.msg_count + '</td>' +
          '<td>' + d + '</td>' +
          '<td class="dpx-del-td"><button type="button" class="dpx-row-del" title="Ticket l\u00f6schen" onclick="event.stopPropagation();window._dpxRowDel(this)" data-del-kind="ticket" data-del-id="' + t.id + '"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></td></tr>';
      }).join('');
    } catch (e) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="7"><div class="error-msg">' + escapeHtml(e.message || 'Fehler') + '</div></td></tr>';
    }
  }
  async function _tkOpen(id) {
    var listEl = document.getElementById('tickets-list');
    var detEl = document.getElementById('ticket-detail');
    if (listEl) listEl.style.display = 'none';
    if (detEl) { detEl.style.display = 'block'; detEl.innerHTML = 'L\u00e4dt\u2026'; }
    try {
      var r = await API.getTicket(id);
      if (!r || !r.ticket) { if (detEl) detEl.innerHTML = '<div class="error-msg">Ticket nicht gefunden</div>'; return; }
      var t = r.ticket;
      _tkEntwurf = t.rueckfrage_entwurf || '';   /* v2935 */
      var _atts = r.attachments || []; // v777g-att
      function _attBlock(mid) {
        var mine = _atts.filter(function (a) { return a.message_id === mid; });
        if (!mine.length) return '';
        return '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">' + mine.map(function (a) {
          return '<a href="#" data-att-id="' + a.id + '" title="' + escapeHtml(a.filename || '') + '" ' +
            'style="width:84px;height:84px;border:1px solid #e7e1d4;border-radius:8px;overflow:hidden;background:#faf7f0 center/cover no-repeat;display:inline-block;"></a>';
        }).join('') + '</div>';
      }
      var thread = (r.messages || []).map(function (m) {
        var who = m.sender === 'admin' ? 'Support' : 'Kunde';
        var bg = m.sender === 'admin' ? '#FAF6EC' : '#fff';
        var bd = m.sender === 'admin' ? '#C9A84C' : '#ddd';
        var dt = new Date(m.created_at).toLocaleString('de-DE');
        return '<div style="border:1px solid ' + bd + ';background:' + bg + ';border-radius:8px;padding:10px 12px;margin:8px 0;">' +
          '<div style="font-size:11px;color:#888;margin-bottom:4px;">' + who + ' \u00b7 ' + dt + '</div>' +
          '<div style="white-space:pre-wrap;font-size:14px;">' + escapeHtml(m.body || '') + '</div>' + _attBlock(m.id) + '</div>';
      }).join('');
      detEl.innerHTML =
        '<button class="btn" onclick="window._tkBack()">\u2190 Zur\u00fcck</button>' +
        '<h3 style="margin:12px 0 4px;">' + escapeHtml(t.subject || '(ohne Betreff)') + '</h3>' +
        '<div style="font-size:12px;color:#888;margin-bottom:6px;">' + escapeHtml(t.user_email || t.contact_email || '\u2013') + ' \u00b7 ' + _tkStatusLabel(t.status) + ' \u00b7 ' + escapeHtml(t.category || '') + '</div>' +
        _tkEinstufungBlock(t) +   /* v2935 */
        '<div>' + thread + '</div>' +
        '<textarea id="tk-reply-body" rows="5" style="width:100%;margin-top:10px;padding:8px;box-sizing:border-box;" placeholder="Antwort an den Kunden\u2026"></textarea>' +
        '<div style="margin-top:8px;font-size:13px;color:#6f675b;">\ud83d\udcce Bilder anh\u00e4ngen: <input type="file" id="tk-reply-files" accept="image/*" multiple style="font-size:12px;"></div>' + // v777h-reply-files
        '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button class="btn btn-primary" onclick="window._tkReply(\'' + t.id + '\')">Antwort senden</button>' +
        '<button class="btn" onclick="window._tkStatus(\'' + t.id + '\',\'open\')">Offen</button>' +
        '<button class="btn" onclick="window._tkStatus(\'' + t.id + '\',\'waiting\')">Wartet</button>' +
        '<button class="btn" onclick="window._tkStatus(\'' + t.id + '\',\'closed\')">Geschlossen</button>' +
        (t.object_snapshot ? '<button class="btn" onclick="window._tkObjDownload(\'' + t.id + '\')">\u2b07 Objekt (JSON)</button>'                            : '<span style="font-size:12px;color:#aaa;align-self:center;">kein Objekt angeh\u00e4ngt</span>') +
        '</div><div id="tk-msg" style="margin-top:8px;font-size:13px;"></div>';
      _tkLoadAttachments();
    } catch (e) {
      if (detEl) detEl.innerHTML = '<div class="error-msg">' + escapeHtml(e.message || 'Fehler') + '</div>';
    }
  }
  function _tkBack() { loadTickets(); }
  async function _tkLoadAttachments() { // v777g-att
    var nodes = document.querySelectorAll('#ticket-detail [data-att-id]');
    for (var i = 0; i < nodes.length; i++) {
      (function (el) {
        var id = el.getAttribute('data-att-id');
        API.fetchAttachmentUrl(id).then(function (url) {
          el.style.backgroundImage = 'url(' + url + ')';
          el.onclick = function (ev) { ev.preventDefault(); _tkAttFull(url); };
        }).catch(function () { el.textContent = '\u00d7'; el.style.color = '#B86250'; el.style.fontSize = '20px'; el.style.textAlign = 'center'; el.style.lineHeight = '84px'; });
      })(nodes[i]);
    }
  }
  function _tkAttFull(url) {
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(8,7,6,.86);display:flex;align-items:center;justify-content:center;z-index:9999;cursor:zoom-out;padding:24px;';
    var img = document.createElement('img');
    img.src = url; img.style.cssText = 'max-width:94vw;max-height:92vh;border-radius:10px;box-shadow:0 20px 60px rgba(0,0,0,.5);';
    ov.appendChild(img);
    ov.onclick = function () { document.body.removeChild(ov); };
    document.body.appendChild(ov);
  }
  async function _tkObjDownload(id) {
    try { await API.downloadCsv('/tickets/' + id + '/object.json', 'ticket-' + String(id).slice(0,8) + '-objekt.json'); }
    catch (e) { alert('Download fehlgeschlagen: ' + (e.message || '')); }
  }
  window._tkObjDownload = _tkObjDownload; // v777c-object-download
  async function _tkReply(id) {
    var body = (document.getElementById('tk-reply-body') || {}).value || '';
    var msg = document.getElementById('tk-msg');
    if (!body.trim()) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Antwort ist leer.'; } return; }
    if (msg) { msg.style.color = '#888'; msg.textContent = 'Senden\u2026'; }
    try {
      var _rf = (document.getElementById('tk-reply-files') || {}).files;
      await API.replyTicket(id, body, _rf);
      if (msg) { msg.style.color = '#3FA56C'; msg.textContent = 'Antwort gesendet \u2713'; }
      setTimeout(function () { _tkOpen(id); }, 700);
    } catch (e) {
      if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Fehler: ' + (e.message || ''); }
    }
  }
  async function _tkStatus(id, status) {
    var msg = document.getElementById('tk-msg');
    try {
      await API.setTicketStatus(id, status);
      if (msg) { msg.style.color = '#3FA56C'; msg.textContent = 'Status: ' + _tkStatusLabel(status); }
      setTimeout(function () { _tkOpen(id); }, 450);
    } catch (e) {
      if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Fehler: ' + (e.message || ''); }
    }
  }
  var _fbPeriod = 'all';
  var _fbFrom = '';
  var _fbTo = '';
  function _fbSetPeriod(p) { _fbPeriod = p; _fbFrom = ''; _fbTo = ''; loadFeedback(); }
  function _fbApplyRange() { _fbFrom = (document.getElementById('fb-from') || {}).value || ''; _fbTo = (document.getElementById('fb-to') || {}).value || ''; loadFeedback(); }
  function _fbExportCsv() { API.feedbackCsv({ period: _fbPeriod, from: _fbFrom, to: _fbTo }); }
  var _FB_CRIT_LABELS = { ux: 'Bedienung & UX', workflow: 'Workflow-Verst\u00e4ndlichkeit', onboarding: 'Onboarding', kpis: 'Kennzahlen-Aufbereitung', score: 'DealScore-Logik', pdf: 'PDF-Qualit\u00e4t', ai: 'Pilot-Analyse', performance: 'Geschwindigkeit' };
  async function loadFeedback() {
    var statEl = document.getElementById('fb-stats');
    var tbody = document.getElementById('feedback-tbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="5">L\u00e4dt\u2026</td></tr>';
    try {
      var r = await API.feedbackQuery({ period: _fbPeriod, from: _fbFrom, to: _fbTo });
      var s = (r && r.stats) || {};
      if (statEl) {
        var avg = (s.avg_rating != null) ? Number(s.avg_rating).toFixed(2) : '\u2013';
        var rangeActive = !!(_fbFrom || _fbTo);
        function pb(p, lbl) { return '<button class="btn' + ((!rangeActive && _fbPeriod === p) ? ' btn-primary' : '') + '" onclick="window._fbSetPeriod(\'' + p + '\')">' + lbl + '</button>'; }
        var toggle = '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">' +
          pb('all', 'Gesamt') + pb('year', 'Jahr') + pb('month', 'Monat') +
          '<span style="margin:0 4px;color:#ccc;">|</span>' +
          '<input type="date" id="fb-from" value="' + _fbFrom + '" style="padding:5px;border:1px solid #ddd;border-radius:6px;">' +
          '<span style="color:#888;font-size:13px;">bis</span>' +
          '<input type="date" id="fb-to" value="' + _fbTo + '" style="padding:5px;border:1px solid #ddd;border-radius:6px;">' +
          '<button class="btn' + (rangeActive ? ' btn-primary' : '') + '" onclick="window._fbApplyRange()">Filtern</button>' +
          '<button class="btn" onclick="window._fbExportCsv()">\u2b07 CSV exportieren</button>' +
        '</div>';
        var periodTxt = _fbPeriod === 'year' ? ' (dieses Jahr)' : (_fbPeriod === 'month' ? ' (dieser Monat)' : '');
        var head = '<div style="font-size:28px;font-weight:700;color:#C9A84C;">' + avg + ' <span style="font-size:16px;color:#888;">/ 5</span></div>' +
          '<div style="color:#888;font-size:13px;margin-bottom:14px;">' + (s.n || 0) + ' Bewertungen' + periodTxt + '</div>';
        var bc = (s.byCriterion) || {};
        var bars = Object.keys(_FB_CRIT_LABELS).map(function (k) {
          var d = bc[k] || {};
          var v = (d.avg != null) ? d.avg : 0;
          var pct = Math.round(v / 5 * 100);
          var valTxt = (d.avg != null) ? (d.avg.toFixed(2) + ' <span style="color:#aaa;">(' + (d.n || 0) + ')</span>') : '<span style="color:#bbb;">\u2013</span>';
          return '<div style="margin:7px 0;">' +
            '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:3px;"><span>' + _FB_CRIT_LABELS[k] + '</span><span>' + valTxt + '</span></div>' +
            '<div style="height:8px;background:#eee;border-radius:4px;overflow:hidden;"><div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,#E8CC7A,#C9A84C);"></div></div>' +
          '</div>';
        }).join('');
        statEl.innerHTML = toggle + head + '<div style="font-weight:600;font-size:13px;margin:8px 0 4px;">Schnitt je Bereich</div>' + bars;
      }
      var rows = (r && r.feedback) || [];
      if (!tbody) return;
      if (!rows.length) { tbody.innerHTML = '<tr><td colspan="5" style="color:var(--text-muted)">Noch kein Feedback</td></tr>'; return; }
      tbody.innerHTML = rows.map(function (f) {
        var dt = f.created_at ? new Date(f.created_at).toLocaleString('de-DE') : '\u2013';
        var n = f.overall_rating || 0;
        var stars = n ? (new Array(n + 1).join('\u2605') + new Array(Math.max(0, 5 - n) + 1).join('\u2606')) : '\u2013';
        return '<tr><td style="color:#C9A84C;white-space:nowrap;">' + stars + '</td><td>' + escapeHtml(f.message || '\u2013') + '</td><td>' + escapeHtml(f.user_email || f.contact_email || '\u2013') + '</td><td style="white-space:nowrap;">' + dt + '</td><td class="dpx-del-td"><button type="button" class="dpx-row-del" title="Endg\u00fcltig l\u00f6schen" onclick="window._dpxRowDel(this)" data-del-kind="feedback" data-del-id="' + f.id + '"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button></td></tr>';
      }).join('');
    } catch (e) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="5"><div class="error-msg">' + escapeHtml(e.message || 'Fehler') + '</div></td></tr>';
    }
  }
  window._fbSetPeriod = _fbSetPeriod; window._fbApplyRange = _fbApplyRange; window._fbExportCsv = _fbExportCsv;
  window._loadTickets = loadTickets; window._loadFeedback = loadFeedback;
  window._tkOpen = _tkOpen; window._tkBack = _tkBack; window._tkReply = _tkReply; window._tkStatus = _tkStatus; // v777-support

  // v778-broadcast: Massenmail
  function _bcModeVal() { return (document.getElementById('bc-mode') || {}).value || 'operational'; }
  async function _bcUpdateCount() {
    var el = document.getElementById('bc-count');
    if (el) el.textContent = '\u2026';
    var opBox = document.getElementById('bc-op-confirm-box');
    if (opBox) opBox.style.display = (_bcModeVal() === 'operational') ? 'block' : 'none';
    try {
      var r = await API.broadcastRecipients(_bcModeVal());
      var n = (r && r.count != null) ? r.count : '?';
      if (el) el.textContent = n;
      var warn = document.getElementById('bc-newsletter-warn');
      if (warn) warn.style.display = (_bcModeVal() === 'newsletter' && r && r.count === 0) ? 'block' : 'none';
    } catch (e) { if (el) el.textContent = '?'; }
  }
  var _BC_TEMPLATE = 'Hallo,\n\nkurze Info aus dem DealPilot-Team:\n\n\n\nViele Gr\u00fc\u00dfe\nDein DealPilot-Team';
  var _bcPrevT = null;
  function _bcPreviewSoon() { clearTimeout(_bcPrevT); _bcPrevT = setTimeout(_bcRenderPreview, 400); }
  async function _bcRenderPreview() {
    var fr = document.getElementById('bc-preview-frame'); if (!fr) return;
    var subj = (document.getElementById('bc-subject') || {}).value || '';
    var body = (document.getElementById('bc-body') || {}).value || '';
    try { var r = await API.broadcastPreview({ subject: subj, body: body, mode: _bcModeVal(), html: true }) /* v778f-html-flag */; fr.srcdoc = (r && r.html) || '';
      var ww = document.getElementById('bc-werbung-warn'); if (ww) ww.style.display = (r && r.werbung) ? 'block' : 'none'; /* v5630 */ }
    catch (e) { /* Vorschau still lassen bei Fehler */ }
  }
  function _bcWirePreview() {
    if (window._bcPreviewWired) return; window._bcPreviewWired = true;
    ['bc-subject', 'bc-body'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('input', _bcPreviewSoon); });
    var m = document.getElementById('bc-mode'); if (m) m.addEventListener('change', _bcPreviewSoon);
  }
  // v778e-preview
  async function loadBroadcast() {
    window._bcTested = false;
    var sb = document.getElementById('bc-send-btn'); if (sb) sb.disabled = true;
    var _bcBodyEl = document.getElementById('bc-body');
    if (_bcBodyEl && !_bcBodyEl.value.trim()) _bcBodyEl.value = _BC_TEMPLATE;
    _bcWirePreview();
    _bcRenderPreview();
    await _bcUpdateCount();
    var tbody = document.getElementById('bc-history-tbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="7">L\u00e4dt\u2026</td></tr>';
    try {
      var r = await API.broadcastHistory();
      var rows = (r && r.broadcasts) || [];
      if (!tbody) return;
      if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" style="color:var(--text-muted)">Noch nichts versendet</td></tr>'; return; }
      tbody.innerHTML = rows.map(function (b) {
        var d = b.created_at ? new Date(b.created_at).toLocaleString('de-DE') : '\u2013';
        var modeL = b.mode === 'newsletter' ? 'Newsletter' : 'Betrieb';
        return '<tr><td>' + d + '</td><td>' + escapeHtml(b.subject || '\u2013') + '</td><td>' + modeL + '</td><td>' + (b.sent_count || 0) + ' / ' + (b.recipient_count || 0) + '</td><td>' + (b.status || '') + '</td><td>' + escapeHtml(b.admin_label || '') + '</td></tr>';
      }).join('');
    } catch (e) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="7"><div class="error-msg">' + escapeHtml(e.message || 'Fehler') + '</div></td></tr>';
    }
  }
  async function _bcTest() {
    var msg = document.getElementById('bc-msg');
    var subj = (document.getElementById('bc-subject') || {}).value || '';
    var body = (document.getElementById('bc-body') || {}).value || '';
    var to = (document.getElementById('bc-test-email') || {}).value || '';
    if (!to) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Bitte Test-Adresse eingeben.'; } return; }
    if (!subj.trim() || !body.trim()) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Betreff und Text d\u00fcrfen nicht leer sein.'; } return; }
    if (msg) { msg.style.color = '#888'; msg.textContent = 'Testmail wird gesendet\u2026'; }
    try {
      await API.broadcastTest({ subject: subj, body: body, mode: _bcModeVal(), toEmail: to, html: true });
      window._bcTested = true;
      var sb = document.getElementById('bc-send-btn'); if (sb) sb.disabled = false;
      if (msg) { msg.style.color = '#3FA56C'; msg.textContent = 'Testmail gesendet an ' + to + ' \u2713 \u2014 pr\u00fcfe dein Postfach, dann unten senden.'; }
    } catch (e) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Fehler: ' + (e.message || ''); } }
  }
  async function _bcSend() {
    var msg = document.getElementById('bc-msg');
    var subj = (document.getElementById('bc-subject') || {}).value || '';
    var body = (document.getElementById('bc-body') || {}).value || '';
    var mode = _bcModeVal();
    var label = (document.getElementById('bc-label') || {}).value || '';
    if (!subj.trim() || !body.trim()) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Betreff und Text d\u00fcrfen nicht leer sein.'; } return; }
    if (!window._bcTested) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Bitte zuerst eine Testmail an dich senden.'; } return; }
    if (mode === 'operational') {
      var chk = document.getElementById('bc-confirm-op');
      if (!chk || !chk.checked) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Bitte best\u00e4tigen: nur Betriebs-/Wartungsinfo, keine Werbung.'; } return; }
    }
    var cnt = (document.getElementById('bc-count') || {}).textContent || '?';
    if (!window.confirm('Wirklich an ' + cnt + ' Empf\u00e4nger senden? L\u00e4sst sich nicht zur\u00fccknehmen.')) return;
    if (msg) { msg.style.color = '#888'; msg.textContent = 'Versand wird gestartet\u2026'; }
    try {
      var r = await API.broadcastSend({ adminLabel: label, mode: mode, subject: subj, body: body, confirmOperational: true, html: true });
      if (msg) { msg.style.color = '#3FA56C'; msg.textContent = 'Versand gestartet an ' + ((r && r.recipientCount) || '?') + ' Empf\u00e4nger. Fortschritt im Verlauf unten.'; }
      window._bcTested = false;
      var sb = document.getElementById('bc-send-btn'); if (sb) sb.disabled = true;
      setTimeout(loadBroadcast, 1500);
    } catch (e) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Fehler: ' + (e.message || ''); } }
  }
  /* v5630 · Vorlagen für die Massenmail (Marcel 01.12.2026: „Black Week und dem Code“).
     Setzt Modus Newsletter, Betreff und Text, sendet NICHTS. Gesendet wird wie
     immer erst nach Testmail und Bestätigung. Text ohne Gedankenstrich und
     Semikolon (Kundentext-Regel), Code und Ende aus frontend/landing/blackfriday.js. */
  var _BC_VORLAGEN = {
    blackweek: {
      mode: 'newsletter',
      subject: 'Black Week an Bord: 20 % auf dein DealPilot-Abo',
      body:
        '<p>Hallo,</p>' +
        '<p>falls du ein paar Tage nicht an Bord warst: Dein Cockpit steht noch genau so da, wie du es verlassen hast. Und gerade lohnt sich der Rückflug besonders.</p>' +
        '<p><strong>Black Week bei DealPilot:</strong> Mit dem Code <strong>BLACKFRIDAY26</strong> sparst du 20 % auf die ersten zwölf Monate. Das gilt für die Pläne Investor und Pro bei neuen Abos, nur bis Sonntag, 6. Dezember 2026, 23:59 Uhr.</p>' +
        '<p>So geht es: Investor oder Pro wählen und den Code im Checkout eingeben. Fertig, die Startbahn ist frei.</p>' +
        '<p><a href="https://app.dealpilot.immo">Zurück ins Cockpit</a></p>' +
        '<p>Guten Flug<br>Marcel und das DealPilot-Team</p>'
    }
  };
  function _bcVorlage(key) {
    var v = _BC_VORLAGEN[key]; if (!v) return;
    var m = document.getElementById('bc-mode'); if (m) m.value = v.mode;
    var s = document.getElementById('bc-subject'); if (s) s.value = v.subject;
    var ta = document.getElementById('bc-body'); if (ta) ta.value = v.body;
    var ed = document.getElementById('bc-editor');
    if (ed) { var hd = ed.querySelector('#bc-img-handles'); ed.innerHTML = v.body; if (hd) ed.appendChild(hd); }
    window._bcTested = false;
    var sb = document.getElementById('bc-send-btn'); if (sb) sb.disabled = true;
    _bcUpdateCount(); _bcRenderPreview();
  }
  window._bcVorlage = _bcVorlage;
  window._loadBroadcast = loadBroadcast; window._bcMode = _bcUpdateCount; window._bcTest = _bcTest; window._bcSend = _bcSend; window._bcRefresh = loadBroadcast; // v778-broadcast

  // v779-lifecycle: Kundenbindung
  async function loadLifecycle() {
    var msg = document.getElementById('lc-msg'); if (msg) msg.textContent = '';
    try {
      var c = await API.lifecycleConfig();
      var cfg = (c && c.config) || c || {};
      function set(id, v) { var e = document.getElementById(id); if (e && v != null) e.value = v; }
      var en = document.getElementById('lc-enabled'); if (en) en.checked = !!cfg.enabled;
      set('lc-days_reminder', cfg.days_reminder); set('lc-days_warn_delete', cfg.days_warn_delete);
      set('lc-days_soft_delete', cfg.days_soft_delete); set('lc-days_hard_delete', cfg.days_hard_delete);
      set('lc-coupon_percent', cfg.coupon_percent); set('lc-coupon_days', cfg.coupon_days);
      var badge = document.getElementById('lc-state-badge');
      if (badge) { badge.textContent = cfg.enabled ? 'AKTIV' : 'AUS (Dry-Run)'; badge.style.color = cfg.enabled ? '#B86250' : '#3FA56C'; }
    } catch (e) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Config-Fehler: ' + (e.message || ''); } }
    await _lcLoadEvents();
  }
  async function _lcLoadEvents() {
    var tbody = document.getElementById('lc-events-tbody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="3">L\u00e4dt\u2026</td></tr>';
    try {
      var r = await API.lifecycleEvents();
      var rows = (r && r.events) || [];
      if (!tbody) return;
      if (!rows.length) { tbody.innerHTML = '<tr><td colspan="3" style="color:var(--text-muted)">Noch keine Ereignisse</td></tr>'; return; }
      tbody.innerHTML = rows.map(function (e) {
        var d = e.created_at ? new Date(e.created_at).toLocaleString('de-DE') : '\u2013';
        return '<tr><td>' + d + '</td><td>' + escapeHtml(e.stage || '') + '</td><td>' + escapeHtml(e.email || '\u2013') + '</td></tr>';
      }).join('');
    } catch (e) { if (tbody) tbody.innerHTML = '<tr><td colspan="3"><div class="error-msg">' + escapeHtml(e.message || 'Fehler') + '</div></td></tr>'; }
  }
  function _lcNum(id) { var v = parseInt((document.getElementById(id) || {}).value, 10); return isNaN(v) ? undefined : v; }
  async function _lcSave() {
    var msg = document.getElementById('lc-msg');
    var enabled = !!(document.getElementById('lc-enabled') || {}).checked;
    if (enabled && !window.confirm('Lifecycle WIRKLICH scharf schalten? Ab jetzt werden Mails versendet und nach Ablauf der Fristen Konten deaktiviert und gel\u00f6scht.')) return;
    var patch = {
      enabled: enabled,
      days_reminder: _lcNum('lc-days_reminder'), days_warn_delete: _lcNum('lc-days_warn_delete'),
      days_soft_delete: _lcNum('lc-days_soft_delete'), days_hard_delete: _lcNum('lc-days_hard_delete'),
      coupon_percent: _lcNum('lc-coupon_percent'), coupon_days: _lcNum('lc-coupon_days')
    };
    if (msg) { msg.style.color = '#888'; msg.textContent = 'Speichern\u2026'; }
    try { await API.lifecycleSaveConfig(patch); if (msg) { msg.style.color = '#3FA56C'; msg.textContent = 'Gespeichert \u2713'; } loadLifecycle(); }
    catch (e) { if (msg) { msg.style.color = '#B86250'; msg.textContent = 'Fehler: ' + (e.message || ''); } }
  }
  async function _lcDryRun() {
    var out = document.getElementById('lc-dryrun-out');
    if (out) out.innerHTML = 'Simuliere\u2026';
    try {
      var r = await API.lifecycleDryRun();
      var acts = (r && r.actions) || [];
      var hdr = '<div style="margin-bottom:6px;">Status: <strong>' + (r && r.enabled ? 'AKTIV' : 'AUS') + '</strong> \u00b7 ' + (acts.length) + ' Aktion(en) f\u00e4llig' + ((r && r.dryRun) ? ' (Vorschau, nichts ausgef\u00fchrt)' : '') + '</div>';
      if (!acts.length) { if (out) out.innerHTML = hdr + '<div style="color:var(--text-muted)">Aktuell nichts f\u00e4llig.</div>'; return; }
      var rows = acts.map(function (a) { return '<tr><td>' + escapeHtml(a.stage) + '</td><td>' + escapeHtml(a.email || a.userId) + '</td></tr>'; }).join('');
      if (out) out.innerHTML = hdr + '<table class="data-table"><thead><tr><th>Stufe</th><th>Kontakt</th></tr></thead><tbody>' + rows + '</tbody></table>';
    } catch (e) { if (out) out.innerHTML = '<div class="error-msg">' + escapeHtml(e.message || 'Fehler') + '</div>'; }
  }
  window._loadLifecycle = loadLifecycle; window._lcSave = _lcSave; window._lcDryRun = _lcDryRun; // v779-lifecycle

  async function loadCredits() {
    function eur(v) { return (v == null) ? '–' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
    try {
      const c = await API.credits();
      const balEl = document.getElementById('cred-geomap-balance');
      const noteEl = document.getElementById('cred-geomap-note');
      const cardEl = document.getElementById('cred-geomap-card');
      const bal = c.geomap && c.geomap.balance_eur;
      const thr = (c.geomap && c.geomap.threshold_eur) || 10;
      if (balEl) balEl.textContent = eur(bal);
      if (cardEl) {
        cardEl.style.borderLeft = '4px solid ' +
          (bal == null ? '#666' : bal <= 0 ? '#dc2626' : bal < thr ? '#f59e0b' : '#10b981');
      }
      if (noteEl) noteEl.textContent = (bal != null && bal < thr) ? ('⚠ unter Schwelle ' + eur(thr)) : '';
      const gsp = document.getElementById('cred-geomap-spent');
      if (gsp) gsp.textContent = eur(c.geomap && c.geomap.spent_tracked_eur);
      const osp = document.getElementById('cred-openai-spent');
      if (osp) osp.textContent = eur(c.openai && c.openai.spent_tracked_eur);
    } catch (e) {
      const balEl = document.getElementById('cred-geomap-balance');
      if (balEl) balEl.textContent = 'Fehler';
    }
    try {
      const m = await API.marktberichtCosts();
      /* v1664: Die Liter-Angaben im Kopf dieser Tabelle waren die
         letzte SICHTBARE Stelle der abgeschafften Waehrung im Repo -
         alle anderen Fundstellen stehen in Kommentaren. Die Spalte
         `liters` daneben kommt weiter vom Server und ist eine
         Verbrauchszahl, kein Preis; sie bleibt, bis der Server sie
         umbenennt. */
      const labels = { qc: 'QuickCheck', objekt: 'Objekt-Tab', voll: 'Vollbericht' };
      const bk = document.getElementById('mbcost-bykind');
      if (bk) bk.innerHTML = (m.by_kind && m.by_kind.length)
        ? m.by_kind.map(function (r) { return '<tr><td>' + (labels[r.kind] || r.kind) + '</td><td>' + r.n + '</td><td>' + r.liters + '</td><td>' + eur(r.geomap_eur) + '</td><td>' + eur(r.openai_eur) + '</td></tr>'; }).join('')
        : '<tr><td colspan="5" style="color:var(--text-muted)">Noch keine Abrufe</td></tr>';
      const rc = document.getElementById('mbcost-recent');
      if (rc) rc.innerHTML = (m.recent && m.recent.length)
        ? m.recent.map(function (r) {
            var d = new Date(r.ts);
            var ds = d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
            return '<tr><td>' + ds + '</td><td>' + (labels[r.kind] || r.kind) + '</td><td>' + r.liters + '</td><td>' + eur(r.geomap_eur) + '</td><td>' + eur(r.geomap_balance_eur) + '</td><td>' + (r.ok ? '✓' : '✗') + '</td></tr>';
          }).join('')
        : '<tr><td colspan="6" style="color:var(--text-muted)">Noch keine Abrufe</td></tr>';
    } catch (e) {
      const bk = document.getElementById('mbcost-bykind');
      if (bk) bk.innerHTML = '<tr><td colspan="5">Fehler beim Laden</td></tr>';
    }
    await loadKiVerbrauch();   /* v3318 */
  }

  /* v3318 · KI-Verbrauch aus ki_verbrauch: echte Euro je Konto, Funktion, Monat. */
  async function loadKiVerbrauch(monat) {
    function eur(v) { return (v == null) ? '–' : Number(v).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + ' €'; }
    function zahl(v) { return Number(v || 0).toLocaleString('de-DE'); }
    const kopf = document.getElementById('kiv-kopf');
    try {
      const d = await API.kiVerbrauch(monat);
      const wahl = document.getElementById('kiv-monat-wahl');
      if (wahl) {
        wahl.innerHTML = '<select id="kiv-sel"><option value="">laufender Monat</option>' +
          (d.monate || []).map(function (m) { return '<option value="' + escapeHtml(m.monat) + '"' + (d.monat === m.monat ? ' selected' : '') + '>' + escapeHtml(m.monat) + '</option>'; }).join('') + '</select>';
        const sel = document.getElementById('kiv-sel');
        if (sel) sel.onchange = function () { loadKiVerbrauch(sel.value || undefined); };
      }
      const dk = d.deckel || {};
      if (kopf) kopf.textContent = 'Monatsdeckel je Konto: ' + Object.keys(dk).map(function (k) { return k + ' ' + (dk[k] == null ? 'ohne' : eur(dk[k])); }).join(' · ') +
        ' · Kurs ' + d.kurs + ' €/$ · Marktbericht und Support-Einstufung zählen nicht in den Deckel.';
      const kt = document.getElementById('kiv-konten');
      if (kt) kt.innerHTML = (d.konten && d.konten.length) ? d.konten.map(function (r) {
        var wer = r.email ? escapeHtml(r.email) : (r.user_id ? escapeHtml(r.user_id) : '<em>ohne Konto</em>');
        if (r.role === 'admin') wer += ' <small>(Admin)</small>'; else if (r.is_test_user) wer += ' <small>(Test)</small>';
        var anteil = r.anteil_pct == null ? '–' : (r.anteil_pct + ' %' + (r.gesperrt ? ' ⛔' : ''));
        return '<tr><td>' + wer + '</td><td>' + escapeHtml((r.art && r.art !== 'kunde' ? r.art + ' / ' : '') + (r.plan || '–')) + '</td><td>' + zahl(r.aufrufe) + '</td><td>' + zahl(r.vorgaenge) +
          '</td><td>' + eur(r.eur) + '</td><td>' + eur(r.eur_deckel) + '</td><td>' + (r.deckel_eur === undefined ? '–' : (r.deckel_eur == null ? 'ohne' : eur(r.deckel_eur))) +
          '</td><td>' + anteil + '</td><td>' + zahl(r.websuchen) + '</td></tr>';
      }).join('') : '<tr><td colspan="9" style="color:var(--text-muted)">Keine KI-Aufrufe in diesem Monat</td></tr>';
      const ft = document.getElementById('kiv-funktionen');
      if (ft) ft.innerHTML = (d.funktionen && d.funktionen.length) ? d.funktionen.map(function (r) {
        return '<tr><td>' + escapeHtml(r.endpunkt) + '</td><td>' + escapeHtml(r.funktion || '–') + '</td><td>' + escapeHtml(r.modell || '–') + '</td><td>' + zahl(r.aufrufe) +
          '</td><td>' + zahl(r.ein) + ' / ' + zahl(r.ein_cached) + ' / ' + zahl(r.aus) + '</td><td>' + zahl(r.websuchen) + '</td><td>' + eur(r.eur) + '</td></tr>';
      }).join('') : '<tr><td colspan="7" style="color:var(--text-muted)">–</td></tr>';
      const mt = document.getElementById('kiv-monate');
      if (mt) mt.innerHTML = (d.monate && d.monate.length) ? d.monate.map(function (r) {
        return '<tr><td>' + escapeHtml(r.monat) + '</td><td>' + zahl(r.aufrufe) + '</td><td>' + zahl(r.konten) + '</td><td>' + eur(r.eur) + '</td><td>' + eur(r.eur_server) + '</td></tr>';
      }).join('') : '<tr><td colspan="5" style="color:var(--text-muted)">–</td></tr>';
    } catch (e) {
      if (kopf) kopf.textContent = 'KI-Verbrauch nicht ladbar: ' + (e && e.message || 'Fehler');
    }
  }

  // ── Dashboard ───────────────────────────────────────────
  async function loadDashboard() {
    try {
      const d = await API.dashboard();
      const k = d.kpis;
      $('#kpi-total').textContent = fmtNum(k.total_users);
      $('#kpi-active-30d').textContent = fmtNum(k.active_30d);
      $('#kpi-new-7d').textContent = fmtNum(k.new_7d);
      $('#kpi-new-30d').textContent = fmtNum(k.new_30d);
      $('#kpi-mrr').textContent = fmtMoney(k.mrr_cents);
      $('#kpi-arr').textContent = fmtMoney(k.arr_cents);
      $('#kpi-paying').textContent = k.paying_users + ' zahlende User';

      // V197: Test-User-Count anzeigen falls vorhanden
      if (k.test_users > 0 && $('#kpi-test-users-count')) {
        $('#kpi-test-users-count').textContent = `(zzgl. ${k.test_users} Test-User ausgeblendet)`;
        $('#kpi-test-users-count').style.display = 'block';
      }

      const planColors = { free: '#94a3b8', starter: '#10b981', investor: '#3b82f6', pro: '#c9a042' };
      const donutData = d.plan_distribution.map(p => ({
        label: p.plan_name,
        value: p.user_count,
        color: planColors[p.plan_id] || '#666'
      }));
      Charts.renderDonut($('#plan-donut'), donutData);

      // V197: 🧪-Badge bei Test-Usern in Recent-Listen
      $('#recent-signups').innerHTML = d.recent_signups.length
        ? d.recent_signups.map(s => `
            <tr>
              <td>${s.is_test_user ? '🧪 ' : ''}<a href="#" class="row-link" data-user-id="${s.id}">${escapeHtml(s.email)}</a></td>
              <td>${fmtDate(s.created_at)}</td>
            </tr>
          `).join('')
        : '<tr><td colspan="2" style="color:var(--text-muted)">Keine Daten</td></tr>';

      $('#recent-logins').innerHTML = d.recent_logins.length
        ? d.recent_logins.map(l => `
            <tr>
              <td>${l.is_test_user ? '🧪 ' : ''}<a href="#" class="row-link" data-user-id="${l.id}">${escapeHtml(l.email)}</a></td>
              <td>${fmtDate(l.last_login_at)}</td>
            </tr>
          `).join('')
        : '<tr><td colspan="2" style="color:var(--text-muted)">Keine Daten</td></tr>';

      $$('.row-link[data-user-id]').forEach(a => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          showUserDetail(a.dataset.userId);
        });
      });

      const activeRange = document.querySelector('.range-btn.active');
      const days = activeRange ? parseInt(activeRange.dataset.days, 10) : 30;
      loadCharts(days);

    } catch (err) {
      toast('Dashboard-Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  async function loadCharts(days) {
    days = days || 30;
    const usersChartEl = $('#chart-users-trend');
    const mrrChartEl = $('#chart-mrr-trend');
    usersChartEl.innerHTML = '<div style="padding:40px;color:var(--text-muted);">Lädt…</div>';
    mrrChartEl.innerHTML = '<div style="padding:40px;color:var(--text-muted);">Lädt…</div>';

    try {
      const [usersR, mrrR] = await Promise.all([API.usersTrend(days), API.mrrTrend(days)]);
      Charts.renderLineChart(
        usersChartEl,
        usersR.series.map(p => ({ label: fmtDay(p.day), value: p.cumulative })),
        { color: '#c9a042', valueFormat: v => fmtNum(Math.round(v)), height: 220 }
      );
      Charts.renderLineChart(
        mrrChartEl,
        mrrR.series.map(p => ({ label: fmtDay(p.day), value: p.mrr_cents / 100 })),
        { color: '#3b82f6', valueFormat: v => v.toLocaleString('de-DE', { maximumFractionDigits: 0 }) + ' €', height: 220 }
      );
    } catch (err) {
      usersChartEl.innerHTML = `<div class="error-msg">${escapeHtml(err.message || 'Fehler')}</div>`;
      mrrChartEl.innerHTML = '';
    }
  }

  /* v3095 · Online-Dauer: Sekunden → „2 h 05 min“ / „14 min“ / „–“ */
  function fmtDauer(s) {
    s = Number(s);
    if (!Number.isFinite(s) || s < 60) return '<span style="color:var(--text-light)">–</span>';
    const min = Math.round(s / 60);
    if (min < 60) return min + ' min';
    return Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0') + ' min';
  }

  // ── User-Liste mit Test-Badge ─────────────────────────
  async function loadUsers() {
    const q = $('#user-search').value.trim();
    const plan = $('#filter-plan').value;
    const status = $('#filter-status').value;
    const tbody = $('#users-list');
    tbody.innerHTML = '<tr><td colspan="8">Lädt…</td></tr>';
    $('#users-error').style.display = 'none';
    try {
      const r = await API.listUsers({ q, plan, status, limit: 100, offset: 0 });
      if (!r.users || r.users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="color:var(--text-muted)">Keine User gefunden</td></tr>';
        return;
      }
      tbody.innerHTML = r.users.map(u => `
        <tr>
          <td>${u.is_test_user ? '<span title="Test-User" style="margin-right:4px;">🧪</span>' : ''}<a href="#" class="row-link" data-user-id="${u.id}">${escapeHtml(u.email)}</a>${u.herkunft ? ' <span class="pill pill-plan" title="Herkunft der Registrierung (landing-link-2)">über ' + escapeHtml(u.herkunft) + '</span>' : ''}</td>
          <td>${escapeHtml(u.name || '–')}</td>
          <td><span class="pill ${u.plan_id === 'free' ? 'pill-plan' : 'pill-plan-paid'}">${escapeHtml(u.plan_name)}</span></td>
          <td><span class="pill ${u.is_active ? 'pill-active' : 'pill-inactive'}">${u.is_active ? 'Aktiv' : 'Gesperrt'}</span></td>
          <td>${u.object_count || 0}</td>
          <td>${u.last_login_at ? fmtDate(u.last_login_at) : '<span style="color:var(--text-light)">nie</span>'}</td>
          <td>${fmtDauer(u.online_30d_s)}</td>
          <td><a href="#" class="row-link" data-user-id="${u.id}">Details</a></td>
        </tr>
      `).join('');

      $$('.row-link[data-user-id]').forEach(a => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          showUserDetail(a.dataset.userId);
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="error-msg">${escapeHtml(err.message || 'Fehler')}</div></td></tr>`;
    }
  }

  async function exportUsersCsv() {
    const q = $('#user-search').value.trim();
    const plan = $('#filter-plan').value;
    const status = $('#filter-status').value;
    try {
      toast('CSV wird generiert…', 'info');
      await API.exportUsersCsv({ q, plan, status });
      toast('✓ CSV heruntergeladen', 'success');
    } catch (err) {
      toast('Export-Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  async function exportAuditCsv() {
    const filter = $('#audit-filter').value.trim();
    try {
      toast('CSV wird generiert…', 'info');
      await API.exportAuditCsv(filter);
      toast('✓ CSV heruntergeladen', 'success');
    } catch (err) {
      toast('Export-Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  // ── User-Detail-Page (V197: Test-User-Toggle) ─────────────
  async function showUserDetail(id) {
    switchView('users');
    $('#view-users').style.display = 'none';
    $('#view-user-detail').style.display = 'block';
    $('#user-detail-content').innerHTML = 'Lädt…';

    try {
      const r = await API.getUser(id);
      const u = r.user;
      const audit = r.audit || [];
      /* v3095 · Online-Dauer (null = Tabelle fehlt noch) */
      const on = r.online;
      const onlineHtml = !on ? '' : `
            <div class="user-info-row"><div class="user-info-label">Online</div><div class="user-info-value">heute ${fmtDauer(on.heute_s)} · 7 T. ${fmtDauer(on.tage7_s)} · 30 T. ${fmtDauer(on.tage30_s)}</div></div>
            <div class="user-info-row"><div class="user-info-label">Online (30 T.)</div><div class="user-info-value">${on.tage_aktiv30 || 0} Tage aktiv · ${on.sitzungen30 || 0} Sitzungen${on.seit ? ' · gemessen seit ' + fmtDate(on.seit) : ''}</div></div>
            ${(on.tage || []).length ? '<div class="user-info-row"><div class="user-info-label">Letzte Tage</div><div class="user-info-value" style="font-size:0.85em">' + on.tage.map(function (t) { return fmtDate(t.tag) + ': ' + fmtDauer(t.sekunden); }).join('<br>') + '</div></div>' : ''}`;

      /* v859-plan-filter + v11-partner-plan: Starter/Investor/Pro/Partner (Partner garantiert) */
      var _pById = {}; (window._plans || []).forEach(function(p){ _pById[p.id] = p; });
      const planOptions = [['starter','Starter'],['investor','Investor'],['pro','Pro'],['partner','Partner']].map(function(e){
        var p = _pById[e[0]]; var nm = p ? p.name : e[1];
        return '<option value="'+e[0]+'"'+(u.plan_id===e[0]?' selected':'')+'>'+escapeHtml(nm)+'</option>';
      }).join('');

      $('#user-detail-content').innerHTML = `
        <div class="user-detail-grid">
          <div class="user-info">
            <h3>Stammdaten</h3>
            <div class="user-info-row"><div class="user-info-label">User-ID</div><div class="user-info-value" style="font-family:monospace;font-size:0.85em">${u.id}</div></div>
            <div class="user-info-row"><div class="user-info-label">E-Mail</div><div class="user-info-value">${u.is_test_user ? '🧪 ' : ''}${escapeHtml(u.email)}</div></div>
            <div class="user-info-row"><div class="user-info-label">Name</div><div class="user-info-value">${escapeHtml(u.name || '–')}</div></div>
            <div class="user-info-row"><div class="user-info-label">Rolle</div><div class="user-info-value">${escapeHtml(u.role)}</div></div>
            <div class="user-info-row"><div class="user-info-label">Plan</div><div class="user-info-value"><span class="pill ${u.plan_id === 'free' ? 'pill-plan' : 'pill-plan-paid'}">${escapeHtml(u.plan_name)}</span> ${u.billing_interval ? `(${u.billing_interval})` : ''}</div></div>
            <div class="user-info-row"><div class="user-info-label">Status</div><div class="user-info-value"><span class="pill ${u.is_active ? 'pill-active' : 'pill-inactive'}">${u.is_active ? 'Aktiv' : 'Gesperrt'}</span></div></div>
            <div class="user-info-row"><div class="user-info-label">Test-User</div><div class="user-info-value">${u.is_test_user ? '<span class="pill pill-test">🧪 Ja</span> <span style="font-size:0.85em;color:var(--text-muted);">(MRR/Wachstum ignoriert)</span>' : '<span class="pill pill-plan">Nein</span>'}</div></div>
            <div class="user-info-row"><div class="user-info-label">Email verifiziert</div><div class="user-info-value">${u.email_verified_at ? '✓ ' + fmtDate(u.email_verified_at) : '✗ Nein'}</div></div>
            <div class="user-info-row"><div class="user-info-label">2FA aktiv</div><div class="user-info-value">${u.totp_enabled ? '✓ Ja' : '✗ Nein'}</div></div>
            <div class="user-info-row"><div class="user-info-label">Registriert</div><div class="user-info-value">${fmtDate(u.created_at)}</div></div>
            <div class="user-info-row"><div class="user-info-label">Letzter Login</div><div class="user-info-value">${u.last_login_at ? fmtDate(u.last_login_at) : '<span style="color:var(--text-light)">nie</span>'}</div></div>
            ${onlineHtml}
            <div class="user-info-row"><div class="user-info-label">Objekte</div><div class="user-info-value">${u.object_count || 0}</div></div>
            <div class="user-info-row"><div class="user-info-label">KI-Credits</div><div class="user-info-value">${u.credits_used != null ? `${u.credits_used} verbraucht / ${u.bonus_credits || 0} Bonus` : '–'}</div></div>
            ${u.stripe_subscription_id ? `<div class="user-info-row"><div class="user-info-label">Stripe-Sub-ID</div><div class="user-info-value" style="font-family:monospace;font-size:0.85em">${escapeHtml(u.stripe_subscription_id)}</div></div>` : ''}
          </div>

          <div class="user-actions">
            <div class="action-section">
              <h4>Plan ändern</h4>
              <div class="action-row">
                <select id="action-plan">${planOptions}<option value="free" ${u.plan_id === 'free' ? 'selected' : ''}>Free</option></select>
                <select id="action-interval">
                  <option value="monthly" ${u.billing_interval === 'monthly' ? 'selected' : ''}>Monatlich</option>
                  <option value="yearly" ${u.billing_interval === 'yearly' ? 'selected' : ''}>Jährlich</option>
                </select>
                <button class="btn btn-primary btn-sm" data-action="change-plan">Setzen</button>
              </div>
            </div>

            <div class="action-section" id="kont-sec">
              <!-- v3274 · Marcel 10.11.2026: die drei Berichtsarten je Nutzer frei einstellen (ersetzt „KI-Credits gutschreiben") -->
              <h4>Berichte-Kontingent</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">Monatskontingent kommt aus dem Plan. Hier setzt du das <b>Guthaben je Berichtsart</b> – es kommt obendrauf und verfällt nie.</p>
              <div id="kont-stand" style="font-size:0.85em;margin:0 0 8px 0;">lädt …</div>
              <div class="action-row" style="flex-wrap:wrap;gap:6px">
                <label style="font-size:0.85em">Stufe 1 · Marktpreis <input type="number" id="kont-mpi" min="0" max="1000" style="width:70px"></label>
                <label style="font-size:0.85em">Stufe 2 · Erweitert <input type="number" id="kont-mpi_plus" min="0" max="1000" style="width:70px"></label>
                <label style="font-size:0.85em">Stufe 3 · Wertermittlung <input type="number" id="kont-wev" min="0" max="1000" style="width:70px"></label>
                <button class="btn btn-primary btn-sm" data-action="kont-setzen">Guthaben setzen</button>
              </div>
            </div>

            <div class="action-section">
              <h4>Test-User-Flag</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">${u.is_test_user ? 'Aktuell als Test-User markiert — wird in MRR/Wachstum/Charts ignoriert.' : 'Aktueller User zählt zu MRR/Wachstum. Beta/Test-User hier markieren.'}</p>
              <button class="btn btn-sm ${u.is_test_user ? '' : 'btn-primary'}" data-action="toggle-test">
                ${u.is_test_user ? '🧪 Test-Flag ENTFERNEN' : '🧪 Als Test-User markieren'}
              </button>
            </div>

            <div class="action-section" id="zusatz-rk">
              <h4>Zusatz: Schnittstelle Rechenkerne</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">RND und Verkehrswert über die API (nur Pro/Partner, nicht in der Testphase). Kontingent je Kalendermonat, leer = ohne Grenze.</p>
              <div id="zusatz-rk-stand" style="font-size:0.85em;margin:0 0 8px 0;">lädt …</div>
              <div class="action-row">
                <input type="number" id="zusatz-rk-rnd" placeholder="RND / Monat" min="0">
                <input type="number" id="zusatz-rk-vw" placeholder="Verkehrswert / Monat" min="0">
              </div>
              <div class="action-row" style="margin-top:6px;">
                <button class="btn btn-primary btn-sm" data-action="zusatz-rk-an">Freischalten / speichern</button>
                <button class="btn btn-sm" data-action="zusatz-rk-aus">Abschalten</button>
              </div>
            </div>

            <div class="action-section" id="zusatz-flow">
              <h4>Zusatz: DealPilot Flow (Makler-Hub)</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">Linien der Firma im Makler-Hub. Investor/Privat: der Hub bekommt einen API-Schlüssel mit Bereich „flow“ (nur Flow-Routen, auch in der Testphase). Makler kommt sonst über den Plan (makler_hub). Nach einer neuen Linie im Hub einmal neu verbinden.</p>
              <div id="zusatz-flow-stand" style="font-size:0.85em;margin:0 0 8px 0;">lädt …</div>
              <div class="action-row">
                <label style="font-size:0.85em;"><input type="checkbox" id="zusatz-flow-makler"> Makler</label>
                <label style="font-size:0.85em;"><input type="checkbox" id="zusatz-flow-privat"> Privat</label>
                <label style="font-size:0.85em;"><input type="checkbox" id="zusatz-flow-investor"> Investor</label>
              </div>
              <div class="action-row" style="margin-top:6px;">
                <button class="btn btn-primary btn-sm" data-action="zusatz-flow-an">Freischalten / speichern</button>
                <button class="btn btn-sm" data-action="zusatz-flow-aus">Abschalten</button>
              </div>
            </div>

            <div class="action-section" id="zusatz-gp">
              <h4>Zusatz: Gutachterpartner (Evalion)</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">Reiter Steuer › Eigener Satz: Ersteinschätzung der Restnutzungsdauer (kostenlos) und Gutachten bei gutachten.org. Seit v3580 für jedes Konto frei (Marcel 16.11.2026); „Abschalten“ sperrt nur dieses Konto.</p>
              <div id="zusatz-gp-stand" style="font-size:0.85em;margin:0 0 8px 0;">lädt …</div>
              <div class="action-row">
                <button class="btn btn-primary btn-sm" data-action="zusatz-gp-an">Freigeben</button>
                <button class="btn btn-sm" data-action="zusatz-gp-aus">Abschalten</button>
              </div>
            </div>

            <div class="action-section" id="zusatz-ep">
              <h4>Zusatz: Backlog-User (Bordbuch)</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">Sieht in der App den Mechaniker neben dem Piloten (Alt+B): Fehler, Wünsche und Ideen mit Screenshot, Markierung und Diktat ins Backlog. Dazu System › Umsetzungswünsche mit der gemeinsamen Liste.</p>
              <div id="zusatz-ep-stand" style="font-size:0.85em;margin:0 0 8px 0;">lädt …</div>
              <div class="action-row">
                <button class="btn btn-primary btn-sm" data-action="zusatz-ep-an">Freischalten</button>
                <button class="btn btn-sm" data-action="zusatz-ep-aus">Abschalten</button>
              </div>
            </div>

            <div class="action-section">
              <h4>Passwort zurücksetzen</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">Generiert ein neues Passwort. Wird nur einmal angezeigt!</p>
              <button class="btn btn-sm" data-action="reset-password">Neues Passwort generieren</button>
            </div>

            <div class="action-section">
              <h4>Konto ${u.is_active ? 'sperren' : 'entsperren'}</h4>
              <button class="btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-primary'}" data-action="toggle-active">
                ${u.is_active ? '🚫 Sperren' : '✓ Entsperren'}
              </button>
            </div>

            <div class="action-section">
              <h4>DSGVO-Löschung</h4>
              <p style="font-size:0.85em;color:var(--text-muted);margin:0 0 8px 0;">Anonymisiert alle Daten unwiderruflich. Bestätige mit Email-Eingabe.</p>
              <button class="btn btn-sm btn-danger" data-action="delete-dsgvo">⚠ DSGVO-Löschung starten</button>
            </div>
          </div>
        </div>

        ${audit.length ? `
          <div class="card" style="margin-top:16px;">
            <h3>Audit-Historie</h3>
            <table class="data-table">
              <thead><tr><th>Zeit</th><th>Aktion</th><th>IP</th></tr></thead>
              <tbody>${audit.map(a => `
                <tr>
                  <td>${fmtDate(a.created_at)}</td>
                  <td><code>${escapeHtml(a.action)}</code></td>
                  <td style="color:var(--text-muted);font-size:0.85em">${escapeHtml(a.ip || '–')}</td>
                </tr>
              `).join('')}</tbody>
            </table>
          </div>
        ` : ''}
      `;

      $$('[data-action="change-plan"]')[0].addEventListener('click', () => handleChangePlan(id));
      $$('[data-action="kont-setzen"]')[0].addEventListener('click', () => handleKontSetzen(id));
      ladeKont(id);
      $$('[data-action="toggle-test"]')[0].addEventListener('click', () => handleToggleTest(id, u.is_test_user, u.email));
      $$('[data-action="reset-password"]')[0].addEventListener('click', () => handleResetPassword(id, u.email));
      $$('[data-action="toggle-active"]')[0].addEventListener('click', () => handleToggleActive(id, u.is_active, u.email));
      $$('[data-action="delete-dsgvo"]')[0].addEventListener('click', () => handleDeleteDsgvo(id, u.email));
      $$('[data-action="zusatz-rk-an"]')[0].addEventListener('click', () => handleZusatzRk(id, true));
      $$('[data-action="zusatz-rk-aus"]')[0].addEventListener('click', () => handleZusatzRk(id, false));
      $$('[data-action="zusatz-gp-an"]')[0].addEventListener('click', () => handleZusatzGp(id, true));   /* v3540 */
      $$('[data-action="zusatz-gp-aus"]')[0].addEventListener('click', () => handleZusatzGp(id, false));
      $$('[data-action="zusatz-ep-an"]')[0].addEventListener('click', () => handleZusatzEp(id, true));
      $$('[data-action="zusatz-ep-aus"]')[0].addEventListener('click', () => handleZusatzEp(id, false));
      $$('[data-action="zusatz-flow-an"]')[0].addEventListener('click', () => handleZusatzFlow(id, true));   /* v3289 */
      $$('[data-action="zusatz-flow-aus"]')[0].addEventListener('click', () => handleZusatzFlow(id, false));
      ladeZusatzRk(id);

    } catch (err) {
      $('#user-detail-content').innerHTML = `<div class="error-msg">${escapeHtml(err.message || 'Laden fehlgeschlagen')}</div>`;
    }
  }

  async function handleChangePlan(id) {
    const plan_id = $('#action-plan').value;
    const interval = $('#action-interval').value;
    const reason = prompt('Grund für Plan-Wechsel (optional):') || '';
    try {
      await API.changePlan(id, plan_id, interval, reason);
      toast(`✓ Plan auf ${plan_id} (${interval}) gesetzt`, 'success');
      showUserDetail(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  /* v3274 · Berichte-Kontingent je Nutzer */
  const KONT_ARTEN = [['mpi', 'Stufe 1'], ['mpi_plus', 'Stufe 2'], ['wev', 'Stufe 3']];
  function kontZeigen(s) {
    const el = $('#kont-stand'); if (!el || !s || !s.arten) return;
    el.innerHTML = KONT_ARTEN.map(([a, n]) => {
      const x = s.arten[a] || {};
      const inp = $('#kont-' + a); if (inp) inp.value = x.bank || 0;
      return '<div><b>' + n + ':</b> Monat ' + (x.used || 0) + ' / ' + (x.limit || 0) + ' verbraucht · Guthaben ' + (x.bank || 0)
        + (x.testphase ? ' · Testphase ' + x.testphase : '') + ' · <b>noch ' + (x.rest || 0) + '</b></div>';
    }).join('') + '<div style="color:var(--text-muted)">Plan ' + (s.plan || '?') + ' · neuer Monat ab ' + (s.period_reset_at || '?') + '</div>';
  }
  async function ladeKont(id) {
    try { kontZeigen(await API.getKontingent(id)); }
    catch (err) { const el = $('#kont-stand'); if (el) el.textContent = 'Fehler: ' + (err.message || 'unbekannt'); }
  }
  async function handleKontSetzen(id) {
    const werte = {};
    for (const [a] of KONT_ARTEN) {
      const v = ($('#kont-' + a) || {}).value;
      if (v === '' || v == null) continue;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0 || n > 1000) { toast('Bitte ganze Zahl von 0 bis 1000', 'error'); return; }
      werte[a] = n;
    }
    try {
      const r = await API.setKontingent(id, werte);
      kontZeigen(r.status);
      toast('✓ Guthaben gesetzt', 'success');
    } catch (err) { toast('Fehler: ' + (err.message || 'unbekannt'), 'error'); }
  }

  async function handleGrantCredits(id) {
    const amount = parseInt($('#action-credits').value, 10);
    if (!amount || amount < 1) { toast('Bitte Anzahl eingeben', 'error'); return; }
    const reason = prompt(`${amount} Credits gutschreiben. Grund (optional):`) || '';
    try {
      const r = await API.grantCredits(id, amount, reason);
      toast(`✓ ${r.granted} Credits gutgeschrieben. Bonus jetzt: ${r.balance?.bonus_credits || '?'}`, 'success');
      showUserDetail(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  /* v2977 · Zusatz Schnittstelle Rechenkerne */
  async function ladeZusatzRk(id) {
    const el = $('#zusatz-rk-stand');
    try {
      const r = await API.getZusaetze(id);
      const z = r.rechenkerne, m = r.monat || {};
      const ep = r.entwicklungspartner, epEl = $('#zusatz-ep-stand');
      if (epEl) epEl.innerHTML = (ep && ep.aktiv ? '<span class="pill pill-active">Freigeschaltet</span>' : '<span class="pill pill-plan">Nicht freigeschaltet</span>')
        + (ep && ep.updated_at ? ' <span style="color:var(--text-muted)">geändert ' + fmtDate(ep.updated_at) + (ep.geaendert_von ? ' von ' + escapeHtml(ep.geaendert_von) : '') + '</span>' : '');
      flowZeigen(r.flow, r.flow_linien);   /* v3289 */
      const gp = r.gutachterpartner, gpEl = $('#zusatz-gp-stand');   /* v3540 */
      if (gpEl) gpEl.innerHTML = (gp && gp.aktiv === false ? '<span class="pill pill-plan">Für dieses Konto gesperrt</span>' : '<span class="pill pill-active">Frei' + (gp ? '' : ' (Standard)') + '</span>')
        + (gp && gp.updated_at ? ' <span style="color:var(--text-muted)">geändert ' + fmtDate(gp.updated_at) + (gp.geaendert_von ? ' von ' + escapeHtml(gp.geaendert_von) : '') + '</span>' : '');
      const kg = (v) => (v == null ? 'ohne Grenze' : v);
      if (z) {
        if (z.kontingent_rnd != null) $('#zusatz-rk-rnd').value = z.kontingent_rnd;
        if (z.kontingent_vw != null) $('#zusatz-rk-vw').value = z.kontingent_vw;
      }
      el.innerHTML = (z && z.aktiv
          ? '<span class="pill pill-active">Freigeschaltet</span>'
          : '<span class="pill pill-plan">Nicht freigeschaltet</span>')
        + '<br>Diesen Monat: RND ' + ((m.rnd && m.rnd.n_ok) || 0) + ' / ' + kg(z && z.kontingent_rnd)
        + ' · Verkehrswert ' + ((m.verkehrswert && m.verkehrswert.n_ok) || 0) + ' / ' + kg(z && z.kontingent_vw)
        + (z && z.updated_at ? '<br><span style="color:var(--text-muted)">geändert ' + fmtDate(z.updated_at)
          + (z.geaendert_von ? ' von ' + escapeHtml(z.geaendert_von) : '') + '</span>' : '');
    } catch (err) {
      el.textContent = 'Stand nicht lesbar: ' + (err.message || 'unbekannt');
    }
  }

  /* v3289 · Zusatz DealPilot Flow: Linien je Konto, daneben die wirksamen (Plan + Zusatz) */
  const FLOW_NAMEN = { makler: 'Makler', privat: 'Privat', investor: 'Investor' };
  function flowZeigen(z, h) {
    const el = $('#zusatz-flow-stand');
    if (!el) return;
    const zl = (z && Array.isArray(z.linien)) ? z.linien : [];
    ['makler', 'privat', 'investor'].forEach((l) => { const c = $('#zusatz-flow-' + l); if (c) c.checked = zl.indexOf(l) >= 0; });
    const nennen = (l) => (l && l.length ? l.map((x) => FLOW_NAMEN[x] || x).join(', ') : '–');
    el.innerHTML = (z && z.aktiv ? '<span class="pill pill-active">Zusatz aktiv</span>' : '<span class="pill pill-plan">Zusatz nicht aktiv</span>')
      + '<br>Wirksam: <b>' + escapeHtml(nennen(h && h.linien)) + '</b>'
      + ' · aus dem Plan' + (h && h.plan_id ? ' (' + escapeHtml(h.plan_id) + ')' : '') + ': ' + escapeHtml(nennen(h && h.plan))
      + ' · aus dem Zusatz: ' + escapeHtml(nennen(h && h.zusatz))
      + (h && h.abgewaehlt && h.abgewaehlt.length ? ' · vom Kunden abgewählt: ' + escapeHtml(nennen(h.abgewaehlt)) : '')   /* v6180 */
      + (h && h.testphase ? ' · <span style="color:var(--text-muted)">Testphase</span>' : '')
      + (z && z.updated_at ? '<br><span style="color:var(--text-muted)">geändert ' + fmtDate(z.updated_at)
        + (z.geaendert_von ? ' von ' + escapeHtml(z.geaendert_von) : '') + '</span>' : '');
  }
  async function handleZusatzFlow(id, aktiv) {
    const linien = ['makler', 'privat', 'investor'].filter((l) => { const c = $('#zusatz-flow-' + l); return c && c.checked; });
    if (aktiv && !linien.length) { toast('Bitte mindestens eine Linie wählen', 'error'); return; }
    try {
      await API.setZusatzFlow(id, { aktiv: aktiv, linien: linien });
      toast(aktiv ? '✓ Flow-Linien gespeichert' : '✓ Flow-Zusatz abgeschaltet', 'success');
      ladeZusatzRk(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  /* v3540 · Zusatz Gutachterpartner */
  async function handleZusatzGp(id, aktiv) {
    try {
      await API.setZusatzGutachter(id, aktiv);
      toast(aktiv ? '✓ Gutachterpartner freigeschaltet' : '✓ Gutachterpartner abgeschaltet', 'success');
      ladeZusatzRk(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  /* v3097 · Zusatz Entwicklungspartner */
  async function handleZusatzEp(id, aktiv) {
    try {
      await API.setZusatzPartner(id, aktiv);
      toast(aktiv ? '✓ Backlog-User freigeschaltet' : '✓ Backlog-User abgeschaltet', 'success');
      ladeZusatzRk(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  async function handleZusatzRk(id, aktiv) {
    try {
      await API.setZusatzRechenkerne(id, {
        aktiv: aktiv,
        kontingent_rnd: $('#zusatz-rk-rnd').value,
        kontingent_vw: $('#zusatz-rk-vw').value
      });
      toast(aktiv ? '✓ Schnittstelle freigeschaltet' : '✓ Schnittstelle abgeschaltet', 'success');
      ladeZusatzRk(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  async function handleToggleTest(id, isTestUser, email) {
    const action = isTestUser ? 'aus Test-Status entfernen' : 'als Test-User markieren';
    if (!confirm(`${email} ${action}?\n\n${isTestUser
        ? 'User wird wieder zu MRR/Wachstum gezählt.'
        : 'User wird AUS MRR/Wachstum/Charts ausgeblendet (für Beta-Tester, etc.).'}`)) return;
    const reason = prompt('Grund (optional, z.B. "Beta-Tester"):') || '';
    try {
      const r = await API.toggleTestUser(id, reason);
      toast(`✓ ${r.is_test_user ? 'als Test-User markiert' : 'Test-Flag entfernt'}`, 'success');
      showUserDetail(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  async function handleResetPassword(id, email) {
    if (!confirm(`Wirklich neues Passwort für ${email} generieren?\n\nDas alte Passwort wird ungültig — der User kann sich nicht mehr einloggen, bis du ihm das neue mitteilst.`)) return;
    const reason = prompt('Grund (optional):') || '';
    try {
      const r = await API.resetPassword(id, reason);
      $('#reveal-title').textContent = '🔐 Neues Passwort';
      $('#reveal-message').textContent = r.warning || 'Dieses Passwort wird nur einmal angezeigt. Notiere es jetzt und sende es sicher an den User.';
      $('#reveal-value').textContent = r.new_password;
      $('#modal-reveal').style.display = 'flex';
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  async function handleToggleActive(id, isActive, email) {
    const action = isActive ? 'sperren' : 'entsperren';
    if (!confirm(`Konto ${email} wirklich ${action}?`)) return;
    const reason = prompt('Grund (optional):') || '';
    try {
      const r = await API.toggleActive(id, reason);
      toast(`✓ Konto ist jetzt ${r.is_active ? 'AKTIV' : 'GESPERRT'}`, 'success');
      showUserDetail(id);
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  async function handleDeleteDsgvo(id, email) {
    const confirm_email = prompt(`⚠ DSGVO-LÖSCHUNG IST UNWIDERRUFLICH!\n\nDaten von ${email} werden anonymisiert.\n\nZum Bestätigen gib die Email ein:`);
    if (!confirm_email) return;
    if (confirm_email !== email) {
      toast('Email stimmt nicht überein', 'error');
      return;
    }
    const reason = prompt('Grund (z.B. "Auf User-Anfrage"):') || '';
    if (!confirm(`Letzte Bestätigung — wirklich löschen?\n\nUser: ${email}\nGrund: ${reason || '(kein Grund angegeben)'}`)) return;
    try {
      await API.deleteUser(id, confirm_email, reason);
      toast(`✓ User ${email} DSGVO-gelöscht`, 'success');
      switchView('users');
    } catch (err) {
      toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
    }
  }

  // ── User anlegen (V197: mit is_test_user-Checkbox) ───────
  function openCreateUser() {
    $('#cu-email').value = '';
    $('#cu-name').value = '';
    $('#cu-plan').value = 'free';
    if ($('#cu-is-test')) $('#cu-is-test').checked = false;
    $('#cu-error').style.display = 'none';
    updatePlanDropdowns();
    $('#modal-create-user').style.display = 'flex';
    setTimeout(() => $('#cu-email').focus(), 100);
  }

  async function submitCreateUser(e) {
    e.preventDefault();
    const email = $('#cu-email').value.trim();
    const name = $('#cu-name').value.trim();
    const plan_id = $('#cu-plan').value;
    const is_test_user = $('#cu-is-test') ? $('#cu-is-test').checked : false;
    $('#cu-error').style.display = 'none';
    try {
      const r = await API.createUser(email, name, plan_id, is_test_user);
      $('#modal-create-user').style.display = 'none';
      $('#reveal-title').textContent = '✓ User angelegt';
      $('#reveal-message').textContent = `Initial-Passwort für ${r.user.email} ${r.user.is_test_user ? '(🧪 Test-User)' : ''} — wird nur einmal angezeigt:`;
      $('#reveal-value').textContent = r.temp_password;
      $('#modal-reveal').style.display = 'flex';
      loadUsers();
      loadDashboard();
    } catch (err) {
      $('#cu-error').textContent = err.data?.message || err.data?.error || err.message;
      $('#cu-error').style.display = 'block';
    }
  }

  function updatePlanDropdowns() {
    const plans = window._plans || [];
    if (!plans.length) return;
    const sel = $('#cu-plan');
    if (!sel) return;
    sel.innerHTML = '<option value="free">Free</option>' + plans.map(p =>
      `<option value="${p.id}">${escapeHtml(p.name)} – ${fmtMoney(p.price_monthly_cents)}/Monat</option>`
    ).join('');

    const filterSel = $('#filter-plan');
    if (filterSel) {
      filterSel.innerHTML = '<option value="">Alle Pläne</option>'
        + '<option value="free">Free</option>'
        + plans.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
    }
  }

  // ── Audit-Log ──────────────────────────────────────────
  async function loadAudit() {
    const filter = $('#audit-filter').value.trim();
    const tbody = $('#audit-list');
    tbody.innerHTML = '<tr><td colspan="6">Lädt…</td></tr>';
    try {
      const r = await API.auditLog(filter);
      if (!r.entries || r.entries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="color:var(--text-muted)">Keine Einträge</td></tr>';
        return;
      }
      tbody.innerHTML = r.entries.map(a => {
        let meta = '';
        try {
          if (a.meta) {
            const m = typeof a.meta === 'string' ? JSON.parse(a.meta) : a.meta;
            meta = Object.entries(m).map(([k, v]) => `${k}: ${v}`).join(', ');
          }
        } catch {}
        return `
          <tr>
            <td>${fmtDate(a.created_at)}</td>
            <td>${escapeHtml(a.admin_email || '–')}</td>
            <td><code>${escapeHtml(a.action)}</code></td>
            <td>${a.target_user_email ? `<a href="#" class="row-link" data-user-id="${a.target_user_id}">${escapeHtml(a.target_user_email)}</a>` : '<span style="color:var(--text-light)">–</span>'}</td>
            <td style="font-size:0.85em;color:var(--text-muted)">${escapeHtml(a.ip || '–')}</td>
            <td style="font-size:0.85em;color:var(--text-muted)">${escapeHtml(meta)}</td>
          </tr>
        `;
      }).join('');

      $$('.row-link[data-user-id]').forEach(a => {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          showUserDetail(a.dataset.userId);
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="error-msg">${escapeHtml(err.message || 'Fehler')}</div></td></tr>`;
    }
  }

  // ── Boot ────────────────────────────────────────────────
  async function boot() {
    if (Auth.isLoggedIn()) {
      try {
        const r = await API.me();
        mountApp(r.admin);
      } catch {
        Auth.logout();
      }
    }
  }
  boot();

  // v798-row-delete: generischer Loeschen-Handler fuer Admin-Tabellen-Zeilen
  var _DPX_DEL = {
    feedback: { label: 'Diesen Zufriedenheits-Eintrag endg\u00fcltig l\u00f6schen?', fn: function (id) { return API.deleteFeedback(id); } },
    ticket:   { label: 'Dieses Support-Ticket endg\u00fcltig l\u00f6schen (inkl. Nachrichten)?', fn: function (id) { return API.deleteSupportTicket(id); } },
    invoice:  { label: 'Diese Rechnung endg\u00fcltig l\u00f6schen?', fn: function (id) { return API.deleteInvoice(id); } }
  };
  window._dpxRowDel = function (btn) {
    if (!btn) return;
    var kind = btn.getAttribute('data-del-kind');
    var id = btn.getAttribute('data-del-id');
    var cfg = _DPX_DEL[kind];
    if (!cfg || !id) return;
    if (!window.confirm(cfg.label)) return;
    btn.disabled = true;
    cfg.fn(id).then(function () {
      if (typeof toast === 'function') toast('\u2713 Gel\u00f6scht', 'success');
      var tr = btn.closest('tr');
      if (tr && tr.parentNode) tr.parentNode.removeChild(tr);
    }).catch(function (err) {
      btn.disabled = false;
      if (typeof toast === 'function') toast('Fehler: ' + (err.message || 'unbekannt'), 'error');
      else alert('Fehler: ' + (err.message || 'unbekannt'));
    });
  };

})();
