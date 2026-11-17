import { redirect } from 'next/navigation'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

// Mal sahibi kaydı müşteri formundan yapılır; eski düzenleme bağlantıları müşteri kartına gider.
export default async function OwnerAddPage({ searchParams }: Props) {
  const params = await searchParams
  const editId = typeof params?.edit === 'string' ? params.edit.trim() : ''
  redirect(editId ? `/customers/details?id=${encodeURIComponent(editId)}&section=edit` : '/customers/add')
}
