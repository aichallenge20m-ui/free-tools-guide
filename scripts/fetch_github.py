import json,urllib.request,urllib.parse,time,sys
CATS={
 "ai-text":["topic:llm","topic:local-llm","topic:ollama","topic:llm-inference","topic:llama","topic:chatbot"],
 "images":["topic:stable-diffusion","topic:image-generation","topic:comfyui","topic:image-editing","topic:background-removal","topic:upscaling"],
 "video-audio":["topic:text-to-speech","topic:speech-recognition","topic:whisper","topic:video-editing","topic:voice-cloning","topic:music-generation","topic:video-generation","topic:subtitles"],
 "agents":["topic:ai-agents","topic:agents","topic:mcp","topic:model-context-protocol","topic:claude-code","topic:agent-skills","claude skills in:name,description","topic:coding-agent"],
 "coding":["topic:developer-tools","topic:cli","topic:testing","topic:code-editor","topic:terminal","topic:devops"],
 "web":["topic:web-framework","topic:react","topic:nextjs","topic:static-site-generator","topic:website-builder","topic:css-framework","topic:ui-components"],
 "automation":["topic:automation","topic:workflow-automation","topic:web-scraping","topic:no-code","topic:low-code","topic:bot"],
 "data":["topic:data-visualization","topic:analytics","topic:data-science","topic:dashboard","topic:database","topic:spreadsheet"],
 "selfhosted":["topic:self-hosted","topic:selfhosted","topic:home-automation","topic:media-server"],
 "security":["topic:security","topic:privacy","topic:adblock","topic:vpn","topic:password-manager","topic:pentesting"],
 "business":["topic:crm","topic:erp","topic:invoicing","topic:ecommerce","topic:accounting","topic:project-management"],
 "learning":["topic:roadmap","topic:interview","topic:tutorial","topic:course","topic:awesome-list","topic:education","topic:book"],
}
EXTRA=["ollama/ollama","ggml-org/llama.cpp","nomic-ai/gpt4all","open-webui/open-webui","comfyanonymous/ComfyUI","lllyasviel/Fooocus","lllyasviel/stable-diffusion-webui-forge","AUTOMATIC1111/stable-diffusion-webui","invoke-ai/InvokeAI","ggml-org/whisper.cpp","rhasspy/piper","coqui-ai/TTS","mozilla-ai/llamafile","menloresearch/jan","janhq/jan","SYSTRAN/faster-whisper","huggingface/transformers","LostRuins/koboldcpp","oobabooga/text-generation-webui","danielmiessler/fabric","remsky/Kokoro-FastAPI","fishaudio/fish-speech","RVC-Boss/GPT-SoVITS","resemble-ai/chatterbox","Mikubill/sd-webui-controlnet","danielgatis/rembg","xinntao/Real-ESRGAN","mudler/LocalAI","exo-explore/exo","lobehub/lobe-chat","AnythingLLM/anything-llm","Mintplex-Labs/anything-llm"]
import os,re
H={"User-Agent":"free-tools-guide"}
if os.environ.get("GITHUB_TOKEN"): H["Authorization"]="Bearer "+os.environ["GITHUB_TOKEN"]
# Every repo named in the guide's hand-written content is always included.
EXTRA=sorted(set(EXTRA)|set(re.findall(r'"([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)"',open("assets/content.js").read())))
def get(u):
    for i in range(5):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=30))
        except urllib.error.HTTPError as e:
            if e.code==422: return None
            if e.code in (403,429): time.sleep(30); continue
            if e.code==404: return None
            raise
    return None
def slim(r):
    return {"id":r["full_name"],"name":r["name"],"desc":(r.get("description") or "")[:240],"url":r["html_url"],"stars":r["stargazers_count"],"forks":r["forks_count"],"issues":r["open_issues_count"],"lang":r.get("language"),"license":(r.get("license") or {}).get("spdx_id"),"topics":r.get("topics",[])[:12],"pushed":r["pushed_at"][:10],"created":r["created_at"][:10],"archived":r.get("archived",False),"homepage":r.get("homepage") or ""}
repos={}
n=0
for cat,qs in CATS.items():
    for q in qs:
        for page in (1,2):
            u="https://api.github.com/search/repositories?"+urllib.parse.urlencode({"q":q+" stars:>500","sort":"stars","order":"desc","per_page":100,"page":page})
            d=get(u); n+=1; time.sleep(2.3)
            if not d: break
            for rank,r in enumerate(d["items"]):
                s=slim(r); e=repos.setdefault(s["id"],s); e.setdefault("cats",{})
                e["cats"][cat]=min(e["cats"].get(cat,9999),(page-1)*100+rank)
            if len(d["items"])<100: break
        print(cat,q,len(repos),flush=True)
# Named repos are looked up through search (several repo: qualifiers per query = OR).
for i in range(0,len(EXTRA),6):
    chunk=EXTRA[i:i+6]
    q=" ".join("repo:"+x for x in chunk)
    d=get("https://api.github.com/search/repositories?"+urllib.parse.urlencode({"q":q,"per_page":100})); time.sleep(2.3)
    for r in (d or {}).get("items",[]):
        s=slim(r); repos.setdefault(s["id"],s).setdefault("cats",{}); repos[s["id"]]["pinned"]=True
json.dump(list(repos.values()),open(os.path.join(os.environ.get("RAW","raw"),"github.json"),"w"))
print("TOTAL",len(repos),"requests",n)
