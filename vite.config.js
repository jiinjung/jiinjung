import { defineConfig } from 'vite'
import fs from 'fs'
import path from 'path'

const rawOnnx = new Set([
    '/playground/apps/lunar-mineral-mapper/ort.wasm.min.js',
    '/playground/apps/lunar-mineral-mapper/ort-wasm-simd-threaded.mjs',
    '/playground/apps/lunar-mineral-mapper/ort-wasm-simd-threaded.wasm',
])

const isCodeSandbox = 'SANDBOX_URL' in process.env || 'CODESANDBOX_HOST' in process.env

export default {
    plugins: [{
        name: 'lunar-mapper-raw-onnx',
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                const url = req.url?.split('?')[0]
                if (!url || !rawOnnx.has(url)) return next()
                const file = path.join(server.config.root, url)
                if (!fs.existsSync(file)) return next()
                res.setHeader('Content-Type', url.endsWith('.wasm') ? 'application/wasm' : 'text/javascript')
                fs.createReadStream(file).pipe(res)
            })
        }
    }, {
        name: 'copy-lunar-mapper',
        closeBundle() {
            const from = path.resolve('src/playground/apps/lunar-mineral-mapper')
            const to = path.resolve('dist/playground/apps/lunar-mineral-mapper')
            fs.cpSync(from, to, { recursive: true })
        }
    }],
    root: 'src/',
    publicDir: '../static/',
    base: './',
    server:
    {
        host: true,
        open: !isCodeSandbox, // Open if it's not a CodeSandbox
        proxy: {
            '/magic': {
                target: 'https://api.earthref.org',
                changeOrigin: true,
                rewrite: (path) => path.replace(/^\/magic/, '')
            }
        }
    },
    build:
    {
        outDir: '../dist',
        emptyOutDir: true,
        sourcemap: true,
        rollupOptions: {
            input: {
              main: '/index.html',
              playground: '/playground/playground.html',
              apollogame: '/playground/apps/apollogame.html',
              aresian: '/playground/apps/aresian.html',
              dakku: '/playground/apps/dakku.html',
              eve: '/playground/apps/eve.html',
              internalstructure: '/playground/apps/internalstructure.html',
              microscopy: '/playground/apps/microscopy.html',
              rabbitGo: '/playground/apps/rabbitGo.html',
              sphericalHarmonics: '/playground/apps/sphericalHarmonics.html',
              zjiderveldPlot: '/playground/apps/zjiderveldPlot.html',
            }
        }
    },
    assetsInclude: '**/*.glb'
}
