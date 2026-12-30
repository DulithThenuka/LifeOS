"""Run against the built static site. Network fixtures are synthetic."""
import os, json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("LIFEOS_BROWSER"))
    p=browser.new_page(viewport={"width":1440,"height":1040},timezone_id="Asia/Colombo")
    p.set_default_timeout(5000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.clock.set_fixed_time("2026-12-21T12:30:00Z")
    day="2026-12-21"
    capture=os.getenv("QA_CAPTURE")
    tasks=[dict(id=i,title=n,time=t,min=30,kind="Focus",star=i==1,done=i==0) for i,(n,t) in enumerate([("Morning walk",480),("Review the network lab",1110),("Outline research paper",1200),("Read a chapter",1290)])]
    habits=[dict(id=i,ic=k,name=n,target=t,step=s,unit=u) for i,(k,n,t,s,u) in enumerate([("water","Water",8,1,"glasses"),("Journal","Reading",20,5,"pages"),("move","Movement",30,10,"min"),("mind","Mindfulness",10,5,"min")])]
    state=dict(version=2,name="Dulith",dark=False,labels=[],habits=habits,days={day:dict(tasks=tasks,values={"0":5,"1":10,"2":30,"3":5},mood="",note="Private journal")})
    snap=dict(owner="demo",username="Demo",revision=1,state=state)
    finance=dict(revision=0,state=None)
    calls=[]
    def api(route):
        req=route.request
        if req.url.endswith(("/workspace","/finance")):
            data=finance if req.url.endswith("/finance") else snap
            if req.method=="PUT":
                assert req.headers["x-workspace"]=="demo" and req.post_data_json["revision"]==data["revision"]
                data.update(state=req.post_data_json["state"],revision=data["revision"]+1)
            route.fulfill(json=data)
        elif req.url.endswith("/assistant"):
            calls.append(req.post_data)
            route.fulfill(json={"text":"Start with the network lab."})
        else:route.fulfill(json={})
    p.route("**/api/**",api)
    p.route("https://geocoding-api.open-meteo.com/**",lambda r:r.fulfill(json=dict(results=[dict(name="Colombo",country="Sri Lanka",latitude=6.9,longitude=79.8)])))
    p.route("https://api.open-meteo.com/**",lambda r:r.fulfill(json=dict(current=dict(temperature_2m=28,wind_speed_10m=7,precipitation=0))))
    def click(t):p.get_by_role("button",name=t,exact=True).first.click()
    def shot(name):
        p.evaluate("window.scrollTo(0,0)")
        p.wait_for_timeout(750)
        if capture:p.screenshot(path="../"+name+".png")
    p.goto("http://127.0.0.1:5184/")
    p.locator(".osBar").wait_for()
    shot("home13")
    click("Collapse sidebar")
    click("Expand sidebar")
    click("Notifications")
    click("Mark all read")
    click("Close")
    click("Customize")
    click("Move Agenda up")
    p.locator(".osArrange").get_by_text("Finance",exact=True).click()
    click("Done editing")
    assert p.locator(".osWidgets>div").first.get_attribute("class").endswith("Agenda")
    assert not calls
    p.locator(".osBrief summary").click()
    click("Ask Groq")
    p.get_by_text("Start with the network lab.").wait_for()
    assert "Private journal" not in calls[0]
    p.get_by_label("Weather city").fill("Colombo")
    click("Check")
    p.get_by_text("28°C").wait_for()
    click("Quick create")
    click("New note")
    p.get_by_label("Note title",exact=True).fill("Routing concepts")
    click("Today")
    p.keyboard.press("Control+k")
    p.get_by_label("Search",exact=True).fill("routing")
    shot("search13")
    p.keyboard.press("Enter")
    assert p.get_by_label("Note title",exact=True).input_value()=="Routing concepts"
    click("Settings")
    click("Pine")
    p.get_by_label("Display name").fill("Test user")
    p.wait_for_timeout(350)
    shot("settings13")
    with p.expect_download() as result:click("Download workspace")
    assert json.load(open(result.value.path()))["name"]=="Test user"
    p.on("dialog",lambda d:d.accept())
    p.get_by_label("Restore workspace").set_input_files(dict(name="test.json",mimeType="application/json",buffer=json.dumps(state).encode()))
    p.get_by_text("Good evening, Dulith").wait_for()
    click("Change theme")
    shot("dark13")
    for width in [1366,1150,1081,840,390]:
        p.set_viewport_size(dict(width=width,height=844))
        p.wait_for_timeout(300)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
    shot("mobile13")
    click("More")
    click("Settings")
    p.locator(".osData").wait_for()
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click("Today")
    for width in (390,1090,1440):
        p.set_viewport_size(dict(width=width,height=900))
        for name in ("Planner","Focus","Goals","Habits","Journal","Notes","Wellness","Finance","Analytics","Copilot","Settings","Today"):
            if width<1081 and name not in ("Today","Habits","Planner","Journal"):click("More")
            click(name)
            p.wait_for_timeout(180)
            if p.evaluate("document.documentElement.scrollWidth>innerWidth"):
                print("overflow",width,name,p.evaluate("Array.from(document.querySelectorAll('main *')).filter(el=>el.getBoundingClientRect().right>innerWidth).slice(0,5).map(el=>el.className)"),flush=True)
                errors.append(name+" overflow at "+str(width))
    p.evaluate("navigator.serviceWorker.ready")
    urls=p.evaluate("async()=> (await Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).map(x=>x.url)))).flat()")
    assert any("index.html" in u for u in urls) and not any("/api/" in u for u in urls)
    p.unroute("**/api/**")
    p.context.set_offline(True)
    p.reload()
    p.get_by_text("Life OS is offline").wait_for()
    assert not errors,errors
    print("Passed sidebar, reminders, customization, priorities, weather, quick create, search, profile, restore, mobile and offline cache")
    browser.close()
