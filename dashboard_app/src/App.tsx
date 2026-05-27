import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { parse } from 'papaparse'
import { toPng } from 'html-to-image'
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
  Download,
  Filter,
  Globe2,
  LineChart,
  PieChart as PieChartIcon,
  Rocket,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Target,
  TrendingUp,
} from 'lucide-react'

type Platform = 'TikTok' | 'Facebook'
type Lang = 'en' | 'vi'
type TabKey = 'story' | 'overview' | 'platform' | 'brand' | 'creative' | 'planning'
type PlanningMode = 'budget' | 'goal' | 'creative'
type BenchmarkMode = 'filtered' | 'all'
type SimulationMode = 'scenario' | 'monteCarlo' | 'both'
type ForecastScenarioName = 'downside' | 'base' | 'upside'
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

type ForecastAssumptions = {
  planningMode: PlanningMode
  benchmarkMode: BenchmarkMode
  simulationMode: SimulationMode
  budget: number
  duration: number
  startDate: string
  tiktokShare: number
  creativeCount: number
  cpmLift: number
  ctrLift: number
  vtrLift: number
  engagementLift: number
  actionLift: number
  riskLevel: number
  goalMetric: MetricKey
  goalValue: number
  objectiveMix: Record<string, number>
  advancedOverrides: Record<string, ForecastOverride>
}

type ForecastOverride = {
  spendShare?: number
  cpm?: number
  ctr?: number
  vtr?: number
  engagementRate?: number
  actionRate?: number
}

type ForecastBenchmark = {
  key: string
  platform: Platform
  objective: string
  spendShare: number
  cpm: number
  ctr: number
  vtr: number
  engagementRate: number
  actionRate: number
}

type ForecastScenario = Totals & {
  scenario: ForecastScenarioName
  budget: number
  probabilityToTarget: number
  creativeScore: number
}

type ForecastRow = {
  date: string
  scenario: ForecastScenarioName
  platform: Platform
  objective: string
  spend: number
  impressions: number
  clicks: number
  views: number
  engagements: number
  actions: number
}

type MonteCarloSummary = {
  p10: number
  p50: number
  p90: number
  probabilityToTarget: number
}

type ForecastResult = {
  rows: ForecastRow[]
  scenarios: ForecastScenario[]
  monteCarlo: MonteCarloSummary
  benchmarks: ForecastBenchmark[]
  effectiveBudget: number
  creativeScore: number
  recommendationNotes: string[]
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
    planning: 'Planning',
    planningTitle: 'Next campaign planner',
    planningSubtitle: 'Simulate budget, goal, and creative plans from synthetic benchmarks only.',
    planningMode: 'Planning mode',
    budgetMode: 'Budget',
    goalMode: 'Goal',
    creativeMode: 'Creative',
    benchmarkSource: 'Benchmark source',
    currentSlice: 'Current filtered slice',
    allHistory: 'All dummy history',
    simulationMode: 'Simulation',
    scenarioMode: 'Scenario',
    monteCarloMode: 'Monte Carlo',
    bothMode: 'Both',
    budgetInput: 'Budget',
    durationInput: 'Duration',
    startDateInput: 'Start date',
    tiktokShareInput: 'TikTok share',
    creativeCountInput: 'Creative count',
    cpmLiftInput: 'CPM lift',
    ctrLiftInput: 'CTR lift',
    vtrLiftInput: 'VTR lift',
    engagementLiftInput: 'Engagement lift',
    actionLiftInput: 'Action lift',
    riskInput: 'Risk level',
    goalMetricInput: 'Goal metric',
    goalValueInput: 'Goal value',
    objectiveMixInput: 'Objective mix',
    simpleAssumptions: 'Simple assumptions',
    advancedOverrides: 'Advanced overrides',
    forecastBoard: 'Export-ready planning board',
    scenarioRanges: 'Scenario ranges',
    confidenceBand: 'Confidence band',
    forecastTrend: 'Forecast trend',
    planBreakdown: 'Plan breakdown',
    goalGap: 'Goal gap',
    creativeSufficiency: 'Creative sufficiency',
    recommendations: 'Recommendations',
    downloadPng: 'Download PNG',
    downloadCsv: 'Download CSV',
    downside: 'Downside',
    base: 'Base',
    upside: 'Upside',
    p10: 'P10',
    p50: 'P50',
    p90: 'P90',
    hitProbability: 'Hit probability',
    requiredBudget: 'Required budget',
    spendShare: 'Spend share',
    engagementRate: 'Engagement rate',
    actionRate: 'Action rate',
    days: 'days',
    planningNote: 'Forecasts are planning simulations, not guarantees.',
    quickPresets: 'Quick presets',
    presetBalanced: 'Balanced',
    presetEfficiency: 'Efficiency',
    presetGrowth: 'Growth',
    livePreview: 'Live plan pulse',
    dailySpend: 'Daily spend',
    platformMix: 'Platform mix',
    goalConfidence: 'Goal confidence',
    showAdvanced: 'Show advanced',
    hideAdvanced: 'Hide advanced',
    activeOverrides: 'active overrides',
    advancedPreview: 'Top benchmark rows are ready for optional override.',
    updatingForecast: 'Updating forecast',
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
  planning: 'Planning',
  planningTitle: 'Lap ke hoach campaign tiep theo',
  planningSubtitle: 'Mo phong budget, muc tieu va creative tu benchmark synthetic.',
  planningMode: 'Kieu planning',
  budgetMode: 'Budget',
  goalMode: 'Muc tieu',
  creativeMode: 'Creative',
  benchmarkSource: 'Nguon benchmark',
  currentSlice: 'Lat cat dang loc',
  allHistory: 'Toan bo dummy history',
  simulationMode: 'Mo phong',
  scenarioMode: 'Kich ban',
  monteCarloMode: 'Monte Carlo',
  bothMode: 'Ca hai',
  budgetInput: 'Budget',
  durationInput: 'Thoi luong',
  startDateInput: 'Ngay bat dau',
  tiktokShareInput: 'Ty trong TikTok',
  creativeCountInput: 'So creative',
  cpmLiftInput: 'Dieu chinh CPM',
  ctrLiftInput: 'Dieu chinh CTR',
  vtrLiftInput: 'Dieu chinh VTR',
  engagementLiftInput: 'Dieu chinh tuong tac',
  actionLiftInput: 'Dieu chinh hanh dong',
  riskInput: 'Muc rui ro',
  goalMetricInput: 'Chi so muc tieu',
  goalValueInput: 'Gia tri muc tieu',
  objectiveMixInput: 'Co cau muc tieu',
  simpleAssumptions: 'Assumption nhanh',
  advancedOverrides: 'Override nang cao',
  forecastBoard: 'Board planning san sang export',
  scenarioRanges: 'Dai kich ban',
  confidenceBand: 'Dai tin cay',
  forecastTrend: 'Xu huong forecast',
  planBreakdown: 'Co cau ke hoach',
  goalGap: 'Khoang cach muc tieu',
  creativeSufficiency: 'Do du creative',
  recommendations: 'Khuyen nghi',
  downloadPng: 'Tai PNG',
  downloadCsv: 'Tai CSV',
  downside: 'Downside',
  base: 'Base',
  upside: 'Upside',
  p10: 'P10',
  p50: 'P50',
  p90: 'P90',
  hitProbability: 'Xac suat dat',
  requiredBudget: 'Budget can co',
  spendShare: 'Ty trong chi tieu',
  engagementRate: 'Ty le tuong tac',
  actionRate: 'Ty le hanh dong',
  days: 'ngay',
  planningNote: 'Forecast chi de ho tro planning, khong phai cam ket thong ke.',
  quickPresets: 'Preset nhanh',
  presetBalanced: 'Can bang',
  presetEfficiency: 'Toi uu hieu qua',
  presetGrowth: 'Tang toc',
  livePreview: 'Mach ke hoach live',
  dailySpend: 'Chi/ngay',
  platformMix: 'Co cau nen tang',
  goalConfidence: 'Do tin cay muc tieu',
  showAdvanced: 'Mo nang cao',
  hideAdvanced: 'An nang cao',
  activeOverrides: 'override dang bat',
  advancedPreview: 'Cac dong benchmark chinh da san sang de override khi can.',
  updatingForecast: 'Dang tinh lai forecast',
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

const MONTE_CARLO_SAMPLE_COUNT = 96

const TABS: { key: TabKey; labelKey: keyof typeof COPY.en; icon: typeof BarChart3 }[] = [
  { key: 'story', labelKey: 'story', icon: Sparkles },
  { key: 'overview', labelKey: 'overview', icon: BarChart3 },
  { key: 'platform', labelKey: 'platform', icon: LineChart },
  { key: 'brand', labelKey: 'brand', icon: Table2 },
  { key: 'creative', labelKey: 'creative', icon: Activity },
  { key: 'planning', labelKey: 'planning', icon: Rocket },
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
      {!loadError && filteredRecords.length === 0 && activeTab !== 'planning' ? <EmptyState message={t('noData')} /> : null}
      {!loadError && (filteredRecords.length > 0 || (activeTab === 'planning' && records.length > 0)) ? (
        <DashboardTab
          activeTab={activeTab}
          records={filteredRecords}
          allRecords={records}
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
  allRecords,
  totals,
  metric,
  metricLabel,
  language,
  t,
}: {
  activeTab: TabKey
  records: CampaignRecord[]
  allRecords: CampaignRecord[]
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
  if (activeTab === 'planning') {
    return <PlanningTab filteredRecords={records} allRecords={allRecords} language={language} t={t} />
  }
  return <CreativeLab records={records} metric={metric} metricLabel={metricLabel} language={language} t={t} />
}

function PlanningTab({
  filteredRecords,
  allRecords,
  language,
  t,
}: {
  filteredRecords: CampaignRecord[]
  allRecords: CampaignRecord[]
  language: Lang
  t: (key: keyof typeof COPY.en) => string
}) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [assumptions, setAssumptions] = useState<ForecastAssumptions>(() => createInitialAssumptions(allRecords))
  const [showAdvanced, setShowAdvanced] = useState(false)
  const deferredAssumptions = useDeferredValue(assumptions)
  const benchmarkRecords = useMemo(
    () => (deferredAssumptions.benchmarkMode === 'filtered' && filteredRecords.length > 0 ? filteredRecords : allRecords),
    [allRecords, deferredAssumptions.benchmarkMode, filteredRecords],
  )
  const result = useMemo(() => simulateForecast(benchmarkRecords, deferredAssumptions), [deferredAssumptions, benchmarkRecords])
  const objectiveOptions = useMemo(() => topObjectives(benchmarkRecords, 5), [benchmarkRecords])
  const advancedRows = useMemo(() => result.benchmarks.slice(0, showAdvanced ? 10 : 4), [result.benchmarks, showAdvanced])
  const baseScenario = result.scenarios.find((scenario) => scenario.scenario === 'base') ?? result.scenarios[0]
  const activeGoalMetric = deferredAssumptions.goalMetric
  const targetMetricLabel = t(METRICS.find((metric) => metric.key === activeGoalMetric)?.labelKey ?? 'impressions')
  const trendRows = useMemo(() => forecastTrendRows(result.rows, language, activeGoalMetric), [activeGoalMetric, language, result.rows])
  const breakdownRows = useMemo(() => forecastBreakdownRows(result.rows, activeGoalMetric), [activeGoalMetric, result.rows])
  const goalValue = deferredAssumptions.goalValue
  const goalGap = goalValue > 0 ? metricValue(baseScenario, activeGoalMetric) - goalValue : 0
  const maxScenarioMetric = Math.max(...result.scenarios.map((scenario) => metricValue(scenario, activeGoalMetric)), 1)
  const appliedOverrideCount = Object.values(assumptions.advancedOverrides).filter((override) =>
    Object.values(override).some((value) => value !== undefined),
  ).length
  const isForecastPending = deferredAssumptions !== assumptions

  const updateAssumption = <K extends keyof ForecastAssumptions>(key: K, value: ForecastAssumptions[K]) => {
    setAssumptions((current) => ({ ...current, [key]: value }))
  }

  const updateObjectiveMix = (objective: string, value: number) => {
    setAssumptions((current) => ({
      ...current,
      objectiveMix: { ...current.objectiveMix, [objective]: value },
    }))
  }

  const updateOverride = (key: string, field: keyof ForecastOverride, value: number | undefined) => {
    setAssumptions((current) => ({
      ...current,
      advancedOverrides: {
        ...current.advancedOverrides,
        [key]: {
          ...(current.advancedOverrides[key] ?? {}),
          [field]: value,
        },
      },
    }))
  }

  const applyPreset = (preset: 'balanced' | 'efficiency' | 'growth') => {
    setAssumptions((current) => {
      if (preset === 'efficiency') {
        return {
          ...current,
          cpmLift: -12,
          ctrLift: 18,
          vtrLift: 8,
          engagementLift: 10,
          actionLift: 8,
          riskLevel: 30,
        }
      }
      if (preset === 'growth') {
        return {
          ...current,
          budget: Math.round(current.budget * 1.2),
          tiktokShare: clamp(current.tiktokShare + 10, 0, 100),
          creativeCount: Math.min(80, current.creativeCount + 6),
          cpmLift: 8,
          ctrLift: 12,
          vtrLift: 18,
          engagementLift: 12,
          actionLift: 14,
          riskLevel: 62,
        }
      }
      return {
        ...current,
        cpmLift: 0,
        ctrLift: 0,
        vtrLift: 0,
        engagementLift: 0,
        actionLift: 0,
        riskLevel: 45,
      }
    })
  }

  return (
    <section className="planning-layout">
      <section className="planning-controls">
        <ChartCard title={t('simpleAssumptions')} icon={<SlidersHorizontal size={18} />} wide>
          <div className="planner-mode-grid">
            <SegmentedControl
              label={t('planningMode')}
              value={assumptions.planningMode}
              options={[
                { value: 'budget', label: t('budgetMode') },
                { value: 'goal', label: t('goalMode') },
                { value: 'creative', label: t('creativeMode') },
              ]}
              onChange={(value) => updateAssumption('planningMode', value as PlanningMode)}
            />
            <SegmentedControl
              label={t('benchmarkSource')}
              value={assumptions.benchmarkMode}
              options={[
                { value: 'filtered', label: t('currentSlice') },
                { value: 'all', label: t('allHistory') },
              ]}
              onChange={(value) => updateAssumption('benchmarkMode', value as BenchmarkMode)}
            />
            <SegmentedControl
              label={t('simulationMode')}
              value={assumptions.simulationMode}
              options={[
                { value: 'scenario', label: t('scenarioMode') },
                { value: 'monteCarlo', label: t('monteCarloMode') },
                { value: 'both', label: t('bothMode') },
              ]}
              onChange={(value) => updateAssumption('simulationMode', value as SimulationMode)}
            />
          </div>
          <div className="planning-presets">
            <span>{t('quickPresets')}</span>
            <button type="button" onClick={() => applyPreset('balanced')}>{t('presetBalanced')}</button>
            <button type="button" onClick={() => applyPreset('efficiency')}>{t('presetEfficiency')}</button>
            <button type="button" onClick={() => applyPreset('growth')}>{t('presetGrowth')}</button>
          </div>
          <div className="planner-input-grid">
            <NumberField label={t('budgetInput')} value={assumptions.budget} step={10000000} min={0} onChange={(value) => updateAssumption('budget', value)} />
            <NumberField label={t('durationInput')} value={assumptions.duration} step={1} min={1} max={120} suffix={t('days')} onChange={(value) => updateAssumption('duration', value)} />
            <label className="field">
              <span>{t('startDateInput')}</span>
              <input type="date" value={assumptions.startDate} onChange={(event) => updateAssumption('startDate', event.target.value)} />
            </label>
            <RangeField label={t('tiktokShareInput')} value={assumptions.tiktokShare} min={0} max={100} suffix="%" onChange={(value) => updateAssumption('tiktokShare', value)} />
            <RangeField label={t('creativeCountInput')} value={assumptions.creativeCount} min={1} max={80} onChange={(value) => updateAssumption('creativeCount', value)} />
            <RangeField label={t('riskInput')} value={assumptions.riskLevel} min={0} max={100} suffix="%" onChange={(value) => updateAssumption('riskLevel', value)} />
            <RangeField label={t('cpmLiftInput')} value={assumptions.cpmLift} min={-40} max={60} suffix="%" onChange={(value) => updateAssumption('cpmLift', value)} />
            <RangeField label={t('ctrLiftInput')} value={assumptions.ctrLift} min={-60} max={100} suffix="%" onChange={(value) => updateAssumption('ctrLift', value)} />
            <RangeField label={t('vtrLiftInput')} value={assumptions.vtrLift} min={-60} max={100} suffix="%" onChange={(value) => updateAssumption('vtrLift', value)} />
            <RangeField label={t('engagementLiftInput')} value={assumptions.engagementLift} min={-60} max={100} suffix="%" onChange={(value) => updateAssumption('engagementLift', value)} />
            <RangeField label={t('actionLiftInput')} value={assumptions.actionLift} min={-60} max={100} suffix="%" onChange={(value) => updateAssumption('actionLift', value)} />
            <label className="field">
              <span>{t('goalMetricInput')}</span>
              <select value={assumptions.goalMetric} onChange={(event) => updateAssumption('goalMetric', event.target.value as MetricKey)}>
                {(['impressions', 'clicks', 'views', 'engagements', 'actions'] as MetricKey[]).map((metric) => (
                  <option key={metric} value={metric}>
                    {t(METRICS.find((item) => item.key === metric)?.labelKey ?? 'impressions')}
                  </option>
                ))}
              </select>
            </label>
            <NumberField label={t('goalValueInput')} value={assumptions.goalValue} step={100000} min={0} onChange={(value) => updateAssumption('goalValue', value)} />
          </div>
          <div className="objective-mix">
            <h3>{t('objectiveMixInput')}</h3>
            <div>
              {objectiveOptions.map((objective) => (
                <RangeField
                  key={objective}
                  label={objective}
                  value={Math.round(assumptions.objectiveMix[objective] ?? objectiveSpendShare(benchmarkRecords, objective) * 100)}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(value) => updateObjectiveMix(objective, value)}
                />
              ))}
            </div>
          </div>
          <div className="forecast-pulse">
            <article>
              <span>{t('dailySpend')}</span>
              <strong>{formatMoney(result.effectiveBudget / Math.max(1, deferredAssumptions.duration), language)}</strong>
              <div className="pulse-track">
                <div style={{ width: `${clamp((result.effectiveBudget / Math.max(1, deferredAssumptions.duration)) / 50000000 * 100, 4, 100)}%` }} />
              </div>
            </article>
            <article>
              <span>{t('platformMix')}</span>
              <strong>{deferredAssumptions.tiktokShare}% TikTok</strong>
              <div className="split-track">
                <div style={{ width: `${clamp(deferredAssumptions.tiktokShare, 0, 100)}%` }} />
              </div>
            </article>
            <article>
              <span>{t('goalConfidence')}</span>
              <strong>{formatPercent(result.monteCarlo.probabilityToTarget, language)}</strong>
              <div className="pulse-track teal">
                <div style={{ width: `${clamp(result.monteCarlo.probabilityToTarget * 100, 4, 100)}%` }} />
              </div>
            </article>
            <article>
              <span>{t('creativeSufficiency')}</span>
              <strong>{Math.round(result.creativeScore)}/100</strong>
              <div className="pulse-track gold">
                <div style={{ width: `${clamp(result.creativeScore, 4, 100)}%` }} />
              </div>
            </article>
          </div>
        </ChartCard>

        <ChartCard title={t('advancedOverrides')} icon={<Settings2 size={18} />} wide>
          <div className="advanced-toggle-row">
            <div>
              <strong>{appliedOverrideCount} {t('activeOverrides')}</strong>
              <p>{t('advancedPreview')}</p>
            </div>
            <button type="button" className="icon-button ghost compact" onClick={() => setShowAdvanced((current) => !current)}>
              <Settings2 size={16} />
              <span>{showAdvanced ? t('hideAdvanced') : t('showAdvanced')}</span>
            </button>
          </div>
          {showAdvanced ? (
            <div className="table-wrap planning-table">
              <table>
                <thead>
                  <tr>
                    <th>{t('tablePlatform')}</th>
                    <th>{t('tableObjective')}</th>
                    <th>{t('spendShare')}</th>
                    <th>{t('tableCpm')}</th>
                    <th>{t('tableCtr')}</th>
                    <th>{t('vtr')}</th>
                    <th>{t('engagementRate')}</th>
                    <th>{t('actionRate')}</th>
                  </tr>
                </thead>
                <tbody>
                  {advancedRows.map((row) => {
                    const override = assumptions.advancedOverrides[row.key] ?? {}
                    return (
                      <tr key={row.key}>
                        <td>{row.platform}</td>
                        <td>{row.objective}</td>
                        <td><MiniNumber value={override.spendShare} placeholder={row.spendShare * 100} onChange={(value) => updateOverride(row.key, 'spendShare', value)} /></td>
                        <td><MiniNumber value={override.cpm} placeholder={row.cpm} onChange={(value) => updateOverride(row.key, 'cpm', value)} /></td>
                        <td><MiniNumber value={override.ctr} placeholder={row.ctr * 100} onChange={(value) => updateOverride(row.key, 'ctr', value === undefined ? undefined : value / 100)} /></td>
                        <td><MiniNumber value={override.vtr} placeholder={row.vtr * 100} onChange={(value) => updateOverride(row.key, 'vtr', value === undefined ? undefined : value / 100)} /></td>
                        <td><MiniNumber value={override.engagementRate} placeholder={row.engagementRate * 100} onChange={(value) => updateOverride(row.key, 'engagementRate', value === undefined ? undefined : value / 100)} /></td>
                        <td><MiniNumber value={override.actionRate} placeholder={row.actionRate * 100} onChange={(value) => updateOverride(row.key, 'actionRate', value === undefined ? undefined : value / 100)} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="advanced-preview-grid">
              {advancedRows.map((row) => (
                <article key={row.key}>
                  <span>{row.platform}</span>
                  <strong>{row.objective}</strong>
                  <p>{formatPercent(row.spendShare, language)} | CPM {formatMoney(row.cpm, language)} | CTR {formatPercent(row.ctr, language)}</p>
                </article>
              ))}
            </div>
          )}
        </ChartCard>
      </section>

      <section className="tab-grid">
        <div ref={boardRef} className={`planning-board${isForecastPending ? ' is-updating' : ''}`}>
          <div className="planning-board-header">
            <div>
              <div className="eyebrow">
                <Rocket size={15} />
                <span>{t('forecastBoard')}</span>
              </div>
              <h2>{t('planningTitle')}</h2>
              <p>{t('planningSubtitle')}</p>
            </div>
            <div className="planner-actions">
              {isForecastPending ? <span className="refresh-pill">{t('updatingForecast')}</span> : null}
              <button className="icon-button" onClick={() => downloadPlanningPng(boardRef, t('planning'))}>
                <Download size={17} />
                <span>{t('downloadPng')}</span>
              </button>
              <button className="icon-button ghost" onClick={() => downloadForecastCsv(result, deferredAssumptions)}>
                <Download size={17} />
                <span>{t('downloadCsv')}</span>
              </button>
            </div>
          </div>

          <section className="kpi-strip planning-kpis">
            <article className="kpi-card">
              <span>{deferredAssumptions.planningMode === 'goal' ? t('requiredBudget') : t('budgetInput')}</span>
              <strong>{formatMoney(result.effectiveBudget, language)}</strong>
              <small>{deferredAssumptions.duration} {t('days')}</small>
            </article>
            <article className="kpi-card">
              <span>{t('reachScale')}</span>
              <strong>{formatInteger(baseScenario.impressions, language)}</strong>
              <small>CPM {formatMoney(metricValue(baseScenario, 'cpm'), language)}</small>
            </article>
            <article className="kpi-card">
              <span>{t('traffic')}</span>
              <strong>{formatInteger(baseScenario.clicks, language)}</strong>
              <small>CTR {formatPercent(metricValue(baseScenario, 'ctr'), language)}</small>
            </article>
            <article className="kpi-card">
              <span>{targetMetricLabel}</span>
              <strong>{formatMetric(metricValue(baseScenario, activeGoalMetric), activeGoalMetric, language)}</strong>
              <small>{t('hitProbability')}: {formatPercent(result.monteCarlo.probabilityToTarget, language)}</small>
            </article>
            <article className="kpi-card">
              <span>{t('creativeSufficiency')}</span>
              <strong>{Math.round(result.creativeScore)}/100</strong>
              <small>{t('planningNote')}</small>
            </article>
          </section>

          <section className="planning-board-grid">
            <ChartCard title={t('scenarioRanges')} icon={<Target size={18} />}>
              <div className="scenario-grid">
                {result.scenarios.map((scenario) => {
                  const value = metricValue(scenario, activeGoalMetric)
                  return (
                    <article className={`scenario-card ${scenario.scenario}`} key={scenario.scenario}>
                      <span>{t(scenario.scenario)}</span>
                      <strong>{formatMetric(value, activeGoalMetric, language)}</strong>
                      <div className="scenario-meter">
                        <div style={{ width: `${clamp((value / maxScenarioMetric) * 100, 5, 100)}%` }} />
                      </div>
                      <p>{t('spend')}: {formatMoney(scenario.budget, language)}</p>
                    </article>
                  )
                })}
              </div>
              {(deferredAssumptions.simulationMode === 'monteCarlo' || deferredAssumptions.simulationMode === 'both') ? (
                <div className="confidence-row">
                  <span>{t('p10')}: {formatMetric(result.monteCarlo.p10, activeGoalMetric, language)}</span>
                  <span>{t('p50')}: {formatMetric(result.monteCarlo.p50, activeGoalMetric, language)}</span>
                  <span>{t('p90')}: {formatMetric(result.monteCarlo.p90, activeGoalMetric, language)}</span>
                </div>
              ) : null}
            </ChartCard>

            <ChartCard title={t('forecastTrend')} icon={<TrendingUp size={18} />}>
              <ResponsiveContainer width="100%" height={320}>
                <ComposedChart data={trendRows}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value) => formatMetric(Number(value), activeGoalMetric, language)} />
                  <Legend />
                  <Area type="monotone" dataKey="downside" name={t('downside')} fill="#eadfd6" stroke="#d59b36" strokeWidth={1.5} />
                  <Line type="monotone" dataKey="base" name={t('base')} stroke="#2f6fde" strokeWidth={3} dot={false} />
                  <Line type="monotone" dataKey="upside" name={t('upside')} stroke="#0f9f8f" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title={t('planBreakdown')} icon={<BarChart3 size={18} />}>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={breakdownRows} layout="vertical" margin={{ left: 12, right: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickFormatter={(value) => compact(value, language)} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" width={140} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(value) => formatMetric(Number(value), activeGoalMetric, language)} />
                  <Bar dataKey="value" fill="#9c6b5b" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title={t('recommendations')} icon={<Sparkles size={18} />}>
              <div className="insight-list planning-notes">
                <article className="insight">
                  <span>{t('goalGap')}</span>
                  <strong>{formatMetric(goalGap, activeGoalMetric, language)}</strong>
                  <p>{goalGap >= 0 ? t('upside') : t('downside')} vs {formatMetric(goalValue, activeGoalMetric, language)}</p>
                </article>
                {result.recommendationNotes.map((note) => (
                  <article className="insight" key={note}>
                    <span>{t('analystNotes')}</span>
                    <strong>{t('planning')}</strong>
                    <p>{note}</p>
                  </article>
                ))}
              </div>
            </ChartCard>
          </section>
        </div>
      </section>
    </section>
  )
}

function SegmentedControl({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <div className="segmented-field">
      <span>{label}</span>
      <div>
        {options.map((option) => (
          <button key={option.value} className={value === option.value ? 'active' : ''} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function RangeField({
  label,
  value,
  min,
  max,
  suffix = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  suffix?: string
  onChange: (value: number) => void
}) {
  const progress = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 0
  return (
    <label className="range-field">
      <span>{label}</span>
      <strong>{formatPlainNumber(value)}{suffix}</strong>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        style={{ '--range-progress': `${progress}%` } as React.CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function NumberField({
  label,
  value,
  min = 0,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return (
    <label className="field number-field">
      <span>{label}</span>
      <div>
        <input type="number" min={min} max={max} step={step} value={Math.round(value)} onChange={(event) => onChange(Number(event.target.value) || 0)} />
        {suffix ? <small>{suffix}</small> : null}
      </div>
    </label>
  )
}

function MiniNumber({
  value,
  placeholder,
  onChange,
}: {
  value?: number
  placeholder: number
  onChange: (value: number | undefined) => void
}) {
  const displayValue = value === undefined ? '' : Number((value >= 0 && value < 1 ? value * 100 : value).toFixed(4))
  return (
    <input
      className="mini-number"
      type="number"
      value={displayValue}
      placeholder={formatPlainNumber(placeholder)}
      onChange={(event) => {
        const next = event.target.value.trim()
        onChange(next === '' ? undefined : Number(next))
      }}
    />
  )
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

function createInitialAssumptions(records: CampaignRecord[]): ForecastAssumptions {
  const latestDate = records.map((record) => record.date).sort().at(-1) ?? '2027-05-26'
  const totalSpend = metricTotalFromRecords(records, 'spend') || 1
  const tikTokSpend = metricTotalFromRecords(records.filter((record) => record.platform === 'TikTok'), 'spend')
  return {
    planningMode: 'budget',
    benchmarkMode: 'filtered',
    simulationMode: 'both',
    budget: 850000000,
    duration: 30,
    startDate: addDays(latestDate, 1),
    tiktokShare: Math.round((tikTokSpend / totalSpend) * 100),
    creativeCount: 24,
    cpmLift: 0,
    ctrLift: 0,
    vtrLift: 0,
    engagementLift: 0,
    actionLift: 0,
    riskLevel: 45,
    goalMetric: 'impressions',
    goalValue: 75000000,
    objectiveMix: {},
    advancedOverrides: {},
  }
}

function simulateForecast(records: CampaignRecord[], assumptions: ForecastAssumptions): ForecastResult {
  const benchmarks = buildForecastBenchmarks(records)
  const shares = buildForecastShares(records, benchmarks, assumptions)
  const creativeScore = creativeSufficiency(records, assumptions)
  const baseBudget =
    assumptions.planningMode === 'goal'
      ? requiredBudgetForGoal(benchmarks, shares, assumptions, creativeScore)
      : Math.max(0, assumptions.budget)
  const effectiveBudget = Number.isFinite(baseBudget) && baseBudget > 0 ? baseBudget : Math.max(0, assumptions.budget)
  const scenarioNames: ForecastScenarioName[] = ['downside', 'base', 'upside']
  const rows = scenarioNames.flatMap((scenario) =>
    buildScenarioRows(benchmarks, shares, assumptions, scenario, effectiveBudget, creativeScore),
  )
  const scenarios = scenarioNames.map((scenario) => forecastScenarioSummary(rows.filter((row) => row.scenario === scenario), scenario, effectiveBudget, creativeScore))
  const monteCarlo =
    assumptions.simulationMode === 'scenario'
      ? approximateConfidence(scenarios, assumptions)
      : runMonteCarlo(benchmarks, shares, assumptions, effectiveBudget, creativeScore)
  const recommendationNotes = buildForecastRecommendations(assumptions, scenarios, monteCarlo, creativeScore)
  return { rows, scenarios, monteCarlo, benchmarks, effectiveBudget, creativeScore, recommendationNotes }
}

function buildForecastBenchmarks(records: CampaignRecord[]): ForecastBenchmark[] {
  const globalTotals = aggregate(records)
  const groups = new Map<string, CampaignRecord[]>()
  records.forEach((record) => {
    const key = forecastKey(record.platform, record.objective)
    const existing = groups.get(key)
    if (existing) existing.push(record)
    else groups.set(key, [record])
  })

  const fallbackCpm = Math.max(1000, metricValue(globalTotals, 'cpm') || 9000)
  const fallbackCtr = Math.max(0.0001, metricValue(globalTotals, 'ctr') || 0.001)
  const fallbackVtr = Math.max(0.0001, metricValue(globalTotals, 'vtr') || 0.02)
  const fallbackEngagementRate = Math.max(0.0001, rate(globalTotals.engagements, globalTotals.engagementImpressions) || 0.01)
  const fallbackActionRate = Math.max(0.000001, rate(globalTotals.actions, globalTotals.impressions) || 0.00008)
  const totalSpend = Math.max(1, globalTotals.spend)

  const benchmarks = [...groups.entries()]
    .map(([key, items]) => {
      const totals = aggregate(items)
      const first = items[0]
      return {
        key,
        platform: first.platform,
        objective: first.objective,
        spendShare: totals.spend / totalSpend,
        cpm: metricValue(totals, 'cpm') || fallbackCpm,
        ctr: metricValue(totals, 'ctr') || fallbackCtr,
        vtr: metricValue(totals, 'vtr') || fallbackVtr,
        engagementRate: rate(totals.engagements, totals.engagementImpressions) || fallbackEngagementRate,
        actionRate: rate(totals.actions, totals.impressions) || fallbackActionRate,
      }
    })
    .sort((a, b) => b.spendShare - a.spendShare)

  if (benchmarks.length > 0) return benchmarks
  return [
    {
      key: forecastKey('TikTok', 'REACH'),
      platform: 'TikTok',
      objective: 'REACH',
      spendShare: 0.5,
      cpm: fallbackCpm,
      ctr: fallbackCtr,
      vtr: fallbackVtr,
      engagementRate: fallbackEngagementRate,
      actionRate: fallbackActionRate,
    },
    {
      key: forecastKey('Facebook', 'REACH'),
      platform: 'Facebook',
      objective: 'REACH',
      spendShare: 0.5,
      cpm: fallbackCpm,
      ctr: fallbackCtr,
      vtr: fallbackVtr,
      engagementRate: fallbackEngagementRate,
      actionRate: fallbackActionRate,
    },
  ]
}

function buildForecastShares(records: CampaignRecord[], benchmarks: ForecastBenchmark[], assumptions: ForecastAssumptions) {
  const objectiveShares = normalizedObjectiveShares(records, assumptions.objectiveMix)
  const platformShares: Record<Platform, number> = {
    TikTok: clamp(assumptions.tiktokShare / 100, 0, 1),
    Facebook: clamp(1 - assumptions.tiktokShare / 100, 0, 1),
  }
  const rawShares = benchmarks.map((benchmark) => {
    const override = assumptions.advancedOverrides[benchmark.key]
    const simpleShare = platformShares[benchmark.platform] * (objectiveShares[benchmark.objective] ?? benchmark.spendShare)
    return {
      key: benchmark.key,
      share: override?.spendShare !== undefined ? Math.max(0, override.spendShare / 100) : Math.max(0, simpleShare),
    }
  })
  const total = rawShares.reduce((sum, item) => sum + item.share, 0) || 1
  return Object.fromEntries(rawShares.map((item) => [item.key, item.share / total]))
}

function buildScenarioRows(
  benchmarks: ForecastBenchmark[],
  shares: Record<string, number>,
  assumptions: ForecastAssumptions,
  scenario: ForecastScenarioName,
  budget: number,
  creativeScore: number,
): ForecastRow[] {
  const days = Math.max(1, Math.round(assumptions.duration))
  const scenarioRate = scenarioMultiplier(scenario, assumptions.riskLevel)
  const rows: ForecastRow[] = []
  for (let dayIndex = 0; dayIndex < days; dayIndex += 1) {
    const date = addDays(assumptions.startDate, dayIndex)
    benchmarks.forEach((benchmark) => {
      const override = assumptions.advancedOverrides[benchmark.key] ?? {}
      const spend = (budget * (shares[benchmark.key] ?? benchmark.spendShare)) / days
      const cpm = Math.max(200, (override.cpm ?? benchmark.cpm) * liftFactor(assumptions.cpmLift) * scenarioRate.cpm)
      const impressions = spend > 0 ? (spend / cpm) * 1000 : 0
      const ctr = clamp((override.ctr ?? benchmark.ctr) * liftFactor(assumptions.ctrLift) * scenarioRate.rate * creativeRateFactor(creativeScore), 0, 0.5)
      const vtr = clamp((override.vtr ?? benchmark.vtr) * liftFactor(assumptions.vtrLift) * scenarioRate.rate * creativeRateFactor(creativeScore), 0, 0.9)
      const engagementRate = clamp((override.engagementRate ?? benchmark.engagementRate) * liftFactor(assumptions.engagementLift) * scenarioRate.rate * creativeRateFactor(creativeScore), 0, 0.9)
      const actionRate = clamp((override.actionRate ?? benchmark.actionRate) * liftFactor(assumptions.actionLift) * scenarioRate.rate * creativeRateFactor(creativeScore), 0, 0.25)
      rows.push({
        date,
        scenario,
        platform: benchmark.platform,
        objective: benchmark.objective,
        spend,
        impressions,
        clicks: impressions * ctr,
        views: impressions * vtr,
        engagements: impressions * engagementRate,
        actions: impressions * actionRate,
      })
    })
  }
  return rows
}

function forecastScenarioSummary(rows: ForecastRow[], scenario: ForecastScenarioName, budget: number, creativeScore: number): ForecastScenario {
  const totals = rows.reduce<Totals>(
    (next, row) => {
      next.rows += 1
      next.spend += row.spend
      next.impressions += row.impressions
      next.clicks += row.clicks
      next.clickSpend += row.spend
      next.clickImpressions += row.impressions
      next.views += row.views
      next.viewImpressions += row.impressions
      next.engagements += row.engagements
      next.engagementSpend += row.spend
      next.engagementImpressions += row.impressions
      next.actions += row.actions
      next.actionSpend += row.spend
      return next
    },
    emptyTotals(),
  )
  return { ...totals, scenario, budget, probabilityToTarget: 0, creativeScore }
}

function requiredBudgetForGoal(
  benchmarks: ForecastBenchmark[],
  shares: Record<string, number>,
  assumptions: ForecastAssumptions,
  creativeScore: number,
) {
  const efficiency = benchmarks.reduce((sum, benchmark) => {
    const override = assumptions.advancedOverrides[benchmark.key] ?? {}
    const share = shares[benchmark.key] ?? benchmark.spendShare
    const cpm = Math.max(200, (override.cpm ?? benchmark.cpm) * liftFactor(assumptions.cpmLift))
    const impressionsPerSpend = 1000 / cpm
    const rateFactorValue = creativeRateFactor(creativeScore)
    const metricPerSpend = (() => {
      if (assumptions.goalMetric === 'impressions') return impressionsPerSpend
      if (assumptions.goalMetric === 'clicks') return impressionsPerSpend * clamp((override.ctr ?? benchmark.ctr) * liftFactor(assumptions.ctrLift) * rateFactorValue, 0, 0.5)
      if (assumptions.goalMetric === 'views') return impressionsPerSpend * clamp((override.vtr ?? benchmark.vtr) * liftFactor(assumptions.vtrLift) * rateFactorValue, 0, 0.9)
      if (assumptions.goalMetric === 'engagements') return impressionsPerSpend * clamp((override.engagementRate ?? benchmark.engagementRate) * liftFactor(assumptions.engagementLift) * rateFactorValue, 0, 0.9)
      if (assumptions.goalMetric === 'actions') return impressionsPerSpend * clamp((override.actionRate ?? benchmark.actionRate) * liftFactor(assumptions.actionLift) * rateFactorValue, 0, 0.25)
      return 0
    })()
    return sum + share * metricPerSpend
  }, 0)
  return efficiency > 0 ? assumptions.goalValue / efficiency : assumptions.budget
}

function approximateConfidence(scenarios: ForecastScenario[], assumptions: ForecastAssumptions): MonteCarloSummary {
  const values = scenarios.map((scenario) => metricValue(scenario, assumptions.goalMetric)).sort((a, b) => a - b)
  const downside = values[0] ?? 0
  const base = values[1] ?? downside
  const upside = values[2] ?? base
  const target = assumptions.goalValue
  const probabilityToTarget =
    target <= 0
      ? 0
      : target <= downside
        ? 0.92
        : target <= base
          ? 0.62 + ((base - target) / Math.max(1, base - downside)) * 0.24
          : target <= upside
            ? 0.18 + ((upside - target) / Math.max(1, upside - base)) * 0.4
            : 0.06
  return {
    p10: downside,
    p50: base,
    p90: upside,
    probabilityToTarget: clamp(probabilityToTarget, 0, 0.98),
  }
}

function runMonteCarlo(
  benchmarks: ForecastBenchmark[],
  shares: Record<string, number>,
  assumptions: ForecastAssumptions,
  budget: number,
  creativeScore: number,
): MonteCarloSummary {
  const seed = hashString(JSON.stringify({ ...assumptions, startDate: assumptions.startDate }))
  const random = seededRandom(seed)
  const samples = Array.from({ length: MONTE_CARLO_SAMPLE_COUNT }, () => {
    const risk = assumptions.riskLevel / 100
    const cpmShock = 1 + normalish(random) * (0.08 + risk * 0.26)
    const rateShock = 1 + normalish(random) * (0.08 + risk * 0.28)
    return benchmarks.reduce((sum, benchmark) => {
      const override = assumptions.advancedOverrides[benchmark.key] ?? {}
      const spend = budget * (shares[benchmark.key] ?? benchmark.spendShare)
      const cpm = Math.max(200, (override.cpm ?? benchmark.cpm) * liftFactor(assumptions.cpmLift) * cpmShock)
      const impressions = spend > 0 ? (spend / cpm) * 1000 : 0
      const creativeFactor = creativeRateFactor(creativeScore)
      const metric = (() => {
        if (assumptions.goalMetric === 'impressions') return impressions
        if (assumptions.goalMetric === 'clicks') return impressions * clamp((override.ctr ?? benchmark.ctr) * liftFactor(assumptions.ctrLift) * creativeFactor * rateShock, 0, 0.5)
        if (assumptions.goalMetric === 'views') return impressions * clamp((override.vtr ?? benchmark.vtr) * liftFactor(assumptions.vtrLift) * creativeFactor * rateShock, 0, 0.9)
        if (assumptions.goalMetric === 'engagements') return impressions * clamp((override.engagementRate ?? benchmark.engagementRate) * liftFactor(assumptions.engagementLift) * creativeFactor * rateShock, 0, 0.9)
        if (assumptions.goalMetric === 'actions') return impressions * clamp((override.actionRate ?? benchmark.actionRate) * liftFactor(assumptions.actionLift) * creativeFactor * rateShock, 0, 0.25)
        return 0
      })()
      return sum + metric
    }, 0)
  }).sort((a, b) => a - b)
  const target = assumptions.goalValue
  return {
    p10: percentile(samples, 0.1),
    p50: percentile(samples, 0.5),
    p90: percentile(samples, 0.9),
    probabilityToTarget: target > 0 ? samples.filter((sample) => sample >= target).length / samples.length : 0,
  }
}

function buildForecastRecommendations(
  assumptions: ForecastAssumptions,
  scenarios: ForecastScenario[],
  monteCarlo: MonteCarloSummary,
  creativeScore: number,
) {
  const base = scenarios.find((scenario) => scenario.scenario === 'base')
  const notes: string[] = []
  if (assumptions.planningMode === 'goal') {
    notes.push(`Goal mode converts the target into an implied budget of ${formatMoney(base?.budget ?? assumptions.budget, 'en')}.`)
  }
  if (creativeScore < 70) {
    notes.push('Creative pressure is high; add more fresh assets or reduce daily spend per creative.')
  } else {
    notes.push('Creative volume looks sufficient for the planned duration and spend intensity.')
  }
  if (monteCarlo.probabilityToTarget < 0.55 && assumptions.goalValue > 0) {
    notes.push('Target confidence is modest; consider increasing budget or lowering CPM through narrower placement choices.')
  } else {
    notes.push('Scenario range is reasonably balanced; base case is suitable for planning discussion.')
  }
  if (assumptions.tiktokShare > 70 || assumptions.tiktokShare < 30) {
    notes.push('Platform mix is concentrated; keep a reallocation option open during early pacing.')
  }
  return notes.slice(0, 4)
}

function forecastTrendRows(rows: ForecastRow[], language: Lang, metric: MetricKey) {
  const groups = new Map<string, ForecastRow[]>()
  rows.forEach((row) => {
    const key = `${row.date}__${row.scenario}`
    const existing = groups.get(key)
    if (existing) existing.push(row)
    else groups.set(key, [row])
  })
  const dates = [...new Set(rows.map((row) => row.date))].sort()
  return dates.map((date) => {
    const point: Record<string, string | number> = { name: monthDayLabel(date, language) }
    ;(['downside', 'base', 'upside'] as ForecastScenarioName[]).forEach((scenario) => {
      const scenarioRows = groups.get(`${date}__${scenario}`) ?? []
      point[scenario] = forecastRowsMetric(scenarioRows, metric)
    })
    return point
  })
}

function forecastBreakdownRows(rows: ForecastRow[], metric: MetricKey) {
  const baseRows = rows.filter((row) => row.scenario === 'base')
  const groups = new Map<string, ForecastRow[]>()
  baseRows.forEach((row) => {
    const key = `${row.platform} | ${row.objective}`
    groups.set(key, [...(groups.get(key) ?? []), row])
  })
  return [...groups.entries()]
    .map(([name, items]) => ({ name, value: forecastRowsMetric(items, metric) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)
}

function forecastRowsMetric(rows: ForecastRow[], metric: MetricKey) {
  const totals = forecastScenarioSummary(rows, 'base', rows.reduce((sum, row) => sum + row.spend, 0), 100)
  return metricValue(totals, metric)
}

function topObjectives(records: CampaignRecord[], limit: number) {
  return aggregateBy(records, (record) => record.objective, (items) => items[0].objective, 'spend')
    .slice(0, limit)
    .map((row) => row.name)
}

function objectiveSpendShare(records: CampaignRecord[], objective: string) {
  const total = metricTotalFromRecords(records, 'spend') || 1
  return metricTotalFromRecords(records.filter((record) => record.objective === objective), 'spend') / total
}

function normalizedObjectiveShares(records: CampaignRecord[], overrides: Record<string, number>) {
  const objectives = topObjectives(records, 12)
  const raw = Object.fromEntries(
    objectives.map((objective) => [objective, overrides[objective] !== undefined ? Math.max(0, overrides[objective]) : objectiveSpendShare(records, objective) * 100]),
  )
  const total = Object.values(raw).reduce((sum, value) => sum + value, 0) || 1
  return Object.fromEntries(Object.entries(raw).map(([objective, value]) => [objective, value / total]))
}

function creativeSufficiency(records: CampaignRecord[], assumptions: ForecastAssumptions) {
  const uniqueCreatives = Math.max(1, new Set(records.map((record) => record.creativeName)).size)
  const days = Math.max(1, new Set(records.map((record) => record.date)).size)
  const historicalSpendPerCreativeDay = metricTotalFromRecords(records, 'spend') / uniqueCreatives / days || 1000000
  const plannedSpendPerCreativeDay = Math.max(0, assumptions.budget) / Math.max(1, assumptions.creativeCount) / Math.max(1, assumptions.duration)
  const intensityScore = clamp(historicalSpendPerCreativeDay / Math.max(1, plannedSpendPerCreativeDay), 0.35, 1.2)
  const cadenceScore = clamp(assumptions.creativeCount / Math.max(4, assumptions.duration / 4), 0.4, 1.15)
  return clamp(((intensityScore * 0.62 + cadenceScore * 0.38) / 1.12) * 100, 35, 100)
}

function creativeRateFactor(score: number) {
  return clamp(0.72 + score / 360, 0.72, 1.05)
}

function scenarioMultiplier(scenario: ForecastScenarioName, riskLevel: number) {
  const risk = riskLevel / 100
  if (scenario === 'downside') return { cpm: 1 + risk * 0.36, rate: 1 - risk * 0.32 }
  if (scenario === 'upside') return { cpm: 1 - risk * 0.2, rate: 1 + risk * 0.28 }
  return { cpm: 1, rate: 1 }
}

function emptyTotals(): Totals {
  return {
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
  }
}

function liftFactor(lift: number) {
  return Math.max(0.05, 1 + lift / 100)
}

function metricTotalFromRecords(records: CampaignRecord[], metric: MetricKey) {
  return metricValue(aggregate(records), metric)
}

function forecastKey(platform: Platform, objective: string) {
  return `${platform}__${objective}`
}

function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00`)
  next.setDate(next.getDate() + days)
  return next.toISOString().slice(0, 10)
}

function monthDayLabel(date: string, language: Lang) {
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', { month: 'short', day: 'numeric' }).format(new Date(`${date}T00:00:00`))
}

function percentile(values: number[], percentileValue: number) {
  if (values.length === 0) return 0
  const index = Math.min(values.length - 1, Math.max(0, Math.round((values.length - 1) * percentileValue)))
  return values[index]
}

function normalish(random: () => number) {
  return (random() + random() + random() + random() + random() + random() - 3) / 3
}

function seededRandom(seed: number) {
  let current = seed || 1
  return () => {
    current = (current * 1664525 + 1013904223) % 4294967296
    return current / 4294967296
  }
}

function hashString(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function formatPlainNumber(value: number) {
  if (!Number.isFinite(value)) return '0'
  if (Math.abs(value) >= 1000) return Math.round(value).toString()
  if (Math.abs(value) >= 10) return Number(value.toFixed(1)).toString()
  return Number(value.toFixed(3)).toString()
}

async function downloadPlanningPng(ref: React.RefObject<HTMLDivElement | null>, name: string) {
  if (!ref.current) return
  const dataUrl = await toPng(ref.current, {
    backgroundColor: '#f6f7f8',
    pixelRatio: 2,
    cacheBust: true,
  })
  downloadUrl(dataUrl, `${slugify(name)}-planning-board.png`)
}

function downloadForecastCsv(result: ForecastResult, assumptions: ForecastAssumptions) {
  const summaryRows = result.scenarios.map((scenario) => ({
    section: 'summary',
    scenario: scenario.scenario,
    date: '',
    platform: '',
    objective: '',
    spend: scenario.spend,
    impressions: scenario.impressions,
    clicks: scenario.clicks,
    views: scenario.views,
    engagements: scenario.engagements,
    actions: scenario.actions,
    target_metric: assumptions.goalMetric,
    target_value: assumptions.goalValue,
    monte_carlo_p10: result.monteCarlo.p10,
    monte_carlo_p50: result.monteCarlo.p50,
    monte_carlo_p90: result.monteCarlo.p90,
    probability_to_target: result.monteCarlo.probabilityToTarget,
  }))
  const detailRows = result.rows.map((row) => ({
    section: 'detail',
    scenario: row.scenario,
    date: row.date,
    platform: row.platform,
    objective: row.objective,
    spend: row.spend,
    impressions: row.impressions,
    clicks: row.clicks,
    views: row.views,
    engagements: row.engagements,
    actions: row.actions,
    target_metric: assumptions.goalMetric,
    target_value: assumptions.goalValue,
    monte_carlo_p10: '',
    monte_carlo_p50: '',
    monte_carlo_p90: '',
    probability_to_target: '',
  }))
  const rows = [...summaryRows, ...detailRows]
  const headers = Object.keys(rows[0] ?? {})
  const csv = [headers.join(','), ...rows.map((row) => headers.map((header) => escapeCsv(String(row[header as keyof typeof row] ?? ''))).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  downloadUrl(URL.createObjectURL(blob), 'forecast-planning-simulation.csv')
}

function escapeCsv(value: string) {
  if (!/[",\n]/.test(value)) return value
  return `"${value.replace(/"/g, '""')}"`
}

function downloadUrl(url: string, filename: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  if (url.startsWith('blob:')) URL.revokeObjectURL(url)
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'campaign'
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
    const existing = groups.get(key)
    if (existing) existing.push(record)
    else groups.set(key, [record])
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
    const existing = groups.get(key)
    if (existing) existing.push(record)
    else groups.set(key, [record])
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
