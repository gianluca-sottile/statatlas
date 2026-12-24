# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 24 — ROC, soglie e calibrazione
# R0: stessi dati di StatAtlas con R ≥ 4.1 e lo stesso seed.
# ───────────────────────────────────────────────────────────────
library(tidyverse)

set.seed(2026)
n <- 500; prevalenza <- 0.3; d <- 1.5; soglia <- 0.5; costo_fn <- 1

# Classe, poi predittore X ~ N(d * y, 1): due uniformi per caso
u <- matrix(runif(2 * n), ncol = 2, byrow = TRUE)
y <- as.integer(u[, 1] < prevalenza); x <- d * y + qnorm(u[, 2])
logit_vero <- qlogis(prevalenza) + d * x - d^2 / 2          # teorema di Bayes
p <- plogis(0 + 1 * logit_vero)                    # probabilità dichiarata
dati <- tibble(y, p)

alla_soglia <- function(t) dati |> summarise(sensibilita = mean(p[y == 1] >= t), specificita = mean(p[y == 0] < t), precisione = mean(y[p >= t]), accuratezza = mean((p >= t) == y),
  costo = mean(costo_fn * (y == 1 & p < t) + (y == 0 & p >= t)))
metriche <- alla_soglia(soglia)
metriche
alla_soglia(1 / (1 + costo_fn))   # soglia ottima se p è calibrata

# AUC come quota di coppie ordinate bene, errore standard di DeLong
p1 <- p[y == 1]; p0 <- p[y == 0]
v1 <- map_dbl(p1, \(s) mean(p0 < s) + mean(p0 == s) / 2); v0 <- map_dbl(p0, \(s) mean(p1 > s) + mean(p1 == s) / 2)
auc <- mean(v1); es_auc <- sqrt(var(v1) / length(p1) + var(v0) / length(p0))
c(AUC = auc, basso = auc - 1.96 * es_auc, alto = auc + 1.96 * es_auc, teorica = pnorm(d / sqrt(2)))

# Calibrazione: Brier e ricalibrazione logistica
brier <- mean((p - y)^2)
ricalibra <- glm(y ~ qlogis(p), family = binomial)
c(brier = brier, intercetta = coef(ricalibra)[[1]], pendenza = coef(ricalibra)[[2]])

theme_statatlas <- function(base_size = 12) {
  theme_minimal(base_size = base_size, base_family = "serif") +
    theme(panel.grid.minor = element_blank(), legend.position = "top",
          plot.background = element_rect(fill = "#FAF8F3", colour = NA))
}

curva <- dati |> arrange(desc(p)) |> mutate(vp = cumsum(y) / sum(y), fp = cumsum(1 - y) / sum(1 - y), precisione = cumsum(y) / row_number())
ggplot(curva, aes(fp, vp)) + geom_step(colour = "#0072B2", linewidth = 0.9) + geom_abline(linetype = "dashed") + coord_equal() +
  labs(title = "Curva ROC", x = "1 - specificità", y = "sensibilità") + theme_statatlas()
ggplot(curva, aes(vp, precisione)) + geom_line(colour = "#009E73") + geom_hline(yintercept = prevalenza, linetype = "dashed") + ylim(0, 1) + labs(x = "sensibilità",
     y = "precisione") + theme_statatlas()

dati |> mutate(classe = pmin(floor(p * 10), 9)) |> summarise(p_medio = mean(p), frequenza = mean(y), n = n(), .by = classe) |>
  ggplot(aes(p_medio, frequenza, size = n)) + geom_abline(linetype = "dashed") + geom_point(colour = "#D55E00") + coord_equal(xlim = c(0, 1), ylim = c(0, 1)) +
  labs(title = "Diagramma di affidabilità", x = "probabilità dichiarata", y = "frequenza osservata") + theme_statatlas()
