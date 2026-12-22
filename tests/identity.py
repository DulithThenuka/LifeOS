"""Run only with a disposable local database and private Mail__LocalPickup folder."""
import email, os, time, re, secrets
from pathlib import Path
import requests, pyotp

url="http://127.0.0.1:5184/api/"
folder=Path(os.environ["Mail__LocalPickup"])
def session(agent):
    client=requests.Session()
    client.headers.update({"X-LifeOS":"3","User-Agent":agent})
    return client
def send(c,path,status=204,**data):
    r=c.post(url+path,json=data,timeout=10)
    assert r.status_code==status,(path,r.status_code)
    return r
def token(kind, previous=None):
    for _ in range(50):
        for f in folder.glob("*.eml"):
            body=email.message_from_bytes(f.read_bytes()).get_payload(decode=True).decode()
            m=re.search("#"+kind+"=([A-F0-9]{64})",body)
            if m and m[1]!=previous:return m[1]
        time.sleep(.15)
    raise RuntimeError("Missing test mail")
a,b=session("First browser"),session("Second browser")
creds=dict(username="u"+secrets.token_hex(7),password=secrets.token_hex(15))
pwd=creds["password"]
send(a,"auth/register",**creds)
owner=a.get(url+"workspace").json()["owner"]
a.headers["X-Workspace"]=owner
send(b,"auth/login",remember=True,**creds)
assert next(iter(b.cookies)).expires
assert a.get(url+"security").json()["account"]["events"][0]["warning"]
b.headers["X-Workspace"]="wrong"
send(b,"security/all",409)
b.headers["X-Workspace"]=owner
send(a,"security/hours",200,hours=24,password=pwd)
device=next(s for s in a.get(url+"security").json()["account"]["sessions"] if not s["current"])
send(a,"security/revoke",session=device["id"])
assert b.get(url+"workspace").status_code==401
address="user@example.invalid"
send(a,"security/email",password=pwd,email=address)
old=token("verify")
assert a.get(url+"security").json()["account"]["pending"]==address
send(b,"auth/login",401,username=address,password=pwd)
send(a,"security/resend",password=pwd,email="other@example.invalid")
verify=token("verify",old)
send(a,"recovery/verify",400,token=old)
send(a,"recovery/verify",token=verify)
send(a,"recovery/verify",400,token=verify)
send(a,"security/resend",400,password=pwd)
send(b,"auth/login",username=address.upper(),password=pwd)
record=b.get(url+"workspace").json()
assert record["owner"]==owner and record["username"]==creds["username"]
send(b,"recovery/forgot",email=address)
reset=token("reset")
new=secrets.token_hex(15)
send(b,"recovery/reset",token=reset,newPassword=new)
send(b,"recovery/reset",400,token=reset,newPassword=new)
assert a.get(url+"workspace").status_code==401
send(a,"auth/login",401,**creds)
creds["password"]=new
send(a,"auth/login",**creds)
send(a,"security/password",200,password=new,newPassword=pwd)
assert a.get(url+"workspace").status_code==401
creds["password"]=pwd
send(a,"auth/login",**creds)
secret=send(a,"security/begin",200,password=pwd).json()["secret"]
otp=pyotp.TOTP(secret)
code=otp.now()
backup=send(a,"security/enable",200,password=pwd,otp=code).json()["recovery"]
send(b,"auth/login",401,username=address,password=pwd)
send(b,"auth/login",401,otp=code,**creds)
send(b,"auth/login",otp=backup,**creds)
assert a.get(url+"workspace").status_code==401
secret=send(b,"security/begin",200,password=pwd).json()["secret"]
otp=pyotp.TOTP(secret)
code=otp.now()
send(b,"security/enable",200,password=pwd,otp=code)
send(b,"security/all")
assert a.get(url+"workspace").status_code==401
send(b,"auth/login",401,otp=backup,**creds)
while otp.now()==code:time.sleep(.25)
send(b,"auth/login",otp=otp.now(),**creds)
second=otp.now()
while otp.now()==second:time.sleep(.25)
send(b,"security/delete",password=pwd,otp=otp.now(),confirm="DELETE")
assert b.get(url+"workspace").status_code==401
send(b,"auth/login",401,**creds)
print("Passed email verification, reset, session revocation, replay prevention, OTP, backup, password and deletion")
