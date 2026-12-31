"""Postavke (v7.2.1): svaki prekidač stvarno mijenja ponašanje, ekran staje na telefon, veći tekst ne odsijeca."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x')
SNIMI = os.environ.get('SNIMI')
MJERE = """()=>{const o=[],B=document.querySelector('#post-bg .pst-sh').getBoundingClientRect(),t=document.querySelector('#post-bg .pst-t');if(t.scrollWidth>t.clientWidth+1)o.push('hskrol');
 document.querySelectorAll('#post-bg button').forEach(b=>{const r=b.getBoundingClientRect();if(r.height<41.5||r.left<B.left-1||r.right>B.right+1||b.scrollWidth>b.clientWidth+1)o.push([b.textContent.slice(0,30),r.height,b.scrollWidth-b.clientWidth])});return o}"""


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = g.evaluate
        await ev("()=>{window.T=[];showToast=t=>T.push(t);window.AndroidNotif={show:(a,b)=>T.push('N:'+a)};window.E=[];window.AndroidDevice={status:()=>JSON.stringify({mreza:window.MR||'mobilna'}),ekranUpaljen:x=>E.push(x)};navigator.vibrate=()=>true}")
        # Meni: jedna stavka umjesto četiri, pretraga po starim nazivima je nalazi
        await g.click('#menu-btn'); await g.wait_for_timeout(400)
        for rijec in ('koordinatni', 'razmjera', 'debljina', 'baterija', 'wifi'):
            await g.fill('#menu-trazi', rijec); assert await g.locator('#menu-postavke').is_visible(), rijec
        await g.fill('#menu-trazi', ''); await g.click('#menu-postavke')
        for w in (320, 360, 412):
            await g.set_viewport_size({'width': w, 'height': 740})
            for tema in ('dark', 'day'):
                await ev("t=>document.documentElement.dataset.fieldTheme=t", tema)
                for t in ('izgled', 'rad', 'podaci'):
                    await g.click(f'#post-bg [data-t={t}]'); await g.wait_for_timeout(120)
                    x = await ev(MJERE); assert not x, (w, tema, t, x)
                    if SNIMI and w == 360: await g.screenshot(path=f'{SNIMI}/post-{tema}-{t}.png')
        await ev("document.documentElement.dataset.fieldTheme='dark'"); await g.set_viewport_size({'width': 360, 'height': 740})
        klik = lambda s: g.click('#post-bg ' + s)
        # ekran
        await klik('[data-t=rad]'); await klik('[data-k=ekran]')
        assert await ev("[E.at(-1),Postavke.v('ekran')].join()") == 'false,false'
        # zvuk: radi samo kad je uključen, i zove se kad snimanje stvarno stane
        assert await ev("Postavke.ton()") is True
        await ev("()=>{window.B=0;const t=Postavke.ton;Postavke.ton=()=>{B++;return t()};recOn=true;recPaused=false;_vlSig=null;_recUpis.stanje='';_recUpisPostavi('van');_recUpisPostavi('');_recUpisPostavi('miruje');recOn=false}")
        assert await ev("B") == 1, 'jedan ton za NE SNIMA, nijedan dok korisnik stoji'
        await klik('[data-k=zvuk]'); assert await ev("Postavke.ton()") is False
        # šumski mod ide kroz postojeći prekidač
        await klik('[data-k=_suma]'); assert await ev("[_forestMode,document.querySelector('#post-bg [data-k=_suma]').ariaChecked].join()") == 'false,false'
        # obavještenja
        await klik('[data-k=obPosta]'); await ev("()=>{T.length=0;_primljeniObavijesti([{od:'x',odIme:'K',naziv:'✉ a',poruka:'zdravo',id:'1'}])}")
        assert await ev("T.length") == 0 and await g.locator('#por-pop-box').count() == 0
        # podsjetnik: samo kad nešto čeka, jednom dnevno, u svom terminu i ne dok se snima
        r = await ev("""()=>{const o=[],d=(h,m,dan=5)=>new Date(2026,5,dan,h,m);let n=3,snima=false;window._serverNaCekanju=()=>({stavki:n});window._anyRecOn=()=>snima;localStorage.removeItem('tvlake_podsjetnik_dan');
          o.push(Postavke.podsjeti(d(15,20)));n=0;o.push(Postavke.podsjeti(d(15,31)));n=3;snima=true;o.push(Postavke.podsjeti(d(15,32)));snima=false;o.push(Postavke.podsjeti(d(15,33)));o.push(Postavke.podsjeti(d(16,0)));o.push(Postavke.podsjeti(d(23,0,6)));o.push(Postavke.podsjeti(d(15,30,6)));
          Postavke.postavi('podsjetnik','');o.push(Postavke.podsjeti(d(15,30,7)));return o}""")
        assert r == [False, False, False, True, False, False, True, False], r
        # dnevni mod po suncu; dodir u Meniju vraća na ručno
        r = await ev("""()=>{const t=()=>document.documentElement.dataset.fieldTheme,o=[];Postavke.postavi('tema','auto');Postavke.temaPoSuncu(new Date(2026,5,5,12));o.push(t());Postavke.temaPoSuncu(new Date(2026,5,5,23));o.push(t(),Postavke.v('tema'));toggleFieldTheme();o.push(t(),Postavke.v('tema'));toggleFieldTheme();return o}""")
        assert r == ['day', 'dark', 'auto', 'day', 'rucno'], r
        # veliko preuzimanje: zadano ne pita (v7.2.7), uključeno pita samo na mobilnoj mreži
        r = await ev("""async()=>{const o=[];let n=0;const s=_dlgConfirm;_dlgConfirm=async()=>{n++;return false};if(Postavke.v('wifi')||!await Postavke.smijePreuzeti('X')||n)return 'zadano mora biti isključeno';Postavke.postavi('wifi',true);o.push(await Postavke.smijePreuzeti('X'));MR='wifi';o.push(await Postavke.smijePreuzeti('X'));MR='mobilna';Postavke.postavi('wifi',false);o.push(await Postavke.smijePreuzeti('X'),n);Postavke.postavi('wifi',true);
          let az=0;window.AndroidUpdate={checkAndInstall:()=>az++};_dlgConfirm=s;return o}""")
        assert r == [False, True, True, 1], r
        # manja slika pri slanju
        r = await ev("""async()=>{const c=document.createElement('canvas');c.width=900;c.height=675;const x=c.getContext('2d');for(let i=0;i<900;i+=9){x.fillStyle=`hsl(${i},80%,50%)`;x.fillRect(i,0,9,675)}const f={ts:7,la:44.9,lo:16.2,full:c.toDataURL('image/jpeg',.9),thumb:'data:,'};_locFotos.push(f);
          const sir=async()=>{let k;const s=podaciPosalji;podaciPosalji=async(a,b,kml)=>{k=kml};await _fotoPosalji(7);podaciPosalji=s;const i=new Image();i.src=k.match(/data:image\\/jpeg;base64,[A-Za-z0-9+/=]+/)[0];await i.decode();return i.width};
          const o=[await sir()];Postavke.postavi('maleSlike',true);o.push(await sir());_locFotos.pop();return o}""")
        assert r == [900, 600], r
        # veličina teksta: ništa ne izlazi iz širine ekrana ni u jednom tabu
        for t in ('normalna', 'veca', 'najveca'):
            await ev("t=>Postavke.postavi('tekst',t)", t); await ev("Postavke.zatvori()")
            for tab in ('projekat', 'vlake', 'doznaka', 'tragovi', 'teren'):
                await ev("t=>switchTab(t)", tab); await g.wait_for_timeout(120)
                x = await ev("()=>{const p=[...document.querySelectorAll('#main>*')].find(e=>e.id!=='map'&&e.getBoundingClientRect().height>200);if(!p)return null;const r=p.getBoundingClientRect();return {id:p.id,van:Math.round(r.right-innerWidth),h:p.scrollWidth-p.clientWidth,dno:Math.round(r.bottom-document.getElementById('main').getBoundingClientRect().bottom)}}")
                assert x and x['van'] <= 1 and x['h'] <= 1 and x['dno'] <= 1, (t, tab, x)
            await ev("switchTab('karta')"); await ev("toggleMenuDropdown()"); await g.wait_for_timeout(250)
            x = await ev("()=>[...document.querySelectorAll('#menu-dropdown .mdrop-item')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)"); assert not x, (t, x)
            if SNIMI: await g.screenshot(path=f'{SNIMI}/tekst-{t}.png')
            await ev("closeMenuDropdown()")
        await ev("Postavke.postavi('tekst','normalna')")
        # rukavice: dugmad veća, donja traka i dalje na ekranu
        D = "(()=>{const h=s=>document.querySelector(s).getBoundingClientRect();return [h('#layer-switch-btn').width,h('#ab-loc').height,h('#action-bar').bottom-innerHeight,innerWidth-h('#layer-switch-btn').right]})()"
        a = await ev(D); await ev("Postavke.postavi('rukavice',true)"); await g.wait_for_timeout(200); c = await ev(D)
        assert c[0] > a[0] * 1.15 and c[1] >= 57 and c[2] <= 0 and c[3] >= 0, (a, c)
        if SNIMI: await g.screenshot(path=f'{SNIMI}/rukavice.png')
        # podloga pri pokretanju prije nego se karta napravi
        await ev("()=>{Postavke.postavi('podloga','🛰 Satelit');localStorage.setItem('tvlake_last_map',JSON.stringify({type:'tl',key:'⛰ Topo'}))}")
        await g.reload(); await g.wait_for_function("typeof map!=='undefined'&&typeof Postavke!=='undefined'&&document.readyState==='complete'"); await g.wait_for_timeout(600)
        assert await ev("map.hasLayer(TL['🛰 Satelit'])&&!map.hasLayer(TL['⛰ Topo'])")
        assert await ev("document.documentElement.hasAttribute('data-rukavice')"), 'postavka važi i poslije pokretanja'
        # vrati zadano: postavke da, terenski podaci ne
        await ev("()=>{localStorage.setItem('tvlake_proba','1');Postavke.otvori('podaci')}"); await klik('[data-a=zadano]')
        await g.locator('#dlg-sheet button', has_text='Vrati zadano').click(); await g.wait_for_timeout(400)
        assert await ev("[Postavke.v('podloga'),Postavke.v('ekran'),Postavke.v('rukavice'),_koordSis(),localStorage.getItem('tvlake_postavke_v1'),localStorage.getItem('tvlake_proba')].join()") == 'zadnja,true,false,z6,,1'
        await g.keyboard.press('Escape'); assert await g.locator('#post-bg').count() == 0
        assert not err, err
        await b.close()
    print('postavke OK')

asyncio.run(main())
