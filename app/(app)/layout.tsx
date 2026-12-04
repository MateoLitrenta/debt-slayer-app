import LifeRpgDashboard from '@/components/LifeRpgDashboard'

export default function AppShellLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <LifeRpgDashboard />
      {children}
    </>
  )
}
