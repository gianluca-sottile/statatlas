#!/usr/bin/env python3
"""Non sovrascrivere versioni Git aggiornate dopo la base ricevuta."""
import hashlib, json, subprocess, tempfile
from pathlib import Path
script = Path(__file__).resolve().parents[1] / 'scripts/verifica_base_pubblicazione.py'
with tempfile.TemporaryDirectory(prefix='statatlas-git-guard-') as tmp:
    root=Path(tmp); source=root/'source'; clone=root/'clone'; (source/'scripts').mkdir(parents=True); clone.mkdir()
    subprocess.run(['git','init','-q',str(clone)],check=True)
    (clone/'a.txt').write_text('originale'); (source/'a.txt').write_text('candidata')
    (source/'scripts/base_originale_sha256.json').write_text(json.dumps({'a.txt':hashlib.sha256(b'originale').hexdigest()}))
    subprocess.run(['git','-C',str(clone),'add','a.txt'],check=True)
    run=lambda:subprocess.run(['python3',str(script),str(source),str(clone)],capture_output=True,text=True)
    assert run().returncode==0
    (clone/'a.txt').write_text('aggiornamento di altri')
    fail=run(); assert fail.returncode!=0 and 'a.txt' in fail.stdout
    (source/'scripts/base_2_2_2_sha256.json').write_text(json.dumps({'a.txt':hashlib.sha256(b'aggiornamento di altri').hexdigest()}))
    assert run().returncode==0
    (clone/'a.txt').write_text('candidata')
    assert run().returncode==0
    historical = 'docs/REPORT_RILASCIO_2_2_1.md'
    (clone/'docs').mkdir()
    (clone/historical).write_text('storico')
    (clone/'docs/nuovo.md').write_text('da conservare')
    subprocess.run(['git','-C',str(clone),'add','docs'],check=True)
    base=source/'scripts/base_originale_sha256.json'
    hashes=json.loads(base.read_text())
    hashes[historical]=hashlib.sha256(b'storico').hexdigest()
    base.write_text(json.dumps(hashes))
    def prune():
        return subprocess.run(['python3',str(script),str(source),str(clone),'--prune'],capture_output=True,text=True)
    assert run().returncode==0 and (clone/historical).is_file()
    (clone/historical).write_text('aggiornato sul remoto')
    fail=prune()
    assert fail.returncode!=0 and historical in fail.stdout and (clone/historical).is_file()
    (clone/historical).write_text('storico')
    assert prune().returncode==0 and not (clone/historical).exists()
    assert (clone/'docs/nuovo.md').read_text()=='da conservare'
print('PASS protezione modifiche GitHub successive alla base')
