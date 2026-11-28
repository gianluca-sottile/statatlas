# Provenienza dei dati geografici — `sicilia-comuni-2026`

**Regola d'uso:** i confini sono reali, i valori mostrati sulle mappe sono **simulati** nel browser e non sono dati osservati. Ogni mappa lo dichiara nel badge «Confini reali ISTAT 2026 · valori simulati, non dati osservati».

| Voce | Valore |
|---|---|
| Fonte | Istat — Confini delle unità amministrative a fini statistici al 1° gennaio 2026, versione generalizzata (`Limiti01012026_g`, strato `Com01012026_g`) |
| Download | https://www.istat.it/storage/cartografia/confini_amministrativi/generalizzati/2026/Limiti01012026_g.zip |
| Licenza | CC BY 4.0 — citare la fonte e indicare le modifiche |
| Data di validità | 1 gennaio 2026 |
| Selezione | `COD_REG = 19` (391 comuni, ordinati per `PRO_COM_T`) |
| CRS sorgente | EPSG:32632 (WGS 84 / UTM 32N, letto dal `.prj`) |
| CRS di disegno e distanze | EPSG:32633 (UTM 33N), metri |
| Semplificazione | archi condivisi, Douglas–Peucker 110 m a estremi fissi, quantizzazione 10 m; anelli che diventerebbero invalidi restano non semplificati (61 archi) |
| Pesi queen / rook | calcolati sulla geometria **originale**, prima della semplificazione: queen = confine in comune anche in un punto; rook = confine condiviso di lunghezza > 1 m |
| Controlli | 391 unità; 383 sull'isola maggiore, 8 isole minori; queen e rook simmetrici; rook ⊆ queen; 5 isolati per contiguità (isole minori non collegate); nessun anello invalido dopo la semplificazione |
| Riquadro Italia | regioni ISTAT semplificate a 4 km, solo per orientamento |
| Hash | SHA-256 dei file sorgente e del file generato in `data/geographies/manifest.json` |

## Rigenerare

```
# cartella Limiti01012026_g/ (zip ISTAT scompattato) nella radice del progetto
python3 scripts/build_geo_data.py      # scrive src/data/geo-sicilia-comuni-2026.js e il manifest
python3 build.py
node tests/test_geo_weights.js
```

Nessun dato viene scaricato in esecuzione: la geometria è incorporata in `index.html` e funziona da `file://`.

## Scelte didattiche

- Le isole minori (Lampedusa e Linosa, Pantelleria, Eolie, Ustica, Egadi) non hanno confini in comune: con W queen/rook sono escluse dall'analisi, mai collegate artificialmente. Si possono includere scegliendo esplicitamente kNN o distanza.
- Lampedusa e Linosa sono disegnate spostate in un riquadro tratteggiato («posizione spostata»); i calcoli usano le coordinate vere.
- Valori simulati: processo SAR (I − ρW)v = ε su W queen standardizzata per riga (ρ = 0,85 / 0 / −0,7) oppure gradiente nord–sud + rumore; riscalati a media 50 e deviazione standard 15 («indice di benessere fittizio»).
