using MailKit;
using MailKit.Security;
using MimeKit;
using System.Net.Mail;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Npgsql;
using OtpNet;

record Change(string? Password = null, string? NewPassword = null, string? Otp = null, string? Email = null,
    string? Token = null, Guid? Session = null, int Hours = 0, bool Remember = false, string? Confirm = null);

sealed class Access(NpgsqlDataSource source, IDataProtectionProvider keys, IConfiguration config, bool google, string? publicUrl)
{
    readonly PasswordHasher<string> hasher = new();
    readonly string dummy = new PasswordHasher<string>().HashPassword("", Guid.NewGuid().ToString());
    static Guid Owner(HttpContext c) => Guid.Parse(c.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    static Guid Sid(HttpContext c) => Guid.Parse(c.User.FindFirstValue("sid")!);
    static string Device(HttpContext c)
    {
        var ua = c.Request.Headers.UserAgent.ToString();
        return ua[..Math.Min(ua.Length, 180)];
    }
    static IResult Error(string error, int status = 400) => Results.Json(new { error }, statusCode: status);
    static string Secret() => Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
    static string Digest(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    IDataProtector Protector(Guid id) => keys.CreateProtector("LifeOS.Authenticator.v1", id.ToString());
    public async Task Init(WebApplication app)
    {
        await using var cmd = source.CreateCommand("""
        ALTER TABLE lifeos_accounts
          ADD COLUMN IF NOT EXISTS verified_email text,
          ADD COLUMN IF NOT EXISTS google_subject text,
          ADD COLUMN IF NOT EXISTS otp_secret text,
          ADD COLUMN IF NOT EXISTS backup_digest text,
          ADD COLUMN IF NOT EXISTS otp_pending text,
          ADD COLUMN IF NOT EXISTS otp_expiry timestamptz,
          ADD COLUMN IF NOT EXISTS last_step bigint DEFAULT -1,
          ADD COLUMN IF NOT EXISTS session_hours integer NOT NULL DEFAULT 8;
        CREATE UNIQUE INDEX IF NOT EXISTS lifeos_email_unique ON lifeos_accounts(verified_email);
        CREATE UNIQUE INDEX IF NOT EXISTS lifeos_google_unique ON lifeos_accounts(google_subject);
        ALTER TABLE lifeos_sessions
          ADD COLUMN IF NOT EXISTS device text NOT NULL DEFAULT 'Earlier session',
          ADD COLUMN IF NOT EXISTS started timestamptz NOT NULL DEFAULT now();
        CREATE INDEX IF NOT EXISTS lifeos_device_owner ON lifeos_sessions(account_id);
        CREATE TABLE IF NOT EXISTS lifeos_events(
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          account_id uuid NOT NULL REFERENCES lifeos_accounts(id) ON DELETE CASCADE,
          happened timestamptz NOT NULL DEFAULT now(), event text NOT NULL,device text NOT NULL,
          warning boolean NOT NULL DEFAULT false,seen boolean NOT NULL DEFAULT false);
        CREATE INDEX IF NOT EXISTS lifeos_events_owner ON lifeos_events(account_id,id DESC);
        CREATE TABLE IF NOT EXISTS lifeos_links(
          account_id uuid NOT NULL REFERENCES lifeos_accounts(id) ON DELETE CASCADE,
          purpose text NOT NULL, digest text NOT NULL UNIQUE, email text NOT NULL,
          expires timestamptz NOT NULL, PRIMARY KEY(account_id,purpose));
        DELETE FROM lifeos_links WHERE expires<=now();
        DELETE FROM lifeos_events WHERE happened<now()-interval '90 days';
        """);
        await cmd.ExecuteNonQueryAsync();
        app.MapGet("/api/security", (Delegate)Overview).RequireAuthorization();
        app.MapPost("/api/security/{action}", Manage).RequireAuthorization().RequireRateLimiting("manage");
        app.MapPost("/api/recovery/{kind}", Recover).RequireRateLimiting("mail");
        if (!google) return;
        app.MapGet("/api/google/start", (HttpContext c, bool? link) =>
        {
            var props = new AuthenticationProperties { RedirectUri = "/#google" };
            if (link == true)
            {
                if (c.User.Identity?.IsAuthenticated != true) return Results.Unauthorized();
                props.Items["link"] = Sid(c).ToString();
                props.RedirectUri = "/#link";
            }
            return Results.Challenge(props, ["Google"]);
        }).RequireRateLimiting("auth");
        app.MapPost("/api/google/finish", async (HttpContext c, Change x) =>
        {
            var ext = await c.AuthenticateAsync("External");
            if (ext.Properties?.Items.ContainsKey("link") != false ||
                ext.Principal?.FindFirstValue(ClaimTypes.NameIdentifier) is not string sub) return Results.Unauthorized();
            return await Login(c, "", new Credentials("", "", null, x.Otp, x.Remember), false, false, sub);
        }).RequireRateLimiting("auth");
    }

    // Npgsql enlists commands on the same connection in its current transaction.
    static async Task<object?> Q(NpgsqlConnection db, string sql, params object[] values)
    {
        await using var q = new NpgsqlCommand(sql, db);
        foreach (var v in values) q.Parameters.AddWithValue(v);
        return await q.ExecuteScalarAsync();
    }
    static Task<object?> Log(NpgsqlConnection db, Guid id, string action, HttpContext c, bool warning = false) =>
        Q(db, "INSERT INTO lifeos_events(account_id,event,device,warning) VALUES($1,$2,$3,$4)", id, action, Device(c), warning);
    static Task<object?> Revoke(NpgsqlConnection db, Guid id) => Q(db, "DELETE FROM lifeos_sessions WHERE account_id=$1", id);
    static Task<object?> ClearLinks(NpgsqlConnection db, Guid id) => Q(db, "DELETE FROM lifeos_links WHERE account_id=$1", id);

    // Called under an account row lock. One use per time step.
    async Task<bool> CheckOtp(NpgsqlConnection db, Guid id, string? code, bool setup = false)
    {
        var encrypted = await Q(db, setup ?
            "SELECT otp_pending FROM lifeos_accounts WHERE id=$1 AND otp_expiry>now() AND otp_secret IS NULL" :
            "SELECT otp_secret FROM lifeos_accounts WHERE id=$1", id);
        if (encrypted is not string secret) return !setup && encrypted == DBNull.Value;
        if (!setup && code is { Length: 32 })
        {
            if (await Q(db, "UPDATE lifeos_accounts SET otp_secret=NULL,otp_pending=NULL,backup_digest=NULL,last_step=-1 WHERE id=$1 AND backup_digest=$2 RETURNING id", id, Digest(code.ToUpperInvariant())) == null) return false;
            await Revoke(db, id);
            await ClearLinks(db, id);
            await Q(db, "INSERT INTO lifeos_events(account_id,event,device,warning) VALUES ($1,'Recovery code used · set up your authenticator again','Account recovery',true)", id);
            return true;
        }
        if (code is not { Length: 6 } || !code.All(char.IsAsciiDigit)) return false;
        var totp = new Totp(Base32Encoding.ToBytes(Protector(id).Unprotect(secret)));
        if (!totp.VerifyTotp(code, out long step, new VerificationWindow(1, 1))) return false;
        return await Q(db, "UPDATE lifeos_accounts SET last_step=$2 WHERE id=$1 AND last_step<$2 RETURNING id", id, step) != null;
    }
    public async Task<IResult> Login(HttpContext c, string user, Credentials input, bool register, bool import, string? subject = null)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        Guid id;
        if (register)
        {
            id = Guid.NewGuid();
            if (await Q(db, """
                INSERT INTO lifeos_accounts(id,username,password_hash,imported,state)
                VALUES ($1,$2,$3,$4,CASE WHEN $4 THEN (SELECT state FROM lifeos_workspace WHERE id=1) ELSE NULL END)
                ON CONFLICT DO NOTHING RETURNING id
                """, id, user, hasher.HashPassword(user, input.Password), import) == null)
                return Error("Username already used or planner already claimed.", 409);
        }
        else
        {
            var lookup = subject != null
                ? "SELECT id FROM lifeos_accounts WHERE google_subject=$1 FOR UPDATE"
                : user.Contains('@')
                    ? "SELECT id FROM lifeos_accounts WHERE verified_email=$1 FOR UPDATE"
                    : "SELECT id FROM lifeos_accounts WHERE username=$1 FOR UPDATE";
            var found = await Q(db, lookup, subject ?? user);
            if (found is not Guid owner)
            {
                if (subject == null) hasher.VerifyHashedPassword(user, dummy, input.Password);
                return Error(subject == null ? "Check your username or verified email and your Life OS password." : "Link Google from Security first.", 401);
            }
            id = owner;
            // Use the canonical account name for password verification and session claims.
            user = (string)(await Q(db, "SELECT username FROM lifeos_accounts WHERE id=$1", id))!;
            if (subject == null)
            {
                var hash = (string)(await Q(db, "SELECT password_hash FROM lifeos_accounts WHERE id=$1", id))!;
                if (hasher.VerifyHashedPassword(user, hash, input.Password) == PasswordVerificationResult.Failed)
                {
                    await Log(db, id, "Failed password sign-in", c, true);
                    await tx.CommitAsync();
                    return Error("Check your username or verified email and your Life OS password.", 401);
                }
            }

            if (!await CheckOtp(db, id, input.Otp))
            {
                if (!string.IsNullOrEmpty(input.Otp))
                {
                    await Log(db, id, "Failed authenticator sign-in", c, true);
                    await tx.CommitAsync();
                }
                return Results.Json(new { otp = true, error = "Enter a fresh six-digit authenticator code." }, statusCode: 401);
            }
        }
        var sid = Guid.NewGuid();
        var hours = (int)(await Q(db, "SELECT session_hours FROM lifeos_accounts WHERE id=$1", id))!;
        var expiry = DateTimeOffset.UtcNow.AddHours(input.Remember ? hours : Math.Min(hours, 8));
        bool unfamiliar = !register && (bool)(await Q(db, """
           SELECT NOT EXISTS(SELECT FROM lifeos_events WHERE account_id=$1 AND device=$2 AND event LIKE 'Signed in%')
           AND EXISTS(SELECT FROM lifeos_events WHERE account_id=$1 AND event LIKE 'Signed in%')
           """, id, Device(c)))!;
        await Q(db, "INSERT INTO lifeos_sessions(id,account_id,expires_at,device) VALUES($1,$2,$3,$4)", sid, id, expiry.UtcDateTime, Device(c));
        await Log(db, id, "Signed in" + (subject == null ? "" : " via Google") + (unfamiliar ? " · unfamiliar browser" : ""), c, unfamiliar);
        await tx.CommitAsync();
        var principal = new ClaimsPrincipal(new ClaimsIdentity(new[]{
            new Claim(ClaimTypes.NameIdentifier,id.ToString()),new Claim(ClaimTypes.Name,user),new Claim("sid",sid.ToString())}, "Cookies"));
        await c.SignInAsync("Cookies", principal, new AuthenticationProperties { IsPersistent = input.Remember, ExpiresUtc = expiry, AllowRefresh = false });
        if (subject != null) await c.SignOutAsync("External");
        return Results.NoContent();
    }

    public bool Mail => !string.IsNullOrWhiteSpace(config["Mail:ResendKey"]) && !string.IsNullOrWhiteSpace(config["Mail:From"])
        || !string.IsNullOrWhiteSpace(config["Mail:Host"]) && !string.IsNullOrWhiteSpace(config["Mail:From"])
        || publicUrl == null && !string.IsNullOrWhiteSpace(config["Mail:LocalPickup"]);
    async Task Send(string address, string purpose, string token)
    {
        var stage = "configuration";
        try
        {
            var link = (publicUrl ?? "http://127.0.0.1:5184") + "/#" + purpose + "=" + token;
            var title = purpose == "verify" ? "Verify your Life OS email" : "Reset your Life OS password";
            var body = title + " within 20 minutes.\n\n" + link + "\n\nIf you did not request this, ignore this email.";
            var from = config["Mail:From"] ?? "lifeos@localhost";
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(45));
            var ct = timeout.Token;
            if (publicUrl == null && config["Mail:LocalPickup"] is { Length: > 0 } folder)
            {
                stage = "local pickup";
                using var mail = new MailMessage(from, address, title, body);
                using var pickup = new SmtpClient
                {
                    DeliveryMethod = SmtpDeliveryMethod.SpecifiedPickupDirectory,
                    PickupDirectoryLocation = Path.GetFullPath(folder)
                };
                await pickup.SendMailAsync(mail, ct);
                return;
            }

            if (config["Mail:ResendKey"] is { Length: > 0 } key)
            {
                stage = "HTTPS email submission";
                using var clientHttp = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false });
                clientHttp.DefaultRequestHeaders.Authorization = new("Bearer", key);
                using var result = await clientHttp.PostAsJsonAsync("https://api.resend.com/emails",
                    new { from, to = new[] { address }, subject=title, text=body }, ct);
                result.EnsureSuccessStatusCode();
                return;
            }
            using var message = new MimeMessage();
            message.From.Add(MailboxAddress.Parse(from));
            message.To.Add(MailboxAddress.Parse(address));
            message.Subject = title;
            message.Body = new TextPart("plain") { Text = body };
            var port = config.GetValue("Mail:Port", 587);
            var tls = config.GetValue("Mail:ImplicitTls", port == 465)
                ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls;
            using var client = new MailKit.Net.Smtp.SmtpClient();
            stage = "connection and TLS";
            await client.ConnectAsync(config["Mail:Host"]!, port, tls, ct);
            if (config["Mail:Username"] is { Length: > 0 } name)
            {
                stage = "authentication";
                await client.AuthenticateAsync(name, config["Mail:Password"] ?? "", ct);
            }
            stage = "message submission";
            await client.SendAsync(message, ct);
            Console.WriteLine("Account email accepted by SMTP server.");
            stage = "disconnect after acceptance";
            await client.DisconnectAsync(true, ct);
        }
        catch (Exception e)
        {
            // SMTP responses can contain addresses. Log only the stage and error class.
            Console.Error.WriteLine($"Account mail error during {stage}: {e.GetType().Name}");
        }
    }
    static Task<object?> StoreLink(NpgsqlConnection db, Guid id, string kind, string email, string token) =>
        Q(db, """
        INSERT INTO lifeos_links(account_id,purpose,email,digest,expires) VALUES($1,$2,$3,$4,now()+interval '20 minutes')
        ON CONFLICT(account_id,purpose) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,email=excluded.email
        """, id, kind, email, Digest(token));
    async Task<IResult> Recover(string kind, Change x, HttpContext c)
    {
        if (!Mail) return Error("Email service not configured.", 503);
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        if (kind == "forgot")
        {
            var email = x.Email?.Trim().ToLowerInvariant() ?? "";
            if (email.Length <= 254 && await Q(db, "SELECT id FROM lifeos_accounts WHERE verified_email=$1 FOR UPDATE", email) is Guid account)
            {
                var secret = Secret();
                await StoreLink(db, account, "reset", email, secret);
                await Log(db, account, "Password reset requested", c, true);
                await tx.CommitAsync();
                _ = Task.Run(() => Send(email, "reset", secret));
            }
            return Results.NoContent();
        }
        if (kind is not ("reset" or "verify") || x.Token is not { Length: 64 }) return Error("Invalid link.");
        var digest = Digest(x.Token);
        if (await Q(db, "SELECT a.id FROM lifeos_accounts a JOIN lifeos_links l ON l.account_id=a.id WHERE l.digest=$1 AND l.purpose=$2 FOR UPDATE OF a", digest, kind) is not Guid id ||
            await Q(db, "DELETE FROM lifeos_links WHERE digest=$1 AND account_id=$2 AND expires>now() RETURNING email", digest, id) is not string emailToUse)
            return Error("This link is invalid or expired.");
        if (kind == "verify")
        {
            try { await Q(db, "UPDATE lifeos_accounts SET verified_email=$2 WHERE id=$1", id, emailToUse); }
            catch (PostgresException e) when (e.SqlState == "23505") { return Error("This address cannot be linked."); }
            await Log(db, id, "Recovery email verified", c);
        }
        else
        {
            if (x.NewPassword is not { Length: >= 12 and <= 128 }) return Error("Use 12–128 characters.");
            if (!await CheckOtp(db, id, x.Otp)) return Error("Enter a fresh authenticator code.");
            await Q(db, "UPDATE lifeos_accounts SET password_hash=$2,otp_pending=NULL WHERE id=$1", id, hasher.HashPassword("", x.NewPassword));
            await Revoke(db, id);
            await Log(db, id, "Password reset · sessions closed", c, true);
        }
        await ClearLinks(db, id);
        await tx.CommitAsync();
        return Results.NoContent();
    }
    async Task<IResult> Overview(HttpContext c)
    {
        var id = Owner(c);
        if (c.Request.Headers["X-Workspace"] != id.ToString()) return Results.Conflict();
        await using var db = await source.OpenConnectionAsync();
        var data = await Q(db, """
          SELECT json_build_object('email',verified_email,'linked',google_subject IS NOT NULL,
           'pending', (SELECT email FROM lifeos_links WHERE account_id=$1 AND purpose='verify' AND expires>now()),
           'mfa',otp_secret IS NOT NULL,'hours',session_hours,
           'sessions',coalesce((SELECT json_agg(json_build_object('id',s.id,'current',s.id=$2,'device',device,
           'start',started,'expires',expires_at) ORDER BY started DESC)
           FROM lifeos_sessions s WHERE account_id=$1 AND expires_at>now()),'[]'),
           'events',coalesce((SELECT json_agg(e) FROM (
           SELECT happened,event,device,warning,seen FROM lifeos_events
           WHERE account_id=$1 ORDER BY id DESC LIMIT 50) e),'[]'))::text
          FROM lifeos_accounts WHERE id=$1
          """, id, Sid(c));
        if (data is not string json) return Results.Unauthorized();
        return Results.Ok(new { account = JsonSerializer.Deserialize<JsonElement>(json), google, mail = Mail });
    }
    async Task<IResult> Manage(string action, Change x, HttpContext c)
    {
        var id = Owner(c);
        if (c.Request.Headers["X-Workspace"] != id.ToString()) return Results.Conflict();
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        if (await Q(db, "SELECT password_hash FROM lifeos_accounts WHERE id=$1 FOR UPDATE", id) is not string hash ||
           await Q(db, "SELECT 1 FROM lifeos_sessions WHERE id=$1 AND account_id=$2 AND expires_at>now()", Sid(c), id) == null)
            return Results.Unauthorized();
        if (action == "seen")
        {
            await Q(db, "UPDATE lifeos_events SET seen=true WHERE account_id=$1 AND warning", id);
            await tx.CommitAsync();
            return Results.NoContent();
        }
        if (action is "revoke" or "all")
        {
            if (action == "revoke" && x.Session != Sid(c))
            {
                if (await Q(db, "DELETE FROM lifeos_sessions WHERE id=$1 AND account_id=$2 RETURNING id", x.Session ?? Guid.Empty, id) == null) return Results.NotFound();
                await Log(db, id, "Remote session revoked", c);
            }
            else
            {
                if (action == "all") await Revoke(db, id);
                else await Q(db, "DELETE FROM lifeos_sessions WHERE id=$1", Sid(c));
                await Log(db, id, action == "all" ? "Signed out everywhere" : "Signed out", c);
                await c.SignOutAsync("Cookies");
                if (google) await c.SignOutAsync("External");
            }
            await tx.CommitAsync();
            return Results.NoContent();
        }
        if (x.Password is not { Length: >= 12 and <= 128 } ||
           hasher.VerifyHashedPassword("", hash, x.Password) == PasswordVerificationResult.Failed ||
           (action != "enable" && ((action != "disable" && x.Otp is { Length: 32 }) || !await CheckOtp(db, id, x.Otp))))
        {
            await Log(db, id, "Security change rejected", c, true);
            await tx.CommitAsync();
            return Error("Check the current password and use a fresh authenticator code if enabled.", 403);
        }
        string label;
        bool signOut = false;
        string? recovery = null;
        switch (action)
        {
            case "resend":
            case "email":
                if (!Mail) return Error("Configure email first.");
                var email = action == "resend"
                    ? await Q(db, "SELECT email FROM lifeos_links WHERE account_id=$1 AND purpose='verify' AND expires>now()", id) as string
                    : x.Email?.Trim().ToLowerInvariant();
                if (action == "resend" && email == null)
                    return Error("No pending verification. Refresh Security and enter your email again.");
                if (email is not { Length: > 3 and <= 254 } || !MailAddress.TryCreate(email, out var addr) || addr.Address != email)
                    return Error("Enter a valid email address.");
                var token = Secret();
                await StoreLink(db, id, "verify", email, token);
                await Log(db, id, "Email verification requested", c);
                await tx.CommitAsync();
                _ = Task.Run(() => Send(email, "verify", token));
                return Results.NoContent();
            case "begin":
                var secret = Base32Encoding.ToString(KeyGeneration.GenerateRandomKey(20));
                if (await Q(db, "UPDATE lifeos_accounts SET otp_pending=$2,otp_expiry=now()+interval '10 minutes' WHERE id=$1 AND otp_secret IS NULL RETURNING id", id, Protector(id).Protect(secret)) == null)
                    return Error("Authenticator already enabled.");
                await tx.CommitAsync();
                return Results.Ok(new { secret });
            case "enable":
                if (!await CheckOtp(db, id, x.Otp, true)) return Error("Invalid or expired setup code.");
                recovery = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
                await Q(db, "UPDATE lifeos_accounts SET otp_secret=otp_pending,otp_pending=NULL,backup_digest=$2 WHERE id=$1", id, Digest(recovery));
                await Q(db, "DELETE FROM lifeos_sessions WHERE account_id=$1 AND id<>$2", id, Sid(c));
                label = "Two-factor sign-in enabled";
                break;
            case "disable":
                await Q(db, "UPDATE lifeos_accounts SET otp_secret=NULL,otp_pending=NULL,backup_digest=NULL,last_step=-1 WHERE id=$1", id);
                label = "Two-factor sign-in disabled";
                signOut = true;
                break;
            case "hours":
                if (x.Hours is not (1 or 8 or 24 or 168 or 720)) return Error("Invalid duration.");
                await Q(db, "UPDATE lifeos_accounts SET session_hours=$2 WHERE id=$1", id, x.Hours);
                await Q(db, "UPDATE lifeos_sessions SET expires_at=least(expires_at,now()+$2::integer * interval '1 hour') WHERE account_id=$1", id, x.Hours);
                label = "Session limit updated";
                break;
            case "password":
                if (x.NewPassword is not { Length: >= 12 and <= 128 } || x.NewPassword == x.Password) return Error("Choose a different password of 12–128 characters.");
                await Q(db, "UPDATE lifeos_accounts SET password_hash=$2,otp_pending=NULL WHERE id=$1", id, hasher.HashPassword("", x.NewPassword));
                label = "Password changed";
                signOut = true;
                break;
            case "link":
                if (!google) return Error("Google not configured.");
                var ext = await c.AuthenticateAsync("External");
                if (ext.Properties?.GetString("link") != Sid(c).ToString() ||
                    ext.Principal?.FindFirstValue(ClaimTypes.NameIdentifier) is not string subject)
                    return Error("Start Google linking again.");
                try
                {
                    if (await Q(db, "UPDATE lifeos_accounts SET google_subject=$2 WHERE id=$1 AND google_subject IS NULL RETURNING id", id, subject) == null)
                        return Error("Unlink the existing Google account first.");
                }
                catch (PostgresException e) when (e.SqlState == "23505") { return Error("Google account already linked."); }
                await c.SignOutAsync("External");
                label = "Google sign-in linked";
                break;
            case "unlink":
                await Q(db, "UPDATE lifeos_accounts SET google_subject=NULL WHERE id=$1", id);
                signOut = true;
                label = "Google sign-in removed";
                break;
            case "delete":
                if (x.Confirm != "DELETE") return Error("Type DELETE to confirm.");
                if (await Q(db, "DELETE FROM lifeos_accounts WHERE id=$1 RETURNING imported", id) is true)
                    await Q(db, "UPDATE lifeos_workspace SET state=NULL WHERE id=1");
                await tx.CommitAsync();
                await c.SignOutAsync("Cookies");
                if (google) await c.SignOutAsync("External");
                return Results.NoContent();
            default: return Results.NotFound();
        }
        if (action != "hours") await ClearLinks(db, id);
        if (signOut)
        {
            await Revoke(db, id);
            await c.SignOutAsync("Cookies");
            if (google) await c.SignOutAsync("External");
        }
        await Log(db, id, label, c);
        await tx.CommitAsync();
        return Results.Ok(new { recovery, signOut });
    }
}
