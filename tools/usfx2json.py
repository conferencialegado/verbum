"""Converte uma Bíblia em USFX (eBible.org / open-bibles) para o JSON compacto do Verbum.

Uso: python3 usfx2json.py entrada.usfx.xml saida.json ID "Nome" lang "licença/créditos"
Formato de saída: {"id","name","lang","credit","books":[[[versículo1, versículo2, ...], ...capítulos], ...66 livros]}
"""
import json
import re
import sys
import xml.etree.ElementTree as ET

ORDER = ("GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER "
         "LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH "
         "PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV").split()
SKIP = {'f', 'fe', 'x', 'rq', 'id', 'ide', 'h', 'toc', 's', 'd', 'cl', 'cp', 'rem', 'fig', 'ms', 'mt',
        'restore', 'periph', 'note', 'languageCode', 'generated'}


def clean(txt):
    txt = ' '.join(txt.split())
    return re.sub(r'\s+([,.;:!?»”)])', r'\1', txt)


def convert(path):
    root = ET.parse(path).getroot()
    data = {}  # book -> chapter -> verse -> [text]
    cur = {'b': None, 'c': None, 'v': None}

    def add(txt):
        if txt and cur['b'] and cur['c'] and cur['v']:
            data[cur['b']][cur['c']].setdefault(cur['v'], []).append(txt)

    def walk(el):
        tag = el.tag.split('}')[-1]
        if tag == 'book':
            bid = el.get('id')
            cur.update(b=bid if bid in ORDER else None, c=None, v=None)
            if cur['b']:
                data.setdefault(bid, {})
        elif tag == 'c':
            m = re.match(r'\d+', el.get('id', ''))
            cur['c'] = int(m.group()) if (m and cur['b']) else None
            cur['v'] = None
            if cur['c']:
                data[cur['b']].setdefault(cur['c'], {})
        elif tag == 'v':
            m = re.match(r'\d+', el.get('id', ''))
            cur['v'] = int(m.group()) if (m and cur['c']) else None
        elif tag == 've':
            cur['v'] = None
        if tag in SKIP:
            return
        add(el.text)
        for child in el:
            walk(child)
            add(child.tail)

    walk(root)
    books = []
    for bid in ORDER:
        chapters = data.get(bid, {})
        out = []
        for c in range(1, (max(chapters) if chapters else 0) + 1):
            verses = chapters.get(c, {})
            n = max(verses) if verses else 0
            out.append([clean(''.join(verses.get(v, []))) for v in range(1, n + 1)])
        books.append(out)
    return books


if __name__ == '__main__':
    src, dst, vid, name, lang, credit = sys.argv[1:7]
    books = convert(src)
    with open(dst, 'w', encoding='utf-8') as fh:
        json.dump({'id': vid, 'name': name, 'lang': lang, 'credit': credit, 'books': books},
                  fh, ensure_ascii=False, separators=(',', ':'))
    total = sum(len(v) for b in books for v in b)
    print(f'{vid}: {sum(1 for b in books if b)} livros, {total} versículos')
