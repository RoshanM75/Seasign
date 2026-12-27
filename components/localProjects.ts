import { useMemo, useSyncExternalStore } from 'react'
import { z } from 'zod'
import { lookSchema, pagesBase, restriction, type Project, type Work } from '@/lib/model'

const key = pagesBase + ':seasign-projects-v1'
const schema = z.array(z.object({ id: z.uuid(), look: lookSchema }))

function read() {
  try {
    return localStorage.getItem(key) || '[]'
  } catch {
    return '[]'
  }
}
function listen(update: () => void) {
  window.addEventListener('storage', update)
  window.addEventListener('seasign:save', update)
  return () => {
    window.removeEventListener('storage', update)
    window.removeEventListener('seasign:save', update)
  }
}
export function useLocalProjects(works: Work[]) {
  const raw = useSyncExternalStore(listen, read, () => '[]')
  return useMemo(() => {
    try {
      return schema.parse(JSON.parse(raw)).filter(({ look }) => {
        const w = works.find((work) => work.id === look.work)
        return w && !restriction(w, look)
      })
    } catch {
      return []
    }
  }, [raw, works])
}
export function saveLocal(project: Project, projects: Project[]) {
  const list = [project, ...projects.filter((p) => p.id !== project.id)]
  localStorage.setItem(key, JSON.stringify(list))
  window.dispatchEvent(new Event('seasign:save'))
}
