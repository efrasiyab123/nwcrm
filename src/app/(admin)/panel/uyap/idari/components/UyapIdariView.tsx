import UyapIcraView from '../../icra/components/UyapIcraView'

export default function UyapIdariView() {
  return (
    <UyapIcraView
      moduleTitle="İDARİ YARGI – TEK SAYFA MODÜL"
      moduleDescription="Devlet kurumları tarafından taşınmazlara konulan haciz/şerh kayıtlarının takibi, kaldırma sürecinin aşama bazlı yönetimi ve işlem engeli risklerinin izlenmesi bu modül üzerinden yürütülür."
      analysisTabLabel="Kurum Analizi"
      activeTabLabel="Aktif Şerhler"
      removalTabLabel="Kaldırma Süreci"
      resolvedTabLabel="Sonuçlanan"
      createButtonLabel="+ Yeni İdari Kayıt"
      forceProcessKind="IDARI"
      kpiActivePropertyLabel="Aktif İdari Hacizli Taşınmaz"
    />
  )
}
