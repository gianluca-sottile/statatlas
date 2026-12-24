#!/usr/bin/env python3
"""Costruisce index.html (file unico, offline) a partire da src/.
Uso: python3 build.py   ->  scrive ./index.html
"""
from pathlib import Path
import hashlib
import json

ROOT = Path(__file__).parent
SRC = ROOT / "src"
STYLES = ["styles/tokens.css", "styles/app.css", "styles/editorial.css", "styles/challenges.css", "styles/mobile.css", "styles/spatial-studio.css", "styles/course-bridge.css", "styles/i18n.css", "styles/experiments.css", "styles/teachers.css", "styles/workbench.css", "styles/mobile-transport.css", "styles/geo-map.css", "styles/layout.css"]
SCRIPTS = ["core/rng.js", "core/dist.js", "core/laws.js", "core/math.js", "core/linalg.js", "core/resampling.js", "core/ml.js", "core/boost.js", "core/spatial.js", "core/spatial-areal.js", "core/spatial-local.js", "core/spatial-points.js", "core/spatial-geostat.js", "core/spatial-kriging.js", "core/spatial-regression.js", "core/r-code.js", "data/geo-sicilia-comuni-2026.js", "core/geo-data.js", "core/geo-weights.js", "core/geo-renderer.js", "core/geo-lab-kit.js", "core/cluster.js", "core/nn.js", "core/plot.js", "core/animation.js", "core/flow.js", "core/plot3d.js", "core/art.js", "core/content.js", "core/pedagogy.js", "core/pedagogy-theory.js", "core/pedagogy-formulas.js", "core/pedagogy-rigorous.js", "core/ui.js", "core/lab-kit.js", "core/challenges.js", "core/challenges-curriculum.js", "core/course-bridge.js", "core/i18n-data.js", "core/i18n-lessons.js", "core/i18n-theory.js", "core/i18n-goals.js", "core/i18n-challenges.js", "core/i18n-ui.js", "core/i18n-live.js", "core/i18n-rcomments.js", "core/i18n.js", "core/experiments.js", "core/teachers.js", "core/workbench.js", "core/mobile-transport.js", "core/app.js"]
SCRIPTS += sorted(str(p.relative_to(SRC)) for p in (SRC / "labs").glob("*.js"))

STUDENT_STYLE = (
    '.teacher-student-banner{position:sticky;top:0;z-index:25;padding:12px 20px;background:var(--paper,#fff);border-bottom:2px solid var(--accent,#85421a);box-shadow:0 2px 7px #0001}'
    '.teacher-student-banner h1{font-size:1.12rem;margin:0 0 6px}.teacher-student-banner .teacher-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}'
    '.teacher-student-banner button{font:inherit;padding:5px 10px;border:1px solid #777;border-radius:6px;background:transparent;color:inherit;cursor:pointer}'
    '.teacher-student-banner button[aria-current="step"]{background:#245d54;color:white}'
    '.teacher-student-banner textarea{display:block;width:min(100%,60rem);min-height:60px;margin:6px 0;border:1px solid #888;padding:7px;background:var(--card,#fff);color:inherit}'
    '.teacher-student-banner .student-status{font-size:.85rem}.sidebar,.topbar{display:none!important}'
    '.app{display:block!important;margin:0!important;width:100%!important}.app main{width:100%!important;max-width:1200px;margin:auto}'
    '.challenge-card[hidden],.challenge-section[hidden],.challenge-progress[hidden],.challenge-shortcut[hidden]{display:none!important}@media(max-width:640px){.teacher-student-banner{position:relative;padding:10px}}'
)


def read(rel):
    return (SRC / rel).read_text(encoding="utf-8")


def refresh_teacher_example(out, fingerprint):
    """Keep the shipped standalone teaching example on the exact current engine.

    The example was originally exported by StatAtlas for Teachers. Rebuilding it
    from the compiled style/script avoids publishing a stale engine after a
    source change and remains deterministic (no browser or timestamp involved).
    """
    project_path = ROOT / "examples" / "E_progetto_campionamento.json"
    student_path = ROOT / "examples" / "E_percorso_campionamento.html"
    if not project_path.exists() or not student_path.exists():
        return
    project = json.loads(project_path.read_text(encoding="utf-8"))
    project["engine"] = fingerprint
    project_path.write_text(json.dumps(project, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    current_style = out.split("<style>\n", 1)[1].split("\n</style>", 1)[0]
    current_script = out.split("<script>\n", 1)[1].rsplit("\n</script>", 1)[0]
    student = student_path.read_text(encoding="utf-8")
    style_start = student.index("<style>") + len("<style>")
    style_end = student.index("</style>", style_start)
    student = student[:style_start] + "\n" + current_style + "\n" + STUDENT_STYLE + student[style_end:]

    json_tag = '<script id="teacherProject" type="application/json">'
    json_start = student.index(json_tag) + len(json_tag)
    json_end = student.index("</script>", json_start)
    compact_project = json.dumps(project, ensure_ascii=False, separators=(",", ":"))
    compact_project = compact_project.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    student = student[:json_start] + compact_project + student[json_end:]

    refreshed_json_end = student.index("</script>", json_start)
    core_open = student.index("<script>", refreshed_json_end) + len("<script>")
    core_close = student.index("</script>", core_open)
    student = student[:core_open] + "\n" + current_script + "\n" + student[core_close:]
    student_path.write_text(student, encoding="utf-8")


def main():
    shell = read("shell.html")
    css = "\n".join(f"/* {f} */\n" + read(f) for f in STYLES)
    js = "\n".join(f"/* {f} */\n" + read(f).replace("</script", "<\\/script") for f in SCRIPTS)
    # Content-addressed engine fingerprint excludes this embedded marker itself.
    fingerprint = hashlib.sha256((shell + css + js).encode('utf-8')).hexdigest()
    js = "window.SA = window.SA || {}; window.SA.buildId = '" + fingerprint + "';\n" + js
    out = shell.replace("<!-- @styles -->", f"<style>\n{css}\n</style>")
    out = out.replace("<!-- @scripts -->", f"<script>\n{js}\n</script>")
    (ROOT / "index.html").write_text(out, encoding="utf-8")
    refresh_teacher_example(out, fingerprint)
    print(f"index.html: {len(out) / 1024:.0f} KB · {len(SCRIPTS)} script")


if __name__ == "__main__":
    main()
