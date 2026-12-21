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
builder.WebHost.UseUrls("http://127.0.0.1:5184");
builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = 5_000_000);
var connection = builder.Configuration.GetConnectionString("LifeOS")
    ?? throw new InvalidOperationException("Set ConnectionStrings__LifeOS or run Start.ps1.");
await using var source = NpgsqlDataSource.Create(connection);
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
builder.Services.AddAuthentication(scheme).AddCookie(o =>
{
    o.Cookie.Name = "lifeos.session.v3";
    o.Cookie.HttpOnly = true;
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
    o.AddFixedWindowLimiter("auth", options =>
    {
        options.PermitLimit = 15;
        options.Window = TimeSpan.FromMinutes(1);
    });
});
var hasher = new PasswordHasher<string>();
var dummy = hasher.HashPassword("dummy", Guid.NewGuid().ToString());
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
app.Use(async (context, next) =>
{
    var r = context.Request;
    if (r.Host.Host is not ("127.0.0.1" or "localhost") ||
        (r.Method is "POST" or "PUT" && r.Headers["X-LifeOS"] != "3"))
    {
        context.Response.StatusCode = 403;
        return;
    }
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
app.MapGet("/api/health", async () =>
{
    await using var q = source.CreateCommand("SELECT 1");
    await q.ExecuteScalarAsync();
    return Results.Ok(new { service = "LifeOS", database = "connected" });
});
app.MapGet("/api/setup", async () => Results.Ok(new { legacy = await HasLegacy() }));
app.MapPost("/api/auth/{actionName}", async (string actionName, Credentials input, HttpContext context) =>
{
    var user = input.Username?.Trim().ToLowerInvariant() ?? "";
    if (actionName is not ("register" or "login") ||
       !System.Text.RegularExpressions.Regex.IsMatch(user, @"\A[a-z0-9._-]{3,32}\z") ||
       input.Password is not { Length: >= 12 and <= 128 })
        return Results.BadRequest(new { error = "Use a 3–32 character username and a 12–128 character password." });
    Guid owner;
    if (actionName == "register")
    {
        bool import = !string.IsNullOrWhiteSpace(input.Code);
        if (import && (input.Code!.Trim().ToUpperInvariant() != code || !await HasLegacy()))
            return Results.BadRequest(new { error = "Check the import code in the running server window." });
        owner = Guid.NewGuid();
        await using var q = source.CreateCommand("""
            INSERT INTO lifeos_accounts(id,username,password_hash,imported,state)
            VALUES ($1,$2,$3,$4,CASE WHEN $4 THEN (SELECT state FROM lifeos_workspace WHERE id=1) ELSE NULL END)
            ON CONFLICT DO NOTHING
            """);
        q.Parameters.AddWithValue(owner);
        q.Parameters.AddWithValue(user);
        q.Parameters.AddWithValue(hasher.HashPassword(user, input.Password));
        q.Parameters.AddWithValue(import);
        if (await q.ExecuteNonQueryAsync() == 0)
            return Results.Conflict(new { error = "Username already used or planner already claimed." });
    }
    else
    {
        await using var q = source.CreateCommand("SELECT id,password_hash FROM lifeos_accounts WHERE username=$1");
        q.Parameters.AddWithValue(user);
        await using var reader = await q.ExecuteReaderAsync();
        bool found = await reader.ReadAsync();
        var verified = hasher.VerifyHashedPassword(user, found ? reader.GetString(1) : dummy, input.Password);
        if (!found || verified == PasswordVerificationResult.Failed) return Results.Unauthorized();
        owner = reader.GetGuid(0);
    }
    var sid = Guid.NewGuid();
    await using var insert = source.CreateCommand("INSERT INTO lifeos_sessions VALUES ($1,$2,now()+interval '8 hours')");
    insert.Parameters.AddWithValue(sid);
    insert.Parameters.AddWithValue(owner);
    await insert.ExecuteNonQueryAsync();
    var identity = new ClaimsIdentity(new[]{
        new Claim(ClaimTypes.NameIdentifier,owner.ToString()),new Claim(ClaimTypes.Name,user),new Claim("sid",sid.ToString())
    }, scheme);
    await context.SignInAsync(scheme, new ClaimsPrincipal(identity));
    return Results.NoContent();
}).RequireRateLimiting("auth");
app.MapPost("/api/logout", async (HttpContext c) =>
{
    if (c.User.FindFirstValue("sid") is string sid)
    {
        if (c.Request.Headers["X-Workspace"] != Owner(c.User).ToString()) return Results.Conflict();
        await using var q = source.CreateCommand("DELETE FROM lifeos_sessions WHERE id=$1");
        q.Parameters.AddWithValue(Guid.Parse(sid));
        await q.ExecuteNonQueryAsync();
    }
    await c.SignOutAsync(scheme);
    return Results.NoContent();
});
app.MapGet("/api/workspace", async (ClaimsPrincipal user, CancellationToken ct) =>
{
    await using var q = source.CreateCommand("""
        SELECT json_build_object('owner',id,'username',username,'revision',revision,'state',state)::text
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
    return revision == null ? Results.Conflict() : Results.Ok(new { revision });
}).RequireAuthorization();
app.MapGet("/api/finance", async (HttpContext context, CancellationToken ct) =>
{
    var owner=Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    return await Finance.Read(source,owner,ct);
}).RequireAuthorization();
app.MapPut("/api/finance", async (FinanceUpdate input, HttpContext context, CancellationToken ct) =>
{
    var owner=Owner(context.User);
    if (context.Request.Headers["X-Workspace"] != owner.ToString()) return Results.Conflict();
    return await Finance.Write(source,owner,input,ct);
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
if (await HasLegacy()) Console.WriteLine($"Phase 02 import code (keep private): {code}");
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
                if (turn.GetProperty("q").GetString() is not {Length: > 0 and <= 600} ||
                    turn.GetProperty("a").GetString() is not {Length: > 0 and <= 5000} ||
                    turn.GetProperty("date").GetString() is not {Length: 10} ||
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
record Credentials(string Username, string Password, string? Code);
