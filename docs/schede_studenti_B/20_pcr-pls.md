# StatAtlas — Scheda di laboratorio 20 · PCR e PLS

## Collegamento al corso R
- Lezione 50 — Analisi delle componenti principali (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/11-dimred/50-pca.html
- Lezione 43 — Regressione penalizzata (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/09-regression/43-penalized-regression.html

**Tipo di allineamento:** prerequisiti e concetti di supporto; il metodo specifico può non essere trattato nel corso

## Prima di sperimentare
La componente con più varianza è anche la più utile per prevedere?

## Esperimento nel browser
Confronta il segnale nella prima componente e in una a bassa varianza, con lo stesso seed.

## Riproducibilità in R
Scarica lo script R generato da StatAtlas mentre il campione è visibile. Eseguilo con lo stesso seed e verifica:
Ricostruisci in R le due curve di errore e controlla che coincidano per k = p.

## Interpretazione e limitazioni
Le componenti vanno ricalcolate dentro ogni fold; con unità diverse occorre standardizzare.

## Consegna
Riporta: (1) parametri e seed; (2) una previsione; (3) uno screenshot o una tabella; (4) un risultato numerico in R; (5) interpretazione; (6) una limitazione.

## Autovalutazione
- [ ] Ho fissato e dichiarato il seed.
- [ ] Ho distinto dati, stima e risultato teorico.
- [ ] Ho controllato uno stesso output in R.
- [ ] Non ho interpretato come indipendenti checkpoint successivi.

Nota: i collegamenti al corso richiedono la connessione; StatAtlas può funzionare offline.
