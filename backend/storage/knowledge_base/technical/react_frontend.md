---
title: Frontend, React & Next.js Interview Guide
category: technical
topic: frontend-react-nextjs
source: intervai-kb
---

## React & Browser Fundamentals
- Rendering & Reconciliation: Virtual DOM diffing, stable `key` props (never index on reordered lists), controlled vs uncontrolled inputs, and avoiding unnecessary re-renders (`useMemo`, `useCallback`, lifting state properly).
- Hooks & Effects: Cleanup functions in `useEffect` (cancelling timers/subscriptions/fetch controllers), stale closures, and separating derived state from stored state.
- Web Performance & Security: Code splitting, debouncing/throttling, XSS prevention (avoiding raw HTML injection), CSRF/CORS fundamentals, and accessible semantic HTML/ARIA.

## Next.js App Router
- Server Components vs Client Components (`'use client'` boundary), hydration mismatches, SSR vs static prerendering, and client-side auth token guarding.
