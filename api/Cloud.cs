using System.Diagnostics;
using System.Security.Cryptography.X509Certificates;
using System.Xml.Linq;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;
using Microsoft.AspNetCore.DataProtection.Repositories;
using Microsoft.AspNetCore.SignalR;
using Npgsql;

// Push invalidations only. Clients must pass normal session and account checks to read data.
sealed class ChangesHub : Hub { }

sealed class CloudKeys(NpgsqlDataSource source) : IXmlRepository
{
    public IReadOnlyCollection<XElement> GetAllElements()
    {
        using var cmd = source.CreateCommand("SELECT body FROM lifeos_keyring");
        using var rows = cmd.ExecuteReader();
        var keys = new List<XElement>();
        while (rows.Read()) keys.Add(XElement.Parse(rows.GetString(0)));
        return keys;
    }
    public void StoreElement(XElement element, string friendlyName)
    {
        using var cmd = source.CreateCommand("INSERT INTO lifeos_keyring(name,body) VALUES($1,$2)");
        cmd.Parameters.AddWithValue(friendlyName);
        cmd.Parameters.AddWithValue(element.ToString(SaveOptions.DisableFormatting));
        cmd.ExecuteNonQuery();
    }
}

static class Cloud
{
    static long failures;
    static readonly DateTimeOffset Boot = DateTimeOffset.UtcNow;

    public static async Task Configure(IServiceCollection services, IConfiguration config, NpgsqlDataSource db)
    {
        if (config["Cloud:Invite"] is not { Length: >= 24 })
            throw new InvalidOperationException("Set a private Cloud__Invite of 24+ characters.");
        var certificate = X509CertificateLoader.LoadPkcs12(
            Convert.FromBase64String(config["Cloud:KeyPfx"] ?? throw new InvalidOperationException("Missing Cloud__KeyPfx.")),
            null, X509KeyStorageFlags.EphemeralKeySet);
        if (!certificate.HasPrivateKey) throw new InvalidOperationException("Key certificate needs a private key.");
        using var cmd = db.CreateCommand("CREATE TABLE IF NOT EXISTS lifeos_keyring(name text PRIMARY KEY,body text NOT NULL)");
        await cmd.ExecuteNonQueryAsync();
        services.AddDataProtection().SetApplicationName("LifeOS.Cloud.v1").ProtectKeysWithCertificate(certificate);
        services.Configure<KeyManagementOptions>(o => o.XmlRepository = new CloudKeys(db));
    }

    public static void Map(WebApplication app)
    {
        app.MapHub<ChangesHub>("/api/changes", options => options.CloseOnAuthenticationExpiration = true)
            .RequireAuthorization();
        app.MapGet("/api/sync", async (HttpContext c, NpgsqlDataSource db, CancellationToken ct) =>
        {
            var id = Guid.Parse(c.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)!.Value);
            if (c.Request.Headers["X-Workspace"] != id.ToString()) return Results.Conflict();
            using var cmd = db.CreateCommand("""
                SELECT a.revision,coalesce(f.revision,0) FROM lifeos_accounts a
                LEFT JOIN lifeos_finance f ON f.account_id=a.id WHERE a.id=$1
                """);
            cmd.Parameters.AddWithValue(id);
            await using var rows = await cmd.ExecuteReaderAsync(ct);
            if (!await rows.ReadAsync(ct)) return Results.Unauthorized();
            return Results.Ok(new { workspace=rows.GetInt64(0), finance=rows.GetInt64(1),
                started=Boot, errors=Interlocked.Read(ref failures), version="0.15.0" });
        }).RequireAuthorization();
    }

    public static async Task Notify(WebApplication app, Guid owner, string area)
    {
        try
        {
            using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(2));
            await app.Services.GetRequiredService<IHubContext<ChangesHub>>().Clients.User(owner.ToString())
                .SendAsync("Changed", area, limit.Token);
        }
        catch (Exception e)
        {
            app.Logger.LogWarning("Realtime notification failed: {Class}", e.GetType().Name);
        }
    }

    public static async Task Observe(HttpContext c, RequestDelegate next)
    {
        var start = Stopwatch.GetTimestamp();
        try { await next(c); }
        catch (Exception e) when (!c.RequestAborted.IsCancellationRequested && !c.Response.HasStarted)
        {
            c.RequestServices.GetRequiredService<ILogger<ChangesHub>>().LogError(
                "Request {Trace} failed: {ErrorClass}", c.TraceIdentifier, e.GetType().Name);
            c.Response.StatusCode = 500;
        }
        finally
        {
            if (c.Response.StatusCode >= 500) Interlocked.Increment(ref failures);
            var elapsed = Stopwatch.GetElapsedTime(start).TotalMilliseconds;
            if (c.Response.StatusCode >= 500 || (elapsed > 2000 && !c.Request.Path.StartsWithSegments("/api/changes")))
                c.RequestServices.GetRequiredService<ILogger<ChangesHub>>().LogWarning(
                    "Request {Trace} {Route} status {Status} elapsed {Elapsed} ms",
                    c.TraceIdentifier, (c.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText, c.Response.StatusCode, (long)elapsed);
        }
    }
}
