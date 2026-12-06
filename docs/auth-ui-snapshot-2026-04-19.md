# Auth UI Snapshot

Date: 2026-04-19

## Scope

This snapshot records the current state of the authentication UI for the DigitalCloset frontend.

Covered screens:

- Login screen
- Register screen
- Auth language selector

## Current Layout Direction

The authentication pages currently use a centered card layout on a light warm-gray page background.

Structure order:

1. Top-right language selector
2. Brand block
3. Subtitle / prompt
4. Primary auth mode switch
5. Secondary switch where applicable
6. Form fields
7. Primary submit button
8. Footer link

## Current UI Characteristics

### Card

- White card
- Light border
- Light shadow
- Rounded corners
- Wider than the earlier mobile-narrow version
- Current max width: about `560px`

### Language Selector

- Small dropdown trigger in the top-right corner of the auth card
- Uses globe icon + current language label + chevron
- Dropdown panel opens right-aligned
- Trigger label changes with the current UI language
- Dropdown option labels also change with the current UI language

Examples:

- When UI language is `ja`: `日本語 / 英語 / 中国語 / タイ語`
- When UI language is `zh`: `中文 / 英文 / 日文 / 泰文`
- When UI language is `en`: `Chinese / English / Japanese / Thai`
- When UI language is `th`: Thai-language labels are shown

### Login Screen

- Brand title: `Closet+`
- Subtitle and prompt centered
- Primary switch:
  - Password login
  - Code login
- Secondary switch in code login mode:
  - Email login
  - Phone login
- Email / password inputs in password mode
- Target input + send code button + verification code input in code mode
- Single primary submit button
- Footer link to register

### Register Screen

- Shares the same card and top area style as login
- Secondary switch:
  - Email register
  - Phone register
- Target input + send code button
- Verification code input
- Password input
- Single primary submit button
- Footer link to login

## Functional State Kept Intact

The current UI snapshot keeps existing behavior unchanged:

- Existing login API flow remains unchanged
- Existing register API flow remains unchanged
- Existing verification-code flow remains unchanged
- Existing event handlers remain unchanged
- Existing auth redirects remain unchanged
- Existing i18n switching remains unchanged
- Existing localStorage persistence remains unchanged
- Login and register pages still share the same language state

## Files Involved In The Current Auth UI

- `frontend/src/app/components/auth/AuthLanguageSelector.tsx`
- `frontend/src/app/components/screens/LoginScreen.tsx`
- `frontend/src/app/components/screens/RegisterScreen.tsx`
- `frontend/src/app/components/screens/AuthLanguageSelector.test.tsx`

## Known Visual Concerns Still Relevant

This snapshot reflects the current working state, not a final design approval.

Open visual concerns discussed in the thread:

- The authentication page still needs continued refinement toward a more mature product look
- Language selector should stay low-emphasis and must not look like a navigation bar
- Primary and secondary switches should remain visually distinct in hierarchy
- Input / send-code / primary-action sizing must stay consistent
- Layout should continue to balance desktop readability and mobile usability

## Validation Status At Snapshot Time

- `npm run test -- AuthLanguageSelector.test.tsx` passed
- `npm run test` passed earlier in this UI iteration
- `npm run lint` passed with existing repo warnings only
