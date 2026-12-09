"""Lê TAHOT/TAGNT (STEPBible, CC BY 4.0) e os léxicos TBESH/TBESG.
Gera /home/claude/study/words.json (palavras por versículo) e lex_en.json (léxico em inglês)."""
import glob, json, re, collections

BASE = '/home/claude/bibles/step'
ORDER = ("Gen Exo Lev Num Deu Jos Jdg Rut 1Sa 2Sa 1Ki 2Ki 1Ch 2Ch Ezr Neh Est Job Psa Pro Ecc Sng Isa Jer Lam Ezk "
         "Dan Hos Jol Amo Oba Jon Mic Nam Hab Zep Hag Zec Mal Mat Mrk Luk Jhn Act Rom 1Co 2Co Gal Eph Php Col 1Th 2Th "
         "1Ti 2Ti Tit Phm Heb Jas 1Pe 2Pe 1Jn 2Jn 3Jn Jud Rev").split()
BIDX = {b: i for i, b in enumerate(ORDER)}
REF = re.compile(r'^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:\([^)]*\))?#(\d+)=(\w+)')

verses = collections.defaultdict(list)   # (b,c,v) -> [[orig, translit, key]]
freq = collections.Counter()

def gk(s):
    m = re.match(r'G(\d+)([A-Z]?)', s)
    return f'G{int(m.group(1)):04d}{m.group(2)}' if m else None

for f in sorted(glob.glob(f'{BASE}/Translators Amalgamated OT+NT/TAHOT*.txt')):
    for line in open(f, encoding='utf-8'):
        m = REF.match(line)
        if not m:
            continue
        col = line.rstrip('\n').split('\t')
        b, c, v = m.group(1), int(m.group(2)), int(m.group(3))
        if b not in BIDX or m.group(5)[:1] not in ('L', 'Q', 'K', 'R', 'X'):
            continue
        if m.group(5) in ('K',):   # Ketiv: usa só o Qere (lido)
            continue
        heb, tr, strongs = col[1], col[2], col[4]
        mm = re.search(r'\{(H\d+[A-Za-z]?)\}', strongs)
        if not mm:
            continue
        key = mm.group(1)
        key = key[:-1] + key[-1].upper() if key[-1].isalpha() else key
        verses[(BIDX[b], c, v)].append([heb.replace('/', ''), tr.replace('/', ''), key])
        freq[key] += 1

for f in sorted(glob.glob(f'{BASE}/Translators Amalgamated OT+NT/TAGNT*.txt')):
    for line in open(f, encoding='utf-8'):
        m = REF.match(line)
        if not m:
            continue
        typ = m.group(5)
        if 'N' not in typ and 'K' not in typ:
            continue
        col = line.rstrip('\n').split('\t')
        b, c, v = m.group(1), int(m.group(2)), int(m.group(3))
        if b not in BIDX:
            continue
        gm = re.match(r'(.+?)\s*\((.+)\)\s*$', col[1])
        greek, tr = (gm.group(1), gm.group(2)) if gm else (col[1], '')
        key = gk(col[3].split('=')[0])
        if not key:
            continue
        verses[(BIDX[b], c, v)].append([greek, tr, key])
        freq[key] += 1

def clean(html):
    t = re.sub(r'<ref=[^>]*>|</ref>', '', html)
    t = re.sub(r'<br\s*/?>', '\n', t, flags=re.I)
    t = re.sub(r'<[^>]+>', '', t)
    t = re.sub(r'[ \t]+', ' ', t)
    return t.strip()

lex = {}
for f in glob.glob(f'{BASE}/Lexicons/TBES*.txt'):
    for line in open(f, encoding='utf-8'):
        col = line.rstrip('\n').split('\t')
        if len(col) < 8 or not re.match(r'^[HG]\d', col[0]):
            continue
        key = col[1].split('=')[0].strip()
        if key.startswith('G'):
            key = gk(key)
        if not key or key in lex:
            continue
        lex[key] = {'w': col[3], 't': col[4], 'm': col[5], 'g': col[6].strip(), 'd': clean(col[7])[:700]}

json.dump({f'{b}|{c}|{v}': w for (b, c, v), w in verses.items()}, open('/home/claude/study/words.json', 'w'), ensure_ascii=False)
json.dump(lex, open('/home/claude/study/lex_en.json', 'w'), ensure_ascii=False)
json.dump(freq.most_common(), open('/home/claude/study/freq.json', 'w'))
tot = sum(freq.values())
miss = [k for k in freq if k not in lex]
print('versos', len(verses), 'palavras', tot, 'chaves', len(freq), 'léxico', len(lex), 'sem léxico', len(miss), miss[:10])
acc = 0
for i, (k, n) in enumerate(freq.most_common(), 1):
    acc += n
    if i in (300, 600, 1000, 1500, 2000, 3000, 5000):
        print(i, f'{acc / tot:.1%}')
