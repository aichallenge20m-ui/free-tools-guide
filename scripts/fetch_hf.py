import json,urllib.request,urllib.parse,time
H={"User-Agent":"free-tools-guide"}
EXP=["safetensors","gguf","downloads","likes","tags","cardData","lastModified","gated","pipeline_tag","trendingScore"]
TASKS={"text-generation":"chat","image-text-to-text":"vision","text-to-image":"image","text-to-speech":"tts","automatic-speech-recognition":"asr","text-to-video":"video","image-segmentation":"segment","text-to-audio":"music","image-to-image":"imgedit","feature-extraction":"embed"}
BAD=["uncensored","abliterated","nsfw","erotic","porn","hentai","lewd","heretic","not-for-all-audiences","rp-","roleplay"]
def get(params,kind="models"):
    q=urllib.parse.urlencode([(k,v) for k,vs in params.items() for v in (vs if isinstance(vs,list) else [vs])])
    for i in range(4):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(f"https://huggingface.co/api/{kind}?{q}",headers=H),timeout=60))
        except Exception as e: print("retry",e); time.sleep(5)
    return []
def slim(m,task):
    st=m.get("safetensors") or {}; gg=m.get("gguf") or {}
    tags=m.get("tags",[])
    return {"id":m["id"],"task":task,"likes":m.get("likes",0),"downloads":m.get("downloads",0),"trending":m.get("trendingScore",0),
      "params":st.get("total") or gg.get("total"),"gguf":"gguf" in tags or bool(gg),"ggufSize":gg.get("totalFileSize"),
      "license":(m.get("cardData") or {}).get("license") or next((t[8:] for t in tags if t.startswith("license:")),None),
      "updated":(m.get("lastModified") or "")[:10],"gated":bool(m.get("gated")),
      "langs":[t for t in tags if len(t)==2 and t.isalpha()][:40],
      "base":next((t.split(":",1)[1] for t in tags if t.startswith("base_model:") and t.count(":")==1),None),
      "bad":any(b in (m["id"]+" "+" ".join(tags)).lower() for b in BAD)}
out={}
for pt,task in TASKS.items():
    for sort in ("downloads","likes","trendingScore"):
        for m in get({"pipeline_tag":pt,"sort":sort,"direction":"-1","limit":"100","expand[]":EXP}):
            out.setdefault(m["id"],slim(m,task))
        time.sleep(0.5)
    print(pt,len(out),flush=True)
# local chat models in GGUF
for sort in ("downloads","likes","trendingScore"):
    for m in get({"filter":"gguf","pipeline_tag":"text-generation","sort":sort,"direction":"-1","limit":"100","expand[]":EXP}):
        out.setdefault(m["id"],slim(m,"chat"))
    time.sleep(0.5)
models=list(out.values())
spaces=[]
for term,task in [("chatbot","chat"),("llm","chat"),("gpt","chat"),("tts","tts"),("voice","tts"),("whisper","asr"),("image","image"),("flux","image"),("video","video"),("background","segment"),("music","music"),("hindi","indic"),("upscale","imgedit")]:
    for s in get({"search":term,"sort":"likes","direction":"-1","limit":"30"},"spaces"):
        spaces.append({"id":s["id"],"likes":s.get("likes",0),"task":task})
    time.sleep(0.5)
json.dump({"models":models,"spaces":spaces},open(__import__("os").path.join(__import__("os").environ.get("RAW","raw"),"hf.json"),"w"))
print("models",len(models),"bad",sum(m["bad"] for m in models),"spaces",len(spaces))
