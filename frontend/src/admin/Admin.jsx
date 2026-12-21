import React, { useEffect, useState } from 'react';
import { supabase } from '../auth/supabase.js';
import './admin.css';

const call = async (fn, args) => { const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data; };
const FIELDS = [['full_name', 'Full name'], ['phone', 'Phone'], ['country_of_residence', 'Country (2 letters)'], ['legal_name', 'Legal name'], ['date_of_birth', 'Date of birth'], ['address_line1', 'Address line 1'], ['address_line2', 'Address line 2'], ['city', 'City'], ['region', 'State'], ['postal_code', 'Postal code']];
const show = v => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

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
    <button className="ad-btn alt" onClick={back}>← All customers</button>
    <div className="ad-card"><h3>{d.profile?.full_name || d.login.email}</h3>
      <p>{d.login.email}<br />Card added: <b>{d.has_card ? 'Yes' : 'No'}</b><br />Verification: <b>{show(status)}</b><br />Last sign in: {show(d.login.last_sign_in)}</p>
      {status === 'pending' && <><button className="ad-btn" onClick={() => review('approve')}>Approve</button> <button className="ad-btn alt" onClick={() => review('reject')}>Reject</button></>}
    </div>
    <div className="ad-card"><h3>Balance</h3>
      {d.accounts.map(a => <p key={a.id}><b>{a.currency} {Number(a.balance).toLocaleString()}</b> {a.is_demo && <small>(demo)</small>}</p>)}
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
    <List title="Credits and debits" rows={d.history} />
    <List title="Transfers" rows={d.transfers} />
    <List title="Money received" rows={d.incoming} />
    <List title="Saved recipients" rows={d.beneficiaries} />
    <List title="Support messages" rows={d.support} />
    <List title="Sign-up details" rows={[d.login.signup_details || {}]} />
  </>;
}

export default function Admin() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState('Customers');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const load = () => call('admin_overview').then(setD).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  const run = async (job, ok) => { try { await job(); setMsg(ok); await load(); } catch (e) { setMsg(e.message); } };
  const out = async () => { await supabase.auth.signOut(); sessionStorage.removeItem('gb'); location.hash = '#/login'; };
  if (err) return <div className="ad"><p>Admin access only. <a href="#/login">Log in</a></p></div>;
  if (!d) return <div className="ad"><p>Loading…</p></div>;
  const decide = (w, approve) => {
    const note = prompt(approve ? 'Note (pay the customer first; this only debits the balance)' : 'Reason for rejecting');
    if (note === null) return;
    run(() => call('admin_review_withdrawal', { p_id: w.id, p_approve: approve, p_note: note }), 'Withdrawal updated');
  };
  const found = d.customers.filter(c => `${c.full_name} ${c.email} ${c.phone}`.toLowerCase().includes(q.toLowerCase()));
  return <div className="ad">
    <header><b>Glade Admin</b><button className="ad-btn alt" onClick={out}>Log out</button></header>
    <nav>{['Customers', 'Withdrawals', 'Activity log'].map(t => <button key={t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setSel(null); setMsg(''); }}>{t}</button>)}</nav>
    {msg && <p className="ad-msg" role="status">{msg}</p>}
    {tab === 'Customers' && (sel ? <Customer id={sel} back={() => setSel(null)} run={run} /> : <>
      <input placeholder="Search name, email or phone" value={q} onChange={e => setQ(e.target.value)} />
      {found.map(c => <button className="ad-card ad-row" key={c.id} onClick={() => { setSel(c.id); setMsg(''); }}><b>{c.full_name || 'No name'}</b><span>{c.email}</span><small>{c.verification || 'not started'} · Card: {c.has_card ? 'Yes' : 'No'}</small></button>)}
    </>)}
    {tab === 'Withdrawals' && (d.withdrawals.length === 0 ? <p>No withdrawal requests.</p> : d.withdrawals.map(w => <div className="ad-card" key={w.id}><b>{w.currency} {Number(w.amount).toLocaleString()}</b> · {w.status}<p>{w.full_name} ({w.email})<br />Pay to: {w.destination}</p>{w.status === 'pending' && <><button className="ad-btn" onClick={() => decide(w, true)}>Approve</button> <button className="ad-btn alt" onClick={() => decide(w, false)}>Reject</button></>}</div>))}
    {tab === 'Activity log' && d.audit.map(a => <div className="ad-card" key={a.id}><b>{a.action}</b><br /><small>{new Date(a.created_at).toLocaleString()} · {a.actor_role} · {show(a.metadata)}</small></div>)}
  </div>;
}
