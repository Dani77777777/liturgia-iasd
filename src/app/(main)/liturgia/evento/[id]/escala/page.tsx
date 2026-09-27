import { redirect } from 'next/navigation';

// Old duplicate of the public share page — kept only so existing links still work.
export default async function EscalaRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/share/${id}`);
}
