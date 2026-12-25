"""Browser regression for BottomSheet detent normalization, swipe dismissal and pointer cancel.
Run: python3 test/browser/bottomsheet.py
"""
import functools, http.server, json, pathlib, subprocess, tempfile, threading
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[2]
with tempfile.TemporaryDirectory(prefix='cieo-bottomsheet-') as tmp:
    out = pathlib.Path(tmp)
    script = (
        "import('vite').then(async ({build}) => {"
        "const res = await build({root: process.argv[1], logLevel: 'error', define: {'process.env.NODE_ENV': '\"production\"'}, build: {write: false, minify: false, lib: {entry: 'test/browser/bottomsheet.tsx', formats: ['iife'], name: 'fixture', fileName: 'fixture'}}});"
        "const chunks = Array.isArray(res) ? res.flatMap(r => r.output) : res.output;"
        "const fs = await import('node:fs');"
        "for (const c of chunks) if (c.type === 'chunk') fs.writeFileSync(process.argv[2] + '/' + c.fileName, c.code);"
        "})"
    )
    subprocess.run(['node', '--input-type=module', '-e', script, str(root), str(out)], check=True, cwd=root)
    (out / 'bottom-sheet.css').write_text((root / 'design/styles/primitives/bottom-sheet.css').read_text())
    (out / 'index.html').write_text('<html lang="en"><meta charset="utf-8"><link rel="stylesheet" href="bottom-sheet.css"><div id="root"></div><script src="fixture.iife.js"></script></html>')
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=tmp)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    checks = {}; errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 900, 'height': 900})
            page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(f'http://127.0.0.1:{server.server_port}/') else route.abort())
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_selector('#controlled [role=dialog]')
            detent = lambda sel: page.locator(sel + ' [role=dialog]').get_attribute('data-detent')
            click = lambda id: page.evaluate("(id) => document.getElementById(id.replace(/^#/, '')).click()", id)
            checks['controlled-initial-nearest'] = detent('#controlled') == '0.5'
            click('#controlled-set-nan'); checks['controlled-nan-fallback'] = detent('#controlled') == '0.5'
            click('#controlled-set-2'); checks['controlled-over-range'] = detent('#controlled') == '1'
            click('#controlled-set-neg'); checks['controlled-under-range'] = detent('#controlled') == '0'
            click('#controlled-set-07'); checks['controlled-nearest'] = detent('#controlled') == '0.5'
            click('#controlled-detents'); checks['controlled-detents-change'] = detent('#controlled') == '0.25'
            for name, expected in [('uncontrolled-nan', '0.5'), ('uncontrolled-07', '0.5'), ('uncontrolled-08', '1'), ('uncontrolled-zero', '0'), ('uncontrolled-empty', None)]:
                click('#show-' + name)
                page.wait_for_selector('#' + name + ' [role=dialog]')
                checks[name] = detent('#' + name) == expected

            def drag(sel, dy, steps=4):
                handle = page.locator(sel + ' [data-sheet-handle]')
                box = handle.bounding_box()
                x = box['x'] + box['width'] / 2; y = box['y'] + box['height'] / 2
                page.mouse.move(x, y); page.mouse.down()
                for i in range(1, steps + 1):
                    page.mouse.move(x, y + dy * i / steps)
                return x, y

            click('#show-swipe'); page.wait_for_selector('#swipe [role=dialog]')
            x, y = drag('#swipe', 220)
            page.mouse.up(); page.wait_for_timeout(50)
            checks['swipe-dismiss-close'] = page.evaluate("(window.events['swipe-close'] || []).length") == 1
            checks['swipe-dismiss-unmounted'] = page.locator('#swipe [role=dialog]').count() == 0

            click('#show-swipe-up'); page.wait_for_selector('#swipe-up [role=dialog]')
            x, y = drag('#swipe-up', -220)
            page.mouse.up(); page.wait_for_timeout(50)
            checks['swipe-up-detent'] = detent('#swipe-up') == '1'
            checks['swipe-up-callback'] = 1 in page.evaluate("window.events['swipe-up-detent'] || []")

            click('#show-cancel'); page.wait_for_selector('#cancel [role=dialog]')
            x, y = drag('#cancel', 60)
            page.evaluate("""([x, y]) => {
                const el = document.querySelector('#cancel [data-sheet-handle]');
                el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1, clientX: x, clientY: y + 60 }));
            }""", [x, y])
            page.mouse.up(); page.wait_for_timeout(50)
            checks['cancel-stays-open'] = page.locator('#cancel [role=dialog]').count() == 1
            checks['cancel-detent'] = detent('#cancel') == '0.5'
            checks['cancel-no-close'] = page.evaluate("(window.events['cancel-close'] || []).length") == 0
            checks['cancel-offset-cleared'] = page.locator('#cancel [role=dialog]').evaluate("el => el.style.transform") == ''

            click('#show-invalid'); page.wait_for_selector('#invalid [role=dialog]')
            x, y = drag('#invalid', 60)
            page.evaluate("""([x, y]) => {
                const el = document.querySelector('#invalid [data-sheet-handle]');
                const ev = new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: x, clientY: y + 60 });
                Object.defineProperty(ev, 'clientX', { value: Number.NaN });
                el.dispatchEvent(ev);
            }""", [x, y])
            page.mouse.up(); page.wait_for_timeout(50)
            checks['invalid-stays-open'] = page.locator('#invalid [role=dialog]').count() == 1
            checks['invalid-detent'] = detent('#invalid') == '0.5'
            checks['invalid-no-close'] = page.evaluate("(window.events['invalid-close'] || []).length") == 0
            checks['invalid-offset-cleared'] = page.locator('#invalid [role=dialog]').evaluate("el => el.style.transform") == ''

            click('#show-empty-swipe'); page.wait_for_selector('#empty-swipe [role=dialog]')
            x, y = drag('#empty-swipe', 220)
            page.mouse.up(); page.wait_for_timeout(50)
            checks['empty-swipe-close'] = page.evaluate("(window.events['empty-swipe-close'] || []).length") == 1
            browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(checks, indent=1)); print('errors', errors)
    ok = all(checks.values()) and not errors
    print('BOTTOMSHEET', 'PASS' if ok else 'FAIL'); raise SystemExit(0 if ok else 1)
