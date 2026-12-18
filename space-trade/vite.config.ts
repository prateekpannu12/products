import { defineConfig } from 'vite'

// Fail closed. Only an explicit full build includes the outer systems.
export default defineConfig(({ mode, command }) => {
  const demo = mode !== 'full'
  return {
    assetsInclude: ['**/*.glb'],
    base: demo && command === 'serve' ? '/products/space-trade/' : './',
    // GitHub mounts under /products, the redirected Pages site at root.
    // Keep the preview base and resolve production files beside the document.
    define: { DEMO: JSON.stringify(demo) },
    build: {
      outDir: demo ? 'build/demo' : 'build/full',
      target: 'es2022',
      assetsInlineLimit: demo ? 4096 : () => true,
      modulePreload: false,
      chunkSizeWarningLimit: 4096,
      rolldownOptions: { output: { codeSplitting: false } },
    },
  }
})
