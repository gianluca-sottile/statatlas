# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 20 — PCR e PLS
# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 50; p <- 10; decadimento <- 0.7; R2 <- 0.5; B <- 200; K <- 5

# Popolazione: autovettori V (base di coseni) e autovalori lambda di Sigma, segnale theta sui punteggi standardizzati
V <- outer(seq_len(p), seq_len(p), \(i, j) sqrt(if_else(j == 1, 1, 2) / p) * cos(pi * (i - 0.5) * (j - 1) / p))
lambda <- decadimento^(0:(p - 1)); lambda <- lambda * p / sum(lambda)
theta <- as.numeric(seq_len(p) == 5)
beta <- drop(V %*% (theta / sqrt(lambda))); sigma2 <- (1 - R2) / R2

# Coefficienti per k = 0, ..., p componenti (colonne)
pcr <- function(X, y) { e <- eigen(crossprod(X), symmetric = TRUE); g <- drop(crossprod(e$vectors, crossprod(X, y))) / e$values
  cbind(0, t(apply(sweep(e$vectors, 2, g, "*"), 1, cumsum))) }
pls <- function(X, y) {                      # PLS1, algoritmo NIPALS
  R <- P <- matrix(0, p, 0); b <- numeric(p); out <- matrix(0, p, p + 1)
  for (h in seq_len(p)) {
    w <- drop(crossprod(X, y)); w <- w / sqrt(sum(w^2)); s <- drop(X %*% w); q <- sum(s * y) / sum(s^2)
    r <- w; for (j in seq_len(ncol(R))) r <- r - sum(P[, j] * w) * R[, j]
    l <- drop(crossprod(X, s)) / sum(s^2); X <- X - tcrossprod(s, l); P <- cbind(P, l); R <- cbind(R, r)
    b <- b + q * r; out[, h + 1] <- b
  }
  out
}
metodi <- list(pcr = pcr, pls = pls)
errore <- function(b, m, my) sigma2 + colSums(lambda * crossprod(V, b - beta)^2) + (my - drop(m %*% b))^2   # atteso su nuovi dati, esatto

replica <- function() {
  U <- qnorm(matrix(runif(n * (p + 1)), ncol = p + 1, byrow = TRUE)); Z <- U[, seq_len(p)]
  X <- Z %*% (sqrt(lambda) * t(V)); y <- drop(Z %*% theta) + sqrt(sigma2) * U[, p + 1]
  fold <- sample(rep_len(seq_len(K), n)); m <- colMeans(X); my <- mean(y); Xc <- sweep(X, 2, m)
  map(metodi, \(f) {
    cv <- rowSums(sapply(seq_len(K), \(k) { tr <- fold != k; mk <- colMeans(X[tr, ]); b <- f(sweep(X[tr, ], 2, mk), y[tr] - mean(y[tr]))
      colSums((y[!tr] - mean(y[tr]) - sweep(X[!tr, , drop = FALSE], 2, mk) %*% b)^2) })) / n
    e <- errore(f(Xc, y - my), m, my); tibble(k = 0:p, errore = e, scelto = k == which.min(cv) - 1)
  }) |> list_rbind(names_to = "metodo")
}
sim <- map(seq_len(B), \(i) replica()) |> list_rbind(names_to = "campione")

medie <- sim |> summarise(errore = mean(errore), .by = c(metodo, k))
medie |> pivot_wider(names_from = metodo, values_from = errore)
scelti <- sim |> filter(scelto) |> summarise(errore_cv = mean(errore), k_medio = mean(k), .by = metodo)
scelti
c(rumore = sigma2, minimi_quadrati = sigma2 * (1 + 1 / n) * (n - 2) / (n - p - 2))   # valori esatti

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

ggplot(medie, aes(k, errore, colour = metodo, linetype = metodo)) + geom_line(linewidth = 1) + geom_point() + geom_hline(yintercept = sigma2, linetype = "dotted") +
  scale_colour_manual(values = c(pcr = "#0072B2", pls = "#009E73")) + labs(title = "Errore di previsione e numero di componenti", x = "componenti usate",
     y = "errore medio") + theme_statatlas()

# Pacchetto pls (se installato): stesse stime con pls::pcr() e pls::plsr(method = "oscorespls")
