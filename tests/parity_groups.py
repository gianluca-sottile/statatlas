"""Gruppi di laboratori per il confronto numerico R/JavaScript (nome, id nell'ordine di confronto, generatore)."""
GROUPS = [
    ('classici', ('distribuzioni bivariata simulazione lgn-tcl adattamento stimatori fisher intervalli test regressione '
                  'regressione-lp glm arma quantilica penalizzata spline').split(), 'gen_verifica_R_01_16.js'),
    ('apprendimento', 'segmentata validazione knn alberi boost reti-neurali pca clustering dbscan'.split(), 'gen_verifica_R.js'),
    ('nuovi', 'descrittiva bayes due-campioni contingenza pcr-pls roc'.split(), 'gen_verifica_R_nuovi.js'),
]


def lab_number(root, lab):
    """Numero progressivo a due cifre dal catalogo di src/core/app.js."""
    import re
    return re.search(r"\{ id: '" + re.escape(lab) + r"', num: '(\d\d)'", (root / 'src/core/app.js').read_text('utf-8'))[1]
