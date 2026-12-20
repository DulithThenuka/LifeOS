using System.Text.Json;

static class Goals
{
    static bool Text(JsonElement value, string key, int max, bool optional = false)
    {
        var s = value.GetProperty(key).GetString();
        return s != null && s.Length <= max && (optional || !string.IsNullOrWhiteSpace(s));
    }

    public static bool Valid(JsonElement root)
    {
        var ids = new HashSet<string>();
        if (root.TryGetProperty("goals", out var goals))
        {
            if (goals.GetArrayLength() > 100) return false;
            foreach (var g in goals.EnumerateArray())
            {
                if (!Text(g,"id",64) || !ids.Add(g.GetProperty("id").GetString()!) ||
                    !Text(g,"title",80) || !Text(g,"measure",120) || !Text(g,"approach",120) ||
                    !Text(g,"why",120) || !Text(g,"vision",180,true) ||
                    g.GetProperty("theme").GetInt32() is < 0 or > 2 ||
                    g.GetProperty("term").GetString() is not ("Short term" or "Long term") ||
                    g.GetProperty("area").GetString() is not ("Personal" or "Academic" or "Career") ||
                    !DateOnly.TryParseExact(g.GetProperty("due").GetString(),"yyyy-MM-dd",out _)) return false;
            }
        }
        foreach (var day in root.GetProperty("days").EnumerateObject())
        foreach (var task in day.Value.GetProperty("tasks").EnumerateArray())
        {
            if (!task.TryGetProperty("milestone", out var m)) continue;
            if (!ids.Contains(m.GetProperty("goal").GetString() ?? "") || !Text(m,"project",48)) return false;
            bool done = task.TryGetProperty("done",out var d) && d.GetBoolean();
            if (m.GetProperty("doing").GetBoolean() && done) return false;
            if (m.TryGetProperty("completed",out var stamp) != done ||
                (done && !DateOnly.TryParseExact(stamp.GetString(),"yyyy-MM-dd",out _))) return false;
        }
        return true;
    }
}
