import type { Metadata } from 'next'
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
})

export const metadata: Metadata = {
  title: 'LIFE RPG // Debt Slayer & Net Worth Terminal',
  description:
    'Terminal financiera RPG dark para trackear Patrimonio Neto (Net Worth), gamificar el pago de deudas y medir tu evolución física.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es"
      className={`dark ${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#0f1115] text-slate-100 antialiased selection:bg-emerald-400/20 selection:text-emerald-300">
        {children}
      </body>
    </html>
  )
}
