import { distanceKm, hasCoordinates } from './geo'
export function orderTour<T extends { latitude: number | null; longitude: number | null }>(items: T[]): T[] {
 const located=items.filter(p=>hasCoordinates(p.latitude,p.longitude)), missing=items.filter(p=>!hasCoordinates(p.latitude,p.longitude))
 const ordered:T[]=[]
 if(located.length)ordered.push(located.shift()!)
 while(located.length){const last=ordered.at(-1)!;located.sort((a,b)=>distanceKm(last.latitude!,last.longitude!,a.latitude!,a.longitude!)-distanceKm(last.latitude!,last.longitude!,b.latitude!,b.longitude!));ordered.push(located.shift()!)}
 return [...ordered,...missing]
}
