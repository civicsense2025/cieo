"""Browser regression for MotionFrame/MorphSurface style-lease ownership.
Run: python3 test/browser/style-ownership.py
"""
import functools, http.server, json, math, pathlib, re, subprocess, tempfile, threading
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

            # First morph: position 0 (40,40,120,80) -> position 1 (300,200,240,160); host transform rotate(2deg), origin center, radius 8px.
            click('ms-next')
            page.wait_for_function("() => document.querySelector('#ms .cieo-morph-surface').getBoundingClientRect().left > 45", timeout=2000)
            mid = page.locator('#ms .cieo-morph-surface').evaluate("""el => {
              const r = el.getBoundingClientRect();
              const cs = getComputedStyle(el);
              return {
                origin: el.style.getPropertyValue('transform-origin'),
                radius: el.style.getPropertyValue('border-radius'),
                transform: el.style.getPropertyValue('transform'),
                computedOrigin: cs.transformOrigin,
                computedRadius: cs.borderTopLeftRadius,
                left: r.left, top: r.top, width: r.width, height: r.height,
              };
            }""")
            checks['ms-mid-origin'] = mid['origin'] == '0px 0px'
            checks['ms-mid-computed-origin'] = mid['computedOrigin'] == '0px 0px'
            checks['ms-mid-radius'] = mid['radius'] not in ('', '8px') and 'px' in mid['radius']
            checks['ms-mid-computed-radius'] = mid['computedRadius'] not in ('', '8px') and mid['computedRadius'].endswith('px')
            checks['ms-mid-transform'] = mid['transform'].startswith('translate3d(') and 'scale(' in mid['transform']
            m = re.match(r'translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0px\) scale\(([\d.]+), ([\d.]+)\)', mid['transform'])
            checks['ms-mid-transform-shape'] = m is not None
            if m:
                tx, ty, sx, sy = map(float, m.groups())
                checks['ms-mid-geometry'] = (
                    abs(mid['left'] - (300 + tx)) < 1 and abs(mid['top'] - (200 + ty)) < 1
                    and abs(mid['width'] - 240 * sx) < 1 and abs(mid['height'] - 160 * sy) < 1
                    and 40 < mid['left'] < 300 and 40 < mid['top'] < 200 and 120 < mid['width'] < 240 and 80 < mid['height'] < 160
                )
            else:
                checks['ms-mid-geometry'] = False
            page.wait_for_timeout(1200)
            end = page.locator('#ms .cieo-morph-surface').evaluate("""el => {
              return {
                left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight,
                transform: el.style.getPropertyValue('transform'),
                origin: el.style.getPropertyValue('transform-origin'),
                radius: el.style.getPropertyValue('border-radius'),
              };
            }""")
            checks['ms-end-geometry'] = end['left'] == 300 and end['top'] == 200 and end['width'] == 240 and end['height'] == 160
            checks['ms-end-transform'] = end['transform'] == 'rotate(2deg)'
            checks['ms-end-origin'] = end['origin'] == 'center center'
            checks['ms-end-radius'] = end['radius'] == '8px'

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

            # Cross-mount morph: the source moves while mounted, then unmounts; the target must morph from the moved geometry.
            click('msw-move'); page.wait_for_timeout(50)
            t0 = page.evaluate("""async () => {
              const host = document.getElementById('msw');
              const seen = [];
              const mo = new MutationObserver(() => {
                const el = host.querySelector('.cieo-morph-surface');
                if (el && el.style.getPropertyValue('transform')) seen.push({
                  transform: el.style.getPropertyValue('transform'),
                  origin: el.style.getPropertyValue('transform-origin'),
                  radius: el.style.getPropertyValue('border-radius'),
                });
              });
              mo.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
              document.getElementById('msw-swap').click();
              await new Promise((resolve) => setTimeout(resolve, 0));
              mo.disconnect();
              return seen[0] ?? { transform: '', origin: '', radius: '' };
            }""")
            ang = math.radians(2)
            sw = 140 * math.cos(ang) + 90 * math.sin(ang)
            sh = 140 * math.sin(ang) + 90 * math.cos(ang)
            sl = 80 + (140 - sw) / 2
            st = 60 + (90 - sh) / 2
            m0 = re.match(r'translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0px\) scale\(([\d.]+), ([\d.]+)\)', t0['transform'])
            checks['msw-start-transform'] = (
                m0 is not None
                and abs(float(m0.group(1)) - (sl - 300)) < 0.1 and abs(float(m0.group(2)) - (st - 200)) < 0.1
                and abs(float(m0.group(3)) - sw / 240) < 0.001 and abs(float(m0.group(4)) - sh / 160) < 0.001
            )
            checks['msw-start-origin'] = t0['origin'] == '0px 0px'
            checks['msw-start-radius'] = t0['radius'] not in ('', '8px') and 'px' in t0['radius']
            page.wait_for_function("() => document.querySelector('#msw .cieo-morph-surface').getBoundingClientRect().left > 85", timeout=2000)
            mw = page.locator('#msw .cieo-morph-surface').evaluate("""el => {
              const r = el.getBoundingClientRect();
              return {
                left: r.left, top: r.top, width: r.width, height: r.height,
                transform: el.style.getPropertyValue('transform'),
                origin: el.style.getPropertyValue('transform-origin'),
                radius: el.style.getPropertyValue('border-radius'),
              };
            }""")
            mm = re.match(r'translate3d\((-?[\d.]+)px, (-?[\d.]+)px, 0px\) scale\(([\d.]+), ([\d.]+)\)', mw['transform'])
            checks['msw-mid-origin'] = mw['origin'] == '0px 0px'
            checks['msw-mid-radius'] = mw['radius'] not in ('', '8px') and 'px' in mw['radius']
            if mm:
                tx, ty, sx, sy = map(float, mm.groups())
                checks['msw-mid-geometry'] = (
                    abs(mw['left'] - (300 + tx)) < 1 and abs(mw['top'] - (200 + ty)) < 1
                    and abs(mw['width'] - 240 * sx) < 1 and abs(mw['height'] - 160 * sy) < 1
                    and sl < mw['left'] < 300 and st < mw['top'] < 200 and sw < mw['width'] < 240 and sh < mw['height'] < 160
                )
            else:
                checks['msw-mid-geometry'] = False
            page.wait_for_timeout(1200)
            me = page.locator('#msw .cieo-morph-surface').evaluate("""el => ({
              left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight,
              transform: el.style.getPropertyValue('transform'),
              origin: el.style.getPropertyValue('transform-origin'),
              radius: el.style.getPropertyValue('border-radius'),
            })""")
            checks['msw-end-geometry'] = me['left'] == 300 and me['top'] == 200 and me['width'] == 240 and me['height'] == 160
            checks['msw-end-styles'] = me['transform'] == 'rotate(2deg)' and me['origin'] == 'center center' and me['radius'] == '8px'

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
