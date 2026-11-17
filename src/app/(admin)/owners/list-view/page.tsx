import { redirect } from 'next/navigation'

// Mal sahipleri artık ayrı bir liste değil: müşteri listesinde "Mal sahibi" rolüyle görünür.
export default function OwnersListPage() {
  redirect('/customers/list-view?rol=OWNER')
}
