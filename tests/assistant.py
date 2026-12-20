"""Run against a disposable local test database with GROQ_API_KEY unset."""
import os, secrets
from playwright.sync_api import sync_playwright

url = 'http://127.0.0.1:5184/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('LIFEOS_BROWSER'))
    page = browser.new_page(viewport={'width': 390, 'height': 850})
    page.set_default_timeout(6000)
    api = page.request
    headers = {'X-LifeOS':'3'}
    prompt = {'message':'Hello','context':'','history':''}
    assert api.post(url+'api/assistant', headers=headers, data=prompt).status == 401
    page.goto(url)
    page.get_by_text('New here? Create account').click()
    password = secrets.token_hex(16)
    page.get_by_label('Username').fill('life'+secrets.token_hex(5))
    page.get_by_label('Password', exact=True).fill(password)
    page.get_by_label('Confirm password').fill(password)
    def click(name):
        page.get_by_role('button', name=name, exact=True).first.click()
    click('Create account')
    page.get_by_text('PostgreSQL connected').wait_for()
    assert api.post(url+'api/assistant',headers=headers,data=prompt).status == 409
    click('Next day')
    click('Ask Life OS')
    def ask(q):
        page.get_by_role('textbox',name='Ask Life OS').fill(q)
        click('Send message')
    ask('Add study notes at 9 am for 45 minutes')
    assert api.get(url+'api/workspace').json()['state'] is None
    click('Apply to day')
    page.get_by_text('Saved to PostgreSQL').wait_for()
    ask('Add lunch at 9:15 am')
    page.get_by_text('Overlaps study notes',exact=False).wait_for()
    click('Discard')
    page.get_by_label('Use Groq').check()
    click('Morning briefing')
    page.get_by_text('Local · No server key').wait_for()
    assert page.locator('dialog').evaluate('(el)=>el.scrollWidth<=el.clientWidth')
    # Exercise the successful cloud UI without sending any data to a provider.
    def fake_cloud(route):
        assert 'study notes' in route.request.post_data_json['context']
        route.fulfill(json={'text':'Review the study notes first.'})
    page.route('**/api/assistant',fake_cloud)
    ask('What should I do?')
    page.get_by_text('Review the study notes first.',exact=False).last.wait_for()
    page.unroute('**/api/assistant')
    click('Close')
    page.reload()
    page.get_by_text('PostgreSQL connected').wait_for()
    click('Next day')
    click('Ask Life OS')
    click('Priorities')
    page.locator('.guideLog').get_by_text('study notes',exact=False).wait_for()
    day = next(iter(api.get(url+'api/workspace').json()['state']['days'].values()))
    assert len(day['tasks']) == 1 and day['tasks'][0]['time'] == 540
    print('Passed assistant authorization, preview, conflict, discard, fallback, mobile and reload')
    browser.close()
