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
    click("Goals")
    click("+ New goal")
    for key,value in dict(title="Launch my portfolio",measure="Publish three projects",approach="Build a demo",why="Apply for internships").items():
        p.locator("input[name="+key+"]").fill(value)
    click("Save goal")
    saved()
    click("+ Milestone")
    field("Milestone","Design a landing page")
    click("Add to Planner")
    saved()
    click("Board")
    p.locator(".gItem").drag_to(p.locator(".gBoard section").nth(1))
    assert p.locator(".gItem select").input_value()=="1"
    click("Complete Design a landing page")
    saved()
    p.locator(".gItem select").select_option("0")
    saved()
    click("✦ Break down goal")
    click("Local draft")
    p.route("**/api/assistant",lambda route:route.fulfill(json={"reason":"No server key"}))
    click("Ask Groq")
    p.get_by_text("Groq unavailable",exact=False).wait_for()
    click("Add to Planner")
    saved()
    assert p.locator(".gItem").count()==5
    click("Complete Design a landing page")
    saved()
    p.reload()
    click("Goals")
    p.get_by_text("20% · 1 of 5 milestones").wait_for()
    p.wait_for_timeout(500)
    assert p.locator(".gMeter i").bounding_box()["height"]>0
    if os.getenv("QA_CAPTURE"): p.screenshot(path="../goals.png")
    click("Move Design a landing page to project")
    field("Project","Portfolio")
    click("Move milestone")
    saved()
    assert p.locator(".gItem").count()==1
    p.set_viewport_size({"width":390,"height":844})
    for name in ["Timeline","Board","Vision board","Reviews","Monthly"]:
        click(name)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
    click("Timeline")
    p.locator(".gLink").first.click()
    p.locator("nav .active:visible").filter(has_text="Planner").wait_for()
    other=register()
    other.get_by_role("button",name="Goals",exact=True).click()
    other.get_by_text("Create your first goal").wait_for()
    assert "Launch my portfolio" not in other.locator("body").inner_text()
    print("Goals, Kanban, drafts, calendar, reload, phone layout and account isolation passed")
