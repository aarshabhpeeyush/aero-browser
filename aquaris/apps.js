// The apps Aquaris comes with. Each one is just a website, opened in a window on the desktop, so
// they all share Aeris's one engine instead of each bringing its own copy of Chrome (that's what
// Discord's and Zoom's desktop apps do, and why they use so much memory).
//   music: true  → it keeps playing when you minimise it (it never naps)
//   size         → the window size it opens at
//   glyph        → its icon: a simple white drawing (24×24) on a rounded square of its colour.
//                  "currentColor" inside a glyph is the app's colour (for cut-outs).
//   frame: true  → on the web version (iPad) it opens inside Aquaris; other sites refuse to be
//                  inside another website, so there they open in their own tab
// The glyphs are Aquaris's own simple drawings, so every icon matches.

const AQUARIS_APPS = [
  {
    id: "discord", name: "Discord", url: "https://discord.com/app", color: "#5865f2", about: "Chat and call your friends",
    glyph: `<path fill="#fff" d="M6 6.6A2.6 2.6 0 0 1 8.6 4h6.8A2.6 2.6 0 0 1 18 6.6v6.8a2.6 2.6 0 0 1-2.6 2.6H11.2L7.6 19v-3.1A2.4 2.4 0 0 1 6 13.6z"/><circle cx="9.8" cy="10" r="1.35" fill="currentColor"/><circle cx="14.2" cy="10" r="1.35" fill="currentColor"/>`
  },
  {
    id: "whatsapp", name: "WhatsApp", url: "https://web.whatsapp.com/", color: "#25d366", about: "Messages from your phone",
    glyph: `<path fill="#fff" d="M12 4.2a7.8 7.8 0 0 0-6.7 11.8l-1 3.7 3.8-1A7.8 7.8 0 1 0 12 4.2z"/><path fill="currentColor" d="M9.6 8.4c.3-.3.7-.3 1 0l.9 1.2c.2.3.2.6 0 .9l-.4.5c.5 1 1.2 1.7 2.2 2.2l.5-.4c.3-.2.6-.2.9 0l1.2.9c.3.3.3.7 0 1l-.6.6c-.6.6-1.5.7-2.2.3-1.8-.9-3.2-2.3-4.1-4.1-.4-.7-.3-1.6.3-2.2z"/>`
  },
  {
    id: "ytmusic", name: "YouTube Music", url: "https://music.youtube.com/", color: "#ff1f3d", music: true, about: "Songs and videos",
    glyph: `<circle cx="12" cy="12" r="6.7" fill="none" stroke="#fff" stroke-width="1.9"/><path fill="#fff" d="M10.4 9.1v5.8l4.8-2.9z"/>`
  },
  {
    id: "youtube", name: "YouTube", url: "https://www.youtube.com/", color: "#ff0000", about: "Videos",
    glyph: `<rect x="3.8" y="6.4" width="16.4" height="11.2" rx="3.4" fill="#fff"/><path fill="currentColor" d="M10.3 9.4v5.2l4.5-2.6z"/>`
  },
  {
    id: "zoom", name: "Zoom", url: "https://app.zoom.us/wc", color: "#0b5cff", about: "Video calls and meetings",
    glyph: `<rect x="3.8" y="7.2" width="11.4" height="9.6" rx="2.6" fill="#fff"/><path fill="#fff" d="M16.2 10.6l4-2.5v7.8l-4-2.5z"/>`
  },
  {
    id: "gmail", name: "Gmail", url: "https://mail.google.com/", color: "#ea4335", about: "Your email",
    glyph: `<rect x="4.5" y="6.3" width="15" height="11.4" rx="2.2" fill="#fff"/><path d="M5.6 8l6.4 4.9L18.4 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
  },
  {
    id: "docs", name: "Google Docs", url: "https://docs.google.com/document/", color: "#3b7cf0", about: "Write documents",
    glyph: `<path fill="#fff" d="M8.2 4h5.6L18 8.2v10.2a1.6 1.6 0 0 1-1.6 1.6H8.2a1.6 1.6 0 0 1-1.6-1.6V5.6A1.6 1.6 0 0 1 8.2 4z"/><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="M9.3 11.3h5.4M9.3 13.8h5.4M9.3 16.3h3.6"/>`
  },
  {
    id: "photopea", name: "Photopea", url: "https://www.photopea.com/", frame: true, color: "#13a089", about: "Edit pictures, like Photoshop", size: [1180, 760],
    glyph: `<rect x="4.5" y="5.5" width="15" height="13" rx="2.6" fill="#fff"/><path fill="currentColor" d="M6.6 16.4l3.4-4 2.6 2.6 2-2.1 2.8 3.5z"/><circle cx="15" cy="9.4" r="1.6" fill="currentColor"/>`
  },
  {
    id: "opencut", name: "OpenCut", url: "https://opencut.app/", color: "#1d1d1f", about: "Edit videos (free and open source)", size: [1240, 780],
    glyph: `<rect x="4.2" y="6.2" width="15.6" height="11.6" rx="2.4" fill="#fff"/><path fill="currentColor" d="M10.2 9.3v5.4l4.6-2.7z"/><path d="M4.2 9.4h2.2M4.2 12h2.2M4.2 14.6h2.2M17.6 9.4h2.2M17.6 12h2.2M17.6 14.6h2.2" stroke="currentColor" stroke-width="1.1"/>`
  },
  {
    id: "vscode", name: "VS Code", url: "https://vscode.dev/", color: "#1478d4", about: "Write code", size: [1180, 760],
    glyph: `<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.6 8L4.8 12l3.8 4M15.4 8l3.8 4-3.8 4M13.1 6.6l-2.2 10.8"/></g>`
  }
];

// In the dock to start with (right-click an app to pin or unpin it)
const AQUARIS_PINNED = ["discord", "ytmusic", "whatsapp", "photopea"];

// ----- Websites that can stand in for programs on Windows and Mac -----
// Not on your desktop to begin with: get them from Aqua Store → Web apps. Each one wears its website's
// own icon (the symbol only shows until that's found). "instead" says which program it replaces.
const AQUARIS_EXTRA_APPS = [
  // Where there's a good one, these are the PRIVATE choice: open source, end-to-end encrypted, or
  // they do their work on your own computer instead of uploading your files.
  ["teams", "Microsoft Teams", "https://teams.microsoft.com/", "#5059c9", "chat", "Chats, calls and classes", "the Teams app"],
  ["classroom", "Google Classroom", "https://classroom.google.com/", "#1e8e3e", "school", "Classes and homework", "the Classroom app"],
  ["cryptpad", "CryptPad", "https://cryptpad.fr/", "#0087ff", "grid", "Encrypted documents, spreadsheets, slides and whiteboards", "Word, Excel or PowerPoint"],
  ["protonmail", "Proton Mail", "https://mail.proton.me/", "#6d4aff", "mail", "Encrypted email", "Outlook or Mail"],
  ["protoncal", "Proton Calendar", "https://calendar.proton.me/", "#6d4aff", "clock", "An encrypted calendar", "Calendar"],
  ["protondrive", "Proton Drive", "https://drive.proton.me/", "#6d4aff", "drive", "Encrypted cloud storage", "OneDrive or iCloud Drive"],
  ["stdnotes", "Standard Notes", "https://app.standardnotes.com/", "#086dd6", "pencil", "Encrypted notes", "OneNote or Notes"],
  ["bentopdf", "BentoPDF", "https://bentopdf.com/", "#e23b3b", "book", "PDF tools that never upload your files", "Adobe Acrobat"],
  ["meet", "Google Meet", "https://meet.google.com/", "#00897b", "video", "Video calls", "the Meet app"],
  ["jitsi", "Jitsi Meet", "https://meet.jit.si/", "#1d76ba", "video", "Free, private video calls, no account needed", "Zoom or FaceTime"],
  ["canva", "Canva", "https://www.canva.com/", "#00c4cc", "brush", "Posters, slides, videos and more", "Publisher or Pages"],
  ["penpot", "Penpot", "https://design.penpot.app/", "#1f1f1f", "brush", "Open-source design and prototypes", "Figma or Sketch"],
  ["excalidraw", "Excalidraw", "https://excalidraw.com/", "#6965db", "pencil", "A hand-drawn whiteboard (encrypted when shared)", "Whiteboard or Freeform"],
  ["diagrams", "draw.io", "https://app.diagrams.net/", "#f08705", "split", "Flowcharts and diagrams, kept on your computer", "Visio"],
  ["streamyard", "StreamYard", "https://streamyard.com/", "#2b6cf6", "film", "Stream live or record shows, with guests and layouts", "OBS"],
  ["audiomass", "AudioMass", "https://audiomass.co/", "#2d3748", "speaker", "Record and edit sound, on your computer", "Audacity"],
  ["bandlab", "BandLab", "https://www.bandlab.com/studio", "#f12c18", "music", "Make music with instruments and loops", "GarageBand"],
  ["squoosh", "Squoosh", "https://squoosh.app/", "#ff3385", "down", "Shrink and convert pictures, on your computer", "Paint's Resize or Preview"],
  ["jupyter", "Python (JupyterLite)", "https://jupyter.org/try-jupyter/lab/", "#f37626", "code", "Python that runs right in Aquaris", "Python and IDLE"],
  ["scratch", "Scratch", "https://scratch.mit.edu/projects/editor/", "#ff8c1a", "game", "Make games and stories with blocks", "the Scratch app"],
  ["desmos", "Desmos", "https://www.desmos.com/calculator", "#2f7a3c", "calc", "A graphing calculator", "a graphing calculator"],
  ["tinkercad", "Tinkercad", "https://www.tinkercad.com/dashboard", "#1477d1", "box", "3D design, circuits and code blocks", "3D design programs"],
  ["ente", "Ente Photos", "https://web.ente.io/", "#00b33c", "camera", "Encrypted photo backup", "Google Photos or iCloud Photos"],
  ["libretranslate", "LibreTranslate", "https://libretranslate.com/", "#2c7be5", "chat", "Open-source translation", "Translator"],
  ["osm", "OpenStreetMap", "https://www.openstreetmap.org/", "#7ebc6f", "globe", "Free maps made by people everywhere", "Maps"],
  ["remote", "Chrome Remote Desktop", "https://remotedesktop.google.com/access", "#1a73e8", "pc", "Use another computer from here", "Remote Desktop"],
  ["ezyzip", "ezyZip", "https://www.ezyzip.com/", "#43a047", "box", "Open and make .zip, .rar and .7z files, on your computer", "WinRAR or 7-Zip"],
  ["bitwarden", "Bitwarden", "https://vault.bitwarden.com/", "#175ddc", "lock", "An open-source, encrypted password manager", "a password manager"],
  // AI helpers (no "private" swap for these)
  ["claude", "Claude", "https://claude.ai/", "#d97757", "star", "Claude, the AI assistant by Anthropic", ""],
  ["gemini", "Gemini", "https://gemini.google.com/", "#4285f4", "star", "Google's AI assistant", ""],
  ["chatgpt", "ChatGPT", "https://chatgpt.com/", "#10a37f", "chat", "OpenAI's AI assistant", ""],
  // ----- Added in the overhaul: learning, planning, engineering and everyday tools -----
  ["sheets", "Google Sheets", "https://docs.google.com/spreadsheets/", "#1e8e3e", "grid", "Spreadsheets", "Excel or Numbers"],
  ["slides", "Google Slides", "https://docs.google.com/presentation/", "#f4b400", "gallery", "Slides for presentations", "PowerPoint or Keynote"],
  ["gdrive", "Google Drive", "https://drive.google.com/", "#1a73e8", "drive", "Your files in Google's cloud", "OneDrive or iCloud Drive"],
  ["gcal", "Google Calendar", "https://calendar.google.com/", "#1a73e8", "clock", "Your calendar", "Calendar"],
  ["office", "Microsoft 365", "https://www.office.com/", "#d83b01", "file", "Word, Excel and PowerPoint online", "the Office programs"],
  ["khan", "Khan Academy", "https://www.khanacademy.org/", "#14bf96", "school", "Free lessons in maths, science and more", ""],
  ["duolingo", "Duolingo", "https://www.duolingo.com/", "#58cc02", "chat", "Learn a language in short lessons", ""],
  ["wolfram", "WolframAlpha", "https://www.wolframalpha.com/", "#dd1100", "calc", "Answers maths and science questions", ""],
  ["geogebra", "GeoGebra", "https://www.geogebra.org/calculator", "#6557d2", "calc", "Geometry, graphs and 3D maths", ""],
  ["quizlet", "Quizlet", "https://quizlet.com/", "#4255ff", "book", "Flashcards and practice tests", ""],
  ["wikipedia", "Wikipedia", "https://www.wikipedia.org/", "#636466", "book", "The free encyclopedia", ""],
  ["phet", "PhET Simulations", "https://phet.colorado.edu/", "#f7a400", "school", "Science and maths experiments to play with", ""],
  ["typingclub", "TypingClub", "https://www.typingclub.com/", "#2a9d8f", "pencil", "Learn to type fast with all ten fingers", ""],
  ["archive", "Internet Archive", "https://archive.org/", "#2c2c2c", "book", "Old websites, books, films and music", ""],
  ["notion", "Notion", "https://www.notion.so/", "#191919", "list", "Notes, to-do lists and plans in one place", "OneNote or Notes"],
  ["trello", "Trello", "https://trello.com/", "#0c66e4", "columns", "Boards to plan projects, card by card", ""],
  ["todoist", "Todoist", "https://app.todoist.com/", "#e44332", "list", "A to-do list with reminders", "Microsoft To Do or Reminders"],
  ["keep", "Google Keep", "https://keep.google.com/", "#fbbc04", "pencil", "Quick notes and lists", "Sticky Notes"],
  ["telegram", "Telegram", "https://web.telegram.org/", "#229ed9", "chat", "Messages and groups", "the Telegram app"],
  // No Spotify: its web player doesn't work in Aquaris (use the Spotify program through PC Apps)
  ["soundcloud", "SoundCloud", "https://soundcloud.com/", "#ff5500", "music", "Music from artists big and small", ""],
  ["ted", "TED", "https://www.ted.com/talks", "#e62b1e", "video", "Short talks about big ideas", ""],
  ["figma", "Figma", "https://www.figma.com/", "#a259ff", "brush", "Design apps, websites and icons", "Sketch or Adobe XD"],
  ["tldraw", "tldraw", "https://www.tldraw.com/", "#1d1d1d", "pencil", "A quick, simple whiteboard", ""],
  ["piskel", "Piskel", "https://www.piskelapp.com/p/create", "#2a8bd2", "game", "Draw pixel art and animated sprites", ""],
  ["musiclab", "Chrome Music Lab", "https://musiclab.chromeexperiments.com/", "#f4b400", "music", "Play with music and sound", ""],
  ["github", "GitHub", "https://github.com/", "#24292f", "code", "Your code projects and everyone else's", "GitHub Desktop"],
  ["codepen", "CodePen", "https://codepen.io/pen/", "#1e1f26", "code", "Try HTML, CSS and JavaScript live", ""],
  ["mdn", "MDN Web Docs", "https://developer.mozilla.org/", "#1b1b1b", "book", "How websites work, explained", ""],
  ["wokwi", "Wokwi", "https://wokwi.com/", "#1a8f5a", "chip", "Try Arduino and electronics projects before you build them", ""],
  ["arduino", "Arduino Cloud Editor", "https://app.arduino.cc/sketches", "#00878f", "chip", "Write Arduino code and upload it to your board", "the Arduino IDE"],
  ["circuitjs", "Circuit Simulator", "https://www.falstad.com/circuit/circuitjs.html", "#2c7be5", "chip", "Watch electricity flow through circuits", ""],
  ["onshape", "Onshape", "https://cad.onshape.com/", "#0a6ccc", "box", "3D CAD that engineers use, free for students", "SolidWorks or Fusion"],
  ["gmaps", "Google Maps", "https://www.google.com/maps", "#34a853", "globe", "Maps and directions", "Maps"],
  ["deepl", "DeepL", "https://www.deepl.com/translator", "#0f2b46", "chat", "Very natural translation", "Translator"],
  ["speedtest", "Speedtest", "https://www.speedtest.net/", "#141526", "wifi", "Check how fast your internet is", ""],
  ["cloudconvert", "CloudConvert", "https://cloudconvert.com/", "#e04848", "split", "Turn a file into another type", ""],
  ["virustotal", "VirusTotal", "https://www.virustotal.com/", "#394eff", "lock", "Check a file or link for viruses", ""],
  ["hibp", "Have I Been Pwned", "https://haveibeenpwned.com/", "#2a6379", "lock", "Check if your email was in a data leak", ""],
  // ----- The big everyday ones -----
  ["netflix", "Netflix", "https://www.netflix.com/", "#e50914", "film", "Films and series", "the Netflix app"],
  ["primevideo", "Prime Video", "https://www.primevideo.com/", "#1a98ff", "film", "Films and series from Amazon", "the Prime Video app"],
  ["disneyplus", "Disney+", "https://www.disneyplus.com/", "#113ccf", "film", "Disney, Pixar, Marvel and Star Wars", "the Disney+ app"],
  ["twitch", "Twitch", "https://www.twitch.tv/", "#9146ff", "video", "Live streams", ""],
  ["reddit", "Reddit", "https://www.reddit.com/", "#ff4500", "chat", "Communities about everything", ""],
  ["pinterest", "Pinterest", "https://www.pinterest.com/", "#e60023", "image", "Boards of ideas and inspiration", ""],
  ["instagram", "Instagram", "https://www.instagram.com/", "#e1306c", "camera", "Photos and reels from friends", "the Instagram app"],
  ["outlook", "Outlook", "https://outlook.live.com/", "#0078d4", "mail", "Email and calendar from Microsoft", "the Outlook app"],
  ["onedrive", "OneDrive", "https://onedrive.live.com/", "#0078d4", "cloud", "Your files in Microsoft's cloud", ""],
  ["dropbox", "Dropbox", "https://www.dropbox.com/home", "#0061ff", "box", "Store and share files", "the Dropbox app"],
  ["slack", "Slack", "https://app.slack.com/", "#4a154b", "chat", "Team chat", "the Slack app"],
  ["grammarly", "Grammarly", "https://app.grammarly.com/", "#15c39a", "pencil", "Checks your spelling and grammar", ""],
  ["kahoot", "Kahoot!", "https://kahoot.it/", "#46178f", "game", "Join a class quiz with a game PIN", ""],
  ["copilot", "Copilot", "https://copilot.microsoft.com/", "#0078d4", "star", "Microsoft's AI assistant", ""],
  ["perplexity", "Perplexity", "https://www.perplexity.ai/", "#20808d", "search", "AI search that shows its sources", ""],
  ["gtranslate", "Google Translate", "https://translate.google.com/", "#4285f4", "chat", "Translate words, websites and documents", "Translator"],
  ["gphotos", "Google Photos", "https://photos.google.com/", "#fbbc04", "image", "Your photos and videos", "Photos"],
  ["gearth", "Google Earth", "https://earth.google.com/web/", "#4285f4", "globe", "Fly around the world in 3D", "the Google Earth app"],
  ["chess", "Chess.com", "https://www.chess.com/play", "#81b64c", "game", "Play chess with people or the computer", ""],
  ["monkeytype", "Monkeytype", "https://monkeytype.com/", "#e2b714", "pencil", "A typing speed test", ""],
  // Private and open-source ones (the Private tab)
  ["tuta", "Tuta Mail", "https://app.tuta.com/", "#d93636", "mail", "Encrypted, open-source email and calendar", "Outlook or Mail"],
  ["protonpass", "Proton Pass", "https://pass.proton.me/", "#6d4aff", "lock", "An encrypted password manager", "a password manager"],
  ["lumo", "Lumo", "https://lumo.proton.me/", "#6d4aff", "chat", "Proton's private AI assistant: it keeps no logs of your chats", ""],
  ["duckai", "Duck.ai", "https://duck.ai/", "#de5833", "chat", "Private, anonymous chats with AI models", ""],
  ["ddg", "DuckDuckGo", "https://duckduckgo.com/", "#de5833", "search", "Search that doesn't track you", ""],
  ["startpage", "Startpage", "https://www.startpage.com/", "#6573ff", "search", "Google's results, without the tracking", ""],
  ["bravesearch", "Brave Search", "https://search.brave.com/", "#fb542b", "search", "An independent, private search engine", ""],
  ["element", "Element", "https://app.element.io/", "#0dbd8b", "chat", "Encrypted, open-source chat and rooms", ""],
  ["mastodon", "Mastodon", "https://mastodon.social/", "#6364ff", "chat", "Open-source social network with no ads or algorithm", ""],
  ["wormhole", "Wormhole", "https://wormhole.app/", "#3b82f6", "up", "Send big files, end-to-end encrypted", ""],
  ["codeberg", "Codeberg", "https://codeberg.org/", "#2185d0", "code", "Open-source home for code, run by a non-profit", ""]
].map(([id, name, url, color, symbol, about, instead]) => ({ id, name, url, color, symbol, about, instead, extra: true }));
AQUARIS_APPS.push(...AQUARIS_EXTRA_APPS);

// Sections on the Web apps page, so similar apps sit together (Docs next to Sheets and Slides)
const WEB_APP_SECTIONS = [
  ["School & work", ["gmail", "outlook", "docs", "sheets", "slides", "gdrive", "gcal", "classroom", "teams", "slack", "office", "onedrive", "dropbox", "grammarly", "cryptpad", "protonmail", "tuta", "protoncal", "protondrive", "stdnotes", "bentopdf"]],
  ["Learn", ["khan", "duolingo", "wolfram", "geogebra", "quizlet", "wikipedia", "phet", "typingclub", "kahoot", "archive"]],
  ["Plan & organise", ["notion", "trello", "todoist", "keep"]],
  ["Social", ["reddit", "instagram", "pinterest", "mastodon"]],
  ["Calls & chat", ["discord", "whatsapp", "telegram", "element", "zoom", "meet", "jitsi"]],
  ["AI", ["claude", "gemini", "chatgpt", "copilot", "perplexity", "lumo", "duckai"]],
  ["Music & videos", ["ytmusic", "youtube", "soundcloud", "netflix", "primevideo", "disneyplus", "twitch", "ted"]],
  ["Create", ["photopea", "canva", "figma", "penpot", "excalidraw", "tldraw", "diagrams", "piskel", "opencut", "streamyard", "audiomass", "bandlab", "musiclab", "squoosh"]],
  ["Code & engineering", ["vscode", "github", "codeberg", "codepen", "mdn", "jupyter", "scratch", "desmos", "tinkercad", "wokwi", "arduino", "circuitjs", "onshape"]],
  ["Play", ["chess", "monkeytype"]],
  ["Handy tools", ["gmaps", "gearth", "gtranslate", "gphotos", "deepl", "ente", "libretranslate", "osm", "remote", "ezyzip", "cloudconvert", "speedtest", "bitwarden", "protonpass", "wormhole", "ddg", "startpage", "bravesearch", "virustotal", "hibp"]]
];

// More private and open-source web apps. These live only in the Private tab (and search), so the
// Web apps page stays the everyday list.
const PRIVATE_ONLY_APPS = [
  ["mailfence", "Mailfence", "https://mailfence.com/", "#1a73c9", "mail", "Encrypted email, calendar and documents"],
  ["startmail", "StartMail", "https://www.startmail.com/", "#1d6fe0", "mail", "Private email, with throwaway addresses"],
  ["simplelogin", "SimpleLogin", "https://app.simplelogin.io/", "#e3156a", "mail", "Hide your real email behind aliases"],
  ["addy", "addy.io", "https://app.addy.io/", "#19216c", "mail", "Open-source email aliases that forward to you"],
  ["calcom", "Cal.com", "https://cal.com/", "#111827", "clock", "Open-source booking pages for meetings"],
  ["rallly", "Rallly", "https://rallly.co/", "#4f46e5", "clock", "Find a time that works for everyone"],
  ["framadate", "Framadate", "https://framadate.org/", "#cc2d18", "clock", "Open-source polls and date picking"],
  ["filen", "Filen", "https://app.filen.io/", "#111111", "cloud", "Encrypted cloud storage"],
  ["internxt", "Internxt Drive", "https://drive.internxt.com/", "#0066ff", "drive", "Open-source, encrypted cloud storage"],
  ["pairdrop", "PairDrop", "https://pairdrop.net/", "#4285f4", "wifi", "Send files to devices nearby, straight across"],
  ["vert", "VERT", "https://vert.sh/", "#f2a33a", "reload", "Convert files on your own computer"],
  ["docuseal", "DocuSeal", "https://www.docuseal.com/", "#1f2937", "pencil", "Open-source document signing"],
  ["notesnook", "Notesnook", "https://app.notesnook.com/", "#008837", "pencil", "Open-source, encrypted notes"],
  ["affine", "AFFiNE", "https://app.affine.pro/", "#1e96eb", "grid", "Open-source docs, whiteboards and databases in one"],
  ["grist", "Grist", "https://docs.getgrist.com/", "#16b378", "columns", "Open-source spreadsheets that work like a database"],
  ["baserow", "Baserow", "https://baserow.io/", "#4e5cfe", "columns", "Open-source tables and databases, no code"],
  ["overleaf", "Overleaf", "https://www.overleaf.com/", "#138a07", "file", "Write maths and science papers in LaTeX"],
  ["stackedit", "StackEdit", "https://stackedit.io/app", "#3c76c6", "pencil", "A Markdown editor that keeps files on your computer"],
  ["riseuppad", "Riseup Pad", "https://pad.riseup.net/", "#d33b2c", "file", "Quick shared notes, no account"],
  ["languagetool", "LanguageTool", "https://languagetool.org/", "#2d68f0", "pencil", "Open-source spelling and grammar checks"],
  ["zotero", "Zotero", "https://www.zotero.org/", "#cc2936", "book", "Collect sources and make citations"],
  ["ankiweb", "AnkiWeb", "https://ankiweb.net/", "#2c6eb5", "school", "Open-source flashcards that space out your revision"],
  ["superprod", "Super Productivity", "https://app.super-productivity.com/", "#6495ed", "list", "Open-source to-dos and focus timer"],
  ["wallabag", "wallabag", "https://app.wallabag.it/", "#2a3a4a", "book", "Save articles to read later"],
  ["newsblur", "NewsBlur", "https://newsblur.com/", "#e9a13b", "list", "Open-source news reader for your favourite sites"],
  ["graphite", "Graphite", "https://editor.graphite.rs/", "#473a3a", "brush", "Open-source vector and image editor"],
  ["svgedit", "SVG-Edit", "https://svgedit.netlify.app/editor/index.html", "#e44d26", "brush", "Draw vector graphics in the browser"],
  ["mermaid", "Mermaid Live", "https://mermaid.live/", "#ff3670", "split", "Type text, get diagrams"],
  ["markmap", "Markmap", "https://markmap.js.org/repl", "#2f8e5a", "split", "Turn notes into a mind map"],
  ["minipaint", "miniPaint", "https://viliusle.github.io/miniPaint/", "#4a90d9", "brush", "Open-source photo editing"],
  ["kleki", "Kleki", "https://kleki.com/", "#2d5bff", "brush", "Paint and sketch, made by one artist"],
  ["jspaint", "JS Paint", "https://jspaint.app/", "#008080", "bucket", "The classic paint program, open source"],
  ["blockbench", "Blockbench", "https://web.blockbench.net/", "#1e93d9", "box", "Make low-poly 3D models"],
  ["wavacity", "Wavacity", "https://wavacity.com/", "#1d5fd1", "speaker", "A full audio editor in the browser"],
  ["beepbox", "BeepBox", "https://www.beepbox.co/", "#5b2fd6", "music", "Make chiptune songs"],
  ["signalmidi", "Signal", "https://signal.vercel.app/edit", "#0d6efd", "music", "Open-source MIDI music editor"],
  ["omniclip", "Omniclip", "https://omniclip.app/", "#7c3aed", "film", "Open-source video editor that never uploads"],
  ["sepiasearch", "SepiaSearch", "https://sepiasearch.org/", "#f1680d", "video", "Search PeerTube's open video sites"],
  ["radiobrowser", "Radio Browser", "https://www.radio-browser.info/", "#3b6fb6", "music", "Thousands of internet radio stations"],
  ["fma", "Free Music Archive", "https://freemusicarchive.org/", "#e03737", "music", "Free, legal music to listen to and use"],
  ["wire", "Wire", "https://app.wire.com/", "#0772de", "chat", "Encrypted messages and calls"],
  ["bravetalk", "Brave Talk", "https://talk.brave.com/", "#fb542b", "video", "Private video calls"],
  ["pixelfed", "Pixelfed", "https://pixelfed.social/", "#6366f1", "camera", "Photo sharing with no ads or tracking"],
  ["lemmy", "Lemmy", "https://lemmy.world/", "#00bc8c", "chat", "Open-source communities and discussions"],
  ["mojeek", "Mojeek", "https://www.mojeek.com/", "#7ab93c", "search", "Its own search index, no tracking"],
  ["qwant", "Qwant", "https://www.qwant.com/", "#5c97ff", "search", "European search that doesn't track you"],
  ["ecosia", "Ecosia", "https://www.ecosia.org/", "#008009", "search", "Search that plants trees with its profits"],
  ["swisscows", "Swisscows", "https://swisscows.com/", "#e00a1e", "search", "Family-friendly private search"],
  ["metager", "MetaGer", "https://metager.org/", "#ff8000", "search", "Non-profit private search"],
  ["kagi", "Kagi", "https://kagi.com/", "#ffb319", "search", "Paid search with no ads"],
  ["venice", "Venice", "https://venice.ai/", "#d0383c", "chat", "Private AI chat that keeps your chats on your device"],
  ["osmand", "OsmAnd Map", "https://osmand.net/map", "#ff8800", "globe", "Maps and routes from OpenStreetMap"],
  ["umap", "uMap", "https://umap.openstreetmap.fr/", "#79c23e", "globe", "Make your own maps"],
  ["merrysky", "Merry Sky", "https://merrysky.net/", "#3fa2e8", "sun", "A simple weather forecast with no ads"],
  ["keeweb", "KeeWeb", "https://app.keeweb.info/", "#3b88d6", "lock", "Open-source password manager for KeePass files"],
  ["enteauth", "Ente Auth", "https://auth.ente.io/", "#8f33d6", "lock", "Open-source two-factor codes, backed up encrypted"],
  ["privatebin", "PrivateBin", "https://privatebin.net/", "#4b6584", "copy", "Share text that only the link can open"],
  ["yopass", "Yopass", "https://yopass.se/", "#2563eb", "lock", "Share a secret that deletes itself once read"],
  ["coveryourtracks", "Cover Your Tracks", "https://coveryourtracks.eff.org/", "#d21d2b", "view", "See how well your browser hides you"],
  ["mozmonitor", "Mozilla Monitor", "https://monitor.mozilla.org/", "#592acb", "bell", "Find out if your data was in a breach"],
  ["tosdr", "ToS;DR", "https://tosdr.org/", "#2a6ca4", "info", "Website terms and privacy policies, rated"],
  ["privacyguides", "Privacy Guides", "https://www.privacyguides.org/", "#ffd06f", "book", "Honest guides to private apps and settings"],
  ["ipleak", "IP Leak", "https://ipleak.net/", "#2b4b77", "wifi", "Check what your connection gives away"],
  ["librespeed", "LibreSpeed", "https://librespeed.org/", "#3399cc", "wifi", "An open-source internet speed test"],
  ["cyberchef", "CyberChef", "https://gchq.github.io/CyberChef/", "#2a6dbb", "code", "Encode, decode and convert data"],
  ["ittools", "IT Tools", "https://it-tools.tech/", "#18a058", "code", "Handy open-source developer tools"],
  ["gitlab", "GitLab", "https://gitlab.com/", "#fc6d26", "code", "Open-source home for code and projects"],
  ["sourcehut", "SourceHut", "https://sr.ht/", "#333333", "code", "Simple, open-source code hosting"],
  ["p5js", "p5.js Editor", "https://editor.p5js.org/", "#ed225d", "code", "Code art and animations"],
  ["godot", "Godot Editor", "https://editor.godotengine.org/releases/latest/", "#478cbf", "game", "The open-source game engine, in the browser"],
  ["freecodecamp", "freeCodeCamp", "https://www.freecodecamp.org/learn", "#0a0a23", "code", "Learn to code for free, from a non-profit"],
  ["odinproject", "The Odin Project", "https://www.theodinproject.com/", "#ce973e", "code", "A free, open-source web development course"],
  ["exercism", "Exercism", "https://exercism.org/", "#604fcd", "code", "Coding practice with real mentors, non-profit"],
  ["openstax", "OpenStax", "https://openstax.org/", "#f36b32", "book", "Free school and university textbooks"],
  ["gutenberg", "Project Gutenberg", "https://www.gutenberg.org/", "#8c1515", "book", "Over 70,000 free ebooks"],
  ["standardebooks", "Standard Ebooks", "https://standardebooks.org/", "#5c5c5c", "book", "Beautiful free classic books"],
  ["openlibrary", "Open Library", "https://openlibrary.org/", "#e1dcc5", "book", "Borrow books for free"],
  ["mitocw", "MIT OpenCourseWare", "https://ocw.mit.edu/", "#a31f34", "school", "Free courses from MIT"],
  ["lichess", "Lichess", "https://lichess.org/", "#4d4d4d", "game", "Free, open-source chess with no ads"],
  ["sandspiel", "Sandspiel", "https://sandspiel.club/", "#e8b04b", "game", "A falling-sand game to play with"],
  ["hextris", "Hextris", "https://hextris.io/", "#e74c3c", "game", "An open-source puzzle game"]
].map(([id, name, url, color, symbol, about]) => ({ id, name, url, color, symbol, about, instead: "", extra: true, privOnly: true }));
AQUARIS_APPS.push(...PRIVATE_ONLY_APPS);

// The Private tab: open-source or privacy-first web apps, each next to the big-company app it
// can replace (the card says "Instead of …")
const PRIVATE_APP_SECTIONS = [
  ["Email & calendar", [["protonmail", "Gmail"], ["tuta", "Gmail or Outlook"], ["mailfence", "Gmail"], ["startmail", "Gmail"], ["simplelogin", "giving out your real email"], ["addy", "giving out your real email"], ["protoncal", "Google Calendar"], ["calcom", "Calendly"], ["rallly", "Doodle"], ["framadate", "Doodle"]]],
  ["Files & photos", [["protondrive", "Google Drive"], ["filen", "Google Drive"], ["internxt", "Dropbox"], ["ente", "Google Photos"], ["wormhole", "WeTransfer"], ["pairdrop", "AirDrop"], ["bentopdf", "online PDF sites"], ["vert", "CloudConvert"], ["docuseal", "DocuSign"], ["squoosh", "TinyPNG"]]],
  ["Docs, notes & study", [["cryptpad", "Google Docs"], ["affine", "Notion"], ["notesnook", "Evernote"], ["stdnotes", "Google Keep"], ["grist", "Airtable"], ["baserow", "Airtable"], ["overleaf", "Word for maths"], ["stackedit", "online Markdown sites"], ["riseuppad", "Google Docs"], ["languagetool", "Grammarly"], ["zotero", "citation websites"], ["ankiweb", "Quizlet"], ["superprod", "Todoist"], ["wallabag", "Pocket"], ["newsblur", "Google News"]]],
  ["Design & draw", [["penpot", "Figma"], ["graphite", "Illustrator"], ["svgedit", "Illustrator"], ["excalidraw", "Miro"], ["tldraw", "FigJam"], ["diagrams", "Lucidchart"], ["mermaid", "Lucidchart"], ["markmap", "MindMeister"], ["minipaint", "Photoshop"], ["kleki", "Procreate"], ["jspaint", "Paint"], ["piskel", "Aseprite"], ["blockbench", "paid 3D model makers"]]],
  ["Music & video", [["wavacity", "Audacity downloads"], ["audiomass", "online audio editors"], ["beepbox", "GarageBand"], ["signalmidi", "FL Studio"], ["omniclip", "CapCut"], ["opencut", "CapCut"], ["sepiasearch", "YouTube"], ["radiobrowser", "radio apps"], ["fma", "Spotify"]]],
  ["Chat, calls & social", [["element", "Discord or WhatsApp"], ["wire", "WhatsApp"], ["jitsi", "Zoom"], ["bravetalk", "Google Meet"], ["mastodon", "X"], ["pixelfed", "Instagram"], ["lemmy", "Reddit"]]],
  ["Search & AI", [["ddg", "Google Search"], ["startpage", "Google Search"], ["bravesearch", "Google Search"], ["mojeek", "Google Search"], ["qwant", "Google Search"], ["ecosia", "Google Search"], ["swisscows", "Google Search"], ["metager", "Google Search"], ["kagi", "Google Search"], ["duckai", "ChatGPT"], ["lumo", "ChatGPT or Gemini"], ["venice", "ChatGPT"]]],
  ["Learn & read", [["wikipedia", "ad-filled answer sites"], ["khan", "paid tutoring apps"], ["phet", "paid lab simulations"], ["openstax", "paid textbooks"], ["mitocw", "paid online courses"], ["gutenberg", "the Kindle Store"], ["standardebooks", "the Kindle Store"], ["openlibrary", "Kindle Unlimited"], ["archive", "paywalled libraries"], ["freecodecamp", "Codecademy"], ["odinproject", "Udemy"], ["exercism", "LeetCode"]]],
  ["Maps, weather & translate", [["osm", "Google Maps"], ["osmand", "Google Maps"], ["umap", "Google My Maps"], ["merrysky", "weather sites full of ads"], ["libretranslate", "Google Translate"]]],
  ["Code & build", [["codeberg", "GitHub"], ["gitlab", "GitHub"], ["sourcehut", "GitHub"], ["jupyter", "Google Colab"], ["p5js", "paid creative-coding sites"], ["godot", "Unity"], ["circuitjs", "Tinkercad Circuits"], ["ittools", "ad-filled tool sites"], ["cyberchef", "ad-filled converter sites"]]],
  ["Passwords & safety", [["bitwarden", "your browser's saved passwords"], ["protonpass", "your browser's saved passwords"], ["keeweb", "LastPass"], ["enteauth", "Google Authenticator"], ["privatebin", "Pastebin"], ["yopass", "sending passwords in chat"], ["mozmonitor", "paid breach alerts"], ["coveryourtracks", ""], ["ipleak", ""], ["tosdr", ""], ["privacyguides", ""], ["librespeed", "Speedtest"]]],
  ["Play", [["lichess", "Chess.com"], ["monkeytype", "ad-filled typing sites"], ["sandspiel", "ad-filled game sites"], ["hextris", "ad-filled game sites"]]]
];
