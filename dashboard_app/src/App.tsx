import { useEffect, useMemo, useState } from 'react'
import { parse } from 'papaparse'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import {
  Activity,
  BarChart3,
  CalendarDays,
  Filter,
  Globe2,
  LineChart,
  PieChart as PieChartIcon,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  TrendingUp,
} from 'lucide-react'

type Platform = 'TikTok' | 'Facebook'
type Lang = 'en' | 'vi'
type TabKey = 'story' | 'overview' | 'platform' | 'brand' | 'creative'
type MetricKey =
  | 'spend'
  | 'impressions'
  | 'clicks'
  | 'views'
  | 'engagements'
  | 'actions'
  | 'cpm'
  | 'cpc'
  | 'ctr'
  | 'vtr'

type CsvRow = Record<string, string>

type CampaignRecord = {
  platform: Platform
  date: string
  month: string
  monthKey: string
  brand: string
  objective: string
  creativeName: string
  campaignType: string
  spend: number
  impressions: number
  clicks?: number
  views6s?: number
  views15s?: number
  thruPlays?: number
  engagements?: number
  messages?: number
  pageLikes?: number
  paidFollows?: number
}

type Totals = {
  rows: number
  spend: number
  impressions: number
  clicks: number
  clickSpend: number
  clickImpressions: number
  views: number
  viewImpressions: number
  engagements: number
  engagementSpend: number
  engagementImpressions: number
  actions: number
  actionSpend: number
}

type Filters = {
  platform: 'All' | Platform
  brand: string
  objective: string
  campaignType: string
  creativeSearch: string
  dateStart: string
  dateEnd: string
  metric: MetricKey
}

type GroupPoint = Totals & {
  name: string
  key: string
  value: number
}

const DATA_FILES = {
  TikTok: '/data/Data%20For%20Dashboard%20-%20DUMMY_TT.csv',
  Facebook: '/data/Data%20For%20Dashboard%20-%20DUMMY_FB.csv',
}

const PLATFORM_COLORS: Record<Platform, string> = {
  TikTok: '#171717',
  Facebook: '#2f6fde',
}

const PALETTE = ['#9c6b5b', '#2f6fde', '#0f9f8f', '#d59b36', '#7d5cc7', '#4f7c45', '#d76b87', '#667085']

const COPY = {
  en: {
    appTitle: 'Synthetic Beauty Campaign Dashboard',
    appSubtitle: 'Dummy data only | Premium campaign analytics | Vercel-ready',
    story: 'Story Board',
    overview: 'Executive Overview',
    platform: 'Platform Deep Dive',
    brand: 'Brand & Objective',
    creative: 'Creative Lab',
    language: 'Language',
    filters: 'Filters',
    all: 'All',
    dateStart: 'Start',
    dateEnd: 'End',
    platformFilter: 'Platform',
    brandFilter: 'Brand',
    objectiveFilter: 'Objective',
    campaignFilter: 'Campaign type',
    creativeSearch: 'Search creative',
    metric: 'Metric',
    spend: 'Spend',
    impressions: 'Impressions',
    clicks: 'Clicks',
    views: 'Video views',
    engagements: 'Engagements',
    actions: 'Actions',
    cpm: 'CPM',
    cpc: 'CPC',
    ctr: 'CTR',
    vtr: 'VTR',
    totalSpend: 'Total spend',
    reachScale: 'Impressions',
    traffic: 'Clicks',
    videoDepth: 'Video depth',
    actionBase: 'Actions',
    efficiency: 'Efficiency',
    rows: 'Rows',
    months: 'Months',
    momentum: 'Monthly momentum',
    platformSplit: 'Platform split',
    objectiveMix: 'Objective mix',
    brandContribution: 'Brand contribution',
    platformPacing: 'Platform pacing',
    efficiencyTrend: 'Efficiency trend',
    heatmap: 'Brand x objective heatmap',
    leaderboard: 'Creative leaderboard',
    scatter: 'Spend vs selected metric',
    top: 'Top performers',
    bottom: 'Bottom performers',
    noData: 'No records match the current filters.',
    dummyBadge: 'Synthetic dataset',
    analystNotes: 'Analyst callouts',
    peakMonth: 'Peak month',
    efficientPlatform: 'Most efficient platform',
    leadingBrand: 'Leading brand',
    widestReach: 'Widest reach objective',
    reset: 'Reset',
    tableBrand: 'Brand',
    tableObjective: 'Objective',
    tableCreative: 'Creative',
    tablePlatform: 'Platform',
    tableSpend: 'Spend',
    tableMetric: 'Selected metric',
    tableCpm: 'CPM',
    tableCtr: 'CTR',
    dataScopeTitle: 'Data scope',
    dataScopeBody: 'Bundled dummy CSVs only; no upload, no backend, no raw data path.',
    deployTitle: 'Vercel ready',
    deployBody: 'Root and app configs both build the isolated dashboard app.',
    activeSliceTitle: 'Active slice',
    analystLensTitle: 'Analyst lens',
    analystLensBody: 'Read scale, efficiency, video depth, and action quality together.',
    selectedPeriod: 'Selected period',
    recordsLoaded: 'records loaded',
    funnel: 'Full-funnel quality',
    syntheticGuardrail: 'Privacy guardrail',
    syntheticGuardrailBody: 'This view is generated from synthetic campaign records only.',
  },
  vi: {
    appTitle: 'Dashboard Chiến Dịch Beauty Synthetic',
    appSubtitle: 'Chỉ dùng dữ liệu dummy | Phân tích campaign cao cấp | Sẵn sàng deploy Vercel',
    story: 'Bảng Câu Chuyện',
    overview: 'Tổng Quan Điều Hành',
    platform: 'Đào Sâu Nền Tảng',
    brand: 'Thương Hiệu & Mục Tiêu',
    creative: 'Phòng Lab Creative',
    language: 'Ngôn ngữ',
    filters: 'Bộ lọc',
    all: 'Tất cả',
    dateStart: 'Từ ngày',
    dateEnd: 'Đến ngày',
    platformFilter: 'Nền tảng',
    brandFilter: 'Thương hiệu',
    objectiveFilter: 'Mục tiêu',
    campaignFilter: 'Loại campaign',
    creativeSearch: 'Tìm creative',
    metric: 'Chỉ số',
    spend: 'Chi tiêu',
    impressions: 'Hiển thị',
    clicks: 'Lượt click',
    views: 'Lượt xem video',
    engagements: 'Tương tác',
    actions: 'Hành động',
    cpm: 'CPM',
    cpc: 'CPC',
    ctr: 'CTR',
    vtr: 'VTR',
    totalSpend: 'Tổng chi tiêu',
    reachScale: 'Hiển thị',
    traffic: 'Click',
    videoDepth: 'Độ sâu video',
    actionBase: 'Hành động',
    efficiency: 'Hiệu quả',
    rows: 'Dòng dữ liệu',
    months: 'Tháng',
    momentum: 'Đà tăng theo tháng',
    platformSplit: 'Cơ cấu nền tảng',
    objectiveMix: 'Cơ cấu mục tiêu',
    brandContribution: 'Đóng góp thương hiệu',
    platformPacing: 'Nhịp chạy theo nền tảng',
    efficiencyTrend: 'Xu hướng hiệu quả',
    heatmap: 'Heatmap thương hiệu x mục tiêu',
    leaderboard: 'Xếp hạng creative',
    scatter: 'Chi tiêu vs chỉ số đang chọn',
    top: 'Nhóm dẫn đầu',
    bottom: 'Nhóm cần theo dõi',
    noData: 'Không có dữ liệu phù hợp với bộ lọc hiện tại.',
    dummyBadge: 'Bộ dữ liệu synthetic',
    analystNotes: 'Góc nhìn analyst',
    peakMonth: 'Tháng cao điểm',
    efficientPlatform: 'Nền tảng hiệu quả nhất',
    leadingBrand: 'Thương hiệu dẫn đầu',
    widestReach: 'Mục tiêu tạo reach lớn nhất',
    reset: 'Đặt lại',
    tableBrand: 'Thương hiệu',
    tableObjective: 'Mục tiêu',
    tableCreative: 'Creative',
    tablePlatform: 'Nền tảng',
    tableSpend: 'Chi tiêu',
    tableMetric: 'Chỉ số đã chọn',
    tableCpm: 'CPM',
    tableCtr: 'CTR',
  },
}

const FIXED_VI_COPY: typeof COPY.en = {
  appTitle: 'Dashboard Chiến Dịch Beauty Synthetic',
  appSubtitle: 'Chỉ dùng dữ liệu dummy | Phân tích campaign cao cấp | Sẵn sàng deploy Vercel',
  story: 'Bảng Câu Chuyện',
  overview: 'Tổng Quan Điều Hành',
  platform: 'Đào Sâu Nền Tảng',
  brand: 'Thương Hiệu & Mục Tiêu',
  creative: 'Phòng Lab Creative',
  language: 'Ngôn ngữ',
  filters: 'Bộ lọc',
  all: 'Tất cả',
  dateStart: 'Từ ngày',
  dateEnd: 'Đến ngày',
  platformFilter: 'Nền tảng',
  brandFilter: 'Thương hiệu',
  objectiveFilter: 'Mục tiêu',
  campaignFilter: 'Loại campaign',
  creativeSearch: 'Tìm creative',
  metric: 'Chỉ số',
  spend: 'Chi tiêu',
  impressions: 'Hiển thị',
  clicks: 'Lượt click',
  views: 'Lượt xem video',
  engagements: 'Tương tác',
  actions: 'Hành động',
  cpm: 'CPM',
  cpc: 'CPC',
  ctr: 'CTR',
  vtr: 'VTR',
  totalSpend: 'Tổng chi tiêu',
  reachScale: 'Hiển thị',
  traffic: 'Click',
  videoDepth: 'Độ sâu video',
  actionBase: 'Hành động',
  efficiency: 'Hiệu quả',
  rows: 'Dòng dữ liệu',
  months: 'Tháng',
  momentum: 'Đà tăng theo tháng',
  platformSplit: 'Cơ cấu nền tảng',
  objectiveMix: 'Cơ cấu mục tiêu',
  brandContribution: 'Đóng góp thương hiệu',
  platformPacing: 'Nhịp chạy theo nền tảng',
  efficiencyTrend: 'Xu hướng hiệu quả',
  heatmap: 'Heatmap thương hiệu x mục tiêu',
  leaderboard: 'Xếp hạng creative',
  scatter: 'Chi tiêu vs chỉ số đang chọn',
  top: 'Nhóm dẫn đầu',
  bottom: 'Nhóm cần theo dõi',
  noData: 'Không có dữ liệu phù hợp với bộ lọc hiện tại.',
  dummyBadge: 'Bộ dữ liệu synthetic',
  analystNotes: 'Góc nhìn analyst',
  peakMonth: 'Tháng cao điểm',
  efficientPlatform: 'Nền tảng hiệu quả nhất',
  leadingBrand: 'Thương hiệu dẫn đầu',
  widestReach: 'Mục tiêu tạo reach lớn nhất',
  reset: 'Đặt lại',
  tableBrand: 'Thương hiệu',
  tableObjective: 'Mục tiêu',
  tableCreative: 'Creative',
  tablePlatform: 'Nền tảng',
  tableSpend: 'Chi tiêu',
  tableMetric: 'Chỉ số đã chọn',
  tableCpm: 'CPM',
  tableCtr: 'CTR',
  dataScopeTitle: 'Phạm vi dữ liệu',
  dataScopeBody: 'Chỉ dùng CSV dummy đóng gói; không upload, không backend, không đường dẫn raw data.',
  deployTitle: 'Sẵn sàng Vercel',
  deployBody: 'Config ở root và trong app đều build đúng dashboard tách biệt.',
  activeSliceTitle: 'Lát cắt đang xem',
  analystLensTitle: 'Góc nhìn analyst',
  analystLensBody: 'Đọc đồng thời quy mô, hiệu quả, độ sâu video và chất lượng hành động.',
  selectedPeriod: 'Giai đoạn đang chọn',
  recordsLoaded: 'dòng dữ liệu',
  funnel: 'Chất lượng phễu',
  syntheticGuardrail: 'Chốt an toàn dữ liệu',
  syntheticGuardrailBody: 'Toàn bộ dashboard này chỉ đọc dữ liệu campaign synthetic.',
}

const UI_COPY: Record<Lang, typeof COPY.en> = {
  en: COPY.en,
  vi: FIXED_VI_COPY,
}

const METRICS: { key: MetricKey; labelKey: keyof typeof COPY.en }[] = [
  { key: 'spend', labelKey: 'spend' },
  { key: 'impressions', labelKey: 'impressions' },
  { key: 'clicks', labelKey: 'clicks' },
  { key: 'views', labelKey: 'views' },
  { key: 'engagements', labelKey: 'engagements' },
  { key: 'actions', labelKey: 'actions' },
  { key: 'cpm', labelKey: 'cpm' },
  { key: 'cpc', labelKey: 'cpc' },
  { key: 'ctr', labelKey: 'ctr' },
  { key: 'vtr', labelKey: 'vtr' },
]

const TABS: { key: TabKey; labelKey: keyof typeof COPY.en; icon: typeof BarChart3 }[] = [
  { key: 'story', labelKey: 'story', icon: Sparkles },
  { key: 'overview', labelKey: 'overview', icon: BarChart3 },
  { key: 'platform', labelKey: 'platform', icon: LineChart },
  { key: 'brand', labelKey: 'brand', icon: Table2 },
  { key: 'creative', labelKey: 'creative', icon: Activity },
]

const INITIAL_FILTERS: Filters = {
  platform: 'All',
  brand: 'All',
  objective: 'All',
  campaignType: 'All',
  creativeSearch: '',
  dateStart: '',
  dateEnd: '',
  metric: 'spend',
}

function App() {
  const [language, setLanguage] = useState<Lang>('en')
  const [records, setRecords] = useState<CampaignRecord[]>([])
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState<TabKey>('story')
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS)
  const t = (key: keyof typeof COPY.en) => UI_COPY[language][key]

  useEffect(() => {
    loadRecords()
      .then((nextRecords) => {
        setRecords(nextRecords)
        const dates = nextRecords.map((record) => record.date).sort()
        setFilters((current) => ({
          ...current,
          dateStart: dates[0] ?? '',
          dateEnd: dates.at(-1) ?? '',
        }))
      })
      .catch((error: unknown) => {
        setLoadError(error instanceof Error ? error.message : 'Unable to load dashboard data.')
      })
  }, [])

  const options = useMemo(() => buildOptions(records), [records])

  const filteredRecords = useMemo(() => {
    const search = filters.creativeSearch.trim().toLowerCase()
    return records.filter((record) => {
      if (filters.platform !== 'All' && record.platform !== filters.platform) return false
      if (filters.brand !== 'All' && record.brand !== filters.brand) return false
      if (filters.objective !== 'All' && record.objective !== filters.objective) return false
      if (filters.campaignType !== 'All' && record.campaignType !== filters.campaignType) return false
      if (filters.dateStart && record.date < filters.dateStart) return false
      if (filters.dateEnd && record.date > filters.dateEnd) return false
      if (search && !record.creativeName.toLowerCase().includes(search)) return false
      return true
    })
  }, [filters, records])

  const totals = useMemo(() => aggregate(filteredRecords), [filteredRecords])
  const metricLabel = t(METRICS.find((metric) => metric.key === filters.metric)?.labelKey ?? 'spend')

  const updateFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  const resetFilters = () => {
    const dates = records.map((record) => record.date).sort()
    setFilters({
      ...INITIAL_FILTERS,
      dateStart: dates[0] ?? '',
      dateEnd: dates.at(-1) ?? '',
    })
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <div className="eyebrow">
            <Sparkles size={15} />
            <span>{t('dummyBadge')}</span>
          </div>
          <h1>{t('appTitle')}</h1>
          <p>{t('appSubtitle')}</p>
        </div>
        <div className="topbar-actions">
          <button className="icon-button" title={t('language')} onClick={() => setLanguage(language === 'en' ? 'vi' : 'en')}>
            <Globe2 size={18} />
            <span>{language.toUpperCase()}</span>
          </button>
          <button className="icon-button ghost" title={t('reset')} onClick={resetFilters}>
            <Filter size={18} />
            <span>{t('reset')}</span>
          </button>
        </div>
      </header>

      <section className="filter-panel" aria-label={t('filters')}>
        <SelectControl label={t('platformFilter')} value={filters.platform} onChange={(value) => updateFilter('platform', value as Filters['platform'])} options={['All', 'TikTok', 'Facebook']} allLabel={t('all')} />
        <SelectControl label={t('brandFilter')} value={filters.brand} onChange={(value) => updateFilter('brand', value)} options={options.brands} allLabel={t('all')} />
        <SelectControl label={t('objectiveFilter')} value={filters.objective} onChange={(value) => updateFilter('objective', value)} options={options.objectives} allLabel={t('all')} />
        <SelectControl label={t('campaignFilter')} value={filters.campaignType} onChange={(value) => updateFilter('campaignType', value)} options={options.campaignTypes} allLabel={t('all')} />
        <label className="field">
          <span>{t('dateStart')}</span>
          <input type="date" value={filters.dateStart} onChange={(event) => updateFilter('dateStart', event.target.value)} />
        </label>
        <label className="field">
          <span>{t('dateEnd')}</span>
          <input type="date" value={filters.dateEnd} onChange={(event) => updateFilter('dateEnd', event.target.value)} />
        </label>
        <SelectControl label={t('metric')} value={filters.metric} onChange={(value) => updateFilter('metric', value as MetricKey)} options={METRICS.map((metric) => metric.key)} allLabel={t('all')} labels={Object.fromEntries(METRICS.map((metric) => [metric.key, t(metric.labelKey)]))} hideAll />
        <label className="field search-field">
          <span>{t('creativeSearch')}</span>
          <div className="search-box">
            <Search size={16} />
            <input value={filters.creativeSearch} onChange={(event) => updateFilter('creativeSearch', event.target.value)} placeholder={t('creativeSearch')} />
          </div>
        </label>
      </section>

      <ContextRail records={records} filteredRecords={filteredRecords} metricLabel={metricLabel} language={language} t={t} />

      <nav className="tabs" aria-label="Dashboard tabs">
        {TABS.map((tab) => {
          const Icon = tab.icon
          return (
            <button key={tab.key} className={activeTab === tab.key ? 'active' : ''} onClick={() => setActiveTab(tab.key)}>
              <Icon size={17} />
              <span>{t(tab.labelKey)}</span>
            </button>
          )
        })}
      </nav>

      {loadError ? <EmptyState message={loadError} /> : null}
      {!loadError && filteredRecords.length === 0 ? <EmptyState message={t('noData')} /> : null}
      {!loadError && filteredRecords.length > 0 ? (
        <DashboardTab
          activeTab={activeTab}
          records={filteredRecords}
          totals={totals}
          metric={filters.metric}
          metricLabel={metricLabel}
          language={language}
          t={t}
        />
      ) : null}
    </main>
  )
}

function ContextRail({
  records,
  filteredRecords,
  metricLabel,
  language,
  t,
}: {
  records: CampaignRecord[]
  filteredRecords: CampaignRecord[]
  metricLabel: string
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  const period = dateRangeLabel(filteredRecords, language)
  const share = records.length > 0 ? filteredRecords.length / records.length : 0
  const cards = [
    {
      icon: <ShieldCheck size={18} />,
      label: t('dataScopeTitle'),
      value: t('syntheticGuardrail'),
      detail: t('dataScopeBody'),
    },
    {
      icon: <Rocket size={18} />,
      label: t('deployTitle'),
      value: 'Vercel',
      detail: t('deployBody'),
    },
    {
      icon: <CalendarDays size={18} />,
      label: t('activeSliceTitle'),
      value: `${formatInteger(filteredRecords.length, language)} / ${formatInteger(records.length, language)}`,
      detail: `${t('selectedPeriod')}: ${period} | ${formatPercent(share, language)} ${t('recordsLoaded')}`,
    },
    {
      icon: <Activity size={18} />,
      label: t('analystLensTitle'),
      value: metricLabel,
      detail: t('analystLensBody'),
    },
  ]

  return (
    <section className="context-rail">
      {cards.map((card) => (
        <article className="context-card" key={card.label}>
          <div>{card.icon}</div>
          <span>{card.label}</span>
          <strong>{card.value}</strong>
          <p>{card.detail}</p>
        </article>
      ))}
    </section>
  )
}

function DashboardTab({
  activeTab,
  records,
  totals,
  metric,
  metricLabel,
  language,
  t,
}: {
  activeTab: TabKey
  records: CampaignRecord[]
  totals: Totals
  metric: MetricKey
  metricLabel: string
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  if (activeTab === 'story') {
    return <StoryBoard records={records} totals={totals} metric={metric} metricLabel={metricLabel} language={language} t={t} />
  }
  if (activeTab === 'overview') {
    return <ExecutiveOverview records={records} totals={totals} metric={metric} metricLabel={metricLabel} language={language} t={t} />
  }
  if (activeTab === 'platform') {
    return <PlatformDeepDive records={records} metric={metric} metricLabel={metricLabel} language={language} t={t} />
  }
  if (activeTab === 'brand') {
    return <BrandObjective records={records} metric={metric} metricLabel={metricLabel} language={language} t={t} />
  }
  return <CreativeLab records={records} metric={metric} metricLabel={metricLabel} language={language} t={t} />
}

function StoryBoard({
  records,
  totals,
  metric,
  metricLabel,
  language,
  t,
}: {
  records: CampaignRecord[]
  totals: Totals
  metric: MetricKey
  metricLabel: string
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  const monthly = aggregateBy(records, (record) => record.monthKey, (items) => monthName(items[0].date, language), metric).sort((a, b) =>
    a.key.localeCompare(b.key),
  )
  const platformData = aggregateBy(records, (record) => record.platform, (items) => items[0].platform, metric)
  const objectiveData = aggregateBy(records, (record) => record.objective, (items) => items[0].objective, 'impressions').slice(0, 8)
  const notes = buildInsights(records, language, t)

  return (
    <section className="tab-grid story-grid">
      <KpiStrip totals={totals} language={language} t={t} />
      <ChartCard title={t('momentum')} icon={<TrendingUp size={18} />}>
        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} />
            <YAxis yAxisId="left" tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <YAxis yAxisId="right" orientation="right" tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value, name) => tooltipValue(value, String(name), language)} />
            <Legend />
            <Area yAxisId="left" type="monotone" dataKey="spend" name={t('spend')} fill="#eadfd6" stroke="#9c6b5b" strokeWidth={2} />
            <Line yAxisId="right" type="monotone" dataKey="impressions" name={t('impressions')} stroke="#2f6fde" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('platformSplit')} icon={<PieChartIcon size={18} />}>
        <ResponsiveContainer width="100%" height={320}>
          <PieChart>
            <Pie data={platformData} dataKey="value" nameKey="name" innerRadius={68} outerRadius={108} paddingAngle={3}>
              {platformData.map((entry) => (
                <Cell key={entry.key} fill={PLATFORM_COLORS[entry.name as Platform] ?? '#9c6b5b'} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => formatMetric(Number(value), metric, language)} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('analystNotes')} icon={<Sparkles size={18} />}>
        <div className="insight-list">
          {notes.map((note) => (
            <article className="insight" key={note.label}>
              <span>{note.label}</span>
              <strong>{note.value}</strong>
              <p>{note.detail}</p>
            </article>
          ))}
        </div>
      </ChartCard>
      <ChartCard title={`${t('objectiveMix')} | ${metricLabel}`} icon={<BarChart3 size={18} />}>
        <ResponsiveContainer width="100%" height={320}>
          <BarChart data={objectiveData} layout="vertical" margin={{ left: 12, right: 24 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" width={126} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => formatMetric(Number(value), 'impressions', language)} />
            <Bar dataKey="value" radius={[0, 8, 8, 0]} fill="#0f9f8f" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('funnel')} icon={<ShieldCheck size={18} />} wide>
        <FunnelPanel totals={totals} language={language} t={t} />
      </ChartCard>
    </section>
  )
}

function ExecutiveOverview({
  records,
  totals,
  metric,
  metricLabel,
  language,
  t,
}: {
  records: CampaignRecord[]
  totals: Totals
  metric: MetricKey
  metricLabel: string
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  const monthly = aggregateBy(records, (record) => record.monthKey, (items) => monthName(items[0].date, language), metric).sort((a, b) =>
    a.key.localeCompare(b.key),
  )
  const objectives = aggregateBy(records, (record) => record.objective, (items) => items[0].objective, metric).slice(0, 10)
  const brands = aggregateBy(records, (record) => record.brand, (items) => items[0].brand, metric).slice(0, 8)

  return (
    <section className="tab-grid">
      <KpiStrip totals={totals} language={language} t={t} />
      <ChartCard title={`${t('momentum')} | ${metricLabel}`} icon={<TrendingUp size={18} />}>
        <ResponsiveContainer width="100%" height={330}>
          <AreaChart data={monthly}>
            <defs>
              <linearGradient id="metricFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#9c6b5b" stopOpacity={0.42} />
                <stop offset="95%" stopColor="#9c6b5b" stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} />
            <YAxis tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => formatMetric(Number(value), metric, language)} />
            <Area type="monotone" dataKey="value" name={metricLabel} fill="url(#metricFill)" stroke="#9c6b5b" strokeWidth={3} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('objectiveMix')} icon={<BarChart3 size={18} />}>
        <ResponsiveContainer width="100%" height={330}>
          <BarChart data={objectives}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" interval={0} angle={-22} textAnchor="end" height={70} tickLine={false} axisLine={false} />
            <YAxis tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => formatMetric(Number(value), metric, language)} />
            <Bar dataKey="value" fill="#2f6fde" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('brandContribution')} icon={<Table2 size={18} />}>
        <RankTable rows={brands} metric={metric} language={language} t={t} />
      </ChartCard>
    </section>
  )
}

function PlatformDeepDive({
  records,
  metric,
  metricLabel,
  language,
  t,
}: {
  records: CampaignRecord[]
  metric: MetricKey
  metricLabel: string
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  const platformRows = aggregateBy(records, (record) => record.platform, (items) => items[0].platform, metric)
  const trend = platformTrend(records, metric)

  return (
    <section className="tab-grid">
      <ChartCard title={`${t('platformPacing')} | ${metricLabel}`} icon={<LineChart size={18} />}>
        <ResponsiveContainer width="100%" height={360}>
          <ComposedChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} />
            <YAxis tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => formatMetric(Number(value), metric, language)} />
            <Legend />
            <Area type="monotone" dataKey="TikTok" fill="#ded7cf" stroke="#171717" strokeWidth={2} />
            <Line type="monotone" dataKey="Facebook" stroke="#2f6fde" strokeWidth={3} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('efficiencyTrend')} icon={<Activity size={18} />}>
        <ResponsiveContainer width="100%" height={360}>
          <BarChart data={platformRows}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tickLine={false} axisLine={false} />
            <YAxis tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => formatMetric(Number(value), metric, language)} />
            <Bar dataKey="value" radius={[8, 8, 0, 0]}>
              {platformRows.map((entry) => (
                <Cell key={entry.key} fill={PLATFORM_COLORS[entry.name as Platform] ?? '#9c6b5b'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('platform')} icon={<Table2 size={18} />}>
        <MetricTable rows={platformRows} metric={metric} language={language} t={t} />
      </ChartCard>
    </section>
  )
}

function BrandObjective({
  records,
  metric,
  metricLabel,
  language,
  t,
}: {
  records: CampaignRecord[]
  metric: MetricKey
  metricLabel: string
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  const brands = aggregateBy(records, (record) => record.brand, (items) => items[0].brand, metric).slice(0, 10)
  const objectives = aggregateBy(records, (record) => record.objective, (items) => items[0].objective, metric).slice(0, 10)
  const heatmap = buildHeatmap(records, metric)

  return (
    <section className="tab-grid">
      <ChartCard title={`${t('brandContribution')} | ${metricLabel}`} icon={<BarChart3 size={18} />}>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={brands} layout="vertical" margin={{ left: 18, right: 26 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" width={126} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => formatMetric(Number(value), metric, language)} />
            <Bar dataKey="value" fill="#9c6b5b" radius={[0, 8, 8, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('objectiveMix')} icon={<PieChartIcon size={18} />}>
        <ResponsiveContainer width="100%" height={350}>
          <PieChart>
            <Pie data={objectives} dataKey="value" nameKey="name" outerRadius={120}>
              {objectives.map((entry, index) => (
                <Cell key={entry.key} fill={PALETTE[index % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => formatMetric(Number(value), metric, language)} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={`${t('heatmap')} | ${metricLabel}`} icon={<Table2 size={18} />} wide>
        <HeatmapTable data={heatmap} metric={metric} language={language} />
      </ChartCard>
    </section>
  )
}

function CreativeLab({
  records,
  metric,
  metricLabel,
  language,
  t,
}: {
  records: CampaignRecord[]
  metric: MetricKey
  metricLabel: string
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  const creatives = aggregateCreatives(records, metric)
  const topRows = creatives.slice(0, 12)
  const bottomRows = [...creatives].reverse().slice(0, 8)
  const scatterRows = creatives.slice(0, 120).map((creative) => ({
    ...creative,
    x: creative.spend,
    y: creative.value,
    z: Math.max(30, Math.min(900, creative.impressions / 10000)),
  }))

  return (
    <section className="tab-grid">
      <ChartCard title={`${t('scatter')} | ${metricLabel}`} icon={<Activity size={18} />}>
        <ResponsiveContainer width="100%" height={360}>
          <ScatterChart margin={{ top: 20, right: 26, bottom: 20, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" dataKey="x" name={t('spend')} tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <YAxis type="number" dataKey="y" name={metricLabel} tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
            <ZAxis type="number" dataKey="z" range={[50, 520]} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(value, name) => tooltipValue(value, String(name), language)} />
            <Scatter data={scatterRows} fill="#9c6b5b" />
          </ScatterChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard title={t('leaderboard')} icon={<Table2 size={18} />} wide>
        <CreativeTable rows={topRows} metric={metric} language={language} t={t} />
      </ChartCard>
      <ChartCard title={t('bottom')} icon={<Activity size={18} />}>
        <RankTable rows={bottomRows} metric={metric} language={language} t={t} />
      </ChartCard>
    </section>
  )
}

function KpiStrip({ totals, language, t }: { totals: Totals; language: Lang; t: (key: keyof typeof COPY.en) => string }) {
  const cards = [
    { label: t('totalSpend'), value: formatMoney(totals.spend, language), detail: `${t('rows')}: ${formatInteger(totals.rows, language)}` },
    { label: t('reachScale'), value: formatInteger(totals.impressions, language), detail: `CPM ${formatMoney(rate(totals.spend * 1000, totals.impressions), language)}` },
    { label: t('traffic'), value: formatInteger(totals.clicks, language), detail: `CTR ${formatPercent(rate(totals.clicks, totals.clickImpressions), language)}` },
    { label: t('videoDepth'), value: formatInteger(totals.views, language), detail: `VTR ${formatPercent(rate(totals.views, totals.viewImpressions), language)}` },
    { label: t('actionBase'), value: formatInteger(totals.actions, language), detail: `CPA ${formatMoney(rate(totals.actionSpend, totals.actions), language)}` },
  ]

  return (
    <section className="kpi-strip">
      {cards.map((card) => (
        <article className="kpi-card" key={card.label}>
          <span>{card.label}</span>
          <strong>{card.value}</strong>
          <small>{card.detail}</small>
        </article>
      ))}
    </section>
  )
}

function FunnelPanel({ totals, language, t }: { totals: Totals; language: Lang; t: (key: keyof typeof COPY.en) => string }) {
  const steps = [
    { label: t('spend'), value: totals.spend, display: formatMoney(totals.spend, language) },
    { label: t('impressions'), value: totals.impressions, display: formatInteger(totals.impressions, language) },
    { label: t('clicks'), value: totals.clicks, display: formatInteger(totals.clicks, language) },
    { label: t('views'), value: totals.views, display: formatInteger(totals.views, language) },
    { label: t('actions'), value: totals.actions, display: formatInteger(totals.actions, language) },
  ]
  const max = Math.max(...steps.map((step) => step.value), 1)

  return (
    <div className="funnel-panel">
      <div className="funnel-copy">
        <span>{t('syntheticGuardrail')}</span>
        <strong>{t('syntheticGuardrailBody')}</strong>
        <p>{t('analystLensBody')}</p>
      </div>
      <div className="funnel-bars">
        {steps.map((step) => (
          <div className="funnel-step" key={step.label}>
            <div className="funnel-label">
              <span>{step.label}</span>
              <strong>{step.display}</strong>
            </div>
            <div className="funnel-track">
              <div style={{ width: `${Math.max(4, (step.value / max) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ChartCard({ title, icon, children, wide = false }: { title: string; icon: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <section className={wide ? 'chart-card wide' : 'chart-card'}>
      <header>
        <div>
          {icon}
          <h2>{title}</h2>
        </div>
      </header>
      {children}
    </section>
  )
}

function SelectControl({
  label,
  value,
  onChange,
  options,
  allLabel,
  labels = {},
  hideAll = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  allLabel: string
  labels?: Record<string, string>
  hideAll?: boolean
}) {
  const renderedOptions = hideAll ? options : ['All', ...options.filter((option) => option !== 'All')]
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {renderedOptions.map((option) => (
          <option value={option} key={option}>
            {option === 'All' ? allLabel : labels[option] ?? option}
          </option>
        ))}
      </select>
    </label>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <section className="empty-state">
      <Sparkles size={22} />
      <p>{message}</p>
    </section>
  )
}

function RankTable({ rows, metric, language, t }: { rows: GroupPoint[]; metric: MetricKey; language: Lang; t: (key: keyof typeof COPY.en) => string }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t('tableBrand')}</th>
            <th>{t('tableMetric')}</th>
            <th>{t('tableSpend')}</th>
            <th>{t('tableCpm')}</th>
            <th>{t('tableCtr')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.name}</td>
              <td>{formatMetric(row.value, metric, language)}</td>
              <td>{formatMoney(row.spend, language)}</td>
              <td>{formatMoney(metricValue(row, 'cpm'), language)}</td>
              <td>{formatPercent(metricValue(row, 'ctr'), language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function MetricTable({ rows, metric, language, t }: { rows: GroupPoint[]; metric: MetricKey; language: Lang; t: (key: keyof typeof COPY.en) => string }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t('tablePlatform')}</th>
            <th>{t('tableMetric')}</th>
            <th>{t('impressions')}</th>
            <th>{t('clicks')}</th>
            <th>{t('views')}</th>
            <th>{t('actions')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.name}</td>
              <td>{formatMetric(row.value, metric, language)}</td>
              <td>{formatInteger(row.impressions, language)}</td>
              <td>{formatInteger(row.clicks, language)}</td>
              <td>{formatInteger(row.views, language)}</td>
              <td>{formatInteger(row.actions, language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CreativeTable({
  rows,
  metric,
  language,
  t,
}: {
  rows: (GroupPoint & { platform: string; brand: string; objective: string; creativeName: string })[]
  metric: MetricKey
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t('tableCreative')}</th>
            <th>{t('tablePlatform')}</th>
            <th>{t('tableBrand')}</th>
            <th>{t('tableObjective')}</th>
            <th>{t('tableMetric')}</th>
            <th>{t('tableSpend')}</th>
            <th>{t('tableCtr')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.creativeName}</td>
              <td>{row.platform}</td>
              <td>{row.brand}</td>
              <td>{row.objective}</td>
              <td>{formatMetric(row.value, metric, language)}</td>
              <td>{formatMoney(row.spend, language)}</td>
              <td>{formatPercent(metricValue(row, 'ctr'), language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function HeatmapTable({ data, metric, language }: { data: { brands: string[]; objectives: string[]; values: Record<string, number>; max: number }; metric: MetricKey; language: Lang }) {
  return (
    <div className="heatmap-wrap">
      <div className="heatmap-grid" style={{ gridTemplateColumns: `150px repeat(${data.objectives.length}, minmax(92px, 1fr))` }}>
        <div className="heat-head" />
        {data.objectives.map((objective) => (
          <div className="heat-head" key={objective}>
            {objective}
          </div>
        ))}
        {data.brands.map((brand) => (
          <div className="heat-row" key={brand}>
            <div className="heat-brand">{brand}</div>
            {data.objectives.map((objective) => {
              const value = data.values[`${brand}__${objective}`] ?? 0
              const intensity = data.max > 0 ? Math.max(0.08, value / data.max) : 0
              return (
                <div className="heat-cell" key={`${brand}-${objective}`} style={{ backgroundColor: `rgba(156, 107, 91, ${intensity})` }}>
                  {value > 0 ? formatMetric(value, metric, language) : ''}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

async function loadRecords() {
  const [tikTokRows, facebookRows] = await Promise.all([
    loadCsv(DATA_FILES.TikTok, 'TikTok'),
    loadCsv(DATA_FILES.Facebook, 'Facebook'),
  ])
  return [...tikTokRows, ...facebookRows].sort((a, b) => a.date.localeCompare(b.date))
}

function loadCsv(path: string, platform: Platform) {
  return new Promise<CampaignRecord[]>((resolve, reject) => {
    parse<CsvRow>(path, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (results) => resolve(results.data.map((row) => normalizeRow(row, platform)).filter(Boolean)),
      error: (error: Error) => reject(error),
    })
  })
}

function normalizeRow(row: CsvRow, platform: Platform): CampaignRecord {
  const date = row.Day
  const base = {
    platform,
    date,
    month: row.Month,
    monthKey: date.slice(0, 7),
    brand: row.Brand,
    objective: row['Objective Edited'],
    creativeName: row['Creative Name'],
    campaignType: row['Camp Type'],
  }

  if (platform === 'TikTok') {
    return {
      ...base,
      spend: numeric(row['Net cost']) ?? 0,
      impressions: numeric(row.Impressions) ?? 0,
      clicks: numeric(row.Clicks) ?? 0,
      views6s: numeric(row['View 6s']) ?? 0,
      views15s: numeric(row['View 15s']) ?? 0,
      paidFollows: numeric(row['Paid Follows']) ?? 0,
    }
  }

  return {
    ...base,
    spend: numeric(row['Amount Spent']) ?? 0,
    impressions: numeric(row.Impressions) ?? 0,
    clicks: numeric(row['Link Clicks']),
    engagements: numeric(row['Post Engagement']),
    thruPlays: numeric(row.ThruPlays),
    messages: numeric(row['Messaging Conversations Started']),
    pageLikes: numeric(row['Page Likes']),
  }
}

function numeric(value: string | undefined) {
  const trimmed = (value ?? '').replace(/,/g, '').trim()
  if (!trimmed) return undefined
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : undefined
}

function buildOptions(records: CampaignRecord[]) {
  return {
    brands: unique(records.map((record) => record.brand)),
    objectives: unique(records.map((record) => record.objective)),
    campaignTypes: unique(records.map((record) => record.campaignType)),
  }
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
}

function aggregate(records: CampaignRecord[]): Totals {
  return records.reduce<Totals>(
    (totals, record) => {
      const video = videoViews(record)
      const action = actions(record)
      totals.rows += 1
      totals.spend += record.spend
      totals.impressions += record.impressions
      if (record.clicks !== undefined) {
        totals.clicks += record.clicks
        totals.clickSpend += record.spend
        totals.clickImpressions += record.impressions
      }
      if (video !== undefined) {
        totals.views += video
        totals.viewImpressions += record.impressions
      }
      if (record.engagements !== undefined) {
        totals.engagements += record.engagements
        totals.engagementSpend += record.spend
        totals.engagementImpressions += record.impressions
      }
      if (action !== undefined) {
        totals.actions += action
        totals.actionSpend += record.spend
      }
      return totals
    },
    {
      rows: 0,
      spend: 0,
      impressions: 0,
      clicks: 0,
      clickSpend: 0,
      clickImpressions: 0,
      views: 0,
      viewImpressions: 0,
      engagements: 0,
      engagementSpend: 0,
      engagementImpressions: 0,
      actions: 0,
      actionSpend: 0,
    },
  )
}

function aggregateBy(records: CampaignRecord[], keyer: (record: CampaignRecord) => string, namer: (records: CampaignRecord[]) => string, metric: MetricKey) {
  const groups = new Map<string, CampaignRecord[]>()
  records.forEach((record) => {
    const key = keyer(record)
    groups.set(key, [...(groups.get(key) ?? []), record])
  })
  return [...groups.entries()]
    .map(([key, items]) => {
      const totals = aggregate(items)
      return {
        ...totals,
        key,
        name: namer(items),
        value: metricValue(totals, metric),
      }
    })
    .sort((a, b) => b.value - a.value)
}

function platformTrend(records: CampaignRecord[], metric: MetricKey) {
  const months = aggregateBy(records, (record) => record.monthKey, (items) => monthName(items[0].date, 'en'), metric)
    .map((month) => month.key)
    .sort()
  return months.map((monthKey) => {
    const monthRecords = records.filter((record) => record.monthKey === monthKey)
    return {
      name: monthName(`${monthKey}-01`, 'en'),
      TikTok: metricValue(aggregate(monthRecords.filter((record) => record.platform === 'TikTok')), metric),
      Facebook: metricValue(aggregate(monthRecords.filter((record) => record.platform === 'Facebook')), metric),
    }
  })
}

function aggregateCreatives(records: CampaignRecord[], metric: MetricKey) {
  const groups = new Map<string, CampaignRecord[]>()
  records.forEach((record) => {
    const key = `${record.platform}__${record.brand}__${record.objective}__${record.creativeName}`
    groups.set(key, [...(groups.get(key) ?? []), record])
  })
  return [...groups.entries()]
    .map(([key, items]) => {
      const totals = aggregate(items)
      const first = items[0]
      return {
        ...totals,
        key,
        name: first.creativeName,
        creativeName: first.creativeName,
        platform: first.platform,
        brand: first.brand,
        objective: first.objective,
        value: metricValue(totals, metric),
      }
    })
    .sort((a, b) => b.value - a.value)
}

function buildHeatmap(records: CampaignRecord[], metric: MetricKey) {
  const brands = aggregateBy(records, (record) => record.brand, (items) => items[0].brand, metric)
    .slice(0, 8)
    .map((row) => row.name)
  const objectives = aggregateBy(records, (record) => record.objective, (items) => items[0].objective, metric)
    .slice(0, 8)
    .map((row) => row.name)
  const values: Record<string, number> = {}
  brands.forEach((brand) => {
    objectives.forEach((objective) => {
      const value = metricValue(aggregate(records.filter((record) => record.brand === brand && record.objective === objective)), metric)
      values[`${brand}__${objective}`] = value
    })
  })
  return { brands, objectives, values, max: Math.max(...Object.values(values), 0) }
}

function buildInsights(records: CampaignRecord[], language: Lang, t: (key: keyof typeof COPY.en) => string) {
  const byMonth = aggregateBy(records, (record) => record.monthKey, (items) => monthName(items[0].date, language), 'spend')
  const byPlatform = aggregateBy(records, (record) => record.platform, (items) => items[0].platform, 'cpm')
  const byBrand = aggregateBy(records, (record) => record.brand, (items) => items[0].brand, 'views')
  const byObjective = aggregateBy(records, (record) => record.objective, (items) => items[0].objective, 'impressions')
  const efficient = [...byPlatform].sort((a, b) => metricValue(a, 'cpm') - metricValue(b, 'cpm'))[0]

  return [
    {
      label: t('peakMonth'),
      value: byMonth[0]?.name ?? '-',
      detail: formatMoney(byMonth[0]?.spend ?? 0, language),
    },
    {
      label: t('efficientPlatform'),
      value: efficient?.name ?? '-',
      detail: `CPM ${formatMoney(metricValue(efficient ?? aggregate([]), 'cpm'), language)}`,
    },
    {
      label: t('leadingBrand'),
      value: byBrand[0]?.name ?? '-',
      detail: formatInteger(byBrand[0]?.views ?? 0, language),
    },
    {
      label: t('widestReach'),
      value: byObjective[0]?.name ?? '-',
      detail: formatInteger(byObjective[0]?.impressions ?? 0, language),
    },
  ]
}

function videoViews(record: CampaignRecord) {
  if (record.platform === 'TikTok') return record.views15s ?? record.views6s
  return record.thruPlays
}

function actions(record: CampaignRecord) {
  const values = [record.messages, record.pageLikes, record.paidFollows].filter((value) => value !== undefined)
  if (values.length === 0) return undefined
  return values.reduce((sum, value) => sum + (value ?? 0), 0)
}

function metricValue(totals: Totals, metric: MetricKey) {
  switch (metric) {
    case 'spend':
      return totals.spend
    case 'impressions':
      return totals.impressions
    case 'clicks':
      return totals.clicks
    case 'views':
      return totals.views
    case 'engagements':
      return totals.engagements
    case 'actions':
      return totals.actions
    case 'cpm':
      return rate(totals.spend * 1000, totals.impressions)
    case 'cpc':
      return rate(totals.clickSpend, totals.clicks)
    case 'ctr':
      return rate(totals.clicks, totals.clickImpressions)
    case 'vtr':
      return rate(totals.views, totals.viewImpressions)
  }
}

function rate(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : 0
}

function dateRangeLabel(records: CampaignRecord[], language: Lang) {
  if (records.length === 0) return '-'
  const dates = records.map((record) => record.date).sort()
  return `${shortDate(dates[0], language)} - ${shortDate(dates.at(-1) ?? dates[0], language)}`
}

function shortDate(date: string, language: Lang) {
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  }).format(new Date(`${date}T00:00:00`))
}

function monthName(date: string, language: Lang) {
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', { month: 'short', year: '2-digit' }).format(new Date(`${date}T00:00:00`))
}

function formatMetric(value: number, metric: MetricKey, language: Lang) {
  if (metric === 'spend' || metric === 'cpm' || metric === 'cpc') return formatMoney(value, language)
  if (metric === 'ctr' || metric === 'vtr') return formatPercent(value, language)
  return formatInteger(value, language)
}

function tooltipValue(value: unknown, name: string, language: Lang) {
  const numericValue = Number(value)
  if (name.toLowerCase().includes('ctr') || name.toLowerCase().includes('vtr')) return formatPercent(numericValue, language)
  if (name.toLowerCase().includes('spend') || name.toLowerCase().includes('cpm') || name.toLowerCase().includes('cpc')) return formatMoney(numericValue, language)
  return formatInteger(numericValue, language)
}

function formatMoney(value: number, language: Lang) {
  return `${compact(value, language)} VND`
}

function formatPercent(value: number, language: Lang) {
  return new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', { style: 'percent', maximumFractionDigits: 2 }).format(value)
}

function formatInteger(value: number, language: Lang) {
  return new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 0 }).format(Math.round(value))
}

function compact(value: number, language: Lang) {
  return new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

export default App
