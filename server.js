import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const distDir = path.join(__dirname, 'frontend', 'dist')

app.disable('x-powered-by')

app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' })
})

app.use(
  express.static(distDir, {
    index: 'index.html',
    maxAge: '1h',
  }),
)

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'))
})

const port = Number.parseInt(process.env.PORT || '8080', 10)
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1'

app.listen(port, host, () => {
  console.log(`Server listening on http://localhost:${port}`)
})
