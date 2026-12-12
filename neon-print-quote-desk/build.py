"""Builds index.html from src/template.html by inlining the fonts and images
used inside PDFs. Run: python3 build.py"""
import base64, pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
t = (src / 'template.html').read_text(encoding='utf-8')
b64 = lambda p: base64.b64encode((src / 'assets' / p).read_bytes()).decode()
rep = {
    '%%ICON_PATHS%%': (src / 'assets/icon_paths.txt').read_text(),
    '%%WORD_PATHS%%': (src / 'assets/word_paths.txt').read_text(),
    '%%FONT_R%%': b64('Inter-400Regular.ttf'),
    '%%FONT_S%%': b64('Inter-600SemiBold.ttf'),
    '%%FONT_B%%': b64('Inter-700Bold.ttf'),
    '%%LOGO%%': b64('logo_round.png'),
    '%%SIGN%%': b64('sign.png'),
}
for k, v in rep.items():
    assert k in t, f'missing placeholder {k}'
    t = t.replace(k, v)
(root / 'index.html').write_text(t, encoding='utf-8')
print(f'index.html written, {len(t):,} bytes')
