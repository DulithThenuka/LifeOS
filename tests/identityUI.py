"""Run on a fresh disposable server with Playwright installed."""
import os, secrets
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("LIFEOS_BROWSER"))
    p = browser.new_page(viewport={"width": 1440, "height": 980})
    p.set_default_timeout(6000)
    p.on("pageerror", lambda e: print("JS error", e))
    def click(name):
        p.get_by_role("button", name=name, exact=True).first.click()
    def capture(name):
        p.wait_for_timeout(450)
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if os.getenv("QA_CAPTURE"):
            p.screenshot(path="../"+name+"14.png", full_page=True)
    p.goto("http://127.0.0.1:5184/")
    p.get_by_text("Welcome back").wait_for()
    capture("login")
    p.set_viewport_size({"width":390,"height":844})
    capture("mobile")
    p.set_viewport_size({"width":1440,"height":980})
    p.get_by_text("New here? Create account").click()
    p.get_by_label("Username").fill("Sky"+secrets.token_hex(3))
    pwd = secrets.token_hex(14)
    p.get_by_label("Password",exact=True).fill(pwd)
    p.get_by_label("Confirm password").fill(pwd)
    click("Create account")
    p.get_by_text("PostgreSQL connected").wait_for()
    click("Get started")
    p.get_by_label("Interests").fill("Photography")
    click("Next")
    click("Next")
    click("Save profile")
    p.get_by_text("Saved to PostgreSQL").wait_for()
    click("Security")
    p.get_by_text("Active devices").wait_for()
    capture("security")
    p.set_viewport_size({"width":390,"height":844})
    capture("devices")
    click("Change password")
    p.get_by_label("Current password").fill(pwd)
    print("Passed registration, onboarding, security and responsive layout")
    browser.close()
