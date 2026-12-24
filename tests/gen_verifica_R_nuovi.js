// Confronto numerico R/JavaScript per i sei laboratori introdotti con la 3.0 (configurazione iniziale, stesso seed).
// Uso: node tests/gen_verifica_R_nuovi.js <estrazione.json>; l'estrazione viene da tests/export_numeric_snapshot.py.
const fs = require('fs');
const ex = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const num = s => (String(s).replace(/−/g, '-').replace(/(\d),(\d)/g, '$1.$2').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
const row = (id, start) => { const r = ex[id].rows.find(q => q[0].startsWith(start)); if (!r) throw new Error(id + ': riga mancante ' + start); return r; };
const v = (id, start, col, k) => { const x = num(row(id, start)[col])[k || 0]; if (x === undefined) throw new Error(id + ': valore mancante ' + start); return x; };
const T3 = 6e-4, T2 = 6e-3, IDS = ['descrittiva', 'bayes', 'due-campioni', 'contingenza', 'pcr-pls', 'roc'];
const CHECK = {
  descrittiva: () => `confronta("01", "media, mediana, dev. std, IQR, asimmetria", unlist(riassunto), c(${['Media', 'Mediana', 'Deviazione', 'Differenza inter', 'Asimmetria'].map(s => v('descrittiva', s, 2)).join(', ')}), ${T2})
  confronta("01", "minimo, quartili e massimo", quantile(x), c(${num(ex.descrittiva.kpi[2].split('minimo')[0]).join(', ')}), 6e-2)`,
  bayes: () => `confronta("02", "teorema di Bayes: P(+), VPP, VPN, due positivi", confronto$teoria, c(${['P(test +)', 'P(malato | test +)', 'P(sano', 'P(malato | due'].map(s => v('bayes', s, 1)).join(', ')}), 6e-5)
  confronta("02", "frequenze simulate", confronto$simulazione, c(${['P(test +)', 'P(malato | test +)', 'P(sano', 'P(malato | due'].map(s => v('bayes', s, 2)).join(', ')}), ${T3})`,
  'due-campioni': () => `confronta("12", "rifiuti: Student, Welch, permutazione", unlist(sintesi[1:3]), c(${['· t di Student', '· t di Welch', '· Permutazione'].map(s => num(ex['due-campioni'].rows.find(r => r[0].startsWith('Errore') && r[0].includes(s))[2])[0]).join(', ')}), ${T3})
  confronta("12", "copertura degli intervalli: Student, Welch", unlist(sintesi[4:5]), c(${['· t di Student', '· t di Welch'].map(s => num(ex['due-campioni'].rows.find(r => r[0].startsWith('Copertura') && r[0].includes(s))[2])[0]).join(', ')}), ${T3})
  # livello teorico di Student calcolato dal browser: controllo indipendente con adattamento numerico in R
q1 <- qchisq((1:400 - 0.5) / 400, 9); q2 <- qchisq((1:400 - 0.5) / 400, 49)
  livello <- mean(2 * pnorm(-qt(0.975, 58) * sqrt(outer(9 * q1, q2, "+") / 58 * (1 / 10 + 1 / 50)) / sqrt(9 / 10 + 1 / 50)))
  confronta("12", "livello teorico del test di Student (griglia 400 x 400)", livello, ${num(ex['due-campioni'].rows[0][1])[0]}, 1.1e-3)`,
  contingenza: () => `confronta("13", "rifiuti: Pearson, Yates, Fisher", unlist(sintesi[c("p", "p_yates", "p_fisher")]), c(${['χ² di Pearson', 'χ² con', 'Test esatto'].map(s => num(ex.contingenza.rows.find(r => r[0].includes('· ' + s))[2])[0]).join(', ')}), ${T3})
  confronta("13", "media di X2, media di V, quota di attese piccole", unlist(sintesi[c("media_x2", "media_v", "attese_piccole")]), c(${['Media della statistica', 'V di Cramér', 'Tabelle con'].map(s => v('contingenza', s, 2)).join(', ')}), ${T3})
  confronta("13", "livello esatto di Pearson (enumerazione)", sum(pr[is.finite(x2) & x2 >= qchisq(0.95, 1)]), ${num(ex.contingenza.rows[0][1])[0]}, ${T3})`,
  'pcr-pls': () => `m <- medie |> pivot_wider(names_from = metodo, values_from = errore)
  confronta("20", "errore medio con k = 0, 1, p: PCR", m$pcr[c(1, 2, p + 1)], c(${['Errore senza', 'Errore con una', 'Errore con tutte'].map(s => v('pcr-pls', s, 2)).join(', ')}), ${T3})
  confronta("20", "errore medio con k = 0, 1, p: PLS", m$pls[c(1, 2, p + 1)], c(${['Errore senza', 'Errore con una', 'Errore con tutte'].map(s => v('pcr-pls', s, 3)).join(', ')}), ${T3})
  confronta("20", "minimo: errore e numero di componenti (PCR, PLS)", c(min(m$pcr), which.min(m$pcr) - 1, min(m$pls), which.min(m$pls) - 1), c(${num(row('pcr-pls', 'Errore minimo')[2]).concat(num(row('pcr-pls', 'Errore minimo')[3])).join(', ')}), ${T3})
  confronta("20", "errore con k scelto dalla validazione incrociata", scelti$errore_cv, c(${v('pcr-pls', 'Errore con k scelto', 2)}, ${v('pcr-pls', 'Errore con k scelto', 3)}), ${T3})`,
  roc: () => `confronta("24", "alla soglia: sensibilità, specificità, precisione, accuratezza", unlist(metriche[1:4]), c(${['Sensibilità', 'Specificità', 'Precisione', 'Accuratezza'].map(s => v('roc', s, 2)).join(', ')}), ${T3})
  confronta("24", "AUC e margine di DeLong", c(auc, 1.96 * es_auc), c(${num(row('roc', 'AUC')[2]).join(', ')}), ${T3})
  confronta("24", "Brier e pendenza di calibrazione", c(brier, coef(ricalibra)[[2]]), c(${v('roc', 'Punteggio di Brier', 2)}, ${v('roc', 'Pendenza', 2)}), ${T3})
  q <- function(z) plogis(qlogis(prevalenza) + d * z - d^2 / 2); f <- function(z) prevalenza * dnorm(z, d) + (1 - prevalenza) * dnorm(z)
  confronta("24", "Brier di popolazione (integrate)", integrate(function(z) q(z) * (1 - q(z)) * f(z), -8, 10)$value, ${v('roc', 'Punteggio di Brier', 1)}, ${T3})`
};
const out = [`# StatAtlas · verifica numerica degli script R dei sei laboratori introdotti con la 3.0
stopifnot(getRversion() >= "4.1.0")
RNGkind("Mersenne-Twister", "Inversion", "Rejection")
suppressPackageStartupMessages(library(tidyverse))
.verifica <- data.frame(lab = character(), controllo = character(), esito = character(), dettaglio = character())
registra <- function(lab, controllo, ok, dettaglio = "") {
  .verifica[nrow(.verifica) + 1, ] <<- list(lab, controllo, if (ok) "OK" else "DIVERSO", dettaglio)
  cat(sprintf("  %-8s %-62s %s\\n", if (ok) "OK" else "DIVERSO", controllo, dettaglio))
}
confronta <- function(lab, controllo, ottenuto, atteso, tol) {
  ottenuto <- unname(as.numeric(ottenuto))
  ok <- length(ottenuto) == length(atteso) && all(is.finite(ottenuto)) && all(abs(ottenuto - atteso) <= tol)
  registra(lab, controllo, ok, sprintf("R = %s · browser = %s", paste(signif(ottenuto, 6), collapse = " "), paste(atteso, collapse = " ")))
}
esegui <- function(id) {
  cat("\\n── ", id, " ──────────────────────────────────────────────\\n", sep = "")
  env <- new.env(parent = globalenv()); grDevices::pdf(NULL)
  err <- tryCatch({ eval(parse(text = script[[id]]), envir = env); NULL }, error = function(e) conditionMessage(e))
  grDevices::dev.off()
  registra(id, "lo script si esegue senza errori", is.null(err), if (is.null(err)) "" else err)
  if (is.null(err)) env else NULL
}
script <- list(`];
IDS.forEach((id, i) => out.push(`  \`${id}\` = r"---[\n${ex[id].code}\n]---"${i < IDS.length - 1 ? ',' : ''}`));
out.push(')\n');
IDS.forEach(id => { out.push(`e <- esegui("${id}")`); out.push(`if (!is.null(e)) local({\n  ${CHECK[id]()}\n}, envir = e)`); });
out.push(`
print(table(.verifica$esito))
write.csv(.verifica, "verifica_statatlas_nuovi_esiti.csv", row.names = FALSE)
cat("Esiti salvati in verifica_statatlas_nuovi_esiti.csv\\n")`);
process.stdout.write(out.join('\n') + '\n');
