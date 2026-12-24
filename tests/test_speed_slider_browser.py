#!/usr/bin/env python3
"""Comando di velocità 2.3 (modello di Simul2000) nei 31 laboratori animati, desktop e mobile.
Aggiornamenti al secondo (1…60) × passi per aggiornamento, con durata stimata; non modifica i motori statistici."""
from pathlib import Path
import argparse
from shutil import which
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / 'index.html').read_text(encoding='utf-8')
LABS = ('descrittiva bayes distribuzioni bivariata simulazione lgn-tcl adattamento stimatori '
        'fisher intervalli test due-campioni contingenza regressione regressione-lp glm arma quantilica '
        'penalizzata pcr-pls spline segmentata validazione roc knn alberi boost reti-neurali '
        'pca clustering dbscan').split()
SPATIAL = 'moran lisa processi-puntuali variogrammi kriging regressione-spaziale'.split()
UPS = 'input[aria-label="Aggiornamenti al secondo"]'
PER = 'select[aria-label="Passi per aggiornamento"]'
# laboratori che fissano una cadenza propria (un campione per volta, che scivola): 17 aggiornamenti/s, 1 passo
FIXED = {'regressione': ('17', '1'), 'regressione-lp': ('17', '1'), 'glm': ('17', '1'), 'quantilica': ('17', '1'), 'segmentata': ('17', '1')}

parser = argparse.ArgumentParser()
parser.add_argument('--width', type=int, choices=(390, 1366))
parser.add_argument('--no-motion-test', action='store_true')
args = parser.parse_args()
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path=which('chromium') or which('google-chrome') or None,
                          args=['--no-sandbox', '--disable-dev-shm-usage'])
    try:
        for width in ((args.width,) if args.width else (390, 1366)):
            page = b.new_page(viewport={'width': width, 'height': 844})
            failures = []
            page.on('pageerror', lambda e: failures.append(str(e)))
            page.set_content(HTML, wait_until='load')
            for lab in LABS:
                page.evaluate('(id)=>location.hash="#/"+id', lab)
                page.wait_for_function('(id)=>window.SA.currentLab===id', arg=lab)
                if lab == 'penalizzata':
                    page.get_by_role('button', name='Percorsi', exact=True).first.click()
                ups, per = page.locator(UPS), page.locator(PER)
                assert ups.count() == 1 and per.count() == 1, (width, lab, ups.count(), per.count())
                assert ups.get_attribute('min') == '1' and ups.get_attribute('max') == '60'
                if lab in FIXED:
                    assert (ups.input_value(), per.input_value()) == FIXED[lab], (lab, ups.input_value(), per.input_value())
                assert 1 <= int(ups.input_value()) <= 60 and int(per.input_value()) >= 1, lab
                est = page.locator('.speed-est').first.text_content()
                assert 'al secondo' in est and 'alla fine' in est, (lab, est)
                ups.fill('30')
                out = ups.locator('xpath=..').locator('output')
                assert out.text_content() == '30/s', (lab, out.text_content())
                assert not failures, (lab, failures)
            # LAB 08 ha un motore proprio: riaprendolo la velocità torna a quella proposta (20 aggiornamenti/s)
            page.evaluate("location.hash='#/stimatori'")
            page.wait_for_function("window.SA.currentLab==='stimatori'")
            page.locator(UPS).fill('55')
            page.evaluate("location.hash='#/simulazione'")
            page.wait_for_function("window.SA.currentLab==='simulazione'")
            page.evaluate("location.hash='#/stimatori'")
            page.wait_for_function("window.SA.currentLab==='stimatori'")
            assert page.locator(UPS).input_value() == '20', 'LAB06 speed must reset on remount'
            for lab in SPATIAL:
                page.evaluate('(id)=>location.hash="#/"+id', lab)
                page.wait_for_function('(id)=>window.SA.currentLab===id', arg=lab)
                assert page.locator(UPS).count() == ({'moran': 1, 'lisa': 1, 'processi-puntuali': 2}.get(lab, 0)), lab
                assert not failures, (lab, failures)
            print(f'PASS {width}px: 31 animated labs and spatial simulation speed controls, no JS exceptions')
            page.close()

        if args.no_motion_test:
            exit(0)
        page = b.new_page()
        page.set_content(HTML, wait_until='load')
        page.evaluate("location.hash='#/distribuzioni'")
        page.wait_for_function("window.SA.currentLab==='distribuzioni'")
        progress = page.locator('.progress i').first

        def advance(ups, per_last):
            page.get_by_role('button', name='Ricomincia').first.click()
            page.locator(UPS).fill(str(ups))
            page.evaluate("""(last) => { const s = document.querySelector('select[aria-label="Passi per aggiornamento"]');
              s.value = s.options[last ? s.options.length - 1 : 0].value; s.dispatchEvent(new Event('change', {bubbles: true})); }""", per_last)
            page.get_by_role('button', name='Avvia', exact=True).first.click()
            page.wait_for_timeout(450)
            if page.get_by_role('button', name='Pausa', exact=True).count():
                page.get_by_role('button', name='Pausa', exact=True).first.click()
            return float(progress.evaluate('(e)=>parseFloat(e.style.width)||0'))
        slow = advance(1, False)
        fast = advance(60, True)
        assert fast > slow + 1, ('speed control has no measurable effect', slow, fast)
        print(f'PASS: actual animation at 1×1 vs 60×max: progress {slow:.2f}% vs {fast:.2f}%')
        page.close()
    finally:
        b.close()
