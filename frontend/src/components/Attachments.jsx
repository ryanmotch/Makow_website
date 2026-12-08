import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import styles from './Attachments.module.css'

// Must match the limits in backend/app.js.
export const MAX_ATTACHMENTS = 5
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024

export function formatBytes(n) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

// File picker for a new message: add several files, see their sizes, remove any.
export function AttachmentPicker({ files, onChange, disabled }) {
  const [err, setErr] = useState('')
  const total = files.reduce((n, f) => n + f.size, 0)

  const add = e => {
    const picked = Array.from(e.target.files || [])
    e.target.value = '' // so the same file can be picked again after removing it
    const next = [...files]
    for (const f of picked) {
      if (!next.some(x => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified)) next.push(f)
    }
    if (next.length > MAX_ATTACHMENTS) return setErr(`You can attach at most ${MAX_ATTACHMENTS} files.`)
    if (next.reduce((n, f) => n + f.size, 0) > MAX_ATTACHMENT_BYTES) {
      return setErr(`Attachments can be at most ${formatBytes(MAX_ATTACHMENT_BYTES)} in total.`)
    }
    setErr('')
    onChange(next)
  }

  const remove = i => { setErr(''); onChange(files.filter((_, j) => j !== i)) }

  return (
    <div>
      {files.length > 0 && (
        <ul className={styles.fileList}>
          {files.map((f, i) => (
            <li key={`${f.name}-${f.size}-${f.lastModified}`} className={styles.fileRow}>
              <span className={styles.fileName}>📎 {f.name}</span>
              <span className={styles.fileSize}>{formatBytes(f.size)}</span>
              <button type="button" className={styles.removeBtn} onClick={() => remove(i)} disabled={disabled} aria-label={`Remove ${f.name}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      {files.length < MAX_ATTACHMENTS && (
        <label className={`btn btn-ghost btn-sm ${styles.addBtn}`}>
          {files.length ? '+ Add more files' : '+ Attach files'}
          <input type="file" multiple onChange={add} disabled={disabled} hidden />
        </label>
      )}
      <div className={styles.hint}>
        {files.length > 0 && `${formatBytes(total)} of ${formatBytes(MAX_ATTACHMENT_BYTES)} · `}
        Up to {MAX_ATTACHMENTS} files, {formatBytes(MAX_ATTACHMENT_BYTES)} total
      </div>
      {err && <div className={styles.error}>{err}</div>}
    </div>
  )
}

// Download buttons for the files on a received or sent message.
// `compact` drops the heading and spacing, for use inside a table cell.
export function AttachmentLinks({ attachments, compact = false }) {
  const { apiDownload } = useAuth()
  const [busy, setBusy] = useState(null)
  const [err, setErr] = useState('')

  if (!attachments?.length) return null

  const download = async a => {
    setBusy(a.id); setErr('')
    try { await apiDownload(`/messages/attachments/${a.id}`, a.file_name) }
    catch (ex) { setErr(ex.message) }
    finally { setBusy(null) }
  }

  return (
    <div className={compact ? undefined : styles.links}>
      {!compact && <div className={styles.linksTitle}>Attachments ({attachments.length})</div>}
      <div className={styles.linkRow}>
        {attachments.map(a => (
          <button key={a.id} type="button" className={styles.attachBtn} onClick={() => download(a)} disabled={busy === a.id}>
            📎 {a.file_name} <span className={styles.fileSize}>{busy === a.id ? 'Downloading…' : formatBytes(a.size)}</span>
          </button>
        ))}
      </div>
      {err && <div className={styles.error}>{err}</div>}
    </div>
  )
}
