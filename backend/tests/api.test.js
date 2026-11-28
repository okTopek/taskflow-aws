import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

let baseUrl
let server

before(async () => {
  if (process.env.LIVE_APP_URL) {
    baseUrl = process.env.LIVE_APP_URL.replace(/\/$/, '')
    return
  }
  const { default: app } = await import('../src/app.js')
  await new Promise((resolve) => {
    server = app.listen(0, resolve)
  })
  baseUrl = `http://localhost:${server.address().port}`
})

after(() => {
  server?.close()
})

async function request(method, path, body) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const contentType = response.headers.get('content-type') ?? ''
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  return { response, contentType, data }
}

const newTask = {
  title: 'Zadanie z testu API',
  status: 'todo',
  priority: 'low',
  dueDate: '2026-12-01',
}

describe('REST API /api', () => {
  it('GET /api/health zwraca 200 i status UP', async () => {
    const { response, contentType, data } = await request('GET', '/api/health')
    assert.equal(response.status, 200)
    assert.match(contentType, /application\/json/)
    assert.equal(data.status, 'UP')
  })

  it('GET /api/tasks zwraca 200 i listę zadań o poprawnej strukturze', async () => {
    const { response, contentType, data } = await request('GET', '/api/tasks')
    assert.equal(response.status, 200)
    assert.match(contentType, /application\/json/)
    assert.ok(Array.isArray(data))
    for (const task of data) {
      assert.equal(typeof task.id, 'number')
      assert.equal(typeof task.title, 'string')
      assert.equal(typeof task.status, 'string')
      assert.equal(typeof task.priority, 'string')
      assert.equal(typeof task.dueDate, 'string')
    }
  })

  it('POST /api/tasks zwraca 201 Created, a zadanie można odczytać, zmienić i usunąć', async () => {
    const created = await request('POST', '/api/tasks', newTask)
    assert.equal(created.response.status, 201)
    assert.match(created.contentType, /application\/json/)
    assert.equal(typeof created.data.id, 'number')
    assert.equal(created.data.title, newTask.title)

    const id = created.data.id
    try {
      const fetched = await request('GET', `/api/tasks/${id}`)
      assert.equal(fetched.response.status, 200)
      assert.deepEqual(fetched.data, created.data)

      const patched = await request('PATCH', `/api/tasks/${id}`, { status: 'done' })
      assert.equal(patched.response.status, 200)
      assert.equal(patched.data.status, 'done')
    } finally {
      const removed = await request('DELETE', `/api/tasks/${id}`)
      assert.equal(removed.response.status, 204)
    }

    const afterDelete = await request('GET', `/api/tasks/${id}`)
    assert.equal(afterDelete.response.status, 404)
  })

  it('POST /api/tasks z niepoprawnymi danymi zwraca 400 i listę błędów', async () => {
    const { response, contentType, data } = await request('POST', '/api/tasks', {
      title: '',
      status: 'zly',
    })
    assert.equal(response.status, 400)
    assert.match(contentType, /application\/json/)
    assert.ok(data.error)
    assert.ok(Array.isArray(data.details))
    assert.ok(data.details.length > 0)
  })

  it('POST /api/tasks z tytułem dłuższym niż 100 znaków zwraca 400', async () => {
    const { response, data } = await request('POST', '/api/tasks', {
      ...newTask,
      title: 'a'.repeat(101),
    })
    assert.equal(response.status, 400)
    assert.ok(data.details.some((message) => message.includes('title')))
  })

  it('POST /api/tasks z nieistniejącą datą (31 lutego) zwraca 400', async () => {
    const { response, data } = await request('POST', '/api/tasks', {
      ...newTask,
      dueDate: '2026-02-31',
    })
    assert.equal(response.status, 400)
    assert.ok(data.details.some((message) => message.includes('dueDate')))
  })

  it('GET /api/tasks/:id dla nieistniejącego zadania zwraca 404', async () => {
    const { response, contentType, data } = await request('GET', '/api/tasks/999999')
    assert.equal(response.status, 404)
    assert.match(contentType, /application\/json/)
    assert.ok(data.error)
  })

  it('POST /api/tasks ze zbyt dużą treścią (ponad 100 kB) zwraca 413', async () => {
    const response = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newTask, title: 'a'.repeat(200_000) }),
    })
    assert.equal(response.status, 413)
    const data = await response.json()
    assert.ok(data.error)
  })
})
