"""Disposable PostgreSQL instance only. Synthetic data, no provider connection."""
import os, secrets
from playwright.sync_api import sync_playwright

url="http://127.0.0.1:5184/"
endpoint=url+'api/finance'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("LIFEOS_BROWSER"))
    def create():
        page=browser.new_page(viewport={'width':1440,'height':1100})
        page.set_default_timeout(5500)
        page.on('pageerror',lambda e: print("JS error",e))
        assert page.request.get(endpoint).status==401
        page.goto(url)
        page.get_by_text('New here? Create account').click()
        password=secrets.token_hex(16)
        page.get_by_label('Username').fill('money'+secrets.token_hex(5))
        page.get_by_label('Password',exact=True).fill(password)
        page.get_by_label('Confirm password').fill(password)
        page.get_by_role("button",name="Create account",exact=True).click()
        page.get_by_text('PostgreSQL connected').wait_for()
        return page,{'X-LifeOS':'3','X-Workspace':page.request.get(url+'api/workspace').json()['owner']}
    p,h=create()
    p.on('dialog',lambda d:d.accept())
    def click(name):
        p.get_by_role('button',name=name,exact=True).first.click()
    def field(name):
        if name in ['Transaction type','Category','Currency']: return p.locator('dialog[open]').get_by_role('combobox',name=name)
        return p.locator('dialog[open]').get_by_label(name,exact=True)
    def save():
        click('Save')
        p.locator('dialog[open]').wait_for(state='detached')
        p.get_by_text('Finance saved').wait_for()
    def ledger():
        return p.request.get(endpoint,headers=h).json()
    click('Finance')
    click('Add account')
    field('Name').fill('Everyday')
    field('Opening balance').fill('15000.25')
    save()
    snapshot=ledger()
    for title,amount,kind,category in [('Pay','92000','Income','Salary'),('Groceries','7425.50','Expense','Food'),('Train','1800','Expense','Travel')]:
        click('＋ Transaction')
        field('Name').fill(title)
        field('Amount').fill(amount)
        field('Transaction type').select_option(kind)
        field('Category').select_option(category)
        save()
    assert p.request.put(endpoint,headers=h,data=snapshot).status==409
    click('Set budget')
    field('Monthly spending limit').fill('10000')
    save()
    click('Goals & bills')
    click('New goal')
    field('Name').fill('Laptop')
    field('Target amount').fill('180000')
    field('Already saved').fill('45000')
    save()
    p.get_by_text('Laptop · 25%').wait_for()
    click('New bill')
    field('Name').fill('Internet')
    field('Amount').fill('3000')
    save()
    click('Mark paid')
    p.get_by_text('Over budget by LKR 2,225.50').wait_for()
    data=ledger()
    assert len(data['state']['entries'])==4
    duplicate=dict(data['state']['entries'][-1],id='76079c6e-d2ad-4d26-af43-fc6b8743bfb5')
    data['state']['entries'].append(duplicate)
    assert p.request.put(endpoint,headers=h,data=data).status==400
    data=ledger()
    data['state']['entries'][0]['amount']=-1
    assert p.request.put(endpoint,headers=h,data=data).status==400
    click('Overview')
    p.locator('.cashBalance').get_by_text('LKR 94,774.75').wait_for()
    if os.getenv("QA_CAPTURE"):p.screenshot(path='../money7.png')
    click('＋ Account')
    field('Name').fill('Travel cash')
    field('Currency').select_option('USD')
    field('Opening balance').fill('40.15')
    save()
    p.locator('.cashBalance').get_by_text('USD 40.15').wait_for()
    p.get_by_label('Report currency').select_option('LKR')
    click('Report')
    with p.expect_download() as dl:click('Download CSV')
    text=dl.value.path().read_text(encoding='utf-8-sig')
    assert 'Groceries' in text and 'Travel cash' not in text and '12225.50' in text
    click('Change theme')
    for w in [1025,768,390,360]:
        p.set_viewport_size({'width':w,'height':870})
        for tab in ['Overview','Activity','Calendar','Goals & bills','Report']:
            click(tab)
            assert p.evaluate('document.body.scrollWidth<=innerWidth'),(w,tab)
    click('Activity')
    p.locator('.cashRow').filter(has_text='Groceries').click()
    field('Amount').fill('5000')
    save()
    p.locator('.cashRow').filter(has_text='Train').click()
    click('Delete')
    p.locator('dialog[open]').wait_for(state='detached')
    p.reload()
    click("More")
    click("Finance")
    p.locator('.cashBalance').get_by_text('LKR 99,000.25').wait_for()
    other,h2=create()
    assert other.request.get(endpoint,headers=h).status==409
    assert other.request.put(endpoint,headers=h,data=ledger()).status==409
    assert other.request.get(endpoint,headers=h2).json()['state'] is None
    assert 'Groceries' not in p.request.get(url+'api/workspace').text()
    print("Passed finance CRUD, amount precision, reports, subscriptions, budgets, goals, currency and owner isolation, reload, responsive views")
    browser.close()
