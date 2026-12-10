"""Referências cruzadas (OpenBible.info, CC BY) → app/xref/{livro}.json"""
import json, sys, collections
OSIS = "Gen Exod Lev Num Deut Josh Judg Ruth 1Sam 2Sam 1Kgs 2Kgs 1Chr 2Chr Ezra Neh Esth Job Ps Prov Eccl Song Isa Jer Lam Ezek Dan Hos Joel Amos Obad Jonah Mic Nah Hab Zeph Hag Zech Mal Matt Mark Luke John Acts Rom 1Cor 2Cor Gal Eph Phil Col 1Thess 2Thess 1Tim 2Tim Titus Phlm Heb Jas 1Pet 2Pet 1John 2John 3John Jude Rev".split()
IX = {k: i for i, k in enumerate(OSIS)}
def ref(s):
    b, c, v = s.split('.')
    return IX[b], int(c), int(v)
src, out = sys.argv[1], sys.argv[2]
by = collections.defaultdict(list)
for line in open(src, encoding='utf-8'):
    if line.startswith('From'): continue
    f, t, votes = line.rstrip('\n').split('\t')
    votes = int(votes)
    if votes < 1: continue
    fb, fc, fv = ref(f)
    a = t.split('-')
    tb, tc, tv = ref(a[0])
    tv2 = tv
    if len(a) > 1:
        eb, ec, ev = ref(a[1])
        if eb == tb and ec == tc: tv2 = ev
    by[(fb, fc, fv)].append((votes, tb, tc, tv, tv2))
books = collections.defaultdict(dict)
for (b, c, v), lst in by.items():
    lst.sort(reverse=True)
    books[b][f"{c}:{v}"] = [[x[1], x[2], x[3], x[4]] if x[4] != x[3] else [x[1], x[2], x[3]] for x in lst[:8]]
for b, d in books.items():
    json.dump(d, open(f"{out}/{b}.json", 'w'), separators=(',', ':'))
print(len(books), sum(len(d) for d in books.values()))
