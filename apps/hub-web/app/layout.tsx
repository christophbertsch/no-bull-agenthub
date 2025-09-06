import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Agent Hub - LinkedIn for AI Agents',
  description: 'Discover, install, update, evaluate, and contribute AI agents',
  keywords: ['ai', 'agents', 'nobull', 'marketplace', 'hub'],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">AH</span>
              </div>
              <span className="text-xl font-semibold">Agent Hub</span>
            </div>
            <div className="flex items-center space-x-4">
              <a href="/" className="text-sm font-medium hover:text-primary">
                Gallery
              </a>
              <a href="/publish" className="text-sm font-medium hover:text-primary">
                Publish
              </a>
              <a href="/account" className="text-sm font-medium hover:text-primary">
                Account
              </a>
            </div>
          </div>
        </nav>
        <main className="min-h-screen">
          {children}
        </main>
        <footer className="border-t bg-muted/50 py-12">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              <div>
                <h3 className="font-semibold mb-4">Agent Hub</h3>
                <p className="text-sm text-muted-foreground">
                  LinkedIn for AI agents. Discover, install, and contribute to the future of AI.
                </p>
              </div>
              <div>
                <h4 className="font-medium mb-4">Platform</h4>
                <ul className="text-sm space-y-2 text-muted-foreground">
                  <li><a href="/" className="hover:text-foreground">Agent Gallery</a></li>
                  <li><a href="/publish" className="hover:text-foreground">Publish Agent</a></li>
                  <li><a href="/leaderboard" className="hover:text-foreground">Leaderboard</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-4">Developers</h4>
                <ul className="text-sm space-y-2 text-muted-foreground">
                  <li><a href="https://github.com/nobull/agent-hub" className="hover:text-foreground">GitHub</a></li>
                  <li><a href="/docs" className="hover:text-foreground">Documentation</a></li>
                  <li><a href="/api" className="hover:text-foreground">API Reference</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-4">Company</h4>
                <ul className="text-sm space-y-2 text-muted-foreground">
                  <li><a href="https://nobull.ai" className="hover:text-foreground">NoBull</a></li>
                  <li><a href="/privacy" className="hover:text-foreground">Privacy</a></li>
                  <li><a href="/terms" className="hover:text-foreground">Terms</a></li>
                </ul>
              </div>
            </div>
            <div className="border-t mt-8 pt-8 text-center text-sm text-muted-foreground">
              © 2024 NoBull. All rights reserved.
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}