// Builds the back office islands: each entry of src/islands is a React screen
// mounted into a server-rendered (Handlebars) page. The output is served from
// /abecms/ui/ with stable names, so the views can point at it directly.
import path from 'path'
import fs from 'fs'
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const root = import.meta.dirname
const islands = path.join(root, 'src/islands')
const input = Object.fromEntries(
  fs
    .readdirSync(islands, {withFileTypes: true})
    .filter((entry) => entry.isDirectory())
    .map((entry) => [entry.name, path.join(islands, entry.name, 'main.tsx')]),
)

export default defineConfig({
  root,
  base: '/abecms/ui/',
  plugins: [react(), tailwindcss()],
  resolve: {alias: {'@': path.join(root, 'src')}},
  build: {
    outDir: path.join(root, '../public/abecms/ui'),
    emptyOutDir: true,
    target: 'es2022',
    rolldownOptions: {
      input,
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
})
