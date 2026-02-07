export default function PresentationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="h-screen w-screen overflow-hidden bg-black text-white">
        {children}
    </main>
  );
}
