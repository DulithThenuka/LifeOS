"""Disposable test server only. All example records are synthetic."""
from playwright.sync_api import sync_playwright
import os, secrets
url="http://127.0.0.1:5184/"
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("LIFEOS_BROWSER"))
    def register():
        page=browser.new_page(viewport={"width":1440,"height":1100})
        page.set_default_timeout(6000)
        page.on("pageerror",lambda e:print("JS error",e))
        page.goto(url)
        page.get_by_text("New here? Create account").click()
        pwd=secrets.token_hex(14)
        page.get_by_label("Username").fill("garden"+secrets.token_hex(6))
        page.get_by_label("Password",exact=True).fill(pwd)
        page.get_by_label("Confirm password").fill(pwd)
        page.get_by_role("button",name="Create account",exact=True).click()
        page.get_by_text("PostgreSQL connected").wait_for()
        return page
    p=register()
    p.on("dialog",lambda d:d.accept())
    def click(s):p.get_by_role("button",name=s,exact=True).first.click()
    def field(s,v):p.locator('dialog[open]').get_by_label(s,exact=True).fill(v)
    def saved():p.get_by_text("Saved to PostgreSQL",exact=True).wait_for()
    # Advance the browser's wall clock while preserving real network and animation timers.
    p.add_init_script("""const RealDate = Date;
        window.Date=class extends RealDate {
            static now(){return RealDate.now()+Number(sessionStorage.shift||0)}
            constructor(...args){if(args.length)super(...args);else super(Date.now())}
        }""")
    def advance(minutes):
        p.evaluate("(n)=>sessionStorage.shift=Number(sessionStorage.shift||0)+n*60000",minutes)
        p.wait_for_timeout(1200)
    p.reload()
    click("Notes")
    click("Add 3 example notes")
    click("+ Add to Planner")
    saved()
    click("Focus")
    p.get_by_label("Planner task").select_option(index=1)
    p.get_by_label("Intention").fill("Review the transport layer")
    saved()
    assert p.get_by_role("combobox",name="Second Brain").input_value()
    for k in ["Rain","Forest","Café","Off"]:
        click(k)
        assert p.get_by_role("button",name=k,exact=True).get_attribute("aria-pressed")=="true"
    assert not p.get_by_text("Audio is unavailable",exact=False).count()
    click("Start interval")
    advance(4)
    click("+ Distraction · 0")
    click("Pause interval")
    saved()
    p.reload()
    click("Focus")
    p.get_by_role("button",name="Resume interval",exact=True).wait_for()
    frozen=p.locator(".fsFace b").inner_text()
    advance(2)
    assert p.locator(".fsFace b").inner_text()==frozen
    click("Resume interval")
    click("Full screen")
    click("Exit full screen")
    click("Planner")
    advance(22)
    click("Focus")
    p.locator(".fsRecord").wait_for()
    assert p.locator(".fsRecord").count()==1
    assert "1 distraction" in p.locator(".fsRecord").inner_text()
    assert "+5 XP" in p.locator(".fsRecord").inner_text()
    click("Start interval")
    advance(6)
    assert p.locator(".fsRecord").count()==1
    p.locator(".fsSettings summary").click()
    p.locator("input[name=Focus]").fill("10")
    click("Save intervals")
    click("Start interval")
    advance(5)
    click("Forest")
    if os.getenv("QA_CAPTURE"):
        p.mouse.move(0,0)
        p.wait_for_timeout(1200)
        p.screenshot(path="../focus11.png",full_page=True)
        click("Change theme")
        click("Full screen")
        p.wait_for_timeout(600)
        p.screenshot(path="../full11.png")
        click("Exit full screen")
    p.set_viewport_size({"width":390,"height":844})
    click("Full screen")
    p.wait_for_timeout(450)
    if os.getenv("QA_CAPTURE"):p.screenshot(path="../mobile11.png")
    click("Exit full screen")
    p.set_viewport_size({"width":1440,"height":1100})
    click("Reset interval")
    click("Day")
    assert p.locator(".fsMap button").count()==24
    click("Week")
    assert p.locator(".fsMap button").count()==168
    calls=[]
    def model(route):
        calls.append(route.request.post_data_json)
        route.fulfill(json={"text":"Test focus tip"})
    p.route("**/api/assistant",model)
    p.locator(".fsAdvice summary").click()
    click("Ask Groq")
    p.get_by_text("Groq · Test focus tip").wait_for()
    assert "transport" not in str(calls) and len(calls)==1
    p.set_viewport_size({"width":390,"height":844})
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    p.locator(".fsRecord").get_by_text("Note →").click()
    assert p.locator(".kbTitle").input_value()=="Network layers"
    p.reload()
    click("Focus")
    assert p.locator(".fsRecord").count()==1
    other=register()
    other.get_by_role("button",name="Focus",exact=True).click()
    assert other.locator(".fsRecord").count()==0
    print("Passed shared focus clock, linked revision, audio controls, full screen, breaks, XP, privacy, phone and reload")
