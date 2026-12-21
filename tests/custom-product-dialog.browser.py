# Run with browser_exec against the local Vite app.
from browser_harness.helpers import new_tab, wait_for_load, js, cdp, fill_input, goto_url
import time, json
new_tab('http://localhost:5173')
wait_for_load()
time.sleep(1)
backup = js("localStorage.getItem('inventory-builder-state-v2')")
checks = []

def pause():
    time.sleep(.12)

def key(name, shift=False):
    code = {'Tab': 9, 'Escape': 27, 'Enter': 13}[name]
    payload = {'key': name, 'code': name, 'windowsVirtualKeyCode': code, 'nativeVirtualKeyCode': code, 'modifiers': 8 if shift else 0}
    if name == 'Enter': payload['text'] = '\r'
    cdp('Input.dispatchKeyEvent', type='keyDown', **payload)
    cdp('Input.dispatchKeyEvent', type='keyUp', **{k: v for k, v in payload.items() if k != 'text'})
    pause()

def open_creator():
    js("(()=>{const t=document.querySelector('.catalog-toggle');if(t.getAttribute('aria-expanded')!=='true')t.click();})()")
    pause()
    r=js("(()=>{const r=document.querySelector('.custom-add-action').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()")
    cdp('Input.dispatchMouseEvent',type='mousePressed',x=r['x'],y=r['y'],button='left',clickCount=1)
    cdp('Input.dispatchMouseEvent',type='mouseReleased',x=r['x'],y=r['y'],button='left',clickCount=1)
    pause()
    assert js("!!document.querySelector('dialog#custom-product-editor:modal')"), 'Creator must be a real top-layer modal, not an inline form'
    assert js("document.activeElement===document.querySelector('[aria-label=\"Название своего товара\"]')"), 'Focus name on open'

try:
    for w,h in [(1440,1000),(1133,900),(768,1024),(390,844),(320,740)]:
        cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
        pause()
        original=js("localStorage.getItem('inventory-builder-state-v2')")
        open_creator()
        layout=js("""(()=>{const d=document.querySelector('dialog:modal'),r=d.getBoundingClientRect(),controls=[...d.querySelectorAll('input,select,button')];return {inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,width:r.width,heights:controls.map(e=>e.getBoundingClientRect().height),overflow:d.scrollWidth>d.clientWidth};})()""")
        assert layout['inside'] and layout['width']<=440 and not layout['overflow'],layout
        assert all(x>=44 for x in layout['heights']),layout
        assert js("document.querySelector('dialog button[type=submit]').disabled")
        key('Tab',True)
        assert js("document.querySelector('dialog:modal').contains(document.activeElement)"),'Reverse tab must stay in dialog'
        key('Escape')
        assert js("!document.querySelector('dialog:modal') && document.querySelector('.catalog-toggle').getAttribute('aria-expanded')==='true'"),'Escape closes only creator'
        assert js("document.activeElement===document.querySelector('.custom-add-action')"),'Restore trigger focus'
        open_creator()
        fill_input('[aria-label="Название своего товара"]','   ')
        assert js("document.querySelector('dialog button[type=submit]').disabled")
        js("document.querySelector('.custom-editor-cancel').click()")
        pause()
        assert js("localStorage.getItem('inventory-builder-state-v2')")==original,'Cancel must preserve data'
        open_creator()
        # A pointer outside the dialog dismisses it without closing the catalog.
        r=js("(()=>{const r=document.querySelector('dialog:modal').getBoundingClientRect();return {x:r.x+5,y:r.y-8};})()")
        cdp('Input.dispatchMouseEvent',type='mousePressed',x=r['x'],y=r['y'],button='left',clickCount=1)
        cdp('Input.dispatchMouseEvent',type='mouseReleased',x=r['x'],y=r['y'],button='left',clickCount=1)
        pause()
        assert js("!document.querySelector('dialog:modal') && document.querySelector('.catalog-toggle').getAttribute('aria-expanded')==='true'")
        open_creator()
        fill_input('[aria-label="Название своего товара"]',f'QA modal {w}')
        assert js("document.querySelectorAll('.custom-unit-option').length===3 && !document.querySelector('dialog select')")
        for chosen in ['пуч', 'кг', 'шт']:
            r=js(f"(()=>{{const e=[...document.querySelectorAll('.custom-unit-option')].find(e=>e.textContent==={json.dumps(chosen)}),r=e.getBoundingClientRect();return {{x:r.x+r.width/2,y:r.y+r.height/2,height:r.height}};}})()")
            assert r['height']>=44
            cdp('Input.dispatchMouseEvent',type='mousePressed',x=r['x'],y=r['y'],button='left',clickCount=1)
            cdp('Input.dispatchMouseEvent',type='mouseReleased',x=r['x'],y=r['y'],button='left',clickCount=1)
            pause()
            assert js(f"document.querySelector('.custom-unit-option[aria-pressed=true]').textContent==={json.dumps(chosen)} && document.querySelectorAll('.custom-unit-option[aria-pressed=true]').length===1 && !!document.querySelector('dialog:modal')"),'Unit changes in place, without submitting or opening another layer'
        js("document.querySelector('#custom-product-name').focus()")
        key('Enter')
        assert js(f"(()=>{{const s=JSON.parse(localStorage.getItem('inventory-builder-state-v2'));const p=s.catalog.find(p=>p.name==='QA modal {w}');return !!p&&p.unit==='шт'&&s.inventoryLines.some(l=>l.productId===p.id)&&!document.querySelector('dialog:modal');}})()"), 'Enter must persist and select product'
        checks.append({'width':w,'layout':layout,'passed':True})
    goto_url('http://localhost:5173')
    wait_for_load()
    assert js("JSON.parse(localStorage.getItem('inventory-builder-state-v2')).catalog.filter(p=>p.name.startsWith('QA modal ')).length")==5
    open_creator()
    for w,h in [(390,340),(844,390),(768,1024),(1440,1000)]:
        cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
        cdp('Page.captureScreenshot',format='png') # Flush resize/visualViewport events in headless emulation.
        pause()
        assert js("(()=>{const r=document.querySelector('dialog:modal').getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})()")
        assert js("document.body.style.overflow==='hidden'")
    js("document.querySelector('.custom-dialog-close').click()")
    pause()
    assert js("!document.querySelector('dialog:modal')&&document.querySelector('.catalog-toggle').getAttribute('aria-expanded')==='true'&&document.activeElement===document.querySelector('.custom-add-action')&&document.body.style.overflow!=='hidden'")
    print(json.dumps({'checks':checks,'reloadPersistence':True,'openDialogRotationAndScrollRestoration':True}))
finally:
    js('window.__modalRestore="";void 0')
    if backup is not None:
        for i in range(0,len(backup),12000):
            js('window.__modalRestore+='+json.dumps(backup[i:i+12000])+';void 0')
        js('localStorage.setItem("inventory-builder-state-v2",window.__modalRestore);void 0')
        assert js('localStorage.getItem("inventory-builder-state-v2")===window.__modalRestore')
    else:
        js('localStorage.removeItem("inventory-builder-state-v2")')
    goto_url('http://localhost:5173')
    wait_for_load()
    print('Original browser storage restored')
