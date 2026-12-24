#!/bin/sh
# Publish this exact, already tested snapshot through a clean clone.
# Usage: sh statatlas-main/scripts/pubblica_github.sh
# To test without publishing: sh .../pubblica_github.sh --no-push
set -eu
case "${1:-}" in ''|--no-push) ;; *) echo 'Uso: sh scripts/pubblica_github.sh [--no-push]' >&2; exit 2;; esac
SOURCE=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
URL=${STATATLAS_REPO_URL:-https://github.com/gianluca-sottile/statatlas.git}
WORK=$(mktemp -d "${TMPDIR:-/tmp}/statatlas-v221-XXXXXX")
trap 'rm -rf "$WORK"' EXIT HUP INT TERM
# Gate obbligatorio: non pubblicare un report storico o una build diversa.
if [ ! -f "$SOURCE/verifica/REPORT_VALIDAZIONE_R_31.csv" ]; then
  echo 'ERRORE: manca verifica/REPORT_VALIDAZIONE_R_31.csv: esegui prima Rscript verifica/valida_tutti_31.R' >&2
  exit 1
fi
python3 - "$SOURCE" <<'PY_VERIFY'
import csv, hashlib, pathlib, sys
root = pathlib.Path(sys.argv[1])
manifest = list(csv.DictReader((root/'verifica/export_r_31/manifest.csv').open(encoding='utf-8')))
results = list(csv.DictReader((root/'verifica/REPORT_VALIDAZIONE_R_31.csv').open(encoding='utf-8')))
assert len(manifest) == len(results) == 31, 'Collegamento manifest-esiti R incompleto'
sha = hashlib.sha256((root/'index.html').read_bytes()).hexdigest()
assert all(r['build_sha256'] == sha for r in manifest), 'Gli snapshot R sono obsoleti: ripetere la validazione R'
assert all(r['build_sha256'] == sha and r['runtime'] == 'PASS' and r['parse'] == 'PASS' for r in results), 'R fallito oppure esiti obsoleti'
assert [r['laboratorio'] for r in results] == [m['lab'] for m in manifest], 'Ordine laboratori non coerente'
print('Gate GNU R: 31 esecuzioni con esito PASS, stessa build corrente')
PY_VERIFY
# C release candidate: require the additional 25 live numerical comparisons.
if [ -f "$SOURCE/verifica/parita_C_01_16.R" ]; then
  (cd "$SOURCE" && python3 tests/verify_parity_C.py) || {
    echo 'ERRORE: parita R/JS 01-25 non certificata sulla build corrente.' >&2
    exit 1
  }
fi
# Phase E: do not publish authoring paths without the matching E end-to-end report.
if [ -f "$SOURCE/src/core/teachers.js" ]; then
  python3 - "$SOURCE" <<'PY_E'
import json,hashlib,pathlib,sys
root=pathlib.Path(sys.argv[1])
p=root/'verifica/REPORT_MACROFASE_E.json'
assert p.exists(), 'E gate missing: run sh tests/run_macrofase_E.sh on Mac first'
r=json.loads(p.read_text())
sha=hashlib.sha256((root/'index.html').read_bytes()).hexdigest()
assert r.get('format')=='statatlas.phase-e-acceptance' and r.get('html_sha256')==sha, 'E gate tied to different HTML build'
assert r.get('gates',{}).get('student_html')=='PASS', 'E student HTML not verified'
print('Gate Macrofase E: HTML standalone, JSON docente, browser 390/1366 PASS; build SHA-256',sha)
PY_E
fi
# UX redesign: require the SAME exact HTML build to have passed the complete Mac release gate.
if [ -f "$SOURCE/src/core/workbench.js" ]; then
  python3 - "$SOURCE" <<'PY_UX'
import hashlib,json,pathlib,sys
root=pathlib.Path(sys.argv[1]);report=root/'verifica/REPORT_MACROFASE_UX.json'
assert report.exists(), 'UX gate missing: run sh tests/run_macrofase_UX.sh on Mac first'
data=json.loads(report.read_text(encoding='utf-8'))
sha=hashlib.sha256((root/'index.html').read_bytes()).hexdigest()
assert data.get('format')=='statatlas.ux-acceptance' and data.get('html_sha256')==sha, 'UX gate is tied to another build'
assert data.get('gates',{}).get('workbench_labs')==31, 'UX laboratory coverage is incomplete'
assert data.get('gates',{}).get('non_reflowing_overlays')=='PASS', 'UX overlay tests are incomplete'
assert data.get('gates',{}).get('simul2000_graphics_engine')=='PASS', 'Graphics engine browser gate missing; run UX acceptance on Mac'
assert data.get('gates',{}).get('mixed_canvas_svg_export')=='PASS', 'Mixed Canvas/SVG export gate missing; run UX acceptance on Mac'
assert data.get('gates',{}).get('simulation_defaults_counters_fluidity')=='PASS', 'Simulation controls/counters browser gate missing; run UX acceptance on Mac'
assert data.get('gates',{}).get('glm_joint_and_long_arima')=='PASS', 'GLM joint plot and long ARIMA browser gate missing; run UX acceptance on Mac'
if (root/'src/core/mobile-transport.js').exists():
    assert data.get('gates',{}).get('mobile_floating_transport')=='PASS', 'Mobile transport QA gate missing; run UX acceptance on Mac'
print('Gate UX: 31 laboratories + teacher/student UI PASS, exact HTML SHA-256',sha)
PY_UX
fi
printf '1/5 Clono il repository in uno spazio temporaneo...\n' 
git clone --quiet "$URL" "$WORK/repo"
cd "$WORK/repo"
BRANCH=$(git branch --show-current)
if [ "$BRANCH" != main ]; then echo "ERRORE: il ramo corrente e' $BRANCH, atteso main." >&2; exit 1; fi
python3 "$SOURCE/scripts/verifica_base_pubblicazione.py" "$SOURCE" "$WORK/repo" --prune
printf '2/5 Copio la versione conclusiva senza modificare la cronologia Git...\n'
rsync -a --exclude='.git/' --exclude='_archivio/' --exclude='.venv/' --exclude='.venv_backup*/' --exclude='node_modules/' --exclude='__pycache__/' \
  --exclude='*.pyc' --exclude='*.log' --exclude='verifica/runs/' \
  --exclude='verifica/REPORT_VALIDAZIONE_R_31.csv' --exclude='verifica/REPORT_MACROFASE_E.json' --exclude='verifica/REPORT_MACROFASE_UX.json' "$SOURCE/" "$WORK/repo/"
printf '3/5 Ricostruisco la versione offline...\n'
python3 build.py
if command -v node >/dev/null 2>&1; then
  for f in tests/test_*.js; do node "$f" >/dev/null; done
  printf 'Tutte le suite JavaScript, incluso il nuovo studio spaziale, superate.\n'
else
  printf 'Node non disponibile: test locali JS saltati; il workflow GitHub li eseguira.\n'
fi
if python3 -c 'import numpy, scipy' >/dev/null 2>&1; then
  python3 tests/test_science_independent_31.py >/dev/null
  python3 tests/test_scientific_claims.py >/dev/null
  printf 'Verifiche matematiche indipendenti superate.\n'
else
  printf 'NumPy/SciPy assenti: verifiche indipendenti affidate alla CI GitHub.\n'
fi
printf '4/5 Verifico le modifiche da pubblicare...\n'
git status --short
if [ "${1:-}" = '--no-push' ]; then
  printf 'Modalita verifica: nessun commit o push eseguito.\n'
  exit 0
fi
if [ -z "$(git status --porcelain)" ]; then
  printf 'Nessuna modifica da pubblicare.\n'
  exit 0
fi
printf '5/5 Creo un unico commit e pubblico su main...\n'
git add -A
git commit -m 'StatAtlas 2.4: grafici a misura di telefono, fluidità, correzioni LAB 04/08, ricerca nei testi e tastiera'
git push origin main
printf 'PUBBLICAZIONE COMPLETATA. Ora verifica GitHub Actions e la checklist conclusiva.\n'
