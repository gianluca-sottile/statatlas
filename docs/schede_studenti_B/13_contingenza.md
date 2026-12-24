# StatAtlas — Scheda di laboratorio 13 · Tabelle di contingenza

## Collegamento al corso R
- Lezione 35 — Proporzioni e test chi-quadrato (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/08-inference/35-proportions-chisq.html
- Lezione 21 — Tabelle di frequenza (IT): https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/it/lessons/05-descriptive/21-frequency-tables.html

**Tipo di allineamento:** trattazione direttamente pertinente

## Prima di sperimentare
Un risultato significativo in una tabella indica sempre un legame forte?

## Esperimento nel browser
Fissa V = 0,10 e confronta la frequenza di rifiuto per n = 100 e n = 1.000.

## Riproducibilità in R
Scarica lo script R generato da StatAtlas mentre il campione è visibile. Eseguilo con lo stesso seed e verifica:
Ricalcola in R chisq.test(), fisher.test() e la V di Cramér e confrontali con la tabella.

## Interpretazione e limitazioni
Le celle devono contenere conteggi di unità distinte; il grafico di Simpson usa dati osservazionali reali.

## Consegna
Riporta: (1) parametri e seed; (2) una previsione; (3) uno screenshot o una tabella; (4) un risultato numerico in R; (5) interpretazione; (6) una limitazione.

## Autovalutazione
- [ ] Ho fissato e dichiarato il seed.
- [ ] Ho distinto dati, stima e risultato teorico.
- [ ] Ho controllato uno stesso output in R.
- [ ] Non ho interpretato come indipendenti checkpoint successivi.

Nota: i collegamenti al corso richiedono la connessione; StatAtlas può funzionare offline.
