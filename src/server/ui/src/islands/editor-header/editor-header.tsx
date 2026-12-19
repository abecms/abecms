import {useEffect, useState} from 'react'
import {
  ExternalLink,
  Eye,
  Maximize2,
  Minimize2,
  Monitor,
  Smartphone,
  Tablet,
} from 'lucide-react'

import {Badge} from '@/components/ui/badge'
import {Button} from '@/components/ui/button'
import {Tooltip, TooltipContent, TooltipTrigger} from '@/components/ui/tooltip'
import {cn} from '@/lib/utils'

export type EditorHeaderProps = {
  // the post's URL on the site, as /articles/my-post.html
  link: string
  status: string
}

const DEVICES = [
  {id: 'mobile', label: 'Mobile (320 px)', width: '320px', Icon: Smartphone},
  {id: 'tablet', label: 'Tablet (768 px)', width: '768px', Icon: Tablet},
  {id: 'desktop', label: 'Full width', width: '100%', Icon: Monitor},
] as const

type Device = (typeof DEVICES)[number]['id']

const STATUS_STYLES: Record<string, string> = {
  publish: 'border-success/30 bg-success/10 text-success',
  draft: 'border-border bg-muted text-muted-foreground',
}

// The bar above the post editor: the width of the preview, the focus mode
// that hides the form and the menu, the link to the page, and the status,
// which EditorSave announces with an abe:status event after each save
export function EditorHeader({link, status: initialStatus}: EditorHeaderProps) {
  const [status, setStatus] = useState(initialStatus)
  const [device, setDevice] = useState<Device>('desktop')
  const [focus, setFocus] = useState(false)

  useEffect(() => {
    const onStatus = (event: Event) => {
      const next = (event as CustomEvent<string>).detail
      if (next) setStatus(next)
    }
    document.addEventListener('abe:status', onStatus)
    return () => document.removeEventListener('abe:status', onStatus)
  }, [])

  function showOn(next: (typeof DEVICES)[number]) {
    setDevice(next.id)
    const frame = document.getElementById('page-template')
    if (frame) frame.style.width = next.width
    // once laid out, so that the size shown under the preview is the new one
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
  }

  function toggleFocus() {
    const next = !focus
    setFocus(next)
    const body = document.body
    const form = document.querySelector<HTMLElement>(
      '.abeform-wrapper.form-wrapper',
    )
    // the form slides out, and the back office menu with it
    body.classList.add('abeform-anim')
    body.classList.toggle('engine-open', !next)
    if (form) form.style.width = next ? '0%' : (form.dataset.width ?? '')
    document
      .getElementById('sidebar')
      ?.classList.toggle('c-sidebar-lg-show', !next)
    setTimeout(() => {
      body.classList.remove('abeform-anim')
      window.dispatchEvent(new Event('resize'))
    }, 300)
  }

  const published = status === 'publish'
  const href = published ? link : `/abe/page${link}`

  return (
    <div className="flex w-full items-center gap-3 px-2 text-sm">
      <div
        role="group"
        aria-label="Preview width"
        className="bg-muted mx-auto flex items-center gap-0.5 rounded-lg p-0.5"
      >
        {DEVICES.map((entry) => (
          <Tooltip key={entry.id}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={entry.label}
                aria-pressed={device === entry.id}
                onClick={() => showOn(entry)}
                className={cn(
                  'size-8',
                  device === entry.id &&
                    'bg-background text-foreground shadow-xs hover:bg-background',
                )}
              >
                <entry.Icon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{entry.label}</TooltipContent>
          </Tooltip>
        ))}
      </div>

      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={focus ? 'Show the form' : 'Focus on the preview'}
              aria-pressed={focus}
              onClick={toggleFocus}
            >
              {focus ? <Minimize2 /> : <Maximize2 />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {focus ? 'Show the form' : 'Focus on the preview'}
          </TooltipContent>
        </Tooltip>
        <Button variant="outline" size="sm" asChild>
          <a
            href={href}
            target={published ? '_blank' : undefined}
            rel={published ? 'noopener' : undefined}
          >
            {published ? <ExternalLink /> : <Eye />}
            {published ? 'View page' : 'Preview'}
          </a>
        </Button>
        <Badge
          variant="outline"
          className={cn(
            'ml-1 gap-1.5 capitalize',
            STATUS_STYLES[status] ??
              'border-amber-300 bg-amber-50 text-amber-800',
          )}
        >
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-current opacity-80"
          />
          <span className="sr-only">Status: </span>
          {status}
        </Badge>
      </div>
    </div>
  )
}
