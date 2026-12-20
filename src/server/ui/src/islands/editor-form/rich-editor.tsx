import {useEffect, useMemo, useRef, useState} from 'react'
import {EditorContent, useEditor, useEditorState} from '@tiptap/react'
import type {Editor} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import ItalicMark from '@tiptap/extension-italic'
import StrikeMark from '@tiptap/extension-strike'
import {
  BackgroundColor,
  Color,
  FontFamily,
  FontSize,
  TextStyle,
} from '@tiptap/extension-text-style'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Highlighter,
  ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  LoaderCircle,
  Palette,
  RemoveFormatting,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  TriangleAlert,
  Underline,
  Upload as UploadIcon,
} from 'lucide-react'

import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {Popover, PopoverContent, PopoverTrigger} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {Textarea} from '@/components/ui/textarea'
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/ui/tooltip'
import {cn} from '@/lib/utils'
import {upload} from './requests'
import {FONTS, SIZES, cleanHtml, lostMarkup, toolsOf, type Tool} from './rich'

type Props = {
  id: string
  label: string
  value: string
  toolbar: string | null
  readOnly: boolean
  invalid: boolean
  describedBy?: string
  // the post's URL, where uploaded images go
  link: string
  onChange: (value: string) => void
  onFocus: () => void
  onBlur: () => void
}

const extensions = [
  StarterKit.configure({
    // no empty paragraph added at the end of the text
    trailingNode: false,
    italic: false,
    strike: false,
    // links keep the target and rel they have, and get none by default
    link: {openOnClick: false, HTMLAttributes: {target: null, rel: null}},
  }),
  // <i> and <strike>, as the classic editor wrote them: the htmlWhiteList
  // sites keep on save has them, and may not have <em> and <s>
  ItalicMark.extend({
    renderHTML: ({HTMLAttributes}) => ['i', HTMLAttributes, 0],
  }),
  StrikeMark.extend({
    renderHTML: ({HTMLAttributes}) => ['strike', HTMLAttributes, 0],
  }),
  TextStyle,
  Color,
  BackgroundColor,
  FontFamily,
  FontSize,
  TextAlign.configure({types: ['heading', 'paragraph']}),
  Image.configure({inline: true}),
  Subscript,
  Superscript,
]

// A rich text field, edited visually with Tiptap, or as HTML: a text with
// markup the visual editor does not keep opens as HTML, so that nothing is
// lost unless the user chooses to
export function RichEditor(props: Props) {
  const {value, readOnly, onChange, onFocus, onBlur} = props
  const tools = useMemo(() => toolsOf(props.toolbar), [props.toolbar])
  // the value this editor wrote last, to tell it from a value set outside
  const written = useRef(value)
  const [lost, setLost] = useState<string[]>([])
  const [source, setSource] = useState(false)

  const editor = useEditor({
    extensions,
    content: value,
    editable: !readOnly,
    editorProps: {
      attributes: {
        id: props.id,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': props.label,
        ...(props.describedBy ? {'aria-describedby': props.describedBy} : {}),
        class: 'abe-rich min-h-32 px-3 py-2 text-sm outline-none',
      },
    },
    onUpdate: ({editor}) => {
      written.current = cleanHtml(editor.getHTML())
      onChange(written.current)
    },
    onFocus: () => onFocus(),
    onBlur: () => onBlur(),
  })

  // once, when the editor is made: a text it would lose markup of opens
  // as HTML
  const checked = useRef(false)
  useEffect(() => {
    if (!editor || checked.current) return
    checked.current = true
    const missing = lostMarkup(written.current, editor.getHTML())
    if (missing.length > 0) {
      setLost(missing)
      setSource(true)
    }
  }, [editor])

  // a value set outside the editor (an undo, a moved item)
  useEffect(() => {
    if (!editor || value === written.current) return
    written.current = value
    editor.commands.setContent(value, {emitUpdate: false})
  }, [editor, value])

  useEffect(() => {
    // without an update event: the text has not changed
    if (editor && editor.isEditable === readOnly) {
      editor.setEditable(!readOnly, false)
    }
  }, [editor, readOnly])

  const toVisual = () => {
    if (!editor) return
    editor.commands.setContent(value, {emitUpdate: false})
    written.current = value
    setLost([])
    setSource(false)
  }

  return (
    <div
      className={cn(
        'flex flex-col rounded-md border border-input bg-transparent shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50',
        props.invalid && 'border-destructive ring-destructive/20',
        readOnly && 'opacity-60',
      )}
    >
      {editor && !readOnly && (
        <Toolbar
          editor={editor}
          tools={tools}
          source={source}
          link={props.link}
          onSource={() => (source ? toVisual() : setSource(true))}
        />
      )}
      {source ? (
        <>
          {lost.length > 0 && (
            <div className="flex gap-2 border-b bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>
                This text has markup the visual editor does not keep (
                {lost.slice(0, 4).join(', ')}
                {lost.length > 4 ? '…' : ''}), so it is edited as HTML. Going
                back to the visual editor drops it on the next change.
              </span>
            </div>
          )}
          <Textarea
            aria-label={`${props.label} (HTML)`}
            value={value}
            disabled={readOnly}
            rows={8}
            className="rounded-none border-0 font-mono text-xs shadow-none focus-visible:ring-0"
            onChange={(event) => {
              written.current = event.target.value
              onChange(event.target.value)
            }}
            onFocus={onFocus}
            onBlur={onBlur}
          />
        </>
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  )
}

function Toolbar({
  editor,
  tools,
  source,
  link,
  onSource,
}: {
  editor: Editor
  tools: Set<Tool>
  source: boolean
  link: string
  onSource: () => void
}) {
  const state = useEditorState({
    editor,
    selector: ({editor}) => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
      strike: editor.isActive('strike'),
      subscript: editor.isActive('subscript'),
      superscript: editor.isActive('superscript'),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      link: editor.isActive('link'),
      href: (editor.getAttributes('link').href as string | undefined) ?? '',
      align: (['left', 'center', 'right', 'justify'] as const).find((align) =>
        editor.isActive({textAlign: align}),
      ),
      format:
        ([1, 2, 3, 4, 5, 6] as const).find((level) =>
          editor.isActive('heading', {level}),
        ) ?? 0,
      font:
        (editor.getAttributes('textStyle').fontFamily as string | undefined) ??
        '',
      size:
        (editor.getAttributes('textStyle').fontSize as string | undefined) ??
        '',
      color:
        (editor.getAttributes('textStyle').color as string | undefined) ?? '',
      background:
        (editor.getAttributes('textStyle').backgroundColor as
          | string
          | undefined) ?? '',
    }),
  })
  const chain = () => editor.chain().focus()
  const visual = !source

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1"
    >
      {visual && tools.has('format') && (
        <ToolSelect
          label="Paragraph format"
          value={String(state.format)}
          options={[
            ['0', 'Paragraph'],
            ...[1, 2, 3, 4, 5, 6].map(
              (level) => [String(level), `Heading ${level}`] as const,
            ),
          ]}
          onChange={(next) => {
            const level = Number(next)
            if (level === 0) chain().setParagraph().run()
            else
              chain()
                .setHeading({level: level as 1 | 2 | 3 | 4 | 5 | 6})
                .run()
          }}
        />
      )}
      {visual && tools.has('font') && (
        <ToolSelect
          label="Font"
          value={state.font || 'default'}
          options={[
            ['default', 'Font'],
            ...FONTS.map((font) => [font, font] as const),
          ]}
          onChange={(font) =>
            font === 'default'
              ? chain().unsetFontFamily().run()
              : chain().setFontFamily(font).run()
          }
        />
      )}
      {visual && tools.has('size') && (
        <ToolSelect
          label="Font size"
          value={state.size || 'default'}
          options={[
            ['default', 'Size'],
            ...SIZES.map((size) => [size, size] as const),
          ]}
          onChange={(size) =>
            size === 'default'
              ? chain().unsetFontSize().run()
              : chain().setFontSize(size).run()
          }
        />
      )}
      {visual && tools.has('bold') && (
        <ToolButton
          label="Bold (Ctrl+B)"
          icon={Bold}
          active={state.bold}
          onClick={() => chain().toggleBold().run()}
        />
      )}
      {visual && tools.has('italic') && (
        <ToolButton
          label="Italic (Ctrl+I)"
          icon={Italic}
          active={state.italic}
          onClick={() => chain().toggleItalic().run()}
        />
      )}
      {visual && tools.has('underline') && (
        <ToolButton
          label="Underline (Ctrl+U)"
          icon={Underline}
          active={state.underline}
          onClick={() => chain().toggleUnderline().run()}
        />
      )}
      {visual && tools.has('strikethrough') && (
        <ToolButton
          label="Strikethrough"
          icon={Strikethrough}
          active={state.strike}
          onClick={() => chain().toggleStrike().run()}
        />
      )}
      {visual && tools.has('forecolor') && (
        <ColorTool
          label="Text color"
          icon={Palette}
          value={state.color}
          onPick={(color) =>
            color ? chain().setColor(color).run() : chain().unsetColor().run()
          }
        />
      )}
      {visual && tools.has('highlight') && (
        <ColorTool
          label="Background color"
          icon={Highlighter}
          value={state.background}
          onPick={(color) =>
            color
              ? chain().setBackgroundColor(color).run()
              : chain().unsetBackgroundColor().run()
          }
        />
      )}
      {visual &&
        tools.has('align') &&
        (
          [
            ['left', 'Align left', AlignLeft],
            ['center', 'Center', AlignCenter],
            ['right', 'Align right', AlignRight],
            ['justify', 'Justify', AlignJustify],
          ] as const
        ).map(([align, label, icon]) => (
          <ToolButton
            key={align}
            label={label}
            icon={icon}
            active={state.align === align}
            onClick={() =>
              state.align === align
                ? chain().unsetTextAlign().run()
                : chain().setTextAlign(align).run()
            }
          />
        ))}
      {visual && tools.has('subscript') && (
        <ToolButton
          label="Subscript"
          icon={SubscriptIcon}
          active={state.subscript}
          onClick={() => chain().toggleSubscript().run()}
        />
      )}
      {visual && tools.has('superscript') && (
        <ToolButton
          label="Superscript"
          icon={SuperscriptIcon}
          active={state.superscript}
          onClick={() => chain().toggleSuperscript().run()}
        />
      )}
      {visual && tools.has('list') && (
        <>
          <ToolButton
            label="Bulleted list"
            icon={List}
            active={state.bulletList}
            onClick={() => chain().toggleBulletList().run()}
          />
          <ToolButton
            label="Numbered list"
            icon={ListOrdered}
            active={state.orderedList}
            onClick={() => chain().toggleOrderedList().run()}
          />
        </>
      )}
      {visual && tools.has('indent') && (
        <>
          <ToolButton
            label="Indent (in a list)"
            icon={IndentIncrease}
            onClick={() => chain().sinkListItem('listItem').run()}
          />
          <ToolButton
            label="Outdent (in a list)"
            icon={IndentDecrease}
            onClick={() => chain().liftListItem('listItem').run()}
          />
        </>
      )}
      {visual && tools.has('insertLink') && (
        <LinkTool editor={editor} active={state.link} href={state.href} />
      )}
      {visual && tools.has('media') && (
        <ImageTool editor={editor} link={link} />
      )}
      {visual && tools.has('removeFormat') && (
        <ToolButton
          label="Clear formatting"
          icon={RemoveFormatting}
          onClick={() => chain().unsetAllMarks().clearNodes().run()}
        />
      )}
      {tools.has('code') && (
        <ToolButton
          label={source ? 'Back to the visual editor' : 'Edit as HTML'}
          icon={Code}
          active={source}
          onClick={onSource}
        />
      )}
    </div>
  )
}

function ToolButton({
  label,
  icon: Icon,
  active = false,
  onClick,
}: {
  label: string
  icon: typeof Bold
  active?: boolean
  onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          variant={active ? 'secondary' : 'ghost'}
          aria-label={label}
          aria-pressed={active}
          // keeps the selection in the editor
          onMouseDown={(event) => event.preventDefault()}
          onClick={onClick}
        >
          <Icon />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function ToolSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: (readonly [string, string])[]
  onChange: (value: string) => void
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        size="sm"
        aria-label={label}
        className="h-8 w-auto min-w-24 border-0 bg-transparent shadow-none"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="z-[1100]">
        {options.map(([option, text]) => (
          <SelectItem key={option} value={option}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function ColorTool({
  label,
  icon: Icon,
  value,
  onPick,
}: {
  label: string
  icon: typeof Bold
  value: string
  onPick: (color: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [color, setColor] = useState(value || '#000000')
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setColor(/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000')
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          variant={value ? 'secondary' : 'ghost'}
          aria-label={label}
          title={label}
          onMouseDown={(event) => event.preventDefault()}
        >
          <Icon style={value ? {color: value} : undefined} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex w-56 flex-col gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="color"
            value={color}
            className="size-8 cursor-pointer rounded border"
            onChange={(event) => setColor(event.target.value)}
          />
          {label}
        </label>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              onPick(null)
              setOpen(false)
            }}
          >
            Remove
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onPick(color)
              setOpen(false)
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function LinkTool({
  editor,
  active,
  href,
}: {
  editor: Editor
  active: boolean
  href: string
}) {
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [blank, setBlank] = useState(false)

  const apply = () => {
    const chain = editor.chain().focus().extendMarkRange('link')
    if (url.trim() === '') chain.unsetLink().run()
    else
      chain
        .setLink({
          href: url.trim(),
          target: blank ? '_blank' : null,
          rel: blank ? 'noopener' : null,
        })
        .run()
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setUrl(href)
          setBlank(editor.getAttributes('link').target === '_blank')
        }
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          variant={active ? 'secondary' : 'ghost'}
          aria-label="Link"
          title="Link"
          onMouseDown={(event) => event.preventDefault()}
        >
          <Link2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex flex-col gap-3">
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            apply()
          }}
        >
          <Input
            aria-label="Link URL"
            placeholder="https://… or /page.html"
            value={url}
            autoFocus
            onChange={(event) => setUrl(event.target.value)}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={blank}
              onChange={(event) => setBlank(event.target.checked)}
            />
            Open in a new tab
          </label>
          <div className="flex justify-end gap-2">
            {active && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange('link')
                    .unsetLink()
                    .run()
                  setOpen(false)
                }}
              >
                Remove
              </Button>
            )}
            <Button type="submit" size="sm">
              Apply
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function ImageTool({editor, link}: {editor: Editor; link: string}) {
  const [open, setOpen] = useState(false)
  const [src, setSrc] = useState('')
  const [alt, setAlt] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)

  const insert = (url: string) => {
    if (url.trim() === '') return
    editor
      .chain()
      .focus()
      .setImage({src: url.trim(), alt: alt.trim() || undefined})
      .run()
    setOpen(false)
  }

  const send = async (chosen: File) => {
    setError(null)
    setProgress(0)
    try {
      const result = await upload(chosen, {
        link,
        sizes: [],
        keepName: false,
        onProgress: setProgress,
      })
      setSrc(result.filePath)
    } catch (failure) {
      setError((failure as Error).message || 'The image could not be sent')
    } finally {
      setProgress(null)
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setSrc('')
          setAlt('')
          setError(null)
        }
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Image"
          title="Image"
          onMouseDown={(event) => event.preventDefault()}
        >
          <ImageIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex flex-col gap-3">
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            insert(src)
          }}
        >
          <div className="flex gap-2">
            <Input
              aria-label="Image URL"
              placeholder="/image/photo.jpg"
              value={src}
              autoFocus
              onChange={(event) => setSrc(event.target.value)}
            />
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label="Upload an image"
              disabled={progress != null}
              onClick={() => file.current?.click()}
            >
              {progress != null ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <UploadIcon />
              )}
            </Button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              onChange={(event) => {
                const chosen = event.target.files?.[0]
                event.target.value = ''
                if (chosen) void send(chosen)
              }}
            />
          </div>
          <Input
            aria-label="Image description"
            placeholder="Description (alt)"
            value={alt}
            onChange={(event) => setAlt(event.target.value)}
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={src.trim() === '' || progress != null}
            >
              Insert
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
