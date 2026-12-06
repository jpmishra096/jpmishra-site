LOGO='<path d="M228 500A126 126 0 0 0 354 626H430A54 54 0 0 0 484 572V279A54 54 0 0 1 538 225H735A106.5 106.5 0 0 1 735 438H640A64 64 0 0 0 576 502V652" fill="none" stroke="url(#lg)" stroke-width="52" stroke-linejoin="round"/>'
SERIF="'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,'Noto Serif',serif"
SANS="system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"
BG,ACC,ACC2,TXT,MUT,LINE,DIM='#071b15','#5fd9aa','#a8f0c9','#edf3ef','#9db0a7','#24473b','#2b4a3f'
DEFS='<defs><linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="202" y1="652" x2="868" y2="200"><stop offset="0" stop-color="#4FD1A1"/><stop offset="1" stop-color="#A8F0C9"/></linearGradient></defs>'
def logo(x,y,h): return f'<g transform="translate({x} {y}) scale({h/485}) translate(-186 -183)">{LOGO}</g>'
def t(x,y,s,size=18,fill=TXT,weight=400,anchor='start',font=SANS,ls=0):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-family="{font}" font-size="{size}" font-weight="{weight}" letter-spacing="{ls}" fill="{fill}">{s}</text>'
def frame(title,label,caption,body,desc,w=1200,h=675):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-labelledby="t d"><title id="t">{title}</title><desc id="d">{desc}</desc>{DEFS}'
     f'<rect width="{w}" height="{h}" fill="{BG}"/>'+t(60,108,title,44,TXT,400,'start',SERIF)
     +body+f'<line x1="60" y1="{h-72}" x2="{w-60}" y2="{h-72}" stroke="{LINE}"/>'+t(60,h-30,'Jyoti Prakash Mishra',16,MUT)
     +logo(w-250,h-62,38)+t(w-60,h-30,'jpmishra.com',18,TXT,600,'end')+'</svg>')
def bar(x,y,w,c=MUT,h=5): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'
# ---- Fig 1
b=f'<g stroke="{MUT}" stroke-width="1.5" fill="none"><path d="M270 370 H300 V245 H320"/><path d="M300 370 V428 H320"/><path d="M590 245 H690"/><path d="M590 428 H690"/></g>'
b+=f'<g fill="{MUT}"><path d="M690 240 l10 5 -10 5z"/><path d="M690 423 l10 5 -10 5z"/></g>'
b+=t(60,366,'One page',34,TXT,400,'start',SERIF)+t(60,396,'one URL, written once',17,MUT)
b+=t(332,242,'Search engines',26,TXT,400,'start',SERIF)+t(332,272,'crawl, index, rank',17,MUT)
b+=t(332,425,'AI systems',26,TXT,400,'start',SERIF)+t(332,455,'retrieve, extract, summarise',17,MUT)
for i,(a,c) in enumerate([(190,200),(150,260),(210,170)]):
    y=190+i*34; b+=bar(720,y,a,ACC,6)+bar(720,y+14,330,DIM,4)
b+=t(720,318,'Output: a ranked list of links',17,ACC,600)
for i,w in enumerate([330,300,330,260,320]):
    y=380+i*24
    if i==2: b+=f'<rect x="712" y="{y-9}" width="346" height="24" fill="#16503d"/>'
    b+=bar(720,y,w,ACC2 if i==2 else DIM,4 if i!=2 else 5)
b+=t(720,512,'Output: one written answer, lifted from the page',17,ACC,600)
b+=t(60,568,'Both reward crawlable, fast, trusted pages. AI also needs a sentence it can lift.',18,TXT)
open('two-audiences.svg','w').write(frame('One page, two audiences','','x',b,'One page is read by search engines, which return a ranked list of links, and by AI systems, which return a written answer that lifts a sentence from the page.'))
# ---- Fig 2
rows=[('Headline that is the question','Matches how people ask.'),('Direct answer, in two sentences','The part an AI answer will lift. Put it first.'),('Proof: my own work, numbers, screenshots','The part nobody else can copy.'),('Steps or a checklist to copy','Gives a human a reason to visit.'),('FAQs, answered in full sentences','Covers the follow-up questions.'),('Sources, date, named author','Lets a reader (or a system) check you.')]
b=''
for i,(a,n) in enumerate(rows):
    y=150+i*74; hl=i<2
    b+=f'<line x1="60" y1="{y}" x2="1140" y2="{y}" stroke="{LINE}"/>'
    if hl: b+=f'<rect x="60" y="{y}" width="4" height="74" fill="{ACC}"/>'
    b+=t(86,y+48,str(i+1),34,ACC if hl else MUT,400,'start',SERIF)+t(140,y+34,a,23,TXT,600)+t(140,y+60,n,17,MUT)
    if hl: b+=t(1140,y+43,'WRITE FIRST',13,ACC,700,'end',SANS,2)
open('answer-first-page.svg','w').write(frame('Anatomy of an answer-first page','','x',b,'A page laid out top to bottom: a question headline, a two-sentence direct answer, proof from original work, steps or a checklist, FAQs, then sources and author details.'))
# ---- Fig 3
b=f'<line x1="600" y1="160" x2="600" y2="585" stroke="{LINE}" stroke-width="1.5"/><line x1="60" y1="398" x2="1140" y2="398" stroke="{LINE}" stroke-width="1.5"/>'
b+=t(60,388,'LESS EFFORT',12,MUT,700,'start',SANS,2)+t(1140,388,'MORE EFFORT',12,MUT,700,'end',SANS,2)
b+=t(588,178,'STRONGER EVIDENCE',12,MUT,700,'end',SANS,2)+t(588,422,'WEAKER EVIDENCE',12,MUT,700,'end',SANS,2)
def quad(x,y,h,sub,items,c=TXT):
    s=t(x,y,h,28,c,400,'start',SERIF)+t(x,y+26,sub,15,MUT)
    for i,it in enumerate(items): s+=t(x,y+66+i*30,it,19,TXT)
    return s
b+=quad(60,215,'Do first','low effort, proven',['Let crawlers in (robots.txt)','Indexable, fast, clean pages','Answer in the first two sentences','Named author, dates, sources'],ACC)
b+=quad(640,215,'Do next','more effort, proven',['Original data and real experience','Free tools worth quoting','Mentions on credible sites'])
b+=quad(60,462,'Cheap extras','low effort, unproven',['llms.txt (Google says it ignores it)','FAQ markup (no rich result now)'])
b+=quad(640,462,'Skip','more effort, unproven',['Rewriting every page &quot;for AI&quot;','Chasing a secret AI-only format'])
open('do-first-matrix.svg','w').write(frame('What I would do first, and what I would skip','','x',b,'A two-by-two grid of effort against evidence. Crawl access and answer-first copy come first, original work next. llms.txt and FAQ markup are cheap extras. Rewriting every page for AI is skipped.'))
# ---- Featured
W,H=1200,630
f=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t d"><title id="t">I rebuilt my own website for AI answers</title><desc id="d">Featured image: the checklist, and what I would do differently. By Jyoti Prakash Mishra, jpmishra.com.</desc>{DEFS}<rect width="{W}" height="{H}" fill="{BG}"/>'
 +t(70,110,'SEO AND GEO CASE STUDY',18,ACC,700,'start',SANS,4)
 +f'<text font-family="{SERIF}" font-size="86" fill="{TXT}"><tspan x="70" y="225">I rebuilt my own</tspan><tspan x="70" y="318">website for</tspan><tspan x="70" y="411" fill="{ACC2}">AI answers.</tspan></text>'
 +t(70,472,"The checklist, and what I'd do differently.",28,MUT)
 +f'<line x1="70" y1="522" x2="{W-70}" y2="522" stroke="{LINE}"/>'+logo(70,545,44)+t(168,586,'Jyoti Prakash Mishra',23,TXT,600)+t(W-70,586,'jpmishra.com',23,ACC,600,'end')+'</svg>')
open('featured-ai-answers.svg','w').write(f)
