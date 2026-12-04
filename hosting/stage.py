from pathlib import Path
import shutil,re
dst=Path(__file__).resolve().parent/'site'
src=dst.parent.parent
for o in ('assets','css','fonts','js','404.html','index.html','privacy.html','favicon.ico','og-image.jpg','version.json','style.css'):
    a,b=src/o,dst/o
    shutil.copytree(a,b,dirs_exist_ok=True) if a.is_dir() else shutil.copy2(a,b)
for f in ('css/gate.css','js/gate.js'):
    (dst/f).unlink(missing_ok=True)
for name in ('index.html','privacy.html','version.json'):
    p=dst/name; s=p.read_text()
    s=re.sub(r'^.*(?:js/gate\.js|css/gate\.css).*\n','',s,flags=re.M)
    s=s.replace('<body class="is-locked">','<body>').replace('class="page is-locked"','class="page"')
    if name=='index.html':
        s=re.sub(r'<div class="gate".*?(?=<a class="skip")','',s,flags=re.S)
    elif name=='privacy.html':
        s=re.sub(r'<div class="gate".*?(?=<main class="text">)','',s,flags=re.S)
    s=re.sub(r'https://github\.com/MasterMythic/cardsandclans/releases/(?:latest/download|download/v0\.6\.0)/CardsAndClans-Windows\.zip','https://cardsandclans.com/downloads/CardsAndClans-Windows.zip' if name=='version.json' else '/downloads/CardsAndClans-Windows.zip',s)
    s=re.sub(r'^.*class="btn btn--ghost" href="https://github\.com/MasterMythic/cardsandclans/releases".*\n','',s,flags=re.M)
    s=s.replace('https://mastermythic.github.io/cardsandclans/','https://cardsandclans.com/')
    if 'gate-input' in s or 'js/gate.js' in s or 'github.com/MasterMythic/cardsandclans/releases' in s:
        raise SystemExit('Unsafe or obsolete access path remained in '+name)
    p.write_text(s)
(dst/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
