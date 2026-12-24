#!/usr/bin/env python3
"""Browser acceptance for the Simul2000-derived graphics integration.

Checks every laboratory at mobile and desktop widths, then exercises the two
Canvas-heavy scenarios, mixed PNG export, resize, zoom and repeated routing.
This is a release gate: it validates behaviour, while native Safari remains a
manual platform check because Playwright uses its own browser engines.
"""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = (ROOT / "index.html").read_text(encoding="utf-8")
LABS = (
    "descrittiva bayes distribuzioni bivariata simulazione lgn-tcl adattamento stimatori fisher "
    "intervalli test due-campioni contingenza regressione regressione-lp glm arma quantilica penalizzata "
    "pcr-pls spline segmentata validazione roc knn alberi boost reti-neurali pca clustering "
    "dbscan moran lisa processi-puntuali variogrammi kriging regressione-spaziale"
).split()



def pause(page):
    """Mette in pausa se la simulazione è ancora in corso (a velocità alta può essere già terminata)."""
    b = page.get_by_role("button", name="Pausa", exact=True)
    if b.count():
        b.first.click()


def max_speed(page, per="100"):
    """Velocità alta nel modello 2.3 (Simul2000): 60 aggiornamenti/s × 100 passi = 6.000 passi/s.
    Non si usa il massimo dei passi per aggiornamento: la simulazione finirebbe prima della misura dei fotogrammi."""
    page.locator('input[aria-label="Aggiornamenti al secondo"]').first.fill("60")
    page.evaluate("""(per) => { const s = document.querySelector('select[aria-label="Passi per aggiornamento"]');
      const o = [...s.options].find(x => x.value === per) || s.options[s.options.length - 1];
      s.value = o.value; s.dispatchEvent(new Event('change', {bubbles: true})); }""", per)

def browser_path():
    return which("chromium") or which("google-chrome") or which("chrome")


def select_by_label(page, text, value):
    page.locator("label").filter(has_text=text).locator("select").select_option(str(value))


def frame_probe(page, milliseconds=1200):
    return page.evaluate(
        """ms => new Promise(resolve => {
          const gaps=[]; let prev=performance.now(), start=prev;
          function tick(now){ gaps.push(now-prev); prev=now;
            if(now-start>=ms){
              gaps.sort((a,b)=>a-b);
              resolve({frames:gaps.length, p95:gaps[Math.floor(.95*(gaps.length-1))], max:gaps[gaps.length-1]});
            } else requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        })""",
        milliseconds,
    )


with sync_playwright() as p:
    launch = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
    executable = browser_path()
    if executable:
        launch["executable_path"] = executable
    browser = p.chromium.launch(**launch)
    try:
        for width in (390, 1366):
            page = browser.new_page(viewport={"width": width, "height": 900})
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == 'error' and ('StatAtlas flow' in msg.text or 'StatAtlas runner' in msg.text) else None)
            page.set_content(HTML, wait_until="load")
            for lab in LABS:
                page.evaluate("lab => location.hash = '#/' + lab", lab)
                page.wait_for_function("lab => window.SA.currentLab === lab", arg=lab)
                page.wait_for_timeout(30)
                assert page.locator("main .page").count() == 1, (width, lab, "page")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"), (width, lab, "overflow")
                assert not errors, (width, lab, errors)
            page.close()
            print(f"PASS graphics routing {width}px: 37 laboratories, no exceptions or horizontal overflow")

        page = browser.new_page(viewport={"width": 1366, "height": 900}, accept_downloads=True)
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == 'error' and ('StatAtlas flow' in msg.text or 'StatAtlas runner' in msg.text) else None)
        page.set_content(HTML, wait_until="load")

        # Monte Carlo: persistent Canvas, high load, pause and mixed PNG export.
        page.evaluate("location.hash='#/simulazione'")
        page.wait_for_function("window.SA.currentLab==='simulazione'")
        page.get_by_role("button", name="Monte Carlo", exact=True).click()
        select_by_label(page, "Estrazioni N", 100000)
        max_speed(page)
        page.get_by_role("button", name="Avvia", exact=True).click()
        mc = frame_probe(page)
        pause(page)
        canvas = page.locator("main .fig canvas").first
        assert canvas.count() == 1 and canvas.evaluate("c => c.width>0 && c.height>0"), "Monte Carlo Canvas missing"
        assert mc["frames"] >= 20 and mc["max"] < 300, ("Monte Carlo frame cadence", mc)
        with page.expect_download() as pending:
            page.get_by_role("button", name="Figura PNG", exact=True).click()
        download = pending.value
        body = Path(download.path()).read_bytes()
        assert body[:8] == b"\x89PNG\r\n\x1a\n" and len(body) > 10000, ("mixed PNG", len(body))

        # Canvas must survive the application's real zoom/reflow path.
        page.locator("main .fig-zoom-btn").first.click()
        page.wait_for_timeout(100)
        assert page.locator(".fig-modal canvas").count() == 1
        # su desktop il pulsante «Chiudi grafico» è nascosto (solo smartphone): si chiude con Esc, come da interfaccia
        page.keyboard.press("Escape")
        page.wait_for_function("!document.querySelector('.fig-modal')")
        assert page.locator("main .fig canvas").first.evaluate("c => c.width>0 && c.height>0")

        # ARMA: four Canvas windows, large series, responsive frame loop.
        page.evaluate("location.hash='#/arma'")
        page.wait_for_function("window.SA.currentLab==='arma'")
        select_by_label(page, "Lunghezza T", 100000)
        max_speed(page)
        page.get_by_role("button", name="Avvia", exact=True).click()
        arma = frame_probe(page)
        pause(page)
        assert page.locator("main canvas").count() >= 4
        assert arma["frames"] >= 20 and arma["max"] < 300, ("ARMA frame cadence", arma)

        # GLM: intervista, nuvola asintotica e istogramma dell'intercetta per entrambe le famiglie.
        page.evaluate("location.hash='#/glm'")
        page.wait_for_function("window.SA.currentLab==='glm'")
        joint = page.locator('canvas[aria-label*="Coppie di stime GLM"]')
        assert joint.count() == 1 and joint.is_visible(), 'GLM joint coefficient canvas missing'
        for family in ('logit', 'pois'):
            select_by_label(page, 'Famiglia e legame', family)
            for _ in range(5):
                page.get_by_role('button', name='Un campione', exact=True).click()
            page.wait_for_timeout(150)
            assert '5 / 1000' in page.locator('.sim-counter').inner_text()
            assert joint.evaluate('c => c.width > 0 && c.height > 0 && c.getContext("2d").getImageData(0,0,c.width,c.height).data.some(v => v !== 0)')
            assert page.get_by_text('L’intercetta stimata nei campioni ripetuti', exact=True).count() == 1
            with page.expect_download() as pending_csv:
                page.get_by_role('button', name='Dati CSV', exact=True).click()
            exported = Path(pending_csv.value.path()).read_text(encoding='utf-8-sig')
            assert 'b0_hat' in exported and 'b1_hat' in exported and len(exported.splitlines()) > 1
        with page.expect_download() as pending_glm:
            page.get_by_role('button', name='Figura PNG', exact=True).click()
        assert Path(pending_glm.value.path()).read_bytes()[:8] == b'\x89PNG\r\n\x1a\n'

        # ARIMA lungo: riprende una traiettoria esatta a 40.000, poi misura la reattività.
        page.evaluate("location.hash='#/arma'")
        page.wait_for_function("window.SA.currentLab==='arma'")
        select_by_label(page, 'Integrazione', 1)
        select_by_label(page, 'Lunghezza T', 100000)
        page.evaluate('''() => new Promise((resolve,reject) => {
          SA.ui.activeRunner.restoreExperimentCheckpoint({steps:40000,finished:false},
            e => e ? reject(e) : resolve());
        })''')
        max_speed(page)
        page.get_by_role('button', name='Riprendi', exact=True).click()
        arima = frame_probe(page)
        pause(page)
        assert arima['frames'] >= 20 and arima['max'] < 300, ('ARIMA frame cadence', arima)

        # Repeated routes expose stale observers/listeners and detached-scene errors.
        for _ in range(5):
            for lab in ("simulazione", "bivariata", "regressione", "arma"):
                page.evaluate("lab => location.hash = '#/' + lab", lab)
                page.wait_for_function("lab => window.SA.currentLab === lab", arg=lab)
        assert not errors, errors
        print("PASS graphics engine: Monte Carlo Canvas/export/zoom, ARMA Canvas, frame responsiveness, repeated routes")
        print("MEASURED", {"monte_carlo": mc, "arma": arma, "arima_after_40000": arima})
        page.close()
    finally:
        browser.close()
