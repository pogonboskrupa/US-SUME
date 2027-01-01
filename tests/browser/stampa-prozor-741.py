"""v7.4.1: štampa bira šta ide na list (samo aktivni projekat, prazna karta); Poravnaj ima prozor kroz papir;
dugme „Ref." ostaje i kad je papir sklonjen."""
import asyncio, base64, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
H = Path(__file__).parent
U = runpy.run_path(str(H / 'ui-editor.py'), run_name='x'); R = runpy.run_path(str(H / 'ref-karta-725.py'), run_name='x')
S = runpy.run_path(str(H / 'stampa-oznake-685.py'), run_name='x'); SNIMI = os.environ.get('SNIMI')

async def stampa(b, g, err):
    ev = g.evaluate; await g.set_viewport_size({'width': 360, 'height': 760})
    await ev(S['SEED']); await ev("()=>{_projekti.push({id:'Q',gj:'GOMILA',odjel:'82',korisnik_id:sbUser.id,clanovi:[]});vlake.push({nm:'T99',br:99,kr:0,projektId:'Q',sbId:'T99',korisnikId:sbUser.id,pts:[{la:44.902,lo:16.003},{la:44.903,lo:16.004}],color:'#000',poly:L.polyline([[44.902,16.003],[44.903,16.004]],{pane:'vlakeLines'}).addTo(map)})}")
    ima = lambda: ev("()=>vlake.filter(v=>map.hasLayer(v.poly)).map(v=>v.nm)")
    await ev('showPrintModal()'); await g.wait_for_timeout(700)
    assert 'T99' in await ima() and await ev("_stp.sta") == 'sve'
    await g.select_option('#stk-sta', 'aktivni'); await g.wait_for_timeout(500)
    n = await ima(); assert 'T99' not in n and len(n) == 25, n
    assert await ev("()=>{const o=vlake[0].poly.options;return o.weight===1.5&&o.color==='#b3006b'}"), 'stil štampe ostaje'
    if SNIMI: await g.screenshot(path=f'{SNIMI}/741-aktivni.png')
    await g.set_viewport_size({'width': 320, 'height': 700}); await g.add_style_tag(content="#stampa-kontrole *{font-family:'DejaVu Sans'!important}"); await g.wait_for_timeout(400)
    v = await ev("()=>{const k=document.getElementById('stampa-kontrole');return [...k.querySelectorAll('.stk-head>*')].filter(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth+1||r.left<-1}).length}"); assert v == 0, 'zaglavlje prelazi rub'
    if SNIMI: await g.screenshot(path=f'{SNIMI}/741-320.png')
    await g.set_viewport_size({'width': 360, 'height': 760}); await g.wait_for_timeout(400)
    await g.select_option('#stk-sta', 'prazno'); await g.wait_for_timeout(500)
    v = await ev("()=>[...document.querySelectorAll('#map .leaflet-map-pane>.leaflet-pane')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.className)")
    assert len(v) == 1 and 'leaflet-tile-pane' in v[0], v
    assert await ev("getComputedStyle(document.getElementById('print-legend')).display") == 'none'
    assert 'broj nije stao' not in await g.inner_text('#stk-stanje')
    if SNIMI: await g.screenshot(path=f'{SNIMI}/741-prazna.png')
    await ev('stampaZatvori()'); await g.wait_for_timeout(500)
    assert 'T99' in await ima() and await ev("!document.body.classList.contains('stampa-prazno')&&_stpSamo===null")

async def referentna(b, g, err):
    ev = g.evaluate; await g.set_viewport_size({'width': 360, 'height': 760})
    SEED = """(r)=>{window.T=[];showToast=t=>T.push(t);_netKvalitet=()=>'nema';_dlgConfirm=async()=>true;_dlgPrompt=async(q,d)=>d;
      _projekti.splice(0,_projekti.length,{id:'P1',odjel:'81',gj:'Gomila',korisnik_id:sbUser.id});_aktivniProjektId='P1';window.RING=r;_projGranica=()=>window.RING;map.setView([44.898,16.206],15,{animate:false})}"""
    await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'"); await g.wait_for_timeout(800); await ev(SEED, R['RING'])
    await ev('switchTab("karta");openRefKartaPanel()')
    png = base64.b64decode((await ev(R['PAPIR'], [R['RING'], R['VLAKA']])).split(',')[1])
    await g.set_input_files('#refkarta-file', {'name': 'papir.png', 'mimeType': 'image/png', 'buffer': png})
    await g.wait_for_selector('#rk-izrez'); await g.get_by_role('button', name='Cijela slika').click()
    await g.wait_for_function("RefKarta.mod()==='por'"); await g.wait_for_timeout(500)
    # alfa piksela platna na mjestu ekrana
    ALFA = "([x,y])=>{const c=document.querySelector('canvas.rk-slika'),r=c.getBoundingClientRect();return c.getContext('2d').getImageData((x-r.left)*c.width/r.width,(y-r.top)*c.height/r.height,1,1).data[3]}"
    SRED = "()=>{const r=map.getContainer().getBoundingClientRect(),b=document.querySelector('canvas.rk-slika').getBoundingClientRect();return [(Math.max(r.left,b.left)+Math.min(r.right,b.right))/2,(Math.max(r.top,b.top)+Math.min(r.bottom,b.bottom)-200)/2]}"
    x, y = await ev(SRED); assert await ev(ALFA, [x, y]) > 200
    await g.click('#rk-prozor'); assert 'Zaokruži' in await g.inner_text('#rk-hint')
    pogled = await ev('[map.getCenter().lat,map.getCenter().lng]')
    import math
    await g.mouse.move(x + 60, y); await g.mouse.down()
    for i in range(1, 25): await g.mouse.move(x + 60 * math.cos(i / 24 * 6.283), y + 60 * math.sin(i / 24 * 6.283)); await g.wait_for_timeout(20)
    await g.mouse.up(); await g.wait_for_timeout(400)
    assert await ev('[map.getCenter().lat,map.getCenter().lng]') == pogled, 'crtanje prozora ne pomjera kartu'
    assert await ev(ALFA, [x, y]) == 0 and await ev(ALFA, [x + 95, y]) > 200, 'unutra karta, vani papir'
    assert 'U prozoru je karta' in await g.inner_text('#rk-hint') and await g.inner_text('#rk-prozor') == '✕ Prozor'
    assert await ev('RefKarta.aktivna().tacke.length') == 0, 'prozor nije tačka'
    # papir klizi, prozor stoji na terenu
    await g.click('[data-al=papir]'); await g.mouse.move(x + 100, y + 20); await g.mouse.down(); await g.mouse.move(x + 130, y + 40, steps=5); await g.mouse.up(); await g.wait_for_timeout(400)
    assert await ev(ALFA, [x + 20, y + 30]) == 0, 'prozor stoji na terenu i kad papir klizne'
    if SNIMI: await g.screenshot(path=f'{SNIMI}/741-prozor.png')
    await g.click('#rk-prozor'); await g.wait_for_timeout(400); assert await ev(ALFA, [x + 20, y + 30]) > 200 and await g.inner_text('#rk-prozor') == '◯ Prozor'
    # prozor ne ostaje poslije Gotovo
    await g.click('#rk-prozor'); await g.mouse.move(x - 40, y - 40); await g.mouse.down()
    for q in ((x + 40, y - 40), (x + 40, y + 40), (x - 40, y + 40), (x - 40, y - 40)): await g.mouse.move(*q, steps=3); await g.wait_for_timeout(30)
    await g.mouse.up(); await g.wait_for_timeout(300); await g.click('#rk-gotovo'); await g.wait_for_timeout(500); await ev('closeRefKartaPanel()'); await g.wait_for_timeout(300)
    assert await ev(ALFA, [x + 20, y + 30]) > 0
    # Dugme „Ref.“: X skine papir, dugme ostaje i vraća ga
    assert await g.is_visible('#refkarta-quick'); await g.click('#rq-x'); await g.wait_for_timeout(500)
    assert await ev("!document.querySelector('canvas.rk-slika')") and await g.is_visible('#refkarta-quick') and not await g.is_visible('#rq-x')
    assert 'Prikaži' in await g.inner_text('#rq-tx')
    if SNIMI: await g.screenshot(path=f'{SNIMI}/741-dugme.png')
    await g.reload(); await g.wait_for_function("typeof RefKarta!=='undefined'&&document.readyState==='complete'"); await g.wait_for_selector('#refkarta-quick', state='visible', timeout=15000)
    await g.click('#refkarta-quick'); await g.wait_for_selector('canvas.rk-slika'); await g.wait_for_timeout(400)
    assert await g.is_visible('#rq-x') and 'Sakrij' in await g.inner_text('#rq-tx')

async def main():
    async with async_playwright() as p:
        for f in (stampa, referentna):
            b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Bosanska Krupa'})
            await f(b, g, err); assert not err, err; await b.close()
    print('OK štampa i prozor referentne karte')
asyncio.run(main())
