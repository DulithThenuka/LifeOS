using System.Text.Json;
static class Knowledge
{
    static string Field(JsonElement x,string key,int limit,bool required=false)
    {
        var s=x.GetProperty(key).GetString();
        if(s==null || s.Length>limit || (required && string.IsNullOrWhiteSpace(s))) throw new FormatException();
        return s;
    }
    static void Day(JsonElement x,string key,bool optional=false)
    {
        var value=Field(x,key,10);
        if(!(optional && value=="") && !DateOnly.TryParseExact(value,"yyyy-MM-dd",out _)) throw new FormatException();
    }
    public static bool Valid(JsonElement root)
    {
        if(!root.TryGetProperty("brain",out var lib))return true;
        var names=new HashSet<string>();
        var ids=new HashSet<string>();
        var cards=new HashSet<string>();
        foreach(var s in lib.GetProperty("subjects").EnumerateArray()){
            if(!names.Add(Field(s,"name",60,true)))return false;
            Day(s,"exam",true);
        }
        foreach(var n in lib.GetProperty("notes").EnumerateArray()){
            if(!ids.Add(Field(n,"id",64,true)))return false;
            Field(n,"title",120);Field(n,"body",50000);Field(n,"tags",240);
            Field(n,"path",160);Field(n,"goal",64);Day(n,"updated");
            var subject=Field(n,"subject",60);
            if(subject!=""&&!names.Contains(subject))return false;
            n.GetProperty("pin").GetBoolean();n.GetProperty("star").GetBoolean();
        }
        foreach(var n in lib.GetProperty("notes").EnumerateArray())
            foreach(var link in n.GetProperty("links").EnumerateArray())
                if(!ids.Contains(link.GetString()??""))return false;
        foreach(var c in lib.GetProperty("cards").EnumerateArray()){
            if(!cards.Add(Field(c,"id",64,true))||!ids.Contains(Field(c,"note",64,true)))return false;
            Field(c,"q",180,true);Field(c,"a",500,true);Day(c,"due");
            if(c.GetProperty("stage").GetInt32() is <0 or >6 || c.GetProperty("reviews").GetArrayLength()>500)return false;
            foreach(var r in c.GetProperty("reviews").EnumerateArray()){
                Day(r,"day");r.GetProperty("pass").GetBoolean();
            }
        }
        foreach(var day in root.GetProperty("days").EnumerateObject())
            foreach(var task in day.Value.GetProperty("tasks").EnumerateArray())
                if(task.TryGetProperty("noteId",out _)&&!ids.Contains(Field(task,"noteId",64,true)))return false;
        return true;
    }
}
