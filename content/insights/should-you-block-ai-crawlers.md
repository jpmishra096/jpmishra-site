---
title: Should you block AI crawlers? A plain way to decide
date: 2026-12-23
excerpt: Blocking AI training and blocking AI search are two different choices. What each AI crawler does, four simple set-ups, and the robots.txt lines to copy.
tags: seo, ai, robots.txt
image: /assets/img/insights/featured-ai-crawlers.png
draft: false
---

If you want customers to find you, do not block the AI crawlers that power search and answers. Whether you block the ones that collect training data is up to you, and it will not remove you from search. Those are two separate choices, and most of the confusion comes from treating them as one.

**The short version.** Ask yourself two questions. Do I want AI tools to find my pages and link to them? Do I want my writing used to train their models? You can answer yes to one and no to the other.

## AI crawlers do three different jobs

The big AI companies run separate bots for separate jobs, and they publish the names.

![Three types of AI crawler: training crawlers, search crawlers and user-triggered fetchers, with the bot names in each group and what blocking them does.](/assets/img/insights/ai-crawler-types.svg)

### 1. Training crawlers

These collect pages that may be used to build future AI models. The names are GPTBot (OpenAI), ClaudeBot (Anthropic), Google-Extended (Google) and Applebot-Extended (Apple). CCBot, from Common Crawl, builds an open archive of the web that others can use.

### 2. Search crawlers

These find pages so that an AI tool can show and link to them. The names are OAI-SearchBot (ChatGPT search), Claude-SearchBot and PerplexityBot. Block these and you make yourself harder to find. OpenAI says plainly that sites which opt out of [OAI-SearchBot](https://developers.openai.com/api/docs/bots) will not be shown in ChatGPT search answers, although a plain link to them may still appear.

### 3. User-triggered fetchers

These open a page because a person asked a question at that moment. The names are ChatGPT-User, Claude-User and Perplexity-User. They behave differently from the others. OpenAI says robots.txt rules [may not apply](https://developers.openai.com/api/docs/bots) to ChatGPT-User, and Perplexity says its version [generally ignores them](https://docs.perplexity.ai/docs/resources/perplexity-crawlers), because a person asked for the page.

## Google works differently

Many people get this part wrong. Google has [several separate controls](https://developers.google.com/search/docs/fundamentals/gen-ai-controls):

- **Google-Extended**, in robots.txt, limits the use of your pages for training and for products such as the Gemini app. It does not affect your place in Google Search, and it does not take you out of AI Overviews.
- **The Search generative AI setting**, in Search Console, decides whether your site can appear in AI Overviews and AI Mode.
- **Googlebot** is normal Google Search. Do not block it unless you want Google to stop reading your site.

## Four set-ups: pick the one that fits

![Four robots.txt set-ups: allow everything, allow search but block training, block both, and protect private content with a login.](/assets/img/insights/ai-crawler-setups.svg)

**A. Allow everything.** This suits consultants, service businesses, and anyone who wants to be known. It is what I do on this site. My pages exist to be found and quoted, so I allow all of these bots, by name, on purpose.

**B. Allow search, block training.** This suits writers, publishers and companies whose content is valuable in itself. You can still appear in AI answers. Add these lines to your robots.txt:

```
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
Disallow: /
```

**C. Block both.** This suits sites that do not want to be part of AI answers at all. Add the search crawlers to the list above and change the setting in Search Console. The cost is real: fewer people will come across you.

**D. Private or paid content.** Do not rely on robots.txt for this. Put the content behind a login.

If you don't want to write the file by hand, my free [robots.txt generator](/tools/robots-txt-generator/) has one tick box for training bots and another for search bots. It can also test any page against your current file.

## Mistakes to avoid

**Treating robots.txt as a lock.** It is a polite request. The official standard says its rules are [not a form of access authorization](https://www.rfc-editor.org/rfc/rfc9309.html). Well-behaved bots follow it, and bad ones do not.

**Forgetting that a named bot ignores your general rules.** If your file has a section for GPTBot, GPTBot reads that section and skips the general `*` section. Anything you block for everyone has to be repeated in the named section.

**Blocking bots without knowing it.** A firewall or security service can stop AI bots even when your robots.txt allows them. If you want to be found, ask your web host or security provider what they block.

**Expecting it to undo the past.** Anthropic describes blocking its training crawler as a signal about a site's [future material](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler). A new rule does not remove what was collected before.

**Setting it once and forgetting it.** This area is still moving. Anthropic began to recognise a general "no AI training" signal in October 2026, and Google says it plans to support a shared one in early 2027. Put a reminder in your calendar to check twice a year.

## How to make the change

1. Open `yourdomain.com/robots.txt` and read what is there now.
2. Choose set-up A, B, C or D.
3. Create the new file and upload it to the main folder of your website.
4. Test two pages: one that should be allowed and one that should be blocked.
5. Wait a day. OpenAI and Perplexity both say changes can take about 24 hours.
6. Write down the date and the reason, so the next person knows it was a decision and not an accident.

## Frequently asked questions

### Will blocking GPTBot remove me from ChatGPT?

Not from its search results. GPTBot is for training. OAI-SearchBot handles search, and OpenAI treats the two settings independently.

### Does blocking AI crawlers hurt my Google ranking?

Blocking Google-Extended does not. Google says it is not a ranking signal and does not affect whether your site is included in Search. Blocking Googlebot is a different matter, because that is Google Search itself.

### Does allowing AI crawlers mean I will be quoted?

No. It only means you can be. Being chosen depends on how useful and clear the page is. I cover that in [what AEO and GEO change about SEO](/insights/what-aeo-and-geo-change-about-seo).

### Is an llms.txt file the same thing?

No. Robots.txt says what bots may fetch. An [llms.txt file](/tools/llms-txt-generator/) is a suggested guide to your most important pages. It does not block anything, and Google says its Search ignores it.

## My advice in one line

Keep the search bots, decide about the training bots on purpose, and check again in six months. To see how this fits into a wider plan, read how [I rebuilt my own website for AI answers](/insights/i-rebuilt-my-website-for-ai-answers). If you want help with [SEO and AI search](/#expertise) for your own site, [get in touch](/#contact).

## Sources

- OpenAI, [Overview of OpenAI crawlers](https://developers.openai.com/api/docs/bots).
- Anthropic, [How site owners can block the crawler](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler).
- Perplexity, [Perplexity crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers).
- Google Search Central, [Control how your content is used for generative AI](https://developers.google.com/search/docs/fundamentals/gen-ai-controls).
- Apple Support, [About Applebot](https://support.apple.com/en-us/119829).
- Common Crawl, [CCBot](https://commoncrawl.org/ccbot).
- RFC Editor, [RFC 9309: Robots Exclusion Protocol](https://www.rfc-editor.org/rfc/rfc9309.html).
