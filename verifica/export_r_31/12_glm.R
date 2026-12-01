# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 12 — GLM: Binomiale, legame logit (regressione logistica)
# Con R ≥ 4.1 e lo stesso seed si ottengono gli stessi campioni di StatAtlas.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 50; B <- 1000; b0 <- -0.5; b1 <- 1.2
x <- -2 + 4 * (seq_len(n) - 0.5) / n

# Un campione, un adattamento: stima, errore standard, convergenza
adatta <- function() {
  y <- qbinom(runif(n), size = 1, prob = plogis(b0 + b1 * x))
  fit <- suppressWarnings(glm(y ~ x, family = binomial))
  s <- summary(fit)$coefficients
  # stime enormi = separazione (logistica) o stima non finita
  tibble(b0_hat = s[1, 1], b1_hat = s[2, 1], se = s[2, 2], finita = fit$converged & abs(s[2, 1]) < 30)
}
sim <- map(seq_len(B), \(m) adatta()) |> list_rbind()

sim |> summarise(separazione = mean(!finita))
sim |> filter(finita) |>
  summarise(media = mean(b1_hat), dev_std = sd(b1_hat), copertura_wald = mean(abs(b1_hat - b1) <= 1.96 * se))

# Deviazione standard asintotica dall’informazione di Fisher nel vero β
mu <- plogis(b0 + b1 * x); w <- mu * (1 - mu)
X <- cbind(1, x)
V_teorica <- solve(t(X) %*% (w * X))
sqrt(V_teorica[2, 2])

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

sim |> filter(finita) |>
  ggplot(aes(b1_hat)) +
  geom_histogram(aes(y = after_stat(density)), bins = 40, fill = "#0072B2", alpha = 0.25, colour = "#0072B2") +
  stat_function(fun = dnorm, args = list(mean = b1, sd = sqrt(solve(t(X) %*% (w * X))[2, 2])), linetype = "dashed", colour = "#D55E00", linewidth = 1) +
  geom_vline(xintercept = b1, linetype = "dotted") +
  labs(title = "Distribuzione della pendenza stimata", x = expression(hat(beta)[1]), y = "densità") +
  theme_statatlas()

ggplot(filter(sim, finita), aes(b0_hat)) +
  geom_histogram(aes(y = after_stat(density)), bins = 40, fill = "#0072B2", alpha = 0.25) +
  stat_function(fun = dnorm, args = list(mean = b0, sd = sqrt(V_teorica[1, 1])), linetype = "dashed", colour = "#D55E00") +
  labs(title = "Distribuzione dell’intercetta stimata", x = expression(hat(beta)[0]), y = "densità") + theme_statatlas()

# Ellissi della distribuzione campionaria asintotica: non regioni di confidenza per un singolo campione
angolo <- seq(0, 2 * pi, length.out = 181)
ellissi <- map_dfr(c(0.5, 0.8, 0.95, 0.99), \(p) {
  z <- sqrt(qchisq(p, df = 2)) * rbind(cos(angolo), sin(angolo))
  xy <- t(chol(V_teorica)) %*% z
  tibble(livello = factor(p), b0_hat = b0 + xy[1, ], b1_hat = b1 + xy[2, ])
})
ggplot(filter(sim, finita), aes(b0_hat, b1_hat)) + geom_point(alpha = 0.35, size = 1) +
  geom_path(data = ellissi, aes(colour = livello), linewidth = 0.7) +
  annotate("point", x = b0, y = b1, shape = 3, size = 3) +
  labs(title = "Coppie di stime e ellissi asintotiche", colour = "Livello") + theme_statatlas()
