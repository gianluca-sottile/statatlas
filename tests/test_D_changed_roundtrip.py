#!/usr/bin/env python3
from shutil import which
"""Exercise edited experiments, including user-generated points and R script snapshots."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from sys import argv
ROOT=Path(__file__).resolve().parents[1]
HTML=(ROOT/'index.html').read_text()
LABS='''descrittiva bayes distribuzioni bivariata simulazione lgn-tcl adattamento stimatori fisher intervalli test due-campioni contingenza regressione regressione-lp glm arma quantilica penalizzata pcr-pls spline segmentata validazione roc knn alberi boost reti-neurali pca clustering dbscan moran lisa processi-puntuali variogrammi kriging regressione-spaziale'''.split()
GEO_ACTIONS={'moran':['Crea un gruppo simile'],'lisa':['Rendi diverso questo comune'],'processi-puntuali':['Un evento','Un evento'],
 'variogrammi':['Coppia a caso','Sposta il sensore selezionato'],'kriging':['Dove l’incertezza è massima','Aggiungi qui il sensore'],
 'regressione-spaziale':['Mostra dove sono']}
def geo_edit(page,lab):
 # 2.2: azioni reali sui laboratori con confini ISTAT (nessuna modifica fittizia del DOM)
 for name in GEO_ACTIONS[lab]:
  b=page.get_by_role('button',name=name,exact=True).first
  if b.count() and b.is_enabled(): b.click(); page.wait_for_timeout(120)
width=int(argv[1]) if len(argv)>1 else 1366
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True, executable_path=which('chromium') or which('google-chrome') or None,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':width,'height':820})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(HTML)
 for i,lab in enumerate(LABS,1):
  page.evaluate('(id)=>location.hash="#/"+id',lab)
  page.wait_for_function('(id)=>SA.currentLab===id&&!!document.querySelector(".experiment-panel")',arg=lab)
  if i<=31:
   have=page.evaluate('!!SA.ui.activeRunner')
   if have:
    page.evaluate('()=>SA.ui.activeRunner.stepOnce()')
    snap=page.evaluate('SA.experiments.capture()')
    before=page.locator('table.tv tbody').inner_text() if page.locator('table.tv tbody').count() else ''
    page.evaluate('async x=>await SA.experiments.restore(x)',snap)
    after=page.locator('table.tv tbody').inner_text() if page.locator('table.tv tbody').count() else ''
    if before!=after:
     print('MISMATCH',lab,'before',repr(before[:150]),'after',repr(after[:150]),flush=True)
     raise AssertionError((lab,'numeric output changed'))
    assert page.evaluate('SA.experiments.capture().checkpoint.steps')==snap['checkpoint']['steps'],lab
   else: print('NO_RUNNER',lab,flush=True)
  else:
   geo_edit(page,lab)
   snap=page.evaluate('SA.experiments.capture()')
   assert snap['spatial'] and snap['spatial']['kind'].startswith('geo-'),(lab,'geographic state')
   code=page.locator('pre').last.inner_text()
   table=page.locator('.mo-table').first.inner_text()
   page.evaluate('async x=>await SA.experiments.restore(x)',snap)
   snap2=page.evaluate('SA.experiments.capture()')
   assert snap2['spatial']==snap['spatial'],(lab,'edited spatial state')
   assert table==page.locator('.mo-table').first.inner_text(),(lab,'numeric table')
   assert code==page.locator('pre').last.inner_text(),(lab,'R script')
  assert not errors,(lab,errors)
  print('PASS changed D round-trip',i,lab,flush=True)
 page.close();browser.close()
