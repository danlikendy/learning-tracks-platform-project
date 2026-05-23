'use client'

import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import Placeholder from '@tiptap/extension-placeholder'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { CheckCircle2, Loader2, Users, WifiOff } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { WebsocketProvider } from 'y-websocket'
import * as Y from 'yjs'

import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { useAuthStore } from '@/store/authStore'

interface NoteEditorProps {
  topicId: string
  initialHtml?: string | null
  readOnly?: boolean
}

const COLORS = ['#0ea5e9', '#f97316', '#8b5cf6', '#10b981', '#ef4444', '#eab308']

function colorFor(id: string): string {
  let sum = 0
  for (let i = 0; i < id.length; i++) sum = (sum + id.charCodeAt(i)) % 997
  return COLORS[sum % COLORS.length]
}

function getWsUrl(): string {
  if (typeof window === 'undefined') return ''
  const url = process.env.NEXT_PUBLIC_YWS_URL
  if (url) return url
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${proto}://${window.location.hostname}:1234`
}

export function NoteEditor({ topicId, initialHtml, readOnly }: NoteEditorProps) {
  const { user } = useAuthStore()
  const [peers, setPeers] = useState(1)
  const [online, setOnline] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hydrated = useRef(false)

  const ydoc = useMemo(() => new Y.Doc(), [topicId])
  const provider = useMemo(() => {
    if (typeof window === 'undefined') return null
    try {
      const p = new WebsocketProvider(getWsUrl(), `topic-${topicId}`, ydoc, { connect: true })
      return p
    } catch {
      return null
    }
  }, [ydoc, topicId])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: false }),
      Placeholder.configure({
        placeholder: readOnly ? '' : 'Ведите конспект — изменения видны всем участникам в реальном времени…',
      }),
      Collaboration.configure({ document: ydoc }),
      ...(provider
        ? [
            CollaborationCursor.configure({
              provider,
              user: {
                name: user?.name ?? 'Гость',
                color: colorFor(user?.id ?? 'anon'),
              },
            }),
          ]
        : []),
    ],
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: 'prose-editor min-h-[280px] focus:outline-none',
      },
    },
    onUpdate({ editor }) {
      if (!provider?.synced) return
      scheduleSave(editor.getHTML())
    },
    immediatelyRender: false,
  })

  useEffect(() => {
    if (!provider) return
    const onStatus = (e: { status: string }) => setOnline(e.status === 'connected')
    const onAwareness = () => {
      const states = provider.awareness.getStates()
      setPeers(Math.max(1, states.size))
    }
    provider.on('status', onStatus)
    provider.awareness.on('change', onAwareness)
    return () => {
      provider.off('status', onStatus)
      provider.awareness.off('change', onAwareness)
      provider.destroy()
      ydoc.destroy()
    }
  }, [provider, ydoc])

  useEffect(() => {
    if (!editor || hydrated.current) return
    const tryHydrate = () => {
      if (hydrated.current) return
      const text = ydoc.getXmlFragment('default').toString()
      const isEmpty = !text || text === '<default></default>'
      if (isEmpty && initialHtml) {
        hydrated.current = true
        editor.commands.setContent(initialHtml, false)
      } else if (!isEmpty) {
        hydrated.current = true
      }
    }

    if (!provider) {
      tryHydrate()
      return
    }
    const onSync = (isSynced: boolean) => {
      if (isSynced) tryHydrate()
    }
    provider.on('sync', onSync)
    const fallback = setTimeout(tryHydrate, 1500)
    return () => {
      provider.off('sync', onSync)
      clearTimeout(fallback)
    }
  }, [editor, ydoc, provider, initialHtml])

  function scheduleSave(html: string) {
    if (readOnly) return
    setSaving(true)
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(async () => {
      try {
        const state = Y.encodeStateAsUpdate(ydoc)
        const b64 = bytesToBase64(state)
        await api(`/api/notes/${topicId}`, {
          method: 'PUT',
          json: { ydoc: b64, html },
        })
        setSavedAt(new Date().toISOString())
      } catch {
        // swallow — периодический ретрай через следующий update
      } finally {
        setSaving(false)
      }
    }, 1200)
  }

  return (
    <div className="card-flat p-0 overflow-hidden">
      <div className="px-4 h-11 border-b border-gray-200 flex items-center justify-between bg-gray-50/60">
        <div className="flex items-center gap-2 text-xs text-gray-600">
          {online ? (
            <span className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Онлайн
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-gray-500">
              <WifiOff className="w-3.5 h-3.5" /> офлайн-режим
            </span>
          )}
          <span className="text-gray-300">·</span>
          <span className="flex items-center gap-1 text-gray-600">
            <Users className="w-3.5 h-3.5" />
            {peers} {plural(peers, 'участник', 'участника', 'участников')}
          </span>
        </div>
        <div className="text-xs text-gray-500 flex items-center gap-1.5">
          {saving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              сохранение…
            </>
          ) : savedAt ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              сохранено в {formatTime(savedAt)}
            </>
          ) : (
            <span>автосохранение каждые ~1 с</span>
          )}
        </div>
      </div>
      <div className={cn('px-5 py-4', readOnly && 'opacity-90')}>
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

function plural(n: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(n) % 100
  const mod10 = mod100 % 10
  if (mod100 >= 11 && mod100 <= 14) return many
  if (mod10 === 1) return one
  if (mod10 >= 2 && mod10 <= 4) return few
  return many
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64')
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return typeof btoa !== 'undefined' ? btoa(bin) : ''
}
