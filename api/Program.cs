using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;
using NpgsqlTypes;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;
var origin = cfg["LifeOS:PublicUrl"]?.TrimEnd('/');
var cloud = cfg.GetValue<bool>("Cloud:Render");
if (cloud && string.IsNullOrEmpty(origin) && cfg["RENDER_EXTERNAL_HOSTNAME"] is { Length: >0 } host)
    origin = "https://" + host;
if (cloud && string.IsNullOrWhiteSpace(origin)) throw new InvalidOperationException("Missing public HTTPS origin.");
var localHttps = cfg.GetValue<bool>("LifeOS:LocalHttps");
if (localHttps && !string.IsNullOrWhiteSpace(origin))
    throw new InvalidOperationException("Select local HTTPS or a hosted public URL, not both.");
if (localHttps) origin = "https://localhost:8443";
var hosted = !string.IsNullOrWhiteSpace(origin);
if (hosted && !localHttps && (!Uri.TryCreate(origin, UriKind.Absolute, out var uri) || uri.Scheme != "https" ||
    uri.GetLeftPart(UriPartial.Authority) != origin || !cloud && !File.Exists(cfg["Kestrel:Certificates:Default:Path"])))
    throw new InvalidOperationException("Provide a canonical HTTPS origin and certificate.");
builder.Services.AddSignalR(o => o.MaximumReceiveMessageSize = 2048);
builder.WebHost.UseUrls(cloud ? $"http://0.0.0.0:{cfg.GetValue("PORT",10000)}" : localHttps ? "https://localhost:8443" : hosted ? "https://0.0.0.0:8443" : "http://127.0.0.1:5184");
builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Warning);
var google = hosted && !string.IsNullOrWhiteSpace(cfg["Google:ClientId"]) && !string.IsNullOrWhiteSpace(cfg["Google:ClientSecret"]);
builder.Services.AddDataProtection();
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 5_000_000);
var connection = builder.Configuration.GetConnectionString("LifeOS")
    ?? throw new InvalidOperationException("Set ConnectionStrings__LifeOS or run Start.ps1.");
if (cloud && new NpgsqlConnectionStringBuilder(connection).SslMode != SslMode.VerifyFull)
    throw new InvalidOperationException("Use SSL Mode=VerifyFull for the cloud database.");
await using var source = NpgsqlDataSource.Create(connection);
builder.Services.AddSingleton(source);
if (cloud) await Cloud.Configure(builder.Services, cfg, source);
await using (var init = source.CreateCommand("""
    CREATE TABLE IF NOT EXISTS lifeos_workspace (
      id smallint PRIMARY KEY CHECK (id=1), revision bigint NOT NULL DEFAULT 0,
      state jsonb, updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS lifeos_accounts (
      id uuid PRIMARY KEY, username text NOT NULL UNIQUE, password_hash text NOT NULL,
      revision bigint NOT NULL DEFAULT 0, state jsonb, imported boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS lifeos_finance (
      account_id uuid PRIMARY KEY REFERENCES lifeos_accounts(id) ON DELETE CASCADE,
      revision bigint NOT NULL, state jsonb NOT NULL
    );
    ALTER TABLE lifeos_accounts ADD COLUMN IF NOT EXISTS protected_groq_key text;
    CREATE UNIQUE INDEX IF NOT EXISTS lifeos_single_import ON lifeos_accounts(imported) WHERE imported;
    CREATE TABLE IF NOT EXISTS lifeos_sessions (
      id uuid PRIMARY KEY, account_id uuid NOT NULL REFERENCES lifeos_accounts(id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL
    );
    DELETE FROM lifeos_sessions WHERE expires_at<=now();
    """))
    await init.ExecuteNonQueryAsync();

const string scheme = CookieAuthenticationDefaults.AuthenticationScheme;
var auth = builder.Services.AddAuthentication(scheme).AddCookie(o =>
{
    o.Cookie.Name = "lifeos.session.v3";
    o.Cookie.HttpOnly = true;
    o.Cookie.SecurePolicy = hosted ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
    o.Cookie.SameSite = SameSiteMode.Strict;
    o.ExpireTimeSpan = TimeSpan.FromHours(8);
    o.SlidingExpiration = false;
    o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
    o.Events.OnValidatePrincipal = async c =>
    {
        await using var q = source.CreateCommand("SELECT 1 FROM lifeos_sessions WHERE id=$1 AND account_id=$2 AND expires_at>now()");
        q.Parameters.AddWithValue(Guid.Parse(c.Principal!.FindFirstValue("sid")!));
        q.Parameters.AddWithValue(Owner(c.Principal!));
        if (await q.ExecuteScalarAsync() == null) c.RejectPrincipal();
    };
});
if (google)
{
    auth.AddCookie("External", o =>
    {
        o.Cookie.Name = "__Host-lifeos.external";
        o.Cookie.Path = "/";
        o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        o.Cookie.SameSite = SameSiteMode.Lax;
        o.ExpireTimeSpan = TimeSpan.FromMinutes(5);
        o.SlidingExpiration = false;
    }).AddGoogle(o =>
    {
        o.SignInScheme = "External";
        o.ClientId = cfg["Google:ClientId"]!;
        o.ClientSecret = cfg["Google:ClientSecret"]!;
        o.UsePkce = true;
        o.SaveTokens = false;
        o.Events.OnRemoteFailure = c => { c.HandleResponse(); c.Response.Redirect("/#google-failed"); return Task.CompletedTask; };
    });
}
builder.Services.AddAuthorization();
builder.Services.AddHttpClient("groq", c => c.Timeout = TimeSpan.FromSeconds(12))
    .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddFixedWindowLimiter("assistant", options =>
    {
        options.PermitLimit = 10;
        options.Window = TimeSpan.FromMinutes(1);
    });
    foreach (var name in new[] { "auth", "manage", "mail" })
        o.AddPolicy(name, c => RateLimitPartition.GetFixedWindowLimiter(
            name + ":" + c.Connection.RemoteIpAddress,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = name == "auth" ? 15 : name == "manage" ? 24 : 8,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});
var code = Convert.ToHexString(RandomNumberGenerator.GetBytes(8));
async Task<bool> HasLegacy()
{
    await using var q = source.CreateCommand("""
        SELECT EXISTS(SELECT FROM lifeos_workspace WHERE id=1 AND state IS NOT NULL)
        AND NOT EXISTS(SELECT FROM lifeos_accounts WHERE imported)
        """);
    return (bool)(await q.ExecuteScalarAsync())!;
}
var app = builder.Build();
var access = new Access(source, app.Services.GetRequiredService<IDataProtectionProvider>(), cfg, google, origin);
await access.Init(app);
app.Use(Cloud.Observe);
if (cloud) app.Use(async (context, next) =>
{
    // Render terminates HTTPS. Trust only the pinned origin, never forwarded Host.
    if (context.Request.Path == "/live" && HttpMethods.IsGet(context.Request.Method))
    {
        await context.Response.WriteAsync("ok");
        return;
    }
    if (context.Request.Headers["X-Forwarded-Proto"] != "https") { context.Response.StatusCode=403; return; }
    context.Request.Scheme="https";
    await next();
});
if (hosted) app.UseHsts();
app.Use(async (context, next) =>
{
    var r = context.Request;
    bool accepted = hosted ? r.IsHttps && string.Equals("https://" + r.Host, origin, StringComparison.OrdinalIgnoreCase)
        : r.Host.Host is "127.0.0.1" or "localhost";
    if (r.Path.StartsWithSegments("/api/changes") && r.Headers.Origin.Count > 0 &&
        !string.Equals(r.Headers.Origin, $"{r.Scheme}://{r.Host}", StringComparison.OrdinalIgnoreCase))
        accepted = false;
    if (!accepted ||
        (r.Method is "POST" or "PUT" && r.Headers["X-LifeOS"] != "3"))
    {
        context.Response.StatusCode = 403;
        return;
    }
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers.CacheControl = "no-store";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    await next();
});
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
Cloud.Map(app);
app.MapGet("/api/health", async () =>
{
    await using var q = source.CreateCommand("SELECT 1");
    await q.ExecuteScalarAsync();
    return Results.Ok(new { service = "LifeOS", database = "connected" });
});
app.MapGet("/api/setup", async () => Results.Ok(new { invite=cloud, legacy = !hosted && await HasLegacy(), google, mail = access.Mail }));
app.MapPost("/api/auth/{actionName}", async (string actionName, Credentials input, HttpContext context) =>
{
    var user = input.Username?.Trim().ToLowerInvariant() ?? "";
    if (actionName is not ("register" or "login")) return Results.NotFound();
    var isUsername = System.Text.RegularExpressions.Regex.IsMatch(user, @"\A[a-z0-9._-]{3,32}\z");
    var isEmail = actionName == "login" && user.Length <= 254 && user.Contains('@')
        && System.Net.Mail.MailAddress.TryCreate(user, out var parsed) && parsed.Address == user;
    if (!isUsername && !isEmail)
        return Results.BadRequest(new { error = actionName == "login"
            ? "Enter your Life OS username or a valid verified email address."
            : "Choose a username with 3–32 letters (A–Z), digits, dots, underscores or hyphens." });
    if (input.Password is not { Length: >= 12 and <= 128 })
        return Results.BadRequest(new { error = "Your Life OS password must contain 12–128 characters." });
    if (cloud && actionName=="register" && input.Code != cfg["Cloud:Invite"])
        return Results.BadRequest(new {error="Check the private registration code."});
    bool import = !cloud && actionName == "register" && !string.IsNullOrWhiteSpace(input.Code);
    if (import && (hosted || input.Code!.Trim().ToUpperInvariant() != code || !await HasLegacy()))
        return Results.BadRequest(new { error = "Check the local import code." });
    return await access.Login(context, user, input, actionName == "register", import);
}).RequireRateLimiting("auth");
app.MapPost("/api/logout", async (HttpContext c) =>
{
    if (c.User.FindFirstValue("sid") is string sid)
    {
        if (c.Request.Headers["X-Workspace"] != Owner(c.User).ToString()) return Results.Conflict();
        await using var q = source.CreateCommand("""
          WITH closed AS (DELETE FROM lifeos_sessions WHERE id=$1 RETURNING account_id,device)
          INSERT INTO lifeos_events(account_id,event,device) SELECT account_id,'Signed out',device FROM closed
          """);
        q.Parameters.AddWithValue(Guid.Parse(sid));
        await q.ExecuteNonQueryAsync();
    }
    if (google) await c.SignOutAsync("External");
    await c.SignOutAsync(scheme);
    return Results.NoContent();
});
app.MapGet("/api/workspace", async (ClaimsPrincipal user, CancellationToken ct) =>
{
    await using var q = source.CreateCommand("""
        SELECT json_build_object('owner',id,'username',username,'revision',revision,'state',state,'identityVersion',15)::text
        FROM lifeos_accounts WHERE id=$1
        """);
    q.Parameters.AddWithValue(Owner(user));
    return Results.Text((string)(await q.ExecuteScalarAsync(ct))!, "application/json");
}).RequireAuthorization();
app.MapPut("/api/workspace", async (Update update, HttpContext context, CancellationToken ct) =>
{
    var owner = Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    if (!Valid(update.State)) return Results.BadRequest();
    await using var cmd = source.CreateCommand("""
        UPDATE lifeos_accounts SET state=$1,revision=revision+1
        WHERE id=$3 AND revision=$2 RETURNING revision
        """);
    cmd.Parameters.AddWithValue(NpgsqlDbType.Jsonb, update.State.GetRawText());
    cmd.Parameters.AddWithValue(update.Revision);
    cmd.Parameters.AddWithValue(owner);
    var revision = await cmd.ExecuteScalarAsync(ct);
    if (revision != null) await Cloud.Notify(app, owner, "workspace");
    return revision == null ? Results.Conflict() : Results.Ok(new { revision });
}).RequireAuthorization();
app.MapGet("/api/finance", async (HttpContext context, CancellationToken ct) =>
{
    var owner = Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    return await Finance.Read(source, owner, ct);
}).RequireAuthorization();
app.MapPut("/api/finance", async (FinanceUpdate input, HttpContext context, CancellationToken ct) =>
{
    var owner = Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    var result = await Finance.Write(source, owner, input, ct);
    if (result is IStatusCodeHttpResult { StatusCode: 200 }) await Cloud.Notify(app, owner, "finance");
    return result;
}).RequireAuthorization();
app.MapGet("/api/copilot/key", async (HttpContext context, IDataProtectionProvider protection,
    IConfiguration config, CancellationToken ct) =>
{
    var owner = Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    var key = await CopilotKeys.Read(source, protection, owner, config, ct);
    return Results.Ok(new { status = key.Status });
}).RequireAuthorization();
app.MapPut("/api/copilot/key", async (KeyChange change, HttpContext context,
    IDataProtectionProvider protection, CancellationToken ct) =>
{
    var owner = Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    return await CopilotKeys.Write(source, protection, owner, change, ct);
}).RequireAuthorization().RequireRateLimiting("assistant");
app.MapPost("/api/assistant", async (ChatInput input, HttpContext context, IHttpClientFactory clients,
    IDataProtectionProvider protection, IConfiguration config, CancellationToken ct) =>
{
    var owner = Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    var key = await CopilotKeys.Read(source, protection, owner, config, ct);
    return await Assistant.Reply(input, clients, config, key.Value, ct);
}).RequireAuthorization().RequireRateLimiting("assistant");
if (!hosted && await HasLegacy()) Console.WriteLine($"Phase 02 import code (keep private): {code}");
await app.RunAsync();

static Guid Owner(ClaimsPrincipal user) => Guid.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
static bool Valid(JsonElement root)
{
    try
    {
        if (root.GetProperty("version").GetInt32() != 2 ||
            root.GetProperty("name").GetString() is not { Length: <= 24 } ||
            root.GetProperty("labels").GetArrayLength() > 100) return false;
        root.GetProperty("dark").GetBoolean();
        if (root.TryGetProperty("conversation", out var history))
        {
            if (history.GetArrayLength() > 40) return false;
            foreach (var turn in history.EnumerateArray())
            {
                if (turn.GetProperty("q").GetString() is not { Length: > 0 and <= 600 } ||
                    turn.GetProperty("a").GetString() is not { Length: > 0 and <= 5000 } ||
                    turn.GetProperty("date").GetString() is not { Length: 10 } ||
                    turn.GetProperty("source").GetString() is not ("Local" or "Groq")) return false;
            }
        }
        var targets = new Dictionary<string, int>();
        foreach (var h in root.GetProperty("habits").EnumerateArray())
        {
            int target = h.GetProperty("target").GetInt32();
            if (target is < 1 or > 100 || h.GetProperty("step").GetInt32() is < 1 or > 100 ||
                h.GetProperty("name").GetString() is not { Length: > 0 and <= 26 } ||
                !targets.TryAdd(h.GetProperty("id").GetInt64().ToString(), target)) return false;
        }
        foreach (var label in root.GetProperty("labels").EnumerateArray())
            if (label.GetProperty("title").GetString() is not { Length: > 0 and <= 100 } ||
               label.GetProperty("kind").GetString() is not ("Focus" or "Wellness" or "Personal")) return false;
        foreach (var day in root.GetProperty("days").EnumerateObject())
        {
            if (!DateOnly.TryParseExact(day.Name, "yyyy-MM-dd", out _) ||
                day.Value.GetProperty("note").GetString() is not { Length: <= 5000 } ||
                (day.Value.TryGetProperty("dayNote", out var note) && note.GetString() is not { Length: <= 2000 }) ||
                day.Value.GetProperty("mood").GetString() is not ("" or "Rough" or "Low" or "Okay" or "Good" or "Great")) return false;
            if (day.Value.TryGetProperty("wellbeing", out var health) && !Wellness.Valid(health)) return false;
            foreach (var val in day.Value.GetProperty("values").EnumerateObject())
                if (!targets.TryGetValue(val.Name, out var max) || val.Value.GetInt32() < 0 || val.Value.GetInt32() > max) return false;
            var occupied = new bool[1440];
            var ids = new HashSet<long>();
            foreach (var task in day.Value.GetProperty("tasks").EnumerateArray())
            {
                int duration = task.GetProperty("min").GetInt32();
                if (duration is < 1 or > 720 || !ids.Add(task.GetProperty("id").GetInt64()) ||
                    task.GetProperty("kind").GetString() is not ("Focus" or "Wellness" or "Personal") ||
                    task.GetProperty("title").GetString() is not { Length: > 0 and <= 100 }) return false;
                var time = task.GetProperty("time");
                if (task.TryGetProperty("fixed", out var pinned) && pinned.GetBoolean() && time.ValueKind == JsonValueKind.Null) return false;
                if (task.TryGetProperty("flexible", out var flexible)) flexible.GetBoolean();
                if (time.ValueKind == JsonValueKind.Null) continue;
                int start = time.GetInt32();
                if (start < 0 || start > 1440 - duration) return false;
                for (var m = start; m < start + duration; m++)
                {
                    if (occupied[m]) return false;
                    occupied[m] = true;
                }
            }
        }
        return targets.Count > 0 && Goals.Valid(root) && Knowledge.Valid(root) && FocusStudio.Valid(root);
    }
    catch (Exception ex) when (ex is KeyNotFoundException or InvalidOperationException or FormatException)
    { return false; }
}
record Update(long Revision, JsonElement State);
record Credentials(string Username, string Password, string? Code, string? Otp = null, bool Remember = false);
