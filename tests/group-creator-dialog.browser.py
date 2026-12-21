# Execute through browser_exec; restores the exact localStorage snapshot.
from browser_harness.helpers import new_tab, wait_for_load, js, cdp, fill_input, goto_url
import time, json
BASE = 'http://localhost:5173'
new_tab(BASE)
wait_for_load()
time.sleep(1)
backup = js("localStorage.getItem('inventory-builder-state-v2')")
checks = []

def pause(): time.sleep(.12)
def key(name, shift=False):
    n = {'Tab':9,'Escape':27,'Enter':13}[name]
    payload = dict(key=name,code=name,windowsVirtualKeyCode=n,nativeVirtualKeyCode=n,modifiers=8 if shift else 0)
    if name == 'Enter': payload['text']='\r'
    cdp('Input.dispatchKeyEvent',type='keyDown',**payload)
    cdp('Input.dispatchKeyEvent',type='keyUp',**{k:v for k,v in payload.items() if k!='text'})
    pause()
def open_group():
    r=js("(()=>{const e=document.querySelector('.group-create-trigger');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()")
    cdp('Input.dispatchMouseEvent',type='mousePressed',x=r['x'],y=r['y'],button='left',clickCount=1)
    cdp('Input.dispatchMouseEvent',type='mouseReleased',x=r['x'],y=r['y'],button='left',clickCount=1)
    pause()
    assert js("!!document.querySelector('dialog#group-creation-form:modal')"),'Real native modal required'
    assert js("document.activeElement===document.querySelector('#group-creation-name')"),'Focus name'
def closed():
    pause()
    assert js("!document.querySelector('dialog:modal')&&document.activeElement===document.querySelector('.group-create-trigger')"),'Close and restore trigger focus'

try:
    cdp('Emulation.setFocusEmulationEnabled',enabled=True)
    for w,h in [(1440,1000),(1133,900),(768,1024),(390,844),(320,740)]:
        cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
        cdp('Page.captureScreenshot',format='png')
        pause()
        original=js("localStorage.getItem('inventory-builder-state-v2')")
        catalogBefore=js("document.querySelector('.catalog-toggle').getAttribute('aria-expanded')")
        open_group()
        layout=js("""(()=>{const d=document.querySelector('dialog:modal'),r=d.getBoundingClientRect(),s=getComputedStyle(document.querySelector('#group-creation-name'));return {inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,width:r.width,heights:[...d.querySelectorAll('input,button')].map(e=>e.getBoundingClientRect().height),outline:s.outlineStyle,shadow:s.boxShadow,border:s.borderColor};})()""")
        assert layout['inside'] and layout['width']<=408 and all(x>=44 for x in layout['heights']),layout
        assert layout['outline']=='none' and layout['shadow']=='none' and layout['border']=='rgb(36, 100, 177)',layout
        assert js("document.querySelector('dialog button[type=submit]').disabled")
        key('Tab',True)
        assert js("document.querySelector('dialog:modal').contains(document.activeElement)")
        key('Escape')
        closed()
        assert js("document.querySelector('.catalog-toggle').getAttribute('aria-expanded')")==catalogBefore
        open_group()
        fill_input('#group-creation-name','   ')
        assert js("document.querySelector('dialog button[type=submit]').disabled")
        js("document.querySelector('.custom-editor-cancel').click()")
        closed()
        assert js("localStorage.getItem('inventory-builder-state-v2')")==original
        open_group()
        r=js("(()=>{const r=document.querySelector('dialog:modal').getBoundingClientRect();return {x:r.left+5,y:r.top-8};})()")
        cdp('Input.dispatchMouseEvent',type='mousePressed',x=r['x'],y=r['y'],button='left',clickCount=1)
        cdp('Input.dispatchMouseEvent',type='mouseReleased',x=r['x'],y=r['y'],button='left',clickCount=1)
        closed()
        open_group()
        name=f'QA группа {w} <овощи> & зелень'
        fill_input('#group-creation-name','  '+name+'  ')
        key('Enter')
        closed()
        assert js(f"JSON.parse(localStorage.getItem('inventory-builder-state-v2')).groups.some(g=>g.name==={json.dumps(name)})"),'Persist trimmed name without changing symbols'
        assert js(f"[...document.querySelectorAll('.inventory-group-header')].some(e=>e.innerText.includes({json.dumps(name)}))"),'New empty group is visible'
        checks.append({'width':w,'layout':layout,'passed':True})
    goto_url(BASE)
    wait_for_load()
    assert js("JSON.parse(localStorage.getItem('inventory-builder-state-v2')).groups.filter(g=>g.name.startsWith('QA группа ')).length")==5
    open_group()
    for w,h in [(390,280),(844,390),(768,1024),(1440,1000)]:
        cdp('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=False)
        cdp('Page.captureScreenshot',format='png')
        pause()
        assert js("(()=>{const r=document.querySelector('dialog:modal').getBoundingClientRect();return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})()")
    js("document.querySelector('.custom-dialog-close').click()")
    closed()
    assert js("document.body.style.overflow!=='hidden'")
    print(json.dumps({'checks':checks,'reloadPersistence':True,'openDialogRotationAndClose':True}))
finally:
    if js("!!document.querySelector('dialog:modal')"):
        js("document.querySelector('.custom-dialog-close').click()")
        pause()
    js('window.__groupRestore="";void 0')
    if backup is not None:
        for i in range(0,len(backup),12000): js('window.__groupRestore+='+json.dumps(backup[i:i+12000])+';void 0')
        js('localStorage.setItem("inventory-builder-state-v2",window.__groupRestore);void 0')
        assert js('localStorage.getItem("inventory-builder-state-v2")===window.__groupRestore')
    else: js('localStorage.removeItem("inventory-builder-state-v2")')
    cdp('Emulation.setFocusEmulationEnabled',enabled=False)
    goto_url(BASE)
    wait_for_load()
    print('Original browser storage restored')
