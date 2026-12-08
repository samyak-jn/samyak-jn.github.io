// Release gate and trust ledger demo. Hashes and signatures use Web Crypto; figures are simulated.
/* CORE-START */
const enc = new TextEncoder();
const ZERO = '0'.repeat(64);

function canon(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
}
async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function b64(buf) { let s = ''; new Uint8Array(buf).forEach(x => s += String.fromCharCode(x)); return btoa(s); }
function unb64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function makeKey() { return crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); }
async function signHex(priv, hex) { return b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, enc.encode(hex))); }
function verifySig(pub, hex, sig) { return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unb64(sig), enc.encode(hex)); }

function measurementOf(p) { return sha256hex(canon({ config: p.config, metrics: p.metrics, policy: p.policy })); }
function bodyOf(e) { return { seq: e.seq, type: e.type, version: e.version, parent: e.parent, payload: e.payload, ts: e.ts }; }

async function buildEntry(prev, type, version, payload, ts, priv) {
  const e = { seq: prev ? prev.seq + 1 : 0, type, version, parent: prev ? prev.hash : ZERO, payload: JSON.parse(JSON.stringify(payload)), ts };
  e.payload.measurement = await measurementOf(e.payload);
  e.hash = await sha256hex(canon(bodyOf(e)));
  e.sig = await signHex(priv, e.hash);
  return e;
}

async function verifyLedger(ledger, pub) {
  const res = [];
  let broken = -1;
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    const calc = await sha256hex(canon(bodyOf(e)));
    const measOk = (await measurementOf(e.payload)) === e.payload.measurement;
    const hashOk = calc === e.hash && measOk;
    const linkOk = i === 0 ? e.parent === ZERO : e.parent === ledger[i - 1].hash;
    let sigOk = false;
    try { sigOk = await verifySig(pub, e.hash, e.sig); } catch (_) { sigOk = false; }
    res.push({ hashOk, linkOk, sigOk, calc });
    if (broken < 0 && !(hashOk && linkOk && sigOk)) broken = i;
  }
  return { res, broken, ok: broken < 0 };
}

function evalGate(base, cand, r) {
  const tp = (cand.metrics.throughput / base.metrics.throughput - 1) * 100;
  const tt = (cand.metrics.ttft / base.metrics.ttft - 1) * 100;
  const q = cand.metrics.quality - base.metrics.quality;
  const polOk = cand.policy.cacheScope === 'per-tenant' && cand.policy.retention === 'zero retention enforced';
  const rules = [
    { id: 'tp', label: 'Throughput gain', value: tp, text: sgn(tp) + '%', need: 'At least +' + r.minGain.toFixed(1) + '%', pass: tp >= r.minGain },
    { id: 'q', label: 'Quality change', value: q, text: sgn(q) + ' pp', need: 'No worse than −' + r.maxQDrop.toFixed(1) + ' pp', pass: q >= -r.maxQDrop - 1e-9 },
    { id: 'tt', label: 'First token', value: tt, text: sgn(tt) + '%', need: 'No more than +' + r.maxTtft + '% slower', pass: tt <= r.maxTtft },
    { id: 'pol', label: 'Data policy', value: 0, text: cand.policy.cacheScope + ', ' + cand.policy.retention,
      need: r.requirePolicy ? 'Per-tenant caches and zero retention' : 'Check switched off', pass: r.requirePolicy ? polOk : true }
  ];
  return { rules, pass: rules.every(x => x.pass), deltas: { tp, tt, q } };
}
function sgn(n, d) { d = d === undefined ? 1 : d; return (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(d); }
/* CORE-END */

/* ---------- state ---------- */
const S = {
  ledger: [], cands: [], sel: null, pin: 'v13', priv: null, pub: null, fp: '', verify: null,
  tampered: false, backup: null, nextCand: 4, gateMsg: '',
  rules: { minGain: 5, maxQDrop: 0.5, maxTtft: 5, requirePolicy: true }
};
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const short = h => h.slice(0, 8) + '…' + h.slice(-4);
const serving = () => S.ledger[S.ledger.length - 1];
const fmtTs = ts => ts.slice(0, 16).replace('T', ' ') + ' UTC';
const mk = (ok, label) => `<span class="mk ${ok ? 'ok' : 'bad'}"><span aria-hidden="true">${ok ? '✓' : '✕'}</span> ${esc(label)}</span>`;

const POLICY_OK = { cacheScope: 'per-tenant', retention: 'zero retention enforced' };

function seedPayloads() {
  return [
    { v: 'v12', type: 'genesis', ts: '2026-11-10T09:14:00Z', config: { description: 'Baseline engine build', params: { batchWindow: 16, kvCache: 'static' } }, metrics: { throughput: 371, ttft: 402, quality: 70.6 } },
    { v: 'v13', type: 'release', ts: '2026-11-19T16:02:00Z', config: { description: 'Continuous batching with a tuned window', params: { batchWindow: 32, kvCache: 'static' } }, metrics: { throughput: 389, ttft: 391, quality: 71.0 } },
    { v: 'v14', type: 'release', ts: '2026-11-28T11:37:00Z', config: { description: 'Fused attention kernels', params: { batchWindow: 32, kernels: 'fused-attn' } }, metrics: { throughput: 412, ttft: 380, quality: 71.4 } }
  ];
}
function seedCands() {
  return [
    { id: 'c1', title: 'Paged KV cache with a wider batch window', note: 'Tuning agent run 218. Less memory wasted per request.', params: { kvCache: 'paged', batchWindow: 48 }, metrics: { throughput: 450, ttft: 372, quality: 71.3 }, policy: { ...POLICY_OK } },
    { id: 'c2', title: 'Aggressive speculative decoding', note: 'Tuning agent run 219. Big speed gain; the draft model is accepted more often.', params: { speculative: 'aggressive', draftTokens: 8 }, metrics: { throughput: 503, ttft: 351, quality: 69.4 }, policy: { ...POLICY_OK } },
    { id: 'c3', title: 'Cross-request prefix cache sharing', note: 'Tuning agent run 220. Reuses cached prefixes across every request.', params: { prefixCache: 'global' }, metrics: { throughput: 468, ttft: 340, quality: 71.4 }, policy: { cacheScope: 'shared across tenants', retention: 'zero retention enforced' } }
  ];
}

/* ---------- rendering ---------- */
function renderStrip() {
  const cur = serving();
  const v = S.verify;
  const chain = !v ? ['Checking', '', ''] : v.ok
    ? ['<span class="up">✓ Verified</span>', '', S.ledger.length + ' of ' + S.ledger.length + ' entries']
    : ['<span class="down">✕ Broken</span>', '', 'First failure at entry ' + S.ledger[v.broken].seq];
  $('#strip').innerHTML = `
    <div class="cell"><span class="k">Serving now</span><span class="v">${esc(cur.version)}</span><span class="s">${cur.payload.metrics.throughput} tok/s, ${cur.payload.metrics.ttft} ms, ${cur.payload.metrics.quality.toFixed(1)}% quality</span></div>
    <div class="cell"><span class="k">Ledger entries</span><span class="v">${S.ledger.length}</span><span class="s">Last change ${esc(fmtTs(cur.ts))}</span></div>
    <div class="cell"><span class="k">Chain</span><span class="v">${chain[0]}</span><span class="s">${esc(chain[2])}</span></div>
    <div class="cell"><span class="k">Signing key</span><span class="v small">${esc(S.fp || '…')}</span><span class="s">ECDSA P-256, made this session</span></div>`;
}

function dcell(value, unit, d, delta, goodUp) {
  const cls = Math.abs(delta) < 0.05 ? 'flat' : ((delta > 0) === goodUp ? 'up' : 'down');
  return `<td class="num"><span class="val">${value}${unit}</span><span class="dl ${cls}">${sgn(delta, d)}${d === 1 && unit === ' ms' ? '%' : (unit === '%' ? ' pp' : '%')}</span></td>`;
}

function renderCands() {
  const base = serving().payload;
  const body = $('#cands');
  if (!S.cands.length) { body.innerHTML = '<tr><td colspan="5" class="note">No candidates waiting. Propose one.</td></tr>'; return; }
  body.innerHTML = S.cands.map(c => {
    const g = evalGate(base, c, S.rules);
    const fail = g.rules.find(r => !r.pass);
    const sel = c.id === S.sel;
    return `<tr class="${sel ? 'sel' : ''}">
      <td><button class="linkbtn" type="button" data-act="select" data-id="${esc(c.id)}" aria-pressed="${sel}">${esc(c.id)}: ${esc(c.title)}</button><div class="note">${esc(c.note)}</div></td>
      <td class="num" data-label="Throughput"><span class="val">${c.metrics.throughput} tok/s</span><span class="dl ${Math.abs(g.deltas.tp) < 0.05 ? 'flat' : g.deltas.tp > 0 ? 'up' : 'down'}">${sgn(g.deltas.tp)}%</span></td>
      <td class="num" data-label="First token"><span class="val">${c.metrics.ttft} ms</span><span class="dl ${Math.abs(g.deltas.tt) < 0.05 ? 'flat' : g.deltas.tt < 0 ? 'up' : 'down'}">${sgn(g.deltas.tt)}%</span></td>
      <td class="num" data-label="Quality"><span class="val">${c.metrics.quality.toFixed(1)}%</span><span class="dl ${Math.abs(g.deltas.q) < 0.05 ? 'flat' : g.deltas.q > 0 ? 'up' : 'down'}">${sgn(g.deltas.q)} pp</span></td>
      <td class="gate">${g.pass ? mk(true, 'Pass') : mk(false, 'Blocked') + '<small>' + esc(fail.label) + '</small>'}</td>
    </tr>`;
  }).join('');
}

function renderGate() {
  $('#o-gain').textContent = '+' + S.rules.minGain.toFixed(1) + '%';
  $('#o-q').textContent = '−' + S.rules.maxQDrop.toFixed(1) + ' pp';
  $('#o-tt').textContent = '+' + S.rules.maxTtft + '%';
  const out = $('#gate-out');
  const c = S.cands.find(x => x.id === S.sel);
  if (!c) { out.innerHTML = `<p class="hint">${esc(S.gateMsg || 'Pick a candidate to run the gate.')}</p>`; return; }
  const cur = serving();
  const g = evalGate(cur.payload, c, S.rules);
  const chainOk = S.verify && S.verify.ok;
  const next = nextVersion();
  out.innerHTML = `
    <p class="verdict">${esc(c.id)} against ${esc(cur.version)}: ${g.pass ? 'clear to ship' : 'blocked'}</p>
    <ul class="checks">${g.rules.map(r => `
      <li>${mk(r.pass, r.pass ? 'Pass' : 'Fail')}
        <span><span class="what">${esc(r.label)}</span> <span class="rg-num">${esc(r.text)}</span></span>
        <span class="need">Needs ${esc(r.need.charAt(0).toLowerCase() + r.need.slice(1))}</span></li>`).join('')}</ul>
    <div class="row"><button class="btn btn--ink" type="button" data-act="promote" ${g.pass && chainOk ? '' : 'disabled'}>Sign and publish ${esc(next)}</button></div>
    <p class="msg">${g.pass
      ? (chainOk ? 'Publishing signs the change and appends it to the ledger.' : '<span class="bad">Publishing is blocked because the ledger fails verification. Undo the alteration first.</span>')
      : '<span class="bad">This change cannot ship until every rule passes.</span>'}${S.gateMsg ? ' ' + esc(S.gateMsg) : ''}</p>`;
}

function renderLedger() {
  const v = S.verify;
  const banner = $('#banner');
  if (!v) { banner.className = 'banner'; banner.innerHTML = '<strong>Checking</strong>'; }
  else if (v.ok) { banner.className = 'banner'; banner.innerHTML = '<strong><span aria-hidden="true">✓</span> Verified</strong> All ' + S.ledger.length + ' entries have a matching hash, a correct link to the entry before, and a valid signature.'; }
  else {
    const e = S.ledger[v.broken], r = v.res[v.broken];
    banner.className = 'banner bad';
    banner.innerHTML = '<strong><span aria-hidden="true">✕</span> Broken</strong> Entry ' + e.seq + ' (' + esc(e.version) + ') was changed after it was signed. Recorded hash ' + esc(short(e.hash)) + ', recomputed ' + esc(short(r.calc)) + '. Every later entry is untrusted.';
  }
  const items = S.ledger.map((e, i) => {
    const r = v ? v.res[i] : null;
    const state = !v || v.ok ? '' : (i === v.broken ? 'broken' : (i > v.broken ? 'untrusted' : ''));
    const canRoll = e.type !== 'rollback' && e.version !== serving().version;
    return `<li class="entry ${state}">
      <div class="seq">${String(e.seq).padStart(2, '0')}</div>
      <div>
        <div class="e-head"><span class="ver">${esc(e.version)}</span><span class="mk plain">${esc(e.type)}</span>${state === 'untrusted' ? '<span class="mk bad">Untrusted</span>' : ''}<time>${esc(fmtTs(e.ts))}</time></div>
        <dl class="hashes"><dt>Measurement</dt><dd>${esc(short(e.payload.measurement))}</dd><dt>Entry hash</dt><dd>${esc(short(e.hash))}</dd><dt>Parent</dt><dd>${esc(i === 0 ? 'none, first entry' : short(e.parent))}</dd></dl>
        <div class="verif">${r ? mk(r.hashOk, 'Hash') + mk(r.linkOk, 'Link') + mk(r.sigOk, 'Signature') : ''}</div>
        ${canRoll ? `<div class="row"><button class="btn" type="button" data-act="rollback" data-seq="${e.seq}">Roll back to ${esc(e.version)}</button></div>` : ''}
        <details><summary>Payload</summary><pre>${esc(JSON.stringify(e.payload, null, 2))}</pre></details>
      </div></li>`;
  });
  $('#ledger').innerHTML = items.reverse().join('');
  $('#btn-tamper').textContent = S.tampered ? 'Undo alteration' : 'Alter v13';
}

function renderCustomer() {
  const versions = [...new Set(S.ledger.filter(e => e.type !== 'rollback').map(e => e.version))];
  $('#pin').innerHTML = versions.map(x => `<option value="${esc(x)}" ${x === S.pin ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const pinned = [...S.ledger].reverse().find(e => e.version === S.pin && e.type !== 'rollback');
  const cur = serving();
  const out = $('#cust-out');
  if (!pinned) { out.innerHTML = ''; return; }
  if (pinned.version === cur.version) {
    out.innerHTML = `<p class="msg">${mk(true, 'Up to date')} The engine serving your traffic is the version you approved. Measurement <span class="mono">${esc(short(cur.payload.measurement))}</span>.</p>`;
    return;
  }
  const a = pinned.payload, b = cur.payload;
  const tp = (b.metrics.throughput / a.metrics.throughput - 1) * 100;
  const tt = (b.metrics.ttft / a.metrics.ttft - 1) * 100;
  const q = b.metrics.quality - a.metrics.quality;
  const polChanged = a.policy.cacheScope !== b.policy.cacheScope || a.policy.retention !== b.policy.retention;
  out.innerHTML = `
    <p class="verdict">${esc(pinned.version)} to ${esc(cur.version)}: ${polChanged ? 'your data policy changed' : 'policy unchanged'}</p>
    <p class="msg msg--tight">${polChanged ? 'Review before you accept.' : 'Check the numbers below, then accept.'}</p>
    <ul class="diff">
      <li><span>Throughput</span><span>${sgn(tp)}%</span></li>
      <li><span>First token</span><span>${sgn(tt)}%</span></li>
      <li><span>Quality</span><span>${sgn(q)} pp</span></li>
      <li><span>Cache scope</span><span>${esc(b.policy.cacheScope)}</span></li>
      <li><span>Retention</span><span>${esc(b.policy.retention)}</span></li>
      <li><span>Measurement</span><span>${esc(short(a.measurement))} to ${esc(short(b.measurement))}</span></li>
    </ul>
    <button class="btn btn--ink" type="button" data-act="accept">Accept ${esc(cur.version)}</button>`;
}

function renderAll() { renderStrip(); renderCands(); renderGate(); renderLedger(); renderCustomer(); }

/* ---------- actions ---------- */
function nextVersion() {
  const n = Math.max(...S.ledger.filter(e => e.type !== 'rollback').map(e => parseInt(e.version.slice(1), 10)));
  return 'v' + (n + 1);
}
async function runVerify() {
  S.verify = await verifyLedger(S.ledger, S.pub);
  renderAll();
}
async function promote() {
  const c = S.cands.find(x => x.id === S.sel);
  if (!c || !(S.verify && S.verify.ok)) return;
  const g = evalGate(serving().payload, c, S.rules);
  if (!g.pass) return;
  const version = nextVersion();
  const payload = {
    config: { description: c.title, params: c.params },
    metrics: c.metrics, policy: c.policy,
    gate: { passed: g.rules.map(r => ({ rule: r.label, result: r.text, pass: r.pass })), thresholds: { ...S.rules } },
    rollout: 'staged 5%, 25%, 100%'
  };
  const e = await buildEntry(serving(), 'release', version, payload, new Date().toISOString().slice(0, 19) + 'Z', S.priv);
  S.ledger.push(e);
  S.cands = S.cands.filter(x => x.id !== c.id);
  S.sel = S.cands.length ? S.cands[0].id : null;
  S.gateMsg = c.id + ' shipped as ' + version + '.';
  await runVerify();
}
async function rollback(seq) {
  const target = S.ledger.find(e => e.seq === seq);
  if (!target) return;
  const from = serving().version;
  const payload = {
    config: target.payload.config, metrics: target.payload.metrics, policy: target.payload.policy,
    reason: 'Rolled back from ' + from + ' to ' + target.version
  };
  const e = await buildEntry(serving(), 'rollback', target.version, payload, new Date().toISOString().slice(0, 19) + 'Z', S.priv);
  S.ledger.push(e);
  await runVerify();
}
function propose() {
  const base = serving().payload.metrics;
  const templates = [
    ['Chunked prefill with a smaller chunk size', { prefill: 'chunked', chunk: 512 }],
    ['Quantized KV cache at 8 bits', { kvCache: 'int8' }],
    ['Scheduler that favors short prompts', { scheduler: 'shortest-first' }],
    ['Larger draft model for speculative decoding', { speculative: 'draft-large' }],
    ['Warm pool of pre-loaded adapters', { adapters: 'warm-pool' }]
  ];
  const t = templates[(S.nextCand - 4) % templates.length];
  const r = (lo, hi) => lo + Math.random() * (hi - lo);
  const shared = Math.random() < 0.2;
  const c = {
    id: 'c' + S.nextCand, title: t[0], note: 'Tuning agent run ' + (217 + S.nextCand) + '. Generated for this demo.', params: t[1],
    metrics: { throughput: Math.round(base.throughput * (1 + r(-0.02, 0.26))), ttft: Math.round(base.ttft * (1 + r(-0.09, 0.1))), quality: Math.round((base.quality + r(-2.4, 0.3)) * 10) / 10 },
    policy: shared ? { cacheScope: 'shared across tenants', retention: 'zero retention enforced' } : { ...POLICY_OK }
  };
  S.nextCand++;
  S.cands.push(c);
  S.sel = c.id;
  S.gateMsg = '';
  renderAll();
}
async function toggleTamper() {
  const e = S.ledger[1];
  if (!S.tampered) {
    S.backup = JSON.stringify(e);
    e.payload.metrics.quality = Math.round((e.payload.metrics.quality + 1.5) * 10) / 10;
    S.tampered = true;
  } else {
    S.ledger[1] = JSON.parse(S.backup);
    S.tampered = false;
  }
  await runVerify();
}
async function copyLedger() {
  const btn = $('#btn-copy');
  const jwk = await crypto.subtle.exportKey('jwk', S.pub);
  const text = JSON.stringify({ publicKey: jwk, ledger: S.ledger }, null, 2);
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
  catch (_) { btn.textContent = 'Copy blocked here'; }
  setTimeout(() => { btn.textContent = 'Copy ledger JSON'; }, 2000);
}

/* ---------- wiring ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'select') { S.sel = b.dataset.id; S.gateMsg = ''; renderAll(); }
  else if (act === 'promote') promote();
  else if (act === 'rollback') rollback(parseInt(b.dataset.seq, 10));
  else if (act === 'accept') { S.pin = serving().version; renderCustomer(); }
});
$('#btn-propose').addEventListener('click', propose);
$('#btn-verify').addEventListener('click', runVerify);
$('#btn-tamper').addEventListener('click', toggleTamper);
$('#btn-copy').addEventListener('click', copyLedger);
$('#pin').addEventListener('change', e => { S.pin = e.target.value; renderCustomer(); });
function onRule() {
  S.rules.minGain = parseFloat($('#r-gain').value);
  S.rules.maxQDrop = parseFloat($('#r-q').value);
  S.rules.maxTtft = parseFloat($('#r-tt').value);
  S.rules.requirePolicy = $('#r-pol').checked;
  renderCands(); renderGate();
}
['#r-gain', '#r-q', '#r-tt', '#r-pol'].forEach(id => $(id).addEventListener('input', onRule));

/* ---------- start ---------- */
(async function init() {
  S.cands = seedCands();
  S.sel = S.cands[0].id;
  try {
    const kp = await makeKey();
    S.priv = kp.privateKey; S.pub = kp.publicKey;
    const jwk = await crypto.subtle.exportKey('jwk', S.pub);
    const fp = await sha256hex(canon({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y }));
    S.fp = fp.slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
    let prev = null;
    for (const s of seedPayloads()) {
      const e = await buildEntry(prev, s.type, s.v, { config: s.config, metrics: s.metrics, policy: { ...POLICY_OK } }, s.ts, S.priv);
      S.ledger.push(e); prev = e;
    }
    S.verify = await verifyLedger(S.ledger, S.pub);
    renderAll();
  } catch (err) {
    $('#banner').className = 'banner bad';
    $('#banner').innerHTML = '<strong><span aria-hidden="true">✕</span> Unavailable</strong> This browser view does not allow the Web Crypto API, so signing and verification cannot run here. Open the page in a regular browser tab.';
  }
})();
