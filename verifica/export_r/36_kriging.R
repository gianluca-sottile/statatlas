# ───────────────────────────────────────────────────────────────
# StatAtlas · Lab 30 — kriging del campo latente in Sicilia
# Confini: Istat, confini delle unità amministrative a fini statistici al 1/1/2026 (CC BY 4.0).
# VALORI E POSIZIONI SIMULATI nel browser: non sono dati osservati. Coordinate in metri, EPSG:32633.
# R1: stesse previsioni e varianze risolvendo le equazioni di kriging in forma esplicita (modello noto).
# gstat come controllo: vgm(..., Err = nugget) fa prevedere il campo latente invece della misura.
# ───────────────────────────────────────────────────────────────
library(gstat); library(sp)

# sensori (km, EPSG:32633) e misure simulate = 50 + 10 (Z + errore)
sx <- c(
  200.5600000, 50.56000000, 320.5600000, 284.5600000, 128.5600000, 284.5600000, 122.5600000, 248.5600000,
  218.5600000, 164.5600000, 182.5600000, 98.56000000
)
sy <- c(
  230.0700000, 254.0700000, 308.0700000, 134.0700000, 296.0700000, 224.0700000, 212.0700000, 284.0700000,
  164.0700000, 182.0700000, 278.0700000, 254.0700000
)
z <- c(
  33.9154252632, 36.9791552462, 52.1358067817, 36.4419446469, 62.7478395523, 52.9400561387, 44.1507947164, 39.6251980289,
  54.7277833855, 46.9516982286, 44.6894832926, 59.8642439073
)
# modello noto (unità del valore mostrato): esponenziale, sill parziale 100, phi = 40 km, errore di misura 5
s2 <- 100; phi <- 40; tau2 <- 5
# celle di previsione di controllo
tx <- c(
  248.5600000, 260.5600000, 158.5600000
)
ty <- c(
  134.0700000, 212.0700000, 254.0700000
)

D  <- as.matrix(dist(cbind(sx, sy))); C <- s2 * exp(-D / phi) + diag(tau2, length(z))
c0 <- s2 * exp(-sqrt(outer(sx, tx, "-")^2 + outer(sy, ty, "-")^2) / phi)
one <- rep(1, length(z)); Ci <- solve(C)
nu <- as.vector((t(one) %*% Ci %*% c0 - 1) / as.vector(t(one) %*% Ci %*% one))
w <- Ci %*% (c0 - one %o% nu)
pred <- as.vector(t(w) %*% z)
var <- s2 - colSums(w * c0) - nu
pred_browser <- c(
  45.5577772245, 47.9943990346, 47.2515214644
)
sd_browser <- c(
  8.85331996372, 8.45190315138, 8.51559466481
)
stopifnot(max(abs(pred - pred_browser)) < 1e-6, max(abs(sqrt(var) - sd_browser)) < 1e-6)

dat <- data.frame(x = sx, y = sy, z); coordinates(dat) <- ~ x + y; nd <- data.frame(x = tx, y = ty); coordinates(nd) <- ~ x + y
k <- krige(z ~ 1, dat, nd, model = vgm(psill = s2, "Exp", range = phi, Err = tau2))
print(cbind(gstat = k$var1.pred, browser = pred_browser))
