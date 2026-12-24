# Changelog

## 3.0 — 24 dicembre 2026

**Sei nuovi laboratori** (37 in tutto, 111 sfide, 37 script R). Tutti hanno le sei tappe, due livelli di teoria, esercizi, tre sfide, scheda studente, versione inglese e script R che riproduce gli stessi numeri.
- **LAB 01 · Descrivere i dati:** punti trascinabili anche da tastiera, media e mediana mentre arrivano i dati, istogramma con cinque regole per le classi, tre insiemi diversi con lo stesso boxplot.
- **LAB 02 · Probabilità condizionata e Bayes:** popolazione esaminata una persona alla volta, albero delle frequenze attese, probabilità prima e dopo uno o due test.
- **LAB 12 · Confronto tra due campioni:** Student, Welch, dati appaiati e permutazioni (differenza o statistica di Welch) sugli stessi campioni; livello e potenza teorici per integrazione numerica; intervalli e g di Hedges.
- **LAB 13 · Tabelle di contingenza:** mosaico con osservato e atteso, χ², Yates, Fisher, V di Cramér; per tabelle 2 × 2 fino a n = 40 le probabilità di rifiuto sono esatte; paradosso di Simpson sui dati reali di Charig e colleghi (1986).
- **LAB 20 · PCR e PLS:** direzioni scelte per varianza o per covarianza con y, errore di previsione calcolato in modo esatto dalla popolazione, numero di componenti per validazione incrociata.
- **LAB 24 · ROC, soglie e calibrazione:** soglia trascinabile, ROC, precisione–sensibilità, diagramma di affidabilità, Brier, pendenza di calibrazione, costo degli errori.

**Numerazione**
- I laboratori sono in ordine didattico da 01 a 37 e i numeri cambiano: 01–05 → 03–07, 06–09 → 08–11, 10–15 → 14–19, 16–18 → 21–23, 19–31 → 25–37. I collegamenti restano validi perché usano il nome del laboratorio (per esempio `#/glm`), non il numero. Le voci precedenti di questo file usano la vecchia numerazione.
- La Parte I si chiama «Dati e probabilità».
- Gli esperimenti salvati (JSON o link) con versioni precedenti vanno rifatti: come sempre sono legati alla build che li ha prodotti.

**Atlante e contenuti**
- Mappa: 19 nuovi legami, per esempio da Bayes alla precisione di un classificatore e dalle tabelle di contingenza alla regressione logistica. Nuove copertine.
- Corso R: collegate anche le lezioni 21 (Tabelle di frequenza) e 22 (Indici di sintesi).
- LAB 16 (GLM): nell'esempio con n = 10 la media delle stime non separate è circa 1,44 (+20%), non 1,41.
- Audit formale: sei nuove schede. Guida docente: percorsi per il corso introduttivo di Statistica e per Statistical Machine Learning.

**Collaudo**
- 108 confronti numerici R/JavaScript (84 nella 2.4), con un gruppo dedicato ai nuovi laboratori; 37 verifiche scientifiche indipendenti in Python.
- `src/core/lab-kit.js`: struttura comune delle sei tappe, usata dai nuovi laboratori.
- I file di collaudo non contengono più il numero dei laboratori nel nome (`verifica/export_r/`, `verifica/valida_tutti.R`, `tests/test_formal_theory.js`…).

## 2.4 — 24 dicembre 2026

**Contenuti scientifici**
- **LAB 04:** corretto l'esercizio Bernoulli(0,35), n = 30: con la correzione di continuità P(x̄ > 0,5) ≈ 0,028 (binomiale esatta 0,030), non 0,06, che corrisponde a P(x̄ ≥ 0,5). Corretta la nota sul logaritmo iterato: per ogni n grande la probabilità che una traiettoria sia fuori dalla banda ±1,96σ/√n resta circa 0,05 e non diminuisce.
- **LAB 08:** ordine dell'errore di copertura degli intervalli bootstrap distinto fra intervalli unilaterali e bilaterali.
- Teoria avanzata: tolto il paragrafo «Verifica empirica mirata», identico in tutti i 31 laboratori a «Lettura dell'esperimento».

**Telefono**
- **Grafici a misura reale:** su schermi stretti l'area di disegno prende le dimensioni del contenitore invece di essere rimpicciolita. I testi passano da circa 6 px a 11–13 px nei 31 laboratori; etichette lunghe a capo, tacche ridotte, nessun testo fuori dal riquadro. Versioni dedicate per i disegni speciali (LAB 02, 03, 17, 19, 21, 22, 24, superfici 3D); la mappa delle leggi del LAB 01 scorre in orizzontale. I grafici si ridisegnano alla rotazione dello schermo.
- **Mappe (LAB 26–31):** nomi dei comuni a dimensione costante; i pulsanti dello zoom stanno sotto la mappa (in riga in alto su computer) e non coprono più Messina; il riquadro Italia non copre più Ragusa.
- La barra delle azioni scorre con la pagina; nel LAB 01 il grafico precede la scheda della legge.

**Fluidità**
- Durante una simulazione i grafici fuori dallo schermo non si ridisegnano e si aggiornano appena rientrano; a simulazione ferma tutti sono completi.
- LAB 19, 20, 22: celle uguali contigue in un solo rettangolo, triangoli in un solo tracciato, voto kNN su griglia con vettori piatti (`SA.ml.voteGrid`, stesse classi di `nearest()`, parità comprese).
- La barra dei comandi mobile legge la geometria della pagina al massimo 5 volte al secondo.

**Uso e accessibilità**
- Il pulsante iniziale dice «Avvia» anche nei laboratori che mostrano subito il primo campione.
- La ricerca guarda anche nei testi dei laboratori (per esempio «bootstrap») e lo segnala.
- **Tastiera:** punti dei LAB 10 e 14, stima dei minimi quadrati del LAB 15 e punto interrogato del LAB 19 si spostano con le frecce (Pag su/giù cambia punto, Invio aggiunge, Canc elimina).
- Tabelle scorrevoli raggiungibili da tastiera; nome a tutte le schede dei grafici (LAB 13); alone di contrasto sui testi dentro i grafici; tolto un «null» dalla legenda del LAB 24.

## 2.3 — 1 dicembre 2026

- **Velocità con il modello di Simul2000** (M. Chiodi, con autorizzazione): il cursore astratto 0–100 è sostituito da due comandi concreti, *aggiornamenti al secondo* (1–60) e *passi per aggiornamento*, con la durata stimata fino alla fine dell'esperimento. All'apertura i passi per aggiornamento sono proposti in modo che l'esperimento completo duri circa 25 s; i laboratori a campione singolo (10, 11, 12, 14, 17) mantengono un campione per volta. Il grafico si ridisegna una volta per aggiornamento, mentre gli istogrammi continuano a scivolare a ogni fotogramma, come in Simul2000. Al massimo 4 aggiornamenti per fotogramma, senza recupero dell'arretrato. La velocità non entra più negli esperimenti salvati (JSON/link), perché non è un parametro statistico.
- **Strato fisso degli assi:** i grafici SVG conservano griglia, tacche e testi quando scala, dimensioni, tema e lingua non cambiano, e ridisegnano solo i dati.
- **Trascinamento:** spostamento di punti e rotazione 3D aggiornati al massimo una volta per fotogramma (LAB 10, 14, 15, 19, 24 e superfici 3D).
- **LAB 05:** banda esatta del QQ plot e punti calcolati una volta per stato delle statistiche, invece che a ogni fotogramma; durante la corsa i quantili Beta si riusano finché n non cresce oltre il 10% e a simulazione ferma la banda è sempre quella esatta.
- **LAB 04 (TCL):** come in `simul_medie.html`, istogramma di tutte le singole osservazioni generate sopra la densità della popolazione, accanto alla distribuzione delle medie.
- **LAB 10:** come in `simul_regressione.html`, le rette stimate nei campioni precedenti restano sullo sfondo (disattivabili) e un nuovo istogramma mostra l'intercetta stimata con la sua legge esatta.
- Test aggiornati: `test_speed_slider.js` (nuovo modello) e i collaudi browser della velocità e del motore grafico.
- **Pannelli secondari alla stessa velocità** (LAB 16, 17, 18, 19, 20, 21, 22, 23, 24 e 3D dei LAB 01–02): erano ridisegnati solo ogni 2–12 fotogrammi; ora ogni grafico si aggiorna a ogni aggiornamento della simulazione. Solo tabelle e testi restano limitati a 5 volte al secondo (`run.due`).
- **LAB 04 · grandi numeri:** testo dinamico in linguaggio semplice, 200 traiettorie aggiuntive (generatore separato: le 4 traiettorie e lo script R non cambiano), curva della quota di medie lontane da μ più di ε con il limite di Čebyšëv, istogramma delle 200 medie che si stringe attorno a μ; ε regolabile. Con la Cauchy la quota non scende.
- **LAB 13 (e grafici canvas dei LAB 03, 10, 12):** la finestra della serie scorre in modo continuo fino all'aggiornamento successivo. Corretto un difetto del motore `core/flow.js`: quando un disegno chiedeva un nuovo fotogramma, il ciclo ne prenotava un secondo, e le catene di `requestAnimationFrame` si moltiplicavano a ogni fotogramma (nel LAB 13 oltre 9.000 richieste al secondo invece di 60). Era la causa principale degli scatti.
- **Esperimenti salvati nei laboratori 26–31:** Salva/Apri JSON e Copia link rifiutavano gli stati dei laboratori su confini ISTAT («Invalid spatial data»), perché il controllo accettava solo il vecchio formato a punti. Ora sono accettati gli stati `geo-…-vN`, convalidati dal laboratorio; nel LAB 30 si conserva anche la cella in anteprima, che entra nel codice R.
- **Collaudo:** corretto `scripts/collauda_e_pubblica.sh`, che in caso di errore ricopiava il log dentro sé stesso all'infinito; ora controlla subito le dipendenze. I test del vecchio «spatial studio» sono rimossi (restano nella cronologia Git) e sostituiti da `tests/test_geo_labs_browser.py`; aggiornati i test mobile, Challenges, pedagogia, esperimenti ed esportazioni R per i laboratori su confini ISTAT.
- **Spaziature:** i grafici aggiuntivi del LAB 04 hanno la stessa distanza degli altri pannelli; nei laboratori spaziali (26–31) la distanza fra mappa e pannelli laterali è uniformata a 16 px come nei laboratori 01–25.
- **LAB 25:** default n = 250 ed ε = 0,25 (con n = 50 e ε = 0,2 DBSCAN dava ARI ≈ 0,03); ora ARI 0,98 contro 0,12 di k-means e 0,39 di Ward. Esempio svolto aggiornato.
- **Smartphone:** i grafici precedono il pannello dei parametri; la barra inferiore ha un quinto tasto «Parametri» che apre il pannello in un foglio a scomparsa dal basso, richiudibile toccando ovunque fuori (o con Esc). Guida, approfondimenti, Challenges, codice R e pannello docenti si aprono come fogli che lasciano scoperta la parte alta dello schermo: un tocco lì li chiude.

## 2.2.3 — 30 novembre 2026

- Pacchetto ripulito: esportazioni R rigenerate durante il collaudo, documentazione storica ridondante rimossa e verifica da tastiera della mappa aggiornata per i controlli mobile.

- LAB 12: coppie (β̂₀, β̂₁) su Canvas con ellissi asintotiche di distribuzione campionaria, informazioni sulla quota di stime finite e istogramma dell'intercetta. Export CSV, PNG e codice R aggiornati.
- LAB 13: istogramma adattivo aggiornato incrementalmente, scala della serie intera con margine, misure Canvas in cache e scorrimento interpolato della finestra. RNG, serie e autocorrelazioni rimangono numericamente invariati.
- Confronto documentato dei grafici di Simul2000 e test aggiuntivi di matematica, cache e browser.

## 2.2.2 — 30 novembre 2026

- Contatori espliciti nelle simulazioni, con unità appropriate per repliche, alberi, epoche, permutazioni e punti; completamento cooperativo e velocità iniziale più sostenuta.
- Dimensioni n standard nei LAB 10–12 e 14–25, nuovi default e vincoli numerici per spline, fold e clustering con n piccolo; nel LAB 09 δ = 0,2.
- Default 10.000 per le coppie bivariate, le traiettorie/repliche LGN-TCL e le osservazioni del LAB 05; B = 1.000 nei LAB 18–21, 1.000 epoche nel LAB 22.
- Griglia desktop riallineata nel LAB 10; ridotti i ridisegni nei LAB 21 e 25. Test dedicati ai default, ai contatori e ai casi n piccolo e gate browser su 25 laboratori animati.

## 2.2.1 — 30 novembre 2026

- **Integrazione grafica Simul2000 consolidata:** nel LAB 03 la nuvola Monte Carlo usa livelli Canvas incrementali separati per successi e insuccessi, ricostruiti correttamente al cambio di dimensione, tema, funzione, dati o finestra visibile; il renderer preserva risultati statistici e finestra didattica degli ultimi 1.500 punti.
- **Conteggi incrementali:** marginali del LAB 02 e istogramma stazionario del LAB 13 sono aggiornati durante la generazione invece di essere ricalcolati integralmente a ogni disegno; verificata l'identità con il ricalcolo completo e, a seed fissato, con la versione 2.2.
- **Esportazione e ciclo di vita:** l'export PNG compone figure Canvas e SVG; osservatori e listener del motore grafico vengono scollegati al cambio di laboratorio, evitando lavoro residuo dopo navigazioni ripetute.
- **Release gate grafico:** nuovo collaudo browser sui 31 laboratori, Canvas Monte Carlo e ARMA sotto carico, export PNG, zoom, ridimensionamento e navigazioni ripetute; il gate è obbligatorio per la pubblicazione.
- **Consegna unica:** `scripts/collauda_e_pubblica.sh` esegue l'intera accettazione, il dry-run in un clone pulito e, con `--push`, un unico commit su `main`.
- Componenti adattati da Simul2000 con l'autorizzazione del professor Marcello Chiodi; attribuzione resa esplicita nell'interfaccia e nella documentazione.

## 2.2 — 28 novembre 2026

- **Cartografia reale (Macrofase B):** confini ISTAT al 1/1/2026 dei 391 comuni siciliani incorporati nel file (nessun fetch), CRS EPSG:32633, archi condivisi semplificati senza rompere la topologia; pesi queen/rook calcolati sulla geometria originale; kNN e distanza sui centroidi metrici. Renderer SVG offline con zoom, ricerca accessibile, scala, riquadro Italia e badge «Confini reali ISTAT 2026 · valori simulati, non dati osservati». Provenienza in `data/geographies/manifest.json` e `docs/GEO_DATA_PROVENANCE.md`.
- **LAB 26 Moran riprogettato (pilota Macrofase C):** domanda, previsione, azione sulla mappa (mescola gli stessi valori, crea un gruppo simile, cambia vicinato), grafico di Moran collegato alla mappa, distribuzione di permutazione, tabella teoria/simulazione, tre livelli Esplora/Comprendi/Approfondisci, codice R spdep con stessi valori, stesso W e stesse permutazioni; nuove Challenges e stato JSON `geo-moran-v1`.
- **LAB 27–31 riprogettati (Macrofase C completata):** stessa struttura in sei scene e tre livelli, valori sempre dichiarati simulati.
  - 27 LISA: quadranti (descrittivi) separati dalla mappa di significatività; permutazione condizionata, α, BH/BY, falsi positivi attesi; MAUP comuni → province.
  - 28 Processi puntuali: finestra = confine reale del comune di Palermo; generazione progressiva con pausa per la previsione; KDE; L di Ripley con correzione border; envelope e test MAD condizionati a n, nullo CSR o Poisson inomogeneo.
  - 29 Variogrammi: sensori simulati sull'isola, coppie scelte sulla mappa, classi esplicite con conteggi, spostamento di sensori sullo stesso campo latente, modello vero e trend.
  - 30 Kriging: un'unica realizzazione del campo; previsione e incertezza come strati distinti; anteprima prima di aggiungere un sensore; pesi di kriging; concentrati contro distribuiti; errore e copertura rispetto alla verità simulata.
  - 31 Regressione spaziale: immobili simulati a Palermo e comuni confinanti; retta OLS con esclusione di punti, residui sulla mappa, modello con posizione, CV casuale contro blocchi geografici, SAR e SEM distinti.
- **Macrofase A (fluidità, tutti i lab):** runner con budget di calcolo per frame (~10 ms, passi in coda invece di frame bloccati), errori dichiarati con messaggio invece di blocchi silenziosi, nessun recupero di passi a scheda nascosta, annuncio di completamento accessibile; colori del tema letti una volta per tema (≈ 20% di tempo in meno nei lab pesanti, stessi numeri); sostituzione atomica dei grafici svg (niente salti di layout); `core/animation.js` per transizioni solo grafiche con `prefers-reduced-motion`; aggiornamenti costosi dei lab spaziali limitati nel tempo e permutazioni più rapide per impostazione (LAB 27: 499 permutazioni in circa 2 s invece di 17).
- **LAB 28:** la pausa a metà generazione (prima ambigua: sembrava un blocco) ora compare solo con «Avvia», una volta, con la domanda di previsione nella scheda dei risultati e ripresa automatica dopo la risposta o con «Salta e continua»; «Completa» e «Un evento» non si fermano.
- **Istogrammi che scivolano (metodo di Simul2000):** nei laboratori con distribuzioni campionarie (03, 04, 06, 07, 09, 10, 11, 12, 14, 17, 18, 23, 02, 05) le barre inseguono le altezze esatte con rientro esponenziale nel tempo (costante 0,09 s), come nel modulo delle medie di Simul2000; conteggi, tabelle e codice R restano esatti. Sostituisce l'interpolazione generica tra fotogrammi provata in precedenza (ritirata: abbinava elementi diversi e produceva movimenti spuri e lampeggi).
- **LAB 10 · ellissi di equiprobabilità e motore di Simul2000:** nuovo grafico delle coppie (β̂₀, β̂₁) con le ellissi al 50, 80, 95 e 99% di N((β₀, β₁), σ²(XᵀX)⁻¹) (esatte con errori normali) e la quota di coppie dentro l'ellisse al 95%. Disegnato con `core/flow.js`, motore ripreso con autorizzazione da Simul2000 (simul_regressione.html): canvas a risoluzione del dispositivo, strato permanente per le coppie già simulate, ultimo campione che scivola dal precedente (punti, retta e coppia di stime) per min(600, 900/velocità·1,6) ms, un solo ciclo rAF. Script R con intercette, ellissi e controllo della copertura.
- **LAB 13 rimodellato sul modulo ARMA di Simul2000:** quattro finestre su canvas (serie parziale che scorre, autocorrelazioni semplici e parziali empiriche con le teoriche e vista a tabella, serie intera su strato permanente con la finestra evidenziata, istogramma dei valori che scivola verso la normale teorica N(0, γ(0))); modello esteso ad ARMA(2, 2) con θ₂ e ARIMA(2, 1, 2); lunghezze fino a 100.000 valori (circa mezzo secondo con «Completa»), velocità iniziale circa 100 valori al secondo; autocovarianze aggiornate a ogni valore con somme incrementali, identiche al calcolo diretto e ad acf() di R; radici reciproche AR e MA accanto alla tabella teorica; script R aggiornato (θ₂, integrazione).
- **Disposizione dei grafici uniforme (lab 01–25):** altezza massima comune per tutti i grafici (centrati, senza deformazioni); con tre o più grafici griglia a due colonne sugli schermi larghi (il primo a tutta riga se dispari), comprese le coppie dei lab 22–25 sciolte nella griglia; su smartphone nastro orizzontale scorrevole, un grafico alla volta a tutta larghezza, con le etichette dei grafici in alto; pannello dei controlli più compatto. Ingrandimento ⤢ invariato su ogni grafico.
- **Motore di Simul2000 esteso ai laboratori con simulazioni:** dopo ogni passo l'ultima stima, la retta o la curva stimata, i punti dell'ultimo campione a x fissati, i centri di k-means, gli intervalli che scorrono e le barre dello scree plot scivolano dalla posizione precedente per min(600, 900/velocità·1,6) ms (elementi marcati `data-flow`, abbinati per chiave, mai per posizione). Lab 04, 06, 08, 10, 11, 12, 14, 17, 23, 24; istogrammi che scivolano in tutti quelli con distribuzioni campionarie. Con «Completa» nessuna animazione.
- **Velocità iniziale 15** (circa 10 passi al secondo, come il modulo delle medie di Simul2000) invece di 25 (30 al secondo); 8 (circa 4,7 campioni al secondo) nei laboratori di regressione 10, 11, 12, 14, 17, come la regressione di Simul2000; 70 per le permutazioni dei lab 26–27.
- **Asse verticale che scivola** durante la simulazione nei lab 01 e 07 (a simulazione ferma l'asse è quello esatto).
- **Mappa dei laboratori su smartphone:** al posto della tavola a colonne illeggibile, elenco per parti richiudibili; toccando un laboratorio si vedono i legami (da dove viene, dove porta, perché), ciascuno toccabile, e il pulsante per aprirlo. Su tablet il primo tocco mostra i legami e il secondo apre.
- **LAB 31, livello Approfondisci:** «Stima SAR e SEM» ora spiega prima che cosa stima e mostra subito, sotto il pulsante, il confronto OLS/SEM/SAR (pendenza, λ e ρ, Moran dei residui, AIC con il modello preferito evidenziato), gli impatti diretti e di ricaduta del SAR, la mappa delle innovazioni del SEM e il grafico della verosimiglianza in funzione di λ e ρ.
- **Mobile e tablet (≤ 900 px):** nei lab 26–31 barra fissa in basso con i comandi principali del livello scelto (inoltra i pulsanti originali, ne rispecchia stato ed etichette) e schede laterali richiudibili; nei lab 01–25 trasporto persistente esteso ai tablet e pannello «Controlli» richiudibile con Avvia/Passo/Completa sempre visibili. Le barre spariscono sotto Challenges, codice R, teoria e menu.
- Nuovo `core/geo-lab-kit.js` (geometria nei poligoni reali, griglia dell'isola, campo latente, UI comune); renderer con vista su un sottoinsieme di comuni e livello sovrapposto. `spatial-unified.js` e `spatial-studio.js` non sono più inclusi nella build.

## 2.1 — novembre 2026

- **Edizione inglese:** guide, teoria a due livelli, esempi, esercizi e 93 Challenges in inglese; link al corso R in IT/EN.
- **Esperimenti riproducibili:** Salva/Apri JSON e Copia link nei 31 laboratori, con controllo della compatibilità della build.
- **StatAtlas for Teachers:** percorsi di 1–24 attività, progetto docente JSON e pagina studenti HTML autonoma; guida d'uso IT/EN.
- **Integrazione con *From Data to Models with R*:** 62 collegamenti a 29 lezioni, 31 schede studente, guida docente.
- **Interfaccia:** barra dei laboratori riorganizzata (Guida · Approfondisci · Mettiti alla prova · Corso R · Codice R · Salva/Condividi), comandi di simulazione contestuali su smartphone.
- **Simulazioni:** cursore di velocità continuo 0–100; numerosità fino a 100.000 nei laboratori 01–09; copertura esatta binomiale/Poisson nel LAB 08.
- **Statistica spaziale (26–31):** interfaccia unificata con una sola mappa e dati modificabili.
- **Verifiche:** audit formale dei 31 laboratori, validatore R unico (31/31), 84 confronti numerici R/JavaScript; CI leggera su GitHub.

## 2.0.0 — 14/11/2026

- Estensione a **31 laboratori in otto parti**: apprendimento supervisionato (18–22), riduzione dimensionale e clustering (23–25), statistica spaziale (26–31).
- Guida «Come usare il laboratorio», sezioni Essenziale/Avanzato ampliate, esercizi e bibliografia.
- Interfaccia ottimizzata per smartphone e tablet.
- Test numerici JavaScript, smoke test browser e verifiche R per i nuovi moduli.

## 1.x — 10–13/11/2026

- 1.14: formule tipografiche e nuovo formato delle schede.
- 1.12–1.13: Parte VIII iniziale, laboratori 17–24 verificati in R.
- 1.5–1.11: Parti V–VII (regressione moderna, apprendimento supervisionato, PCA).
- 1.0–1.4: prime parti dell'atlante (probabilità, campionamento, inferenza, modelli), revisione grafica e terminologica.
