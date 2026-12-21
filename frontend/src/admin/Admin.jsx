import React, { useEffect, useState } from 'react';
import { supabase } from '../auth/supabase.js';
import './admin.css';

const call = async (fn, args) => { const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data; };
const FIELDS = [['full_name', 'Full name'], ['phone', 'Phone'], ['country_of_residence', 'Country (2 letters)'], ['legal_name', 'Legal name'], ['date_of_birth', 'Date of birth'], ['address_line1', 'Address line 1'], ['address_line2', 'Address line 2'], ['city', 'City'], ['region', 'State'], ['postal_code', 'Postal code']];
const show = v => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const money = (c, n) => `${c} ${Number(n).toLocaleString()}`;
const MENU = [['Dashboard', '📊'], ['Users', '👥'], ['Transactions', '⇆'], ['Withdrawals', '⬆'], ['KYC', '🪪'], ['Card Management', '💳'], ['Bank Accounts', '🏦'], ['Support', '🎧'], ['Activity log', '📜']];

const List = ({ title, rows }) => (
  <details className="ad-card"><summary>{title} ({rows.length})</summary>
    {rows.map((r, i) => <div className="ad-rec" key={r.id || i}>{Object.entries(r).map(([k, v]) => <div key={k}><small>{k.replace(/_/g, ' ')}</small> {show(v)}</div>)}</div>)}
  </details>
);

function Customer({ id, back, run }) {
  const [d, setD] = useState(null);
  const [f, setF] = useState({});
  const [m, setM] = useState({ direction: 'credit', currency: 'NGN', amount: '', reason: '' });
  const load = () => call('admin_get_customer', { p_user: id }).then(x => {
    setD(x);
    const src = { ...x.verification, ...x.profile };
    setF(Object.fromEntries(FIELDS.map(([k]) => [k, src[k] || ''])));
  }).catch(e => alert(e.message));
  useEffect(() => { load(); }, [id]);
  if (!d) return <p>Loading…</p>;
  const status = d.verification?.status;
  const adjust = () => {
    if (!confirm(`${m.direction.toUpperCase()} ${m.currency} ${m.amount} for ${d.login.email}?`)) return;
    run(async () => {
      await call('admin_adjust_balance', { p_user: id, p_currency: m.currency, p_direction: m.direction, p_amount: Number(m.amount), p_reason: m.reason, p_key: crypto.randomUUID() });
      setM({ ...m, amount: '', reason: '' });
      await load();
    }, 'Balance updated');
  };
  const review = decision => {
    const reason = decision === 'approve' ? null : prompt('Reason for the customer');
    if (decision !== 'approve' && !reason) return;
    run(async () => { await call('staff_review_verification', { p_user_id: id, p_decision: decision, p_reason: reason }); await load(); }, 'Verification updated');
  };
  return <>
    <button className="ad-btn alt" onClick={back}>← Back</button>
    <div className="ad-card"><h3>{d.profile?.full_name || d.login.email}</h3>
      <p>{d.login.email}<br />Card added: <b>{d.has_card ? 'Yes' : 'No'}</b><br />Verification: <b>{show(status)}</b><br />Last sign in: {show(d.login.last_sign_in)}</p>
      {status === 'pending' && <><button className="ad-btn" onClick={() => review('approve')}>Approve</button> <button className="ad-btn alt" onClick={() => review('reject')}>Reject</button></>}
    </div>
    <div className="ad-card"><h3>Balance</h3>
      {d.accounts.map(a => <p key={a.id}><b>{money(a.currency, a.balance)}</b></p>)}
      {d.accounts.length === 0 && <p>No balance yet.</p>}
      <select value={m.direction} onChange={e => setM({ ...m, direction: e.target.value })}><option value="credit">Credit (add money)</option><option value="debit">Debit (remove money)</option></select>
      <select value={m.currency} onChange={e => setM({ ...m, currency: e.target.value })}>{['NGN', 'USD', 'GBP'].map(c => <option key={c}>{c}</option>)}</select>
      <input type="number" placeholder="Amount" value={m.amount} onChange={e => setM({ ...m, amount: e.target.value })} />
      <input placeholder="Reason (the customer sees this)" value={m.reason} onChange={e => setM({ ...m, reason: e.target.value })} />
      <button className="ad-btn" disabled={!(m.amount > 0) || m.reason.trim().length < 3} onClick={adjust}>Save</button>
    </div>
    <div className="ad-card"><h3>Edit details</h3>
      {FIELDS.map(([k, l]) => <label key={k}>{l}<input type={k === 'date_of_birth' ? 'date' : 'text'} value={f[k] || ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>)}
      <button className="ad-btn" onClick={() => run(async () => { await call('admin_update_customer', { p_user: id, p: f }); await load(); }, 'Details saved')}>Save details</button>
      <button className="ad-btn alt" onClick={() => run(async () => { const { error } = await supabase.auth.resetPasswordForEmail(d.login.email, { redirectTo: location.origin }); if (error) throw error; }, 'Password reset email requested')}>Send password reset</button>
    </div>
    <List title="Sign-up details" rows={[d.login.signup_details || {}]} />
    <List title="Credits and debits" rows={d.history} />
    <List title="Transfers" rows={d.transfers} />
    <List title="Money received" rows={d.incoming} />
    <List title="Saved recipients" rows={d.beneficiaries} />
    <List title="Support messages" rows={d.support} />
  </>;
}

export default function Admin() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState('Dashboard');
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const load = () => call('admin_overview').then(setD).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  const run = async (job, ok) => { try { await job(); setMsg(ok); await load(); } catch (e) { setMsg(e.message); } };
  const go = (t, id = null) => { setTab(t); setSel(id); setMsg(''); setOpen(false); window.scrollTo(0, 0); };
  const out = async () => { await supabase.auth.signOut(); sessionStorage.removeItem('gb'); location.hash = '#/login'; };
  if (err) return <div className="ad"><p>{err}</p><a href="#/login">Log in</a></div>;
  if (!d) return <div className="ad"><p>Loading…</p></div>;
  const decide = (w, approve) => {
    const note = prompt(approve ? 'Note (pay the customer first; this only debits the balance)' : 'Reason for rejecting');
    if (note === null) return;
    run(() => call('admin_review_withdrawal', { p_id: w.id, p_approve: approve, p_note: note }), 'Withdrawal updated');
  };
  const row = (key, userId, title, line, small) => <button className="ad-card ad-row" key={key} onClick={() => go(tab, userId)}><b>{title || 'No name'}</b><span>{line}</span><small>{small}</small></button>;
  const found = d.customers.filter(c => `${c.full_name} ${c.email} ${c.phone}`.toLowerCase().includes(q.toLowerCase()));
  const pending = d.customers.filter(c => c.verification === 'pending');
  const stats = [['Customers', d.customers.length, 'Users'], ['Ledger entries', d.transactions.length, 'Transactions'], ['Pending withdrawals', d.withdrawals.filter(w => w.status === 'pending').length, 'Withdrawals'], ['Pending verifications', pending.length, 'KYC'], ['Cards added', d.customers.filter(c => c.has_card).length, 'Card Management'], ['Open support tickets', d.support.filter(s => s.status === 'open').length, 'Support']];
  const views = {
    Dashboard: () => stats.map(([label, n, to]) => <button className="ad-card ad-stat" key={label} onClick={() => go(to)}><i>{MENU.find(x => x[0] === to)[1]}</i><span>{label}<b>{n}</b></span></button>),
    Users: () => <><input placeholder="Search name, email or phone" value={q} onChange={e => setQ(e.target.value)} />{found.map(c => row(c.id, c.id, c.full_name, c.email, `Verification: ${c.verification || 'not started'}`))}</>,
    Transactions: () => d.transactions.map(t => row(t.id, t.user_id, t.full_name, `${t.direction === 'credit' ? '+' : '−'}${money(t.currency, t.amount)}`, `${t.description} · ${new Date(t.created_at).toLocaleString()}`)),
    Withdrawals: () => d.withdrawals.map(w => <div className="ad-card" key={w.id}><b>{money(w.currency, w.amount)}</b> · {w.status}<p>{w.full_name} ({w.email})<br />Pay to: {w.destination}</p>{w.status === 'pending' && <><button className="ad-btn" onClick={() => decide(w, true)}>Approve</button> <button className="ad-btn alt" onClick={() => decide(w, false)}>Reject</button></>}</div>),
    KYC: () => d.customers.map(c => row(c.id, c.id, c.full_name, c.email, c.verification || 'not started')),
    'Card Management': () => d.customers.map(c => row(c.id, c.id, c.full_name, c.email, `Card added: ${c.has_card ? 'Yes' : 'No'}`)),
    'Bank Accounts': () => d.accounts.map(a => row(a.id, a.user_id, a.full_name, money(a.currency, a.balance), a.status)),
    Support: () => d.support.map(s => row(s.id, s.user_id, s.full_name, s.subject, `${s.status} · ${s.message}`)),
    'Activity log': () => d.audit.map(a => <div className="ad-card" key={a.id}><b>{a.action}</b><br /><small>{new Date(a.created_at).toLocaleString()} · {a.actor_role} · {show(a.metadata)}</small></div>),
  };
  const body = views[tab]();
  return <div className="ad">
    <header><button className="ad-burger" aria-label="Open menu" onClick={() => setOpen(true)}>☰</button><h2>{tab}</h2></header>
    {open && <div className="ad-shade" onClick={() => setOpen(false)} />}
    <aside className={open ? 'on' : ''}><h3>Glade Admin</h3>{MENU.map(([t, i]) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => go(t)}><i>{i}</i>{t}</button>)}<button onClick={out}><i>↪</i>Logout</button></aside>
    {msg && <p className="ad-msg" role="status">{msg}</p>}
    {sel ? <Customer id={sel} back={() => setSel(null)} run={run} /> : Array.isArray(body) && body.length === 0 ? <p>Nothing here yet.</p> : body}
  </div>;
}
