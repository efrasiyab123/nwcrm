import UyapIcraView from '../../icra/components/UyapIcraView'

export default function UyapSatisView() {
  return (
    <UyapIcraView
      moduleTitle="UYAP SATIŞ İŞLEMLERİ – TEK SAYFA MODÜL"
      moduleDescription="Devlet kurumları tarafından taşınmazlara konulan haciz/şerh kayıtlarının takibi, kaldırma sürecinin aşama bazlı yönetimi ve satışa engel risklerinin izlenmesi bu modül üzerinden yürütülür."
      analysisTabLabel="Kurum Analizi"
      activeTabLabel="Aktif Şerhler"
      removalTabLabel="Kaldırma Süreci"
      resolvedTabLabel="Sonuçlanan"
      createButtonLabel="+ Yeni Satış Hukuk Kaydı"
      forceProcessKind="IDARI"
      kpiActivePropertyLabel="Aktif İdari Hacizli Taşınmaz"
    />
  )
}
