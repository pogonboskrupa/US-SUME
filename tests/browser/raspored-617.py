"""Raspored prozora: dugmad ne smiju biti pokrivena, van ekrana ni odsječena (v6.1.7).
Stvarni index.html i stvarni tokovi, uska i obična širina."""
import asyncio, importlib.util, os
from pathlib import Path
R = Path(__file__).resolve().parents[2]
sp = importlib.util.spec_from_file_location('uie', R / 'tests/browser/ui-editor.py')
u = importlib.util.module_from_spec(sp); sp.loader.exec_module(u)
SNIMI = os.environ.get('SNIMI')

NEDOSTUPNO = """(sel)=>{const o=[];for(const s of sel)for(const e of document.querySelectorAll(s)){
  if(!e.offsetWidth)continue;
  for(const b of (e.matches('button,input')?[e]:e.querySelectorAll('button,input,select,textarea'))){
    if(b.checkVisibility&&!b.checkVisibility({visibilityProperty:true}))continue;
    b.scrollIntoView({block:'nearest'});const q=b.getBoundingClientRect();if(!q.width||!q.height)continue;
    const n=(b.id||b.getAttribute('aria-label')||b.textContent.trim().slice(0,24));
    if(q.left<-1||q.right>innerWidth+1){o.push(n+' van sirine');continue}
    const t=document.elementFromPoint(q.x+q.width/2,q.y+q.height/2);
    if(!t||!(t===b||b.contains(t)||t.contains(b)))o.push(n+' ispod '+(t?(t.id||t.className):'ruba ekrana'))}}
  return o}"""
VLAKA = """vlake.length=0;const v={nm:'T1',br:'1',kr:'',color:'#f97316',pts:[{la:44.9,lo:16,al:300},{la:44.901,lo:16.001,al:310}]};
  v.poly=L.polyline(v.pts.map(q=>[q.la,q.lo])).addTo(map);vlake.push(v);"""
LEGENDA = """if(!document.getElementById('tem-legend')){const l=document.createElement('div');l.id='tem-legend';l.className='tem-leg';l.style.width='200px';
  l.innerHTML='<div class="tem-leg-hd"><span>Bukva</span></div>'+'<div class="tem-leg-row"><i></i><span>50 – 59,9 kandidat</span></div>'.repeat(9);document.getElementById('map').appendChild(l)}"""
MENI = "switchTab('karta');toggleMenuDropdown({stopPropagation(){},preventDefault(){}});switchTab('%s');closeMenuDropdown();"
SLIKA = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"

async def main():
    greske = []
    async with u.async_playwright() as p:
        for w, h in ((360, 740), (320, 568)):
            b, pg, er = await u.pokreni(p, {'sumarija': 'Bosanska Krupa'})
            await pg.set_viewport_size({'width': w, 'height': h})
            async def st(n, js, sel, min_broj=1):
                await pg.evaluate('async()=>{' + js + '}'); await pg.wait_for_timeout(420)
                broj = await pg.evaluate("s=>s.reduce((a,x)=>a+[...document.querySelectorAll(x)].filter(e=>e.offsetWidth).length,0)", sel)
                if broj < min_broj: greske.append(f'{w} {n}: prozor nije otvoren')
                r = await pg.evaluate(NEDOSTUPNO, sel)
                if r: greske.append(f'{w} {n}: {r}')
                if SNIMI: await pg.screenshot(path=f'{SNIMI}/{w}-{n}.png')
            await st('foto-opis', f"_locFotos.push({{ts:1,la:44.9,lo:16,thumb:'{SLIKA}',odjel:'105',gj:'Risovac Krupa'}});_fotoOpisPitaj(1,'')", ['#fop-bg'], 1)
            if not await pg.evaluate("!!document.getElementById('fop-gj')"): greske.append('nema polja Gosp. jedinica')
            await st('vlaka-izbor', "document.getElementById('fop-bg').remove();" + VLAKA + "_openVlakaPicker('rec')", ['#vlaka-picker'])
            await st('doz-tip', "_closeVlakaPicker();dozShowTypePicker()", ['#doz-type-picker'])
            await st('doz-snima', "dozHideTypePicker();_dozGpsOn=true;_dozGpsPts=[[44.9,16],[44.901,16]];_updFabVisibility();_recBarSync()", ['#rec-bar'])
            await st('snima-vlaku', "_dozGpsOn=false;_dozGpsPts=[];" + LEGENDA + "actI=0;recOn=true;_updFabVisibility();_recBarSync();document.getElementById('rec-banner').classList.add('show');_abVisinaSync()", ['#rec-banner', '#action-bar', '#map-ctrl-bar'])
            await st('popup', """recOn=false;document.getElementById('rec-banner').classList.remove('show');_updFabVisibility();_abVisinaSync();_recBarSync();
              L.popup({maxWidth:300,minWidth:260}).setLatLng(map.getCenter()).setContent('<div id="pp" style="height:330px;display:flex;flex-direction:column;justify-content:space-between"><button>A</button><button>B</button><button>C</button><button>D</button></div>').openOn(map)""", ['#pp'])
            await st('popup-zatvoren', "map.closePopup()", ['#map-ctrl-bar'])
            ost = await pg.evaluate("document.querySelectorAll('.pod-popupom').length")
            if ost: greske.append(f'{w}: kontrole ostale skrivene poslije popupa')
            # Aktivan projekat: zaglavlje ima dugme desno gore (tu ga je X prekrivao, v6.2.1).
            await pg.evaluate("()=>{_projekti=[{id:'PX',gj:'Risovac Krupa',odjel:'78',povrsina_ha:69,korisnik_id:sbUser.id,clanovi:[]}];_aktivniProjektId='PX'}")
            for t in ('projekat', 'vlake', 'doznaka', 'tragovi', 'teren'):
                await pg.evaluate('()=>{' + MENI % t + '}'); await pg.wait_for_timeout(420)
                x = await pg.evaluate("""()=>{const x=document.getElementById('tb-x').getBoundingClientRect();if(!x.width)return ['X se ne vidi'];
                  return [...document.querySelectorAll('#main button,#main input,#main select')].filter(e=>e.id!=='tb-x'&&(!e.checkVisibility||e.checkVisibility())).filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.left<x.right&&r.right>x.left&&r.top<x.bottom&&r.bottom>x.top}).map(e=>e.id||e.textContent.trim())}""")
                if x: greske.append(f'{w} meni-{t}: X prekriva {x}')
                if SNIMI: await pg.screenshot(path=f'{SNIMI}/{w}-meni-{t}.png')
            if er: greske.append(f'{w} JS {er}')
            await b.close()
        # Desktop (miš, ≥1000 px): uspravna navigacija, dok na sredini, jednaki paneli, dijalozi na sredini.
        b, pg, er = await u.pokreni(p, {'sumarija': 'Bosanska Krupa'})
        await pg.set_viewport_size({'width': 1440, 'height': 900}); await pg.wait_for_timeout(400)
        K = "s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)}"
        t = await pg.evaluate(K, '#tab-bar'); m = await pg.evaluate(K, '#main'); d = await pg.evaluate(K, '#action-bar')
        if t[2] > 110 or t[3] < 890: greske.append(f'desktop: navigacija nije uspravna {t}')
        if m[0] != t[2]: greske.append(f'desktop: karta ne pocinje uz navigaciju {m}')
        if d[2] - d[0] > 620 or abs((d[0] + d[2]) / 2 - (m[0] + m[2]) / 2) > 3: greske.append(f'desktop: donji alati nisu na sredini {d}')
        r = await pg.evaluate(NEDOSTUPNO, ['#tab-bar', '#action-bar', '#map-ctrl-bar'])
        if r: greske.append(f'desktop karta: {r}')
        for tab, el in (('vlake', '#panel'), ('doznaka', '#doznaka-panel'), ('tragovi', '#tragovi-panel'), ('projekat', '#proj-panel')):
            await pg.evaluate('()=>{' + MENI % tab + '}'); await pg.wait_for_timeout(300)
            q = await pg.evaluate(K, el)
            if q[0] != t[2] or q[2] - q[0] != 430: greske.append(f'desktop {tab}: sirina/polozaj {q}')
        await pg.evaluate("()=>{switchTab('karta');_openVlakaPicker('rec')}"); await pg.wait_for_timeout(450)
        q = await pg.evaluate(K, '#vlaka-picker')
        if q[1] < 40 or q[3] > 860 or q[2] - q[0] > 600: greske.append(f'desktop: Snimi vlaku nije dijalog {q}')
        r = await pg.evaluate(NEDOSTUPNO, ['#vlaka-picker'])
        if r: greske.append(f'desktop Snimi vlaku: {r}')
        await pg.evaluate("()=>{_closeVlakaPicker();const x=document.createElement('div');x.id='vsd-panel';x.textContent='x';document.body.appendChild(x)}")
        if (await pg.evaluate(K, '#vsd-panel'))[0] < t[2]: greske.append('desktop: Studio vlaka prekriva navigaciju')
        if er: greske.append(f'desktop JS {er}')
        await b.close()
        # Dodirni uredjaj i kad je sirok (tablet) zadrzava raspored telefona.
        css = (R / 'index.html').read_text(encoding='utf8')
        if 'href="static/css/desktop.css" media="(min-width:1000px) and (hover:hover) and (pointer:fine)"' not in css: greske.append('desktop.css nema uslov za mis')
    if greske: raise SystemExit('PAO:\n' + '\n'.join(greske))
    print('PASS raspored prozora: nista pokriveno, odsjeceno ni van ekrana (320/360), desktop raspored 1440')
asyncio.run(main())
