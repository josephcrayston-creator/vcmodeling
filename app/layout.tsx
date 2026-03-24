import type { Metadata } from "next"
import "./globals.css"
import Providers from "@/components/Providers"
import Sidebar from "@/components/Sidebar"
import Header from "@/components/Header"

export const metadata: Metadata = {
  title: "20VC — Deal Pipeline",
  description: "20VC deal pipeline management platform",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="bg-background text-foreground antialiased font-sans">
        <Providers>
          <div className="flex min-h-screen">
            <Sidebar />
            <div className="flex-1 ml-64 overflow-hidden">
              <Header />
              <main className="p-8">{children}</main>
            </div>
          </div>
        </Providers>
      </body>
    </html>
  )
}
