import { useEffect, useRef } from 'react'

// The browser's own dialog: it traps focus and closes with Escape.
export default function Dialog({ title, onClose, children }) {
  const dialog = useRef(null)
  useEffect(() => {
    dialog.current.showModal()
  }, [])
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="dialog-title">
      <h2 id="dialog-title">{title}</h2>
      {children(() => dialog.current.close())}
    </dialog>
  )
}
