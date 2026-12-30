"""Only run against a disposable Life OS test instance."""
import os, sys, secrets
from playwright.sync_api import sync_playwright
url='http://127.0.0.1:5184/'
headers={'X-LifeOS':'3'}
def signup(page,username,password,importing=False):
    page.goto(url)
    page.get_by_text('New here? Create account').click()
    page.get_by_label('Username').fill(username)
    page.get_by_label('Password',exact=True).fill(password)
    page.get_by_label('Confirm password').fill(password)
    if importing:
        page.get_by_label('Copy my Phase 02 planner').check()
        page.get_by_label('Import code').fill(os.environ['LIFEOS_IMPORT'])
    page.get_by_role('button',name='Create account',exact=True).click()
    page.get_by_text('PostgreSQL connected').wait_for(state='attached',timeout=6000)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('LIFEOS_BROWSER'))
    p=browser.new_page(viewport={'width':1366,'height':900})
    p.set_default_timeout(6000)
    p.on('pageerror',lambda error: print('JS error',error))
    r=p.request
    login=url+'api/auth/login'
    workspace=url+'api/workspace'
    assert r.get(workspace).status==401
    user={'username':'tester'+os.environ['LIFEOS_TEST_ID'],'password':os.environ['LIFEOS_TEST_PASS']}
    if 'restart' in sys.argv:
        assert r.post(login,data=user,headers=headers).ok
        assert 'Restart check' in r.get(workspace).text()
        print('Verified persistence and login after restart')
        sys.exit()
    signup(p,user['username'],user['password'])
    assert r.get(workspace).json()['state']==None
    def click(name): p.get_by_role('button',name=name,exact=True).first.click()
    def saved():p.get_by_text('Saved to PostgreSQL').wait_for()
    click('Try example tasks')
    p.get_by_label('Planner notes').fill('Bring the sketches')
    saved()
    lunch=p.locator('.railBlock').filter(has_text='Lunch with a friend')
    def drag_lunch(dx):
        # Center below the sticky search bar and leave room for the drag.
        lunch.evaluate("(el,dx)=>{el.scrollIntoView({block:'center',behavior:'instant'});el.closest('.railScroll').scrollLeft=el.offsetLeft-(dx<0?540:60)}",dx)
        b=lunch.bounding_box()
        x,y=b['x']+12,b['y']+30
        p.mouse.move(x,y)
        p.mouse.down()
        p.mouse.move(x+dx,y,steps=6)
        p.mouse.up()
    drag_lunch(120)
    saved()
    assert '13:30' in lunch.inner_text()
    drag_lunch(-480)
    p.get_by_text('That time overlaps',exact=False).wait_for()
    assert '13:30' in lunch.inner_text()
    lunch.click()
    p.get_by_label('Scheduling').select_option('event')
    click('Save')
    saved()
    assert 'Fixed event' in lunch.get_attribute('aria-label')
    click('Week')
    assert p.locator('.weekCell').count()==7
    click('Next week')
    assert p.locator('.weekCell').count()==7
    click('Previous week')
    click('Day')
    click('Today')
    print('Passed pointer drag, collision rollback, edit to fixed event and week navigation')
    click('Increase Water')
    click('Great')
    p.get_by_label('Daily note').fill('Restart check')
    saved()
    click('Add task')
    p.get_by_placeholder('e.g. Study for an exam').fill('Study exam')
    click('Save')
    click('Plan my day')
    p.get_by_label('From',exact=True).fill('08:00')
    p.get_by_label('Until',exact=True).fill('20:00')
    click('Apply schedule')
    saved()
    p.reload()
    p.get_by_text('1 / 8 glasses').wait_for()
    assert p.get_by_label('Planner notes').input_value()=='Bring the sketches'
    assert p.get_by_label('Daily note').input_value()=='Restart check'
    for w in [1366,768,390,360]:
        p.set_viewport_size({'width':w,'height':844})
        assert p.locator('body').evaluate('(b)=>b.scrollWidth<=innerWidth'),w
    p.set_viewport_size({'width':1366,'height':1000})
    for theme in ['Morning','Afternoon','Night','Dusk']:
        click('Choose landscape')
        click(theme)
        p.locator('.lvDialog .primary').click()
        assert p.locator('.landscape.'+theme).count()==1
    for i in range(7): click('＋ Pour a glass')
    saved()
    click('Level 1 · 25 XP')
    p.get_by_text('First bloom',exact=True).wait_for()
    click('Close')
    click('Remove a glass')
    p.get_by_text('Level 1 · 0 XP').wait_for()
    click('Increase Water')
    for h,n in [('Reading',4),('Movement',3),('Mindfulness',2)]:
        for i in range(n): click('Increase '+h)
    saved()
    p.get_by_text('Level 2 · 100 XP').wait_for()
    click('Begin')
    p.get_by_text('Breathe in',exact=True).wait_for()
    click('Pause')
    click('Resume')
    click('Reset')
    p.clock.install()
    click('Begin')
    p.clock.fast_forward(5000)
    p.get_by_text('Breathe out',exact=True).wait_for()
    p.clock.fast_forward(56000)
    p.get_by_text('Complete',exact=True).wait_for()
    click('Reset')
    click('Choose landscape')
    click('Night')
    p.locator('.lvDialog .primary').click()
    p.wait_for_timeout(3300)
    if os.getenv('QA_CAPTURE'):
        p.evaluate('window.scrollTo(0,0)');p.screenshot(path='../desktop.png')
        p.set_viewport_size({'width':390,'height':850})
        p.wait_for_timeout(450)
        p.screenshot(path='../mobile.png')
        p.set_viewport_size({'width':1366,'height':1000})
    p.reload()
    p.get_by_text('Level 2 · 100 XP').wait_for()
    print('Passed skies, water sync, XP undo, trophies, level up, breathing controls and reload')
    if p.viewport_size['width']<=1080: click('More')
    click('Habits')
    click('New habit')
    p.get_by_label('Name',exact=True).fill('Piano')
    click('Save')
    click('Increase Piano')
    saved()
    record=r.get(workspace).json()
    day=next(iter(record['state']['days'].values()))
    assert day['mood']=='Great' and len(day['tasks'])==6 and all(t['time']!=None for t in day['tasks'])
    owner={**headers,'X-Workspace':record['owner']}
    assert r.put(workspace,headers=owner,data={**record,'revision':0}).status==409
    day['tasks'][1]['time']=day['tasks'][0]['time']
    assert r.put(workspace,headers=owner,data=record).status==400
    other=browser.new_page(viewport={'width':375,'height':860})
    other.set_default_timeout(6000)
    signup(other,'other'+os.environ['LIFEOS_TEST_ID'],secrets.token_hex(16),bool(os.environ.get('LIFEOS_IMPORT')))
    second=other.request.get(workspace).json()
    assert second['owner']!=record['owner']
    if os.environ.get('LIFEOS_IMPORT'):
        assert second['state']['name']=='Legacy'
        assert not r.get(url+'api/setup').json()['legacy']
    assert 'Restart check' not in str(second)
    assert other.request.put(workspace,headers=owner,data=record).status==409
    assert other.request.get(workspace).json()==second
    click('Profile')
    click('Account & sign out')
    click('Sign out')
    p.get_by_text('Welcome back').wait_for()
    assert r.get(workspace).status==401
    assert r.post(login,headers=headers,data=user).status==204
    assert r.get(workspace).json()['revision']==record['revision']
    browser.close()
    print('Passed planner, two-account isolation, logout, stale saves and optional import')
