"""Use only with an isolated test DB and private, empty Mail__LocalPickup."""
import email
import os
import re
import secrets
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

base = "http://127.0.0.1:5184/"
address = "sky@example.invalid"
password = secrets.token_hex(14)
folder = Path(os.environ["Mail__LocalPickup"])

def wait_link(previous=None):
    for _ in range(60):
        for f in folder.glob("*.eml"):
            msg = email.message_from_bytes(f.read_bytes())
            if msg["To"] != address:
                continue
            m = re.search(r"#verify=[A-F0-9]{64}", msg.get_payload(decode=True).decode())
            if m and m[0] != previous:
                return m[0]
        time.sleep(.1)
    raise AssertionError("No new verification email")

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("LIFEOS_BROWSER"))
    p = browser.new_page(viewport={"width":1380,"height":900})
    p.set_default_timeout(7000)
    def click(name):
        p.get_by_role("button", name=name, exact=True).last.click()
    def field(name):
        return p.get_by_label(name, exact=True)
    def shot(name):
        p.wait_for_timeout(300)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if os.getenv("QA_CAPTURE"):
            p.screenshot(path="../"+name+"142.png", full_page=True)
    p.goto(base)
    p.get_by_text("Welcome back").wait_for()
    shot("login")
    click("New here? Create account")
    field("Username").fill("sky"+secrets.token_hex(3))
    field("Password").fill(password)
    click("Show password")
    assert field("Password").get_attribute("type")=="text"
    click("Hide password")
    field("Confirm password").fill(password)
    p.get_by_text("Estimated strength",exact=False).wait_for()
    shot("create")
    click("Create account")
    click("Security")
    click("Add recovery email")
    field("Recovery email").fill(address)
    field("Current password").fill(password)
    click("Verify recovery email")
    old=wait_link()
    click("Resend verification email")
    field("Current password").fill(password)
    click("Resend verification email")
    fresh=wait_link(old)
    p=browser.new_page(viewport={"width":390,"height":844})
    p.set_default_timeout(7000)
    p.goto(base+fresh)
    click("Verify email address")
    p.get_by_text("Email verified",exact=True).wait_for()
    assert "verify=" not in p.url
    shot("verified")
    click("Continue to Life OS")
    field("Username or verified email").fill(address.upper())
    field("Password").fill(password)
    click("Sign in")
    p.get_by_text("PostgreSQL connected").wait_for(state="attached")
    print("Passed visibility, meter, resend, verification and mobile email login")
    browser.close()
