import { ApexOptions } from 'apexcharts'

export type StatisticType = {
  icon: string
  title: string
  amount: string
  variant?: string
}

export const salesChart: ApexOptions = {
  chart: {
    height: 341,
    type: 'area',
    dropShadow: {
      enabled: true,
      opacity: 0.2,
      blur: 10,
      left: -7,
      top: 22,
    },
    toolbar: {
      show: false,
    },
  },
  colors: ['#47ad94', '#604ae3'],
  dataLabels: {
    enabled: false,
  },
  stroke: {
    show: true,
    curve: 'smooth',
    width: 2,
    lineCap: 'square',
  },
  series: [
    { name: 'Gider', data: [] },
    { name: 'Gelir', data: [] },
  ],
  labels: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  xaxis: {
    axisBorder: { show: false },
    axisTicks: { show: false },
    crosshairs: { show: true },
    labels: {
      offsetX: 0,
      offsetY: 5,
      style: { fontSize: '12px', cssClass: 'apexcharts-xaxis-title' },
    },
  },
  yaxis: {
    labels: {
      formatter: (value) => `${Math.round(value / 1000)}K`,
      offsetX: -15,
      offsetY: 0,
      style: { fontSize: '12px', cssClass: 'apexcharts-yaxis-title' },
    },
  },
  grid: {
    borderColor: '#191e3a',
    strokeDashArray: 5,
    xaxis: { lines: { show: true } },
    yaxis: { lines: { show: false } },
    padding: { top: -50, right: 0, bottom: 0, left: 5 },
  },
  legend: { show: false },
  fill: {
    type: 'gradient',
    gradient: {
      type: 'vertical',
      shadeIntensity: 1,
      inverseColors: false,
      opacityFrom: 0.12,
      opacityTo: 0.1,
      stops: [100, 100],
    },
  },
  responsive: [
    {
      breakpoint: 575,
      options: {
        legend: { offsetY: -50 },
      },
    },
  ],
}
