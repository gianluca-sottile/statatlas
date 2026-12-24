#!/usr/bin/env python3
"""Evita che lo snapshot sovrascriva modifiche GitHub successive alla base ricevuta."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

source, clone = map(Path, sys.argv[1:3])
prune = '--prune' in sys.argv[3:]
# Explicit historical files only. Never delete an unrecognized remote change.
OBSOLETE = {
    'docs/AGGIORNAMENTO_SIMULAZIONI_2_2_2.md',
    'docs/INTEGRAZIONE_GRAFICA_SIMUL2000.md',
    'docs/REPORT_RILASCIO_2_2_1.md',
    'docs/MACROFASE_B_DESKTOP.png',
    'docs/MACROFASE_C_FINALE_EN_DESKTOP.png',
    # 2.3: test del vecchio «spatial studio», rimossi nella 2.3 (laboratori 32–37 su confini ISTAT)
    'tests/test_spatial_studio_browser.py',
    'tests/test_spatial_studio_interactions.py',
    'tests/test_spatial_unified_challenges.py',
    'tests/test_spatial_export_equivalence.py',
}
# 3.0: file rinominati con la nuova numerazione dei laboratori (elenco esplicito, stesso controllo di contenuto)
RENAMED = source / 'scripts' / 'rinominati_3_0.txt'
if RENAMED.exists():
    OBSOLETE |= {line for line in RENAMED.read_text(encoding='utf-8').splitlines() if line}
bases = []
for filename in ('base_originale_sha256.json', 'base_2_2_2_sha256.json', 'base_2_3_sha256.json', 'base_2_4_sha256.json'):
    path = source / 'scripts' / filename
    if path.exists():
        bases.append(json.loads(path.read_text(encoding='utf-8')))
if not bases:
    raise SystemExit('ERRORE: manca la base di confronto per la pubblicazione.')
tracked = subprocess.check_output(['git', '-C', str(clone), 'ls-files', '-z']).split(b'\0')
conflicts = []
removals = []
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
for raw in tracked:
    if not raw:
        continue
    name = raw.decode('utf-8', 'surrogateescape')
    old, new = clone / name, source / name
    if prune and name in OBSOLETE and not new.exists() and not new.is_symlink():
        if old.is_symlink() or not old.is_file() or not any(digest(old) == base.get(name) for base in bases):
            conflicts.append(name)
        else:
            removals.append(old)
        continue
    if not old.is_file() or not new.is_file():
        continue
    remote, candidate = digest(old), digest(new)
    if remote != candidate and not any(remote == base.get(name) for base in bases):
        conflicts.append(name)
if conflicts:
    print('ERRORE: questi file su GitHub differiscono sia dalla base ricevuta sia dalla candidata:')
    for name in conflicts:
        print('  ' + name)
    print('Pubblicazione interrotta per evitare sovrascritture; occorre integrare queste modifiche.')
    sys.exit(1)
for path in removals:
    path.unlink()
    print('File storico rimosso:', path.relative_to(clone))
print('Base GitHub verificata: nessuna modifica successiva sarà sovrascritta.')
