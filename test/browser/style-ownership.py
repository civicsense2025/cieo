"""Browser regression for MotionFrame/MorphSurface style-lease ownership.
Run: python3 test/browser/style-ownership.py
"""
import functools, http.server, json, pathlib, subprocess, tempfile, threading
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[2]
with tempfile.TemporaryDirectory(prefix='cieo-style-lease-') as tmp:
    out = pathlib.Path(tmp)
    script = (
        "import('vite').then(async ({build}) => {"
        "const res = await build({root: process.argv[1], logLevel: 'error', define: {'process.env.NODE_ENV': '\"production\"'}, build: {write: false, minify: false, lib: {entry: 'test/browser/style-ownership.tsx', formats: ['iife'], name: 'fixture', fileName: 'fixture'}}});"
        "const chunks = Array.isArray(res) ? res.flatMap(r => r.output) : res.output;"
        "const fs = await import('node:fs');"
        "for (const c of chunks) if (c.type === 'chunk') fs.writeFileSync(process.argv[2] + '/' + c.fileName, c.code);"
        "})"
    )
    subprocess.run(['node', '--input-type=module', '-e', script, str(root), str(out)], check=True, cwd=root)
    (out / 'index.html').write_text('<html lang="en"><meta charset="utf-8"><div id="root"></div><script src="fixture.iife.js"></script></html>')
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=tmp)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    checks = {}; errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 1000, 'height': 800})
            page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(f'http://127.0.0.1:{server.server_port}/') else route.abort())
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_selector('#mf .cieo-motion-frame')
            click = lambda id: page.evaluate("(id) => document.getElementById(id).click()", id)
            style = lambda sel, prop: page.locator(sel).evaluate("(el, prop) => el.style.getPropertyValue(prop)", prop)
            priority = lambda sel, prop: page.locator(sel).evaluate("(el, prop) => el.style.getPropertyPriority(prop)", prop)

            click('mf-grow'); page.wait_for_timeout(60); click('mf-host'); page.wait_for_timeout(1200)
            checks['mf-host-height'] = style('#mf .cieo-motion-frame', 'height') == '120px'
            checks['mf-host-overflow'] = style('#mf .cieo-motion-frame', 'overflow') == 'auto'

            click('mf-reset'); page.wait_for_timeout(30); click('mf-grow'); page.wait_for_timeout(60); click('mf-shrink'); page.wait_for_timeout(1200)
            checks['mf-cancel-height'] = style('#mf .cieo-motion-frame', 'height') == '40px'
            checks['mf-cancel-overflow'] = style('#mf .cieo-motion-frame', 'overflow') == 'visible'

            page.locator('#mf .cieo-motion-frame').evaluate("el => { el.style.setProperty('height', '40px', 'important'); el.style.setProperty('overflow', 'visible', 'important'); }")
            click('mf-grow'); page.wait_for_timeout(1200)
            checks['mf-priority-height'] = style('#mf .cieo-motion-frame', 'height') == '40px' and priority('#mf .cieo-motion-frame', 'height') == 'important'
            checks['mf-priority-overflow'] = style('#mf .cieo-motion-frame', 'overflow') == 'visible' and priority('#mf .cieo-motion-frame', 'overflow') == 'important'

            click('mf-off-grow'); page.wait_for_timeout(150)
            checks['mf-off-height'] = style('#mf-off .cieo-motion-frame', 'height') == '40px'
            checks['mf-off-overflow'] = style('#mf-off .cieo-motion-frame', 'overflow') == 'visible'

            click('ms-next'); page.wait_for_timeout(60); click('ms-host'); page.wait_for_timeout(1200)
            checks['ms-host-transform'] = style('#ms .cieo-morph-surface', 'transform') == 'rotate(10deg)'
            checks['ms-host-origin'] = style('#ms .cieo-morph-surface', 'transform-origin') == 'center center'
            checks['ms-host-radius'] = style('#ms .cieo-morph-surface', 'border-radius') == '8px'

            click('ms-next'); page.wait_for_timeout(60); click('ms-next'); page.wait_for_timeout(1200)
            checks['ms-cancel-transform'] = style('#ms .cieo-morph-surface', 'transform') == 'rotate(10deg)'
            checks['ms-cancel-origin'] = style('#ms .cieo-morph-surface', 'transform-origin') == 'center center'
            checks['ms-cancel-radius'] = style('#ms .cieo-morph-surface', 'border-radius') == '8px'

            click('ms-off-next'); page.wait_for_timeout(150)
            checks['ms-off-transform'] = style('#ms-off .cieo-morph-surface', 'transform') == 'rotate(2deg)'
            checks['ms-off-origin'] = style('#ms-off .cieo-morph-surface', 'transform-origin') == 'center center'
            checks['ms-off-radius'] = style('#ms-off .cieo-morph-surface', 'border-radius') == '8px'

            reduced = browser.new_context(reduced_motion='reduce', viewport={'width': 1000, 'height': 800})
            rp = reduced.new_page()
            rp.route('**/*', lambda route: route.continue_() if route.request.url.startswith(f'http://127.0.0.1:{server.server_port}/') else route.abort())
            rp.on('pageerror', lambda e: errors.append('reduced:' + str(e)))
            rp.goto(f'http://127.0.0.1:{server.server_port}/')
            rp.wait_for_selector('#mf .cieo-motion-frame')
            rclick = lambda id: rp.evaluate("(id) => document.getElementById(id).click()", id)
            rstyle = lambda sel, prop: rp.locator(sel).evaluate("(el, prop) => el.style.getPropertyValue(prop)", prop)
            rclick('mf-grow'); rclick('ms-next'); rp.wait_for_timeout(200)
            checks['reduced-mf-height'] = rstyle('#mf .cieo-motion-frame', 'height') == '40px'
            checks['reduced-mf-overflow'] = rstyle('#mf .cieo-motion-frame', 'overflow') == 'visible'
            checks['reduced-ms-transform'] = rstyle('#ms .cieo-morph-surface', 'transform') == 'rotate(2deg)'
            checks['reduced-ms-origin'] = rstyle('#ms .cieo-morph-surface', 'transform-origin') == 'center center'
            checks['reduced-ms-radius'] = rstyle('#ms .cieo-morph-surface', 'border-radius') == '8px'
            reduced.close(); browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(checks, indent=1)); print('errors', errors)
    ok = all(checks.values()) and not errors
    print('STYLE-OWNERSHIP', 'PASS' if ok else 'FAIL'); raise SystemExit(0 if ok else 1)
