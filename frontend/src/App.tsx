import { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import './index.css'

type Book = { id: number; title: string; authorName: string; genreName: string }
type Comment = { id: number; text: string }

const TOKEN_COOKIE = 'jwt_token'

export default function App() {
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authed, setAuthed] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')

  const [showModal, setShowModal] = useState(false)
  const [editBook, setEditBook] = useState<Book | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formAuthorId, setFormAuthorId] = useState('')
  const [formGenreId, setFormGenreId] = useState('')

  const [showComments, setShowComments] = useState(false)
  const [commentsBookId, setCommentsBookId] = useState<number | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')

  function getAuthHeaders() {
    const token = Cookies.get(TOKEN_COOKIE)
    return token ? { 'Authorization': `Bearer ${token}` } : {}
  }

  async function loadBooks() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/books', {
        headers: getAuthHeaders()
      })
      if (res.status === 401) {
        setAuthed(false)
        setBooks([])
        return
      }
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      setBooks(data)
      setAuthed(true)
    } catch (e: any) {
      setError(e.message || 'Error')
    } finally {
      setLoading(false)
    }
  }

  async function login(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.message || 'Login failed')
      }

      const data = await res.json()
      if (data.token) {
        Cookies.set(TOKEN_COOKIE, data.token, { expires: 1 })
      }

      setAuthed(true)
      await loadBooks()
    } catch (e: any) {
      setError(e.message || 'Ошибка входа')
    } finally {
      setLoading(false)
    }
  }

  async function register(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.message || 'Registration failed')
      }

      const data = await res.json()
      if (data.token) {
        Cookies.set(TOKEN_COOKIE, data.token, { expires: 1 })
      }

      setAuthed(true)
      await loadBooks()
    } catch (e: any) {
      setError(e.message || 'Ошибка регистрации')
    } finally {
      setLoading(false)
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: getAuthHeaders()
    })
    Cookies.remove(TOKEN_COOKIE)
    setAuthed(false)
    setBooks([])
  }

  function openAddModal() {
    setEditBook(null)
    setFormTitle('')
    setFormAuthorId('')
    setFormGenreId('')
    setShowModal(true)
  }

  function openEditModal(book: Book) {
    setEditBook(book)
    setFormTitle(book.title)
    setFormAuthorId('')
    setFormGenreId('')
    setShowModal(true)
  }

  async function saveBook(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const payload = {
        title: formTitle,
        authorId: Number(formAuthorId),
        genreId: Number(formGenreId)
      }
      if (editBook) {
        await fetch(`/api/books/${editBook.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders()
          },
          body: JSON.stringify(payload)
        })
      } else {
        await fetch('/api/books', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders()
          },
          body: JSON.stringify(payload)
        })
      }
      setShowModal(false)
      await loadBooks()
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  async function deleteBook(id: number) {
    if (!confirm('Удалить книгу?')) return
    await fetch(`/api/books/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    await loadBooks()
  }

  async function openComments(bookId: number) {
    setCommentsBookId(bookId)
    setShowComments(true)
    const res = await fetch(`/api/books/${bookId}/comments`, {
      headers: getAuthHeaders()
    })
    if (res.ok) setComments(await res.json())
  }

  async function addComment(e: React.FormEvent) {
    e.preventDefault()
    if (!commentsBookId || !newComment.trim()) return
    await fetch(`/api/books/${commentsBookId}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({ text: newComment })
    })
    setNewComment('')
    await openComments(commentsBookId)
  }

  async function deleteComment(id: number) {
    await fetch(`/api/comments/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    })
    if (commentsBookId) await openComments(commentsBookId)
  }

  useEffect(() => {
    checkAuth()
  }, [])

  async function checkAuth() {
    const token = Cookies.get(TOKEN_COOKIE)
    if (!token) {
      setAuthed(false)
      return
    }

    try {
      const res = await fetch('/api/auth/me', {
        headers: getAuthHeaders()
      })
      if (res.ok) {
        setAuthed(true)
        await loadBooks()
      } else {
        Cookies.remove(TOKEN_COOKIE)
        setAuthed(false)
      }
    } catch {
      Cookies.remove(TOKEN_COOKIE)
      setAuthed(false)
    }
  }

  if (!authed) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h2>📚 Library Manager</h2>
          {error && <div className="error-message">{error}</div>}
          <div className="auth-tabs">
            <button className={`auth-tab ${mode === 'login' ? 'active' : ''}`} onClick={() => setMode('login')}>
              Вход
            </button>
            <button className={`auth-tab ${mode === 'register' ? 'active' : ''}`} onClick={() => setMode('register')}>
              Регистрация
            </button>
          </div>
          <form onSubmit={mode === 'login' ? login : register}>
            <div className="form-group">
              <label>Логин</label>
              <input
                className="form-input"
                placeholder="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Пароль</label>
              <input
                className="form-input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} type="submit" disabled={loading}>
              {loading ? <span className="loading-spinner" /> : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="app-container">
      <header className="header">
        <h1>📚 Library Manager</h1>
        <div className="header-actions">
          <button className="btn btn-secondary" onClick={loadBooks} disabled={loading}>
            {loading ? <span className="loading-spinner" /> : 'Обновить'}
          </button>
          <button className="btn btn-secondary" onClick={logout}>
            Выйти
          </button>
        </div>
      </header>

      {error && <div className="error-message">{error}</div>}

      <div className="stats-bar">
        <div className="stat-item">
          Всего книг: <span className="stat-value">{books.length}</span>
        </div>
      </div>

      <div className="section-header">
        <h2 className="section-title">Книги</h2>
        <button className="btn btn-primary" onClick={openAddModal}>
          + Добавить книгу
        </button>
      </div>

      {books.length === 0 ? (
        <div className="empty-state">
          <h3>Нет книг</h3>
          <p>Добавьте первую книгу, нажав кнопку выше</p>
        </div>
      ) : (
        <div className="books-grid">
          {books.map((book) => (
            <div key={book.id} className="book-card">
              <div className="book-title">{book.title}</div>
              <div className="book-meta">
                <span>👤 {book.authorName || `Author #${book.id}`}</span>
                <span>📖 {book.genreName || 'Genre'}</span>
              </div>
              <div className="book-actions">
                <button className="btn btn-secondary" onClick={() => openComments(book.id)}>
                  💬 Комментарии
                </button>
                <button className="btn btn-secondary" onClick={() => openEditModal(book)}>
                  ✏️
                </button>
                <button className="btn btn-danger" onClick={() => deleteBook(book.id)}>
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editBook ? 'Редактировать книгу' : 'Новая книга'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>
                ×
              </button>
            </div>
            <form onSubmit={saveBook}>
              <div className="form-group">
                <label>Название</label>
                <input
                  className="form-input"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>ID Автора</label>
                <input
                  className="form-input"
                  type="number"
                  value={formAuthorId}
                  onChange={(e) => setFormAuthorId(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>ID Жанра</label>
                <input
                  className="form-input"
                  type="number"
                  value={formGenreId}
                  onChange={(e) => setFormGenreId(e.target.value)}
                  required
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Отмена
                </button>
                <button type="submit" className="btn btn-primary">
                  Сохранить
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showComments && (
        <div className="modal-overlay" onClick={() => setShowComments(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Комментарии</h3>
              <button className="modal-close" onClick={() => setShowComments(false)}>
                ×
              </button>
            </div>
            <div className="comments-list">
              {comments.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center' }}>Нет комментариев</p>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="comment-item">
                    <span className="comment-text">{c.text}</span>
                    <button className="comment-delete" onClick={() => deleteComment(c.id)}>
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>
            <form className="add-comment-form" onSubmit={addComment}>
              <input
                className="form-input"
                placeholder="Добавить комментарий..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                Добавить
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
