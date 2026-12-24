# StatAtlas — Scheda di laboratorio 24 · ROC, soglie e calibrazione

## Collegamento al corso R
- Lezione 41 — Regressione logistica (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/09-regression/41-logistic-regression.html
- Lezione 49 — Confrontare e scegliere i modelli (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/10-ml/49-model-comparison.html

**Tipo di allineamento:** prerequisiti e concetti di supporto; il metodo specifico può non essere trattato nel corso

## Prima di sperimentare
Un modello con AUC alta dichiara sempre probabilità affidabili?

## Esperimento nel browser
Confronta «Calibrate» e «Troppo estreme» con lo stesso seed: guarda ROC e diagramma di affidabilità.

## Riproducibilità in R
Scarica lo script R generato da StatAtlas mentre il campione è visibile. Eseguilo con lo stesso seed e verifica:
Ricalcola in R AUC, Brier e pendenza di calibrazione e confrontali con la tabella.

## Interpretazione e limitazioni
La soglia va scelta su dati diversi da quelli usati per valutare il modello.

## Consegna
Riporta: (1) parametri e seed; (2) una previsione; (3) uno screenshot o una tabella; (4) un risultato numerico in R; (5) interpretazione; (6) una limitazione.

## Autovalutazione
- [ ] Ho fissato e dichiarato il seed.
- [ ] Ho distinto dati, stima e risultato teorico.
- [ ] Ho controllato uno stesso output in R.
- [ ] Non ho interpretato come indipendenti checkpoint successivi.

Nota: i collegamenti al corso richiedono la connessione; StatAtlas può funzionare offline.
