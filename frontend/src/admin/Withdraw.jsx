import React, { useEffect, useState } from 'react';
import { supabase } from '../auth/supabase.js';
import './admin.css';

export default function Withdraw() {
  const [f, setF] = useState({ currency: 'NGN', amount: '', to: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [h, setH] = useState([]);
  const load = () => supabase.from('ledger_entries').select('id,direction,amount,description,created_at,accounts(currency,user_id)').order('created_at', { ascending: false }).limit(30).then(async ({ data }) => {
    const { data: s } = await supabase.auth.getSession();
    setH((data || []).filter(x => x.accounts?.user_id === s.session?.user.id));
  });
  useEffect(() => { load(); }, []);
  const send = async () => {
    setBusy(true); setMsg('');
    const { error } = await supabase.rpc('request_withdrawal', { p_currency: f.currency, p_amount: Number(f.amount), p_destination: f.to });
    setBusy(false);
    setMsg(error ? error.message : 'Request sent. It is waiting for review.');
  };
  return <div className="ad">
    <a href="#/">← Back</a><h2>Withdraw</h2>
    <p className="ad-msg">Demo mode: no real money moves.</p>
    <div className="ad-card">
      <select value={f.currency} onChange={e => setF({ ...f, currency: e.target.value })}>{['NGN', 'USD', 'GBP'].map(c => <option key={c}>{c}</option>)}</select>
      <input type="number" placeholder="Amount" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} />
      <input placeholder="Bank name and account number" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} />
      <button className="ad-btn" disabled={busy} onClick={send}>Withdraw</button>
      {msg && <p className="ad-msg" role="alert">{msg} {/verify/i.test(msg) && <a href="#/verify">Verify now</a>}</p>}
    </div>
    <h3>Account history</h3>
    {h.length === 0 && <p>No transactions yet.</p>}
    {h.map(x => <div className="ad-card" key={x.id}><b>{x.direction === 'credit' ? '+' : '−'}{x.accounts.currency} {Number(x.amount).toLocaleString()}</b><br />{x.description}<br /><small>{new Date(x.created_at).toLocaleString()}</small></div>)}
  </div>;
}
