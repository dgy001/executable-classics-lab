from pathlib import Path
root=Path(__file__).resolve().parent
page=(root/'src/template.html').read_text()
for marker,name in [('STYLE','style.css'),('CONTENT','content.js'),('GAME','game.js'),('WORLD','world.js')]:
    page=page.replace('/*__'+marker+'__*/',(root/'src'/name).read_text())
(root/'index.html').write_text(page)
print(f'Self-contained HTML: {len(page.encode()):,} bytes')
