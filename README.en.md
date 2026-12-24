<p align="center">
  <img src="assets/logo.svg" width="112" alt="StatAtlas logo">
</p>

<h1 align="center">StatAtlas</h1>

<p align="center"><em>See statistics as it happens.</em></p>

<p align="center">
  An interactive atlas of probability, inference, statistical models, machine learning and spatial statistics.<br>
  <strong>37 labs · 111 challenges · 37 R scripts · one HTML file that works offline.</strong>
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

- **37 labs in eight parts**, from describing data to geostatistics, with two-level theory (*Essentials*, *Advanced*), exercises and references.
- **111 Challenges** (Understanding, Application, Advanced) built on real experimental activity.
- **Reproducible experiments:** controlled seeds, Save/Open JSON, Copy link, and export of the R script for the current experiment.
- **Bilingual IT/EN**, linked to the course [From Data to Models with R](https://gianluca-sottile.github.io/An-R-Tutorial-for-Beginners/).
- **Real maps:** labs 32–37 use the ISTAT 2026 boundaries of Sicily's 391 municipalities (values are always simulated and labelled as such), with three levels Explore · Understand · Go deeper.
- **Phones and tablets:** charts first, simulation controls always in a bottom bar, parameters in a sheet that closes when you tap outside it.
- **Speed as in Simul2000:** updates per second (1–60) and steps per update, with the estimated time to the end.
- **Offline:** `index.html` contains everything, maps included; only course links need a connection.

The English edition is a self-contained scientific edition, not a line-by-line translation of every Italian paragraph; some dynamic plot annotations may keep the original terminology.

## The labs

| | Lab | What you explore |
|---|---|---|
| **I · Data and probability** | 01 · Describing data | Mean, median, quartiles, histogram and boxplot on points you can drag: what a summary keeps and what it loses. |
|  | 02 · Conditional probability and Bayes | A diagnostic test on a thousand people: sensitivity, specificity, prevalence and the probability of being ill after a positive result. |
|  | 03 · Distributions and their relationships | Seventeen probability laws: probability mass or density, cumulative distribution, inversion sampling and relationships among models. |
|  | 04 · Bivariate random variables | Joint dependence, marginals, conditional distributions, a three-dimensional density and the limits of correlation. |
|  | 05 · Monte Carlo simulation methods | Inverse-transform sampling, integration by random sampling and variance reduction. |
| **II · Sampling** | 06 · Law of large numbers and central limit theorem | Trajectories of sample means, standardized sampling distributions and a Cauchy counterexample. |
|  | 07 · Assessing model fit | Histograms, quantile plots, exact bands, grouped chi-square diagnostics and simulation-based p-values. |
| **III · Statistical inference** | 08 · Mean, median and maximum-likelihood estimators | Repeated sampling to compare bias, variability, efficiency and robustness for location estimators. |
|  | 09 · Likelihood and Fisher information | Log-likelihood, score, observed curvature, expected information and asymptotic inference across ten model families. |
|  | 10 · Confidence intervals and coverage | Nominal, exact and empirical coverage for normal means, binomial proportions, Poisson rates and variances. |
|  | 11 · Hypothesis testing and power | Rejection regions, type-I errors, alternatives and statistical power in a Z-test. |
|  | 12 · Comparing two samples | Student, Welch, paired data and permutations on the same data: which test keeps the 5% promise, and how large the difference is. |
|  | 13 · Contingency tables | Observed and expected counts, χ², Fisher’s exact test, Cramér’s V and Simpson’s paradox on real data. |
| **IV · Statistical models** | 14 · Interactive linear regression | Drag observations, examine leverage and Cook’s distance, and distinguish confidence bands from prediction intervals. |
|  | 15 · L1, L2 and Lp regression | Loss functions, outliers, efficiency and the trade-off between robustness and precision. |
|  | 16 · Generalized linear models | Logistic and Poisson regression, likelihood-based fitting, separation and sampling uncertainty. |
|  | 17 · ARMA time-series models | Simulation, empirical and theoretical ACF/PACF, stationarity and invertibility. |
| **V · Modern regression** | 18 · Quantile regression | Conditional quantiles, asymmetric check loss and robustness to outliers. |
|  | 19 · Ridge, lasso and elastic net | Regularization paths, coefficient shrinkage, sparsity and bias–variance compromise. |
|  | 20 · PCR and PLS | Many correlated predictors, a few combinations: choose them by their variance or by their link with the response? |
|  | 21 · Nonparametric regression and splines | Polynomial, spline and kernel smoothing; complexity, effective degrees of freedom and cross-validation. |
|  | 22 · Segmented regression and change points | Piecewise-linear trends, unknown breakpoints, profile residual sums of squares and bootstrap tests. |
| **VI · Supervised learning** | 23 · Validation and overfitting | Training error, test error, cross-validation, hyperparameter selection and data leakage. |
|  | 24 · ROC, thresholds and calibration | A threshold to drag, ROC, precision and reliability: ranking cases well and stating honest probabilities are different qualities. |
|  | 25 · k-nearest neighbours | Local classification, decision boundaries, choosing k and feature scaling. |
|  | 26 · Decision trees, bagging and random forests | Recursive splits, bootstrap aggregation, out-of-bag error and randomized feature selection. |
|  | 27 · Gradient boosting | Sequential trees fitted to loss gradients, shrinkage, learning rate and early stopping. |
|  | 28 · Neural networks and backpropagation | Feedforward computation, gradients, initialization, learning rate and overfitting in a small network. |
| **VII · Dimension reduction and clustering** | 29 · Principal component analysis | Directions of maximal variance, eigenvalues, reconstruction and component stability. |
|  | 30 · k-means and hierarchical clustering | Lloyd iterations, local minima, linkage criteria and comparison with generating groups. |
|  | 31 · DBSCAN and clustering comparisons | Density-based clusters, core and border points, noise, ε and minimum points. |
| **VIII · Spatial statistics** | 32 · Spatial autocorrelation and Moran’s I | Spatial weights, spatial lags, Moran scatterplots and randomization-based tests. |
|  | 33 · Local spatial autocorrelation and hotspots | Local Moran statistics, HH/LL/HL/LH quadrants and the modifiable areal unit problem. |
|  | 34 · Spatial point processes | Poisson, clustered and inhibitive point patterns; intensity, Ripley’s K and CSR envelopes. |
|  | 35 · Variograms and random fields | Empirical semivariograms, covariance models, nugget, range and anisotropy. |
|  | 36 · Kriging and sensor design | Spatial prediction, simple and ordinary kriging, uncertainty and comparison with inverse-distance weighting. |
|  | 37 · Spatial regression: SAR and SEM | Spatial dependence in outcomes or errors, spatial multipliers and geographic cross-validation. |

Each lab follows *question → prediction → experiment → comparison with theory → interpretation → Reproduce in R*.

## For teachers

- **StatAtlas for Teachers** builds learning paths of 1–24 steps from labs, Challenges and saved configurations. It exports an editable teacher project (JSON) and a standalone student page (HTML). No data is collected online. Guide: [docs/TEACHERS_GUIDA_PRATICA_IT_EN.md](docs/TEACHERS_GUIDA_PRATICA_IT_EN.md).
- **R course materials** (Italian): [teacher guide](docs/MACROFASE_B_GUIDA_DOCENTE.md), [lab–lesson map](docs/MACROFASE_B_MAPPATURA_CORSO.csv), [37 student worksheets](docs/schede_studenti_B/).

## Reproducibility in R

The pseudo-random generator reproduces R's Mersenne–Twister and normal inversion in JavaScript. Every lab exports an R script with the current parameters. The release checks run all 37 scripts in GNU R and include 108 numerical R/JavaScript comparisons for labs 01–31; their results must be regenerated for the current build. See the [formal audit](docs/AUDIT_FORMALE_TEORICO.md) and the [verification matrix](docs/MACROFASE_A_MATRICE_VERIFICHE.csv).

In labs 32–37 the R scripts embed ISTAT codes, simulated values, neighbour lists and seeds and reproduce the same numbers with spdep, spatstat, gstat and spatialreg (localmoran_perm and spatstat envelopes use a different random stream and agree in distribution only).

Stated limits: LISA quadrants are descriptive (local tests are separate and adjusted for multiple comparisons); map values are simulated, not municipal data; automated accessibility checks are not a WCAG certification.

## Development and publishing

The project uses plain HTML, CSS and JavaScript, with no backend. Open `index.html` to use it offline. If you edit the sources, run `python3 build.py` to rebuild the HTML.

Before publishing, open `index.html` and the example student HTML directly in Safari. Verify Lab 17 playback and the offline student path. The automated checks use Chromium and do not replace this check.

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

The command regenerates the 37 R scripts from the browser and runs them in R, runs browser tests at 320–1366 px (Italian and English), compares 108 R/JavaScript values, checks that GitHub has no changes newer than the base and publishes only if everything passes. If it stops, the last lines are printed in the terminal and details are in `COLLAUDO_FINALE_STATATLAS.log`.

History: [CHANGELOG.md](CHANGELOG.md).

## Citation and licences

**Author:** Gianluca Sottile, University of Palermo. Metadata: [CITATION.cff](CITATION.cff).

Partly inspired by [Simul2000 by Marcello Chiodi](https://github.com/marcellochiodi/simul2000). The continuous graphics engine, smoothly moving histograms and incremental Canvas layers are adapted for StatAtlas with Professor Marcello Chiodi's permission.

- **Software:** [MIT](LICENSE)
- **Teaching materials:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Administrative boundaries:** Istat, *Confini delle unità amministrative a fini statistici al 1° gennaio 2026* (CC BY 4.0), selected, reprojected and simplified: see [docs/GEO_DATA_PROVENANCE.md](docs/GEO_DATA_PROVENANCE.md).
