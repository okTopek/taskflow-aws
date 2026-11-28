import cors from 'cors'
import express from 'express'
import tasksRouter from './routes/tasks.js'

const app = express()

app.use((req, res, next) => {
  const start = Date.now()
  res.on('finish', () => {
    console.log(
      JSON.stringify({
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - start,
      }),
    )
  })
  next()
})

app.use(cors())
app.use(express.json())

app.get(['/health', '/api/health'], (req, res) => {
  res.json({
    status: 'UP',
    uptimeSeconds: Math.round(process.uptime()),
    storage: 'in-memory',
  })
})

app.use('/api/tasks', tasksRouter)

app.use((req, res) => {
  res.status(404).json({ error: 'Nie znaleziono zasobu' })
})

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Nieprawidłowy JSON w treści żądania' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Treść żądania jest zbyt duża' })
  }
  console.error(err)
  res.status(500).json({ error: 'Wewnętrzny błąd serwera' })
})

export default app
