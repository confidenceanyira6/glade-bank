import React, { useEffect, useState } from 'react';
import { supabase } from '../auth/supabase.js';
import './admin.css';

const AGENT = 'User 6';
const me = async () => (await supabase.auth.getSession()).data.session?.user;
const must = ({ data, error }) => { if (error) throw error; return data; };
const loadTickets = async () => must(await supabase.from('support_tickets').select('id,user_id,subject,message,created_at,support_ticket_messages(id,is_staff,body,created_at)').order('created_at'));
// The first message of a conversation is stored on the ticket itself; the rest are replies.
const thread = tickets => tickets.flatMap(t => [{ id: t.id, is_staff: false, body: t.message, created_at: t.created_at }, ...t.support_ticket_messages]).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

export default function Chat({ staff }) {
  const [tickets, setT] = useState([]);
  const [names, setN] = useState({});
  const [sel, setSel] = useState(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const u = await me();
      if (!u) return setErr('Log in to chat with customer service.');
      const all = await loadTickets();
      setT(staff ? all : all.filter(t => t.user_id === u.id));
      if (staff) {
        const p = must(await supabase.from('profiles').select('id,full_name,email'));
        setN(Object.fromEntries(p.map(x => [x.id, x.full_name || x.email])));
      }
      setErr('');
    } catch (e) { setErr(e.message); }
  };
  useEffect(() => { load(); const i = setInterval(load, 5000); return () => clearInterval(i); }, [staff]);

  const mine = staff ? tickets.filter(t => t.user_id === sel) : tickets;
  const messages = thread(mine);

  const send = async e => {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const u = await me();
      const last = mine[mine.length - 1];
      if (last) must(await supabase.from('support_ticket_messages').insert({ ticket_id: last.id, author_id: u.id, is_staff: !!staff, body }));
      else {
        if (body.length < 3) throw new Error('Type at least 3 characters.');
        must(await supabase.from('support_tickets').insert({ user_id: u.id, subject: 'Customer service', message: body }));
      }
      setText('');
      await load();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  if (staff && !sel) {
    const users = [...new Set(tickets.map(t => t.user_id))];
    return <div className="ad"><a href="#/admin">← Admin</a><h2>Customer chats</h2>
      {err && <p className="ad-msg">{err}</p>}
      {users.length === 0 && <p>No messages yet.</p>}
      {users.map(id => { const m = thread(tickets.filter(t => t.user_id === id)).pop(); return <button className="ad-card ad-row" key={id} onClick={() => setSel(id)}><b>{names[id] || 'Customer'}</b><span>{m.body}</span><small>{m.is_staff ? 'Replied' : 'Needs reply'}</small></button>; })}
    </div>;
  }
  return <div className="ad">
    {staff ? <button className="ad-btn alt" onClick={() => setSel(null)}>← All chats</button> : <a href="#/">← Back</a>}
    <h2>{staff ? names[sel] : 'Customer service'}</h2>
    {!staff && messages.length === 0 && <p>Send us a message and we will reply here.</p>}
    {messages.map(m => <div className={'ad-bubble' + (m.is_staff === !!staff ? ' mine' : '')} key={m.id}><small>{m.is_staff ? AGENT : staff ? names[sel] : 'You'}</small><div>{m.body}</div></div>)}
    {err && <p className="ad-msg" role="alert">{err}</p>}
    <form onSubmit={send}><input placeholder="Type a message" maxLength={5000} value={text} onChange={e => setText(e.target.value)} /><button className="ad-btn" disabled={busy}>Send</button></form>
  </div>;
}
