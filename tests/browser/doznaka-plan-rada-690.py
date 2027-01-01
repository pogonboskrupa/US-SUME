"""v6.9.0: Doznaka — obojeni tabovi i „Predloži plan rada" (redoslijed pojaseva od donje granice, po izohipsama)."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
D = runpy.run_path(str(Path(__file__).with_name('doznaka-640.py')), run_name='d640')
SNIMI = os.environ.get('SNIMI')
# Teren: padina ka sjeveru sa blagom jarugom po sredini; visine idu kroz stvarni Worker.
DEM = """()=>{window.__dem=true;_getTerrariumTile=async(z,x,y)=>window.__dem?{z,x,y}:null;_terrariumDecodeTile=t=>{const e=new Float32Array(65536),n=256*2**t.z,k=Math.PI/180;
for(let j=0;j<256;j++)for(let i=0;i<256;i++){const lo=(t.x*256+i)/n*360-180,la=Math.atan(Math.sinh(Math.PI*(1-2*(t.y*256+j)/n)))/k,mx=(lo-16.003)*78800,my=(la-44.9)*111320;e[j*256+i]=420+.33*my+.12*Math.abs(mx)+4*Math.sin(mx/90)}return e};_vodiDo=(la,lo,n)=>{window.__vodi=[la,lo,n]};podaciPosalji=async(v,n,k)=>{window.__kml=[v,n,k]}}"""
KRAJ = "!DoznakaKretanje.stanje().radi"
async def main():
    async with async_playwright() as p:
        for w, tema in ((360, 'dark'), (320, 'day')):
            b, page, err = await D['UIE']['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
            async def slika(ime):
                if SNIMI: await page.wait_for_timeout(250); await page.screenshot(path=f'{SNIMI}/{tema}-{ime}.png')
            await page.set_viewport_size({'width': w, 'height': 760}); await ev("t=>{document.documentElement.dataset.fieldTheme=t}", tema)
            if os.environ.get('SIROK'): await page.add_style_tag(content='*{font-family:"DejaVu Sans",Verdana,sans-serif!important}')
            await ev(D['SEED']); await ev(DEM); await page.locator('.doz-odjel-card').first.click(); await page.wait_for_timeout(500)
            # Plan je u tabu Više, ne u Rad.
            assert not await page.locator('#doz-kretanje').is_visible(); vise = page.locator('.doz-nav [data-t=vise]')
            # Četiri taba imaju različite boje, izabrani je puna boja sa bijelim slovima.
            boje = await ev("[...document.querySelectorAll('.doz-nav button')].map(e=>getComputedStyle(e).borderTopColor)"); assert len(set(boje)) == 4, boje
            assert await ev("[...document.querySelectorAll('.doz-nav button')].every(e=>e.offsetHeight>=54&&e.scrollWidth<=e.clientWidth)")
            assert await page.locator('.doz-nav [data-t=zone] em').inner_text() == '1'
            await slika('rad-prije')
            # Bez visina: jasna poruka, nema plana.
            await vise.click(); await ev("()=>{window.__dem=false}"); await page.locator('.pkr-novi').click(); await page.wait_for_function("DoznakaKretanje.stanje().poruka")
            assert 'visina' in await page.locator('#doz-kretanje').inner_text() and not await ev("!!DoznakaKretanje.stanje().d")
            await ev("()=>{window.__dem=true}"); await page.locator('.pkr-novi').click(); await page.wait_for_function("DoznakaKretanje.stanje().kart&&" + KRAJ)
            await page.wait_for_timeout(300)
            r = await ev("DoznakaKretanje.stanje().d.r"); pj = [x for g in r['prolazi'] for x in g]
            assert r['pokriveno'] > .97 and [x['br'] for x in pj] == list(range(1, len(pj) + 1)), (r['pokriveno'], len(pj))
            assert pj[0]['h'] == min(x['h'] for x in pj) and all(x['a'] == x['b'] == 'granica' for x in pj), pj[0]
            # Kartica: niska, bez odsječenog teksta, donja traka ispod nje.
            assert await page.locator('#pk-kart').is_visible() and await ev("document.getElementById('pk-kart').offsetHeight") <= 205
            losi = "[...document.querySelectorAll('%s')].filter(e=>e.offsetParent&&(e.scrollWidth>e.clientWidth+1||e.offsetHeight<40)).map(e=>e.textContent.trim()+' '+e.offsetHeight+' '+e.scrollWidth+'/'+e.clientWidth)"
            assert not await ev(losi % '#pk-kart button'), await ev(losi % '#pk-kart button')
            assert await ev("[...document.querySelectorAll('#pk-kart *')].every(e=>e.getBoundingClientRect().right<=document.getElementById('pk-kart').getBoundingClientRect().right-4&&(e.tagName!=='B'||e.scrollWidth<=e.clientWidth+1))")
            await slika('karta')
            n1 = len(pj); await page.get_by_role('button', name='Širina više').click(); await page.wait_for_function(f"DoznakaKretanje.stanje().d.par.sirina===25&&" + KRAJ)
            assert await ev("DoznakaKretanje.stanje().d.r.brPojaseva") < n1
            await page.get_by_role('button', name='Ljudi više').click(); await page.wait_for_function("DoznakaKretanje.stanje().d.par.ljudi===2&&" + KRAJ)
            assert await ev("DoznakaKretanje.stanje().d.r.prolazi.some(g=>g.length===2)")
            a = await ev("DoznakaKretanje.stanje().d.r.prolazi[0][0].dij[0][0]"); await page.get_by_role('button', name='⇄ Strana').click(); await page.wait_for_function("DoznakaKretanje.stanje().d.par.okreni&&" + KRAJ)
            assert await ev("DoznakaKretanje.stanje().d.r.prolazi[0][0].dij[0][0]") != a
            # Podjela na putu/potoku: pojasevi staju na međi, prvo se završi jedna strana.
            await page.get_by_role('button', name='Podijeli', exact=True).click(); assert await page.locator('#pk-kart .ok').is_disabled()
            for la in (44.8998, 44.9052):
                q = await ev("la=>{const p=map.latLngToContainerPoint([la,16.003]),r=map.getContainer().getBoundingClientRect();return [p.x+r.left,p.y+r.top]}", la); await page.mouse.click(*q); await page.wait_for_timeout(80)
            await ev("DoznakaKretanje.medjaNazad()"); assert await page.locator('#pk-kart .ok').is_disabled(), 'jedna tačka nije podjela'; await page.mouse.click(*q); await page.wait_for_timeout(80)
            await slika('podjela'); await page.locator('#pk-kart .ok').click(); await page.wait_for_function("DoznakaKretanje.stanje().d.par.medje.length===1&&" + KRAJ)
            st = await ev("DoznakaKretanje.stanje().d.r.prolazi.flat().map(x=>x.dij[0][0][0]+x.dij[0].at(-1)[0]>32.006?1:0)")
            assert len(set(st)) == 2 and sum(st[i] != st[i - 1] for i in range(1, len(st))) == 1, st
            await slika('dvije-strane'); await page.get_by_role('button', name='Spoji nazad').click(); await page.wait_for_function("!DoznakaKretanje.stanje().d.par.medje.length&&" + KRAJ)
            await page.get_by_role('button', name='Gotovo').click(); assert not await page.locator('#pk-kart').is_visible()
            await slika('gotovo')
            # U tabu Rad: šta je sljedeće, spisak, ručno označavanje; urađeno se čita iz snimljenih pojaseva.
            await ev("switchTab('doznaka')"); await vise.click(); t = await page.locator('#doz-kretanje').inner_text(); assert 'Sljedeće' in t and 'od granice do granice' in t and 'Nema učitanog KML puta' in t, t
            # Dvojica: kartica kaže ko ide gdje, a viši se vraća po svom pojasu.
            tko = await page.locator('.pkr-tko').inner_text(); assert 'P1 → 1' in tko and 'P2 → 2' in tko, tko
            await slika('rad-plan'); await page.locator('#doz-kretanje summary').click(); await page.wait_for_timeout(150); await slika('spisak')
            l = await page.locator('.pkr-l').inner_text(); assert 'se vraća po svom pojasu' in l and 'P1 ·' in l and 'P2 ·' in l, l[:400]
            # Sakrij, prikaži i obriši su vidljivi bez otvaranja spiska.
            linija = "(()=>{let n=0;map.eachLayer(l=>{if(l.options.pane==='doznakaKretanje'&&l.getLatLngs)n++});return n})()"
            assert await page.get_by_role('button', name='Obriši', exact=True).is_visible()
            await page.get_by_role('button', name='Sakrij', exact=True).click(); assert await ev(linija) == 0
            await page.get_by_role('button', name='Prikaži', exact=True).click(); assert await ev(linija) > 0
            assert not await ev(losi % '#doz-kretanje button'), await ev(losi % '#doz-kretanje button')
            # Norma po srednjem prečniku (20 cm 1,5 ha … 60 cm 3,5 ha): više ha na dan = manje dana; spisak je podijeljen po danima.
            d25 = await ev("DoznakaKretanje.dani()"); lj = await ev("DoznakaKretanje.stanje().d.par.ljudi")
            assert abs(d25['n'] - d25['ukupno'] / (2.5 * lj)) < 1, (lj, d25)
            assert all(x['ha'] <= 2.5 * lj + 2 for x in d25['red']), d25['red']
            await page.get_by_role('radio', name='60 cm', exact=True).click(); d4 = await ev("DoznakaKretanje.dani()")
            assert d4['n'] < d25['n'] and abs(d4['ukupno'] - d25['ukupno']) < 1e-9 and f"današnjim {d4['n']} radn" in await page.locator('#doz-kretanje').inner_text(), (d4, d25)
            assert await page.locator('.pkr-dn').count() == d4['n'] and 'Dan 1' in await page.locator('.pkr-l').inner_text()
            assert not await ev(losi % '#doz-kretanje button'), await ev(losi % '#doz-kretanje button')
            # Svaki dan svoja boja: u zaglavljima spiska, na brojevima i na linijama karte.
            boje = await ev("[...document.querySelectorAll('.pkr-dn')].map(e=>getComputedStyle(e).backgroundColor)"); assert len(boje) > 1 and len(set(boje)) == len(boje), boje
            br = await ev("[...document.querySelectorAll('.pkr-r:not(.ok) .pkr-i b')].map(e=>getComputedStyle(e).backgroundColor)"); assert set(br) == set(boje), (br, boje)
            linije = await ev("(()=>{const s=new Set();map.eachLayer(l=>{if(l.options.pane==='doznakaKretanje'&&l.options.color)s.add(l.options.color)});return [...s]})()")
            assert len([c for c in linije if c in ('#1d4ed8', '#c2410c', '#15803d', '#7e22ce', '#be123c', '#0f766e', '#a16207')]) == len(boje), (linije, boje)
            await slika('dani')
            for cm, ha in [(20, 1.5), (30, 2), (40, 2.5), (50, 3), (60, 3.5)]:
                await page.get_by_role('radio', name=f'{cm} cm', exact=True).click()
                assert f"{str(ha).replace('.', ',').replace(',0', '')} ha na dan po projektantu" in await page.locator('.pkr-u').inner_text(), (cm, ha)
            pre = await ev("DoznakaKretanje.stanje().n.sada"); await page.locator('.pkr-r:not(.ok) .pkr-k').first.click(); assert await ev("DoznakaKretanje.stanje().n.br") >= 1
            await ev("""()=>{const p=DoznakaKretanje.stanje().d.r.prolazi.at(-1).at(-1),t0=Date.now()-6e6;let k=0;_dozTracks=p.dij.flat().flatMap((q,i,a)=>i?[.25,.5,.75,1].map(f=>({project_id:'d0',user_id:sbUser.id,latitude:a[i-1][1]+(q[1]-a[i-1][1])*f,longitude:a[i-1][0]+(q[0]-a[i-1][0])*f,recorded_at:new Date(t0+(k++)*9000).toISOString()})):[]);dozRenderMapLayers();dozRenderDetail()}""")
            assert await ev("(s=>s.n.got[s.d.r.brPojaseva])(DoznakaKretanje.stanje())") is True
            await page.get_by_role('button', name='Do početka').click(); assert (await ev("window.__vodi"))[2].startswith('Početak pojasa')
            await page.get_by_role('button', name='Pošalji ekipi').click(); k = await ev("window.__kml"); assert 'Dan 1, P' in k[2] and len(set(k[2].split('<color>')[i][:8] for i in range(1, k[2].count('<color>') + 1))) > 1; assert k[0] == 'kml' and k[2].count('<Placemark>') == await ev("DoznakaKretanje.stanje().d.r.brPojaseva")
            # S učitanim KML putem (iznad odjela) plan kreće od puta: prvo niz bočnu granicu, da se ne ide uprazno.
            await ev("()=>{kmlLs.push({name:'kamionski putevi.kml',vis:true,grp:L.featureGroup([L.polyline([[44.9056,15.995],[44.9056,16.012]])])})}")
            sir = await ev("DoznakaKretanje.stanje().d.par.sirina"); await page.get_by_role('button', name='Izmijeni').click(); await page.get_by_role('button', name='Širina manje').click()
            await page.wait_for_function(f"DoznakaKretanje.stanje().d.par.sirina<{sir}&&" + KRAJ); r = await ev("DoznakaKretanje.stanje().d.r")
            assert r['silaz'] == 'ima' and all(x.get('silaz') for x in r['prolazi'][0]) and not any(x.get('silaz') for g in r['prolazi'][1:] for x in g), r['silaz']
            prvi = r['prolazi'][0][0]['dij'][0]; assert prvi[0][1] > prvi[-1][1] + .003, (prvi[0], prvi[-1])
            assert 'kreni od puta' in await page.locator('#pk-kart').inner_text() and await ev("document.getElementById('pk-kart').offsetHeight") <= 205
            await page.wait_for_timeout(300); await slika('od-puta'); await page.get_by_role('button', name='Gotovo').click(); await ev("switchTab('doznaka')"); await vise.click()
            t = await page.locator('#doz-kretanje').inner_text(); assert 'niz stranu' in t and 'od puta, uz bočnu granicu' in t, t
            # Čuva se po odjelu: zatvaranje i ponovno otvaranje vraća plan, drugi odjel ga nema.
            await ev("dozSelectOdjel('d1')"); await page.wait_for_timeout(300); assert 'Predloži plan rada' in await page.locator('#doz-kretanje').inner_text()
            assert not await ev("!!map.getPane('doznakaKretanje').querySelector('.pk-br')")
            await ev("dozSelectOdjel('d0')"); await page.wait_for_function("DoznakaKretanje.stanje().d"); await vise.click(); assert 'Plan rada' in await page.locator('#doz-kretanje').inner_text()
            # Telefon bez Workera: isti plan se izračuna u samoj aplikaciji
            x = await ev("DoznakaKretanje.stanje().d.r.brPojaseva"); await ev("()=>{window.__W=Worker;window.Worker=class{constructor(){throw Error('nema')}}}")
            sir = await ev("DoznakaKretanje.stanje().d.par.sirina")
            await ev("DoznakaKretanje.korak('sirina',1)"); await page.wait_for_function(f"DoznakaKretanje.stanje().d.par.sirina>{sir}&&" + KRAJ)
            assert 0 < await ev("DoznakaKretanje.stanje().d.r.brPojaseva") < x; await ev("()=>{window.Worker=__W}")
            assert not err, err; await b.close()
    print('PASS: Doznaka — obojeni tabovi, plan rada: redoslijed, promjene na karti, podjela, napredak, čuvanje')
if __name__ == '__main__': asyncio.run(main())
