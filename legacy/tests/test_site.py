"""End-to-end tests for the Neon Print quote desk.

Run from the repo root:
    pip install playwright && python -m playwright install chromium
    python3 tests/test_site.py

Serves the folder on a local port, blocks every outside request (the site must
work with no CDN), and checks the pricing maths, every control, the PDFs and
the layout at phone and desktop widths. Exits non-zero on any failure.
"""
import asyncio, functools, http.server, json, os, pathlib, random, shutil, subprocess, sys, tempfile, threading

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(tempfile.mkdtemp(prefix='np-test-'))
results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''))


def serve():
    rules = json.loads((ROOT / 'vercel.json').read_text())['headers']
    site_headers = [(h['key'], h['value']) for r in rules if r['source'] == '/(.*)' for h in r['headers']
                    if h['key'] != 'Strict-Transport-Security']

    class Quiet(http.server.SimpleHTTPRequestHandler):
        # Sends the same security headers as vercel.json, so a broken
        # Content-Security-Policy fails here before it fails on Vercel.
        def end_headers(self):
            for k, v in site_headers:
                self.send_header(k, v)
            super().end_headers()

        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{httpd.server_address[1]}/'


def pdf_text(path):
    return subprocess.run(['pdftotext', '-layout', str(path), '-'], capture_output=True, text=True).stdout


def pdf_pages(path):
    info = subprocess.run(['pdfinfo', str(path)], capture_output=True, text=True).stdout
    for line in info.splitlines():
        if line.startswith('Pages:'):
            return int(line.split()[1])
    return 0


async def new_page(browser, url, width=1280, scheme='light', storage_broken=False, seed=None):
    ctx = await browser.new_context(viewport={'width': width, 'height': 900}, color_scheme=scheme, accept_downloads=True)
    await ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=url.rstrip('/'))
    page = await ctx.new_page()
    page.errors, page.outside = [], []
    page.on('pageerror', lambda e: page.errors.append(str(e)))
    page.on('console', lambda m: page.errors.append(m.text) if m.type == 'error' else None)
    page.on('dialog', lambda d: (page.errors.append('dialog:' + d.message), asyncio.ensure_future(d.dismiss())))

    async def route(r):
        if r.request.url.startswith(url):
            await r.continue_()
        else:
            page.outside.append(r.request.url)
            await r.abort()
    await page.route('**/*', route)
    if storage_broken:
        await page.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}});Object.defineProperty(window,'sessionStorage',{get(){throw new Error('blocked')}});")
    if seed:
        await page.add_init_script(f"try{{for(const [k,v] of Object.entries({json.dumps(seed)}))localStorage.setItem(k,v)}}catch(e){{}}")
    await page.goto(url)
    await page.wait_for_function('window.NeonPrint && window.jspdf && window.qrcode')
    return ctx, page


async def download(page, click_selector, name):
    async with page.expect_download() as d:
        await page.click(click_selector)
    dl = await d.value
    path = OUT / name
    await dl.save_as(path)
    return path, dl.suggested_filename


async def make_pdf(page, doc, name, options=None):
    await page.click('#pdfBtn')
    await page.click(f'#docSeg button[data-d={doc}]')
    for k, v in (options or {}).items():
        await page.set_checked(f'#{k}', v)
    return await download(page, '#o_make', name)


async def main():
    httpd, url = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ---------- load, assets, no outside requests ----------
        ctx, pg = await new_page(b, url)
        await pg.wait_for_timeout(300)
        check('page loads with no script errors under the Vercel security headers', not pg.errors, pg.errors)
        check('no requests leave the site (no CDN needed)', not pg.outside, pg.outside)
        check('Inter font loads from the site', await pg.evaluate("document.fonts.check('16px Inter') && [...document.fonts].some(f=>f.family.includes('Inter')&&f.status==='loaded')"))
        check('version hook present', await pg.evaluate('window.NeonPrint.version') == '2.1.0')

        # ---------- pricing maths ----------
        r = await pg.evaluate('(()=>{const R=NeonPrint.compute(NeonPrint.S);return {piece:R.piece,q:R.q,plates:R.plates,hrs:R.hrs,taxable:R.taxable}})()')
        check('sample job fair price is ₹42 a piece', r['piece'] == 42, r)
        check('sample job uses 4 plates and 13.3 h', r['plates'] == 4 and abs(r['hrs'] - 13.3333) < 0.01, r)
        edge = await pg.evaluate("""(()=>{const base=JSON.parse(JSON.stringify(NeonPrint.S));const run=(m)=>{const s=JSON.parse(JSON.stringify(base));m(s);return NeonPrint.compute(s)};
          return {
            zero: run(s=>{s.qty=0}),
            pp0: run(s=>{s.pp=0}),
            neg: run(s=>{s.setup=-50;s.post=-3;s.pkg=-9;s.del=-100;s.adds=[{name:'x',cost:-20,per:2}];s.fil[0].g=-10;s.fil[0].p=-500}),
            empty: run(s=>{for(const k of ['qty','pp','ph','pm','prep','setup','handle','post','pack','dh','pkg','del'])s[k]='';s.fil=[{b:'',n:'',t:'PLA',p:'',sg:'',g:'',w:'',c:'#000000'}];s.adds=[{name:'',cost:'',per:''}]}),
            free: run(s=>{s.price={mode:'manual',manual:'0',disc:0,dt:'pct'}}),
            over: run(s=>{s.price={mode:'fair',manual:'',disc:150,dt:'pct'}}),
            overAmt: run(s=>{s.price={mode:'fair',manual:'',disc:999999,dt:'amt'}}),
            r30: run(s=>{s.price={mode:'r30',manual:'',disc:0,dt:'pct'}}),
            weird: run(s=>{s.qty='12abc';s.pp='1e1';s.ph='NaN';s.pm='Infinity'})}})()""")
        allfinite = lambda o: all(isinstance(v, (int, float)) and v == v and abs(v) != float('inf') for v in [o['piece'], o['taxable'], o['cost'], o['cash'], o['hrs'], o['grams']])
        check('quantity 0 gives ₹0 and no NaN', edge['zero']['piece'] == 0 and edge['zero']['taxable'] == 0 and allfinite(edge['zero']), edge['zero']['piece'])
        check('0 pieces per plate is treated as 1', edge['pp0']['pp'] == 1 and allfinite(edge['pp0']))
        check('negative inputs are ignored, never lower the price', all(l[1] >= 0 for l in edge['neg']['lines']), [l for l in edge['neg']['lines'] if l[1] < 0])
        check('all-empty form gives finite numbers', allfinite(edge['empty']))
        check('own price ₹0 makes a free item', edge['free']['taxable'] == 0 and edge['free']['health'] == 'loss')
        check('150% discount is capped at the order value', edge['over']['taxable'] == 0 and edge['over']['disc'] == edge['over']['gross'])
        check('₹ discount larger than order is capped', edge['overAmt']['taxable'] == 0)
        check('30% room is 30% over fair, rounded up', edge['r30']['piece'] == 55, edge['r30']['piece'])
        check('junk text in number fields gives finite numbers', allfinite(edge['weird']))

        tax = await pg.evaluate("[NeonPrint.taxSplit(1000,'27'),NeonPrint.taxSplit(1000,'29')]")
        check('same state as GSTIN gives CGST + SGST 9% each', tax[0]['intra'] and tax[0]['cgst'] == 90 and tax[0]['sgst'] == 90 and tax[0]['igst'] == 0)
        check('other state gives IGST 18%', not tax[1]['intra'] and tax[1]['igst'] == 180)

        w = await pg.evaluate("[0,1,15,100,101,1000,100000,12345678,66021].map(NeonPrint.words)")
        exp = ['Zero', 'One', 'Fifteen', 'One Hundred', 'One Hundred One', 'One Thousand', 'One Lakh',
               'One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight', 'Sixty Six Thousand Twenty One']
        check('amount in words, Indian system', w == exp, list(zip(w, exp)))
        check('amount in words with paise', await pg.evaluate("NeonPrint.amountWords(10.5)") == 'Rupees Ten and Fifty Paise Only')
        check('financial year boundaries', await pg.evaluate("[NeonPrint.fy('2027-03-31'),NeonPrint.fy('2027-04-01'),NeonPrint.fy('2026-12-12')]") == ['26-27', '27-28', '26-27'])
        check('next tax invoice is NV/26-27/0014', await pg.evaluate("NeonPrint.nextNo('inv','2026-12-12')") == 'NV/26-27/0014')
        check('numbering restarts at 1 in a new financial year', await pg.evaluate("NeonPrint.nextNo('inv','2027-04-02')") == 'NV/27-28/0001')

        fuzz = await pg.evaluate("""(()=>{let bad=[];const rnd=(a,b)=>a+Math.random()*(b-a);const pick=a=>a[Math.floor(Math.random()*a.length)];
          for(let i=0;i<500;i++){const s={cust:{state:pick(['27','29','07'])},item:{},qty:Math.floor(rnd(0,2000)),pp:Math.floor(rnd(0,120)),ph:Math.floor(rnd(0,30)),pm:Math.floor(rnd(0,59)),prep:rnd(0,15),
            fil:Array.from({length:1+Math.floor(rnd(0,4))},()=>({b:'x',n:'y',t:pick(['PLA','PETG','PC','TPU','PA / CF']),p:rnd(0,8000),sg:pick([250,500,1000,3000]),g:rnd(0,900),w:rnd(0,80),c:'#000000'})),
            setup:rnd(0,60),handle:rnd(0,10),post:rnd(0,10),pack:rnd(0,5),dh:rnd(0,8),adds:[{name:'a',cost:rnd(0,200),per:Math.floor(rnd(0,4))}],pkg:rnd(0,50),del:rnd(0,800),
            price:{mode:pick(['fair','r10','r20','r30','manual']),manual:String(Math.floor(rnd(0,500))),disc:rnd(0,60),dt:pick(['pct','amt'])}};
            const R=NeonPrint.compute(s);const t=NeonPrint.totals([{qty:R.q,rate:R.piece,disc:R.disc,taxable:R.taxable,hsn:'3926'}],s.cust.state);
            const nums=[R.piece,R.taxable,R.cost,R.cash,R.hrs,R.grams,R.fairPiece,t.grand,t.tax];
            if(nums.some(v=>!isFinite(v)||v<0))bad.push({i,nums});
            if(Math.abs(t.taxable+t.tax-t.exact)>0.01||Math.abs(t.grand-t.exact)>0.5)bad.push({i,t});
            if(s.price.mode==='fair'&&R.q>0&&R.fairTotal+0.01<R.cost*(1+NeonPrint.C.oh/100))bad.push({i,under:true});}
          return bad.slice(0,5)})()""")
        check('500 random jobs: every number finite, non-negative and totals add up', not fuzz, fuzz)

        # ---------- help buttons ----------
        keys = await pg.evaluate("[...new Set([...document.querySelectorAll('button.q')].map(b=>b.dataset.h))]")
        missing = await pg.evaluate("(ks)=>ks.filter(k=>!document.querySelector(`button.q[data-h='${k}']`))", keys)
        blank = []
        for k in keys:
            btn = pg.locator(f"button.q[data-h='{k}']").first
            if not await btn.is_visible():
                continue
            await btn.click()
            txt = await pg.evaluate("document.getElementById('pop').hidden?'':document.getElementById('pop').textContent")
            if len(txt.strip()) < 20:
                blank.append(k)
            await pg.keyboard.press('Escape')
        check(f'all {len(keys)} help buttons open a real explanation', not blank and not missing, blank)

        # ---------- form controls ----------
        while await pg.locator('#fils .fr').count() < 4:
            await pg.click('#addFil')
        check('up to 4 filaments, then Add is hidden', await pg.locator('#fils .fr').count() == 4 and await pg.locator('#addFil').is_hidden())
        for _ in range(4):
            await pg.locator('#fils button[data-del=fil]').first.click()
        check('removing every filament leaves one empty row', await pg.locator('#fils .fr').count() == 1)
        await pg.select_option('#fl0', label='PLA+, ₹1,299/kg')
        check('picking from the list fills brand, name and price', await pg.input_value('#fb0') == 'eSUN' and await pg.input_value('#fp0') == '1299')
        await pg.fill('#fp0', '600'); await pg.fill('#fs0', '500')
        check('500 g spool at ₹600 shows ₹1,200/kg', '1,200' in await pg.text_content('#fper0'))
        await pg.click('#addAdd'); await pg.fill('#an0', 'Magnet'); await pg.fill('#ac0', '4')
        check('add-on row works', await pg.locator('#adds .ar').count() >= 1)
        await pg.click('#sampleJob')
        await pg.fill('#c_gstin', '29abcde1234f1z5')
        check('typing a GSTIN sets the state', await pg.input_value('#c_state') == '29')
        await pg.fill('#c_gstin', '27ABCDE1234F1Z5')
        check('Maharashtra GSTIN switches the bill to CGST + SGST', 'CGST' in await pg.text_content('#r_tl'))
        await pg.select_option('#c_state', '29')
        await pg.click('#modeSeg button[data-m=manual]')
        check('My own price shows its field, prefilled', await pg.locator('#manWrap').is_visible() and await pg.input_value('#manual') == '42')
        await pg.fill('#manual', '0')
        check('own price 0 shows ₹0 and a warning chip', '₹0' in await pg.text_content('#r_piece') and 'Ask the owner' in await pg.text_content('#r_health'))
        await pg.click('#modeSeg button[data-m=fair]')
        await pg.fill('#qty', '0')
        check('quantity 0 asks for a quantity', 'Enter a quantity' in await pg.text_content('#r_sub'))
        await pg.click('#sampleJob')
        await pg.fill('#tiers', '1, 7, abc, 0, -4, 1000000, 60')
        check('price list ignores junk quantities', await pg.locator('#lad .lr:not(.hd)').count() == 5, await pg.locator('#lad .lr:not(.hd)').count())

        # ---------- XSS ----------
        evil = '<img src=x onerror="window.__x=1">&"\''
        await pg.fill('#c_name', evil); await pg.fill('#i_name', evil)
        await pg.click('#toQuote'); await pg.click('#saveBtn')
        await pg.wait_for_timeout(100)
        check('names with HTML are shown as text, never run', not await pg.evaluate('window.__x') and evil in await pg.text_content('#basket'))
        await pg.click('#clearQ'); await pg.click('#sampleJob')

        # ---------- basket ----------
        await pg.click('#toQuote')
        await pg.fill('#qty', '50'); await pg.click('#toQuote')
        check('two items on the quote', await pg.locator('#basket li').count() == 2)
        await pg.locator('#basket button[data-edit]').first.click()
        check('Edit moves an item back to the form', await pg.locator('#basket li').count() == 1 and await pg.input_value('#qty') == '100')
        await pg.click('#toQuote')

        # ---------- PDFs ----------
        before = await pg.evaluate("NeonPrint.nextNo('q',new Date().toISOString().slice(0,10))")
        path, fn = await make_pdf(pg, 'q', 'quote.pdf', {'o_bd': True})
        t = pdf_text(path)
        check('quotation PDF downloads with a clean file name', fn.endswith('.pdf') and '/' not in fn, fn)
        check('quotation PDF has number, items, GSTIN and grand total', before in t and '27BZSPV5411Q1ZA' in t and 'Grand Total' in t and 'QUOTATION' in t.replace(' ', ''), before)
        check('quotation PDF includes the cost breakdown when ticked', 'COST BREAKDOWN' in t.upper().replace(' ', '').replace('\n', '') or 'Handling and overheads' in t)
        after = await pg.evaluate("NeonPrint.nextNo('q',new Date().toISOString().slice(0,10))")
        check('quotation number moves on after a download', after != before, (before, after))

        path, _ = await make_pdf(pg, 'inv', 'invoice.pdf')
        t = pdf_text(path)
        check('tax invoice PDF: IGST for Karnataka, reverse charge No, bank and words', 'IGST' in t and 'reverse charge' in t and 'IDFC FIRST' in t and 'Rupees' in t and 'NV/26-27/0014' in t, t[:300])
        path, _ = await make_pdf(pg, 'pi', 'proforma.pdf', {k: False for k in ['o_bd', 'o_spec', 'o_hsn', 'o_words', 'o_bank', 'o_qr', 'o_sign', 'o_terms', 'o_disc', 'o_msme']})
        t = pdf_text(path)
        check('proforma with every option off still makes a valid PDF', pdf_pages(path) == 1 and 'PROFORMA' in t.replace(' ', '') and 'IDFC' not in t)

        # many long items -> page breaks
        await pg.click('#clearQ')
        long = 'Custom architectural scale model of the client headquarters with removable roof ' + 'X' * 70
        for i in range(22):
            await pg.fill('#i_name', f'Item {i+1}: {long}')
            await pg.click('#toQuote')
        path, _ = await make_pdf(pg, 'q', 'long.pdf', {'o_bd': True})
        t = pdf_text(path)
        check('22 long items run onto extra pages without losing any', pdf_pages(path) >= 3 and all(f'Item {i+1}:' in t for i in range(22)), pdf_pages(path))
        await pg.click('#clearQ'); await pg.click('#sampleJob')

        # discount line + zero total
        await pg.fill('#disc', '10')
        path, _ = await make_pdf(pg, 'q', 'disc.pdf')
        t = pdf_text(path)
        check('discount appears before GST on the PDF', 'Less: discount' in t and '3,780.00' in t)
        await pg.fill('#disc', '0')
        await pg.click('#modeSeg button[data-m=manual]'); await pg.fill('#manual', '0')
        path, _ = await make_pdf(pg, 'q', 'free.pdf', {'o_qr': True})
        check('a free (₹0) item still makes a PDF, with no pay code', pdf_pages(path) == 1 and 'Scan to pay' not in pdf_text(path))
        await pg.click('#modeSeg button[data-m=fair]')

        # Kannada warning
        await pg.fill('#c_name', 'ಓಮರ್')
        await pg.click('#pdfBtn')
        check('non-English letters get a warning before the PDF', 'English letters' in await pg.text_content('#o_warn'))
        await pg.keyboard.press('Escape')
        check('Escape closes the PDF window', await pg.locator('#pdfModal').is_hidden())
        await pg.click('#sampleJob')

        path, _ = await download(pg, '#ladPdf', 'list.pdf')
        check('price list PDF', 'PRICELIST' in pdf_text(path).replace(' ', ''))

        # ---------- WhatsApp text ----------
        await pg.click('#copyBtn')
        clip = await pg.evaluate('navigator.clipboard.readText()')
        check('WhatsApp text has the total', 'Grand total' in clip and '₹' in clip, clip[:120])

        # ---------- owner view ----------
        await pg.fill('#ownerPin', '1111'); await pg.click('#ownerOn')
        check('wrong PIN keeps owner view off', await pg.locator('.meter').count() == 0)
        await pg.fill('#ownerPin', '2026'); await pg.press('#ownerPin', 'Enter')
        check('right PIN (Enter key) shows floors and discount limit', await pg.locator('.meter').count() == 1 and 'still cover' in await pg.text_content('#r_health'))
        check('team view never shows the 10%', await pg.evaluate("!document.querySelector('#bd').textContent.includes('10%')"))
        await pg.click('#ownerOff')
        check('owner view turns off', await pg.locator('.meter').count() == 0)

        # ---------- settings ----------
        await pg.fill('#s_labour', '150')
        await pg.click('#copySet')
        code = await pg.evaluate('navigator.clipboard.readText()')
        check('copied settings leave out PIN and margin', '"pin"' not in code and '"oh"' not in code)
        await pg.click('#resetSet')
        check('restore starting values resets labour', await pg.input_value('#s_labour') == '120')
        await pg.fill('#shareBox', code); await pg.click('#loadSet')
        check('pasting settings brings back labour 150', await pg.input_value('#s_labour') == '150')
        await pg.fill('#shareBox', 'not settings'); await pg.click('#loadSet')
        check('junk settings text is refused', 'not a settings code' in await pg.text_content('#toast'))
        await pg.fill('#s_labour', '120')
        ver = await pg.evaluate('JSON.stringify(NeonPrint.C.cat.map(x=>x.src))')
        await pg.fill('#s_tariff', '8.7')
        check('editing one rate does not mark every filament as changed', ver == await pg.evaluate('JSON.stringify(NeonPrint.C.cat.map(x=>x.src))'))
        await pg.fill('#s_tariff', '8.6')

        # ---------- saved ----------
        rows = await pg.locator('#savedT tbody tr').count()
        await pg.locator('#savedT button[data-open]').first.click()
        check('saved quotes list and reopen', rows >= 3)
        await pg.locator('#savedT button[data-sdel]').first.click()
        check('delete a saved quote', await pg.locator('#savedT tbody tr').count() == rows - 1)

        # ---------- persistence ----------
        await pg.fill('#qty', '77'); await pg.wait_for_timeout(50)
        await pg.reload(); await pg.wait_for_function('window.NeonPrint')
        check('inputs survive a reload', await pg.input_value('#qty') == '77')
        check('no errors during the whole run', not pg.errors, pg.errors[:5])
        await ctx.close()

        # ---------- storage blocked ----------
        ctx, pg = await new_page(b, url, storage_broken=True)
        await pg.fill('#qty', '10'); await pg.click('#toQuote')
        path, _ = await make_pdf(pg, 'q', 'nostore.pdf')
        check('works with browser storage blocked (private mode)', not pg.errors and pdf_pages(path) == 1, pg.errors[:3])
        await ctx.close()

        # ---------- first-version data ----------
        old = {'np_saved': json.dumps([{'no': 'NP-261212-01', 'date': '12/12/2026', 'cust': 'Old customer', 'grand': 1234,
               'items': [{'item': 'Old item', 'qty': 5, 'piece': 200, 'total': 1000, 'hrs': 2, 'plates': 1, 'mats': 'PLA'}],
               'job': {'cust': {'name': 'Old customer', 'item': 'Old item'}, 'qty': 5, 'pp': 5, 'ph': 2, 'pm': 0, 'fil': [{'name': 'PLA', 'type': 'PLA', 'rate': 1500, 'g': 50, 'w': 0}]}}])}
        ctx, pg = await new_page(b, url, seed=old)
        check('quotes saved by the first version still show', 'Old customer' in await pg.text_content('#savedT'))
        await pg.locator('#savedT button[data-open]').first.click()
        check('and open without errors', not pg.errors and await pg.input_value('#c_name') == 'Old customer', pg.errors[:3])
        await ctx.close()

        # ---------- layout ----------
        for width in [320, 360, 390, 430, 768, 1024, 1440]:
            for scheme in ['light', 'dark']:
                ctx, pg = await new_page(b, url, width=width, scheme=scheme)
                over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                ok = over <= 0 and not pg.errors
                if width in (390, 1280) or not ok:
                    await pg.screenshot(path=str(OUT / f'layout-{width}-{scheme}.png'), full_page=True)
                check(f'no sideways scroll at {width}px ({scheme})', ok, f'overflow {over}px {pg.errors[:2]}')
                await ctx.close()

        await b.close()
    httpd.shutdown()
    failed = [r for r in results if not r[1]]
    print(f'\n{len(results) - len(failed)} passed, {len(failed)} failed. PDFs and screenshots in {OUT}')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    asyncio.run(main())
