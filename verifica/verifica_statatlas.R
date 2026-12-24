# ═══════════════════════════════════════════════════════════════════════════════
# StatAtlas · verifica automatica degli script R (generato il 2026-12-24)
#
# Esegue gli script R dei laboratori estratti con i parametri predefiniti e confronta i risultati
# con i valori calcolati dal browser (StatAtlas, stessi seed). Alla fine stampa un riepilogo.
#
# Uso:   Rscript verifica_statatlas.R        oppure   source("verifica_statatlas.R")
# Serve: R ≥ 4.1 e i pacchetti tidyverse, quantreg, glmnet, segmented, cluster.
# Tempo: alcuni minuti (i lab 23 e 26 sono i più lenti: CART e validazione in R puro).
# Per eseguire solo alcuni laboratori:  SOLO <- c("segmentata", "knn"); source("verifica_statatlas.R")
# ═══════════════════════════════════════════════════════════════════════════════
stopifnot(getRversion() >= "4.1.0")
RNGkind("Mersenne-Twister", "Inversion", "Rejection")
if (!exists("SOLO")) SOLO <- NULL
pacchetti <- c("tidyverse", "quantreg", "glmnet", "segmented", "cluster")
mancanti <- pacchetti[!vapply(pacchetti, requireNamespace, logical(1), quietly = TRUE)]
if (length(mancanti)) message("Pacchetti mancanti (i laboratori che li usano saranno saltati): ", paste(mancanti, collapse = ", "),
                              "\n  install.packages(c(", paste0('"', mancanti, '"', collapse = ", "), "))")
suppressPackageStartupMessages(library(tidyverse))

.verifica <- data.frame(lab = character(), controllo = character(), esito = character(), dettaglio = character())
registra <- function(lab, controllo, ok, dettaglio = "") {
  stopifnot(is.logical(ok), length(ok) == 1L, length(lab) == 1L,
            length(controllo) == 1L, length(dettaglio) == 1L)
  esito <- if (is.na(ok)) "SALTATO" else if (ok) "OK" else "DIVERSO"
  .verifica[nrow(.verifica) + 1L, ] <<- list(lab, controllo, esito, as.character(dettaglio))
  cat(sprintf("  %-8s %-62s %s\n", esito, controllo, dettaglio))
}
confronta <- function(lab, controllo, ottenuto, atteso, tol) {
  if (!is.numeric(ottenuto) || !is.numeric(atteso) || !is.numeric(tol) ||
      !length(ottenuto) || !length(atteso) || length(ottenuto) != length(atteso) ||
      !(length(tol) %in% c(1L, length(atteso))) ||
      any(!is.finite(ottenuto)) || any(!is.finite(atteso)) ||
      any(!is.finite(tol)) || any(tol < 0)) {
    stop(sprintf("Benchmark %s/%s: riferimento numerico mancante o malformato", lab, controllo))
  }
  ok <- all(abs(ottenuto - atteso) <= tol)
  registra(lab, controllo, ok, sprintf("R = %s · browser = %s · tolleranza %s",
    paste(signif(ottenuto, 7), collapse = " "), paste(signif(atteso, 7), collapse = " "),
    paste(signif(tol, 7), collapse = " ")))
}
esegui <- function(id) {
  cat("\n── ", id, " ──────────────────────────────────────────────\n", sep = "")
  if (!is.null(SOLO) && !id %in% SOLO) { registra(id, "non richiesto (SOLO)", NA); return(NULL) }
  serve <- c(quantilica = "quantreg", penalizzata = "glmnet", segmentata = "segmented", dbscan = "cluster")[id]
  if (!is.na(serve) && serve %in% mancanti) { registra(id, paste("manca il pacchetto", serve), NA); return(NULL) }
  env <- new.env(parent = globalenv()); grDevices::pdf(NULL); t0 <- Sys.time()
  err <- tryCatch({ eval(parse(text = script[[id]]), envir = env); NULL }, error = function(e) conditionMessage(e))
  grDevices::dev.off()
  registra(id, "lo script si esegue senza errori", is.null(err), if (is.null(err)) sprintf("%.1f s", as.numeric(Sys.time() - t0, units = "secs")) else err)
  if (is.null(err)) env else NULL
}

cat("── generatore di numeri casuali ──────────────────────────────\n")
set.seed(2026); confronta("RNG", "set.seed(2026); runif(5)", runif(5), c(0.69867347087711096, 0.55653050588443875, 0.14013995765708387, 0.28572330623865128, 0.55536900996230543), 1e-15)
set.seed(2026); confronta("RNG", "set.seed(2026); rnorm(5)", rnorm(5), c(0.52058907291852308, -1.0796907623522800, 0.13923811501927341, -0.084748784948576530, -0.66663961528459614), 1e-12)
set.seed(2026); confronta("RNG", "set.seed(2026); sample(10)", sample(10), c(9, 1, 6, 5, 3, 4, 7, 10, 8, 2), 0)
set.seed(2026); confronta("RNG", "set.seed(2026); sample(100, 5, replace = TRUE)", sample(100, 5, replace = TRUE), c(93, 97, 38, 45, 91), 0)

script <- list(
  `segmentata` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 22 — Regressione segmentata e breakpoint
# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.
# R2: stessa ricerca su griglia (200 candidati, minimo con il ψ più piccolo a parità).
# R3: segmented::segmented() usa un algoritmo diverso (Muggeo, 2003): confronto di metodo, non stessi numeri.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 50; b0 <- 1; b1 <- 0.5; delta <- 1.2; psi <- 6; sigma <- 1; B <- 1000
x <- 10 * (seq_len(n) - 0.5) / n
media <- b0 + b1 * x + delta * pmax(0, x - psi)
errori <- function(n) rnorm(n)
genera <- function() media + sigma * errori(n)

# Griglia dei candidati: almeno m osservazioni da ciascun lato
m <- max(3, ceiling(0.05 * n))
griglia <- seq(x[m], x[n - m + 1], length.out = 200)
profilo <- function(y) sapply(griglia, \(p) sum(lm.fit(cbind(1, x, pmax(0, x - p)), y)$residuals^2))

# Campioni ripetuti: stima di psi in ciascuno
stime <- map_dbl(seq_len(B), \(b) griglia[which.min(profilo(genera()))])
tibble(media = mean(stime), distorsione = mean(stime) - psi, rmse = sqrt(mean((stime - psi)^2)),
       bordo = mean(stime %in% range(griglia)))

# Campione numero 1000 (quello mostrato) e test bootstrap sotto H0: delta = 0
set.seed(2026)
for (r in seq_len(1000)) y <- genera()
rss <- profilo(y); psi_hat <- griglia[which.min(rss)]
fit_lin <- lm(y ~ x)
T_oss <- n * log(sum(resid(fit_lin)^2) / min(rss))
s <- sqrt(sum(resid(fit_lin)^2) / (n - 2))
T_boot <- map_dbl(seq_len(199), \(b) {
  yb <- fitted(fit_lin) + s * rnorm(n)
  n * log(sum(lm.fit(cbind(1, x), yb)$residuals^2) / min(profilo(yb)))
})
c(psi_hat = psi_hat, T = T_oss, p_bootstrap = (1 + sum(T_boot >= T_oss)) / (199 + 1))

# Confronto di metodo (R3): pacchetto segmented
# install.packages("segmented")
library(segmented)
fit_seg <- segmented(fit_lin, seg.Z = ~x, psi = psi_hat)
summary(fit_seg)
davies.test(fit_lin, seg.Z = ~x)   # test di esistenza con psi ignoto

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}
tibble(psi = griglia, devianza = n * log(rss / min(rss))) |>
  ggplot(aes(psi, devianza)) + geom_line(colour = "#9A3412", linewidth = 1) +
  geom_hline(yintercept = qchisq(0.95, 1), linetype = "dashed") +
  labs(title = "Profilo RSS(psi)", y = "n log(RSS(psi) / RSS min)") + theme_statatlas()

]---",
  `validazione` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 23 — Validazione e overfitting
# R0: stessi dati, stessa suddivisione training/test e stessi fold di StatAtlas (R ≥ 3.6, stesso seed).
# R1: stesse metriche (errore di training, CV, test, Err su 200 punti); poly() e i polinomi
#     di Legendre generano lo stesso spazio, quindi le stesse previsioni a meno dell’arrotondamento.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
f <- function(x) sin(2 * pi * x)
n <- 100; n_test <- 30; K <- 5; sigma <- 0.3; D <- 12; B <- 1000
griglia <- tibble(x = (seq_len(200) - 0.5) / 200)

adatta <- function(d, dati) if (d == 0) lm(y ~ 1, data = dati) else lm(y ~ poly(x, d), data = dati)
errore <- function(fit, dati) mean((dati$y - predict(fit, newdata = dati))^2)

una_replica <- function() {
  x <- runif(n); y <- f(x) + sigma * rnorm(n)
  dati <- tibble(x, y)
  id_test <- sample(n, n_test)                       # il test si mette da parte subito
  train <- dati[-id_test, ]; test <- dati[id_test, ]
  fold <- sample(rep_len(1:K, nrow(train)))           # fold generati una volta, per tutti i gradi
  curve <- map_dfr(0:D, \(d) {
    fuori <- numeric(nrow(train))
    for (k in 1:K) fuori[fold == k] <- predict(adatta(d, train[fold != k, ]), newdata = train[fold == k, ])
    fit <- adatta(d, train)
    tibble(d = d, training = errore(fit, train), cv = mean((train$y - fuori)^2), test = errore(fit, test),
           err = sigma^2 + mean((f(griglia$x) - predict(fit, newdata = griglia))^2))
  })
  d_cv <- curve$d[which.min(curve$cv)]; d_test <- curve$d[which.min(curve$test)]
  list(curve = curve, sintesi = tibble(d_cv, d_test,
    corretto = curve$test[d_cv + 1] - curve$err[d_cv + 1],      # scelta con CV, test usato una volta
    scorretto = curve$test[d_test + 1] - curve$err[d_test + 1], # scelta e stima sul test
    training = curve$training[d_cv + 1] - curve$err[d_cv + 1]))
}

repliche <- map(seq_len(B), \(b) una_replica())
sintesi <- map_dfr(repliche, "sintesi")
sintesi |> summarise(across(c(corretto, scorretto, training), list(media = mean, es = \(v) sd(v) / sqrt(B))))
count(sintesi, d_cv)

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}
# Curve medie sulle repliche
map_dfr(repliche, "curve") |> group_by(d) |> summarise(across(everything(), mean)) |>
  pivot_longer(-d, names_to = "errore", values_to = "valore") |>
  ggplot(aes(d, valore, colour = errore)) + geom_line(linewidth = 1) + geom_point() +
  geom_hline(yintercept = sigma^2, linetype = "dotted") + coord_cartesian(ylim = c(0, NA)) +
  labs(x = "grado del polinomio", y = "errore quadratico medio") + theme_statatlas()

# Replica numero 1000 (quella mostrata)
repliche[[1000]]$curve

]---",
  `knn` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 25 — k vicini più prossimi
# R0: stessi dati di training e di test di StatAtlas (stesso seed, R ≥ 3.6).
# R2: stesso algoritmo: distanza euclidea, a parità di distanza l’indice minore (order()), k dispari.
# R3: class::knn() rompe le parità a caso e consuma numeri casuali: confronto di metodo, non stessi numeri.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 100; n_test <- 500; delta <- 2; scala <- 1; standardizza <- TRUE; B <- 1000
k_val <- seq(1, 99, by = 2); kmax <- max(k_val)

genera <- function(n) {
  y <- rep(0:1, each = n / 2)
  s <- ifelse(runif(n) < 0.5, -1, 1)                 # (usato solo nello scenario XOR)
  z <- matrix(rnorm(2 * n), ncol = 2, byrow = TRUE)
  x <- cbind(ifelse(y == 1, delta / 2, -delta / 2) + z[, 1], z[, 2])
  x[, 2] <- scala * x[, 2]
  list(x = x, y = y)
}
errore_bayes <- pnorm(-delta / 2)

# Classe prevista per ogni k: matrice (punti × k)
prevedi <- function(xtr, ytr, xnew, loo = FALSE) {
  t(sapply(seq_len(nrow(xnew)), \(i) {
    d <- (xtr[, 1] - xnew[i, 1])^2 + (xtr[, 2] - xnew[i, 2])^2
    o <- order(d); if (loo) o <- o[o != i]          # leave-one-out: il punto non vota per sé
    v <- cumsum(ytr[o[seq_len(kmax)]])
    as.integer(v[k_val] > k_val / 2)
  }))
}

una_replica <- function() {
  tr <- genera(n); te <- genera(n_test)
  if (standardizza) {                                # medie e sd stimate sul solo training
    m <- colMeans(tr$x); s <- apply(tr$x, 2, sd)
    tr$x <- scale(tr$x, m, s); te$x <- scale(te$x, m, s)
  }
  err <- \(P, y) colMeans(P != y)
  tibble(k = k_val, training = err(prevedi(tr$x, tr$y, tr$x), tr$y),
         loo = err(prevedi(tr$x, tr$y, tr$x, loo = TRUE), tr$y), test = err(prevedi(tr$x, tr$y, te$x), te$y))
}

repliche <- map(seq_len(B), \(b) una_replica())
curve <- bind_rows(repliche, .id = "replica")
curve |> group_by(replica) |> slice_min(loo, n = 1, with_ties = FALSE) |> ungroup() |>
  summarise(k_medio = mean(k), test_al_k_scelto = mean(test))
curve |> filter(k == 1) |> summarise(training = mean(training), test = mean(test), cover_hart = 2 * errore_bayes * (1 - errore_bayes))

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}
curve |> dplyr::select(-replica) |> group_by(k) |> summarise(across(everything(), mean)) |>
  pivot_longer(-k, names_to = "errore", values_to = "valore") |>
  ggplot(aes(k, valore, colour = errore)) + geom_line(linewidth = 1) +
  geom_hline(yintercept = errore_bayes, linetype = "dashed") +
  labs(x = "k", y = "tasso di errore") + theme_statatlas()

# Confronto di metodo (R3)
# library(class); knn(train = tr$x, test = te$x, cl = factor(tr$y), k = 15)

]---",
  `alberi` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 26 — Alberi, bagging e random forest
# R0: stessi dati e stessi campioni bootstrap di StatAtlas (stesso seed, R ≥ 3.6).
# R2: stesso CART didattico (Gini, soglie nei punti medi, prima variabile e soglia più piccola a parità),
#     stessa estrazione di mtry variabili a ogni nodo: stessi alberi e stessi errori.
# R3: rpart e ranger usano regole diverse (potatura, tie, campionamento): confronto di metodo, non stessi numeri.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 100; n_test <- 1000; p <- 5; eps <- 0.1; mtry <- 2; B <- 1000
prof_max <- 30; min_foglia <- 1
confine <- function(X) 8 / pi - X[, 1]^2 - X[, 2]^2

genera <- function(n) {
  X <- matrix(runif(n * p, -2, 2), ncol = p, byrow = TRUE)
  y <- as.integer((confine(X) > 0) != (runif(n) < eps))   # etichette scambiate con probabilità eps
  list(X = X, y = y)
}
tr <- genera(n); te <- genera(n_test)

# CART per due classi: criterio G = n * Gini pesato dei figli, da minimizzare
cresci <- function(X, y, idx, mtry, prof = 0) {
  yy <- y[idx]; m <- length(idx); c1 <- sum(yy); c0 <- m - c1
  foglia <- list(foglia = TRUE, classe = as.integer(c1 > c0), n = m)
  if (prof >= prof_max || m < 2 * min_foglia || c0 == 0 || c1 == 0) return(foglia)
  vars <- if (mtry < p) sample(p, mtry) else seq_len(p)
  G0 <- m - (c0^2 + c1^2) / m; best <- G0 - 1e-10; bj <- 0
  for (j in vars) {
    o <- order(X[idx, j]); v <- X[idx, j][o]; l1 <- cumsum(yy[o])[-m]
    nl <- seq_len(m - 1); nr <- m - nl; l0 <- nl - l1; r1 <- c1 - l1; r0 <- nr - r1
    G <- nl - (l0^2 + l1^2) / nl + nr - (r0^2 + r1^2) / nr
    ok <- which(v[-m] < v[-1] & nl >= min_foglia & nr >= min_foglia)
    if (length(ok)) { i <- ok[which.min(G[ok])]; if (G[i] < best) { best <- G[i]; bj <- j; soglia <- (v[i] + v[i + 1]) / 2 } }
  }
  if (bj == 0) return(foglia)
  sx <- X[idx, bj] < soglia
  list(foglia = FALSE, j = bj, soglia = soglia, sx = cresci(X, y, idx[sx], mtry, prof + 1), dx = cresci(X, y, idx[!sx], mtry, prof + 1))
}
prevedi <- function(t, X) {
  if (t$foglia) return(rep(t$classe, nrow(X)))
  out <- integer(nrow(X)); sx <- X[, t$j] < t$soglia
  out[sx] <- prevedi(t$sx, X[sx, , drop = FALSE]); out[!sx] <- prevedi(t$dx, X[!sx, , drop = FALSE]); out
}

albero <- cresci(tr$X, tr$y, seq_len(n), mtry = p)
errore_albero <- mean(prevedi(albero, te$X) != te$y)

metodi <- c(bagging = p, foresta = mtry)
voti_te <- matrix(0, n_test, 2); voti_oob <- matrix(0, n, 2); conta_oob <- matrix(0, n, 2)
radice <- matrix(NA, B, 2, dimnames = list(NULL, names(metodi))); traiettoria <- vector("list", B)
for (b in seq_len(B)) {
  for (k in 1:2) {
    idx <- sample(n, n, replace = TRUE)                  # campione bootstrap
    t <- cresci(tr$X, tr$y, idx, mtry = metodi[k])
    if (!t$foglia) radice[b, k] <- t$j
    voti_te[, k] <- voti_te[, k] + prevedi(t, te$X)
    fuori <- setdiff(seq_len(n), idx)                    # out-of-bag: mai visti da questo albero
    voti_oob[fuori, k] <- voti_oob[fuori, k] + prevedi(t, tr$X[fuori, , drop = FALSE]); conta_oob[fuori, k] <- conta_oob[fuori, k] + 1
  }
  usati <- conta_oob > 0
  traiettoria[[b]] <- tibble(alberi = b, metodo = names(metodi),
    test = colMeans((2 * voti_te > b) != te$y),
    oob = sapply(1:2, \(k) mean((2 * voti_oob[usati[, k], k] > conta_oob[usati[, k], k]) != tr$y[usati[, k]])))
}
traiettoria <- bind_rows(traiettoria)
traiettoria |> filter(alberi == B)
apply(radice, 2, \(r) table(factor(r, levels = seq_len(p))) / B)

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}
traiettoria |> pivot_longer(c(test, oob), names_to = "stima", values_to = "errore") |>
  ggplot(aes(alberi, errore, colour = metodo, linetype = stima)) + geom_line() +
  geom_hline(yintercept = c(eps, errore_albero), linetype = c("dashed", "dotted")) + theme_statatlas()

# Confronto di metodo (R3)
# library(ranger); ranger(y ~ ., data = data.frame(y = factor(tr$y), tr$X), num.trees = B, mtry = mtry)

]---",
  `boost` = r"---[
# StatAtlas · Lab 27 — Gradient boosting didattico (R0 dati, R2 regole CART)
# Regole identiche al browser per le foglie e gli split; non eguaglianza con gbm/xgboost.
RNGkind("Mersenne-Twister", "Inversion", "Rejection"); set.seed(2026)
n <- 100; nval <- 100; ntest <- 220
B <- 1000; eta <- 0.1; maxDepth <- 2; minLeaf <- 8
family <- "gaussian"; sigma <- 0.4
f <- function(x) 1.4 * sin(1.6 * x) + 0.25 * x
xtr <- runif(n, -2, 2); xva <- runif(nval, -2, 2); xte <- runif(ntest, -2, 2)
ygen <- function(x) if (family == "binary") as.integer(runif(length(x)) < f(x)) else f(x) + sigma * rnorm(length(x))
ytr <- ygen(xtr); yva <- ygen(xva); yte <- ygen(xte)
xgrid <- seq(-2, 2, length.out = 140)
sigmoid <- function(z) ifelse(z >= 0, 1 / (1 + exp(-z)), exp(z) / (1 + exp(z)))
risk <- function(y, v) if (family == "binary") mean(pmax(v, 0) + log1p(exp(-abs(v))) - y * v) else mean((y - v)^2)
response <- function(v) if (family == "binary") sigmoid(v) else v
tree1D <- function(x, y, maxDepth, minLeaf) {
  ord <- order(x, seq_along(x))
  grow <- function(ids, depth) {
    n <- length(ids); z <- y[ids]; sm <- sum(z); sq <- sum(z*z); parent <- sq - sm*sm/n
    nd <- list(leaf = TRUE, value = sm/n, n = n, depth = depth)
    if (depth >= maxDepth || n < 2*minLeaf || parent < 1e-12) return(nd)
    ls <- 0; lq <- 0; best <- parent - 1e-10; pos <- 0L; split <- NA_real_
    for (i in seq_len(n-1L)) {
      r <- y[ids[i]]; nl <- i; nr <- n-i; ls <- ls+r; lq <- lq+r*r
      if (nl < minLeaf || nr < minLeaf || !(x[ids[i]] < x[ids[i+1L]])) next
      rss <- lq-ls*ls/nl + (sq-lq) - (sm-ls)^2/nr
      if (rss < best) { best <- rss; pos <- i; split <- (x[ids[i]] + x[ids[i+1L]])/2 }
    }
    if (!pos) return(nd)
    nd$leaf <- FALSE; nd$thr <- split
    nd$left <- grow(ids[seq_len(pos)], depth+1L)
    nd$right <- grow(ids[(pos+1L):n], depth+1L)
    nd
  }
  grow(ord, 0L)
}
predictTree <- function(nd, x) {
  vapply(x, function(xx) { p <- nd; while (!p$leaf) p <- if (xx < p$thr) p$left else p$right; p$value }, 0.0)
}
F0 <- if (family == "binary") { p <- max(1e-6, min(1-1e-6, mean(ytr))); log(p/(1-p)) } else mean(ytr)
Ftr <- rep(F0, n); Fva <- rep(F0, nval); Fte <- rep(F0, ntest); Fgrid <- rep(F0, length(xgrid))
hist <- data.frame(passo = 0L, training = risk(ytr, Ftr), validazione = risk(yva, Fva), test = risk(yte, Fte))
alberi <- vector("list", B)
for (b in seq_len(B)) {
  residui <- ytr - response(Ftr)
  t <- tree1D(xtr, residui, maxDepth, minLeaf); alberi[[b]] <- t
  Ftr <- Ftr + eta * predictTree(t, xtr)
  Fva <- Fva + eta * predictTree(t, xva)
  Fte <- Fte + eta * predictTree(t, xte)
  Fgrid <- Fgrid + eta * predictTree(t, xgrid)
  hist <- rbind(hist, data.frame(passo = b, training = risk(ytr, Ftr), validazione = risk(yva, Fva), test = risk(yte, Fte)))
}
best <- which.min(hist$validazione) - 1L
cat("Miglior passo validazione:", best, "· loss:", hist$validazione[best + 1L], "\n")
print(tail(hist, 1)); print(hist[best + 1L, ])
matplot(hist$passo, hist[, c("training", "validazione", "test")], type = "l", lty = c(1,2,3),
        col = c("#327EAA", "#CE8747", "#51846D"), xlab = "Alberi", ylab = if (family == "binary") "Log loss" else "MSE")
legend("topright", legend = c("training", "validazione", "test"), col = c("#327EAA", "#CE8747", "#51846D"), lty = c(1,2,3), bty = "n")
# Fine: confrontare con gbm/xgboost richiede specificare obiettivo e update di foglia (R3).

]---",
  `reti-neurali` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 28 — Rete neurale 2 → H → 1 e backpropagation
# R0: stessi dati, stessa suddivisione e stessi pesi iniziali di StatAtlas (R ≥ 3.6).
# R2: stessa discesa del gradiente a lotto intero: stesse perdite a meno dell’arrotondamento.
# R3: nnet o torch usano ottimizzatori e inizializzazioni diversi: confronto di metodo, non stessi pesi.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

n <- 100; sigma <- 0.1; n_val <- 30; H <- 4; eta <- 0.5; lambda <- 0; E <- 1000
set.seed(2026)
U <- matrix(runif(2 * n), ncol = 2, byrow = TRUE); Z <- matrix(rnorm(2 * n), ncol = 2, byrow = TRUE)
X0 <- 2 * U - 1; y <- as.numeric(X0[, 1] * X0[, 2] > 0)
X <- X0 + sigma * Z                                   # etichetta dai punti puliti, poi rumore
id_val <- sample(n, n_val)
Xtr <- X[-id_val, ]; ytr <- y[-id_val]; Xva <- X[id_val, ]; yva <- y[id_val]

# Inizializzazione con un seed proprio
inizializza <- function(seme) {
  set.seed(seme); a <- sqrt(6 / (2 + H)); c <- sqrt(6 / (H + 1))
  list(W1 = matrix(runif(2 * H, -a, a), nrow = H, byrow = TRUE), b1 = rep(0, H), W2 = runif(H, -c, c), b2 = 0)
}
att <- tanh; datt <- function(A, Hh) 1 - Hh^2
avanti <- function(par, X) { A <- sweep(X %*% t(par$W1), 2, par$b1, "+"); Hh <- att(A); list(A = A, H = Hh, z = drop(Hh %*% par$W2) + par$b2) }
bce <- function(z, y) mean(pmax(z, 0) - y * z + log1p(exp(-abs(z))))   # forma stabile
gradiente <- function(par, X, y) {
  f <- avanti(par, X); dz <- (plogis(f$z) - y) / nrow(X)
  dA <- outer(dz, par$W2) * datt(f$A, f$H)
  list(W1 = t(dA) %*% X + lambda * par$W1, b1 = colSums(dA), W2 = drop(t(f$H) %*% dz) + lambda * par$W2, b2 = sum(dz))
}
addestra <- function(par) {
  storia <- matrix(NA, E + 1, 2, dimnames = list(NULL, c("training", "validazione")))
  storia[1, ] <- c(bce(avanti(par, Xtr)$z, ytr), bce(avanti(par, Xva)$z, yva))
  for (e in seq_len(E)) {
    g <- gradiente(par, Xtr, ytr); par <- Map(\(p, d) p - eta * d, par, g)
    storia[e + 1, ] <- c(bce(avanti(par, Xtr)$z, ytr), bce(avanti(par, Xva)$z, yva))
  }
  list(par = par, storia = storia)
}

# Controllo del gradiente con differenze finite (all’inizio)
par0 <- inizializza(1)
obiettivo <- function(v) { p <- relist(v, par0); bce(avanti(p, Xtr)$z, ytr) + lambda / 2 * (sum(p$W1^2) + sum(p$W2^2)) }
v0 <- unlist(as.relistable(par0)); num <- sapply(seq_along(v0), \(k) { h <- replace(numeric(length(v0)), k, 1e-5); (obiettivo(v0 + h) - obiettivo(v0 - h)) / 2e-5 })
max(abs(num - unlist(gradiente(par0, Xtr, ytr)))) / max(abs(num))

fit <- addestra(par0)
tail(fit$storia, 1)
mean((plogis(avanti(fit$par, Xva)$z) > 0.5) == yva)   # accuratezza di validazione

# 20 inizializzazioni diverse sugli stessi dati
esiti <- map_dfr(seq_len(20), \(r) { f <- addestra(inizializza(1 + r)); tibble(seed = 1 + r, training = f$storia[E + 1, 1], validazione = f$storia[E + 1, 2]) })
esiti

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}
as_tibble(fit$storia) |> mutate(epoca = 0:E) |> pivot_longer(-epoca, names_to = "insieme", values_to = "perdita") |>
  ggplot(aes(epoca, perdita, colour = insieme)) + geom_line() + theme_statatlas()

]---",
  `pca` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 29 — Analisi delle componenti principali
# R0: stessi dati di StatAtlas (stesso seed). R1: stessi autovalori, quote di varianza ed errori di ricostruzione;
#     prcomp() usa la SVD: i segni degli autovettori possono differire e vanno allineati prima di confrontarli.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 50; p <- 2; rho <- 4; theta <- 30 * pi / 180; unita <- 1; standardizza <- FALSE; k <- 1; B <- 1000
lambda <- c(rho, 1, 0.6, 0.35, 0.2, 0.1)[1:p]; mu <- c(3, -2, 1, 0, 0, 0)[1:p]
V <- diag(p); V[1:2, 1:2] <- matrix(c(cos(theta), sin(theta), -sin(theta), cos(theta)), 2)
genera <- function() {
  E <- matrix(rnorm(n * p), ncol = p, byrow = TRUE)
  X <- sweep(E %*% diag(sqrt(lambda), p) %*% t(V), 2, mu, "+")
  # (nessun valore anomalo)
  X[, 2] <- unita * X[, 2]
  X
}

# Segno: componente di modulo massimo positiva (convenzione di StatAtlas)
allinea <- function(V) sweep(V, 2, sign(V[cbind(apply(abs(V), 2, which.max), seq_len(ncol(V)))]), "*")

X <- genera()
pc <- prcomp(X, center = TRUE, scale. = standardizza)
lambda_hat <- pc$sdev^2
tibble(componente = 1:p, autovalore = lambda_hat, pve = lambda_hat / sum(lambda_hat), cumulata = cumsum(pve))
allinea(pc$rotation)

# Errore di ricostruzione con k componenti: diretto e tramite gli autovalori scartati
Z <- scale(X, center = TRUE, scale = standardizza)
Zk <- pc$x[, 1:k, drop = FALSE] %*% t(pc$rotation[, 1:k, drop = FALSE])
c(diretto = sum((Z - Zk)^2) / n, autovalori = (n - 1) / n * sum(lambda_hat[-(1:k)]))

# Campioni ripetuti: angolo tra PC1 stimata e PC1 della popolazione (il primo campione è quello sopra)
Sigma <- V %*% diag(lambda, p) %*% t(V); D <- diag(c(1, unita, rep(1, p - 2)))[1:p, 1:p]; Sigma <- D %*% Sigma %*% D
if (standardizza) Sigma <- cov2cor(Sigma)
v1 <- eigen(Sigma, symmetric = TRUE)$vectors[, 1]
set.seed(2026)
repliche <- map_dfr(seq_len(B), \(b) {
  pc <- prcomp(genera(), center = TRUE, scale. = standardizza)
  tibble(lambda1 = pc$sdev[1]^2, angolo = acos(min(1, abs(sum(pc$rotation[, 1] * v1)))) * 180 / pi)
})
repliche |> summarise(media_lambda1 = mean(lambda1), sd_lambda1 = sd(lambda1), media_sin2 = mean(sin(angolo * pi / 180)^2))

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}
ggplot(repliche, aes(angolo)) + geom_histogram(bins = 30, fill = "#9A3412", alpha = 0.5) +
  labs(x = "angolo tra PC1 stimata e vera (gradi)") + theme_statatlas()
biplot(pc, scale = 0)   # convenzione diversa da StatAtlas: frecce = loading, score non riscalati

]---",
  `clustering` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 30 — k-means e clustering gerarchico
# R0: stessi dati di StatAtlas (stesso seed). R2: stats::kmeans con algorithm = "Lloyd" estrae i centri iniziali
#     con sample.int(n, K) per ogni avvio, nello stesso ordine: stessa soluzione migliore (salvo gruppi vuoti,
#     che in R fermano l’algoritmo con un errore). Il gerarchico usa hclust con lo stesso legame (a parità di
#     distanza l’ordine delle fusioni può differire).
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 50; d <- 3; K <- 3; nstart <- 10; legame <- "ward.D2"
ang <- c(90, 210, 330) * pi / 180; sx <- c(1, 1, 1); sy <- c(1, 1, 1)
gruppo <- floor((0:(n - 1)) * 3 / n) + 1L
Z <- matrix(rnorm(2 * n), ncol = 2, byrow = TRUE)
X <- cbind(d * cos(ang[gruppo]) + sx[gruppo] * Z[, 1], d * sin(ang[gruppo]) + sy[gruppo] * Z[, 2])
# (nessun valore anomalo)
# (nessuna standardizzazione)

# Il gerarchico prima di kmeans: non usa numeri casuali, quindi non cambia il flusso del generatore
hc <- hclust(dist(X), method = legame)
gruppi_h <- cutree(hc, k = K)


km <- kmeans(X, centers = K, nstart = nstart, algorithm = "Lloyd", iter.max = 100)
km$tot.withinss; km$iter

# Indice di Rand corretto (Hubert e Arabie, 1985)
ari <- function(a, b) {
  tab <- table(a, b); c2 <- function(x) sum(choose(x, 2))
  e <- c2(rowSums(tab)) * c2(colSums(tab)) / choose(length(a), 2); m <- (c2(rowSums(tab)) + c2(colSums(tab))) / 2
  (c2(tab) - e) / (m - e)
}
c(kmeans = ari(km$cluster, gruppo), gerarchico = ari(gruppi_h, gruppo), tra_metodi = ari(km$cluster, gruppi_h))

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}
tibble(x1 = X[, 1], x2 = X[, 2], popolazione = factor(gruppo), kmeans = factor(km$cluster)) |>
  ggplot(aes(x1, x2, colour = kmeans, shape = popolazione)) + geom_point() +
  geom_point(data = as_tibble(km$centers, .name_repair = ~ c("x1", "x2")), inherit.aes = FALSE, aes(x1, x2), shape = 4, size = 5, stroke = 2) +
  coord_equal() + theme_statatlas()
plot(hc, labels = FALSE); rect.hclust(hc, k = K)

]---",
  `dbscan` = r"---[
# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 31 — DBSCAN e confronto tra metodi
# R0: stessi dati di StatAtlas (stesso seed). R2: DBSCAN didattico con la stessa convenzione
#     (punti in ordine di indice, espansione FIFO, bordo al primo cluster che lo raggiunge) → stesse etichette.
# R3: dbscan::dbscan() usa un altro ordine di visita: core e rumore coincidono, i bordi contesi possono differire.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 250; sigma <- 0.08; m <- 10; eps <- 0.25; minPts <- 5; K <- 2
u <- runif(n); Z <- matrix(rnorm(2 * n), ncol = 2, byrow = TRUE)
gruppo <- rep(1:2, each = n / 2); t <- pi * u
X <- ifelse(gruppo == 1, 1, 0) * cbind(cos(t), sin(t)) + ifelse(gruppo == 2, 1, 0) * cbind(1 - cos(t), 0.5 - sin(t)) + sigma * Z
X <- rbind(X, matrix(runif(2 * m, -2.5, 2.5), ncol = 2, byrow = TRUE)); gruppo <- c(gruppo, rep(0, m))   # anomali = 0
X[, 2] <- 1 * X[, 2]
# (nessuna standardizzazione)

# DBSCAN didattico
dbscan_did <- function(X, eps, minPts) {
  D <- as.matrix(dist(X)); n <- nrow(X)
  vic <- lapply(seq_len(n), \(i) which(D[i, ] <= eps))   # i compreso, in ordine di indice
  core <- lengths(vic) >= minPts; cl <- rep(NA_integer_, n); id <- 0L
  for (i in seq_len(n)) {
    if (!is.na(cl[i])) next
    if (!core[i]) { cl[i] <- 0L; next }                     # rumore provvisorio
    id <- id + 1L; cl[i] <- id; coda <- i
    while (length(coda)) {
      q <- coda[1]; coda <- coda[-1]
      for (j in vic[[q]]) if (is.na(cl[j]) || cl[j] == 0L) { nuovo <- is.na(cl[j]); cl[j] <- id; if (core[j] && nuovo) coda <- c(coda, j) }
    }
  }
  list(cluster = cl, core = core)
}
db <- dbscan_did(X, eps, minPts)
table(tipo = ifelse(db$core, "core", ifelse(db$cluster > 0, "bordo", "rumore")))

# Confronto con k-means (Lloyd, 10 avvii) e Ward sugli stessi dati
km <- kmeans(X, centers = K, nstart = 10, algorithm = "Lloyd", iter.max = 100)
ward <- cutree(hclust(dist(X), method = "ward.D2"), k = K)
ari <- function(a, b) {
  tab <- table(a, b); c2 <- function(x) sum(choose(x, 2))
  e <- c2(rowSums(tab)) * c2(colSums(tab)) / choose(length(a), 2); mm <- (c2(rowSums(tab)) + c2(colSums(tab))) / 2
  (c2(tab) - e) / (mm - e)
}
c(kmeans = ari(km$cluster, gruppo), ward = ari(ward, gruppo), dbscan = ari(db$cluster, gruppo))
library(cluster)   # silhouette (pacchetto incluso nelle installazioni standard di R)
nr <- db$cluster > 0
c(kmeans = mean(silhouette(km$cluster, dist(X))[, 3]), ward = mean(silhouette(ward, dist(X))[, 3]),
  dbscan = mean(silhouette(db$cluster[nr], dist(X[nr, ]))[, 3]))

# Grafico delle k-distanze e confronto di metodo (R3)
kd <- sort(apply(as.matrix(dist(X)), 1, \(d) sort(d)[minPts]))   # minPts-esimo incluso il punto = (minPts − 1)-esimo vicino
plot(kd, type = "l", ylab = "k-distanza"); abline(h = eps, lty = 2)
# library(dbscan); dbscan::dbscan(X, eps = eps, minPts = minPts)

]---"
)

e <- esegui("segmentata")
if (!is.null(e)) local({
  confronta("22", "media, distorsione e RMSE di psi_hat (B campioni)", c(mean(stime), mean(stime) - psi, sqrt(mean((stime - psi)^2))), c(5.97, -0.035, 0.743), c(0.006, 0.0006, 0.0006))
  confronta("22", "psi_hat del campione mostrato", psi_hat, 5.97, 0.006)
  confronta("22", "statistica T e p-value bootstrap", c(T_oss, (1 + sum(T_boot >= T_oss)) / 200), c(24.9, 0.005), c(0.006, 0.0006))
}, envir = e)
e <- esegui("validazione")
if (!is.null(e)) local({
  confronta("23", "distorsione media: protocollo corretto, scorretto, training", c(mean(sintesi$corretto), mean(sintesi$scorretto), mean(sintesi$training)), c(0.0148, -0.0148, -0.0424), 6e-5)
}, envir = e)
e <- esegui("knn")
if (!is.null(e)) local({
  k_mostrato <- 15
  confronta("25", "errore medio sul test con il k mostrato", mean(curve$test[curve$k == k_mostrato]), 0.1717, 6e-5)
  scelto <- curve |> group_by(replica) |> slice_min(loo, n = 1, with_ties = FALSE) |> ungroup()
  confronta("25", "errore sul test al k scelto con leave-one-out", mean(scelto$test), 0.1743, 6e-5)
  confronta("25", "k = 1: errore di training e di test", c(mean(curve$training[curve$k == 1]), mean(curve$test[curve$k == 1])), c(0, 0.2297), 6e-5)
}, envir = e)
e <- esegui("alberi")
if (!is.null(e)) local({
  ultimo <- traiettoria |> filter(alberi == B)
  confronta("26", "errore sul test di un solo albero", errore_albero, 0.304, 6e-4)
  confronta("26", "bagging: errore sul test e OOB", c(ultimo$test[ultimo$metodo == "bagging"], ultimo$oob[ultimo$metodo == "bagging"]), c(0.229, 0.24), 6e-4)
  confronta("26", "foresta: errore sul test e OOB", c(ultimo$test[ultimo$metodo == "foresta"], ultimo$oob[ultimo$metodo == "foresta"]), c(0.226, 0.26), 6e-4)
}, envir = e)
e <- esegui("boost")
if (!is.null(e)) local({
  confronta("27", "loss iniziale: training, validazione, test", unname(as.numeric(hist[1, 2:4])), c(1.3922, 1.5813, 1.7556), 6e-4)
  confronta("27", "loss finale: training, validazione, test", unname(as.numeric(tail(hist[, 2:4], 1))), c(0.0276, 0.2659, 0.2221), 6e-4)
  confronta("27", "selezione su validazione: passo e perdita", c(best, hist$validazione[best + 1L]), c(74, 0.2302), c(0, 6e-4))
  confronta("27", "loss test dopo tuning", hist$test[best + 1L], 0.1917, 6e-4)
}, envir = e)
e <- esegui("reti-neurali")
if (!is.null(e)) local({
  confronta("28", "perdita finale: training e validazione", unname(fit$storia[E + 1, ]), c(0.1255, 0.166), 6e-5)
  confronta("28", "accuratezza di validazione", mean((plogis(avanti(fit$par, Xva)$z) > 0.5) == yva), 0.933, 6e-4)
  err_grad <- max(abs(num - unlist(gradiente(par0, Xtr, ytr)))) / max(abs(num))
  registra("28", "controllo del gradiente (differenze finite)", is.finite(err_grad) && err_grad < 1e-6, sprintf("errore relativo R %.4g", err_grad))
  # "20 inizializzazioni" richiede una seconda azione utente.
  # Nello snapshot predefinito il browser mostra "premi il pulsante".
  # Il confronto R/JS del laboratorio 28 usa perdita, accuratezza e gradiente.
}, envir = e)
e <- esegui("pca")
if (!is.null(e)) local({
  confronta("29", "lambda1: media e sd nelle repliche", c(mean(repliche$lambda1), sd(repliche$lambda1)), c(4.069, 0.802), 6e-4)
  confronta("29", "sin^2 medio dell'angolo di PC1", mean(sin(repliche$angolo * pi / 180)^2), 0.0098, 6e-5)
}, envir = e)
e <- esegui("clustering")
if (!is.null(e)) local({
  confronta("30", "WCSS della soluzione migliore (kmeans Lloyd)", km$tot.withinss, 93.195, 6e-4)
  confronta("30", "ARI: k-means, gerarchico, tra metodi", c(ari(km$cluster, gruppo), ari(gruppi_h, gruppo), ari(km$cluster, gruppi_h)), c(1, 1, 1), 6e-4)
}, envir = e)
e <- esegui("dbscan")
if (!is.null(e)) local({
  tipo <- ifelse(db$core, "core", ifelse(db$cluster > 0, "bordo", "rumore"))
  confronta("31", "cluster, core, bordo, rumore", c(max(db$cluster), sum(tipo == "core"), sum(tipo == "bordo"), sum(tipo == "rumore")), c(2, 249, 3, 8), 0)
  confronta("31", "ARI: k-means, Ward, DBSCAN", c(ari(km$cluster, gruppo), ari(ward, gruppo), ari(db$cluster, gruppo)), c(0.121, 0.391, 0.984), 6e-4)
}, envir = e)
# LAB 32 - Moran: verifica numerica dedicata (R base, spdep opzionale).
if (is.null(SOLO) || "moran" %in% SOLO) {
 fmoran <- if (file.exists("verifica/verifica_moran.R")) "verifica/verifica_moran.R" else "verifica_moran.R"
 err_moran <- tryCatch({ source(fmoran, local = TRUE); NULL }, error = function(e) conditionMessage(e))
 registra("32", "Moran globale: confronto JS-R su sei scenari", is.null(err_moran),
          if (is.null(err_moran)) "sei scenari, pesi e lag verificati" else err_moran)
}

# LAB 33 - LISA e MAUP: benchmark deterministici R1, correzioni multiple e test condizionali.
if (is.null(SOLO) || "lisa" %in% SOLO) {
  flisa <- if (file.exists("verifica/verifica_lisa.R")) "verifica/verifica_lisa.R" else "verifica_lisa.R"
  err_lisa <- tryCatch({ source(flisa, local = TRUE); NULL }, error = function(e) conditionMessage(e))
  registra("33", "LISA e MAUP: confronto JS-R su sette scenari", is.null(err_lisa),
           if (is.null(err_lisa)) "I locali, E condizionale, MAUP, BH e BY" else err_lisa)
}


# LAB 34 - Processi puntuali: test R1 per K translation, NN, quadrats e simulazione CSR.
if (is.null(SOLO) || "processi-puntuali" %in% SOLO) {
  fpp <- if (file.exists("verifica/verifica_processi_puntuali.R")) "verifica/verifica_processi_puntuali.R" else "verifica_processi_puntuali.R"
  err_pp <- tryCatch({ source(fpp, local = TRUE); NULL }, error = function(e) conditionMessage(e))
  registra("34", "Processi puntuali: quattro DGP, K, NN e CSR", is.null(err_pp),
           if (is.null(err_pp)) "identita JS-R e benchmark CSR" else err_pp)
}


# LAB 35 - Variogrammi: quattro benchmark deterministici R1 e modelli.
if (is.null(SOLO) || "variogrammi" %in% SOLO) {
  fgeo <- if (file.exists("verifica/verifica_variogrammi.R")) "verifica/verifica_variogrammi.R" else "verifica_variogrammi.R"
  err_geo <- tryCatch({ source(fgeo, local = TRUE); NULL }, error = function(e) conditionMessage(e))
  registra("35", "Variogrammi: quattro DGP, bin, direzioni, covarianza", is.null(err_geo),
           if (is.null(err_geo)) "identita JS-R e modelli teorici" else err_geo)
}


cat("\n═══ Riepilogo ═══════════════════════════════════════════════\n")
print(table(.verifica$esito))
if (any(.verifica$esito == "DIVERSO")) { cat("\nControlli non superati:\n"); print(.verifica[.verifica$esito == "DIVERSO", c("lab", "controllo", "dettaglio")], row.names = FALSE) } else cat("\nTutti i controlli eseguiti sono superati.\n")
write.csv(.verifica, "verifica_statatlas_esiti.csv", row.names = FALSE)
cat("Esiti salvati in verifica_statatlas_esiti.csv\n")
