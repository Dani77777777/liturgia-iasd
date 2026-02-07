import { ModelForm } from '@/components/liturgia/model-form';

export default function CriarModeloPage() {
  return (
    <div className="container mx-auto py-10 px-4">
      <h1 className="text-3xl font-bold tracking-tight mb-8">Criar Novo Modelo</h1>
      <ModelForm />
    </div>
  );
}
