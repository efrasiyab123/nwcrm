import SalesWorkspace from '@/components/crm/SalesWorkspace'
export default async function Page({searchParams}:{searchParams:Promise<{propertyId?:string;customerId?:string}>}) { const params=await searchParams; return <SalesWorkspace propertyId={params.propertyId} customerId={params.customerId}/> }
