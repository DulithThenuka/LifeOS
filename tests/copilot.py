"""Use a disposable Life OS database with GROQ_API_KEY unset. No real cloud requests."""
from playwright.sync_api import sync_playwright
import os, secrets

url='http://127.0.0.1:5184/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("LIFEOS_BROWSER"))
    def create():
        p=browser.new_page(viewport={'width':1440,'height':1000})
        p.set_default_timeout(6000)
        p.on("pageerror", lambda e: print("JS error", e))
        p.add_init_script("""
            window.SpeechRecognition = class {
              start() {
                this.onresult({results:[[{transcript:"Dictated test"}]]})
                this.onend()
              }
              abort() {}
            }
            Object.defineProperty(window,"speechSynthesis",{value:{
              getVoices(){return []},cancel(){},speak(u){window.lastSpeech=u.text}
            }})
            window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}}
        """)
        p.goto(url)
        p.get_by_text("New here? Create account").click()
        pwd=secrets.token_hex(15)
        p.get_by_label("Username").fill("test"+secrets.token_hex(6))
        p.get_by_label("Password",exact=True).fill(pwd)
        p.get_by_label("Confirm password").fill(pwd)
        p.get_by_role('button',name='Create account',exact=True).click()
        p.get_by_text('PostgreSQL connected').wait_for()
        return p
    p=create()
    def click(name):
        p.get_by_role('button',name=name,exact=True).first.click()
    def saved():
        p.get_by_text("Saved to PostgreSQL").wait_for()
    def state():
        return p.request.get(url+'api/workspace').json()
    def send(q):
        p.get_by_label("Message Copilot").fill(q)
        click("Send to Copilot")
    keyurl=url+"api/copilot/key"
    headers={"X-LifeOS":"3","X-Workspace":state()["owner"]}
    assert browser.new_page().request.get(keyurl,headers=headers).status==401
    click("Next day")
    click("Copilot")
    click("Voice input")
    assert p.get_by_label("Message Copilot").input_value()=="Dictated test"
    assert state()["state"] is None
    send("Add study notes for 45 min")
    click("Apply changes")
    saved()
    click("Plan my week")
    saved()
    def tasks():
        return next(iter(state()["state"]["days"].values()))["tasks"]
    assert tasks()[0]["time"] is None
    click("Apply changes")
    saved()
    assert tasks()[0]["time"] is not None
    p.get_by_label("Task to split").select_option(index=1)
    click("Preview steps")
    assert len(tasks())==1
    click("Apply changes")
    saved()
    assert len(tasks())==3 and sum(x["min"] for x in tasks())==45
    click("Weekly report")
    saved()
    p.reload()
    click("Copilot")
    p.locator('.cpQ').get_by_text('Weekly report').wait_for()
    p.locator(".cpA button").last.click()
    assert "Tasks completed" in p.evaluate("window.lastSpeech")
    click("සිංහල")
    click("සති වාර්තාව")
    saved()
    assert 'අවසන් කළ' in p.locator('.cpA').last.inner_text()
    click("English")
    if os.getenv('QA_CAPTURE'):
        p.screenshot(path='../cp62.png')
    for w in [1024,930,768,390,360]:
        p.set_viewport_size({'width':w,'height':850})
        p.wait_for_timeout(300)
        assert p.evaluate("document.body.scrollWidth<=innerWidth"),w
    click("⚙ Settings")
    fake='gsk_'+secrets.token_hex(16)
    p.get_by_label("Groq API key").fill(fake)
    click("Save key")
    p.get_by_text("Personal key saved",exact=True).wait_for()
    assert fake not in str(state())
    assert p.request.get(keyurl,headers=headers).json()=={'status':'personal'}
    other=create()
    assert other.request.get(keyurl,headers=headers).status==409
    assert other.request.put(keyurl,headers=headers,data={'remove':True}).status==409
    assert other.request.get(url+"api/workspace").json()['state'] is None
    calls=[]
    def cloud(route):
        calls.append(route.request.post_data_json)
        route.fulfill(json={"text":"Cloud demo "+str(len(calls))})
    p.route("**/api/assistant",cloud)
    p.get_by_label('Enable Groq chat').check()
    click('⚙ Settings')
    send("How can I concentrate?")
    p.get_by_text("Cloud demo 1").wait_for()
    send("Tell me more")
    p.get_by_text("Cloud demo 2").wait_for()
    assert "Cloud demo 1" in calls[1]["history"] and fake not in str(calls)
    click("⚙ Settings")
    click('Remove personal key')
    p.get_by_text('Personal key removed.').wait_for()
    assert p.request.get(keyurl,headers=headers).json()=={'status':'none'}
    p.on('dialog',lambda dialog:dialog.accept())
    click('Clear conversation')
    saved()
    assert state()['state']['conversation']==[]
    print("Passed schedule previews, split, bilingual reports, history, mobile, key isolation and simulated multi-turn chat")
    browser.close()
