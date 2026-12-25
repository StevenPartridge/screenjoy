# Framework integration

These examples assume an installed package and a bundler. The root entry
registers the element. `/element` exports its class and registration function
without automatic registration. Keep browser registration in client code.

## Canvas scenes without third-party dependencies

Starliner, Code Rain, Brick Maze and Atlas Quest draw their own artwork in Canvas 2D.
Each uses only `@screenjoy/runtime`. To serve a single local script, bundle
one package entry with its matching runtime from the same checkout. Keep the
MIT notice with the bundle. These examples show independent options.

| Client import | Example element |
| --- | --- |
| `import '@screenjoy/starliner'` | `<star-liner seed="2026" mode="cruise" speed="0.6"></star-liner>` |
| `import '@screenjoy/code-rain'` | `<code-rain seed="10101" density="0.8" speed="0.5"></code-rain>` |
| `import '@screenjoy/brick-maze'` | `<brick-maze seed="1995" speed="0.4"></brick-maze>` |
| `import '@screenjoy/night-train-poker'` | `<night-train-poker seed="1944" style="display:block;height:600px"></night-train-poker>` |
| `import '@screenjoy/atlas-quest'` | `<atlas-quest seed="1996" speed="1"></atlas-quest>` |

Use matching 0.3.0 packages. Before publication, run `npm ci` and
`npm run build:packages` in the workspace root. Atlas Quest needs
room for the question and answer buttons. Start with
`width: 100%` and `height: 480px` on the element.

Set the element's width and height in CSS, for example `width: 100%` and
`height: 360px`. Leave `keepalive` and `motion` unset for automatic visibility
and reduced-motion handling. Use `pause()` and `play()` for a host control.
Removing the element disconnects observers and stops animation.

## React 19

```tsx
'use client';
import { useEffect } from 'react';
import type { StarlinerElement } from '@screenjoy/starliner/element';
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'star-liner': DetailedHTMLProps<HTMLAttributes<StarlinerElement>, StarlinerElement>
        & { seed?: string; mode?: 'cruise' | 'ftl' };
    }
  }
}
export function Scene() {
  useEffect(() => { void import('@screenjoy/starliner'); }, []);
  return <star-liner seed="2026" mode="cruise" style={{ width: '100%', height: 360 }} />;
}
```

Use DOM event listeners for custom events when your framework/version does not
support custom-element events directly. Check the package README for event names
and payloads. In Next or another SSR host, the custom element markup can render
on the server, but load and register its class in the browser.

## Vue 3

Configure Vue's compiler to recognize only the tags you use:

```js
// vite.config.js
import vue from '@vitejs/plugin-vue';
export default {
  plugins: [vue({ template: { compilerOptions: {
    isCustomElement: tag => tag === 'star-liner',
  } } })],
};
```

```vue
<script setup>
import { onMounted } from 'vue';
onMounted(() => { void import('@screenjoy/starliner'); });
</script>
<template>
  <star-liner seed="2026" mode="cruise" style="width: 100%; height: 360px;" />
</template>
```

Style the host's dimensions from the parent. Shadow DOM keeps scene styles
inside the element. Avoid importing all Screenjoys into a page that uses only
one. Preserve a static heading or caption so a decorative scene does not carry
information that disappears when animation or WebGL is unavailable.
