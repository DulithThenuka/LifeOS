using Microsoft.AspNetCore.DataProtection;
using Npgsql;
using System.Security.Cryptography;

record KeyChange(string? Key, bool Remove = false);

static class CopilotKeys
{
    static IDataProtector Protector(IDataProtectionProvider protection, Guid owner) =>
        protection.CreateProtector("LifeOS.Groq.v1", owner.ToString());

    public static async Task<(string? Value, string Status)> Read(NpgsqlDataSource source,
        IDataProtectionProvider protection, Guid owner, IConfiguration config, CancellationToken ct)
    {
        await using var cmd = source.CreateCommand("SELECT protected_groq_key FROM lifeos_accounts WHERE id=$1");
        cmd.Parameters.AddWithValue(owner);
        if (await cmd.ExecuteScalarAsync(ct) is string encrypted)
        {
            try { return (Protector(protection, owner).Unprotect(encrypted), "personal"); }
            catch (CryptographicException) { return (null, "locked"); }
        }
        var shared = config["GROQ_API_KEY"];
        return string.IsNullOrWhiteSpace(shared) ? (null, "none") : (shared, "server");
    }

    public static async Task<IResult> Write(NpgsqlDataSource source, IDataProtectionProvider protection,
        Guid owner, KeyChange change, CancellationToken ct)
    {
        var key = change.Key?.Trim();
        if (!change.Remove && (key is not {Length: >= 16 and <= 256} ||
            !key.All(c => char.IsAsciiLetterOrDigit(c) || c is '_' or '-'))) return Results.BadRequest();
        await using var cmd = source.CreateCommand("UPDATE lifeos_accounts SET protected_groq_key=$1 WHERE id=$2");
        cmd.Parameters.AddWithValue(NpgsqlTypes.NpgsqlDbType.Text, change.Remove ? DBNull.Value :
            Protector(protection, owner).Protect(key!));
        cmd.Parameters.AddWithValue(owner);
        await cmd.ExecuteNonQueryAsync(ct);
        return Results.NoContent();
    }
}
