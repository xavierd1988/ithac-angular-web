#!/usr/bin/env python3
"""Café Dinelli Stock Pick — paper portfolio, no real money.

Every ~10 minutes (each new Café Dinelli Google Trends collection):
  * reads 4 areas (New York, California, US, International) x 3 sections (News, Finance, Tech)
  * spots every listed asset named in a trend (stocks anywhere, ETFs, cryptos) via Yahoo Finance search
  * new asset mentioned            -> buy $1,000 (paper money)
  * held, still mentioned, rising   -> keep (sell + buy back, same thing without fees)
  * held, still mentioned, falling  -> sell
  * held, no longer mentioned       -> sell
State lives in DATA_DIR/state.json, the page reads DATA_DIR/stockpick.json.
"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

DATA_DIR = os.environ.get('DATA_DIR', 'data')
START_CASH = 100_000.0
STAKE = 1_000.0
AREAS = [('new-york', 'New York'), ('california', 'Californie'), ('us', 'États-Unis'), ('international', 'International')]
SECTIONS = [('news', 'News'), ('finance', 'Finance'), ('tech', 'Tech')]
UA = {'User-Agent': 'Mozilla/5.0'}

def now_iso():
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if 400 <= e.code < 500 and e.code != 429:
                return {}
            if i == tries - 1:
                print('GET failed', url[:120], repr(e)[:120], flush=True)
        except Exception as e:
            if i == tries - 1:
                print('GET failed', url[:120], repr(e)[:120], flush=True)
            time.sleep(1.5 * (i + 1))
    return None

# ---------- asset detection ----------
SUFFIX = r'\b(incorporated|inc|corp|corporation|company|co|ltd|limited|plc|holdings?|group|sa|se|ag|nv|ab|asa|oyj|spa|class [abc]|common stock|ordinary shares|the|usd|com|tbk|pt|bhd|berhad|kgaa|pbc)\b'
STOP = {'target', 'gap', 'block', 'match', 'rush', 'snap', 'wish', 'live', 'sea', 'one', 'first', 'united', 'national',
        'american', 'global', 'international', 'energy', 'capital', 'bank', 'china', 'new', 'general', 'digital', 'trust',
        'life', 'cash', 'color', 'southern', 'alaska', 'delta', 'canada', 'chicago', 'connections', 'royal', 'texas',
        'florida', 'pacific', 'western', 'eastern', 'northern', 'airline', 'cargo', 'japan', 'india', 'america', 'world',
        'news', 'today', 'weather', 'price', 'stock', 'stocks', 'market', 'shares', 'black', 'friday', 'cyber', 'monday',
        'game', 'games', 'sport', 'sports', 'health', 'home', 'king', 'star', 'sun', 'moon', 'rocket', 'nova', 'fox',
        'amc', 'news', 'city', 'state', 'county', 'police', 'film', 'movie', 'music', 'school', 'church', 'park'}
OK_TYPES = {'EQUITY', 'ETF', 'CRYPTOCURRENCY'}
# famous brands whose name is also an everyday word, or whose listing has another name
ALIAS = {'amazon': 'AMZN', 'apple': 'AAPL', 'microsoft': 'MSFT', 'tesla': 'TSLA', 'nintendo': 'NTDOY', 'samsung': '005930.KS',
         'netflix': 'NFLX', 'disney': 'DIS', 'boeing': 'BA', 'nvidia': 'NVDA', 'google': 'GOOGL', 'youtube': 'GOOGL',
         'alphabet': 'GOOGL', 'gemini': None, 'facebook': 'META', 'instagram': 'META', 'whatsapp': 'META', 'intel': 'INTC',
         'nike': 'NKE', 'walmart': 'WMT', 'starbucks': 'SBUX', 'uber': 'UBER', 'spotify': 'SPOT', 'paypal': 'PYPL',
         'adobe': 'ADBE', 'oracle': 'ORCL', 'coinbase': 'COIN', 'bitcoin': 'BTC-USD', 'ethereum': 'ETH-USD',
         'solana': 'SOL-USD', 'dogecoin': 'DOGE-USD', 'xrp': 'XRP-USD', 'spacex': 'SPCX', 'costco': 'COST',
         'mcdonalds': 'MCD', 'pfizer': 'PFE', 'moderna': 'MRNA', 'sony': 'SONY', 'toyota': 'TM', 'honda': 'HMC',
         'ferrari': 'RACE', 'volkswagen': 'VOW3.DE', 'bmw': 'BMW.DE', 'mercedes': 'MBG.DE', 'airbus': 'AIR.PA',
         'lvmh': 'MC.PA', 'tencent': '0700.HK', 'alibaba': 'BABA', 'xiaomi': '1810.HK', 'byd': '1211.HK', 'tsmc': 'TSM',
         'ford': 'F', 'anthropic': 'ANT', 'robinhood': 'HOOD', 'shopify': 'SHOP', 'amd': 'AMD', 'qualcomm': 'QCOM',
         'broadcom': 'AVGO', 'ibm': 'IBM', 'salesforce': 'CRM', 'airbnb': 'ABNB', 'doordash': 'DASH', 'snapchat': 'SNAP',
         'pinterest': 'PINS', 'reddit': 'RDDT', 'roblox': 'RBLX', 'zoom': None, 'visa': None, 'target': None}
PLACES_COLOURS = set('''afghanistan albania algeria andorra angola argentina armenia australia austria azerbaijan bahamas bahrain
bangladesh barbados belarus belgium belize benin bhutan bolivia bosnia botswana brazil brunei bulgaria burkina burundi cambodia
cameroon canada chad chile china colombia comoros congo croatia cuba cyprus czechia denmark djibouti dominica ecuador egypt
eritrea estonia eswatini ethiopia fiji finland france gabon gambia georgia germany ghana greece grenada guatemala guinea guyana
haiti honduras hungary iceland india indonesia iran iraq ireland israel italy jamaica japan jordan kazakhstan kenya kiribati korea
kosovo kuwait kyrgyzstan laos latvia lebanon lesotho liberia libya liechtenstein lithuania luxembourg madagascar malawi malaysia
maldives mali malta mauritania mauritius mexico micronesia moldova monaco mongolia montenegro morocco mozambique myanmar namibia
nauru nepal netherlands nicaragua niger nigeria norway oman pakistan palau palestine panama paraguay peru philippines poland
portugal qatar romania russia rwanda samoa senegal serbia seychelles singapore slovakia slovenia somalia spain sudan suriname
sweden switzerland syria taiwan tajikistan tanzania thailand togo tonga trinidad tunisia turkey turkmenistan tuvalu uganda ukraine
uruguay uzbekistan vanuatu vatican venezuela vietnam yemen zambia zimbabwe scotland wales england greenland hawaii alaska texas
florida california ohio dubai london paris tokyo berlin madrid rome moscow beijing shanghai mumbai delhi sydney toronto
magenta cyan turquoise crimson scarlet indigo violet amber ivory beige maroon teal lavender fuchsia'''.split())

try:
    from wordfreq import zipf_frequency
except Exception:  # pragma: no cover
    zipf_frequency = None

def distinctive(c):
    """A one-word company name is only trusted when it is not an everyday word."""
    if ' ' in c:
        return True
    if c in ALIAS:
        return ALIAS[c] is not None
    if c in STOP or len(c) < 3:
        return False
    if c in PLACES_COLOURS:
        return False
    if zipf_frequency is None:
        return False
    return all(zipf_frequency(c, lang) < 3.4 for lang in ('en', 'fr', 'es', 'de', 'pt', 'it'))

def core(name):
    n = (name or '').lower().replace('.com', ' ').replace(',', ' ').replace("'s", '')
    n = re.sub(r'[^a-z0-9& ]', ' ', n)
    n = re.sub(SUFFIX, ' ', n)
    return re.sub(r'\s+', ' ', n).strip()

def words(s):
    return re.sub(r'[^a-z0-9& ]', ' ', s.lower()).split()

def search(q):
    d = get('https://query2.finance.yahoo.com/v1/finance/search?' + urllib.parse.urlencode(
        {'q': q, 'quotesCount': 6, 'newsCount': 0, 'listsCount': 0}))
    if not d:
        return None
    return [x for x in d.get('quotes', []) if x.get('quoteType') in OK_TYPES and x.get('symbol')]

def pack(x):
    return {'symbol': x['symbol'], 'name': x.get('longname') or x.get('shortname') or x['symbol'],
            'type': x['quoteType'], 'exchange': x.get('exchDisp') or x.get('exchange') or ''}

def crypto_ok(x):
    return x['symbol'].endswith('-USD') and not re.search(r'\d', x['symbol'])

def match_title(title, word_cache):
    """Return an asset dict or None. None = searched, nothing; raises nothing."""
    t = title.lower().strip()
    if not re.search(r'[a-z]', t):
        return None  # Yahoo search only understands latin letters
    m = re.match(r'^\$?([a-z0-9.&\- ]{1,30}?) (stock|stocks|share price|shares|stock price|aktie|action|acciones)$', t)
    q = m.group(1).strip() if m else t
    quotes = search(q)
    if quotes is None:
        raise IOError('yahoo')
    tw = ' ' + ' '.join(words(t)) + ' '
    for x in quotes[:4]:
        sym = x['symbol']
        cands = {core(x.get('shortname')), core(x.get('longname'))} - {''}
        if m:
            if sym.lower().split('.')[0].split('-')[0] == q.replace(' ', '') or any(
                    (' ' + c + ' ') in (' ' + q + ' ') or q == c.split(' ')[0] for c in cands):
                if x['quoteType'] != 'CRYPTOCURRENCY' or crypto_ok(x):
                    return pack(x)
            continue
        if x['quoteType'] == 'CRYPTOCURRENCY':
            if crypto_ok(x) and any(len(c) >= 3 and distinctive(c) and (' ' + c + ' ') in tw for c in cands):
                return pack(x)
            continue
        if any(len(c) >= 3 and distinctive(c) and (' ' + c + ' ') in tw for c in cands):
            return pack(x)
        if x['quoteType'] == 'EQUITY' and any(
                len(c.split(' ')[0]) >= 5 and distinctive(c.split(' ')[0]) and (' ' + c.split(' ')[0] + ' ') in tw
                for c in cands):
            return pack(x)
    # famous brand inside a longer headline ("amazon alexa", "bocoran samsung s27")
    for w in words(t):
        sym = ALIAS.get(w)
        if sym:
            if sym not in word_cache:
                qs = search(sym)
                if qs is None:
                    raise IOError('yahoo')
                hit = next((x for x in qs if x['symbol'] == sym), None)
                word_cache[sym] = pack(hit) if hit else {'symbol': sym, 'name': w.capitalize(), 'type': 'EQUITY', 'exchange': ''}
            return word_cache[sym]
    return None

# ---------- prices ----------
def price(symbol):
    """Last price, or None when Yahoo's number looks wrong."""
    d = get('https://query1.finance.yahoo.com/v8/finance/chart/' + urllib.parse.quote(symbol) + '?interval=1m&range=1d')
    try:
        r = d['chart']['result'][0]
        meta = r['meta']
        p = float(meta['regularMarketPrice'])
        if p <= 0:
            return None
        # cross-check with the last real 1-minute close: a bad tick (like STARL at 0.000000002) is refused
        closes = [c for c in ((r.get('indicators') or {}).get('quote') or [{}])[0].get('close') or [] if c]
        if closes and not (0.8 <= p / closes[-1] <= 1.25):
            print('price refused', symbol, p, closes[-1], flush=True)
            return None
        open_now = False
        tp = (meta.get('currentTradingPeriod') or {}).get('regular') or {}
        ts = time.time()
        if tp and tp.get('start', 0) <= ts <= tp.get('end', 0):
            open_now = True
        crypto = meta.get('instrumentType') == 'CRYPTOCURRENCY'
        if crypto:
            open_now = True
        return {'price': p, 'currency': meta.get('currency') or '', 'open': open_now, 'crypto': crypto,
                'volume': float(meta.get('regularMarketVolume') or 0)}
    except Exception:
        return None

MIN_CRYPTO_VOLUME = 5_000_000   # $ traded in 24 h: below that the coin cannot really be bought
JUNK_EXCHANGES = {'OID', 'Other OTC', 'PNK'}


def buyable(asset, q):
    if asset.get('type') == 'CRYPTOCURRENCY' or q.get('crypto'):
        return q.get('volume', 0) >= MIN_CRYPTO_VOLUME
    if asset.get('exchange') in JUNK_EXCHANGES:
        return False
    if q.get('currency') == 'USD' and q['price'] < 0.05:
        return False
    return True


# ---------- state ----------
def load_state():
    try:
        with open(os.path.join(DATA_DIR, 'state.json')) as f:
            return json.load(f)
    except Exception:
        return {'cash': START_CASH, 'started': now_iso(), 'positions': {}, 'trades': [], 'curve': [],
                'cycles': 0, 'title_cache': {}, 'word_cache': {}, 'recent_sells': {}, 'by_rubric': {},
                'last_collected': None, 'realized': 0.0, 'wins': 0, 'losses': 0, 'version': 2}

BAD = {'STARL-USD', 'ERG-USD', 'GYGC', 'LOGICIEL.BO', 'MAGENTA.BO', 'CXSE3.SA'}


def cleanup_v2(state):
    """Cancel every trade made on a wrong match or a wrong Yahoo price, as if it never happened."""
    if state.get('version', 1) >= 2:
        return
    fake = 0.0
    for e in state['trades']:
        if e['symbol'] in BAD and e['kind'] == 'sell':
            fake += e['pnl']
            state['wins' if e['pnl'] >= 0 else 'losses'] -= 1
    # rubric totals: take the fake P/L back out of the lists where those symbols were spotted
    rub_fix = {}
    for e in state['trades']:
        if e['symbol'] in BAD and e['kind'] == 'buy' and e.get('where'):
            rub_fix.setdefault(e['symbol'], e['where'])
    for e in state['trades']:
        if e['symbol'] in BAD and e['kind'] == 'sell':
            r = rub_fix.get(e['symbol'])
            if r and r in state['by_rubric']:
                b = state['by_rubric'][r]
                b['pnl'] -= e['pnl']
                b['trades'] -= 1
                b['wins'] -= 1 if e['pnl'] >= 0 else 0
    state['by_rubric'] = {k: v for k, v in state['by_rubric'].items() if v['trades'] > 0}
    state['cash'] -= fake
    state['realized'] -= fake
    # open positions on those symbols: give the $1,000 back
    for sym in list(state['positions']):
        if sym in BAD:
            state['positions'].pop(sym)
            state['cash'] += STAKE
    state['trades'] = [e for e in state['trades'] if e['symbol'] not in BAD]
    # redraw the curve without the fake Starlink money
    starl_from = '2026-12-02T15:04:17Z'
    state['curve'] = [[t, round(v - 45950.0, 2) if t >= starl_from and v > 140000 else v] for t, v in state['curve']]
    state['title_cache'] = {}
    state['word_cache'] = {}
    state['recent_sells'] = {k: v for k, v in state['recent_sells'].items() if k not in BAD}
    state['version'] = 2
    print('cleanup v2 done, fake P/L removed:', round(fake, 2), flush=True)


def save(state, public):
    os.makedirs(DATA_DIR, exist_ok=True)
    for name, obj in (('state.json', state), ('stockpick.json', public)):
        tmp = os.path.join(DATA_DIR, name + '.tmp')
        with open(tmp, 'w') as f:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        os.replace(tmp, os.path.join(DATA_DIR, name))

def collect():
    """Return (collected_at, mentions{symbol:{asset, hits[]}}, n_titles, ok_lists)."""
    lists = []
    stamps = []
    for area, area_label in AREAS:
        d = get(f'https://www.dinelliscafe.com/api/google-trends?area={area}')
        if not d:
            continue
        stamps.append(d.get('collectedAt') or '')
        cats = {c.get('id'): c for c in d.get('categories', [])}
        for sec, sec_label in SECTIONS:
            c = cats.get(sec)
            if c is None:
                continue
            lists.append((area_label, sec_label, c.get('trends') or []))
    return (max(stamps) if stamps else None), lists

def run_cycle(state):
    collected_at, lists = collect()
    if not lists:
        print('no Café Dinelli data, skip', flush=True)
        return False
    tc, wc = state['title_cache'], state['word_cache']
    mentions = {}
    n_titles = 0
    for area_label, sec_label, trends in lists:
        for i, tr in enumerate(trends):
            title = (tr.get('title') or '').strip()
            if not title:
                continue
            n_titles += 1
            key = title.lower()
            if key not in tc:
                try:
                    tc[key] = match_title(title, wc)
                except IOError:
                    continue  # Yahoo hiccup: retry next cycle
            a = tc[key]
            if not a:
                continue
            e = mentions.setdefault(a['symbol'], {'asset': a, 'hits': []})
            e['hits'].append({'area': area_label, 'section': sec_label, 'title': title, 'rank': i + 1,
                              'volume': tr.get('volume')})
    # keep caches bounded
    if len(tc) > 6000:
        for k in list(tc)[:2000]:
            del tc[k]

    ts = now_iso()
    pos = state['positions']
    events = []
    quotes = {}
    for sym in set(pos) | set(mentions):
        quotes[sym] = price(sym)

    def sell(sym, why, q):
        p = pos.pop(sym)
        value = STAKE * q['price'] / p['buy_price']
        pnl = value - STAKE
        state['cash'] += value
        state['realized'] += pnl
        state['wins' if pnl >= 0 else 'losses'] += 1
        rubs = sorted({f"{h['section']} · {h['area']}" for h in p['hits']}) or ['?']
        for r in rubs:
            b = state['by_rubric'].setdefault(r, {'pnl': 0.0, 'trades': 0, 'wins': 0})
            b['pnl'] += pnl / len(rubs)
            b['trades'] += 1
            b['wins'] += 1 if pnl >= 0 else 0
        state['recent_sells'][sym] = {'price': q['price'], 'at': ts, 'why': why}
        events.append({'t': ts, 'kind': 'sell', 'symbol': sym, 'name': p['name'], 'price': q['price'],
                       'buy_price': p['buy_price'], 'pnl': round(pnl, 2), 'pct': round(100 * pnl / STAKE, 2),
                       'why': why, 'held_min': round((time.time() - p['bought_ts']) / 60)})

    # 1) re-evaluate what we hold
    for sym in list(pos):
        q = quotes.get(sym)
        p = pos[sym]
        if not q:
            continue  # no price: keep, try again next round
        last = p['last_price']
        if not (0.67 <= q['price'] / last <= 1.5):
            print('jump ignored', sym, last, q['price'], flush=True)
            continue
        if sym not in mentions:
            sell(sym, 'gone', q)
        elif q['price'] < last:
            sell(sym, 'falling', q)
        else:
            p['last_price'] = q['price']
            p['rounds'] += 1
            p['hits'] = mentions[sym]['hits']
            p['flat'] = q['price'] == last
            p['market_open'] = q['open']
            events.append({'t': ts, 'kind': 'keep', 'symbol': sym, 'name': p['name'], 'price': q['price'],
                           'pct': round(100 * (q['price'] / p['buy_price'] - 1), 2),
                           'why': 'flat' if q['price'] == last else 'rising'})

    # 2) buy what is newly mentioned
    for sym, m in sorted(mentions.items(), key=lambda kv: -len(kv[1]['hits'])):
        if sym in pos:
            continue
        q = quotes.get(sym)
        if not q or q['price'] <= 0 or not buyable(m['asset'], q):
            continue
        rs = state['recent_sells'].get(sym)
        if rs and rs['why'] == 'falling' and q['price'] <= rs['price']:
            events.append({'t': ts, 'kind': 'wait', 'symbol': sym, 'name': m['asset']['name'], 'price': q['price'],
                           'why': 'still_falling'})
            continue
        if state['cash'] < STAKE:
            events.append({'t': ts, 'kind': 'wait', 'symbol': sym, 'name': m['asset']['name'], 'price': q['price'],
                           'why': 'no_cash'})
            continue
        state['cash'] -= STAKE
        pos[sym] = {'symbol': sym, 'name': m['asset']['name'], 'type': m['asset']['type'],
                    'exchange': m['asset']['exchange'], 'currency': q['currency'], 'buy_price': q['price'],
                    'last_price': q['price'], 'bought_at': ts, 'bought_ts': time.time(), 'rounds': 0,
                    'hits': m['hits'], 'market_open': q['open'], 'flat': False}
        state['recent_sells'].pop(sym, None)
        events.append({'t': ts, 'kind': 'buy', 'symbol': sym, 'name': m['asset']['name'], 'price': q['price'],
                       'why': m['hits'][0]['title'], 'where': f"{m['hits'][0]['section']} · {m['hits'][0]['area']}"})

    # forget old "recent sells"
    for sym in list(state['recent_sells']):
        if sym not in mentions:
            del state['recent_sells'][sym]

    invested = sum(STAKE * p['last_price'] / p['buy_price'] for p in pos.values())
    total = state['cash'] + invested
    state['cycles'] += 1
    state['last_collected'] = collected_at
    state['curve'].append([ts, round(total, 2)])
    state['curve'] = state['curve'][-3000:]
    state['trades'] = ([e for e in events if e['kind'] in ('buy', 'sell')] + state['trades'])[:3000]
    state['last_cycle'] = ts
    state['last_titles'] = n_titles
    state['last_mentions'] = len(mentions)
    print(f"cycle {state['cycles']} {ts}: titles={n_titles} assets={len(mentions)} held={len(pos)} total={total:.2f}",
          flush=True)
    return True

def public_view(state):
    pos = state['positions']
    invested = sum(STAKE * p['last_price'] / p['buy_price'] for p in pos.values())
    total = state['cash'] + invested
    holdings = []
    for p in pos.values():
        holdings.append({k: p[k] for k in ('symbol', 'name', 'type', 'exchange', 'currency', 'buy_price', 'last_price',
                                            'bought_at', 'rounds', 'hits', 'market_open', 'flat')}
                        | {'value': round(STAKE * p['last_price'] / p['buy_price'], 2),
                           'pct': round(100 * (p['last_price'] / p['buy_price'] - 1), 2)})
    holdings.sort(key=lambda h: -h['pct'])
    rub = [{'rubric': k, **{kk: (round(vv, 2) if isinstance(vv, float) else vv) for kk, vv in v.items()}}
           for k, v in state['by_rubric'].items()]
    rub.sort(key=lambda r: -r['pnl'])
    return {'updated': state.get('last_cycle'), 'collected': state.get('last_collected'), 'started': state['started'],
            'start_cash': START_CASH, 'stake': STAKE, 'cash': round(state['cash'], 2), 'invested': round(invested, 2),
            'total': round(total, 2), 'realized': round(state['realized'], 2), 'wins': state['wins'],
            'losses': state['losses'], 'cycles': state['cycles'], 'titles': state.get('last_titles', 0),
            'mentions': state.get('last_mentions', 0), 'holdings': holdings,
            'moves': [e for e in state['trades'] if e['kind'] != 'keep'][:150],
            'rubrics': rub, 'curve': state['curve'][-1500:]}

def main():
    once = '--once' in sys.argv
    budget = float(os.environ.get('RUN_SECONDS', '20400'))  # ~5h40 then hand over
    t0 = time.time()
    state = load_state()
    cleanup_v2(state)
    commit = os.environ.get('COMMIT_CMD')
    while True:
        last = state.get('last_cycle')
        age = (time.time() - datetime.strptime(last, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp()) if last else 1e9
        due = age >= 600
        if not due and age >= 480:
            # a fresh Café Dinelli collection a bit early is fine too
            d = get('https://www.dinelliscafe.com/api/google-trends?area=us', tries=1)
            if d and d.get('collectedAt') and d['collectedAt'] != state.get('last_collected'):
                due = True
        if due:
            if run_cycle(state):
                save(state, public_view(state))
                if commit:
                    os.system(commit)
        if once or time.time() - t0 > budget:
            break
        time.sleep(30)

if __name__ == '__main__':
    main()
