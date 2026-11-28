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
- **Transizioni continue in tutti i grafici (stato → vista → disegno):** ogni nuovo fotogramma parte dalla geometria mostrata un attimo prima e la raggiunge in ~200 ms con rientro esponenziale: istogrammi che crescono, curve, rette e intervalli che scivolano, assi che si riadattano, traiettorie che si allungano dal loro ultimo punto, nuovi elementi in dissolvenza. Solo grafica: numeri, testi, seed e ordine dei campioni invariati (confronto con la 2.1 sui lab 01, 06, 16, 20, 24). Spente con «riduci movimento» e durante il trascinamento diretto. Nuvole con più di 3000 punti disegnate su canvas dentro l'svg (assi ed etichette restano svg).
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
