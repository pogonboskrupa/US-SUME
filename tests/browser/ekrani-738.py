"""Svi ekrani: svaki se otvori i pritisne mu se svako dugme, za tri uloge, na telefonu i računaru.
Pada na JS grešku, odbijeno obećanje, NaN/undefined/null u tekstu i natpis ili dugme preko ruba."""
import asyncio, runpy, sys
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='u')
PROF = {'projektant': {'is_admin': False, 'sumarija': 'Krupa'}, 'terenski': {'is_admin': False, 'sumarija': 'ŠPD US ŠUME'}, 'admin': {'is_admin': True, 'sumarija': 'Krupa'}}
SEED = """()=>{const me=sbUser.id;_projekti=[{id:'P',odjel:'105',gj:'Risovac Krupa',povrsina:42.5,datum:'2026-10-02',korisnik_id:me,sumarija:'Krupa',clanovi:[{korisnik_id:me}]}];_aktivniProjektId='P';_OL.save(_OL.PROJEKTI,_projekti);
const mk=(nm,br,kr,n,x,y,s,g,ac,lager,o={})=>Object.assign({nm,br,kr,lager,projekt_id:'P',korisnik_id:me,pts:Array.from({length:n},(_,i)=>({la:44.9+y+i*.00008*Math.cos(s)+Math.sin(i/9)*.00006,lo:16+x+i*.00011*Math.sin(s),al:420+i*9*g/100+(i>n*.6?(i-n*.6)*6*g/100:0),ac}))},o);
_applyVlakeRows([mk('T1',1,0,62,0,0,.5,14,5,'L1'),mk('T1.1',1,1,24,.002,.0016,2,26,6,'',{strana:'L'}),mk('T1.2',1,2,18,.0028,.0024,-.8,9,5,'',{strana:'D'}),mk('T2',2,0,48,.005,0,.2,18,17,''),mk('T2.1',2,1,20,.0052,.002,1.6,12,8,'',{strana:'L'}),mk('T3',3,0,71,.008,.001,-.1,31,6,'L3'),mk('T4',4,0,35,.01,0,.7,7,4,'')]);
ProjectTerrain.dataFor=()=>({ring:[[44.899,15.998],[44.906,15.998],[44.907,16.013],[44.899,16.013]]});switchTab('vlake');rndList()}"""
DOPUNA = """()=>{const n=Date.now();_tragRegAdd(Array.from({length:60},(_,i)=>[44.9+i*1e-4,16+i*1e-4,400+i,n-6e5+i*5000,5]));_createTacka(44.901,16.001,'Izvor');
 lastP={la:44.9,lo:16,ac:6,al:400};_lastGpsFixTime=Date.now()-4e6;window.open=()=>null;window.print=()=>{};HTMLInputElement.prototype.click=function(){if(this.type!=='file')HTMLElement.prototype.click.call(this)};
 window.__e=[];addEventListener('unhandledrejection',e=>__e.push('ODBIJENO '+(e.reason?.stack||e.reason)));addEventListener('error',e=>__e.push('GREŠKA '+(e.error?.stack||e.message)));}"""
DUGMAD = """()=>[...document.querySelectorAll('button,[onclick],summary,input[type=checkbox],select')].filter(e=>{const r=e.getBoundingClientRect();return e.offsetParent&&r.width>2&&!/Odjav|Logout|Ažuriraj|APK/i.test(e.textContent+(e.getAttribute('onclick')||''))}).map(e=>{e.dataset.fz=e.dataset.fz||(window.__k=(window.__k||0)+1);return [e.dataset.fz,(e.id?'#'+e.id+' ':'')+(e.getAttribute('onclick')||e.getAttribute('aria-label')||e.textContent.trim()).slice(0,70)]})"""
# Dugme koje je prethodni dodir ponovo iscrtao traži se po opisu; vraća false kad ga više nema (tada nije pritisnuto).
OPIS = "(e=>(e.id?'#'+e.id+' ':'')+(e.getAttribute('onclick')||e.getAttribute('aria-label')||e.textContent.trim()).slice(0,70))"
KLIK = """([k,op])=>{const ime=""" + OPIS + """;let e=document.querySelector('[data-fz="'+k+'"]');if(!e||!e.offsetParent)e=[...document.querySelectorAll('button,[onclick],summary,input[type=checkbox],select')].find(x=>x.offsetParent&&ime(x)===op);if(!e)return false;if(e.tagName==='SELECT'){if(e.options.length>1){e.selectedIndex=(e.selectedIndex+1)%e.options.length;e.dispatchEvent(new Event('change',{bubbles:true}))}}else e.click();return true}"""
TEKST = r"""()=>{const o=[],W=innerWidth,w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const e=n.parentElement;if(!e||/SCRIPT|STYLE|OPTION/.test(e.tagName)||!e.offsetParent)continue;const t=n.textContent.trim();if(!t)continue;
 if(/\bNaN\b|\bundefined\b|\bnull\b|\[object |Infinity|Invalid Date/.test(t)&&!e.closest('#debug-panel'))o.push('TEKST '+t.slice(0,80));
 const b=e.closest('button,[role=tab]'),s=getComputedStyle(e);if(b&&t.length>1&&s.textOverflow!=='ellipsis'&&s.position!=='absolute'){const g=document.createRange();g.selectNodeContents(n);const r=g.getBoundingClientRect(),q=b.getBoundingClientRect();if(r.width&&q.width&&r.right>q.right+3)o.push('NATPIS preko ruba: '+t.slice(0,40)+' @'+(b.id||b.className)+' '+Math.round(r.right-q.right)+' px')}}
 for(const e of document.querySelectorAll('button,input,select')){if(!e.offsetParent||e.closest('.leaflet-container'))continue;const r=e.getBoundingClientRect();if(!r.width||r.right<=W+2&&r.left>=-2||getComputedStyle(e).visibility==='hidden')continue;let p=e.parentElement;for(;p;p=p.parentElement)if(/auto|scroll/.test(getComputedStyle(p).overflowX)&&p.scrollWidth>p.clientWidth+1)break;if(!p)o.push('VAN EKRANA '+(e.id||e.className||e.textContent.trim().slice(0,30)))}
 return [...new Set(o)]}"""
ZATVORI = """()=>{try{_dlgClose()}catch(e){};document.querySelectorAll('[aria-label^="Zatvori"]').forEach(x=>{if(x.offsetParent)try{x.click()}catch(e){}})}"""


async def obidji(p, uloga, w, h, font=False, tema='night', snima=False):
    b, pg, err = await U['pokreni'](p, PROF[uloga])
    await pg.set_viewport_size({'width': w, 'height': h})
    if font: await pg.add_style_tag(content="*{font-family:'DejaVu Sans'!important}")
    await pg.evaluate("t=>{document.documentElement.dataset.fieldTheme=t}", tema)
    if uloga != 'terenski': await pg.evaluate(SEED)
    await pg.evaluate(DOPUNA)
    if snima: await pg.evaluate("()=>{selI(1);togRec()}")
    tabovi = ['karta', 'vlake', 'projekat', 'doznaka', 'tragovi', 'teren', 'mjtrg'] if uloga != 'terenski' else ['karta', 'tragovi', 'teren', 'mjtrg']
    if uloga == 'admin': tabovi += ['admin', 'debug']
    meni = await pg.evaluate("[...document.querySelectorAll('#menu-dropdown .mdrop-item')].filter(e=>getComputedStyle(e).display!=='none'&&!e.hidden).map(e=>e.getAttribute('onclick')).filter(o=>o&&!/Logout|preuzmiApk|azurirajApl/.test(o))")
    nal, vid = {}, set()
    for akc in ["switchTab('%s')" % t for t in tabovi] + meni:
        nema = set()
        for _ in range(12):   # dok god ima nepritisnutih: dugme često otvori nova
            prije = len(vid)
            await pg.evaluate(ZATVORI)
            await pg.evaluate("a=>{(0,eval)('(function(){var event={stopPropagation(){},preventDefault(){}};'+a+'})')()}", akc)
            await pg.wait_for_timeout(60)
            for _ in range(8):
                novi = [x for x in await pg.evaluate(DUGMAD) if x[1] not in vid and x[1] not in nema]
                if not novi: break
                for k, op in novi:
                    if not await pg.evaluate(KLIK, [k, op]): nema.add(op); continue
                    vid.add(op)
                    await pg.wait_for_timeout(8)
                    for x in await pg.evaluate("()=>__e.splice(0)") + await pg.evaluate(TEKST): nal.setdefault(x[:400], akc + ' → ' + op)
                    if await pg.evaluate("()=>!!document.getElementById('dlg-overlay')?.classList.contains('show')"): await pg.evaluate("()=>{try{_dlgClose()}catch(e){}}")
            if len(vid) == prije: break
            nema.clear()
    await b.close()
    ime = f'{uloga} {w}x{h} {tema}' + (' širok font' if font else '') + (' snima' if snima else '')
    print(ime, '· pritisnuto', len(vid), '· nalaza', len(nal))
    return [ime + ': ' + k.replace('\n', ' | ') + '  [' + v + ']' for k, v in nal.items()] + [ime + ': ' + e for e in err]


async def main():
    async with async_playwright() as p:
        b, pg, err = await U['pokreni'](p, PROF['projektant'])
        # Dodir na „Pregled puta" poslije završenog vođenja
        await pg.evaluate("()=>{Explorer.start({la:44.904,lo:16.001,name:'x'});Explorer.stop();Explorer.overview()}")
        assert not err, err
        await b.close()
        r = []
        # Zadano tri, da CI ne traje predugo; „puno" dodaje računar, drugu temu i rad dok se snima.
        grupe = [[('projektant', 360, 740), ('admin', 320, 640, True, 'day'), ('terenski', 360, 740, True)]]
        if 'puno' in sys.argv: grupe = [[('projektant', 1440, 900), ('admin', 360, 740), ('projektant', 412, 860, False, 'day', True)]]
        for par in grupe: r += sum(await asyncio.gather(*[obidji(p, *a) for a in par]), [])
        assert not r, '\n' + '\n'.join(r)
        print('OK svi ekrani')
if __name__ == "__main__":
    asyncio.run(main())
