#!/usr/bin/env python3
"""Collaudo nel browser dei sei laboratori introdotti con la 3.0 (390 e 1366 px):
trascinamento e tastiera, più comandi modificati in sequenza, dati manuali salvati e riaperti, soglia trascinabile."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / 'index.html').read_text(encoding='utf-8')
LABS = 'descrittiva bayes due-campioni contingenza pcr-pls roc'.split()


def go(page, lab):
    page.evaluate('(id) => { location.hash = "#/" + id; }', lab)
    page.wait_for_function('(id) => SA.currentLab === id', arg=lab)


def choose(page, label, value):
    page.evaluate("""([label, value]) => {
      const box = [...document.querySelectorAll('.controls label')].find(x => x.querySelector('span')?.textContent === label);
      const s = box.querySelector('select'); s.value = value; if (s.value !== value) throw Error('missing ' + label + ' ' + value);
      s.dispatchEvent(new Event('change', {bubbles: true})); }""", [label, value])


def number(text):
    return float(text.replace('−', '-').replace(',', '.').split(' ')[0])


def cell(page, start, col):
    return number(page.evaluate("""([start, col]) => [...document.querySelectorAll('table.tv tbody tr')]
      .find(t => t.children[0].textContent.startsWith(start)).children[col].textContent""", [start, col]))


def finish(page):
    page.evaluate("""document.querySelector('.controls button[aria-label^="Completa"]').click()""")
    page.wait_for_function('() => !document.querySelector("[data-busy]")', timeout=120000)


def code(page):
    return page.locator('pre[aria-label="Codice R"]').first.text_content()


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=which('chromium') or which('google-chrome') or None, args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width in (1366, 390):
        page = browser.new_page(viewport={'width': width, 'height': 900})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_content(HTML, wait_until='load')
        # 01: trascinare un punto sposta la media di Δ/n
        go(page, 'descrittiva'); finish(page)
        mean0, med0 = cell(page, 'Media', 2), cell(page, 'Mediana', 2)
        fig = page.locator('.lab-grid .fig').first
        fig.scroll_into_view_if_needed(); page.wait_for_timeout(150)
        big = page.evaluate("""() => { const c = [...document.querySelectorAll('.lab-grid .fig circle[data-i]')];
          const m = c.reduce((a, b) => +b.getAttribute('cx') > +a.getAttribute('cx') ? b : a); const r = m.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }""")
        page.mouse.move(*big); page.mouse.down(); page.mouse.move(big[0] + 25, big[1], steps=4); page.wait_for_timeout(80); page.mouse.up(); page.wait_for_timeout(80)
        assert cell(page, 'Media', 2) > mean0 and abs(cell(page, 'Mediana', 2) - med0) < 0.011, (width, 'drag', mean0, cell(page, 'Media', 2))
        page.locator('.key-points').first.focus(); before = cell(page, 'Media', 2)
        for _ in range(5): page.keyboard.press('Shift+ArrowRight')
        assert cell(page, 'Media', 2) >= before, (width, 'keyboard')
        saved = page.evaluate('SA.experiments.capture()')
        assert saved['manualData']['manual'] and len(saved['manualData']['points']) == 50, saved['manualData']
        target = cell(page, 'Media', 2)
        go(page, 'bayes'); go(page, 'descrittiva')
        page.evaluate('(d) => SA.labs.descrittiva.importManualExperimentData(d)', saved['manualData'])
        assert abs(cell(page, 'Media', 2) - target) < 0.011, (width, 'manual data restore')
        # comandi in sequenza: ogni modifica deve valere anche dopo il riavvio provocato dalla precedente
        for lab, edits, expected in (
            ('descrittiva', (('Forma della distribuzione', 'exp'), ('Numerosità n', '100'), ('Valori anomali', '3')), ('n <- 100', 'qexp', '+ 100')),
            ('bayes', (('Prevalenza', '0.1'), ('Persone N', '100')), ('prevalenza <- 0.1', 'N <- 100')),
            ('due-campioni', (('Disegno', 'pair'), ('Numerosità n₁', '25'), ('Repliche B', '200')), ('n1 <- 25; n2 <- 25', 'rho', 'B <- 200')),
            ('contingenza', (('Dimensioni', '3x3'), ('Numerosità n', '20'), ('Repliche B', '200')), ('r <- 3; k <- 3; n <- 20', 'B <- 200')),
            ('pcr-pls', (('Dove sta il segnale', 'all'), ('Predittori p', '15'), ('n training', '25'), ('Campioni B', '50')), ('n <- 25; p <- 15', 'B <- 50', 'rep(1 / sqrt(p), p)')),
            ('roc', (('Probabilità dichiarate', 'over'), ('Prevalenza', '0.02'), ('Casi n', '100')), ('n <- 100; prevalenza <- 0.02', '2.5 * logit_vero'))):
            go(page, lab)
            for label, value in edits: choose(page, label, value)
            text = code(page)
            assert all(x in text for x in expected), (width, lab, [x for x in expected if x not in text])
            finish(page)
            assert not errors, (width, lab, errors)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), (width, lab, 'overflow')
        # 24: soglia trascinabile, collegata al cursore e al codice R
        fig = page.locator('.lab-grid .fig').first; fig.scroll_into_view_if_needed(); page.wait_for_timeout(150)
        box = fig.locator('svg[role=img]').first.bounding_box()
        page.mouse.move(box['x'] + box['width'] * .5, box['y'] + box['height'] * .5); page.mouse.down()
        page.mouse.move(box['x'] + box['width'] * .3, box['y'] + box['height'] * .5, steps=4); page.wait_for_timeout(80); page.mouse.up()
        thr = float(page.locator('.controls input[aria-label="Soglia"]').input_value())
        assert .1 < thr < .4 and f'soglia <- {thr:g}' in code(page), (width, thr)
        # la calibrazione non cambia la ROC
        auc = {}
        for cal in ('ok', 'over', 'under', 'shift'):
            choose(page, 'Probabilità dichiarate', cal); choose(page, 'Prevalenza', '0.3'); finish(page); auc[cal] = cell(page, 'AUC', 2)
        assert len(set(auc.values())) == 1, auc
        assert not errors, errors
        print(f'PASS {width}px: sei nuovi laboratori, trascinamento, tastiera, comandi in sequenza, dati manuali, soglia, invarianza della ROC')
        page.close()
    browser.close()
