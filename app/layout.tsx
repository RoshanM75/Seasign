import '@fontsource-variable/dm-sans/standard.css'
import '@fontsource-variable/newsreader/standard.css'
import '@fontsource-variable/newsreader/standard-italic.css'
import './globals.css'
import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'SEASIGN — Southeast Asian textile art',
  description: 'Discover, try and license textile art directly from the people who make it.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
