using System.Text.Json;

static class Wellness
{
    static bool Number(JsonElement x,string key,int min,int max,bool optional=false)
    {
        if (!x.TryGetProperty(key,out var v)) return optional;
        return v.TryGetInt32(out var n) && n>=min && n<=max;
    }
    static bool Text(JsonElement x,string key,int max) =>
        x.GetProperty(key).GetString() is string s && !string.IsNullOrWhiteSpace(s) && s.Length<=max;

    public static bool Valid(JsonElement w)
    {
        if (!Number(w,"stress",1,5,true)) return false;
        if (w.TryGetProperty("sleep",out var sleep) &&
            (!Number(sleep,"bed",0,1439) || !Number(sleep,"wake",0,1439) ||
             sleep.GetProperty("bed").GetInt32()==sleep.GetProperty("wake").GetInt32() ||
             !Number(sleep,"quality",1,5))) return false;
        if (w.TryGetProperty("body",out var body))
            foreach (var field in body.EnumerateObject())
                if (field.Name is not ("weight" or "waist" or "chest" or "hips") ||
                    !field.Value.TryGetDecimal(out var n) || n<=0 || n>1000 || decimal.Round(n,2)!=n) return false;
        if (w.TryGetProperty("manual",out var manual))
            foreach (var field in manual.EnumerateObject())
                if (field.Name is not ("2" or "3") || !Number(manual,field.Name,0,100)) return false;
        HashSet<string> ids=[];
        foreach (var key in new[]{"meals","workouts","sessions"})
        {
            var list=w.GetProperty(key);
            if(list.GetArrayLength()>100) return false;
            foreach(var item in list.EnumerateArray())
            {
                if (!Text(item,"name",80) || !Text(item,"id",50) ||
                    !ids.Add(item.GetProperty("id").GetString()!)) return false;
                if (key=="meals")
                {
                    if (item.GetProperty("kind").GetString() is not ("Breakfast" or "Lunch" or "Dinner" or "Snack")
                        || !Number(item,"kcal",0,50000,true) || !Number(item,"protein",0,5000,true)) return false;
                }
                else if (!Number(item,"minutes",1,1440) || key=="workouts" &&
                    item.GetProperty("effort").GetString() is not ("Light" or "Moderate" or "Hard")) return false;
            }
        }
        return true;
    }
}
