import { redirect } from 'next/navigation';

/** Old address: "Editar" is now the page of the service. */
export default async function EditarEventoPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/liturgia/evento/${(await params).id}/culto`);
}
