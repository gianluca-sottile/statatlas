#!/usr/bin/env python3
"""Verifica interfaccia, contatori e reattività dei laboratori animati."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / 'index.html').read_text(encoding='utf-8')
NAMES = ('regressione regressione-lp glm quantilica penalizzata spline segmentata '
         'validazione knn alberi boost reti-neurali pca clustering dbscan').split()
EXPECTED = [10,50,50,50,50,50,50,100,100,100,100,100,50,50,250]  # 2.3: LAB 31 n = 250 (DBSCAN efficace)
ANIMATED = ('descrittiva bayes distribuzioni bivariata simulazione lgn-tcl adattamento stimatori fisher '
            'intervalli test due-campioni contingenza regressione regressione-lp glm arma quantilica penalizzata '
            'pcr-pls spline segmentata validazione roc knn alberi boost reti-neurali pca clustering dbscan').split()

def go(page, lab):
    page.evaluate("lab => location.hash='#/' + lab", lab)
    page.wait_for_function('lab => window.SA.currentLab === lab', arg=lab)
    if lab == 'penalizzata':
        page.get_by_role('button', name='Percorsi', exact=True).click()

def n_select(page):
    return page.locator('.panel.controls label').locator(
        'xpath=self::label[span[normalize-space(.)="n" or normalize-space(.)="n training" or '
        'normalize-space(.)="n (training)" or normalize-space(.)="Numerosità n"]]/select')

with sync_playwright() as p:
    args = {'headless': True, 'args': ['--no-sandbox', '--disable-dev-shm-usage']}
    exe = which('chromium') or which('google-chrome') or which('chrome')
    if exe:
        args['executable_path'] = exe
    browser = p.chromium.launch(**args)
    page = browser.new_page(viewport={'width':1366,'height':900})
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content(HTML, wait_until='load')
    try:
        for lab, default in zip(NAMES, EXPECTED):
            go(page,lab)
            select=n_select(page)
            assert select.count()==1,(lab,'n selector',select.count())
            options=select.locator('option').evaluate_all('(xs)=>xs.map(x=>Number(x.value))')
            assert options == [10,25,50,100,250],(lab,options)
            assert int(select.input_value())==default,(lab,select.input_value())
            if lab in ('validazione','knn'):
                assert page.locator('label:not(.speed-per)').filter(has_text='Repliche B').locator('select').input_value()=='1000',lab
            if lab in ('alberi','boost'):
                assert page.locator('label:not(.speed-per)').filter(has_text='Alberi B').locator('select').input_value()=='1000',lab
            if lab=='reti-neurali':
                assert page.locator('label:not(.speed-per)').filter(has_text='Epoche').locator('select').input_value()=='1000'
            for value in (10,25,50,100,250):
                n_select(page).select_option(str(value),timeout=30000)
                assert not errors,(lab,value,errors)
            n_select(page).select_option(str(default),timeout=30000)
        go(page,'adattamento')
        assert page.locator('label:not(.speed-per)').filter(has_text='Osservazioni N').locator('select').input_value()=='10000'
        go(page,'test')
        assert abs(float(page.locator('input[aria-label="Effetto vero δ (in σ)"]').input_value())-.2)<1e-9
        go(page,'regressione')
        layout=page.locator('.fig-rail > .fig').evaluate_all('''xs => xs.map(x => {
          let r=x.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height};
        })''')
        # 2.3: cinque grafici (aggiunto l'istogramma dell'intercetta): il primo a tutta larghezza, poi due coppie allineate
        assert len(layout)==5 and layout[0]['w']>1.6*layout[1]['w'], layout
        assert abs(layout[1]['y']-layout[2]['y'])<2 and abs(layout[3]['y']-layout[4]['y'])<2, layout
        assert abs(layout[1]['h']-layout[2]['h'])<2 and abs(layout[3]['h']-layout[4]['h'])<2, layout
        timings={}
        for lab in ANIMATED:
            go(page,lab)
            counter=page.locator('.panel.controls .sim-counter').first
            assert counter.count()==1 and '/' in counter.inner_text(),(lab,'counter')
            play=page.locator('.panel.controls .transport .btn-primary').first
            before=counter.inner_text()
            play.click()
            probe=page.evaluate('''() => new Promise(resolve => {
              const gaps=[]; let start=performance.now(), prev=start;
              function tick(t) {gaps.push(t-prev);prev=t;if(t-start>=600) resolve({frames:gaps.length,max:Math.max(...gaps)});else requestAnimationFrame(tick)}
              requestAnimationFrame(tick);
            })''')
            if 'Pausa' in play.inner_text():
                play.click()
            assert probe['frames']>=4 and probe['max']<1200,(lab,probe)
            if lab != 'clustering':
                assert int(counter.inner_text().split('/')[0].strip()) > int(before.split('/')[0].strip()), (lab,before,counter.inner_text())
            assert not errors,(lab,errors)
            timings[lab]=probe
        for lab in ('moran','lisa','processi-puntuali'):
            go(page,lab)
            counters=page.locator('.controls > .sim-counter')
            assert counters.count() == (2 if lab=='processi-puntuali' else 1),(lab,counters.count())
            for i in range(counters.count()):
                counter=counters.nth(i)
                assert '/' in counter.text_content(),(lab,i,counter.text_content())
                play=counter.locator('xpath=..').locator('.transport .btn-primary')
                # 2.2+: nei laboratori su confini ISTAT il simulatore può stare in un livello o in una scheda non ancora
                # aperti: si usa il clic DOM sul pulsante originale (stessi gestori), non un clic sullo schermo.
                before=counter.text_content()
                play.evaluate('b => b.click()')
                page.wait_for_timeout(350)
                if 'Pausa' in (play.text_content() or ''):
                    play.evaluate('b => b.click()')
                assert counter.text_content()!=before or not play.is_enabled(),(lab,i,'counter did not advance',before)
            assert not errors,(lab,errors)
        print('PASS 15 lab: standard n; B/epoche, N e delta defaults')
        print('PASS 31 lab: contatore presente e ciclo animato reattivo; contatori spaziali 32-34',timings)
    finally:
        browser.close()
