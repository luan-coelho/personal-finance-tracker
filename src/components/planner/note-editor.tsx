'use client'

import './note-editor.css'

import { Image } from '@tiptap/extension-image'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Placeholder } from '@tiptap/extensions'
import { type Editor, EditorContent, type JSONContent, useEditor, useEditorState } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { type ChangeEvent, useEffect, useRef } from 'react'
import { toast } from 'sonner'

import { Icon, type IconName } from '@/components/ui/icon'

import { isImageFile, uploadNoteImage } from '@/lib/planner/image-upload'
import { cn } from '@/lib/utils'

export interface NoteEditorProps {
  noteId: string
  initialContent: JSONContent | null
  editable: boolean
  onChange: (content: JSONContent, text: string) => void
}

function imageFiles(list: FileList | null | undefined) {
  return Array.from(list ?? []).filter(isImageFile)
}

/**
 * Editor de texto rico das notas: títulos, listas, checklist, citação, link e imagens (colar,
 * arrastar ou escolher). Carregado só na tela da nota (`next/dynamic`), para não pesar o resto.
 */
export default function NoteEditor({ noteId, initialContent, editable, onChange }: NoteEditorProps) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  // `editorProps` nasce com o editor; o envio lê sempre a versão atual por esta ref.
  const uploadRef = useRef<(files: File[], position?: number) => void>(() => {})

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: !editable, autolink: true, defaultProtocol: 'https' },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Image.configure({ allowBase64: false }),
      Placeholder.configure({ placeholder: 'Escreva, cole um print ou use a barra para listas e checklist...' }),
    ],
    content: initialContent ?? undefined,
    editorProps: {
      attributes: { 'aria-label': 'Conteúdo da nota', class: 'px-1 pb-8' },
      handlePaste: (_view, event) => {
        const files = imageFiles(event.clipboardData?.files)
        if (files.length === 0) return false
        event.preventDefault()
        uploadRef.current(files)
        return true
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false
        const files = imageFiles(event.dataTransfer?.files)
        if (files.length === 0) return false
        event.preventDefault()
        uploadRef.current(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos)
        return true
      },
    },
    onUpdate: ({ editor: current }) =>
      onChangeRef.current(current.getJSON(), current.getText({ blockSeparator: '\n' })),
  })

  uploadRef.current = (files, position) => {
    if (!editor?.isEditable) return
    for (const file of files) {
      const toastId = toast.loading('Enviando imagem...')
      uploadNoteImage(noteId, file)
        .then(image => {
          const node = { type: 'image', attrs: { src: image.url, alt: '' } }
          if (position !== undefined) editor.chain().focus().insertContentAt(position, node).run()
          else editor.chain().focus().insertContent(node).run()
          toast.dismiss(toastId)
        })
        .catch((error: Error) => toast.error(error.message, { id: toastId }))
    }
  }

  useEffect(() => {
    editor?.setEditable(editable)
  }, [editor, editable])

  return (
    <div className="planner-editor flex flex-col gap-3">
      {editable && editor && <NoteToolbar editor={editor} onPickImages={files => uploadRef.current(files)} />}
      <EditorContent editor={editor} />
    </div>
  )
}

interface ToolbarButton {
  icon: IconName
  label: string
  active?: boolean
  disabled?: boolean
  run: () => void
}

function NoteToolbar({ editor, onPickImages }: { editor: Editor; onPickImages: (files: File[]) => void }) {
  const fileInput = useRef<HTMLInputElement>(null)

  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      heading: current.isActive('heading', { level: 2 }),
      subheading: current.isActive('heading', { level: 3 }),
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      strike: current.isActive('strike'),
      bulletList: current.isActive('bulletList'),
      orderedList: current.isActive('orderedList'),
      taskList: current.isActive('taskList'),
      blockquote: current.isActive('blockquote'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  })

  const chain = () => editor.chain().focus()

  const groups: ToolbarButton[][] = [
    [
      { icon: 'undo', label: 'Desfazer', disabled: !state.canUndo, run: () => chain().undo().run() },
      { icon: 'redo', label: 'Refazer', disabled: !state.canRedo, run: () => chain().redo().run() },
    ],
    [
      { icon: 'heading', label: 'Título', active: state.heading, run: () => chain().toggleHeading({ level: 2 }).run() },
      { icon: 'bold', label: 'Negrito', active: state.bold, run: () => chain().toggleBold().run() },
      { icon: 'italic', label: 'Itálico', active: state.italic, run: () => chain().toggleItalic().run() },
      { icon: 'strikethrough', label: 'Riscado', active: state.strike, run: () => chain().toggleStrike().run() },
    ],
    [
      { icon: 'list', label: 'Lista', active: state.bulletList, run: () => chain().toggleBulletList().run() },
      {
        icon: 'list-ordered',
        label: 'Lista numerada',
        active: state.orderedList,
        run: () => chain().toggleOrderedList().run(),
      },
      { icon: 'list-checks', label: 'Checklist', active: state.taskList, run: () => chain().toggleTaskList().run() },
      { icon: 'quote', label: 'Citação', active: state.blockquote, run: () => chain().toggleBlockquote().run() },
    ],
    [{ icon: 'image', label: 'Inserir imagem', run: () => fileInput.current?.click() }],
  ]

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = imageFiles(event.target.files)
    event.target.value = ''
    if (files.length > 0) onPickImages(files)
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatação"
      className={cn(
        'border-border bg-card/95 z-20 -mx-1 flex flex-wrap items-center gap-1 border-b px-1 py-1.5 backdrop-blur',
        // Fica visível ao rolar notas longas; no mobile, logo abaixo da AppBar.
        'sticky top-0 max-lg:top-[calc(var(--app-bar)+var(--safe-top)+var(--offline-banner,0px))]',
      )}>
      {groups.map((group, index) => (
        <div
          key={group[0].label}
          className={cn('flex items-center gap-0.5', index > 0 && 'border-border border-l pl-1')}>
          {group.map(button => (
            <button
              key={button.label}
              type="button"
              aria-label={button.label}
              title={button.label}
              aria-pressed={button.active ?? undefined}
              disabled={button.disabled}
              // Não tira o foco do texto ao tocar no botão (mantém a seleção).
              onMouseDown={event => event.preventDefault()}
              onClick={button.run}
              className={cn(
                'rounded-control text-muted-foreground inline-flex size-9 cursor-pointer items-center justify-center border-0 bg-transparent outline-none max-lg:size-10',
                'hover:not-disabled:bg-accent hover:not-disabled:text-foreground focus-visible:shadow-focus-ring',
                'aria-pressed:bg-primary-soft aria-pressed:text-primary-soft-fg',
                'disabled:cursor-not-allowed disabled:opacity-40',
              )}>
              <Icon name={button.icon} size={18} />
            </button>
          ))}
        </div>
      ))}
      <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
    </div>
  )
}
