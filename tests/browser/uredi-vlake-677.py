"""v6.7.7: podtab „Uredi" u Studiju na telefonu i desktopu (izbor dodirom na liniju, brisanje, precrtavanje, skraćivanje,
dijeljenje, spajanje, preimenovanje sa krakovima) i uvezene/premještene vlake koje se odmah vide u spisku."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
T = runpy.run_path(str(Path(__file__).with_name('studio-uredi-675.py')), run_name='x')
UIE, SEED, SPOJ, SNIMI = T['UIE'], T['SEED'], T['SPOJ'], os.environ.get('SNIMI')
UVOZ = """async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),u=sbUser.id,P=(id,d)=>({id,odjel:'105',gj:'Gomila',datum:d,korisnik_id:u,sumarija:'Krupa',clanovi:[]});
_projekti=[P('p1','2026-12-23'),P('p2','2026-12-24')];_OL.save(_OL.PROJEKTI,_projekti);_aktivniProjektId='p1';
for(let k=1;k<=11;k++){const v=vlake[_vsdKreiraj('T'+k,k,0,null,'#f97316',-1)];v.projektId='p1';for(let j=0;j<5;j++)v.pts.push({la:44.9+j*1e-4,lo:16+k*1e-3,al:300});v.poly.setLatLngs(v.pts.map(p=>[p.la,p.lo]))}
switchTab('projekat');await w(200);const svi=document.querySelectorAll('#project-vlake-list .project-vl-row').length;
aktivirajProjekt('p2');await w(300);switchTab('vlake');await w(200);const kaze=document.getElementById('nv').innerText;
aktivirajProjekt('p1');await w(300);_vlFilter='strme';showProjektDetalji('p2');impVlakaOpen('p2');_impProjekti();await _impIzProjekta('p1');_impSve();if(!document.querySelector('.imv-red input:checked'))_impSve();impVlakaConfirm();await w(900);
if(document.getElementById('dlg-sheet').classList.contains('show'))document.getElementById('dlg-cancel').click();await w(300);
switchTab('projekat');await w(200);const proj=[document.getElementById('project-vlake-count').textContent,document.querySelectorAll('#project-vlake-list .project-vl-row').length];
switchTab('vlake');await w(200);return {svi,kaze,akt:_aktivniProjektId,proj,vl:document.querySelectorAll('#vl .vrow').length,ost:vlake.filter(v=>v.projektId==='p1').length}}"""


async def jedan(p, w, h, tema):
    tel = w < 700
    b, page, err = await UIE['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = page.evaluate
    await page.set_viewport_size({'width': w, 'height': h}); await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
    if os.environ.get('SIROK'): await page.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
    if w in (390, 1366):
        r = await ev(UVOZ); assert r['svi'] == 11 and r['akt'] == 'p2' and r['vl'] == 11 and r['proj'][1] == 11 and r['ost'] == 0, r
        assert 'drugom projektu' in r['kaze'] and 'vlaka: 11' in r['kaze'], r['kaze']
        await ev("()=>{vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0}")
    await ev(SEED); await page.wait_for_timeout(300)
    T1 = "vlake.find(v=>v.nm==='T1')"
    n = lambda: ev(T1 + '.pts.length')
    duz = lambda: ev(f'calcL({T1}.pts)')

    async def slika(ime):
        m = await ev("()=>{const e=document.getElementById('vsd-panel');const r=e.getBoundingClientRect();return [e.scrollWidth-e.clientWidth,[...e.querySelectorAll('button')].filter(x=>x.offsetParent&&x.scrollWidth>x.clientWidth+1).map(x=>x.innerText),r.left<0||r.right>innerWidth+1||r.top<0]}")
        assert m[0] <= 0 and not m[1] and not m[2], (w, ime, m)
        if SNIMI: await page.wait_for_timeout(300); await page.screenshot(path=f'{SNIMI}/s677-{w}-{tema}-{ime}.png')

    async def dodir(x, y):   # metri istočno/sjeverno od početka T1
        await page.wait_for_timeout(480)   # dodir odmah poslije panela se namjerno ne računa
        if tel: await ev("y=>{map.setView([44.9+(y-110)/111195,16.0002],17,{animate:false})}", y); await page.wait_for_timeout(150)
        q = await ev("([x,y])=>{const p=map.latLngToContainerPoint([44.9+y/111195,16+x/111195/Math.cos(44.9*Math.PI/180)]),r=document.getElementById('map').getBoundingClientRect();return [p.x+r.x,p.y+r.y]}", [x, y])
        await page.mouse.click(*q); await page.wait_for_timeout(150)

    async def klik(ime):
        b = page.locator('#vsd-panel').get_by_role('button', name=ime, include_hidden=True).first
        if not await b.is_visible(): await page.locator('.vsd-vise summary').first.click()
        await b.click(); await page.wait_for_timeout(120)
    async def ponisti(): await ev('StudioU.bezIzbora()')
    async def dijalog(tekst):   # na sporom računaru se tekst upiše tek poslije otvaranja
        await page.wait_for_function("t=>document.getElementById('dlg-sheet').classList.contains('show')&&document.getElementById('dlg-msg').innerText.includes(t)", arg=tekst); await page.wait_for_timeout(300)

    async def imena(l): await page.wait_for_function("l=>vlake.map(v=>v.nm).sort().join()===l", arg=l); await page.wait_for_timeout(300)

    async def potvrdi(tekst): await dijalog(tekst); await page.click('#dlg-ok')
    zum = "()=>{map.setView([44.9018-(innerWidth<700?.0007:0),16.0002],17,{animate:false})}"
    # Ulaz iz Projekta: prvo spisak, pa izabrana vlaka
    await ev("switchTab('projekat')"); await page.wait_for_timeout(200); await page.click('#pd-uredi-vlake-btn'); await page.wait_for_timeout(300)
    assert await page.locator('#vsd-panel .vsd-li').count() == 2 and 'KOJU VLAKU' in (await page.inner_text('#vsd-panel')).upper(); await slika('spisak')
    await page.locator('#vsd-panel .vsd-li').first.click(); await ev(zum); await page.wait_for_timeout(200)
    assert await ev('_vsdTab') == 'uredi' and 'ZAVRŠI UREĐIVANJE' in (await page.inner_text('#vsd-panel')).upper()
    n0, d0 = await n(), await duz(); await slika('vlaka')
    # Tačka dodirom na liniju, susjedna tačka, brisanje pa vraćanje
    await dodir(0, 60); t = await page.inner_text('.vsd-uredi'); assert 'Izabrana tačka' in t, t
    k = await ev('StudioU.uvijek()[0]'); await klik('Sljedeća tačka'); assert await ev('StudioU.uvijek()[0]') > k
    assert await page.locator('.vsd-uredi .ok').evaluate("e=>[e.textContent.includes('Gotovo'),getComputedStyle(e).backgroundColor].join()") == 'true,rgb(21, 128, 61)'
    await slika('tacka'); await klik('Obriši tačku'); assert await n() < n0; await page.locator('.vsd-undo').click(); assert await n() == n0 and await ev(SPOJ)
    # Dio: dva dodira, promašaj ga ne prekida, precrtavanje pored spoja
    await klik('Izaberi dio'); await dodir(0, 240); await dodir(30, 300) if not tel else None; await dodir(0, 320); await slika('dio')
    t = await page.inner_text('.vsd-uredi'); assert 'Izabran dio' in t, t
    await klik('Precrtaj dio'); await dodir(-18, 262); await dodir(-18, 300); await dodir(30, 300); await ev("StudioU.preNazad()"); await slika('precrtaj'); assert await n() == n0
    await klik('Primijeni'); d1 = await duz(); assert await n() < n0 - 30 and await ev(SPOJ), (await n(), d1)
    assert await ev(f"{T1}.pts.some(p=>Math.abs((p.lo-16)*111195*Math.cos(44.9*Math.PI/180)+18)<2)")
    await page.locator('.vsd-undo').click(); assert await n() == n0
    # Dvoklik završava precrtavanje
    if not tel:
        await klik('Izaberi dio'); await dodir(0, 240); await dodir(0, 320); await klik('Precrtaj dio'); await dodir(-18, 262)
        q = await ev("()=>{const c=map.latLngToContainerPoint([44.9+300/111195,16-18/(111195*Math.cos(44.9*Math.PI/180))]),b=map.getContainer().getBoundingClientRect();return [c.x+b.left,c.y+b.top]}"); await page.mouse.dblclick(*q); await page.wait_for_timeout(200)
        assert await n() < n0 - 30 and await ev(SPOJ); await page.locator('.vsd-undo').click(); assert await n() == n0
    # Preko čvorišta se ne precrtava ni ne skraćuje
    await klik('Izaberi dio'); await dodir(0, 150); await dodir(0, 260); await klik('Precrtaj dio'); assert 'T1.1' in await page.inner_text('#toast-msg') and await page.locator('text=Siva linija').count() == 0
    await ponisti(); await dodir(0, 100 if tel else 60); await klik('Odreži do kraja'); assert await n() == n0 and 'T1.1' in await page.inner_text('#toast-msg')
    await ponisti(); await dodir(0, 330); await klik('Odreži do kraja'); assert abs(await ev(f"({T1}.pts.at(-1).la-44.9)*111195") - 330) < 6; await page.locator('.vsd-undo').click(); assert await n() == n0
    # Uglačavanje i na telefonu
    await klik('Ugladi'); await slika('ugladi'); await klik('Primijeni'); assert await n() < n0 / 2 and await ev(SPOJ)
    # Novi naziv povuče i krak
    await klik('Ime'); await dijalog('Novi naziv'); await page.fill('#dlg-input', '7'); await page.click('#dlg-ok'); await imena('T7,T7.1')
    assert await ev("vlake.map(v=>v.nm).sort()") == ['T7', 'T7.1'] and await ev("_parentOf(vlake.find(v=>v.nm==='T7.1'))===vlake.findIndex(v=>v.nm==='T7')")
    # Podijeli na 120 m: ostatak je nova T1, a krak (200 m) prelazi na nju
    uk = await ev("calcL(vlake.find(v=>v.nm==='T7').pts)")
    await dodir(0, 120); await klik('Podijeli ovdje'); await potvrdi('T7.1'); await imena('T1,T1.1,T7')
    r = await ev("(()=>{const f=n=>vlake.find(v=>v.nm===n),k=f('T1.1');return [vlake.map(v=>v.nm).sort(),calcL(f('T7').pts)+calcL(f('T1').pts),dst(k.pts[0].la,k.pts[0].lo,f('T1').pts[k.junctionOnParent].la,f('T1').pts[k.junctionOnParent].lo),f('T7').sbId,f('T1').sbId,k.sbId]})()")
    assert r[0] == ['T1', 'T1.1', 'T7'] and abs(r[1] - uk) < .5 and r[2] < 1 and r[3] == 'a1' and r[4] is None and r[5] == 'a2', r
    # Spoji nazad: ista dužina, krak se vraća, višak se briše
    await klik('Spoji'); await slika('spoji'); assert 'dodiruje se' in await page.inner_text('.vsd-kand'); await page.locator('.vsd-kand button').first.click(); await potvrdi('T1.1'); await imena('T7,T7.1')
    r = await ev("(()=>{const f=n=>vlake.find(v=>v.nm===n),k=f('T7.1'),q=f('T7').pts[k.junctionOnParent];return [vlake.map(v=>v.nm).sort(),calcL(f('T7').pts),dst(k.pts[0].la,k.pts[0].lo,q.la,q.lo),vlake[_vsdSel].nm,f('T7').poly.getLatLngs().length===f('T7').pts.length]})()")
    assert r[0] == ['T7', 'T7.1'] and abs(r[1] - uk) < .5 and r[2] < 1 and r[3] == 'T7' and r[4], r
    await slika('kraj')
    # Dugme Uredi na vlaci na karti vodi u isti podtab; ponovno pokretanje čuva stanje
    # i ostavlja kartu na istom mjestu i zumu
    pogled = "()=>{const c=map.getCenter();return [map.getZoom(),+c.lat.toFixed(5),+c.lng.toFixed(5)]}"
    await ev("()=>{vlakeStudioClose();switchTab('karta');map.setView([44.9012,16.0006],16,{animate:false})}"); await page.wait_for_timeout(300); p0 = await ev(pogled)
    await ev("()=>{_vpIdx=vlake.findIndex(v=>v.nm==='T7');vpEdit()}"); await page.wait_for_timeout(500); assert await ev(pogled) == p0, (p0, await ev(pogled))
    assert await ev("_vsdOn&&_vsdTab==='uredi'&&vlake[_vsdSel].nm==='T7'")
    await ev("()=>vlakeStudioClose()"); await page.wait_for_timeout(2700)
    q = await ev("_OL.loadQueue().filter(o=>o.type==='upsert_vlaka'&&o.payload.projekt_id==='P').map(o=>[o.payload.nm,o.payload.id]).sort()"); assert q == [['T7', 'a1'], ['T7.1', 'a2']], q
    await ev("async()=>{_saveLocalVlake();vlake.slice().forEach(_removeVlakaMapLayers);vlake.length=0;await sbLoadVlake()}")
    assert await ev("vlake.filter(v=>v.projektId==='P').map(v=>v.nm).sort()") == ['T7', 'T7.1']
    # Brisanje cijele vlake: vidljivo dugme, isti prozor i ista potvrda kao u tabu Vlake; krak ostaje
    await ev("()=>{switchTab('karta');_vpIdx=vlake.findIndex(v=>v.nm==='T7');vpEdit()}"); await page.wait_for_timeout(400)
    brisi = page.locator('#vsd-panel .vsu-kraj').get_by_role('button', name='Obriši vlaku'); assert await brisi.is_visible(); await slika('brisanje-dugme')
    assert await page.evaluate("[...document.querySelectorAll('#vsd-panel .vsu-kraj .vsd-b')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.getBoundingClientRect().height<=46)")
    r = await page.evaluate("(()=>{const p=document.getElementById('vsd-panel');p.scrollTop=0;const a=p.getBoundingClientRect();return [...p.querySelectorAll('.vsu-kraj .vsd-b')].every(b=>{const q=b.getBoundingClientRect();return q.bottom<=a.bottom+1&&document.elementFromPoint(q.x+q.width/2,q.y+q.height/2)===b})})()"); assert r, 'donji red nije vidljiv bez skrolanja'
    await brisi.click(); await page.wait_for_timeout(250); await slika('brisanje')
    assert 'Krakovi ostaju: T7.1' in await page.inner_text('#del-modal-warn') and await page.is_disabled('#del-confirm-btn')
    await page.keyboard.press('Escape'); assert await ev("_vsdOn&&vlake.some(v=>v.nm==='T7')") and not await page.is_visible('#del-modal')   # odustajanje ne mijenja ništa
    await brisi.click(); await page.fill('#del-modal-input', 'T7'); await page.click('#del-confirm-btn'); await page.wait_for_timeout(250)
    assert await ev("[vlake.filter(v=>v.projektId==='P').map(v=>v.nm).join(),_vsdOn,_vsdSel,_vsdTab].join('|')") == 'T7.1|true||uredi'
    assert await ev("_OL.loadQueue().filter(o=>o.type==='delete_vlaka').map(o=>o.payload.id)") == ['a1'] and await page.locator('#vsd-panel .vsd-li').count() == 1 and await page.locator('.vsd-h').count() == 0
    await page.locator('#vsd-panel .vsd-li').first.click(); await brisi.click(); await page.fill('#del-modal-input', 'T7.1'); await page.keyboard.press('Enter'); await page.wait_for_timeout(250)
    assert await ev("vlake.filter(v=>v.projektId==='P').length") == 0; await slika('obrisano')
    assert not err, err
    await b.close()


async def main():
    async with async_playwright() as p:
        await asyncio.gather(jedan(p, 360, 740, 'day'), jedan(p, 390, 844, 'night'), jedan(p, 1366, 768, 'night'))
    print('OK podtab Uredi: telefon i desktop, dijeljenje, spajanje, precrtavanje, uvoz se vidi u spisku')

if __name__ == '__main__':
    asyncio.run(main())
