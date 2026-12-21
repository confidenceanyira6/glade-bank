import React, { Suspense, lazy, useEffect, useState } from 'react';
import Base from './App.jsx';
import { supabase } from './auth/supabase.js';
import { listMyCards } from './cards/cardsService.js';
import './admin/admin.css';

// Every extra page is code-split: it downloads only when the user opens it, so the first screen loads fast.
const pick = (loader, name) => lazy(() => loader().then(m => ({ default: name ? m[name] : m.default })));
const Login = pick(() => import('./auth/AuthPages.jsx'), 'Login');
const Signup = pick(() => import('./auth/AuthPages.jsx'), 'Signup');
const LocalTransfer = pick(() => import('./transfer/LocalTransfer.jsx'));
const Wallets = pick(() => import('./transfer/Wallets.jsx'));
const Move = pick(() => import('./transfer/Move.jsx'));
const Exchange = pick(() => import('./transfer/Exchange.jsx'));
const Personal = pick(() => import('./settings/Pages.jsx'), 'Personal');
const Security = pick(() => import('./settings/Pages.jsx'), 'Security');
const TwoFA = pick(() => import('./settings/Pages.jsx'), 'TwoFA');
const Notify = pick(() => import('./settings/Pages.jsx'), 'Notify');
const Currency = pick(() => import('./settings/Pages.jsx'), 'Currency');
const Kyc = pick(() => import('./settings/Pages.jsx'), 'Kyc');
const Cards = pick(() => import('./cards/CustomerCards.jsx'));
const Admin = pick(() => import('./admin/Admin.jsx'));
const Withdraw = pick(() => import('./admin/Withdraw.jsx'));
const Chat = pick(() => import('./admin/Chat.jsx'));
const AdminHome = () => <><Admin /><a className="gl-fab" style={{ bottom: 20 }} href="#/chats">Customer chats</a></>;
const Chats = () => <Chat staff />;

// OPay-style full-screen pages. They take precedence over the old mock pages.
const NEW = {
  login: Login, signup: Signup, local: LocalTransfer, accounts: Wallets, intl: Wallets, move: Move, exchange: Exchange,
  personal: Personal, security: Security, twofa: TwoFA, notify: Notify, currency: Currency, kyc: Kyc, verify: Kyc,
  admin: AdminHome, withdraw: Withdraw, support: Chat, chats: Chats,
};
// Remaining pages that still live in Extra.jsx (loaded on demand, inside the phone frame).
const OLD = ['bills', 'statements', 'limits', 'forgot'];
function Old({ k }) {
  const [P, setP] = useState(null);
  useEffect(() => { import('./Extra.jsx').then(m => setP(() => m.PAGES[k] || null)); }, [k]);
  return P ? <P /> : null;
}

const get = () => (location.hash.startsWith('#/') ? location.hash.slice(2) : '');
// The old demo Currency Exchange screen lived inside the main app ('fx'); show the real one instead.
const route = r => (r === '' && sessionStorage.getItem('gb') === 'fx' ? 'exchange' : r);

// Profile menu rows -> their pages (the Base app's rows only had placeholders).
const MENU = {
  'Personal Information': 'personal', 'Security Settings': 'security', 'Two-Factor Authentication': 'twofa',
  'Notification Preferences': 'notify', 'Currency Preferences': 'currency', 'Verification Status': 'kyc',
};
// Capture clicks before the Base app sees them: welcome "Get Started" -> sign-up, Profile rows -> pages.
const intercept = e => {
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('.welcome .btn')) { e.stopPropagation(); location.hash = '#/signup'; return; }
  const row = t.closest('.menu');
  const label = row && row.querySelector('.g');
  const to = label && MENU[label.textContent.trim()];
  if (to) { e.stopPropagation(); location.hash = '#/' + to; }
};

const Fallback = () => <div className="boot"><i /></div>;

export default function AppPlus() {
  const [r, setR] = useState(get());
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { const f = () => { setR(get()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  // Admins always land on the admin page instead of the customer home.
  useEffect(() => {
    let live = true;
    supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      if (!live) return;
      setSignedIn(!!user);
      if (!user || (r !== '' && r !== 'login')) return;
      const { data: s } = await supabase.from('staff_roles').select('role').eq('user_id', user.id).maybeSingle();
      if (live && s?.role === 'admin') location.hash = '#/admin';
    });
    return () => { live = false; };
  }, [r]);
  // Record only whether a card was added (yes/no). No card details are sent.
  useEffect(() => {
    if (r !== 'cards') return;
    return () => { listMyCards().then(c => supabase.rpc('set_card_added', { p_has: c.length > 0 })).then(() => {}); };
  }, [r]);
  const k = route(r);
  if (NEW[k]) { const N = NEW[k]; return <Suspense fallback={<Fallback />}><N /></Suspense>; }
  if (k === 'cards') return <Suspense fallback={<Fallback />}><div className="phone" style={{ paddingBottom: 90 }}><div className="demo">DEMO MODE — simulated, no real money moves</div><Cards /></div></Suspense>;
  if (OLD.includes(k)) return <div className="phone" style={{ paddingBottom: 24 }}><div className="demo">DEMO MODE — simulated, no real money moves</div><Old k={k} /></div>;
  return <div style={{ display: 'contents' }} onClickCapture={intercept}><Base />{signedIn && <a className="gl-fab" href="#/withdraw">Withdraw</a>}</div>;
}
