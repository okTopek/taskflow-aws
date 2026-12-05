import { useEffect, useState } from 'react'
import { createTask, deleteTask, getTasks, updateTask } from './api.js'
import './DataList.css'

const STATUS_LABELS = {
  todo: 'Do zrobienia',
  in_progress: 'W toku',
  done: 'Zrobione',
}

const PRIORITY_LABELS = {
  low: 'Niski',
  medium: 'Średni',
  high: 'Wysoki',
}

const MAX_TITLE_LENGTH = 100

const EMPTY_FORM = { title: '', status: 'todo', priority: 'medium', dueDate: '' }

const validate = (values) => {
  const errors = {}
  if (!values.title.trim()) {
    errors.title = 'Tytuł jest wymagany'
  } else if (values.title.trim().length > MAX_TITLE_LENGTH) {
    errors.title = `Tytuł może mieć maksymalnie ${MAX_TITLE_LENGTH} znaków`
  }
  if (!values.dueDate) {
    errors.dueDate = 'Termin jest wymagany'
  } else if (Number.isNaN(Date.parse(values.dueDate))) {
    errors.dueDate = 'Termin musi być poprawną datą'
  }
  return errors
}

function DataList() {
  const [tasks, setTasks] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  useEffect(() => {
    getTasks()
      .then(setTasks)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const retryLoad = async () => {
    setError(null)
    setLoading(true)
    try {
      setTasks(await getTasks())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const runAction = async (action, successMessage) => {
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      await action()
      setTasks(await getTasks())
      setSuccess(successMessage)
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setSubmitting(false)
    }
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm({ ...form, [name]: value })
    setFieldErrors({ ...fieldErrors, [name]: undefined })
  }

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setFieldErrors({})
    setEditingId(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const errors = validate(form)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return
    const ok = await runAction(
      () => (editingId ? updateTask(editingId, form) : createTask(form)),
      editingId ? 'Zadanie zostało zaktualizowane' : 'Zadanie zostało dodane',
    )
    if (ok) resetForm()
  }

  const handleEdit = (task) => {
    setEditingId(task.id)
    setForm({
      title: task.title,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
    })
  }

  const handleDelete = (id) => runAction(() => deleteTask(id), 'Zadanie zostało usunięte')

  return (
    <section className="data-list">
      <h1>Lista zadań v1.0.0-LIVE-DEMO</h1>

      <form className="task-form" onSubmit={handleSubmit} noValidate>
        <div className="field field-title">
          <input
            name="title"
            data-testid="task-title"
            placeholder="Tytuł"
            value={form.title}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.title)}
          />
          {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
        </div>
        <select name="status" value={form.status} onChange={handleChange}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select name="priority" value={form.priority} onChange={handleChange}>
          {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <div className="field">
          <input
            name="dueDate"
            data-testid="task-due-date"
            type="date"
            value={form.dueDate}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.dueDate)}
          />
          {fieldErrors.dueDate && <span className="field-error">{fieldErrors.dueDate}</span>}
        </div>
        <button type="submit" data-testid="task-submit" disabled={submitting}>
          {submitting ? 'Zapisywanie…' : editingId ? 'Zapisz zmiany' : 'Dodaj zadanie'}
        </button>
        {editingId && (
          <button type="button" onClick={resetForm} disabled={submitting}>Anuluj</button>
        )}
      </form>

      {error && <p className="message message-error" role="alert">{error}</p>}
      {error && !loading && tasks.length === 0 && (
        <button type="button" className="retry-button" onClick={retryLoad}>
          Spróbuj ponownie
        </button>
      )}
      {success && <p className="message message-success" role="status">{success}</p>}

      {loading ? (
        <p className="message">Ładowanie zadań…</p>
      ) : tasks.length === 0 ? (
        !error && <p>Brak zadań.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Tytuł</th>
              <th>Status</th>
              <th>Priorytet</th>
              <th>Termin</th>
              <th>Akcje</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id} data-testid="task-row">
                <td>{task.title}</td>
                <td>
                  <span className={`badge badge-${task.status}`}>
                    {STATUS_LABELS[task.status]}
                  </span>
                </td>
                <td>{PRIORITY_LABELS[task.priority]}</td>
                <td>{task.dueDate}</td>
                <td>
                  <div className="actions">
                    <button onClick={() => handleEdit(task)} disabled={submitting}>Edytuj</button>
                    <button onClick={() => handleDelete(task.id)} disabled={submitting}>Usuń</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

export default DataList
