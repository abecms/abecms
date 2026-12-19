// Mounts an island into the element the server-rendered page prepared for it:
// <div data-abe-island="name" data-props="{...}">. The props are JSON printed
// by the {{json}} helper, HTML-escaped in the attribute.
import {StrictMode, type ComponentType} from 'react'
import {createRoot} from 'react-dom/client'

import {Toaster} from '@/components/ui/sonner'
import {TooltipProvider} from '@/components/ui/tooltip'

export function mount<P extends object>(
  name: string,
  Island: ComponentType<P>,
) {
  const start = () => {
    document
      .querySelectorAll<HTMLElement>(`[data-abe-island="${name}"]`)
      .forEach((element) => {
        const props = JSON.parse(element.dataset.props || '{}') as P
        element.setAttribute('data-abe-ui', '')
        createRoot(element).render(
          <StrictMode>
            <TooltipProvider delayDuration={300}>
              <Island {...props} />
              <Toaster position="bottom-right" richColors closeButton />
            </TooltipProvider>
          </StrictMode>,
        )
      })
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, {once: true})
  } else {
    start()
  }
}
