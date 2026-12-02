# INVITELY — Landing Page Implementation Brief

> **Give this file to Codex from the root of the existing Invitely repository.** Build the public landing page only. Do not build the invitation editor, authentication, RSVP backend, database, payments, or an event dashboard as part of this task.

## 1. Your role and first steps

Act as a senior product designer and frontend engineer. Implement a polished, production-quality landing page for **Invitely**, a platform for creating shareable digital invitations for weddings, receptions, engagements, birthdays and other celebrations.

**Before writing code:**

1. Inspect the repository and identify its framework, router, styling approach, component conventions, existing assets, fonts, icon library and current homepage route.
2. Read the existing design tokens and components before creating new ones. Reuse the project's conventions and dependencies.
3. Do not replace the framework, scaffold a new app, rewrite unrelated files, or add a second styling system.
4. If there is already a homepage, improve it in place. Keep changes scoped to the landing page and any small supporting components/styles/assets it genuinely needs.
5. If a feature or route mentioned below does not exist, do not invent a broken link or pretend the backend works. Use a sensible existing destination, an on-page anchor, or a clearly labelled visual demo.

Do not stop after producing a plan. Inspect the codebase, implement the landing page, run the available checks/build, and fix the issues introduced by your changes.

## 2. Product positioning

### What Invitely does

Invitely helps hosts create a beautiful digital invitation, personalize the event details, share one link with guests (especially through WhatsApp), and make it easy for guests to view the invitation and respond.

The product serves two distinct experiences:

- **Host:** chooses a template, personalizes the invitation, shares the link and reviews responses.
- **Guest:** opens the link on a phone, understands the event details and responds with minimal friction.

The landing page primarily needs to convince **hosts** to create an invitation. It should also help a guest or curious visitor understand the experience quickly.

### Audience

- Couples and families planning weddings, receptions and engagement celebrations.
- People organizing birthdays, anniversaries, housewarmings and other events.
- India-first use cases such as WhatsApp sharing and multi-ceremony wedding schedules, while keeping the visual identity and language usable globally.

### Positioning statement

**Beautiful invitations. One simple link.**

Invitely should feel like a thoughtful invitation studio, not a generic event-management dashboard.

### Suggested hero copy

Eyebrow: `DIGITAL INVITATIONS FOR EVERY CELEBRATION`

Headline: **An invitation worth opening.**

Supporting copy: `Create a beautiful invitation for your wedding, birthday or next big celebration. Share one simple link, bring every detail together and make it easy for guests to RSVP.`

Primary CTA: **Create your invitation**

Secondary CTA: **Explore templates**

Small supporting line: `Weddings · Birthdays · Engagements · Every reason to celebrate`

Use this copy as the starting point. You may improve its rhythm, but preserve the clarity and warm tone. Avoid vague startup language such as “the future of events” or “revolutionize celebrations.”

## 3. Design direction — decided

Use a combination of:

- **ByDefault** as the overall layout reference: warm cream canvas, restrained typography, confident whitespace, clean navigation and straightforward conversion hierarchy.
- **Calm Stamp Landing Card** as the invitation-specific visual cue: a quiet gradient, elegant serif type, fine borders and a card that feels like a keepsake.
- **Cofounder’s How it Works** for the three-step process layout.
- **ToDesktop’s Features Section** for alternating product/mockup-led feature explanations and subtle microinteractions.
- **Shopify’s FAQ** for a clean, accessible accordion.
- **Equal’s Footer** for understated editorial hierarchy and a muted accent.

### Vibrant references

**Overall direction**
- ByDefault — https://vibrant.design/p/avhqqpa-www-bydefault-so — live site: https://www.bydefault.so/
- Calm Stamp Landing Card — https://vibrant.design/p/3wszz83-calm-stamp-landing-card

**Section references**
- Cofounder’s How it Works — https://vibrant.design/p/okpwbm7-cofounder-s-how-it-works-section — live site: https://cofounder.co/
- ToDesktop Features — https://vibrant.design/p/8yn4bcx-todesktop-s-features-section — live site: https://www.todesktop.com/
- Shopify FAQ — https://vibrant.design/p/xwrrxwc-shopify-s-faq — live site: https://www.shopify.com/in/faq
- Equal Footer — https://vibrant.design/p/czx8m7r-equal-s-footer-section — live site: https://equals.com/

Use these as **inspiration for layout, visual rhythm, hierarchy, surfaces and interaction only**. Do not copy their copy, logos, brand identity, illustrations, screenshots or exact compositions. Make the result distinctly Invitely.

### Visual personality

- Warm, editorial, celebratory, calm, tasteful and contemporary.
- Invitation-first rather than dashboard-first.
- A little romantic, but not exclusively “wedding pink.” The same system must work for a child’s birthday, an engagement and a formal reception.
- Premium through typography, spacing, restraint and detail — not through excessive decoration.

### Color tokens

Use these as the initial palette. Define them as CSS variables or the project's equivalent so they can be tuned in one place.

| Token | Value | Use |
|---|---|---|
| `--ivory` | `#F8F5EF` | Main page background |
| `--paper` | `#FFFEFB` | Cards and invitation surfaces |
| `--ink` | `#282722` | Main text and headings |
| `--muted` | `#777168` | Supporting text |
| `--clay` | `#A96952` | Primary accent / CTA |
| `--champagne` | `#D2B98F` | Fine accents and borders |
| `--sage` | `#818C79` | Secondary accent |
| `--line` | `#E7E0D6` | Dividers and borders |
| `--soft-sand` | `#EEE8DE` | Alternate section background |

Use dark ink text on light surfaces. Check contrast; do not use champagne text for small copy or controls. The clay CTA must have a readable high-contrast label.

### Typography

- Display/headings: `Cormorant Garamond` (or the closest elegant serif already available in the project), with selective italic emphasis rather than italicizing whole paragraphs.
- Body/UI: `DM Sans` (or the project's existing clean sans-serif).
- Keep body text highly readable. Use the serif for emotional emphasis, not every label.
- If loading web fonts is not already part of the project, use a performant approach and provide graceful system fallbacks. Do not add a large font library for this page.

### Layout and surfaces

- Content max width around 1160–1240px, centered.
- Generous vertical spacing. The page should breathe.
- Use a consistent spacing scale and a restrained radius system: roughly 12–18px for UI cards; invitation artwork can use slightly sharper corners and fine inset borders.
- Thin warm borders, quiet shadows and layered paper-like surfaces.
- Make the invitation preview feel tangible with a fine frame, soft shadow and carefully composed typography.
- Use gradients sparingly, mainly behind invitation artwork. No neon gradients, glassmorphism, giant blurred blobs or heavy dark sections.

### Imagery and decorative assets

- The hero should feature a convincing **mobile invitation preview** made from real HTML/CSS components, not a generic stock photo.
- Template cards should have distinct, composed preview artwork built from CSS, inline SVG or assets already in the repository.
- Fine botanical line art, a small stamp/seal motif, delicate borders or soft paper textures are acceptable when understated.
- Do not use random Unsplash photos, generic business stock photography, emoji as icons, AI-looking image collages or remote image URLs that may break.
- Prefer existing icon dependencies. If none exist, use small inline SVG icons with consistent stroke weight.

## 4. Landing page structure

Build the page in this order. Keep it focused; do not add pricing, a fake logo wall or invented social proof.

### A. Header / navigation

- Text wordmark: `invitely` — understated and typographic. Do not invent a complicated logo.
- Navigation: `Templates`, `How it works`, `Features`, `FAQ`.
- Right-side CTA: `Create an invitation`.
- Keep the header light, spacious and easy to scan. It may become sticky after scrolling if that fits the current app.
- On mobile, collapse navigation into an accessible menu. Keep the main CTA easy to reach.
- Every link must work. Use existing routes where available; otherwise use valid page anchors.

### B. Hero — the most important section

Desktop: two-column composition. Copy on the left; a large mobile invitation mockup on the right. Mobile: copy first, invitation preview immediately after it, with no cramped side-by-side layout.

Include:

- The eyebrow, headline, copy and two CTAs defined above.
- A compact supporting line showing several occasion types.
- A primary invitation mockup that looks like an actual guest-facing invitation page on a phone or a carefully framed card.
- The sample invitation should contain realistic but clearly illustrative content, for example:
  - `A celebration of love`
  - `Meera & Arjun`
  - `We would love for you to join us`
  - `20 February 2027`
  - `Hyderabad, India`
  - A visible `RSVP` action in the mockup.
- A small `Preview invitation` or `Guest view` label so visitors understand this is a product preview.
- Optionally show a smaller overlapping RSVP summary card to hint at the host experience. Keep the layers balanced and avoid turning the hero into a dashboard screenshot.

The mockup is illustrative. Do not represent its sample guest count or RSVP figures as real product data.

### C. Occasion / template gallery

Heading idea: **A beautiful starting point for every occasion.**

Show 4–6 invitation categories as visual cards, such as:

- Wedding
- Birthday
- Engagement
- Reception
- Anniversary
- Housewarming

Each card should have a distinct mini invitation design, not just an icon inside a generic box. Use varied typography, borders and restrained color treatments while keeping them within the same design system.

Include a clear `Explore all templates` CTA. If a real template route exists, use it. Otherwise point to the existing creation flow or a valid on-page anchor. Do not create dead links.

Do not make category filters look functional unless they actually filter the displayed cards. If you implement local filtering, make every option work and expose the selected state accessibly.

### D. How it works

Heading idea: **From a lovely idea to a link you can share.**

Three clear steps:

1. **Choose a design** — Pick an invitation style that suits the occasion.
2. **Make it yours** — Add names, date, venue, schedule and the details guests need.
3. **Share and receive RSVPs** — Send the link to guests and keep responses together.

Use a warm, clean split layout or a horizontal three-step layout. Add a simple visual for each step. The order must remain understandable on mobile.

### E. Show both sides of the experience

This is a key differentiator and should make the product instantly understandable.

Create a section with two clearly labelled views:

- **What guests see:** a beautiful mobile invitation with event details, schedule/location information and a clear RSVP action.
- **What hosts manage:** a restrained preview of invitation customization and a response list/summary.

A small tab switcher (`Guest view` / `Host view`) may switch between the two mockups locally. It must work with keyboard and touch. Label it as a product preview. Do not claim the preview is connected to a real event or backend.

### F. Feature highlights

Use a clean editorial grid or alternating mockup/text blocks. Focus on practical value, not a long feature checklist.

Potential feature messages:

- **One link for all the details** — Event information is easy to find and share.
- **Made for sharing** — Copy a link and share it through WhatsApp or any messaging app.
- **RSVPs in one place** — Hosts can review guest responses without chasing messages.
- **Every ceremony, clearly planned** — A useful way to present multiple dates or functions for multi-event celebrations, if the product supports it.
- **Designed for phones first** — Invitations should feel natural to open and use on a mobile screen.
- **Personal details, your style** — The invitation should feel personal rather than like a generic form.

**Truthfulness rule:** Before displaying a feature as an available product capability, inspect the repository and confirm it exists. If it is not implemented, either omit it, describe it as a visual concept only, or mark it as `Coming soon`. Do not make up integrations, automation, analytics, delivery guarantees, guest limits or pricing.

### G. FAQ

Use a quiet, accessible accordion with a clear heading such as `A few things you might be wondering.`

Suggested questions:

1. What is an Invitely invitation link?
2. Can I share my invitation on WhatsApp?
3. Do guests need to create an account to RSVP?
4. Can I include more than one ceremony or event function?
5. Can I edit my invitation after sharing it?
6. Does Invitely work on mobile phones?

Write answers based on what the actual product supports. For questions whose answer depends on unfinished functionality, use accurate wording or omit the question. Do not promise that guests can RSVP without an account unless that is how the product works.

### H. Final CTA

Use a warm, spacious section with a strong serif heading, short copy and one prominent CTA.

Suggested headline: **The celebration starts with the invitation.**

Suggested copy: `Create a page that feels like your occasion — then share it with everyone who should be there.`

CTA: `Create your invitation`

Keep this section visually connected to the hero: ivory/paper surface, restrained clay accent, subtle fine-line decoration. Avoid a loud contrasting SaaS banner.

### I. Footer

- Invitely wordmark and a short one-line description.
- Small navigation groups: Product, Help and Legal (only include links/routes that exist).
- Copyright year should be generated dynamically if the project conventions support it; do not hardcode an outdated year.
- Do not invent social profiles, contact information, policies or company addresses.

## 5. Interaction requirements

- Header links scroll to the correct sections or navigate to real routes.
- All CTAs have a real destination. If creation/auth is not implemented, use a useful on-page anchor instead of a dead button.
- Template cards have subtle hover/focus feedback and remain usable on touchscreens.
- If the guest/host preview tabs are implemented, they must switch the displayed content and expose the selected state to assistive technology.
- FAQ accordion must support keyboard interaction, visible focus and appropriate expanded/collapsed state.
- Use subtle reveal/hover motion only. Avoid scroll-jacking, parallax that harms readability, looping decorative animations or motion that delays content.
- Respect `prefers-reduced-motion` and disable nonessential movement when requested.

## 6. Responsive behaviour

Design mobile-first and verify at approximately 375px, 390px, 768px, 1024px and 1440px widths.

- No horizontal overflow at any target width.
- Hero content stacks naturally; the invitation mockup remains legible and does not become a tiny screenshot.
- Template cards become a clean 1–2 column grid on small screens and use larger grids at desktop widths.
- Navigation becomes a working accessible mobile menu.
- Buttons are comfortably tappable; avoid tiny text and close-together controls.
- Keep generous whitespace, but reduce vertical padding sensibly on mobile.
- Do not hide important product information on mobile just to preserve the desktop composition.

## 7. Accessibility, performance and SEO

- Use semantic landmarks (`header`, `nav`, `main`, section headings, `footer`) and exactly one primary `h1`.
- Ensure keyboard access and visible focus indicators for every interactive element.
- Use sufficient text and control contrast (WCAG AA target).
- Give meaningful images appropriate alt text; decorative SVGs should be hidden from assistive technology.
- Use accessible names for icon-only controls and menu buttons.
- Avoid relying on color alone to convey state.
- Keep the first viewport fast: no oversized video, unnecessary animation library or large image payload.
- Avoid layout shift; set dimensions/aspect ratios for media and previews.
- Add/update page title and meta description using existing project conventions. Suggested title: `Invitely — Beautiful Digital Invitations for Every Celebration`.
- Suggested description: `Create beautiful online invitations for weddings, birthdays and special celebrations. Share one simple link and make it easy for guests to RSVP.`
- If the project already supports Open Graph metadata, add a suitable title/description and use an existing/local preview asset rather than a broken remote image.

## 8. What not to do

- Do not clone Paperless Post, Joy, Greenvelope, Wedence or any Vibrant reference.
- Do not build a generic purple/blue SaaS landing page.
- Do not overuse pink, shiny gold, glitter, confetti, gradients, glass cards or ornamental flourishes.
- Do not use fake testimonials, customer logos, event counts, ratings, press mentions or fabricated statistics.
- Do not show a pricing table until actual pricing is known.
- Do not make unimplemented features appear live.
- Do not add backend work, authentication, database schemas, payment flows, RSVP submission APIs or a full template editor in this task.
- Do not leave placeholder links (`#`) on buttons that look functional. Use valid anchors or existing routes.
- Do not add dependencies unless there is a clear need and the project does not already provide an equivalent.

## 9. Competitor context — use for positioning, not copying

The following competitor set was reviewed while shaping the product direction:

- **Paperless Post** — https://www.paperlesspost.com/ — invitation designs and browsing.
- **Joy** — https://withjoy.com/ — wedding photography and planning context.
- **Greenvelope** — https://www.greenvelope.com/ — animated envelopes and RSVP tracking.
- **Wedence** — https://wedence.in/ — Indian wedding invitations, WhatsApp sharing and ceremony-level RSVPs.
- **InviteIndia** — https://www.inviteindia.com/ — relevant Indian invitation reference; its page did not load during the initial review.

Use this context to make Invitely's proposition clear: elegant invitation pages, easy link sharing and a frictionless guest response experience. Do not imitate competitor visual identities or claim features without checking the codebase.

## 10. Acceptance checklist

Before finishing, verify all of the following:

- [ ] The existing project/framework is preserved.
- [ ] The page looks cohesive and distinctly Invitely, not like a generic SaaS template.
- [ ] The hero explains the product immediately and contains a convincing invitation preview.
- [ ] Occasion/template cards visually communicate the range of events.
- [ ] The host and guest experiences are easy to distinguish.
- [ ] Every visible navigation item and CTA has a working destination/action.
- [ ] No fake testimonials, metrics, customer logos or unsupported product promises appear.
- [ ] The page is responsive at the target widths and has no horizontal overflow.
- [ ] Keyboard focus, accordion/tabs and mobile navigation work.
- [ ] Reduced-motion preferences are respected.
- [ ] Images/assets are local, existing or purpose-built; no broken remote assets.
- [ ] Page metadata is present and accurate.
- [ ] Run the project's available lint/typecheck/build commands and fix errors caused by the implementation.

## 11. Final response from Codex

When complete, report:

1. Which files were created or changed.
2. Which sections and interactions were implemented.
3. Which CTAs point to real routes and which use on-page anchors because the relevant product flow is not yet implemented.
4. Which proposed features were omitted or marked as coming soon because they were not supported by the current codebase.
5. Which checks/build commands were run and whether they passed.

**Success looks like:** a warm, elegant, mobile-first landing page that makes a visitor think “I want my invitation to look like that,” while making the host-to-guest link-and-RSVP workflow obvious within a few seconds.
