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
    def saved():p.get_by_text("Saved to PostgreSQL").wait_for()
    def save():
        click("Save entry")
        saved()
    click("Increase Movement")
    click("Wellness")
    click("Log sleep")
    field("Bedtime","22:30")
    field("Wake time","06:15")
    p.locator('select[name=quality]').select_option("4")
    save()
    p.get_by_text("7h 45m",exact=True).first.wait_for()
    click("Good")
    click("Stress 2")
    click("Measure")
    field("Weight (kg)","64.25")
    field("Waist (cm)","78")
    save()
    click("Add meal")
    field("Name","Private breakfast")
    field("Energy (kcal)","420")
    field("Protein (g)","24")
    save()
    click("Add workout")
    field("Name","Trail walk")
    field("Minutes","40")
    save()
    click("＋ Pour a glass")
    saved()
    click("Mind studio")
    meditation=p.locator('.breathbox').last
    p.clock.install()
    meditation.get_by_text("10 min",exact=True).click()
    meditation.get_by_text("Begin",exact=True).click()
    p.clock.fast_forward(601000)
    click("Log completed session")
    saved()
    click("Daily")
    p.get_by_text("Garden · 50 XP").wait_for()
    p.evaluate("window.scrollTo(0,0)")
    p.wait_for_timeout(800)
    if os.getenv("QA_CAPTURE"):p.screenshot(path="../well8.png")
    p.reload()
    click("Wellness")
    p.locator(".wellLine").filter(has_text="Private breakfast").wait_for()
    click("Weekly report")
    with p.expect_download() as dl:click("Download weekly CSV")
    csv=dl.value.path().read_text(encoding="utf-8-sig")
    assert "465,4,1,50,10,1,420,24,1,Good,2,64.25,78" in csv,csv
    click("Change theme")
    for w in [1180,768,390,360]:
        p.set_viewport_size({"width":w,"height":880})
        for tab in ["Mind studio","Weekly report","Daily"]:
            click(tab)
            assert p.evaluate("document.body.scrollWidth<=innerWidth"),(w,tab)
    if os.getenv("QA_CAPTURE"):p.screenshot(path="../well8mobile.png")
    p.locator('.wellLine').filter(has_text="Trail walk").click()
    click("Delete entry")
    saved()
    p.get_by_text("Garden · 25 XP").wait_for()
    click("Today")
    p.get_by_text("10 / 30 min",exact=True).wait_for()
    p.get_by_text("1 / 8 glasses",exact=True).wait_for()
    workspace=url+"api/workspace"
    data=p.request.get(workspace).json()
    h={"X-LifeOS":"3","X-Workspace":data["owner"]}
    day=next(iter(data["state"]["days"].values()))
    assert day["mood"]=="Good"
    day["wellbeing"]["stress"]=7
    assert p.request.put(workspace,headers=h,data=data).status==400
    other=register()
    assert other.request.get(workspace).json()["state"] is None
    assert other.request.put(workspace,headers=h,data=data).status==409
    print("Passed wellness sleep, mood, meals, body, weekly CSV, meditation, XP rollback, mobile, reload, validation and isolation")
    browser.close()
