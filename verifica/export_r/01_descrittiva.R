# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 01 — Descrivere i dati
# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(12)
n <- 50
x <- 50 + 10 * qnorm(runif(n))

# Riassunti: quantili di tipo 7, come nel boxplot di ggplot2
asimmetria <- function(x) mean((x - mean(x))^3) / mean((x - mean(x))^2)^1.5
riassunto <- tibble(media = mean(x), mediana = median(x), dev_std = sd(x), IQR = IQR(x), asimmetria = asimmetria(x))
riassunto
quantile(x)
sum(x - mean(x))   # zero, a meno dell'arrotondamento

# Media e mediana al crescere dei dati
percorso <- tibble(k = seq_len(n), media = cumsum(x) / k, mediana = map_dbl(k, \(i) median(x[seq_len(i)])))

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

classi <- ceiling(diff(range(x)) / (2 * IQR(x) * n^(-1/3)))
ggplot(tibble(x), aes(x)) +
  geom_histogram(aes(y = after_stat(density)), breaks = seq(min(x), max(x), length.out = classi + 1),
                 fill = "#0072B2", alpha = 0.25, colour = "#0072B2") +
  geom_boxplot(aes(y = -0.004), width = 0.004, orientation = "y") +
  geom_vline(xintercept = mean(x), colour = "#9A3412") + geom_vline(xintercept = median(x), linetype = "dashed", colour = "#0072B2") +
  labs(title = "Istogramma e boxplot", subtitle = "Linea continua: media · tratteggio: mediana", x = "valore", y = "densità") + theme_statatlas()

percorso |> pivot_longer(-k) |> ggplot(aes(k, value, colour = name, linetype = name)) + geom_line(linewidth = 0.8) +
  labs(x = "osservazioni raccolte", y = "valore", colour = NULL, linetype = NULL) + theme_statatlas()

# Stesso boxplot, dati diversi: 101 valori, gli indici 1, 26, 51, 76, 101 sono i cinque numeri
q <- quantile(x, names = FALSE)
riempi <- function(g) c(unlist(map(1:4, \(a) { u <- (0:24) / 25; q[a] + (q[a + 1] - q[a]) * g[[a]](u) })), q[5])
sx <- \(u) u^3; dx <- \(u) 1 - (1 - u)^3; piatto <- \(u) u
insiemi <- list(regolare = riempi(list(piatto, piatto, piatto, piatto)), due_gruppi = riempi(list(dx, sx, dx, sx)), centro = riempi(list(dx, dx, sx, sx)))
sapply(insiemi, quantile)   # colonne identiche
sapply(insiemi, mean)       # medie diverse
