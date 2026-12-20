"""Playwright checks against a disposable Life OS database."""
import math, os, secrets
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('LIFEOS_BROWSER'))
    p = browser.new_page(viewport={'width': 1440, 'height': 1000})
    p.set_default_timeout(5500)
    p.on('pageerror', lambda error: print('JS error',error))
    def click(name):
        p.get_by_role('button', name=name, exact=True).first.click()
    p.goto('http://127.0.0.1:5184/')
    click('New here? Create account')
    password = secrets.token_hex(16)
    p.get_by_label('Username').fill('test'+secrets.token_hex(5))
    p.get_by_label('Password',exact=True).fill(password)
    p.get_by_label('Confirm password').fill(password)
    click('Create account')
    click('Try example tasks')
    click('Planner')
    p.locator('.segment').first.wait_for()
    p.wait_for_timeout(500)
    def capture(name):
        if os.getenv('QA_CAPTURE'):
            p.screenshot(path='../'+name+'.png')
    capture('planner61')
    def drag(start,end):
        svg = p.locator('.orbit svg')
        svg.scroll_into_view_if_needed()
        box = svg.bounding_box()
        def pos(m):
            theta = m*math.pi/720
            return (box['x']+box['width']*(.5+169*math.sin(theta)/480),
                    box['y']+box['height']*(.5-169*math.cos(theta)/480))
        p.mouse.move(*pos(start))
        p.mouse.down()
        p.mouse.move(*pos(end),steps=8)
        p.mouse.up()
    p.locator('.orbitRow').filter(has_text='Lunch with a friend').hover()
    p.locator('.orbitCard').wait_for()
    drag(770,830)
    p.get_by_text('Lunch with a friend moved to 13:30').wait_for()
    drag(830,590)
    p.get_by_text('Original time kept',exact=False).wait_for()
    drag(495,540)
    p.get_by_text('Pinned or completed',exact=False).wait_for()
    click('Finish Lunch with a friend')
    click('Undo Lunch with a friend')
    click('✦ Optimize schedule')
    p.locator('.optPreview').wait_for()
    click('Dismiss')
    click('Change theme')
    click('Full screen')
    p.wait_for_timeout(500)
    capture('dark61')
    click('Week')
    p.wait_for_timeout(550)
    assert p.locator('.weekColumn').count()==7
    assert p.locator('.weekEvent').count()==3
    capture('week61')
    p.locator('.weekEvent').last.click()
    p.locator('.studio').wait_for()
    p.keyboard.press('Escape')
    p.locator('.schedule.expanded').wait_for(state='detached')
    for w in [768,390,360]:
        p.set_viewport_size({'width':w,'height':840})
        assert p.evaluate('document.body.scrollWidth<=innerWidth'), w
    capture('phone61')
    p.reload()
    click('Planner')
    p.locator('.segment[aria-label*="13:30"]').wait_for()
    print("Passed clock moves, pinned and collision protection, completion, full screen, week grid, responsive and persistence")
    browser.close()
