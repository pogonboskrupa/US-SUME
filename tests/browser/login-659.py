"""v6.5.9: ekran prijave — ništa ne ispada iz kartice, s otvorenom tastaturom staju polja i dugme, slova su čitka, dugme pokazuje rad."""
import asyncio, os, runpy
from pathlib import Path
from playwright.async_api import async_playwright
U = runpy.run_path(str(Path(__file__).with_name('ui-editor.py')), run_name='x')
IZLAZ = """()=>{localStorage.removeItem('tvlake_ol_profile');sbUser=null;_appEntered=false;document.getElementById('auth-screen').style.display='flex';document.getElementById('wrapper').style.display='none';_authStatusSync()}"""
MJERI = """()=>{const k=document.querySelector('.auth-card').getBoundingClientRect(),L=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]},lose=[];
 for(const e of document.querySelectorAll('.auth-card *')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width&&(r.left<k.left-.5||r.right>k.right+.5))lose.push('van '+(e.id||e.className));
  if(e.matches('button,input,.auth-remember-row,.auth-zab')&&r.height<43.5)lose.push('nisko '+(e.id||e.className)+r.height);
  if(e.matches('button,b,small,.auth-field-lbl')&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')lose.push('sječe '+e.textContent.trim());
  if(e.matches('.auth-field-lbl,.auth-cbx-lbl,.auth-zab,.auth-foot-lnk,.auth-btn-primary,small,input')){let b=e;while(b&&/rgba\\(0, 0, 0, 0\\)|, 0\\.\\d+\\)/.test(getComputedStyle(b).backgroundColor))b=b.parentElement;const a=L(getComputedStyle(e).color),c=L(getComputedStyle(b).backgroundColor),o=(Math.max(a,c)+.05)/(Math.min(a,c)+.05);if(o<4.5)lose.push('blijedo '+(e.id||e.className)+' '+o.toFixed(1))}}
 return lose}"""
async def main():
    async with async_playwright() as p:
        b, pg, err = await U['pokreni'](p, {'is_admin': False, 'sumarija': 'Krupa'}); ev = pg.evaluate; await ev(IZLAZ)
        for tema in ('night', 'day'):
            await ev(f"document.documentElement.dataset.fieldTheme='{tema}'")
            for w, h in ((320, 568), (360, 760), (412, 915), (1366, 768)):
                await pg.set_viewport_size({'width': w, 'height': h})
                for korak in ("authShowLogin()", "authShowReg()", "_regUloga('proj')", "_regUloga('teren');_regKorak(2)"):
                    await ev('()=>{' + korak + '}'); await pg.wait_for_timeout(60); l = await ev(MJERI); assert not l, (tema, w, korak, l)
        # otvorena tastatura: sve do dugmeta Prijava bez skrolanja
        await ev('()=>{authShowLogin()}')
        for w, h in ((360, 400), (320, 340)):
            await pg.set_viewport_size({'width': w, 'height': h}); d = await ev("()=>{document.getElementById('auth-screen').scrollTop=0;return document.getElementById('auth-prijava').getBoundingClientRect().bottom}"); assert d <= h, (w, h, d)
        r = await ev("()=>{showAuthErr('Povezivanje…');_authBusy(true);const a=[document.getElementById('auth-prijava').getAttribute('aria-busy'),document.getElementById('auth-err').classList.contains('info')];_authBusy(false);showAuthErr('Pogrešan PIN');return [...a,document.getElementById('auth-prijava').getAttribute('aria-busy'),document.getElementById('auth-err').classList.contains('info')]}")
        assert r == ['true', True, 'false', False], r
        assert not err, err; await b.close(); print('OK login 6.5.9')
if __name__ == '__main__': asyncio.run(main())
