import { useEffect, useState } from 'react'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastMessage {
  id: number
  text: string
  type: ToastType
}

// Estado global simple sin Zustand (no necesitamos persistencia)
type Listener = (toasts: ToastMessage[]) => void
let toasts: ToastMessage[] = []
let nextId = 0
const listeners: Set<Listener> = new Set()

function notify() {
  listeners.forEach(l => l([...toasts]))
}

export const toast = {
  success: (text: string) => add(text, 'success'),
  error:   (text: string) => add(text, 'error'),
  info:    (text: string) => add(text, 'info'),
}

function add(text: string, type: ToastType) {
  const id = nextId++
  toasts = [...toasts, { id, text, type }]
  notify()
  setTimeout(() => {
    toasts = toasts.filter(t => t.id !== id)
    notify()
  }, 3000)
}

export default function ToastContainer() {
  const [items, setItems] = useState<ToastMessage[]>([])

  useEffect(() => {
    listeners.add(setItems)
    return () => { listeners.delete(setItems) }
  }, [])

  if (items.length === 0) return null

  return (
    <div className="fixed bottom-24 left-0 right-0 flex flex-col items-center gap-2 z-[100] pointer-events-none px-4">
      {items.map(item => (
        <div
          key={item.id}
          className={`px-4 py-3 rounded-xl text-sm font-medium shadow-modal max-w-sm w-full text-center animate-fade-in ${
            item.type === 'success' ? 'bg-deep text-white' :
            item.type === 'error'   ? 'bg-errDeep text-white' :
                                      'bg-ink text-white'
          }`}
        >
          {item.text}
        </div>
      ))}
    </div>
  )
}
