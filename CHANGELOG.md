# Changelog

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
