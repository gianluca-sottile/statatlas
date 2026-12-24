# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 02 — Probabilità condizionata e teorema di Bayes
# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
prevalenza <- 0.01; sensibilita <- 0.9; specificita <- 0.95; N <- 1000

# Tre uniformi per persona: stato di salute, primo test, secondo test
u <- matrix(runif(3 * N), ncol = 3, byrow = TRUE)
persone <- tibble(malato = u[, 1] < prevalenza) |>
  mutate(p_pos = if_else(malato, sensibilita, 1 - specificita), test1 = u[, 2] < p_pos, test2 = u[, 3] < p_pos)
persone |> count(malato, test1)

# Teorema di Bayes
dopo_positivo <- function(p, k = 1) p * sensibilita^k / (p * sensibilita^k + (1 - p) * (1 - specificita)^k)
dopo_negativo <- function(p) p * (1 - sensibilita) / (p * (1 - sensibilita) + (1 - p) * specificita)
confronto <- tibble(quantita = c("P(+)", "P(malato | +)", "P(sano | -)", "P(malato | ++)"),
  teoria = c(prevalenza * sensibilita + (1 - prevalenza) * (1 - specificita), dopo_positivo(prevalenza), 1 - dopo_negativo(prevalenza), dopo_positivo(prevalenza, 2)),
  simulazione = with(persone, c(mean(test1), mean(malato[test1]), mean(!malato[!test1]), mean(malato[test1 & test2]))))
confronto

# Stesso risultato sulla scala delle quote: quote finali = quote iniziali x rapporto di verosimiglianza
quote <- prevalenza / (1 - prevalenza) * sensibilita / (1 - specificita)
c(LR = sensibilita / (1 - specificita), probabilita = if (is.finite(quote)) quote / (1 + quote) else 1)

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

tibble(p = 10^seq(-3, -0.001, length.out = 300)) |>
  mutate(`un positivo` = dopo_positivo(p), `due positivi` = dopo_positivo(p, 2), `un negativo` = dopo_negativo(p), `nessun test` = p) |>
  pivot_longer(-p) |> ggplot(aes(p, value, colour = name)) + geom_line(linewidth = 0.9) + geom_vline(xintercept = prevalenza, linetype = "dotted") +
  scale_x_log10(labels = scales::percent) + scale_y_continuous(labels = scales::percent) +
  labs(title = "Probabilità di malattia dopo il test", x = "prima del test", y = "dopo il test", colour = NULL) + theme_statatlas()
