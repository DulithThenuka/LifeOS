using System.Globalization;
using System.Text.Json;
using Npgsql;
using NpgsqlTypes;

record Wallet(Guid Id, string Name, string Currency, string Type, long Opening);
record Entry(Guid Id, Guid Wallet, string Name, string Date, string Kind, string Category, long Amount, Guid? Bill);
record Bill(Guid Id, Guid Wallet, string Name, string Start, string Category, long Amount, string? Until);
record Budget(string Month, string Currency, long Amount);
record Goal(Guid Id, string Currency, string Name, long Target, long Saved);
record Ledger(Wallet[] Wallets, Entry[] Entries, Bill[] Bills, Budget[] Budgets, Goal[] Goals)
{
    static bool Money(long value) => value is > 0 and <= 100_000_000_000;
    static bool Currency(string s) => s is "LKR" or "USD" or "EUR" or "GBP" or "INR" or "AUD" or "CAD" or "SGD";
    static bool Date(string s) => DateOnly.TryParseExact(s, "yyyy-MM-dd", CultureInfo.InvariantCulture,
        DateTimeStyles.None, out var d) && d.Year is >= 1900 and <= 9999;
    static bool Name(string s) => !string.IsNullOrWhiteSpace(s) && s.Length<=80 && !s.Any(char.IsControl);
    static bool Category(string s) => s is "Food" or "Housing" or "Travel" or "Shopping" or "Health"
        or "Education" or "Bills" or "Leisure" or "Other" or "Salary" or "Freelance";
    public bool Valid()
    {
        if (Wallets is not {Length: <= 100} || Entries is not {Length: <= 15000} ||
            Bills is not {Length: <= 500} || Budgets is not {Length: <= 1500} || Goals is not {Length: <= 200}) return false;
        HashSet<Guid> ids = [];
        bool Unique(Guid id) => id != Guid.Empty && ids.Add(id);
        if (!Wallets.All(w=>w!=null && Unique(w.Id) && Name(w.Name) && Currency(w.Currency)
            && w.Type is "Cash" or "Bank" or "Digital" && w.Opening is >= -100_000_000_000 and <= 100_000_000_000)) return false;
        var wallets = Wallets.Select(w=>w.Id).ToHashSet();
        if (!Bills.All(b=>b!=null && Unique(b.Id) && Name(b.Name) && Date(b.Start) && Money(b.Amount)
            && wallets.Contains(b.Wallet) && Category(b.Category) && (b.Until==null ||
            (Date(b.Until) && string.CompareOrdinal(b.Start,b.Until)<=0)))) return false;
        var bills = Bills.ToDictionary(b=>b.Id);
        HashSet<(Guid,string)> paid = [];
        foreach (var e in Entries)
        {
            if (e==null || !Unique(e.Id) || !wallets.Contains(e.Wallet) || !Money(e.Amount) || !Date(e.Date)
                || !Name(e.Name) || !Category(e.Category) || e.Kind is not ("Income" or "Expense")) return false;
            if (e.Bill is Guid id && (e.Kind!="Expense" || !bills.TryGetValue(id,out var bill)
                || bill.Wallet!=e.Wallet || string.CompareOrdinal(e.Date,bill.Start)<0 ||
                (bill.Until!=null && string.CompareOrdinal(e.Date,bill.Until)>0) || !paid.Add((id,e.Date[..7])))) return false;
        }
        HashSet<(string,string)> limits=[];
        return Budgets.All(b=>b!=null && Currency(b.Currency) && Date(b.Month+"-01") && Money(b.Amount)
            && limits.Add((b.Month,b.Currency))) && Goals.All(g=>g!=null && Unique(g.Id) && Name(g.Name)
            && Currency(g.Currency) && Money(g.Target) && (g.Saved==0 || Money(g.Saved)));
    }
}
record FinanceUpdate(long Revision, Ledger State);
static class Finance
{
    public static async Task<IResult> Read(NpgsqlDataSource source, Guid owner, CancellationToken ct)
    {
        await using var cmd = source.CreateCommand("""
            SELECT json_build_object('revision',revision,'state',state)::text FROM lifeos_finance WHERE account_id=$1
            """);
        cmd.Parameters.AddWithValue(owner);
        var data = await cmd.ExecuteScalarAsync(ct) as string;
        return Results.Text(data ?? """{"revision":0,"state":null}""","application/json");
    }
    public static async Task<IResult> Write(NpgsqlDataSource source, Guid owner, FinanceUpdate input,CancellationToken ct)
    {
        if (input.Revision<0 || input.State==null || !input.State.Valid()) return Results.BadRequest();
        var state=JsonSerializer.Serialize(input.State,JsonSerializerOptions.Web);
        if (System.Text.Encoding.UTF8.GetByteCount(state)>4_500_000) return Results.StatusCode(413);
        var sql = input.Revision==0
          ? "INSERT INTO lifeos_finance(account_id,state,revision) VALUES($1,$2,1) ON CONFLICT DO NOTHING RETURNING revision"
          : "UPDATE lifeos_finance SET state=$2,revision=revision+1 WHERE account_id=$1 AND revision=$3 RETURNING revision";
        await using var cmd=source.CreateCommand(sql);
        cmd.Parameters.AddWithValue(owner);
        cmd.Parameters.AddWithValue(NpgsqlDbType.Jsonb,state);
        if(input.Revision!=0) cmd.Parameters.AddWithValue(input.Revision);
        var revision=await cmd.ExecuteScalarAsync(ct);
        return revision==null ? Results.Conflict() : Results.Ok(new { revision });
    }
}
