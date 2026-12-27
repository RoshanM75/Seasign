import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { database, demo, root } from '../lib/db'

if (!demo || root !== join(process.cwd(), '.data', 'demo'))
  throw Error('Only the default local demo can be reset.')
rmSync(root, { recursive: true, force: true })
database()
console.log('Local demo reset. Restart the server to use the new database.')
