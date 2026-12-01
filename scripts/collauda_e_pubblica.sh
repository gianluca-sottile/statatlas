#!/bin/sh
# Un solo comando: collaudo integrale, verifica della pubblicazione e push opzionale.
# Uso:
#   sh scripts/collauda_e_pubblica.sh --no-push
#   sh scripts/collauda_e_pubblica.sh --push
set -eu
case "${1:-}" in
  --no-push) PUBLISH=0 ;;
  --push) PUBLISH=1 ;;
  *) echo 'Uso: sh scripts/collauda_e_pubblica.sh --no-push|--push' >&2; exit 2 ;;
esac
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"
if [ -x "$ROOT/.venv/bin/python3" ]; then PATH="$ROOT/.venv/bin:$PATH"; export PATH; fi
LOG="$ROOT/COLLAUDO_FINALE_STATATLAS.log"
: > "$LOG"
# Il riepilogo finale va sul terminale (fd 3), MAI nel log: se il blocco sotto fallisce con set -e, la trap
# di uscita eredita la redirezione verso $LOG e «cat $LOG» si ricopiava nel log stesso all'infinito (file da decine di GB).
exec 3>&1
trap 'code=$?; trap - 0; exec 1>&3 2>&3; tail -n 60 "$LOG"; [ "$code" -eq 0 ] || printf "\nCOLLAUDO INTERROTTO (codice %s). Log completo: %s\n" "$code" "$LOG"; exit "$code"' 0
# Dipendenze: si verifica tutto prima di iniziare, con istruzioni chiare
missing=''
command -v node >/dev/null 2>&1 || missing="$missing node"
command -v Rscript >/dev/null 2>&1 || missing="$missing Rscript(GNU R)"
python3 -c 'import playwright, numpy, scipy' >/dev/null 2>&1 || missing="$missing python:playwright/numpy/scipy"
if [ -n "$missing" ]; then
  printf 'Mancano:%s\n' "$missing" > "$LOG"
  printf 'Preparazione una tantum (dalla cartella del progetto):\n  python3 -m venv .venv\n  .venv/bin/pip install playwright numpy scipy\n  .venv/bin/python -m playwright install chromium\n  npm install jsdom\n' >> "$LOG"
  exit 3
fi
{
  printf '\nSTATATLAS · COLLAUDO FINALE UNICO\n'
  printf 'Sorgente: %s\n' "$ROOT"
  printf '\n=== BUILD E ACCETTAZIONE COMPLETA ===\n'
  sh tests/run_macrofase_UX.sh
  printf '\n=== DRY-RUN DI PUBBLICAZIONE SU CLONE PULITO ===\n'
  sh scripts/pubblica_github.sh --no-push
  if [ "$PUBLISH" -eq 1 ]; then
    printf '\n=== PUBBLICAZIONE SU GITHUB MAIN ===\n'
    sh scripts/pubblica_github.sh
  else
    printf '\nDRY-RUN COMPLETATO: nessun commit e nessun push.\n'
  fi
  printf '\nLog completo: %s\n' "$LOG"
} > "$LOG" 2>&1
