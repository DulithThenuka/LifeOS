"""Serve api/wwwroot locally on port 5184. All API calls use synthetic fixtures."""
from datetime import date, timedelta
import os, random
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("LIFEOS_BROWSER"))
    p=browser.new_page(viewport={"width":1440,"height":1100})
    p.set_default_timeout(7000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    def click(s):p.get_by_role("button",name=s,exact=True).first.click()
    rng=random.Random(32)
    anchor=date(2026,12,20)
    p.clock.set_fixed_time("2026-12-21T08:00:00Z")
    state=dict(name="Test",version=2,dark=False,labels=[],days={},habits=[
        dict(id=i,name=n,ic="water",target=1,step=1,unit="day") for i,n in enumerate(["Water","Reading","Movement","Mindfulness"])])
    links=dict(task="",note="",goal="",title="Private intention")
    state["focus"]=dict(links=links,active=None,mode="Focus",history=[],durations={"Focus":25,"Short break":5,"Long break":15})
    note=dict(id="n",title="Private title",body="Private note",path="",tags="",subject="",pin=False,star=False,links=[],goal="",updated=str(anchor))
    state["brain"]=dict(notes=[note],subjects=[],cards=[dict(id=str(j),note="n",q="Q",a="A",due=str(anchor),stage=1,reviews=[]) for j in range(8)])
    for i in range(355):
        if i>7 and rng.random()<.21:continue
        day=str(anchor-timedelta(days=i))
        tasks=[dict(id=j,title="Private task",kind="Focus",min=25,time=None,done=rng.random()<.75) for j in range(rng.randint(2,7))]
        log=dict(meals=[],sessions=[],workouts=[])
        if rng.random()<.74:log["sleep"]=dict(bed=1380,wake=rng.randint(330,490),quality=4)
        state["days"][day]=dict(tasks=tasks,values={str(j):rng.choice([1,1,1,0]) for j in range(4)},mood="",note="Private journal" if rng.random()<.36 else "",wellbeing=log)
        if rng.random()<.61:
            for card in state["brain"]["cards"][:rng.randint(2,8)]:card["reviews"].append({"day":day,"pass":rng.random()<.7})
        if i<7 or rng.random()<.69:
            n=rng.randint(15,60)
            state["focus"]["history"].append(dict(**links,id=str(i),day=day,time="10:00",minutes=n,interruptions=0,buckets=[dict(day=day,hour=9,ms=n*60000)]))
    snap=dict(owner="fixture",username="Test",state=state,revision=1)
    calls=[]
    def api(route):
        req=route.request
        if req.url.endswith("/workspace"):
            if req.method=="PUT":
                snap["state"]=req.post_data_json["state"]
                snap["revision"]+=1
            route.fulfill(json=snap)
        elif req.url.endswith("/assistant"):
            calls.append(req.post_data)
            route.fulfill(json={"text":"Test analysis"})
        elif req.url.endswith("/finance"):
            assert req.headers["x-workspace"]=="fixture"
            route.fulfill(json={"state":{"bills":[],"goals":[],"budgets":[],"wallets":[dict(id="a",opening=0,currency="LKR"),dict(id="b",opening=0,currency="USD")],"entries":[dict(wallet="a",date=str(anchor),kind="Expense",amount=186000),dict(wallet="b",date=str(anchor),kind="Expense",amount=750)]}})
        else:route.fulfill(json={})
    p.route("**/api/**",api)
    p.goto("http://127.0.0.1:5184/")
    click("Analytics")
    click("Earlier period")
    p.get_by_text("7 of 7 days active").wait_for()
    p.wait_for_timeout(900)
    capture=os.getenv("QA_CAPTURE")
    if capture:p.screenshot(path="../a12.png",full_page=True)
    p.get_by_label("Chart metric").select_option("Reviews")
    p.get_by_label("Balance area").select_option("3")
    with p.expect_download() as f:click("↓ Download PDF")
    assert open(f.value.path(),"rb").read(5)==b"%PDF-"
    if capture:f.value.save_as("../test12.pdf")
    p.get_by_text("LKR 1,860.00",exact=True).wait_for()
    p.get_by_label("Report currency").select_option("USD")
    p.get_by_text("USD 7.50",exact=True).wait_for()
    click("Ask locally")
    assert not calls
    click("Generate AI report")
    p.get_by_text("Groq · Test analysis").wait_for()
    assert "Private" not in calls[0] and "spent" not in calls[0]
    click("Year")
    p.get_by_text("Year in review",exact=True).wait_for()
    click("Month")
    click("Change theme")
    p.set_viewport_size({"width":390,"height":844})
    p.evaluate("window.scrollTo(0,0)")
    p.wait_for_timeout(850)
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if capture:p.screenshot(path="../m12.png")
    p.get_by_role("button",name="Explore "+str(anchor)).first.click()
    p.get_by_text("Focus by hour",exact=True).wait_for()
    click("Widgets")
    p.locator(".laOptions").get_by_text("Habits",exact=True).click()
    p.wait_for_timeout(450)
    assert snap["state"]["hiddenWidgets"]==["Habits"]
    p.reload()
    click("More")
    click("Analytics")
    assert p.locator(".laHabits").count()==0
    snap.update(state=None,owner="fixture")
    p.reload()
    click("More")
    click("Analytics")
    p.locator(".laHabits").wait_for()
    p.get_by_text("Your first entry awaits").wait_for()
    assert not errors,errors
    browser.close()
    print("Passed analytics dates, charts, heatmap, PDF, privacy, mobile and widget persistence")
