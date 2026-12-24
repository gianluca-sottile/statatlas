# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 12 — Confronto tra due campioni
# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n1 <- 10; n2 <- 50; sigma1 <- 3; sigma2 <- 1; delta <- 0; B <- 1000; M <- 199
errori <- function(n) qnorm(runif(n))

replica <- function() {
  z1 <- errori(n1); z2 <- errori(n2)
  x <- delta + sigma1 * z1
  y <- sigma2 * z2
  a <- t.test(x, y, var.equal = TRUE); w <- t.test(x, y)   # Student e Welch
  z <- c(x, y); N <- n1 + n2
  stat <- function(i) mean(z[i]) - mean(z[-i])
  perm <- replicate(M, stat(sample.int(N, n1)))
  p_perm <- (1 + sum(abs(perm) >= abs(stat(seq_len(n1))) - 1e-10)) / (M + 1)
  tibble(p_a = a$p.value, p_welch = w$p.value, p_perm = p_perm,
         copre_a = a$conf.int[1] <= delta & delta <= a$conf.int[2], copre_welch = w$conf.int[1] <= delta & delta <= w$conf.int[2],
         diff = mean(x) - mean(y), basso = w$conf.int[1], alto = w$conf.int[2])
}
sim <- map(seq_len(B), \(b) replica()) |> list_rbind()

# Errore di primo tipo al 5% e copertura degli intervalli; p_a = t di Student
sintesi <- sim |> summarise(across(starts_with("p_"), \(p) mean(p <= 0.05)), across(starts_with("copre"), mean))
sintesi
sqrt(0.05 * 0.95 / B) * 1.96   # margine Monte Carlo attorno al 5%

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

sim |> pivot_longer(starts_with("p_"), names_to = "test", values_to = "p") |> ggplot(aes(p)) +
  geom_histogram(aes(y = after_stat(density)), breaks = seq(0, 1, 0.05), fill = "#0072B2", alpha = 0.3, colour = "#0072B2") +
  geom_hline(yintercept = 1, linetype = "dashed") + facet_wrap(~ test) + labs(title = "Distribuzione dei p-value", x = "p", y = "densità") + theme_statatlas()

sim |> slice_tail(n = 40) |> mutate(i = row_number(), contiene = basso <= delta & delta <= alto) |> ggplot(aes(diff, i, colour = contiene)) +
  geom_pointrange(aes(xmin = basso, xmax = alto), size = 0.2) + geom_vline(xintercept = delta) + labs(x = "differenza delle medie", y = NULL) + theme_statatlas()
