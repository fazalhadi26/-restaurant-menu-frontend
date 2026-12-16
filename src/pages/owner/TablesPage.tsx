import { useEffect, useState, type FormEvent } from 'react'
import { api, apiBlob } from '../../api'
import type { Restaurant, RestaurantTable } from '../../dashboard/types'
import { getTableLabel } from '../../dashboard/format'
import { Button, Dialog, Portal } from '@chakra-ui/react'
import { Icon } from '../../dashboard/ui'
import styles from './TablesPage.module.css'

function TableQrCard({ token, table, publicUrl, busy, onEdit, onDelete }: {
  token: string
  table: RestaurantTable
  publicUrl: string
  busy: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState('')
  const tableLabel = getTableLabel(table)
  const downloadFilename = `table-${tableLabel.replace(/[<>:"\/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim() || 'qr'}-qr.png`
  const tableMenuUrl = new URL(publicUrl, window.location.origin)
  tableMenuUrl.searchParams.set('table', table._id)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    apiBlob(`/restaurant/tables/${encodeURIComponent(table._id)}/qr`, token)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        if (active) setImageUrl(objectUrl)
        else URL.revokeObjectURL(objectUrl)
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load this table QR code.')
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [table._id, token])

  return <article className={styles.tableCard}>
    <div className={styles.tableCardHeader}>
      <div className={styles.tableNumber}><b>{tableLabel}</b></div>
      <a className={styles.tableUrlLink} href={tableMenuUrl.toString()} target="_blank" rel="noopener noreferrer" aria-label={`Open ${tableLabel} menu in a new tab`} title="Open table menu">
        <Icon name="external" size={16} />
      </a>
    </div>
    <div className={styles.tableCardTools}>
      <button type="button" className={styles.tableIconButton} aria-label={`Edit ${tableLabel}`} title="Edit table" disabled={busy} onClick={onEdit}>
        <Icon name="edit" size={15} />
      </button>
      <button type="button" className={`${styles.tableIconButton} ${styles.tableDeleteButton}`} aria-label={`Delete ${tableLabel}`} title="Delete table" disabled={busy} onClick={onDelete}>
        <Icon name="trash" size={15} />
      </button>
    </div>
    <div className={styles.qrPanel}>
      {!imageUrl && !error && <span className="spinner" aria-label="Loading QR code" />}
      {error && <p className="form-error" role="alert">{error}</p>}
      {imageUrl && <>
        <img src={imageUrl} alt={`QR code for ${tableLabel}`} />
        <a className="button button-dark button-small" href={imageUrl} download={downloadFilename}>Download QR <Icon name="arrow" size={14} /></a>
      </>}
    </div>
  </article>
}

export function TablesPage({ token, restaurant, publicUrl, refresh, flash }: {
  token: string
  restaurant: Restaurant
  publicUrl: string
  refresh: () => Promise<void>
  flash: (message: string) => void
}) {
  const [label, setLabel] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [tablePendingDelete, setTablePendingDelete] = useState<RestaurantTable | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tables = [...(restaurant.tables || [])].sort((a, b) => getTableLabel(a).localeCompare(getTableLabel(b), undefined, { numeric: true, sensitivity: 'base' }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const tableLabel = label.trim().replace(/\s+/g, ' ')
    setBusy(true)
    setError('')
    try {
      const path = editingId ? `/restaurant/tables/${encodeURIComponent(editingId)}` : '/restaurant/tables'
      await api(path, {
        method: editingId ? 'PATCH' : 'POST',
        token,
        body: { label: tableLabel },
      })
      await refresh()
      flash(editingId ? `${tableLabel} updated.` : `${tableLabel} created.`)
      setLabel('')
      setEditingId('')
      setEditorOpen(false)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save this table.')
    } finally {
      setBusy(false)
    }
  }

  const edit = (table: RestaurantTable) => {
    setEditingId(table._id)
    setLabel(getTableLabel(table))
    setError('')
    setEditorOpen(true)
  }

  const addTable = () => {
    setEditingId('')
    setLabel('')
    setError('')
    setEditorOpen(true)
  }

  const closeEditor = () => {
    if (busy) return
    setEditorOpen(false)
    setEditingId('')
    setLabel('')
    setError('')
  }

  const remove = async (table: RestaurantTable) => {
    setBusy(true)
    setError('')
    try {
      await api(`/restaurant/tables/${encodeURIComponent(table._id)}`, { method: 'DELETE', token })
      await refresh()
      if (editingId === table._id) {
        setEditingId('')
        setLabel('')
      }
      setTablePendingDelete(null)
      flash(`${getTableLabel(table)} deleted.`)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete this table.')
    } finally {
      setBusy(false)
    }
  }

  const closeDeleteModal = () => {
    if (busy) return
    setTablePendingDelete(null)
    setError('')
  }

  return <div className="page-wrap">
    <div className="page-heading"><span className="eyebrow">A PLACE FOR EVERY ORDER</span><h1>Tables & QR codes</h1><p>Create a QR code for each table. Guests scanning it will order for that table without choosing it themselves.</p></div>
    <section className={styles.tableSection}>
      <div className={styles.sectionHeading}>
        <div><span className="eyebrow">YOUR DINING ROOM</span><h2>Table QR codes</h2><p>Manage table links and printable scan-to-order codes.</p></div>
        <div className={styles.sectionTools}>
          <span className={styles.tableCount}>{tables.length} {tables.length === 1 ? 'table' : 'tables'}</span>
          <button type="button" className="button button-dark" onClick={addTable}><Icon name="plus" size={16} /> Add table</button>
        </div>
      </div>
      {tables.length === 0 ? <div className={`panel ${styles.empty}`}><Icon name="qr" size={24} /><h3>No tables yet</h3><p>Create a table to generate its own scan-to-order QR code.</p><button type="button" className="button button-dark" onClick={addTable}><Icon name="plus" size={15} /> Add your first table</button></div> : <div className={styles.tableGrid}>
        {tables.map((table) => <div className={styles.tableItem} key={table._id}>
          <TableQrCard
            token={token}
            table={table}
            publicUrl={publicUrl}
            busy={busy}
            onEdit={() => edit(table)}
            onDelete={() => { setError(''); setTablePendingDelete(table) }}
          />
        </div>)}
      </div>}
    </section>
    <p className={styles.tip}><Icon name="leaf" size={15} /> The main QR code on the QR code page remains your general menu link. Guests using that link can choose a table during dine-in checkout.</p>
    {editorOpen && <Dialog.Root open onOpenChange={({ open }) => { if (!open) closeEditor() }} placement="center" size="md">
      <Portal>
        <Dialog.Backdrop className={styles.editorDialogBackdrop} />
        <Dialog.Positioner className={styles.editorDialogPositioner}>
          <Dialog.Content className={styles.editorDialog}>
            <Dialog.Header className={styles.editorDialogHeader}>
              <span className={styles.editorDialogMark}><Icon name={editingId ? 'edit' : 'plus'} size={19} /></span>
              <div className={styles.editorDialogHeading}>
                <Dialog.Title>{editingId ? 'Edit table' : 'Add a table'}</Dialog.Title>
                <Dialog.Description>Give this table a clear label. Its QR code will link directly to the menu.</Dialog.Description>
              </div>
              <Dialog.CloseTrigger asChild>
                <button type="button" className={styles.editorDialogClose} aria-label="Close dialog" disabled={busy}><Icon name="close" size={17} /></button>
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <form onSubmit={(event) => void submit(event)}>
              <Dialog.Body className={styles.editorDialogBody}>
                <label className={styles.fieldLabel} htmlFor="table-label">Table label</label>
                <input id="table-label" className={styles.tableLabelInput} required type="text" maxLength={60} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="e.g. Patio 1, fazal-table-1, or 1" autoFocus />
                <p className={styles.fieldHint}>Use letters, numbers, or a combination. Labels must be unique.</p>
                {error && <div className="form-error" role="alert">{error}</div>}
              </Dialog.Body>
              <Dialog.Footer className={styles.editorDialogFooter}>
                <Button type="button" className={styles.editorCancel} variant="outline" disabled={busy} onClick={closeEditor}>Cancel</Button>
                <Button type="submit" className={styles.editorSave} colorPalette="green" disabled={busy || !label.trim()}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create table'}</Button>
              </Dialog.Footer>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>}
    {tablePendingDelete && <Dialog.Root open onOpenChange={({ open }) => { if (!open) closeDeleteModal() }} placement="center" size="sm">
      <Portal>
        <Dialog.Backdrop className={styles.deleteDialogBackdrop} />
        <Dialog.Positioner className={styles.deleteDialogPositioner}>
          <Dialog.Content className={styles.deleteDialog} role="alertdialog">
            <Dialog.Header className={styles.deleteDialogHeader}>
              <span className={styles.deleteDialogMark}><Icon name="trash" size={19} /></span>
              <div className={styles.deleteDialogHeading}>
                <Dialog.Title>Delete {getTableLabel(tablePendingDelete)}?</Dialog.Title>
                <Dialog.Description>This removes the table and disables its QR code. This action cannot be undone.</Dialog.Description>
              </div>
              <Dialog.CloseTrigger asChild>
                <button type="button" className={styles.deleteDialogClose} aria-label="Close dialog" disabled={busy}><Icon name="close" size={17} /></button>
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <Dialog.Body className={styles.deleteDialogBody}>
              {error && <div className="form-error" role="alert">{error}</div>}
              <div className={styles.deleteDialogActions}>
                <Button type="button" className={styles.deleteDialogCancel} variant="outline" disabled={busy} onClick={closeDeleteModal}>Cancel</Button>
                <Button type="button" className={styles.deleteDialogConfirm} colorPalette="red" disabled={busy} onClick={() => void remove(tablePendingDelete)}>{busy ? 'Deleting…' : 'Delete table'}</Button>
              </div>
            </Dialog.Body>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>}
  </div>
}
