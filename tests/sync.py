"""Use a disposable server. No provider or live account required."""
import os,secrets
from playwright.sync_api import sync_playwright,expect
url="http://127.0.0.1:5184/"
with sync_playwright() as w:
    b=w.chromium.launch(executable_path=os.getenv("LIFEOS_BROWSER"))
    credentials={"username":"sync"+secrets.token_hex(4),"password":secrets.token_hex(12)}
    def click(p,title):
        p.get_by_role("button",name=title,exact=True).first.click()
    def device(register):
        p=b.new_page(viewport={"width":1400,"height":950})
        p.on("dialog",lambda d:d.accept())
        p.on("pageerror",lambda e:print("JS error",e))
        p.set_default_timeout(8000)
        assert p.request.post(url+'api/auth/'+('register' if register else 'login'),headers={'X-LifeOS':'3'},data=credentials).ok
        p.goto(url)
        p.get_by_text("PostgreSQL connected").wait_for()
        click(p,"Settings")
        p.get_by_text("Live",exact=True).wait_for()
        return p
    def capture(p,name):
        p.wait_for_timeout(400)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if os.getenv("SYNC_CAPTURE"): p.screenshot(path="../"+name+"15.png")
    a=device(True)
    c=device(False)
    owner=a.request.get(url+"api/workspace").json()["owner"]
    assert c.request.get(url+"api/sync",headers={"X-Workspace":"wrong"}).status==409
    capture(a,"sync")
    for p in (a,c):click(p,"Today")
    click(a,"Increase Water")
    c.get_by_text("1 / 8 glasses").wait_for()
    print("Live update across two browser sessions",flush=True)
    c.context.set_offline(True)
    c.get_by_label("Daily note").fill("Offline note")
    c.get_by_text("Workspace · Waiting to reconnect").wait_for()
    click(a,"Increase Water")
    a.get_by_text("Saved to PostgreSQL").wait_for()
    c.context.set_offline(False)
    c.get_by_text("2 / 8 glasses").wait_for()
    expect(a.get_by_label("Daily note")).to_have_value("Offline note")
    print("Offline edits reconciled with newer server revision",flush=True)
    c.context.set_offline(True)
    c.get_by_label("Daily note").fill("Device draft")
    c.get_by_text("Workspace · Waiting to reconnect").wait_for()
    a.get_by_label("Daily note").fill("Server draft")
    a.get_by_text("Saved to PostgreSQL").wait_for()
    c.context.set_offline(False)
    c.get_by_text("Workspace · Choose which changes to keep").wait_for()
    c.set_viewport_size({"width":390,"height":844})
    c.evaluate("scrollTo(0,0)")
    capture(c,"conflict")
    click(c,"Keep my changes")
    a.get_by_label("Daily note").blur()
    click(a,"Settings")
    click(a,"Sync now")
    a.wait_for_timeout(500)
    click(a,"Today")
    expect(a.get_by_label("Daily note")).to_have_value("Device draft")
    print("Conflict resolution confirmed",flush=True)
    c.set_viewport_size({"width":1400,"height":950})
    for p in (a,c):
        click(p,"Finance")
        p.get_by_text("Finance synced").wait_for()
    c.context.set_offline(True)
    click(c,"Add account")
    c.locator('dialog[open]').get_by_label("Name",exact=True).fill("Offline wallet")
    click(c,"Save")
    c.get_by_text("Finance · Waiting to reconnect").wait_for()
    c.context.set_offline(False)
    a.locator(".cashRow").filter(has_text="Offline wallet").first.wait_for()
    print("Finance delivery passed",flush=True)
    b.close()
