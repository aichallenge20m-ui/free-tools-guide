// Hand-written guide content. Live numbers (stars, likes, sizes) come from /data.
window.FTG = window.FTG || {};

FTG.categories = [
  { id: "ai-text", name: "AI chat and text", blurb: "Chatbots, local models and the apps that run them.", hf: ["chat", "vision", "embed"] },
  { id: "images", name: "Images and design", blurb: "Generate, edit, upscale and cut out images.", hf: ["image", "imgedit", "segment"] },
  { id: "video-audio", name: "Video and audio", blurb: "Voiceover, transcription, music, video and subtitles.", hf: ["tts", "asr", "video", "music"] },
  { id: "agents", name: "AI agents, skills and MCP", blurb: "Coding agents, Claude skills, MCP servers and agent frameworks.", hf: [] },
  { id: "coding", name: "Coding and dev tools", blurb: "Editors, terminals, testing and DevOps.", hf: [] },
  { id: "web", name: "Web and app building", blurb: "Frameworks, UI kits, site builders and generators.", hf: [] },
  { id: "automation", name: "Automation", blurb: "Workflows, scrapers, bots and no-code tools.", hf: [] },
  { id: "data", name: "Data and analytics", blurb: "Dashboards, databases, notebooks and charts.", hf: [] },
  { id: "selfhosted", name: "Self-hosted apps", blurb: "Run your own photos, files, media and home apps.", hf: [] },
  { id: "security", name: "Security and privacy", blurb: "Ad blockers, VPNs, password managers and scanners.", hf: [] },
  { id: "business", name: "Business tools", blurb: "CRM, ERP, invoicing, shops and project management.", hf: [] },
  { id: "learning", name: "Learning", blurb: "Roadmaps, courses, books and interview prep.", hf: [] },
];

FTG.hfTaskNames = {
  chat: "Chat models", vision: "Image-understanding models", embed: "Search and embedding models",
  image: "Image generators", imgedit: "Image editing models", segment: "Background removal and cut-out",
  tts: "Text-to-speech voices", asr: "Speech-to-text", video: "Video generators", music: "Music and sound",
};

// Who are you? Each role suggests guided tasks (recipes) and categories to browse.
FTG.roles = [
  { id: "creator", name: "Creator", note: "YouTube, reels, podcasts, blogs", tasks: ["voice", "image", "transcribe", "chat"], cats: ["video-audio", "images", "automation"] },
  { id: "developer", name: "Developer", note: "Code, apps and APIs", tasks: ["chat", "transcribe"], cats: ["agents", "coding", "web", "data"] },
  { id: "student", name: "Student", note: "Learning and projects", tasks: ["chat", "transcribe", "image"], cats: ["learning", "ai-text", "coding"] },
  { id: "business", name: "Small business", note: "Shop, office, clients", tasks: ["chat", "voice", "image"], cats: ["business", "automation", "selfhosted"] },
  { id: "designer", name: "Designer", note: "Visuals and UI", tasks: ["image", "chat"], cats: ["images", "web"] },
  { id: "researcher", name: "Researcher", note: "Data, papers and models", tasks: ["chat", "transcribe"], cats: ["data", "ai-text", "agents"] },
];

FTG.languages = [
  { id: "en", name: "English" }, { id: "hi", name: "Hindi" }, { id: "ta", name: "Tamil" },
  { id: "te", name: "Telugu" }, { id: "kn", name: "Kannada" }, { id: "ml", name: "Malayalam" },
  { id: "bn", name: "Bengali" }, { id: "mr", name: "Marathi" }, { id: "gu", name: "Gujarati" },
];

// Guided recipes. "repo" lists alternates: the first one present in the data is used.
// level: 1 = installer, 2 = a few commands, 3 = developer setup.
FTG.tasks = {
  chat: {
    name: "Chat with AI on my computer",
    short: "Private AI chat",
    hfTask: "chat", spaceTask: "chat", modelFormat: "gguf",
    cloud: { name: "HuggingChat", url: "https://huggingface.co/chat/", note: "Free chat with open models, run by Hugging Face. Needs a free account for history." },
    spacesTitle: "Free browser tools: check what your computer can run",
    why: "A chat model runs fully offline once downloaded. Nothing you type leaves your computer.",
    tools: [
      { repo: ["nomic-ai/gpt4all"], level: 1, cpuOk: true, minTier: 1,
        pitch: "Desktop app with a built-in model list. Works without a graphics card.",
        steps: ["Download the installer for your system from the GPT4All page.", "Open it and pick a model from its list. Choose one marked as fitting your machine below.", "Start chatting. It works with the internet off."] },
      { repo: ["menloresearch/jan", "janhq/jan"], level: 1, cpuOk: true, minTier: 1,
        pitch: "Clean desktop app that downloads models from Hugging Face for you.",
        steps: ["Download Jan for your system from its GitHub releases.", "Open the Hub tab and search for the model recommended below.", "Download it and start a chat."] },
      { repo: ["ollama/ollama"], level: 2, cpuOk: true, minTier: 1,
        pitch: "The most popular way to run models. One command pulls a model straight from Hugging Face.",
        steps: ["Install Ollama for your system.", "Open a terminal and run: ollama run hf.co/{model}", "For a ChatGPT-style window, add Open WebUI (listed below)."] },
      { repo: ["open-webui/open-webui"], level: 2, cpuOk: true, minTier: 1, addon: true,
        pitch: "A browser chat window on top of Ollama, with history, files and voice.",
        steps: ["Install Ollama first.", "Follow the Open WebUI quick start (Docker or pip).", "Open it in your browser and pick your Ollama model."] },
      { repo: ["ggml-org/llama.cpp"], level: 3, cpuOk: true, minTier: 1,
        pitch: "The engine underneath most local AI apps, for people who want full control.",
        steps: ["Download a release build or compile it.", "Download the model file below.", "Run llama-server with the model and open the local web page."] },
    ],
  },
  image: {
    name: "Create images with AI",
    short: "AI images",
    hfTask: "image", spaceTask: "image", modelFormat: "fp16",
    why: "Image models need a graphics card with at least 4 GB of memory to run well. Without one, use a free Space in the browser.",
    tools: [
      { repo: ["lllyasviel/Fooocus"], level: 1, cpuOk: false, minTier: 2, ownModel: "Downloads its own SDXL model (about 6–7 GB) on first start, and is tuned to run on 4 GB graphics cards.",
        pitch: "Type a prompt, get an image. Downloads its own model on first start.",
        steps: ["Download the Windows package from the Fooocus README and unzip it.", "Double-click run.bat. The first start downloads several GB of model files.", "Type a prompt in the browser tab that opens."] },
      { repo: ["comfyanonymous/ComfyUI", "Comfy-Org/ComfyUI"], level: 1, cpuOk: false, minTier: 2,
        pitch: "The most powerful option. Build image pipelines from blocks; desktop installer available.",
        steps: ["Install ComfyUI Desktop or the portable package (links in its README).", "Put the model below in the models/checkpoints folder, or use the built-in model manager.", "Open a starter workflow from the templates menu."] },
      { repo: ["lllyasviel/stable-diffusion-webui-forge"], level: 2, cpuOk: false, minTier: 2,
        pitch: "A fast web interface tuned for graphics cards with little memory.",
        steps: ["Download the one-click package from the Forge README.", "Run update.bat, then run.bat.", "Put model files in models/Stable-diffusion."] },
      { repo: ["invoke-ai/InvokeAI"], level: 1, cpuOk: false, minTier: 3,
        pitch: "Polished canvas for designers, with layers and inpainting.",
        steps: ["Download the Invoke launcher for your system.", "Install a starter model from its model manager.", "Use the canvas to generate and edit."] },
    ],
  },
  voice: {
    name: "Turn text into a voiceover",
    short: "Voiceover",
    hfTask: "tts", spaceTask: "tts", modelFormat: "fp16",
    why: "Small voice models run on almost any computer. Voice cloning needs a graphics card.",
    tools: [
      { repo: ["remsky/Kokoro-FastAPI"], level: 2, cpuOk: true, minTier: 1, model: "hexgrad/Kokoro-82M", light: true,
        pitch: "Runs the Kokoro voice model with a simple web page. Fast even without a graphics card.",
        steps: ["Install Docker Desktop.", "Start it with the command in the README quick start (there is a CPU and a GPU version).", "Open the local web page, paste your script and download the audio."] },
      { repo: ["OHF-Voice/piper1-gpl", "rhasspy/piper"], level: 2, cpuOk: true, minTier: 0, ownModel: "Uses Piper voice files, each under 100 MB, so it runs on any computer.",
        pitch: "Very light voices that even run on a Raspberry Pi. Many languages.",
        steps: ["Install it with: pip install piper-tts", "Download a voice for your language from the Piper voices list.", "Run piper with your text to get a .wav file (see README)."] },
      { repo: ["RVC-Boss/GPT-SoVITS", "bilibili/GPT-SoVITS"], level: 1, cpuOk: false, minTier: 3, ownModel: "Comes with its own models and learns your voice from the sample you give it.",
        pitch: "Clone a voice from about a minute of audio. Windows package included.",
        steps: ["Download the Windows integrated package from the README.", "Run go-webui.bat.", "Upload a short clean voice sample and follow the web steps."] },
      { repo: ["resemble-ai/chatterbox"], level: 3, cpuOk: false, minTier: 2, model: "ResembleAI/chatterbox",
        pitch: "Expressive voices and voice cloning from a short sample.",
        steps: ["Install Python, then: pip install chatterbox-tts", "Run the example script from the README.", "Pass a short voice sample to clone it."] },
      { repo: ["coqui-ai/TTS"], level: 3, cpuOk: true, minTier: 2, model: "coqui/XTTS-v2",
        pitch: "Toolkit behind XTTS, which speaks many languages including Hindi.",
        steps: ["Install Python, then: pip install TTS", "List models with: tts --list_models", "Generate speech with the tts command (see README)."] },
    ],
  },
  transcribe: {
    name: "Turn speech into text or subtitles",
    short: "Transcribe",
    hfTask: "asr", spaceTask: "asr", modelFormat: "fp16",
    why: "Whisper models understand about 100 languages, including Hindi and other Indian languages, and run on a normal laptop.",
    tools: [
      { repo: ["chidiwilliams/buzz"], level: 1, cpuOk: true, minTier: 1, ownModel: "Downloads Whisper models from inside the app. Pick tiny or base on a slow computer, large for the best accuracy.",
        pitch: "Desktop app: drop in audio or video, get text and subtitle files.",
        steps: ["Download Buzz for your system from its GitHub releases.", "Open an audio or video file.", "Pick a Whisper model size and export text or .srt subtitles."] },
      { repo: ["ggml-org/whisper.cpp"], level: 2, cpuOk: true, minTier: 1, ownModel: "Uses Whisper models converted for whisper.cpp, from 75 MB (tiny) to about 3 GB (large).",
        pitch: "Fast Whisper on any CPU, also on phones and Raspberry Pi.",
        steps: ["Download a release build or compile it.", "Download a model with the script in the models folder.", "Run whisper-cli on your audio file."] },
      { repo: ["SYSTRAN/faster-whisper"], level: 3, cpuOk: true, minTier: 1, ownModel: "Downloads the Whisper model size you ask for automatically.",
        pitch: "Python library, up to 4x faster than the original Whisper.",
        steps: ["Install Python, then: pip install faster-whisper", "Copy the five-line example from the README.", "Point it at your audio file."] },
    ],
  },
};

FTG.bundles = [
  { id: "creator", name: "Free AI creator stack", note: "Script, voice, images, recording and editing.",
    items: [["ollama/ollama", "Write scripts with a local model"], ["remsky/Kokoro-FastAPI", "Voiceover"], ["lllyasviel/Fooocus", "Thumbnails and images"], ["chidiwilliams/buzz", "Subtitles"], ["obsproject/obs-studio", "Record your screen"], ["mltframework/shotcut", "Edit video"]] },
  { id: "coding", name: "Free coding-agent setup", note: "A local model, an agent in your editor and tools it can use.",
    items: [["ollama/ollama", "Run the model"], ["continuedev/continue", "AI assistant in VS Code"], ["cline/cline", "Coding agent in VS Code"], ["modelcontextprotocol/servers", "MCP servers: files, git, web"], ["anthropics/skills", "Ready-made Claude skills"]] },
  { id: "office", name: "Free self-hosted office", note: "Files, photos, PDFs, passwords and notes on your own machine.",
    items: [["nextcloud/server", "Files and calendar"], ["immich-app/immich", "Photo backup"], ["Stirling-Tools/Stirling-PDF", "PDF tools"], ["dani-garcia/vaultwarden", "Password manager"], ["usememos/memos", "Notes"]] },
  { id: "business", name: "Free small-business kit", note: "Automate work, track customers and send invoices.",
    items: [["n8n-io/n8n", "Automate repetitive work"], ["twentyhq/twenty", "Customer CRM"], ["frappe/erpnext", "Accounts, stock and invoices"], ["makeplane/plane", "Projects and tasks"], ["akaunting/akaunting", "Accounting and invoices"]] },
];

// Common machines for the "pick your setup" list. Memory in GB.
FTG.presets = [
  { id: "phone", name: "Phone or tablet", ram: 6, vram: 0, mobile: true },
  { id: "office8", name: "Office laptop, 8 GB, no graphics card", ram: 8, vram: 0 },
  { id: "office16", name: "Laptop or PC, 16 GB, no graphics card", ram: 16, vram: 0 },
  { id: "rtx3050", name: "Gaming laptop, RTX 3050 / 4 GB", ram: 16, vram: 4, gpu: "NVIDIA RTX 3050" },
  { id: "rtx4060", name: "Gaming laptop, RTX 4060 / 8 GB", ram: 16, vram: 8, gpu: "NVIDIA RTX 4060" },
  { id: "rtx3060", name: "Desktop, RTX 3060 / 12 GB", ram: 32, vram: 12, gpu: "NVIDIA RTX 3060" },
  { id: "rtx4090", name: "Desktop, RTX 4090 / 24 GB", ram: 64, vram: 24, gpu: "NVIDIA RTX 4090" },
  { id: "m1-8", name: "MacBook M1/M2, 8 GB", ram: 8, vram: 0, mac: true },
  { id: "m-16", name: "MacBook M-series, 16 GB", ram: 16, vram: 0, mac: true },
  { id: "m-32", name: "Mac M-series, 32 GB or more", ram: 32, vram: 0, mac: true },
];
