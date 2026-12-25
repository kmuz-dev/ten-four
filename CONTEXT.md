# Ten-Four Brand Identity

This context defines the approved language and decision boundaries for Ten-Four's visual identity.

## Language

**Ten-Four**:
The product display name, from the radio reply "10-4", meaning "message received."
The repo, bundle identifier (`com.kuda.handy`), binary, and code identifiers keep the old "handy" name on purpose.
_Avoid_: Handy, TenFour

**Reel zero**:
The approved logo: a cassette player in graphite and metal, seen face on.
The zero of `10.4` behind its window is a tape reel, and its record key is Tally orange.
_Avoid_: Walkman (another company's trademark), recorder, keycap, microphone

**App icon**:
The full-color picture of **Reel zero** that each platform shows for the app.
_Avoid_: A painted shadow, a flat redraw, or a three-quarter view

**Small drawing**:
The version of **Reel zero** that the macOS and Windows icon files use at 24 px and below, with only the reel and the record key.
_Avoid_: Shrinking the full drawing until the number blurs

**Menu bar mark**:
The one-color pocket recorder in the menu bar: a body, a display, a short antenna and three controls.
_Avoid_: Using it as the logo

**Name wordmark**:
The custom uppercase `TEN-FOUR` lettering selected from the secondary lockup.
It is the default wordmark beside the icon in compact application chrome.
_Avoid_: A system-font rendering of "Ten-Four"

**Numeric wordmark**:
The custom `10.4` lettering selected from the monochrome mark.
Its period is always Tally orange, including idle brand applications.
It is the preferred display wordmark for onboarding and larger identity moments.
_Avoid_: `10-4`, `104`, or a monochrome period

**Tally punctuation**:
Tally orange is permanently allowed for the period in the **Numeric wordmark** and for the record control in the full-color **App icon**.
Outside locked identity artwork, Tally remains reserved for active recording state.

## Relationships

- **Reel zero** identifies the product without either wordmark.
- The **App icon** uses the full drawing of **Reel zero** where the number can be read, and the **Small drawing** below that.
- The **Name wordmark** pairs with the icon in the settings sidebar and other compact horizontal lockups.
- The **Numeric wordmark** pairs with the icon in onboarding and larger brand moments.
- The **Menu bar mark** has a different shape for idle, recording and transcribing, so its state is readable without color.
- The color tray icon on Linux is the **Small drawing**, and its lit window shows the state.
- The orange period remains part of the **Numeric wordmark** in light, dark, and idle contexts.

## Approved source

- Logo model and masters: `scripts/app-icon`
- Decision record: the Decisions Log in `DESIGN.md`, 2026-12-24
- Wordmarks: `design/ten-four-logo-exploration/direction-approved.md` at tag `v0.9.7`, drawn in `src/components/icons/HandyMark.tsx`
- Platform generator: `scripts/gen_brand_assets.py`

## Example dialogue

> **Designer:** "Which wordmark belongs in the sidebar?"
> **Domain expert:** "Use the `TEN-FOUR` name wordmark there. Reserve the wider `10.4` wordmark for onboarding and larger identity moments."

## Flagged ambiguity

"Logo" previously referred to the mark, app icon, and both wordmarks.
These are four related assets with distinct jobs and should be named precisely.
