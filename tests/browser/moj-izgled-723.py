"""v7.2.3: EDITOR za svakog korisnika (samo njegov izgled, vezan za nalog) i Postavke → Nalog sa PIN-om."""
import asyncio, json, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).parent / 'ui-editor.py'), run_name='x')
SNIMI = os.environ.get('SNIMI')
MJERE = """()=>{const o=[],B=document.querySelector('#post-bg .pst-sh').getBoundingClientRect(),t=document.querySelector('#post-bg .pst-t');if(t.scrollWidth>t.clientWidth+1)o.push('hskrol');
 document.querySelectorAll('#post-bg button,#post-bg em,#post-bg b').forEach(b=>{const r=b.getBoundingClientRect();if((b.tagName==='BUTTON'&&r.height<41.5)||r.left<B.left-1||r.right>B.right+1||b.scrollWidth>b.clientWidth+1&&b.tagName!=='EM')o.push([b.tagName,b.textContent.slice(0,30),r.height,b.scrollWidth-b.clientWidth])});return o}"""
SLOVA = "getComputedStyle(document.querySelector('#tab-bar .tab-btn:not(.active)')).color"
KES = json.dumps({'projektant': {'gornja': {'slova': '#00ff00'}, 'karta': {'slova': '#0000ff'}}})


async def main():
    async with async_playwright() as p:
        b, g, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'ŠUMARIJA BOSANSKA KRUPA', 'radno_mjesto': None}, {'tvlake_ui_izgled_v1': KES}); ev = g.evaluate
        await ev("()=>{window.T=[];showToast=t=>T.push(t);window.RPC=[];window.confirm=()=>true}")
        # EDITOR iz Menija
        await g.click('#menu-btn'); await g.wait_for_timeout(300); await g.locator('#menu-editor-item').scroll_into_view_if_needed(); await g.click('#menu-editor-item')
        assert await g.locator('#uie-bg .uie-moj').inner_text() == 'Moj izgled' and await g.locator('#uie-bg [data-a=profil]').count() == 0
        if SNIMI: await g.wait_for_timeout(300); await g.screenshot(path=f'{SNIMI}/m-editor.png')
        await g.click('#uie-bg [data-a=pod][data-v=vise]'); assert await g.locator('#uie-bg [data-a=kopiraj]').count() == 0
        await g.click('#uie-bg [data-a=tab][data-v=gornja]'); await g.click('#uie-bg [data-a=pod][data-v=boje]')
        await ev("()=>{const i=document.querySelector('#uie-bg input[type=color]');i.value='#ff0000';i.dispatchEvent(new Event('input',{bubbles:true}))}"); await g.wait_for_timeout(700)
        assert await ev(SLOVA) == 'rgb(255, 0, 0)'
        await g.click('#uie-bg [data-a=sacuvaj]'); assert 'Vidiš ga samo ti' in await g.locator('#uie-status').inner_text()
        # na telefonu je samo promijenjeni dio; ostalo prati ono što postavi admin
        assert await ev("(()=>{const o=Object.values(JSON.parse(localStorage.tvlake_ui_moj_v1));return o.length+Object.keys(o[0]).join()})()") == '1gornja'
        await g.click('#uie-bg .uie-x'); await ev("()=>{const s=UiEditor._stanje().sve;s.projektant.karta.slova='#123456';UiEditor.primijeni()}")
        c = await ev("document.getElementById('ui-izgled-css').textContent"); assert '#ff0000' in c and '#123456' in c and '#00ff00' not in c
        # drugi nalog na istom telefonu ga ne dobija; poslije pokretanja važi
        assert await ev("(()=>{const u=sbUser;sbUser={id:'neko-drugi'};UiEditor.primijeni();const c=document.getElementById('ui-izgled-css').textContent;sbUser=u;UiEditor.primijeni();return !c.includes('#ff0000')})()")
        await g.reload(); await g.wait_for_function("typeof UiEditor!=='undefined'&&document.readyState==='complete'&&!!document.getElementById('ui-izgled-css')"); await g.wait_for_timeout(900)
        assert await ev(SLOVA) == 'rgb(255, 0, 0)'
        # „Zadano" vraća izgled koji je postavio admin
        await ev("()=>{window.T=[];showToast=t=>T.push(t);window.confirm=()=>true;UiEditor.otvori()}"); await g.click('#uie-bg [data-a=tab][data-v=gornja]'); await g.click('#uie-bg [data-a=zadano]'); await g.click('#uie-bg [data-a=sacuvaj]'); await g.click('#uie-bg .uie-x'); await g.wait_for_timeout(500)
        assert await ev(SLOVA) == 'rgb(0, 255, 0)' and await ev("UiEditor.imaMoj()") is False
        # dok se snima ne otvara se (dugme Pauza mora raditi)
        assert await ev("(()=>{const a=_anyRecOn;_anyRecOn=()=>true;UiEditor.otvori();_anyRecOn=a;return !document.getElementById('uie-bg')&&T.at(-1).includes('snimanje')})()")
        # Nalog: ime u Meniju vodi u Postavke
        await ev("localStorage.setItem('tvlake_saved_user',JSON.stringify({ime:sbProfile.ime,prezime:sbProfile.prezime,pin:'4821'}))")
        await g.click('#menu-btn'); await g.wait_for_timeout(300); await g.click('#menu-user-btn')
        t = await g.locator('#post-bg .pst-t').inner_text()
        assert await ev("t=>t.includes(sbProfile.ime)", t) and 'Projektant' in t and 'Bosanska Krupa' in t and '4821' not in t, t
        await g.click('#post-bg [data-a=pinvidi]'); assert await g.locator('#post-bg .pst-pin').inner_text() == '4821'
        if SNIMI: await g.screenshot(path=f'{SNIMI}/m-nalog.png')
        await g.click('#post-bg [data-t=izgled]'); await g.click('#post-bg [data-t=nalog]'); assert '4821' not in await g.locator('#post-bg').inner_text(), 'PIN se sakrije sam'
        # promjena PIN-a: samo taj dio, zatim novi PIN piše u Postavkama
        await ev("()=>{window.PW=[];sb.auth.updateUser=async x=>{PW.push(x.password);return {error:null}};Object.defineProperty(window,'_nalogOffline',{value:()=>false,writable:true})}")
        await g.click('#post-bg [data-a=promjena]'); assert await g.locator('#nalog-modal .nalog-kartica:visible').count() == 1
        z = await ev("(()=>{const r=document.getElementById('nalog-pin1').getBoundingClientRect();return document.elementFromPoint(r.x+9,r.y+9).id})()"); assert z == 'nalog-pin1', z
        await g.fill('#nalog-pin1', '7350'); await g.fill('#nalog-pin2', '7350'); await g.click('#nalog-pin-btn'); await g.wait_for_timeout(300)
        assert await ev("PW.join()") == '735000'
        await g.keyboard.press('Escape'); assert await g.locator('#post-bg').count() == 1 and await g.locator('#nalog-modal').is_hidden()
        await g.click('#post-bg [data-a=pinvidi]'); assert await g.locator('#post-bg .pst-pin').inner_text() == '7350'
        # nije zapamćen, ili je zapamćen od drugog korisnika: ne izmišlja se
        await ev("()=>{localStorage.setItem('tvlake_saved_user',JSON.stringify({ime:'Neko',prezime:'Drugi',pin:'1111'}));Postavke.osvjezi()}")
        t = await g.locator('#pst-pin').inner_text(); assert 'nije zapamćen' in t and '1111' not in t and '•' not in t, t
        await ev("localStorage.setItem('tvlake_saved_user',JSON.stringify({ime:sbProfile.ime,prezime:sbProfile.prezime,pin:'482100'}))")
        for uloga in ('projektant', 'teren'):
            if uloga == 'teren': await ev("()=>{sbProfile.sumarija='ŠPD US ŠUME';sbProfile.pripadnost='ŠUMARIJA BOSANSKA KRUPA'}")
            for w in (320, 360, 412):
                await g.set_viewport_size({'width': w, 'height': 740})
                for tema in ('dark', 'day'):
                    await ev("t=>document.documentElement.dataset.fieldTheme=t", tema)
                    for t in ('nalog', 'izgled', 'rad', 'podaci'):
                        await g.click(f'#post-bg .pst-tabs [data-t={t}]'); await g.wait_for_timeout(100)
                        x = await ev(MJERE); assert not x, (uloga, w, tema, t, x)
                        if SNIMI and w == 360 and uloga == 'projektant': await g.screenshot(path=f'{SNIMI}/m-{tema}-{t}.png')
        assert 'Šumarija u kojoj radiš' in await ev("(()=>{document.querySelector('#post-bg .pst-tabs [data-t=nalog]').click();return document.querySelector('#post-bg').textContent})()")
        await g.click('#post-bg .pst-tabs [data-t=izgled]'); await g.click('#post-bg [data-a=editor]')
        assert await g.locator('#uie-bg .uie-moj').count() == 1 and await g.locator('#post-bg').count() == 0
        assert not err, err
        await b.close()
        # admin i dalje uređuje profile
        b, g, err = await U['pokreni'](p, {'is_admin': True, 'sumarija': 'Krupa'}); await g.evaluate("UiEditor.otvori()")
        assert await g.locator('#uie-bg [data-a=profil]').count() == 3 and not err, err
        await b.close()
    print('moj izgled OK')

asyncio.run(main())
