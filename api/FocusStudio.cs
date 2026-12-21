using System.Text.Json;
static class FocusStudio
{
    static string Text(JsonElement x,string key,int length)
    {
        var value=x.GetProperty(key).GetString();
        if(value==null || value.Length>length) throw new FormatException();
        return value;
    }
    static bool Links(JsonElement x)
    {
        Text(x,"title",120); Text(x,"goal",64); Text(x,"note",64); Text(x,"task",48);
        return true;
    }
    static bool Date(JsonElement x) => DateOnly.TryParseExact(Text(x,"day",10),"yyyy-MM-dd",out _);
    static bool Session(JsonElement x,HashSet<string> ids,int remaining=0)
    {
        var id=Text(x,"id",64);
        var minutes=x.GetProperty("minutes").GetInt32();
        if (id.Length==0 || !ids.Add(id) || minutes is <1 or >180 ||
            x.GetProperty("interruptions").GetInt32() is <0 or >9999) return false;
        long sum=remaining;
        foreach(var b in x.GetProperty("buckets").EnumerateArray())
        {
            var ms=b.GetProperty("ms").GetInt32();
            if(!Date(b)||b.GetProperty("hour").GetInt32() is <0 or >23 || ms<=0)return false;
            sum+=ms;
        }
        return sum==minutes*60000;
    }
    public static bool Valid(JsonElement root)
    {
        if(!root.TryGetProperty("focus",out var s))return true;
        var durations=s.GetProperty("durations");
        var mode=Text(s,"mode",20);
        if(mode is not ("Focus" or "Short break" or "Long break"))return false;
        foreach(var m in new[]{"Focus","Short break","Long break"})
            if(durations.GetProperty(m).GetInt32() is <1 or >180)return false;
        Links(s.GetProperty("links"));
        var ids=new HashSet<string>();
        var active=s.GetProperty("active");
        if(active.ValueKind!=JsonValueKind.Null)
        {
            int remaining=active.GetProperty("remaining").GetInt32();
            if(remaining<=0 || active.GetProperty("end").GetInt64() is <0 or >253402300799999 ||
               !Session(active,ids,remaining) || active.GetProperty("minutes").GetInt32()!=durations.GetProperty(mode).GetInt32()) return false;
        }
        foreach(var entry in s.GetProperty("history").EnumerateArray())
            if(!Session(entry,ids)||!Date(entry)||!TimeOnly.TryParseExact(Text(entry,"time",5),"HH:mm",out _)||!Links(entry))return false;
        return true;
    }
}
