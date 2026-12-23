---
title: I rebuilt my own website for AI answers. Here is the checklist, and what I'd do differently.
date: 2026-12-06
excerpt: I added llms.txt, FAQ markup and an AI-friendly robots.txt to my own site. Google's own documentation says two of those do nothing for Search. Here is what I built, what I would keep, and what I would skip.
tags: seo, geo, ai, case study
image: /assets/img/insights/featured-ai-answers.png
draft: false
---

Google told me, in writing, that two things I built on my own website do nothing for Google Search.

I built them anyway. Then I read the documentation properly, and I had to rewrite half of what I planned to say in this post.

That is the useful part, so I will start there. I am Jyoti, a digital marketing manager who works on SEO, AEO and GEO every day, and this website is my test bench. When people started getting answers from AI assistants instead of lists of links, I rebuilt my own site for it before I told anyone else to do the same. This post is the checklist I used, the parts that held up, and what I would do differently if I started again tomorrow.

**The short version.** Most "AI SEO" is ordinary SEO done properly, plus one habit: put the answer first, in plain sentences, and back it with something only you can show. The special files are optional extras, and you should know exactly how little the evidence supports them before you spend a weekend on them.

![One page serves two audiences: search engines that return a list of links, and AI systems that return a written answer.](/assets/img/insights/two-audiences.svg)

## What Google actually says

I will quote the source, because this topic collects a lot of confident guessing.

Google's guide to AI features states that [you don't need to create new machine readable files, AI text files, markup, or Markdown to appear in Google Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), and that Search ignores them. It adds that structured data isn't required for generative AI search, and that there is no special schema.org markup to add. To be eligible, a page has to be indexed and eligible to be shown in Search with a snippet. Beyond that, Google points back to the same advice as always: create helpful, reliable, people-first content that is not just common knowledge. The same guide was last updated on 2 December 2026, so check it again before you copy anything from me.

Two details matter for what I built:

- **llms.txt:** Google says Search does not use it.
- **FAQ markup:** Google's FAQ rich result [no longer appears in Search](https://developers.google.com/search/docs/appearance/structured-data/faqpage), since 7 May 2026.

I had built both. So why do I still have them? Hold that thought, because the answer is in the "what I'd do differently" section.

## My checklist

This is what I actually did on jpmishra.com. Each item has a reason, and I have marked how sure I am of it.

### 1. Let the crawlers in (high confidence)

If an assistant cannot fetch your page, nothing else matters. The big providers publish separate crawlers for separate jobs. OpenAI documents [its search, training and user-triggered bots](https://developers.openai.com/api/docs/bots) separately, and Anthropic does the same [for its crawlers](https://support.claude.com/en/articles/8896518).

My `robots.txt` allows the search and user-triggered bots by name (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User), plus the training crawlers (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot). Allowing training is a choice, not a requirement. If you do not want your writing used to train models, block those and keep the search bots. The point is that it is now a decision you make on purpose, not a default you never looked at.

### 2. Put the answer in the first two sentences (high confidence)

Every page I care about now opens with the answer, then explains. A system that has to summarise your page will lift whatever is easiest to lift. Make the easiest thing the correct thing.

![The structure of an answer-first page, from question headline to sources.](/assets/img/insights/answer-first-page.svg)

### 3. Write headings the way people ask (medium confidence)

"What does a free QR code generator need to do?" beats "Features". It matches how the question arrives, and it makes each section a self-contained answer.

### 4. Build something worth quoting (medium confidence, highest upside)

I added free tools to the site: a QR code generator, a UTM link builder, a meta tag previewer and a word counter. They run in your browser, so nothing you type is sent to me. A tool gives a page a reason to exist that a summary cannot replace, because someone still has to go and use it. Google's own advice about non-commodity content points the same way.

### 5. Add structured data, but for the right reason (medium confidence)

Every tool page carries WebApplication, WebPage and BreadcrumbList markup, and the pages with questions carry FAQPage markup. Google says it is not needed for AI features, so I treat structured data as clean labelling of what a page is, not as a ranking lever. It also keeps my own pages consistent.

### 6. Add an llms.txt (low confidence, low cost)

I added one at `/llms.txt`. It follows the [llmstxt.org proposal](https://llmstxt.org/): a short Markdown file that points to the pages that matter. Chrome's Lighthouse documentation now includes [an audit for it](https://developer.chrome.com/docs/lighthouse/agentic-browsing/llms-txt), which tells you people are experimenting. It does not tell you any provider's answers improve because of it, and Google says Search ignores it. It is quick to make, and I would not spend more time on it than that.

### 7. Be consistent about who you are (medium confidence)

Same name, same description, same job title, on the site, on LinkedIn, in my structured data. Assistants build a picture of a person from many places. If those places disagree, the picture is blurry.

### 8. Measure it (high confidence that you should)

You cannot improve what you cannot see. Google has added [a Search generative AI performance report to Search Console](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports), and I verified my domain so I can read it. I am also keeping a simple monthly log of what assistants say when I ask the same questions about my work. That sounds crude. It is the only measurement that shows you what an assistant says about you in words.

## How I am checking whether it works

The honest answer is that it is too early to claim a result, so here is the method instead. You can copy it.

1. Write down five questions someone might ask an assistant about your work. Two should be about you by name, and three about the problems your pages solve.
2. Ask each one in two or three assistants. Save the full answers, with the date.
3. Note three things for each: were you named, was your site linked or cited, and were the facts right.
4. Repeat every 30 days, and change nothing about the questions.
5. Put it next to Search Console. If the generative AI report shows impressions rising while the assistants still ignore you, you have learned something useful.

I will add my own results to this post once I have two rounds to compare.

## What I'd do differently

Three things.

**1. I would write the answer-first copy before I touched any file.** I did the technical items first because they felt like progress. They are quick and visible. The writing is slow and it is where nearly all of the value sits. If I had a single free afternoon, I would spend it on the opening two sentences of my ten best pages.

**2. I would treat llms.txt and FAQ markup as housekeeping, not strategy.** I do not regret adding them, because both cost little and neither is likely to hurt. But I would not have told anyone "this is how you win in AI search." Google's documentation says it plainly, and my checklist order above reflects that now.

**3. I would measure from day one.** I started building before I had written down what assistants said about me, so I have no clean "before". A baseline taken the week you start is worth far more than a clever method added later.

![A grid of effort against proven benefit, showing which tasks I would do first and which I would treat as extras.](/assets/img/insights/do-first-matrix.svg)

## A guide you can follow this week

1. Open `yourdomain.com/robots.txt`. Decide, on purpose, which crawlers you allow.
2. Pick your ten most important pages. Rewrite the first two sentences of each as a direct answer.
3. Add a named author, a date and sources to each one.
4. Make sure each page is indexable and loads fast. Google's eligibility test is that simple: indexed, and eligible to show with a snippet.
5. Verify your site in Search Console and look at the generative AI report once it has data.
6. Ask five real questions in two or three assistants. Save the answers. Do it again in 30 days.
7. Only then, if you have time, add `llms.txt` and tidy your structured data.

## Frequently asked questions

### Do I need llms.txt to appear in AI answers?

No. Google says its Search does not use these files and that you do not need them to appear in Search. I have not found a major provider that documents reading it either. It is a cheap experiment, not a requirement.

### Is FAQ schema still worth adding?

Not for rich results. Google stopped showing the FAQ rich result in Search on 7 May 2026. Questions and answers written in plain visible text still help readers, and that is the reason to keep them. I explain how to choose in [should you delete your FAQs?](/insights/google-stopped-showing-faq-results)

### Should I block AI crawlers?

That is a business decision. Blocking a search crawler can keep your pages out of that product's answers. Blocking a training crawler is separate. Read each provider's documentation, then decide per bot. I compare four set-ups in [should you block AI crawlers?](/insights/should-you-block-ai-crawlers)

### What is the difference between SEO, AEO and GEO?

SEO aims at ranking in a list of links. AEO (answer engine optimisation) and GEO (generative engine optimisation) aim at being used or cited in a written answer. In practice they share most of their work: crawlable pages, useful content, and clear answers. For a fuller comparison, read [what AEO and GEO change about SEO](/insights/what-aeo-and-geo-change-about-seo).

### How do I know whether any of this worked?

Track it two ways. Use Search Console, including the generative AI report, and keep a monthly log of what assistants say when you ask about your topic. Compare against a baseline you took before you changed anything.

### Is it worth rebuilding an existing site for this?

Rarely a full rebuild. Fix crawl access, rewrite the openings of your best pages, and add proof only you can show. That covers most of what is proven.

## Sources

- Google Search Central, [AI optimization guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) (updated 2 December 2026).
- Google Search Central, [AI features and your website](https://developers.google.com/search/docs/appearance/ai-features).
- Google Search Central, [FAQPage structured data](https://developers.google.com/search/docs/appearance/structured-data/faqpage) (FAQ rich result no longer shown).
- Google Search Central blog, [Introducing Search generative AI performance reports in Search Console](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports).
- OpenAI, [Crawlers and bots](https://developers.openai.com/api/docs/bots).
- Anthropic, [Crawlers and how to manage them](https://support.claude.com/en/articles/8896518).
- llmstxt.org, [The /llms.txt proposal](https://llmstxt.org/).
- Chrome for Developers, [Lighthouse llms.txt audit](https://developer.chrome.com/docs/lighthouse/agentic-browsing/llms-txt).
