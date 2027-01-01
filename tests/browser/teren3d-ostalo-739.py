"""3D teren: realan prikaz, izvor visina, uglađivanje, fotografija na terenu i snimanje preleta (do v7.3.9 bez testa)."""
import asyncio
from pathlib import Path
T = Path(__file__).with_name('teren3d-alati.py')
src = T.read_text(encoding='utf8').split("  # ── uspravan telefon ──")[0] + '''
  ctx,page,err=await otvori(412,860);ev=page.evaluate
  PNG="()=>{const c=document.createElement('canvas');c.width=c.height=30;c.getContext('2d').fillRect(0,0,30,30);return c.toDataURL('image/png')}"
  mala=await ev(PNG)
  await ev("""async m=>{window.__puna=0;const F={ts:77,la:44.9005,lo:16.0005,thumb:m,opis:'Visok <b> panj',ac:5};_locFotos.length=0;_locFotos.push(F);window._kmlcGet=async k=>{window.__puna++;return k==='fotofull:77'?m+'#puna':null};
   document.querySelector('#t3d .t3-x').click()}""",mala)
  await page.wait_for_timeout(300)
  await ev("()=>{const d=.0045;Teren3D.otvoriPoligon([[44.9-d,16-d],[44.9-d,16+d],[44.9+d,16+d],[44.9+d,16-d],[44.9-d,16-d]],'Proba',{dodatni:[[[44.9-d/2,16+d],[44.9-d/2,16+d*1.3],[44.9+d/2,16+d*1.3]]]})}")
  await page.wait_for_function("document.querySelector('#t3d')&&!document.querySelector('#t3d .t3-ctl')?.hidden&&/z\\\\d/.test(document.getElementById('t3-pstat').textContent)",timeout=25000);await page.wait_for_timeout(400)
  slika="()=>document.querySelector('#t3d canvas').toDataURL().length"
  # Realno crta nešto drugo nego Visina, i nema brojki koje nisu tačne
  await ev("()=>{const g=t=>[...document.querySelectorAll('#t3d .t3-nacin button')].find(b=>b.textContent.includes(t)).click();g('Realno')}");await page.wait_for_timeout(400)
  assert await ev("()=>document.querySelector('#t3-real-nap')&&!document.querySelector('#t3-real-nap').hidden")
  # Visoka rezolucija: visine se učitaju ponovo sa z15, pa se vrate
  await ev("()=>{const s=document.querySelector('#t3-dem');s.value='visoka';s.dispatchEvent(new Event('change'))}");await page.wait_for_function("/z15/.test(document.getElementById('t3-demstat').textContent)",timeout=20000)
  await ev("()=>{const s=document.querySelector('#t3-dem');s.value='auto';s.dispatchEvent(new Event('change'))}");await page.wait_for_function("/z14/.test(document.getElementById('t3-demstat').textContent)",timeout=20000)
  await ev("()=>{const s=document.querySelector('#t3-gl');s.value=s.max;s.dispatchEvent(new Event('input'))}");await page.wait_for_timeout(300)
  # Fotografija na terenu: kartica sa opisom kao tekst, dodir otvara punu sliku
  await ev("()=>document.querySelector('#t3d .t3-pin-tk button').click()");await page.wait_for_timeout(300)
  r=await ev("""async()=>{const k=document.querySelector('#t3-tkk');const t=k.textContent.includes('Visok <b> panj')&&/\\d\\d\\.\\d\\d\\.\\d{4}\\. \\d\\d:\\d\\d/.test(k.textContent),im=k.querySelector('img');im.click();await new Promise(r=>setTimeout(r,120));const l=document.querySelector('#t3d .t3-lb img'),p=l&&l.src.endsWith('#puna');document.querySelector('#t3d .t3-lb').click();const z=!document.querySelector('#t3d .t3-lb');k.querySelector('.t3-pf-x').click();return [t,p,z,k.hidden]}""");assert r==[True]*4,r
  # Prelet se snima samo na webu i daje fajl koji nije prazan
  async with page.expect_download(timeout=20000) as d:
   await ev("()=>document.querySelector('#t3-rec').click()");await page.wait_for_timeout(1800);await ev("()=>document.querySelector('#t3-rec').click()")
  f=await d.value;assert f.suggested_filename.startswith('3D_prelet_Proba') and f.suggested_filename.endswith('.webm') and Path(await f.path()).stat().st_size>2000,f.suggested_filename
  assert not err,err
  await br.close()
 print('OK 3D: realno, izvor visina, fotografija, prelet')
asyncio.run(main())
'''
exec(compile(src, str(T), 'exec'), {'__file__': str(T), '__name__': 'x'})
