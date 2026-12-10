"""Atualiza a ortografia da Almeida 1911 (aquelle → aquele, Christo → Cristo, unigenito → unigênito),
usando como referência o vocabulário de Bíblias em português atual (Bíblia Livre, BPM, BDL, Nova Bíblia Viva)."""
import json, re, sys, unicodedata, collections
src, out, *refs = sys.argv[1:]
strip = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
WORD = re.compile(r"[A-Za-zÀ-ÿ]+")
freq = collections.Counter()
for r in refs:
    for b in json.load(open(r))['books']:
        for ch in b:
            for v in ch:
                for w in WORD.findall(v or ''):
                    freq[w.lower()] += 1
by_strip = {}
for w, n in freq.items():
    k = strip(w)
    if k not in by_strip or n > freq[by_strip[k]]:
        by_strip[k] = w
SPECIAL = {'á': 'à', 'ás': 'às', 'creou': 'criou', 'fórma': 'forma', 'vasia': 'vazia', 'hontem': 'ontem', 'hoje': 'hoje', 'hão': 'hão',
           'emquanto': 'enquanto', 'tambem': 'também', 'porém': 'porém', 'ella': 'ela', 'ellas': 'elas', 'elle': 'ele', 'elles': 'eles',
           'nelle': 'nele', 'nella': 'nela', 'nelles': 'neles', 'nellas': 'nelas', 'delle': 'dele', 'della': 'dela', 'delles': 'deles', 'dellas': 'delas',
           'donde': 'donde', 'mãe': 'mãe', 'paes': 'pais', 'mães': 'mães', 'dous': 'dois', 'cousa': 'coisa', 'cousas': 'coisas', 'oiro': 'ouro',
           'jejuns': 'jejuns', 'sêde': 'sede', 'pae': 'pai', 'ha': 'há', 'Deus': 'Deus'}
def rules(w):
    s = w
    s = re.sub(r'ph', 'f', s); s = re.sub(r'th', 't', s); s = re.sub(r'rh', 'r', s)
    s = re.sub(r'ch(?=[rl])', 'c', s)
    s = re.sub(r'(?<=[a-zà-ÿ])y|^y', 'i', s)
    for d in 'lmntpfgdb':
        s = s.replace(d + d, d)
    s = re.sub(r'cc(?=[ei])', 'c', s); s = s.replace('cç', 'ç'); s = re.sub(r'cc', 'c', s)
    s = s.replace('mn', 'n') if s.startswith('dam') or s.startswith('condem') else s
    s = re.sub(r'ae$', 'ai', s)
    return s
def variants(s):
    yield s
    yield re.sub(r'c(?=t)', '', s)          # fructo → fruto, acto → ato
    yield re.sub(r'p(?=t)', '', s)          # escripto → escrito, baptismo → batismo
    yield re.sub(r'(?<=[aeiouáéíóú])s(?=[aeiouáéíóú])', 'z', s)  # vasio → vazio
    yield re.sub(r'^cre(?=[aoeáéó])', 'cri', s)  # creado → criado
    yield re.sub(r'gm', 'm', s)               # augmentar → aumentar
    yield re.sub(r'^sc(?=[ei])', 'c', s)      # sciencia → ciência
    yield re.sub(r'ão$', 'am', s)
    yield re.sub(r'(?<=[aeiou])z(?=[aeiou])', 's', s)
    yield re.sub(r'eos$', 'eus', s)
    yield s.replace('ç', 's')                                   # descançou → descansou
    yield re.sub(r'(?<=[aeiouáéíóú])h(?=[aeiouáéíóú])', '', s)    # sahir → sair, prohibir → proibir
    yield s.replace('simil', 'semel')                           # similhança → semelhança
    yield re.sub(r'eo$', 'eu', s)
def modern(w):
    lw = w.lower()
    if lw in SPECIAL: m = SPECIAL[lw]
    elif lw in freq:
        # Palavra existe sem acento, mas quase sempre aparece acentuada (principio → princípio)
        alt = by_strip.get(strip(lw), lw)
        safe = strip(lw) == lw and len(lw) > 4 and not re.search(r'(ara|era|ira|aras|eras|iras|aram|eram|iram)$', lw) and lw not in ('forca', 'sabia', 'duvida', 'pratica', 'publico', 'valido')
        m = alt if safe and alt != lw and freq[alt] > 15 * freq[lw] else lw
    else:
        m = None
        base = rules(lw)
        for c in variants(base):
            if c in freq: m = c; break
            if strip(c) in by_strip: m = by_strip[strip(c)]; break
        if m is None: m = base
    if w.isupper() and len(w) > 1: return m.upper()
    if w[0].isupper(): return m[0].upper() + m[1:]
    return m
changes = collections.Counter()
def fix(text):
    PRON = ('elle', 'ella', 'elles', 'ellas', 'este', 'esta', 'estes', 'estas', 'isto', 'esse', 'essa', 'esses', 'essas', 'isso', 'aquelle', 'aquella', 'aquelles', 'aquellas', 'aquillo', 'aqui', 'ali', 'alli', 'ahi', 'onde', 'outro', 'outra', 'outros', 'outras', 'um', 'uma', 'uns', 'umas', 'antes', 'entre', 'elle')
    def contr(m):
        d, w2 = m.group(1), m.group(2)
        if w2.lower() in PRON: return d + w2.lower()
        return ('de ' if d in 'dD' else 'em ') + w2 if d.islower() else ('De ' if d == 'D' else 'Em ') + w2
    text = re.sub(r"\b([nNdD])['’]([A-Za-zÀ-ÿ]+)", contr, text)  # n'elle → nele; d'Israel → de Israel
    def rep(m):
        w = m.group(0); n = modern(w)
        if n != w: changes[(w.lower(), n.lower())] += 1
        return n
    return WORD.sub(rep, text)
data = json.load(open(src))
data['books'] = [[[fix(v) if v else v for v in ch] for ch in b] for b in data['books']]
data['name'] = 'Almeida Revista e Corrigida (1911) · ortografia atual'
data['credit'] = 'Almeida Revista e Corrigida, edição de 1911 (domínio público), com a ortografia atualizada pelo Verbum.'
json.dump(data, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(changes), 'trocas diferentes;', sum(changes.values()), 'no total')
for (a, b), n in changes.most_common(80): print(f'{a}→{b} {n}', end=' | ')
