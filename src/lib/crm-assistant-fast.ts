import { parseIntent, type AssistantIntent } from './crm-assistant-rules'
import { assistantProvider } from './crm-assistant-provider'

export const normalizeCommand = (text: string) => text.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/(.)\1{2,}/g, '$1').trim()

// Only whole, unambiguous commands bypass the model. Compound requests go to it.
export function quickIntent(text: string, history: { role: string; content: string }[] = []): AssistantIntent | null {
  const clean = normalizeCommand(text).replace(/[!?.,]+$/g, '').trim()
  if (/\b(kimsin|hangi model|modelin ne|altyapi|alt yapi|seni kim|kim gelistirdi|yapay zeka modelin)\b/.test(clean) && !/\b(musteri|ilan|kaydet)\b/.test(clean)) return parseIntent({ action: 'chat', question: 'Ben New World için özel geliştirilmiş emlak ve CRM asistanıyım. New World iş akışlarına bağlı çalışırım. ' + (assistantProvider() === 'claude' ? 'Dil altyapımda Anthropic’in Claude modelleri kullanılıyor' : 'Dil altyapımda sunucumuzda çalışan Qwen modelleri ve Ollama kullanılıyor') + '; CRM entegrasyonu ve iş kuralları New World’e özel geliştirilmiştir.' })
  const direct = text.trim().match(/^([\p{L} .'-]{2,120}?)\s+(?:isimli\s+)?m[üu][şs]teriyi\s+kaydet[.!]?$/iu)
  if (direct && !/\b(yeni|bir|bu|su|lutfen|ornek)\b/.test(normalizeCommand(direct[1]))) return parseIntent({ action: 'create_customer', name: direct[1].trim() })
  const complete = text.trim().match(/^([\p{L} .'-]{2,120}?),\s*(\+?[\d ()-]{7,24}),?\s*m[üu][şs]teri(?:si|yi|sini)?(?: olarak)?\s+kaydet[.!]?$/iu)
  if (complete) return parseIntent({ action: 'create_customer', name: complete[1].trim(), phone: complete[2].trim() })
  const last = history.at(-1)
  const previous = history.at(-2)
  const phone = text.trim().match(/^(?:telefonu?\s*:?\s*)?(\+?[\d ()-]{7,24})$/iu)
  if (phone && last?.role === 'assistant' && last.content.includes('telefon numarasını da') && previous?.role === 'user') {
    const pending = quickIntent(previous.content)
    if (pending?.action === 'create_customer') return { ...pending, phone: phone[1].trim() }
  }

  if (/^(merhaba|selam|selam kral|selamun aleykum|hey|gunaydin|iyi aksamlar)$/.test(clean)) return parseIntent({ action: 'chat', question: 'Selam! Buradayım 🙂 Sohbet edebiliriz; müşteri bulabilir, yeni müşteri kaydedebilir veya bir toplantı planlayabiliriz. Ne yapalım?' })
  if (/^(naber|naber kral|nasilsin|ne haber|ne yapiyorsun)$/.test(clean)) return parseIntent({ action: 'chat', question: 'İyiyim kral, buradayım 🙂 Sende ne var ne yok, işler nasıl gidiyor?' })
  if (/^(tesekkurler|tesekkur ederim|sag ol|sagol|eyvallah)$/.test(clean)) return parseIntent({ action: 'chat', question: 'Rica ederim, ne zaman istersen buradayım 🙂' })
  if (/^(yaklasan )?(islerimi|gorevlerimi|toplantilarimi)( goster| listele)?$/.test(clean) || clean === 'islerim') return parseIntent({ action: 'list_tasks' })
  if (/^(?:sen )?(?:bana )?(?:ne(?:ler)? yapabilir(?:sin|siniz)|ne(?:ler)? yapabiliyor(?:sun|sunuz)|neler yaparsin|yeteneklerin(?: neler)?|yardim)(?: kral)?$/.test(clean)) return parseIntent({ action: 'chat', question: 'Müşteri ve taleplerini bulabilir; müşteri kaydı, not ve talep ekleyebilirim. İlanları arar, müşteriye uygun olanları listeler, gönderdiğin fotoğraflarla ilan taslağı hazırlarım. Tapu takibindeki durumları gösterir; müşteri olsun olmasın biriyle toplantı veya hatırlatma planlarım. Sohbet de edebiliriz 🙂 Kayıt değişikliklerini önizlemeden onaylarsın. Silme, para işlemi ve dışarıya mesaj gönderme yapmıyorum.' })
  if (/^(?:bana )?.+(?:isteyen|arayan|ariyan) musterileri (?:bul|goster|listele)$/.test(clean) && !/\b(sonra|ayrica|kaydet|ekle|sil)\b/.test(clean)) return parseIntent({ action: 'search_customers', query: text })
  if (/^(?:mevcut |aktif )?(satilik|kiralik) (?:evleri|ilanlari|daireleri)(?: goster| listele| bul)?$/.test(clean)) return parseIntent({ action: 'search_properties', query: clean.includes('kiralik') ? 'kiralık' : 'satılık' })
  return null
}

export function explicitCustomerCreate(text: string) {
  const clean = normalizeCommand(text)
  return /\b(musteri(?:yi|si|sini|nin)?|kisiyi|kisi|rehbere)\b/.test(clean) && /\b(ekle|kaydet|olustur)(yebilir|ebilir)?\b/.test(clean) && !/\b(sil|silme|kaydetme|ekleme|olusturma|ornegin|ornek)\b/.test(clean)
}

export function validateCustomerInput(intent: AssistantIntent, userTexts: string[]) {
  const source = userTexts.join(' ')
  const normalized = normalizeCommand(source)
  if (!userTexts.some(explicitCustomerCreate)) return 'Müşteri kaydetmemi istiyorsanız adını ve telefonunu yazarak “müşteri olarak kaydet” deyin.'
  if (intent.name.trim().length < 2 || intent.name.length > 120 || !normalized.includes(normalizeCommand(intent.name))) return 'Müşterinin adını ve soyadını yazar mısınız?'
  const digits = intent.phone.replace(/\D/g, '')
  const phones = source.match(/\+?\d[\d ()-]{5,}\d/g) || []
  if (digits.length < 7 || digits.length > 15 || !phones.some(phone => phone.replace(/\D/g, '') === digits)) return `${intent.name} için telefon numarasını da yazar mısınız? CRM kaydında telefon gerekli.`
  if (intent.email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(intent.email) || !source.toLowerCase().includes(intent.email.toLowerCase()))) return 'E-posta adresini kontrol edip tekrar yazar mısınız?'
  if (intent.note && !normalized.includes(normalizeCommand(intent.note))) return 'Kayda eklenecek notu açıkça yazar mısınız?'
  return null
}
