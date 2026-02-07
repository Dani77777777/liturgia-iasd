export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen w-full bg-background font-sans antialiased">
        {children}
    </main>
  );
}
