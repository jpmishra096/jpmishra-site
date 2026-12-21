/* JP's assistant. A scripted, on-page assistant: it answers from the knowledge base below,
   which is written from Jyoti's published profile. Free-chat questions are saved (emails and
   numbers masked) so Jyoti can improve the answers; lead details go only through the message flow.
   It never gives out anything about private or sign-in areas: see GUARD below. */
(function () {
  "use strict";
  var doc = document;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var chat = $("#chat"), launch = $("#chat-launch"), panel = $("#chat-panel"), log = $("#chat-log"),
      chipsBox = $("#chat-chips"), form = $("#chat-form"), input = $("#chat-input"), closeBtn = $("#chat-close");
  if (!chat || !launch || !panel) return;

  /* ---------- Knowledge base ---------- */
  var CONTACT = "{{#contact|Send Jyoti a message}}";
  var KB = [
    { id: "greet", keys: ["hi", "hello", "hey", "namaste", "good morning", "good evening", "good afternoon"], w: 2,
      a: ["Hello, and welcome. I'm the assistant on Jyoti's site. I can tell you what he does, what he has achieved, how he works and how to reach him."],
      next: ["What does Jyoti do?", "Show me the results", "How does he work?"] },

    { id: "bot", keys: ["are you ai", "are you a bot", "are you real", "are you human", "who are you", "what are you", "chatgpt", "llm", "gpt", "are you jyoti", "real person", "live person"], w: 4,
      a: ["I'm an automated assistant, not a person and not Jyoti. I answer from a knowledge base written from his published profile, so I'm quick on the facts and honest about the rest.", "For anything beyond that, a real conversation is better. {{#contact|Send him a message}} and he reads every one."],
      next: ["What does Jyoti do?", "How do I get in touch?"] },

    { id: "who", keys: ["who is jyoti", "about jyoti", "tell me about", "introduce", "background", "bio", "about him", "who is he", "who is jp", "about you", "about yourself"], w: 3,
      a: ["Jyoti Prakash Mishra is a digital marketing leader based in Bhubaneswar, India. He has 11+ years across B2G, B2B and B2C, and today leads digital marketing across India, Africa and the Americas with a team of eight.", "His focus: marketing that ties to revenue, using SEO, AEO and GEO, paid media, go-to-market strategy, automation, and a hands-on practice of building with AI."],
      more: "He started in agencies in 2015, built a marketing function from zero, and has written and designed his own presentations, brochures and web copy throughout. Ask about the journey for the timeline.",
      next: ["Show me the results", "What's his journey?", "What tools does he use?"] },

    { id: "expertise", keys: ["what do you do", "what does jyoti do", "what does he do", "expertise", "skills", "specialise", "specialize", "capabilities", "strengths", "good at", "areas", "what can you do", "what can jyoti do"], w: 3,
      a: ["Eight areas, in rough order of weight:", "1. SEO, AEO and GEO (being found in Google and in AI answers). 2. Social media. 3. Paid media. 4. Go-to-market strategy. 5. AI marketing systems, meaning agents, dashboards and small apps. 6. Automation, CRM and ERP (including Odoo). 7. UI/UX and web: website design, development, consulting and prototyping. 8. Branding and creative: digital and personal branding, logos, creatives and video.", "Ask about any one of them and I'll go deeper, or open the Expertise section above."],
      next: ["Tell me about SEO, AEO and GEO", "AI marketing systems", "Paid media"] },

    { id: "seo", keys: ["seo", "search engine", "organic", "google ranking", "rank", "ranking", "keywords", "technical seo", "traffic"], w: 3,
      a: ["His SEO approach starts with how buyers actually ask questions, then fixes the technical floor (crawling, speed, structure), then builds pages that answer completely.", "The measurable result: organic traffic grew from 1,000 to 15,000+ monthly visits, a 15x increase, built the slow way with nothing that needs undoing later."],
      more: "He also runs an SEO team on Claude agents and skills, which speeds up audits, blogs and social posts without dropping the quality bar.",
      next: ["What are AEO and GEO?", "Show me the results"] },

    { id: "aeo", keys: ["aeo", "geo", "answer engine", "generative engine", "ai search", "ai overviews", "ai answers", "chatgpt visibility", "perplexity", "llm seo", "ai visibility"], w: 4,
      a: ["AEO and GEO are about being the answer when someone asks an AI assistant or a search engine's AI summary, not only when they scroll a list of links.", "In practice: pages that resolve a question completely, clear structure and markup so machines can quote them, and a brand that's consistently described the same way across the web. It builds on solid SEO, it doesn't replace it."],
      next: ["Tell me about SEO", "AI marketing systems"] },

    { id: "social", keys: ["social", "linkedin", "instagram", "facebook", "content calendar", "social media", "posts", "community"], w: 3,
      a: ["Few channels, done well: the ones where the buyers already spend time. The calendar is built from real questions Sales hears, not from trends, and the look and tone stay consistent so each post reinforces the last.", "He also ghost-writes for senior leaders, which helps a brand sound like people and not a press office."],
      next: ["Paid media", "Go-to-market"] },

    { id: "paid", keys: ["paid", "ads", "advertising", "ppc", "google ads", "meta ads", "sem", "programmatic", "native", "display", "campaign", "campaigns", "performance marketing"], w: 3,
      a: ["Paid media is planned around revenue, not clicks: search, social, programmatic, display or native depending on the buyer, measured to pipeline, with weekly cuts for anything that doesn't earn its place.", "A concrete result: targeted ad campaigns delivered 40% revenue growth for a business partner, taking them from Delhi-NCR to a pan-India presence."],
      next: ["Show me the results", "What tools does he use?"] },

    { id: "gtm", keys: ["gtm", "go to market", "go-to-market", "positioning", "launch", "product launch", "messaging", "sales enablement", "collateral", "brochure", "presentation", "deck", "pre-sales", "presales"], w: 3,
      a: ["Go-to-market means positioning that Sales can actually use: who buys, why now, and who they compare you with, turned into messaging, decks, brochures and a launch plan with Sales and Pre-Sales in the room.", "Jyoti writes and designs the material himself, so the story isn't diluted as it changes hands."],
      next: ["How does he work?", "What's his journey?"] },

    { id: "ai", keys: ["claude", "agents", "agentic", "ai tools", "ai marketing", "ai systems", "ai agent", "automation with ai", "prompt", "generative ai", "copilot", "gemini", "antigravity", "notebooklm", "deep research", "ai team", "using ai"], w: 3,
      a: ["He works hands-on with AI, week in, week out. The clearest example: an SEO team running on Claude agents and skills, which shortens turnaround for social posts, blogs and technical audits.", "He also builds dashboards, small applications and websites with AI-assisted design and code, uses deep research for market and audience work, and produces presentations, creatives and explainer videos with AI. A human stays on judgment and brand."],
      more: "Tools he works with include Claude, GitHub Copilot, Gemini, Antigravity, NotebookLM and Perplexity.",
      next: ["Dashboards and apps", "Automation and CRM"] },

    { id: "apps", keys: ["dashboard", "dashboards", "app", "apps", "application", "build a website", "prototype", "build tools", "small app", "web app"], w: 3,
      a: ["Yes, he builds marketing dashboards, small applications and website prototypes using Claude, GitHub Copilot and Antigravity, mostly to remove repetitive work or to make results easier to see.", "If you have a specific idea, choose \"AI, automation or a small app\" in the contact form and describe the task you'd like to speed up."],
      next: ["How do I get in touch?", "AI marketing systems"] },

    { id: "design", keys: ["ui", "ux", "ui/ux", "web design", "website design", "design a website", "web development", "website development", "prototype", "prototyping", "wireframe", "figma", "landing page", "web consulting", "website consulting"], w: 4,
      a: ["He designs and builds websites and interfaces, and consults on existing ones: pages and flows built around what a buyer needs to see before saying yes, prototyped first so everyone agrees before a build starts.", "The build is light and fast, using Figma for design and plain code or WordPress, with AI-assisted development for speed."],
      next: ["Branding and creative", "AI marketing systems", "How do I get in touch?"] },

    { id: "brand", keys: ["brand", "branding", "personal branding", "digital branding", "logo", "creatives", "creative", "video", "video script", "scripting", "video generation", "identity", "design work"], w: 4,
      a: ["Branding and creative covers digital and personal branding, logos, social creatives, decks and brochures, and video: scripts written, and explainers and short cuts produced with AI.", "The aim is one business that looks and sounds the same everywhere, with the same person making the pieces so the story stays intact."],
      next: ["UI/UX and web design", "Go-to-market", "How do I get in touch?"] },

    { id: "automation", keys: ["automation", "crm", "hubspot", "zoho", "odoo", "erp", "mailchimp", "lead flow", "workflow", "workflows", "integrations", "nurture", "follow-up", "follow up"], w: 3,
      a: ["The aim is follow-up that doesn't depend on someone remembering. He traces a lead from first touch to closed deal, finds where it stalls, automates the hand-offs and cleans the data so reports can be trusted.", "He works with Odoo CRM and ERP as well as HubSpot and Zoho. The result: faster lead flow and steadier conversion with far less manual work."],
      next: ["What tools does he use?", "How does he work?"] },

    { id: "results", keys: ["results", "numbers", "achievements", "achievement", "proof", "impact", "metrics", "accomplishments", "track record", "what has he achieved", "outcomes", "success"], w: 3,
      a: ["The ones he'll put his name to:", "15x organic search growth (1,000 to 15,000+ monthly visits). 40% revenue growth for a business partner through targeted ads. INR 1.5 to 2 crore a year in marketing budgets owned. A team of eight, across three regions.", "The Results section above has them as interactive charts, and says what's measured and what's illustrative."],
      next: ["How did organic grow 15x?", "About the budget", "About the team"] },

    { id: "budget", keys: ["budget", "budgets", "spend", "crore", "cr", "money", "finance", "purchase order", "vendor", "vendors"], w: 3,
      a: ["He owns the marketing budget cycle at INR 1.5 to 2 crore a year: from purchase orders and vendor management through to closing with finance and accounts.", "The principle underneath: strategy before spend. Plan first, then budget follows."],
      next: ["Show me the results", "About the team"] },

    { id: "team", keys: ["team", "leadership", "lead a team", "manage", "managing", "people", "hire people", "upskilling", "training", "mentor"], w: 3,
      a: ["He leads a team of eight across SEO, paid media, content, design and automation, and builds capability through training and upskilling instead of only delegating.", "He also works closely with Sales, Pre-Sales and finance."],
      next: ["What's his journey?", "How does he work?"] },

    { id: "journey", keys: ["journey", "career", "experience", "years", "timeline", "history", "how long", "worked", "previous", "past roles", "started"], w: 3,
      a: ["11+ years. Roughly: 2015 off-page SEO specialist; 2016 brought paid search and social in-house for 15+ clients and led a team of six to eight; 2017 managed 40+ North American client projects; 2018 built a marketing function from scratch; 2020 onward, leading digital marketing across India, Africa and the Americas.", "The Journey section above walks through it."],
      next: ["Which industries?", "Show me the results"] },

    { id: "sectors", keys: ["industries", "industry", "sectors", "sector", "b2g", "b2b", "b2c", "enterprise", "government", "which industries"], w: 3,
      a: ["He has worked across many sectors, so the playbook adapts to the buyer, not to the industry. The common thread is B2G, B2B and B2C marketing where the sale is considered and several people decide."],
      next: ["What regions?", "What's his journey?"] },

    { id: "regions", keys: ["india", "africa", "americas", "global", "regions", "countries", "international", "worldwide", "usa", "us market", "canada", "overseas"], w: 3,
      a: ["Three regions today: India, Africa and the Americas. Earlier he handled North American clients directly, including prospect calls in the US and Canada."],
      next: ["Which industries?", "How do I get in touch?"] },

    { id: "tools", keys: ["tools", "tool", "stack", "software", "platform", "platforms", "tech stack", "ahrefs", "semrush", "analytics", "ga4", "tag manager", "clarity", "wordpress", "figma", "canva"], w: 3,
      a: ["Search and analytics: Search Console, Google Analytics 4, Tag Manager, SEMrush, Ahrefs, Screaming Frog, Surfer, Clarity. Ads: Google, Meta, LinkedIn, Bing, Taboola, MGID and Indian ad networks. CRM and ERP: Odoo CRM and ERP, HubSpot, Zoho. Email: Mailchimp. Content: WordPress, Notion, Canva, Figma. AI: Claude, GitHub Copilot, Gemini, Antigravity, NotebookLM, Perplexity."],
      next: ["AI marketing systems", "How does he work?"] },

    { id: "approach", keys: ["how do you work", "how does he work", "process", "approach", "method", "methodology", "framework", "how would you", "where do you start", "first step"], w: 3,
      a: ["Four steps, and then they loop: Listen (the buyer, the goal, the constraints, the numbers already there). Plan (strategy before spend; the few metrics that decide success). Build (content, campaigns and systems, made with the team and with Sales). Measure (report to revenue, keep what earns its place, change the rest).", "The Approach section above animates it as you scroll."],
      next: ["What are his principles?", "Show me the results"] },

    { id: "principles", keys: ["principles", "philosophy", "believe", "values", "pipeline over", "lead count", "quality over quantity", "mindset"], w: 3,
      a: ["Four he doesn't bend: pipeline over lead count (volume is easy to buy, revenue comes from the right buyers); strategy before spend; consistency over campaigns; and brand and revenue as one job, not two."],
      next: ["How does he work?", "Show me the results"] },

    { id: "education", keys: ["education", "degree", "qualification", "studied", "college", "university", "btech", "b.tech", "engineering", "languages", "language", "speak", "hindi", "odia", "english"], w: 3,
      a: ["He trained as an engineer (B.Tech, Electronics and Telecommunications) before moving into marketing. He works in English, Hindi and Odia."],
      next: ["What's his journey?"] },

    { id: "location", keys: ["where are you", "where is he", "location", "based", "timezone", "time zone", "ist", "bhubaneswar", "odisha", "city", "office hours", "working hours"], w: 3,
      a: ["Based in Bhubaneswar, India, so Indian Standard Time (IST, UTC+5:30). He works with teams across India, Africa and the Americas, so timezone overlap is something he's used to."],
      next: ["How do I get in touch?"] },

    { id: "company", keys: ["company", "employer", "where do you work", "where does he work", "organisation", "organization", "current job", "who do you work for", "csm"], w: 3,
      a: ["He works for a technology company serving government and enterprise buyers. The name is deliberately kept off this site, which is about his work and approach rather than an employer's brand. {{#contact|Ask in a message}} if the specifics matter to you."],
      next: ["How do I get in touch?", "Show me the results"] },

    { id: "cases", keys: ["case study", "case studies", "portfolio", "examples", "samples", "work samples", "references", "clients", "testimonials", "proof of work"], w: 3,
      a: ["There are no public case studies on this site yet. The results above are the headline numbers. Specifics are best discussed in a conversation, and NDAs are welcome for sensitive material."],
      next: ["How do I get in touch?", "Show me the results"] },

    { id: "pricing", keys: ["price", "pricing", "cost", "rate", "rates", "fee", "fees", "quote", "how much", "charge", "package", "packages", "services", "hire you", "hire jyoti", "engage", "retainer"], w: 4,
      a: ["This site doesn't list services or prices, and I can't quote. The useful next step is a short message: where you are, where you'd like to be, and what's in the way. It's read personally, with a reply within 2 working days (IST).", CONTACT + "."],
      go: true, next: ["How do I get in touch?", "How does he work?"] },

    { id: "avail", keys: ["available", "availability", "open to", "free", "capacity", "slot", "right now", "this month", "can you start", "when can"], w: 3,
      a: ["I can't confirm availability from here. A short message is the way to find out, and the reply comes within 2 working days (IST).", CONTACT + "."],
      go: true, next: ["How do I get in touch?"] },

    { id: "contact", keys: ["contact", "reach", "email", "e-mail", "phone", "call", "number", "message", "talk to", "speak to", "connect", "get in touch", "get in contact", "whatsapp", "meeting", "book", "schedule", "linkedin profile"], w: 3,
      a: ["The simplest route is right here: I can take your details and send them to Jyoti as one message. Every message is read personally, replies come within 2 working days (IST), and NDAs are welcome for sensitive topics.", CONTACT + ", or use the contact form further down the page. You can also connect on LinkedIn."],
      go: true, next: ["What happens after I send it?", "Can I discuss under NDA?"] },

    { id: "after", keys: ["after i send", "what happens", "response time", "reply time", "how long to reply", "how soon", "will he reply", "turnaround", "how fast"], w: 4,
      a: ["Your message goes to Jyoti directly. It's read personally and answered by email within 2 working days (IST). You'll also get an automatic confirmation so you know it arrived."],
      next: ["How do I get in touch?"] },

    { id: "nda", keys: ["nda", "confidential", "confidentiality", "sensitive", "private", "non disclosure", "non-disclosure"], w: 4,
      a: ["NDAs are welcome for sensitive topics. Say so in your message, and keep the details for the conversation that follows."],
      next: ["How do I get in touch?"] },

    { id: "career", keys: ["job", "role", "roles", "vacancy", "position", "career opportunity", "recruit", "recruiter", "recruiting", "consulting", "consultant", "head of marketing", "leadership role", "full time", "full-time"], w: 3,
      a: ["For a role or a consulting opportunity, choose \"A career or consulting opportunity\" in the contact form and tell him about it. He's led digital marketing across multiple regions, so senior marketing and AI-in-marketing leadership conversations are right in his lane.", CONTACT + "."],
      go: true, next: ["What's his journey?", "How do I get in touch?"] },

    { id: "partner", keys: ["partner", "partnership", "collaborate", "collaboration", "joint", "co-marketing", "speak at", "speaking", "podcast", "guest", "interview", "workshop", "training session"], w: 3,
      a: ["For partnerships, collaborations or speaking, choose \"A partnership or collaboration\" in the form and describe the idea. Note that unsolicited guest-post and link-building offers aren't the kind of thing that gets a reply."],
      go: true, next: ["How do I get in touch?"] },

    { id: "freetools", keys: ["qr", "qr tool", "utm tool", "meta tool", "your tools", "free online tools", "online tools", "qr code", "qrcode", "qr generator", "free tool", "free tools", "tools page", "generator", "utm", "utm builder", "utm link", "campaign url", "campaign link", "link builder", "meta tag", "meta tags", "meta description", "title tag", "serp", "snippet preview", "word counter", "percentage calculator", "cagr", "cagr calculator", "schema generator", "schema markup", "json-ld", "robots.txt", "robots txt", "llms.txt", "llms txt", "linkedin formatter", "linkedin post", "bold text", "case converter", "title case", "slug generator", "url slug", "marketing metrics", "roas", "ctr", "cpc", "aeo checker", "geo checker", "page checker", "word count", "character count", "character counter", "reading time", "keyword density", "free utility", "utilities"], w: 4,
      a: ["There are fourteen free tools on this site, all open to everyone, with no ads and no sign-up:", "1. QR Code Generator (link, PDF, contact card, text, SMS, email, phone; PNG, JPG or SVG). 2. UTM Link Builder (campaign tags for your links, plus a QR code). 3. Meta Tag Previewer (see your title and description as Google and social apps show them). 4. Word Counter (words, characters, reading time and limits for X, SMS and ads). 5. Percentage Calculator and 6. CAGR Calculator (with the working shown). 7. Schema Markup Generator (JSON-LD). 8. Robots.txt Generator and Checker (with AI crawler rules). 9. llms.txt Generator and Checker. 10. LinkedIn Post Formatter (bold, italic, bullets and character limits). 11. Case Converter. 12. Slug Generator. 13. Marketing Metrics Calculator (CTR, CPC, ROAS, ROI, CAC). 14. AEO and GEO Page Checker.", "Nothing you type is stored: it all happens in your browser. Open them from the gear icon at the top right, or go to the Free tools page."],
      next: ["What does Jyoti do?", "How do I get in touch?"] },

    { id: "insights", keys: ["blog", "insights", "thoughts", "opinions", "your views", "his views", "articles", "writing", "newsletter", "read", "posts", "rss"], w: 3,
      a: ["Thoughts is where Jyoti shares opinions and notes from the work. Once he has published something, a Thoughts link appears in the navigation and a feed becomes available."],
      next: ["What are his principles?"] },

    { id: "privacy", keys: ["privacy", "data", "cookies", "tracking", "stored", "gdpr", "consent", "analytics consent", "terms", "saved", "recorded", "log", "logs", "history"], w: 3,
      a: ["Questions you type to me are saved so Jyoti can see what people ask and improve my answers. Email addresses and long numbers are masked automatically, and conversations are removed after a while, so please keep private details out of the chat. If you choose to leave a message, the name, email, phone, website and requirement you give go to Jyoti only, and are used only to reply.", "Analytics, if enabled, load only after you accept. The free tools store nothing. The Privacy and Terms pages in the footer have the plain-language details."],
      next: ["How do I get in touch?"] },

    { id: "site", keys: ["how was this built", "who built this", "website", "this site", "this website", "tech", "built with", "fast", "speed"], w: 2,
      a: ["This site is deliberately light: plain HTML, CSS and JavaScript with a little PHP for the contact form, the Insights section and a few free tools. No heavy frameworks, no trackers before consent, and it works with motion turned off."],
      next: ["How do I get in touch?"] },

    { id: "thanks", keys: ["thanks", "thank you", "thx", "great", "awesome", "perfect", "nice", "cool", "helpful"], w: 2,
      a: ["Glad it helped. If you want to take it further, " + CONTACT.toLowerCase() + " and the real conversation starts there."],
      go: true, next: ["Show me the results", "How do I get in touch?"] },

    { id: "bye", keys: ["bye", "goodbye", "see you", "later", "that's all", "thats all", "no thanks"], w: 3,
      a: ["Take care. The assistant stays here if you think of anything else."],
      next: [] }
  ];

  /* Anything about private, admin or sign-in areas gets a fixed, safe answer. Never add addresses here. */
  var GUARD = /\b(admin|administrator|app_\w*|sub_\w*|wp-?admin|wp-?login|phpmyadmin|cpanel|hpanel|control panel|back-?end|log ?in|login|sign ?in|logon|member'?s? (area|portal|page)|client (portal|area|page)|private (area|page|url|link|section)|hidden (page|url|link|section)|password|credentials|hash\.php|secret url)\b/i;
  var BLOCKED = {
    id: "blocked",
    a: ["I can't help with private or sign-in areas, and I don't share any addresses for them. If you need access to something, please send Jyoti a message and he'll reply himself.", "For reference, the free tools on this site need no account at all."],
    next: ["Tell me about the free tools", "How do I get in touch?"], go: true
  };

  var FALLBACK = {
    a: ["I only know what's published on this site, and I don't have a good answer to that one. Here's what I can help with, or you can send Jyoti the question directly. " + CONTACT + "."],
    next: ["What does Jyoti do?", "Show me the results", "How does he work?", "How do I get in touch?"]
  };
  var START = ["What does Jyoti do?", "Show me the results", "How does he work?", "What tools does he use?", "How do I get in touch?"];

  /* ---------- Matching ---------- */
  function norm(s) { return " " + s.toLowerCase().replace(/[^a-z0-9+.\-' ]+/g, " ").replace(/\s+/g, " ").trim() + " "; }
  function score(entry, text) {
    var s = 0;
    for (var i = 0; i < entry.keys.length; i++) {
      var k = entry.keys[i].toLowerCase();
      if (text.indexOf(" " + k + " ") !== -1 || (k.length > 4 && text.indexOf(k) !== -1)) s += entry.w + (k.indexOf(" ") !== -1 ? 2 : 0);
    }
    return s;
  }
  var NEXT_MAP = {
    "show me the results": "results", "what does jyoti do?": "expertise", "how does he work?": "approach", "what tools does he use?": "tools",
    "how do i get in touch?": "contact", "tell me about the free tools": "freetools", "what's his journey?": "journey", "tell me about seo, aeo and geo": "seo", "tell me about seo": "seo",
    "what are aeo and geo?": "aeo", "ai marketing systems": "ai", "paid media": "paid", "go-to-market": "gtm", "automation and crm": "automation",
    "dashboards and apps": "apps", "ui/ux and web design": "design", "branding and creative": "brand", "about the budget": "budget", "about the team": "team", "which industries?": "sectors", "what regions?": "regions",
    "what are his principles?": "principles", "how did organic grow 15x?": "seo", "what happens after i send it?": "after", "can i discuss under nda?": "nda"
  };
  function find(q) {
    var key = q.toLowerCase().trim();
    if (NEXT_MAP[key]) { for (var j = 0; j < KB.length; j++) if (KB[j].id === NEXT_MAP[key]) return KB[j]; }
    var t = norm(q), best = null, top = 0;
    for (var i = 0; i < KB.length; i++) { var s = score(KB[i], t); if (s > top) { top = s; best = KB[i]; } }
    return top >= 2 ? best : null;
  }

  /* ---------- UI ---------- */
  /* ---------- Saved questions (for the private area) ---------- */
  var sid = (function () {
    try { var k = sessionStorage.getItem("jpc"); if (k && /^[a-f0-9]{24}$/.test(k)) return k; } catch (e) {}
    var a = new Uint8Array(12), h = "", i;
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (i = 0; i < 12; i++) a[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < 12; i++) h += ("0" + a[i].toString(16)).slice(-2);
    try { sessionStorage.setItem("jpc", h); } catch (e) {}
    return h;
  })();
  function logChat(q, id, answer) {
    if ((window.SITE || {}).chatLog === false || !window.fetch) return;
    try {
      fetch("/api/chatlog.php", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", keepalive: true,
        body: JSON.stringify({ sid: sid, q: String(q).slice(0, 300), a: id, r: String(answer || "").slice(0, 300) }) }).catch(function () {});
    } catch (e) {}
  }

  var busy = false, lastEntry = null, lastQuestion = "", opened = false, greeted = false;

  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function scrollDown() { log.scrollTop = log.scrollHeight; }
  function rich(p, txt) {
    var re = /\{\{(.+?)\|(.+?)\}\}/g, last = 0, m;
    while ((m = re.exec(txt))) {
      if (m.index > last) p.appendChild(doc.createTextNode(txt.slice(last, m.index)));
      if (m[1].charAt(0) !== "#") { p.appendChild(doc.createTextNode(m[0])); last = re.lastIndex; continue; }
      var a = el("a", "", m[2]); a.href = m[1];
      if (m[1].charAt(0) === "#") a.addEventListener("click", function (ev) { ev.preventDefault(); startLead(); });
      p.appendChild(a); last = re.lastIndex;
    }
    if (last < txt.length) p.appendChild(doc.createTextNode(txt.slice(last)));
  }
  function addMe(text) { var m = el("div", "msg me", text); log.appendChild(m); scrollDown(); }
  function typing() { var m = el("div", "msg bot"); var t = el("span", "typing"); t.appendChild(el("i")); t.appendChild(el("i")); t.appendChild(el("i")); m.appendChild(t); log.appendChild(m); scrollDown(); return m; }

  var PRIVATE_PATH = /\/?(app_[a-z_]*|sub_login)\/?/gi;
  function scrub(t) { return String(t).replace(PRIVATE_PATH, ""); }
  function stream(bubble, paras, done) {
    paras = paras.map(scrub);
    bubble.textContent = "";
    var i = 0;
    function nextPara() {
      if (i >= paras.length) { done(); return; }
      var p = el("p"); bubble.appendChild(p);
      var words = paras[i].split(" "), n = 0, caret = el("span", "caret"); 
      if (paras[i].indexOf("{{") !== -1 || reduce) { rich(p, paras[i]); i++; scrollDown(); setTimeout(nextPara, reduce ? 0 : 220); return; }
      p.appendChild(caret);
      (function tick() {
        n++; p.textContent = words.slice(0, n).join(" "); p.appendChild(caret); scrollDown();
        if (n < words.length) setTimeout(tick, 22 + Math.random() * 26);
        else { caret.remove(); i++; setTimeout(nextPara, 160); }
      })();
    }
    nextPara();
  }

  function setChips(list, showSend) {
    chipsBox.textContent = "";
    (list || []).slice(0, 3).forEach(function (txt) {
      var b = el("button", "", txt); b.type = "button";
      b.addEventListener("click", function () { ask(txt); });
      chipsBox.appendChild(b);
    });
    if (showSend) {
      var s = el("button", "cta", "Send Jyoti a message"); s.type = "button"; s.addEventListener("click", startLead); chipsBox.appendChild(s);
    }
  }

  function reply(entry, q) {
    busy = true;
    var wait = reduce ? 0 : 520 + Math.random() * 520;
    var tm = typing();
    setTimeout(function () {
      var paras = entry.a;
      if (entry.more && entry === lastEntry && /^(more|tell me more|elaborate|go on|details|continue)/i.test(q)) paras = [entry.more];
      stream(tm, paras, function () { busy = false; setChips(entry.next, !!entry.go); scrollDown(); });
    }, wait);
  }

  function ask(q) {
    q = (q || "").trim(); if (!q || busy) return;
    addMe(q); chipsBox.textContent = "";
    if (lead && q.toLowerCase() === "use the form") { return formHandoff(); }
    if (lead) return leadInput(q);
    lastQuestion = q;
    if (GUARD.test(q)) { lastEntry = null; logChat(q, "blocked", BLOCKED.a[0]); return reply(BLOCKED, q); }
    var more = /^(more|tell me more|elaborate|go on|details|continue)\b/i.test(q) && lastEntry && lastEntry.more;
    var entry = more ? lastEntry : find(q);
    if (!entry) entry = { a: FALLBACK.a, next: FALLBACK.next, go: true };
    else if (!more) lastEntry = entry;
    logChat(q, entry.id || "fallback", (entry.a && entry.a[0]) || "");
    reply(entry, q);
  }

  /* ---------- Lead capture inside the chat ---------- */
  var C = window.SITE || {};
  var lead = null;
  var STEPS = ["name", "email", "phone", "site", "need", "confirm"];
  function botSay(paras, then) {
    busy = true;
    var tm = typing();
    setTimeout(function () { stream(tm, paras, function () { busy = false; if (then) then(); scrollDown(); }); }, reduce ? 0 : 420);
  }
  function startLead() {
    if (lead) return;
    lead = { step: 0, d: {} };
    chipsBox.textContent = "";
    if (!opened) open();
    botSay(["Happy to pass this on. I'll ask a few quick questions and send them to Jyoti's inbox as one message. He reads every one personally.", "First, what's your name?"], function () { setChips(["Cancel"], false); input.setAttribute("inputmode", "text"); input.focus(); });
    prefetchToken();
  }
  var tokenCache = null;
  function prefetchToken() {
    if (C.useToken === false || !window.fetch) return;
    tokenCache = fetch((C.contactEndpoint || "/api/contact.php") + "?token=1", { cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.json(); }).then(function (j) { return j && j.ok ? j.token : ""; }).catch(function () { return ""; });
  }
  function topicFor() {
    var id = lastEntry && lastEntry.id;
    if (id === "career") return "career";
    if (id === "partner") return "partnership";
    if (id === "ai" || id === "apps" || id === "automation") return "ai";
    return "marketing";
  }
  function leadCancel(msg) {
    lead = null; input.setAttribute("inputmode", "text");
    botSay([msg || "No problem, nothing was sent. Ask me anything else."], function () { setChips(START, false); });
  }
  function needsSkip(step) { return step === "phone" || step === "site"; }
  function askStep() {
    var st = STEPS[lead.step];
    var q = {
      email: ["Thanks, " + lead.d.name.split(" ")[0] + ". What's the best email address to reply to?", "email"],
      phone: ["A phone number is optional. Add one if you'd like a call, or skip it.", "tel"],
      site: ["Your website, if there is one? You can skip this too.", "url"],
      need: ["What do you need help with? A couple of sentences is plenty: where things stand and what you'd like to change.", "text"]
    }[st];
    if (st === "confirm") return showConfirm();
    botSay([q[0]], function () { input.setAttribute("inputmode", q[1] === "url" ? "url" : q[1] === "tel" ? "tel" : q[1] === "email" ? "email" : "text"); setChips(needsSkip(st) ? ["Skip", "Cancel"] : ["Cancel"], false); input.focus(); });
  }
  function showConfirm() {
    var d = lead.d;
    botSay(["Here's what I'll send:", "Name: " + d.name + ". Email: " + d.email + ". Phone: " + (d.phone || "not given") + ". Website: " + (d.site || "not given") + ".", "Need: " + d.need, "It goes only to Jyoti, and is used only to reply to you. Send it?"], function () { setChips(["Send it", "Start over", "Cancel"], false); });
  }
  function leadInput(raw) {
    var v = raw.trim(), st = STEPS[lead.step], low = v.toLowerCase();
    if (low === "cancel") return leadCancel();
    if (lead.awaitCap) {
      if (low === "new code") return askCaptcha();
      var dg = v.replace(/\s/g, "");
      if (!/^\d{5}$/.test(dg)) return botSay(["Please type the 5 digits from the picture, or choose New code."], function () { setChips(["New code", "Cancel"], false); });
      lead.awaitCap = false; lead.capAns = dg; input.setAttribute("inputmode", "text");
      return sendLead();
    }
    if (st === "confirm") {
      if (low === "send it" || low === "yes" || low === "send") return askCaptcha();
      if (low === "start over") { lead = { step: 0, d: {} }; return botSay(["Okay, from the top. What's your name?"], function () { setChips(["Cancel"], false); }); }
      return botSay(["Choose Send it, Start over or Cancel."], function () { setChips(["Send it", "Start over", "Cancel"], false); });
    }
    var bad = null;
    if (st === "name") { if (v.length < 2 || v.length > 80) bad = "Please tell me your name."; else lead.d.name = v; }
    else if (st === "email") { if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(v) || v.length > 120) bad = "That email doesn't look right. Could you check it?"; else lead.d.email = v; }
    else if (st === "phone") {
      if (low === "skip" || low === "no") lead.d.phone = "";
      else if (!/^\+?[0-9][0-9 ()\-]{5,20}$/.test(v) || v.replace(/\D/g, "").length < 7) bad = "Please enter a phone number with country code if outside India, or choose Skip.";
      else lead.d.phone = v;
    }
    else if (st === "site") {
      if (low === "skip" || low === "no" || low === "none") lead.d.site = "";
      else if (v.length > 150 || !/^(https?:\/\/)?[^\s\/]+\.[^\s]{2,}$/i.test(v)) bad = "That doesn't look like a web address. Try something like example.com, or choose Skip.";
      else lead.d.site = v;
    }
    else if (st === "need") {
      if (v.length < 20) bad = "Could you add a little more detail? A sentence or two helps Jyoti reply usefully.";
      else if (v.length > 1500) bad = "That's a bit long. Please shorten it to the key points.";
      else lead.d.need = v;
    }
    if (bad) return botSay([bad], function () { setChips(needsSkip(st) ? ["Skip", "Cancel"] : ["Cancel"], false); });
    lead.step++; askStep();
  }
  function askCaptcha() {
    lead.awaitCap = true; chipsBox.textContent = ""; busy = true;
    fetch("/api/captcha.php?new=1", { cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error("x");
        busy = false; lead.capId = j.id;
        var m = el("div", "msg bot");
        m.appendChild(el("p", null, "One quick check so bots can't use this. Type the 5 digits in the picture."));
        var img = new Image(); img.src = "/api/captcha.php?id=" + j.id; img.alt = "Security code: a picture of 5 digits"; img.width = 190; img.height = 70; img.className = "cap-img";
        m.appendChild(img); log.appendChild(m); scrollDown(); img.addEventListener("load", scrollDown); setTimeout(scrollDown, 120);
        input.setAttribute("inputmode", "numeric"); setChips(["New code", "Cancel"], false); input.focus();
      })
      .catch(function () {
        busy = false; lead.awaitCap = false;
        botSay(["I couldn't load the check just now. You can try again, or use the contact form further down the page."], function () { setChips(["Send it", "Use the form", "Cancel"], false); });
      });
  }
  function sendLead() {
    var d = lead.d; busy = true; chipsBox.textContent = "";
    var tm = typing();
    var endpoint = C.contactEndpoint || "/api/contact.php";
    Promise.resolve(tokenCache || "").then(function (token) {
      var fd = new FormData();
      fd.append("name", d.name); fd.append("email", d.email); fd.append("phone", d.phone || "");
      fd.append("site_url", d.site || ""); fd.append("topic", topicFor()); fd.append("message", d.need);
      fd.append("consent", "yes"); fd.append("source", "chat"); fd.append("contact_fax", ""); fd.append("token", token || ""); fd.append("captcha_id", lead.capId || ""); fd.append("captcha_answer", lead.capAns || "");
      return fetch(endpoint, { method: "POST", body: fd, credentials: "same-origin", headers: { "Accept": "application/json" } });
    }).then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .then(function (j) {
        tm.remove(); busy = false;
        if (j && j.ok) { lead = null; botSay(["Sent. Jyoti reads every message personally and replies by email within 2 working days (IST). A confirmation is on its way to " + d.email + "."], function () { setChips(START, false); }); }
        else { lead.step = STEPS.length - 1; prefetchToken(); botSay([(j && j.error ? j.error : "I couldn't send that just now.") + " You can try again, or use the contact form further down the page."], function () { setChips(["Send it", "Use the form", "Cancel"], false); }); }
      }).catch(function () {
        tm.remove(); busy = false; lead.step = STEPS.length - 1;
        botSay(["I couldn't reach the server. You can try again, or use the contact form further down the page."], function () { setChips(["Send it", "Use the form", "Cancel"], false); });
      });
  }

  function handoff() {
    var box = $("#f-message"), topic = $("#f-topic");
    if (lastQuestion && box && !box.value) box.value = "Following up from the site assistant: " + lastQuestion + "\n\n";
    if (topic && !topic.value) { topic.value = "marketing"; }
    close();
    var c = $("#contact"); if (c) c.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    setTimeout(function () { var n = $("#f-name"); if (n) n.focus({ preventScroll: true }); }, reduce ? 0 : 700);
  }
  function formHandoff() { lead = null; handoff(); }

  function open() {
    if (opened) { input.focus(); return; }
    opened = true; chat.classList.add("open");
    panel.hidden = false; launch.setAttribute("aria-expanded", "true");
    if (!greeted) {
      greeted = true;
      var m = el("div", "msg bot"); log.appendChild(m);
      stream(m, ["Hi, I'm the assistant on Jyoti's site. I'm automated, so I answer from what's published here: what he does, what he's achieved, and how he works.", "What would you like to know? (Questions you type here are saved to improve my answers, so please keep private details out.)"], function () { setChips(START, false); });
    }
    setTimeout(function () { input.focus(); }, 60);
  }
  function close() {
    if (!opened) return;
    opened = false; chat.classList.remove("open");
    panel.hidden = true; launch.setAttribute("aria-expanded", "false");
    launch.focus({ preventScroll: true });
  }

  launch.hidden = false;
  launch.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && opened) close(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); var v = input.value; input.value = ""; ask(v); });
  function toggle() { if (opened) close(); else open(); }
  window.JPChat = { open: open, close: close, toggle: toggle, startLead: startLead };
})();
