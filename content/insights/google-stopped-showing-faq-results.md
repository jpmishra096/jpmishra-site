---
title: Google stopped showing FAQ results. Should you delete your FAQs?
date: 2026-12-23
excerpt: No. Keep the FAQs that help your readers and drop the ones written only to win space in Google. A simple way to decide, and what to do with FAQ schema.
tags: seo, schema, faq
image: /assets/img/insights/featured-faq-results.png
draft: false
---

No, do not delete your FAQs because of this. Keep the questions that help your readers, and remove the ones you wrote only to take up more space in Google. That reward is gone, and for most websites it went earlier than people think.

**The short version.** The drop-down questions under a Google listing have disappeared. The questions on your page still work as well as they ever did for the people reading them. Judge every FAQ by one test: would a real customer ask this?

## What changed, and when

- **August 2023.** Google [limited FAQ results](https://developers.google.com/search/blog/2023/08/howto-faq-changes) to well-known government and health websites. Most other sites lost them then.
- **7 May 2026.** [FAQ results stopped appearing](https://developers.google.com/search/updates#removing-faq-rich-result) in Google Search for everyone.
- **15 June 2026.** Google removed its guide to the feature.

So if you run a normal business website, you probably lost nothing in May. You had already lost it almost three years before.

![Timeline: in August 2023 FAQ results were limited to government and health sites, on 7 May 2026 they stopped for everyone, and on 15 June 2026 Google removed the guide.](/assets/img/insights/faq-results-timeline.svg)

## Two different things share one name

This is where most of the confusion comes from.

**FAQs** are the questions and answers people can read on your page.

**FAQ schema** (also called FAQPage markup) is a block of code that labels those questions for machines. It is what used to produce the drop-down in Google.

Google ended the drop-down. It did not say anything against questions and answers on a page.

## Which FAQs to keep, and which to delete

| If the question... | Then |
|---|---|
| is one that customers really ask | Keep it |
| is important enough to decide a sale | Move it higher up the page |
| repeats what the page already says | Merge it |
| was written only to fit in a keyword | Delete it |

A good FAQ takes away a doubt. "Do you work with small companies?" is useful. "Why is digital marketing important for businesses in today's world?" is there for a search engine, and it never helped anybody.

![A simple guide: keep questions customers really ask, move deal-deciding answers up the page, merge repeats, delete questions written for keywords.](/assets/img/insights/faq-keep-or-delete.svg)

## What to do with the FAQ schema

You can leave it. When Google cut FAQ results back in 2023, it said there was [no need to remove the markup](https://developers.google.com/search/blog/2023/08/howto-faq-changes), because structured data that isn't used causes no problems in Search. It simply has no visible effect there. [FAQPage](https://schema.org/FAQPage) is also still a valid schema type.

Here is my own case. All 14 of the [free marketing tools](/tools/) on this site have an FAQ section with FAQ schema behind it. I kept both. The questions are ones a user would really have, and the code already matched the text. If I were starting today, I would write the questions first and treat the schema as optional.

There is one rule to follow if you keep it. Google's [structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) say you should not mark up content that readers cannot see. If you edit or delete a question on the page, change the code as well. My [schema markup generator](/tools/schema-markup-generator/) can rebuild it in a minute.

## Does FAQ schema help with AI answers?

You will hear that it does. Google says [structured data isn't required](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) for its AI features and that there is no special markup to add. I have not found solid evidence for the other assistants either way.

What is worth having is a clear question with a clear answer in plain, visible text. It helps the reader first, and any system reading the page gets the same benefit. That is a large part of [what AEO and GEO change about SEO](/insights/what-aeo-and-geo-change-about-seo).

## Clean up your FAQs in one afternoon

1. List every page on your site that has an FAQ section.
2. Read each question aloud. If no customer has ever asked it, mark it for deletion.
3. Ask whoever answers your calls or emails for the five questions they hear most. Add any that are missing.
4. Rewrite each answer so that the first sentence answers the question.
5. Move anything that decides a sale out of the FAQ and into the main page.
6. Update the schema to match, or remove it from that page.
7. Take "FAQ results" out of your SEO checklist and your monthly report.

Do not delete every FAQ across the site in one go. If traffic changes later, you will not know why.

## Frequently asked questions

Yes, I am ending a post about FAQs with FAQs. These are the ones people really ask.

### Will removing FAQ schema hurt my rankings?

Google has said that unused structured data causes no problems and has no visible effect in Search. So neither keeping it nor removing it should be a ranking decision.

### Should I add FAQ schema to new pages?

Not to get a better-looking listing in Google. If your website adds it automatically and it matches the page, leave it on. Otherwise spend the time on better answers.

### Is all structured data pointless now?

No. Google still shows rich results for other types, such as products, reviews and breadcrumbs. Only the FAQ result has gone. Use the types that describe what is really on your page.

### How many questions should an FAQ have?

There is no correct number. Include the questions your customers ask, and stop there.

## Need a second pair of eyes?

If you are not sure what to keep, run the page through the [AEO and GEO page checker](/tools/aeo-geo-page-checker/) first. It checks that your FAQ code matches the visible text. For a wider view of [on-page SEO and content](/#expertise), you can [ask me a question](/#contact).

## Sources

- Google Search Central, [Latest documentation updates](https://developers.google.com/search/updates) (entries for May and June 2026).
- Google Search Central blog, [Changes to HowTo and FAQ rich results](https://developers.google.com/search/blog/2023/08/howto-faq-changes) (August 2023).
- Google Search Central, [General structured data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).
- Google Search Central, [Optimizing your website for generative AI features](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).
- Schema.org, [FAQPage](https://schema.org/FAQPage).
