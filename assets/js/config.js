/* ==========================================================================
   SITE SETTINGS - the only file you normally need to edit for switches.
   ========================================================================== */
window.SITE = {

  /* PHOTO (optional). The site stays faceless while this is empty.
     1. Put your photo in /assets/img/ (portrait, about 960x1120 px, JPG/WebP, under 200 KB).
     2. Set the path, e.g. "/assets/img/jyoti.jpg".
     A round photo appears in the hero, a large one in About, and the "JP" monogram hides. */
  photo: "",

  /* CONTACT FORM */
  contactEndpoint: "/api/contact.php",
  useToken: true,                 // PHP handler issues a signed one-time token (spam protection)
  turnstileSiteKey: "",           // optional Cloudflare Turnstile site key (free CAPTCHA alternative)
  fallbackEmailB64: "aGVsbG9AanBtaXNocmEuY29t",       // shown only if the form cannot reach the server (base64, not scraped from page)

  /* ANALYTICS (loaded ONLY after a visitor accepts the consent banner).
     Leave "" to disable. GA4 looks like "G-XXXXXXXXXX"; Clarity is a short project id. */
  analytics: {
    gtmId: "GTM-WH7JB445",      // Google Tag Manager container (load GA4 etc. from inside GTM, not here too)
    ga4Id: "",
    clarityId: ""
  },

  /* Latest posts strip on the homepage (hidden automatically until a post is published). */
  latestPostsUrl: "/insights/latest.json"
};
