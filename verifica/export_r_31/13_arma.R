# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 13 — ARIMA(2, 0, 1): φ = (1.2, -0.6), θ = (0, 0)
# Generazione esplicita (non arima.sim) per avere gli stessi numeri di StatAtlas.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
phi <- c(1.2, -0.6); theta <- c(0, 0); T <- 1000; burn <- 200; d <- 0

e <- rnorm(burn + T)
x <- numeric(burn + T)
for (t in seq_along(x)) {
  x1 <- if (t > 1) x[t - 1] else 0; x2 <- if (t > 2) x[t - 2] else 0
  e1 <- if (t > 1) e[t - 1] else 0; e2 <- if (t > 2) e[t - 2] else 0
  x[t] <- phi[1] * x1 + phi[2] * x2 + e[t] + theta[1] * e1 + theta[2] * e2
}
x <- x[-seq_len(burn)]   # scarta il burn-in
if (d == 1) x <- cumsum(x)   # ARIMA(p, 1, q): somma cumulata

# Stazionarietà e invertibilità: moduli delle radici (devono superare 1)
Mod(polyroot(c(1, -phi)))
Mod(polyroot(c(1, theta)))

# ACF e PACF: empiriche e teoriche
confronto <- tibble(ritardo = 1:20,
  acf_emp  = acf(x, lag.max = 20, plot = FALSE)$acf[-1],
  acf_teo  = if (d == 0) ARMAacf(ar = phi, ma = theta, lag.max = 20)[-1] else NA,
  pacf_emp = pacf(x, lag.max = 20, plot = FALSE)$acf[, 1, 1],
  pacf_teo = if (d == 0) ARMAacf(ar = phi, ma = theta, lag.max = 20, pacf = TRUE) else NA)
confronto

# Stima di massima verosimiglianza del modello che ha generato i dati
arima(x, order = c(2, d, 1), include.mean = FALSE)

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

tibble(t = seq_along(x), x = x) |> ggplot(aes(t, x)) + geom_line(colour = "#0072B2", linewidth = 0.3) + theme_statatlas()
tibble(x = x) |> ggplot(aes(x)) + geom_histogram(aes(y = after_stat(density)), bins = 40, fill = "#0072B2", alpha = 0.6) + theme_statatlas()
confronto |>
  pivot_longer(-ritardo, names_to = c("funzione", "tipo"), names_sep = "_") |>
  ggplot(aes(ritardo, value, colour = tipo)) +
  geom_hline(yintercept = c(-1, 1) * 1.96 / sqrt(T), linetype = "dashed", colour = "grey60") +
  geom_point() + geom_line() + facet_wrap(~ funzione) +
  scale_colour_manual(values = c(emp = "#0072B2", teo = "#D55E00")) +
  labs(y = NULL) + theme_statatlas()
