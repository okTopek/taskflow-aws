const STATUSES = ['todo', 'in_progress', 'done']
const PRIORITIES = ['low', 'medium', 'high']
const MAX_TITLE_LENGTH = 100

function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

const rules = {
  title: {
    isValid: (value) =>
      typeof value === 'string' && value.trim() !== '' && value.trim().length <= MAX_TITLE_LENGTH,
    message: `Pole title musi być niepustym tekstem do ${MAX_TITLE_LENGTH} znaków`,
  },
  status: {
    isValid: (value) => STATUSES.includes(value),
    message: `Pole status musi mieć jedną z wartości: ${STATUSES.join(', ')}`,
  },
  priority: {
    isValid: (value) => PRIORITIES.includes(value),
    message: `Pole priority musi mieć jedną z wartości: ${PRIORITIES.join(', ')}`,
  },
  dueDate: {
    isValid: isRealDate,
    message: 'Pole dueDate musi być istniejącą datą w formacie RRRR-MM-DD',
  },
}

export function parseTask(body, { partial = false } = {}) {
  const input = body ?? {}
  const errors = []
  const data = {}

  for (const [field, { isValid, message }] of Object.entries(rules)) {
    const value = input[field]
    if (value === undefined) {
      if (!partial) errors.push(`Pole ${field} jest wymagane`)
      continue
    }
    if (!isValid(value)) {
      errors.push(message)
      continue
    }
    data[field] = field === 'title' ? value.trim() : value
  }

  return { errors, data }
}
