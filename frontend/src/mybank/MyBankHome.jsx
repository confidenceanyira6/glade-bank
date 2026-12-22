import React, { useEffect, useState } from 'react';
import { Icon } from './icons.jsx';
import { CUR, loadAccounts } from '../transfer/common.js';
import './mybank.css';

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const hash = (h) => () => { location.hash = h; };
const num = (n, c) => (CUR[c] ? CUR[c].sym : '') + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// The account's home currency follows the country selected during signup.
const COUNTRY_CURRENCY = { NG: 'NGN', GH: 'GHS', GB: 'GBP', US: 'USD' };

/** Customer home. Shows only the signed-in user's real accounts. If the user has no account yet it shows a zero balance, never sample data. */
export default function MyBankHome({ go, tx = [], money = (n) => n }) {
  const [hide, setHide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [real, setReal] = useState(null);
  useEffect(() => {
    loadAccounts().then(r => { if (r && r.user) setReal(r); });
  }, []);

  const accounts = real && real.accounts ? real.accounts : [];
  const residence = real && real.user && real.user.user_metadata && real.user.user_metadata.country_of_residence;
  const preferredCurrency = COUNTRY_CURRENCY[residence] || 'NGN';
  // Show the account matching the country selected at signup; do not silently substitute another currency.
  const main = accounts.find(a => a.currency === preferredCurrency) || null;
  const displayCurrency = main ? main.currency : preferredCurrency;
  const others = accounts.filter(a => a !== main);
  const number = main ? main.account_number : null;
  const full = real && real.user && real.user.user_metadata && real.user.user_metadata.full_name;
  const first = full ? full.split(' ')[0] : 'there';
  const initials = full ? full.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() : 'G';
  const copy = () => { if (!number) return; navigator.clipboard?.writeText(number); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  const tiles = [
    ['send', 'Send', hash('#/local')],
    ['globe', 'International', () => go('transfer')],
    ['deposit', 'Receive', hash('#/accounts')],
    ['wallet', 'Move', hash('#/move')],
    ['bill', 'Bills', hash('#/bills'), 1],
    ['card', 'Cards', hash('#/cards'), 1],
    ['wallet', 'Accounts', hash('#/accounts'), 1],
    ['support', 'Support', hash('#/support'), 1],
  ];

  return (
    <div className="mb">
      <div className="mb-hd">
        <div className="mb-av">{initials}</div>
        <div className="g"><small>{greet()}</small><b>{first}</b></div>
        <button className="mb-ib" data-n="3" onClick={() => go('notifs')} aria-label="Notifications"><Icon n="bell" s={19} /></button>
        <button className="mb-ib" onClick={hash('#/support')} aria-label="Support"><Icon n="support" s={19} /></button>
      </div>

      <div className="mb-bal">
        <span className="lab">{CUR[displayCurrency] ? `${CUR[displayCurrency].country} balance` : `${({ GHS: 'Ghana' }[displayCurrency] || 'Total')} balance`}
          <button onClick={() => setHide(!hide)} aria-label={hide ? 'Show balance' : 'Hide balance'}><Icon n={hide ? 'eyeoff' : 'eye'} s={16} /></button>
        </span>
        <b>{hide ? '•••••••' : num(main ? main.balance : 0, displayCurrency)}</b>
        <span className="mb-chip">{displayCurrency} Account</span><span className="mb-chip">{main ? main.bank_name : 'No account yet'}</span>
        <div className="mb-acct">
          <div><small>Account number</small><b>{number || 'Available after verification'}</b></div>
          {number && <button className="mb-copy" onClick={copy}><Icon n={copied ? 'check' : 'copy'} s={14} />{copied ? 'Copied' : 'Copy'}</button>}
        </div>
      </div>

      <div className="mb-tiles">
        {tiles.map(([ic, label, fn, n]) => (
          <button key={label} onClick={fn}><span className={'c' + (n ? ' n' : '')}><Icon n={ic} s={19} /></span>{label}</button>
        ))}
      </div>

      <div className="mb-intl">
        <div className="mb-sec" style={{ padding: 0 }}><b>My other accounts</b><button className="mb-link" onClick={hash('#/accounts')}>View all</button></div>
        <div className="mb-pills">
          {others.map((a) => <div className="mb-pill" key={a.id}>{CUR[a.currency] ? CUR[a.currency].flag : ''} {a.currency}<b>{hide ? '••••' : num(a.balance, a.currency)}</b><small>{a.account_number}</small></div>)}
          {others.length === 0 && <div className="mb-pill">No other accounts yet</div>}
        </div>
      </div>

      <div className="mb-sec"><b>Recent Transactions</b><button className="mb-link" onClick={() => go('history')}>See All</button></div>
      {tx.slice(0, 3).map((t) => (
        <div className="mb-tx" key={t[0]}>
          <span className="l">{t[0][0]}</span>
          <div className="g"><b>{t[0]}</b><small>{t[1]}</small></div>
          <span className={t[2] < 0 ? 'neg' : 'pos'}>{money(t[2], t[3])}</span>
        </div>
      ))}

      <div className="mb-grow"><div><b>Grow your wealth</b><br /><small>Glade Bank Investments</small></div><button onClick={() => go('invest')}>Invest</button></div>
    </div>
  );
}
