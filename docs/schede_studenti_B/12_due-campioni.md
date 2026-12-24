# StatAtlas — Scheda di laboratorio 12 · Confronto tra due campioni

## Collegamento al corso R
- Lezione 34 — Test t: confrontare medie (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/08-inference/34-t-tests.html
- Lezione 36 — Test non parametrici (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/08-inference/36-nonparametric-tests.html

**Tipo di allineamento:** trattazione direttamente pertinente

## Prima di sperimentare
Quale test usare quando due gruppi hanno varianze e numerosità diverse?

## Esperimento nel browser
Con differenza zero confronta Student e Welch per n₁ = 10 e n₂ = 50, poi per n₁ = n₂ = 50.

## Riproducibilità in R
Scarica lo script R generato da StatAtlas mentre il campione è visibile. Eseguilo con lo stesso seed e verifica:
Ripeti i tre test in R con t.test() e una permutazione, e confronta le frequenze di rifiuto.

## Interpretazione e limitazioni
Il disegno (indipendente o appaiato) si decide prima dei dati, non dopo aver visto i p-value.

## Consegna
Riporta: (1) parametri e seed; (2) una previsione; (3) uno screenshot o una tabella; (4) un risultato numerico in R; (5) interpretazione; (6) una limitazione.

## Autovalutazione
- [ ] Ho fissato e dichiarato il seed.
- [ ] Ho distinto dati, stima e risultato teorico.
- [ ] Ho controllato uno stesso output in R.
- [ ] Non ho interpretato come indipendenti checkpoint successivi.

Nota: i collegamenti al corso richiedono la connessione; StatAtlas può funzionare offline.
