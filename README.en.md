<p align="center">
  <img src="assets/logo.svg" width="112" alt="StatAtlas logo">
</p>

<h1 align="center">StatAtlas</h1>

<p align="center"><em>See statistics as it happens.</em></p>

<p align="center">
  An interactive atlas of probability, inference, statistical models, machine learning and spatial statistics.<br>
  <strong>31 labs · 93 challenges · 31 R scripts · one HTML file that works offline.</strong>
</p>

<p align="center">
  <a href="https://gianluca-sottile.github.io/statatlas/"><strong>Open StatAtlas</strong></a>
  · <a href="#for-teachers">Teachers</a>
  · <a href="#reproducibility-in-r">R</a>
  · <a href="#development">Development</a>
  · <a href="README.md">Italiano</a>
</p>

## What it is

StatAtlas is an *experiential* learning environment: students make a prediction, change the parameters of an experiment, watch the results and compare them with theory. No server or account is needed.

- **31 labs in eight parts**, from distributions to geostatistics, with two-level theory (*Essentials*, *Advanced*), exercises and references.
- **93 Challenges** (Understanding, Application, Advanced) built on real experimental activity.
- **Reproducible experiments:** controlled seeds, Save/Open JSON, Copy link, and export of the R script for the current experiment.
- **Bilingual IT/EN**, linked to the course [From Data to Models with R](https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/).
- **Real maps:** labs 26–31 use the ISTAT 2026 boundaries of Sicily's 391 municipalities (values are always simulated and labelled as such), with three levels Explore · Understand · Go deeper.
- **Phones and tablets:** charts first, simulation controls always in a bottom bar, parameters in a sheet that closes when you tap outside it.
- **Speed as in Simul2000:** updates per second (1–60) and steps per update, with the estimated time to the end.
- **Offline:** `index.html` contains everything, maps included; only course links need a connection.

The English edition is a self-contained scientific edition, not a line-by-line translation of every Italian paragraph; some dynamic plot annotations may keep the original terminology.

## The labs

I Probability (01–03) · II Sampling (04–05) · III Inference (06–09) · IV Models (10–13) · V Modern regression (14–17) · VI Supervised learning (18–22) · VII Dimension reduction and clustering (23–25) · VIII Spatial statistics (26–31). The full table is in the [Italian README](README.md#i-laboratori).

Each lab follows *question → prediction → experiment → comparison with theory → interpretation → Reproduce in R*.

## For teachers

- **StatAtlas for Teachers** builds learning paths of 1–24 steps from labs, Challenges and saved configurations. It exports an editable teacher project (JSON) and a standalone student page (HTML). No data is collected online. Guide: [docs/TEACHERS_GUIDA_PRATICA_IT_EN.md](docs/TEACHERS_GUIDA_PRATICA_IT_EN.md).
- **R course materials** (Italian): [teacher guide](docs/MACROFASE_B_GUIDA_DOCENTE.md), [lab–lesson map](docs/MACROFASE_B_MAPPATURA_CORSO.csv), [31 student worksheets](docs/schede_studenti_B/).

## Reproducibility in R

The pseudo-random generator reproduces R's Mersenne–Twister and normal inversion in JavaScript. Every lab exports an R script with the current parameters. The release checks run all 31 scripts in GNU R and include 84 numerical R/JavaScript comparisons for labs 01–25; their results must be regenerated for the current build. See the [formal audit](docs/AUDIT_FORMALE_TEORICO_31.md) and the [verification matrix](docs/MACROFASE_A_MATRICE_VERIFICHE.csv).

In labs 26–31 the R scripts embed ISTAT codes, simulated values, neighbour lists and seeds and reproduce the same numbers with spdep, spatstat, gstat and spatialreg (localmoran_perm and spatstat envelopes use a different random stream and agree in distribution only).

Stated limits: LISA quadrants are descriptive (local tests are separate and adjusted for multiple comparisons); map values are simulated, not municipal data; automated accessibility checks are not a WCAG certification.

## Development and publishing

The project uses plain HTML, CSS and JavaScript, with no backend. Open `index.html` to use it offline. If you edit the sources, run `python3 build.py` to rebuild the HTML.

Before publishing, open `index.html` and the example student HTML directly in Safari. Verify Lab 13 playback and the offline student path. The automated checks use Chromium and do not replace this check.

One-off setup from the project folder (Python 3, Node and GNU R required):

```sh
python3 -m venv .venv
.venv/bin/pip install playwright numpy scipy
.venv/bin/python -m playwright install chromium
npm install jsdom
Rscript -e 'install.packages(c("tidyverse","quantreg","segmented","cluster","spdep","sf","spatstat","gstat","sp","spatialreg"), repos="https://cloud.r-project.org")'
```

Full acceptance and publication:

```sh
sh scripts/collauda_e_pubblica.sh --no-push   # acceptance and dry run on a clean clone only
sh scripts/collauda_e_pubblica.sh --push      # acceptance, then a single commit to main
```

The command regenerates the 31 R scripts from the browser and runs them in R, runs browser tests at 320–1366 px (Italian and English), compares 84 R/JavaScript values, checks that GitHub has no changes newer than the base and publishes only if everything passes. If it stops, the last lines are printed in the terminal and details are in `COLLAUDO_FINALE_STATATLAS.log`.

History: [CHANGELOG.md](CHANGELOG.md).

## Citation and licences

**Author:** Gianluca Sottile, University of Palermo. Metadata: [CITATION.cff](CITATION.cff).

Partly inspired by [Simul2000 by Marcello Chiodi](https://github.com/marcellochiodi/simul2000). The continuous graphics engine, smoothly moving histograms and incremental Canvas layers are adapted for StatAtlas with Professor Marcello Chiodi's permission.

- **Software:** [MIT](LICENSE)
- **Teaching materials:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Administrative boundaries:** Istat, *Confini delle unità amministrative a fini statistici al 1° gennaio 2026* (CC BY 4.0), selected, reprojected and simplified: see [docs/GEO_DATA_PROVENANCE.md](docs/GEO_DATA_PROVENANCE.md).
