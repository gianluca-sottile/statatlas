<p align="center">
  <img src="assets/logo.svg" width="112" alt="Logo di StatAtlas">
</p>

<h1 align="center">StatAtlas</h1>

<p align="center"><em>Vedere la statistica mentre accade.</em></p>

<p align="center">
  Atlante interattivo di probabilità, inferenza, modelli statistici, machine learning e statistica spaziale.<br>
  <strong>37 laboratori · 111 sfide · 37 script R · un solo file HTML utilizzabile offline.</strong>
</p>

<p align="center">
  <a href="https://gianluca-sottile.github.io/statatlas/"><strong>Apri StatAtlas</strong></a>
  · <a href="#i-laboratori">Laboratori</a>
  · <a href="#per-i-docenti">Docenti</a>
  · <a href="#riproducibilità-in-r">R</a>
  · <a href="#sviluppo">Sviluppo</a>
  · <a href="README.en.md">English</a>
</p>

<p align="center">
  <img alt="Versione" src="https://img.shields.io/badge/versione-3.0-9A3412">
  <img alt="Lingue" src="https://img.shields.io/badge/lingue-IT%20%2B%20EN-1C1B19">
  <img alt="Offline" src="https://img.shields.io/badge/runtime-offline-1F6F43">
  <img alt="Licenze" src="https://img.shields.io/badge/licenze-MIT%20%2B%20CC%20BY%204.0-6B3E8A">
</p>

## Che cos'è

StatAtlas è un ambiente di apprendimento *esperienziale*: lo studente formula una previsione, modifica i parametri di un esperimento, osserva i risultati e li confronta con la teoria. Non richiede server né account.

- **37 laboratori in otto parti**, dalla descrizione dei dati alla geostatistica, con teoria a due livelli (*Essenziale*, *Avanzato*), esercizi e bibliografia.
- **111 Challenges** (Comprensione, Applicazione, Avanzato) basate su attività sperimentali reali.
- **Esperimenti riproducibili:** seed controllato, Salva/Apri JSON, Copia link, esportazione dello script R dell'esperimento corrente.
- **Bilingue IT/EN** e collegato al corso [From Data to Models with R](https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/).
- **Mappe reali:** i laboratori 32–37 usano i confini ISTAT 2026 dei 391 comuni siciliani (valori sempre simulati e dichiarati tali), con tre livelli Esplora · Comprendi · Approfondisci.
- **Telefono e tablet:** grafici in primo piano, comandi della simulazione sempre nella barra in basso, parametri in un foglio che si chiude toccando fuori.
- **Velocità come in Simul2000:** aggiornamenti al secondo (1–60) e passi per aggiornamento, con il tempo stimato alla fine.
- **Offline:** `index.html` contiene tutto, mappe comprese; solo i link al corso richiedono connessione.

## I laboratori

| | Laboratorio | Che cosa si esplora |
|---|---|---|
| **I · Dati e probabilità** | 01 · Descrivere i dati | Punti trascinabili, media e mediana, boxplot identici con dati diversi, scelta delle classi |
| | 02 · Probabilità condizionata e Bayes | Test diagnostico su mille persone, frequenze attese, prevalenza, rapporto di verosimiglianza |
| | 03 · Distribuzioni e relazioni | 17 leggi, densità e ripartizione, banda DKW, superfici 3D, mappa dei legami tra leggi |
| | 04 · Variabili bivariate | Nuvola con marginali, densità 3D, leggi condizionate, il limite della correlazione |
| | 05 · Metodi di simulazione | Metodo di inversione, integrazione Monte Carlo, confronto delle varianze |
| **II · Campionamento** | 06 · Grandi numeri e limite centrale | Traiettorie della media, medie standardizzate, Berry–Esseen, il controesempio di Cauchy |
| | 07 · Adattamento di un modello | QQ plot con banda esatta, test X² con classi corrette, p-value Monte Carlo |
| **III · Inferenza** | 08 · Media, mediana e massima verosimiglianza | Efficienza e robustezza sugli stessi campioni (Normale, Laplace, Cauchy) |
| | 09 · Verosimiglianza e informazione di Fisher | Dieci modelli, identità di Bartlett, Cramér–Rao, Wald contro rapporto di verosimiglianza |
| | 10 · Intervalli di confidenza | Copertura nominale, esatta e osservata: Z, t, Wald, Wilson, Garwood, pivot χ² |
| | 11 · Test e potenza | Errore di primo tipo, curve di potenza, numerosità campionaria |
| | 12 · Confronto tra due campioni | Student, Welch, dati appaiati e permutazioni sugli stessi dati: livello reale, intervalli, dimensione dell’effetto |
| | 13 · Tabelle di contingenza | Osservato e atteso, χ², Yates, Fisher esatto, V di Cramér, paradosso di Simpson su dati reali |
| **IV · Modelli** | 14 · Regressione interattiva | Punti trascinabili, leverage, distanza di Cook, banda per la media e intervallo di previsione |
| | 15 · Regressione L1, L2, Lp | Criteri di stima a confronto con errori a code pesanti e contaminati |
| | 16 · Modelli lineari generalizzati | Logistica e Poisson, IRLS, distorsione per n piccolo, separazione |
| | 17 · Serie temporali ARMA | ACF e PACF teoriche ed empiriche, radici, stazionarietà e invertibilità |
| **V · Regressione moderna** | 18 · Regressione quantilica | Rette per ogni quantile, perdita asimmetrica, soluzione esatta |
| | 19 · Ridge, lasso ed elastic net | Spazio delle soluzioni, percorsi di regolarizzazione, distorsione–varianza |
| | 20 · PCR e PLS | Componenti scelte per varianza o per legame con y, errore di previsione esatto, numero di componenti |
| | 21 · Regressione non parametrica e spline | Polinomi, spline, P-spline e kernel, gradi di libertà effettivi, validazione incrociata |
| | 22 · Regressione segmentata e breakpoint | Profilo RSS(ψ), breakpoint non identificato, test bootstrap |
| **VI · Apprendimento supervisionato** | 23 · Validazione e overfitting | Training, test e validazione incrociata a K fold |
| | 24 · ROC, soglie e calibrazione | Soglia trascinabile, ROC e precisione, diagramma di affidabilità, costo degli errori |
| | 25 · k vicini più prossimi | Frontiere di decisione, errore di Bayes, limite di Cover–Hart, scelta di k |
| | 26 · Alberi, bagging e random forest | Instabilità di un albero, errore out-of-bag, decorrelazione con mtry |
| | 27 · Gradient boosting | Alberi sequenziali su pseudo-residui, shrinkage, early stopping |
| | 28 · Reti neurali e backpropagation | Rete 2–H–1, forward pass, backpropagation e gradient checking |
| **VII · Riduzione dimensionale e clustering** | 29 · Componenti principali | Scree plot, biplot, ricostruzione, stabilità degli assi |
| | 30 · k-means e clustering gerarchico | Algoritmo di Lloyd, minimi locali, dendrogrammi, indice di Rand corretto |
| | 31 · DBSCAN e confronto tra metodi | Core, bordo e rumore, scelta di ε, confronto con k-means e Ward |
| **VIII · Statistica spaziale** | 32 · Autocorrelazione spaziale e Moran | Comuni siciliani reali: mescola gli stessi valori, cambia il vicinato (queen, rook, kNN, distanza), test per permutazione |
| | 33 · Autocorrelazione locale, hotspot e MAUP | Quadranti descrittivi separati dai test locali, BH/BY, comuni contro province |
| | 34 · Processi puntuali spaziali | Eventi nel confine reale di Palermo, L(r)−r con correzione di bordo, envelope con n fissato, intensità contro interazione |
| | 35 · Variogrammi e campi aleatori | Sensori simulati sull'isola, coppie scelte sulla mappa, classi di distanza con conteggi |
| | 36 · Kriging e disegno dei sensori | Previsione e incertezza come strati distinti, nuovo sensore sullo stesso campo, concentrati contro distribuiti |
| | 37 · Regressione spaziale | Immobili simulati a Palermo e dintorni: residui sulla mappa, CV a blocchi geografici, SAR contro SEM |

Ogni laboratorio segue lo schema *domanda → previsione → esperimento → confronto con la teoria → interpretazione → Riproduci in R*. La velocità si regola come in Simul2000: **aggiornamenti al secondo** (1–60) e **passi per aggiornamento**, con la durata stimata dell'esperimento; nei laboratori 03–11 la numerosità arriva fino a n = 100.000.

## Per i docenti

- **StatAtlas for Teachers:** costruisce percorsi di 1–24 attività scegliendo laboratori, Challenges, consegne e configurazioni salvate. Esporta un progetto docente (JSON, modificabile) e una pagina studenti HTML autonoma. Nessun dato viene raccolto online. Guida: [docs/TEACHERS_GUIDA_PRATICA_IT_EN.md](docs/TEACHERS_GUIDA_PRATICA_IT_EN.md).
- **Materiali per il corso R:** [guida docente e rubriche](docs/MACROFASE_B_GUIDA_DOCENTE.md), [mappatura laboratorio–lezione](docs/MACROFASE_B_MAPPATURA_CORSO.csv), [37 schede studente](docs/schede_studenti_B/).
- **In aula:** proietta l'esperimento, chiedi una previsione e confronta l'esito con la teoria.

## Riproducibilità in R

Il generatore pseudo-casuale riproduce in JavaScript il Mersenne–Twister e l'inversione normale di R. Ogni laboratorio esporta uno script R con i parametri correnti. La catena di collaudo esegue i 37 script in GNU R e comprende 108 confronti numerici R/JavaScript per gli scenari iniziali; i relativi esiti devono essere rigenerati sulla build corrente. Le verifiche teoriche sono documentate nell'[audit formale](docs/AUDIT_FORMALE_TEORICO.md) e nella [matrice delle verifiche](docs/MACROFASE_A_MATRICE_VERIFICHE.csv).

Nei laboratori 32–37 gli script R contengono codici ISTAT, valori simulati, liste dei vicini e seed: riproducono gli stessi numeri con spdep, spatstat, gstat e spatialreg (le permutazioni di localmoran_perm e gli envelope di spatstat usano un flusso casuale diverso e coincidono solo in distribuzione).

Limiti dichiarati: i quadranti LISA sono descrittivi (i test locali sono separati e corretti per confronti multipli); i valori sulle mappe sono simulati, non dati dei comuni; le verifiche automatiche di accessibilità non sono una certificazione WCAG.

## Sviluppo e pubblicazione

HTML, CSS e JavaScript nativi, senza framework né backend. Apri `index.html` per usare il progetto offline. Se modifichi i sorgenti, `python3 build.py` rigenera l’HTML.

Prima di pubblicare, apri `index.html` e l’HTML studenti di esempio direttamente in Safari. Verifica la riproduzione del Lab 17 e apri un percorso studenti offline. Il collaudo automatico usa Chromium e non sostituisce questa prova.

Preparazione una tantum, dalla cartella del progetto (servono Python 3, Node e GNU R):

```sh
python3 -m venv .venv
.venv/bin/pip install playwright numpy scipy
.venv/bin/python -m playwright install chromium
npm install jsdom
Rscript -e 'install.packages(c("tidyverse","quantreg","segmented","cluster","spdep","sf","spatstat","gstat","sp","spatialreg"), repos="https://cloud.r-project.org")'
```

Collaudo completo e pubblicazione:

```sh
sh scripts/collauda_e_pubblica.sh --no-push   # solo collaudo e prova su un clone pulito
sh scripts/collauda_e_pubblica.sh --push      # collaudo, poi un unico commit su main
```

Il comando rigenera dal browser i 37 script R e li esegue in R, esegue i test nel browser a 320–1366 px (italiano e inglese), confronta 108 valori R/JavaScript, verifica che su GitHub non ci siano modifiche successive alla base e pubblica solo se tutto passa. Se si ferma, le ultime righe compaiono nel terminale e il dettaglio è in `COLLAUDO_FINALE_STATATLAS.log`.

Il workflow [StatAtlas QA](.github/workflows/scientific-qa.yml) esegue build e test JavaScript a ogni push. Cronologia: [CHANGELOG.md](CHANGELOG.md).

## Citazione e licenze

**Autore:** Gianluca Sottile, Università degli Studi di Palermo. Metadati: [CITATION.cff](CITATION.cff).

> Sottile, G. (2026). *StatAtlas: un atlante interattivo di probabilità, inferenza, machine learning e statistica spaziale*. https://github.com/gianluca-sottile/statatlas

Ispirato in parte a [Simul2000 di Marcello Chiodi](https://github.com/marcellochiodi/simul2000). Il motore di disegno continuo dei grafici (`src/core/flow.js`), la tecnica degli istogrammi che scivolano e i livelli Canvas incrementali derivano da Simul2000 e sono adattati in StatAtlas con l'autorizzazione del professor Marcello Chiodi.

- **Software:** [MIT](LICENSE)
- **Materiali didattici:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it)
- **Confini amministrativi:** Istat, *Confini delle unità amministrative a fini statistici al 1° gennaio 2026* (CC BY 4.0), selezionati, riproiettati e semplificati: vedi [docs/GEO_DATA_PROVENANCE.md](docs/GEO_DATA_PROVENANCE.md) e [data/geographies/manifest.json](data/geographies/manifest.json).
