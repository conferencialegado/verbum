"""Monta os arquivos de estudo do Verbum a partir dos dados do STEPBible e das traduções em tools/pt*.txt."""
import glob, json, os, re

S = '/home/claude/study'
OUT = '/home/claude/repo/app/study'
os.makedirs(OUT, exist_ok=True)
words = json.load(open(f'{S}/words.json'))
lex_en = json.load(open(f'{S}/lex_en.json'))
freq = dict(json.load(open(f'{S}/freq.json')))

pt = {}
for f in sorted(glob.glob('/home/claude/repo/tools/pt*.txt')):
    for line in open(f, encoding='utf-8'):
        parts = line.rstrip('\n').split('|')
        if len(parts) >= 2 and parts[0]:
            pt[parts[0]] = (parts[1].strip(), parts[2].strip() if len(parts) > 2 else '')

def morph(m):
    m = m or ''
    if m.startswith('N:'):
        return 'nome próprio'
    t = m.split(':')[-1]
    table = [('V', 'verbo'), ('N', 'substantivo'), ('A', 'adjetivo'), ('Adv', 'advérbio'), ('ADV', 'advérbio'),
             ('Prep', 'preposição'), ('PREP', 'preposição'), ('Conj', 'conjunção'), ('CONJ', 'conjunção'),
             ('P', 'pronome'), ('R', 'pronome'), ('D', 'pronome'), ('T', 'artigo'), ('Neg', 'negação'),
             ('PRT', 'partícula'), ('Part', 'partícula'), ('Intj', 'interjeição'), ('INJ', 'interjeição')]
    for k, v in table:
        if t == k or t.startswith(k + '-') or t.startswith(k) and k in ('Adv', 'Prep', 'Conj', 'Neg', 'Part', 'PRT'):
            return v
    return ''

def clean_tr(t):
    return re.sub(r'[./]', '', t).lower()

lex = {}
for k in freq:
    e = lex_en.get(k)
    if not e:
        continue
    g = pt.get(k)
    d = re.sub(r'\s+', ' ', e['d']).strip()
    item = {'w': e['w'], 't': clean_tr(e['t']), 'm': morph(e['m']), 'n': freq[k]}
    if g:
        item['pt'] = g[0]
        if g[1]:
            item['nt'] = g[1]
    item['en'] = e['g']
    item['d'] = d[:240] + ('…' if len(d) > 240 else '')
    lex[k] = item
json.dump(lex, open(f'{OUT}/lexico.json', 'w'), ensure_ascii=False, separators=(',', ':'))

books = {}
for ref, ws in words.items():
    b, c, v = map(int, ref.split('|'))
    books.setdefault(b, {}).setdefault(c, {})[v] = [[w[0], clean_tr(w[1]), w[2]] for w in ws if w[2] in lex]
for b, chs in books.items():
    out = []
    for c in range(1, max(chs) + 1):
        vs = chs.get(c, {})
        out.append([vs.get(v, []) for v in range(1, (max(vs) if vs else 0) + 1)])
    json.dump(out, open(f'{OUT}/{b}.json', 'w'), ensure_ascii=False, separators=(',', ':'))

n_pt = sum(1 for x in lex.values() if 'pt' in x)
occ_pt = sum(x['n'] for x in lex.values() if 'pt' in x)
print('léxico', len(lex), 'com PT', n_pt, f'cobertura {occ_pt / sum(freq.values()):.1%}', 'livros', len(books))
