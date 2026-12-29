# Adding Custom Themes to MemoryBox

MemoryBox **auto-discovers** every `.ts` file inside `frontend/src/themes/presets/`.

You do **not** need to register your theme anywhere else or touch the Go backend — the backend accepts any lowercase slug matching `^[a-z0-9][a-z0-9_-]{0,63}$`.

## Quick Steps

1. Create a new file in `frontend/src/themes/presets/`, for example:
   ```
   frontend/src/themes/presets/my-sunset.ts
   ```

2. Export a `ThemeDefinition` as the default export:
   ```ts
   import type { ThemeDefinition } from '../types';

   const mySunset: ThemeDefinition = {
     id: 'my-sunset',            // Unique ID saved in Postgres
     name: 'My Sunset',          // Display name in /settings
     description: 'Warm twilight hues for evening photo browsing.',
     mode: 'dark',               // 'light' | 'dark'
     category: 'custom',         // 'classic' | 'creative' | 'custom'
     author: 'your-name',        // Optional
     order: 100,                 // Optional sort order (lower = earlier)
     tokens: {
       bg: '#16111c',
       surface: '#21192a',
       surfaceSubtle: '#2c2238',
       surfaceHover: '#392c47',
       border: '#3a2d47',
       borderStrong: '#524064',
       text: '#f8eef7',
       textMuted: '#cbb4ca',
       textSubtle: '#957b94',
       accent: '#ff8a65',
       accentHover: '#ffab91',
       accentSoft: 'rgba(255, 138, 101, 0.16)',
       accentText: '#1a0d08',
       danger: '#ff6b6b',
       dangerHover: '#ff8787',
       dangerSoft: 'rgba(255, 107, 107, 0.16)',
       success: '#69db7c',
       successSoft: 'rgba(105, 219, 124, 0.16)',
       warning: '#ffd43b',
       warningSoft: 'rgba(255, 212, 59, 0.16)',
       headerBg: 'rgba(22, 17, 28, 0.86)',
       brandGradient: 'linear-gradient(135deg, #ff8a65, #ab47bc)',
       shadowSm: '0 1px 2px rgba(0, 0, 0, 0.3)',
       shadowMd: '0 12px 32px rgba(0, 0, 0, 0.45)',
     },
   };

   export default mySunset;
   ```

3. Rebuild the frontend (`npm run build` or `docker compose up -d --build`) and pick your theme on **`/settings`**.

## Tips

- Ensure good contrast between `text` / `bg`, `text` / `surface`, and `accentText` / `accent`.
- Use `accentSoft`, `dangerSoft`, `successSoft`, and `warningSoft` as translucent tints on dark themes so they blend naturally with surfaces.
- Keep `category: 'custom'` so contributors' themes stand out cleanly alongside built-ins.
