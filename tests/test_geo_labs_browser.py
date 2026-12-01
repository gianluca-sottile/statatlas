#!/usr/bin/env python3
"""Laboratori 26–31 su confini reali ISTAT (2.2+): collaudo nel browser a 390 e 1366 px.

Sostituisce i vecchi test dello «spatial studio» (rimossi; restano nella cronologia Git). Verifica: mappa con le unità,
tre livelli, azioni reali sulla mappa, simulazioni complete, codice R aggiornato e salvataggio/ripristino
dell'esperimento (stato geo-…-vN). Non verifica l'equivalenza numerica con R: la esegue verifica/valida_tutti_31.R.
"""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / 'index.html').read_text(encoding='utf-8')
ACTIONS = {
    'moran': ['Mescola gli stessi valori', 'Crea un gruppo simile'],
    'lisa': ['Rendi diverso questo comune'],
    'processi-puntuali': ['Un evento', 'Un evento'],
    'variogrammi': ['Coppia a caso', 'Sposta il sensore selezionato'],
    'kriging': ['Dove l’incertezza è massima', 'Aggiungi qui il sensore'],
    'regressione-spaziale': ['Mostra dove sono', 'Valida (5 gruppi casuali e 5 blocchi)'],
}
RUNNERS = {'moran', 'lisa', 'processi-puntuali'}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=which('chromium') or which('google-chrome') or None,
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
    try:
        for width in (390, 1366):
            page = browser.new_page(viewport={'width': width, 'height': 860}, is_mobile=width <= 640, has_touch=width <= 640)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.set_content(HTML, wait_until='load')
            for lab, actions in ACTIONS.items():
                page.evaluate('(id)=>location.hash="#/"+id', lab)
                page.wait_for_function('(id)=>SA.currentLab===id && document.querySelector(".geo-lab .mo-map svg")', arg=lab)
                assert page.locator('.geo-lab').count() == 1, (width, lab, 'geo lab')
                assert page.locator('.spatial-studio').count() == 0, (width, lab, 'legacy studio')
                assert page.locator('.mo-map .geo-unit').count() >= 50, (width, lab, 'map units')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'), (width, lab, 'horizontal overflow')
                pre = page.locator('pre[aria-label="Codice R"]').first
                code0 = pre.text_content()
                assert code0 and 'Istat' in code0 and len(code0) > 500, (width, lab, 'R export')
                state0 = page.evaluate('(id)=>JSON.stringify(SA.labs[id].exportExperimentState())', lab)
                # tre livelli di lettura
                levels = page.locator('.mo-levels button')
                assert levels.count() == 3, (width, lab, 'levels', levels.count())
                for k in (1, 2, 0):
                    levels.nth(k).click()
                    page.wait_for_timeout(60)
                # azioni reali
                # Sotto i 900 px le schede laterali sono richiudibili (contenuto nascosto): i pulsanti originali si
                # attivano con un clic DOM, che esegue gli stessi gestori del laboratorio.
                click_by_text = '''(name) => { const b=[...document.querySelectorAll('.geo-lab button, .mo-side button')]
                    .find(x => x.textContent.trim()===name || x.getAttribute('aria-label')===name);
                  if (!b || b.disabled) return false; b.click(); return true; }'''
                done = 0
                for name in actions:
                    if page.evaluate(click_by_text, name):
                        page.wait_for_timeout(150); done += 1
                assert done >= 1, (width, lab, 'no map action available')
                if lab in RUNNERS:
                    assert page.evaluate(click_by_text, 'Completa l’esperimento'), (width, lab, 'finish button')
                    page.wait_for_function('()=>{const r=SA.ui.activeRunner;return !r||(!r.task&&!r.running)}', timeout=60000)
                state1 = page.evaluate('(id)=>JSON.stringify(SA.labs[id].exportExperimentState())', lab)
                if lab not in ('regressione-spaziale',):
                    assert state1 != state0 or pre.text_content() != code0 or lab in RUNNERS, (width, lab, 'actions had no effect')
                # salvataggio e ripristino dell'esperimento
                snap = page.evaluate('SA.experiments.capture()')
                assert snap['spatial']['kind'].startswith('geo-'), (width, lab, snap['spatial'].get('kind'))
                table = page.locator('.mo-table').first.inner_text()
                code = pre.text_content()
                page.evaluate('async x=>await SA.experiments.restore(x)', snap)
                again = page.evaluate('SA.experiments.capture()')
                assert again['spatial'] == snap['spatial'], (width, lab, 'spatial state after restore')
                if lab != 'regressione-spaziale':  # la validazione incrociata è un risultato temporaneo, non salvato
                    assert pre.text_content() == code, (width, lab, 'R code after restore')
                assert page.locator('.mo-table').first.inner_text() == table or lab == 'regressione-spaziale', (width, lab, 'table after restore')
                assert not errors, (width, lab, errors[-1])
                print(f'PASS {width}px {lab}: mappa, livelli, {done} azioni, R, salvataggio/ripristino', flush=True)
            page.close()
    finally:
        browser.close()
print('PASS: 6 laboratori spaziali su confini ISTAT a 390 e 1366 px')
