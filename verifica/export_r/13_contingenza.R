# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 13 — Tabelle di contingenza
# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
r <- 2; k <- 2; n <- 40; V <- 0; c1 <- 0.3; B <- 1000

# Legge congiunta: p_ij = r_i c_j (1 + lambda a_i b_j), punteggi standardizzati; V = lambda / sqrt(min(r, k) - 1)
righe <- rep(1 / r, r); colonne <- c(c1, rep((1 - c1) / (k - 1), k - 1))
std <- function(w) { x <- -seq_along(w); x <- x - sum(w * x); x / sqrt(sum(w * x^2)) }
lambda <- V * sqrt(min(r, k) - 1)
P <- outer(righe, colonne) * (1 + lambda * outer(std(righe), std(colonne)))   # righe x colonne
soglie <- cumsum(as.vector(t(P)))[-(r * k)]

estrai <- function() matrix(tabulate(findInterval(runif(n), soglie) + 1, r * k), r, k, byrow = TRUE)
replica <- function() {
  tab <- estrai()
  if (any(rowSums(tab) == 0) || any(colSums(tab) == 0)) return(tibble(x2 = NA, p = 1, p_yates = 1, p_fisher = 1, v = NA, attesa_min = 0))
  q <- suppressWarnings(chisq.test(tab, correct = FALSE))
  tibble(x2 = unname(q$statistic), p = q$p.value, p_yates = suppressWarnings(chisq.test(tab))$p.value, p_fisher = fisher.test(tab)$p.value,
         v = sqrt(x2 / (n * (min(r, k) - 1))), attesa_min = min(q$expected))
}
sim <- map(seq_len(B), \(b) replica()) |> list_rbind()
sintesi <- sim |> summarise(across(starts_with("p"), \(p) mean(p <= 0.05)), media_x2 = mean(x2, na.rm = TRUE), media_v = mean(v, na.rm = TRUE),
     attese_piccole = mean(attesa_min < 5))
sintesi
gdl <- (r - 1) * (k - 1)
c(rifiuto_asintotico = pchisq(qchisq(0.95, gdl), gdl, ncp = n * lambda^2, lower.tail = FALSE))

# Probabilità di rifiuto esatta del test di Pearson: somma su tutte le tabelle 2 x 2 con totale n
tutte <- expand_grid(a = 0:n, b = 0:n, c = 0:n) |> filter(a + b + c <= n) |> mutate(d = n - a - b - c)
pr <- with(tutte, exp(lfactorial(n) - lfactorial(a) - lfactorial(b) - lfactorial(c) - lfactorial(d) + a * log(P[1, 1]) + b * log(P[1, 2]) + c * log(P[2, 1]) + d * log(P[2, 2])))
x2 <- with(tutte, n * (a * d - b * c)^2 / ((a + b) * (c + d) * (a + c) * (b + d)))
c(livello_esatto_Pearson = sum(pr[is.finite(x2) & x2 >= qchisq(0.95, 1)]))

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

ggplot(filter(sim, is.finite(x2)), aes(x2)) + geom_histogram(aes(y = after_stat(density)), bins = 40, boundary = 0, fill = "#0072B2", alpha = 0.3) +
  stat_function(fun = dchisq, args = list(df = gdl), xlim = c(0.05, max(sim$x2, na.rm = TRUE)), colour = "#9A3412") +
  labs(title = "Statistica X2 e legge chi-quadrato", x = "X2", y = "densità") + theme_statatlas()

# Paradosso di Simpson: calcoli renali, Charig et al. (1986), dati reali
calcoli <- tribble(~trattamento, ~dimensione, ~successi, ~casi, "A", "piccoli", 81, 87, "A", "grandi", 192, 263, "B", "piccoli", 234, 270, "B", "grandi", 55, 80)
calcoli |> mutate(quota = successi / casi)
calcoli |> summarise(quota = sum(successi) / sum(casi), .by = trattamento)
w <- 0.75   # quota di calcoli grandi nel gruppo A
c(A = (1 - w) * 81 / 87 + w * 192 / 263, B = 289 / 350)
