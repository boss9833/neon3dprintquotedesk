"""Render the v2.1 and v3 sample invoices to PNG and write a difference image.
pip install pymupdf ; python scripts/render-pdfs.py"""
import fitz  # PyMuPDF

out = 'test-results/compare'
pix = {}
for name in ('v21', 'v3'):
    doc = fitz.open(f'{out}/{name}-tax-invoice.pdf')
    print(name, 'pages:', doc.page_count)
    p = doc[0].get_pixmap(dpi=110)
    p.save(f'{out}/{name}-page1.png')
    pix[name] = p

a, b = pix['v21'], pix['v3']
if (a.width, a.height) == (b.width, b.height):
    sa, sb = a.samples, b.samples
    n = a.n
    diff = bytearray(len(sa))
    changed = 0
    for i in range(0, len(sa), n):
        d = max(abs(sa[i + k] - sb[i + k]) for k in range(min(3, n)))
        v = 255 - min(255, d * 4)
        if d > 24:
            changed += 1
        for k in range(n):
            diff[i + k] = v
    fitz.Pixmap(a.colorspace, a.width, a.height, bytes(diff), a.alpha).save(f'{out}/diff-page1.png')
    print(f'pixels that differ: {changed} of {a.width * a.height} ({100 * changed / (a.width * a.height):.2f}%)')
