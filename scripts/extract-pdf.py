from pypdf import PdfReader
import sys

path = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else None
reader = PdfReader(path)
parts = []
for i, page in enumerate(reader.pages):
    text = page.extract_text() or ''
    parts.append(f'--- PAGE {i+1} ---\n{text}')
full = '\n\n'.join(parts)
if out:
    open(out, 'w', encoding='utf-8').write(full)
print(f'Pages: {len(reader.pages)}')
print(full[:5000])
