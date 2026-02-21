'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent, AIAgentResponse } from '@/lib/aiAgent'
import { listSchedules, pauseSchedule, resumeSchedule, triggerScheduleNow, Schedule } from '@/lib/scheduler'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { TooltipProvider } from '@/components/ui/tooltip'
import { HiOutlineChartBar, HiOutlineBuildingOffice2, HiOutlineDocumentText, HiOutlineClock, HiOutlineChatBubbleLeftRight, HiOutlinePlus, HiOutlineTrash, HiOutlinePencil, HiOutlineArrowTrendingUp, HiOutlineArrowTrendingDown, HiMinus, HiOutlineArrowDownTray, HiOutlineBolt, HiOutlineGlobeAlt, HiOutlineShieldCheck, HiOutlineXMark, HiOutlineChevronRight, HiOutlineMagnifyingGlass, HiOutlineArrowPath, HiOutlineEye, HiOutlineSignal, HiOutlineCheckCircle, HiOutlineExclamationTriangle, HiOutlinePaperAirplane, HiOutlineSparkles, HiOutlineTag, HiOutlineCalendarDays, HiOutlineCommandLine } from 'react-icons/hi2'
import { FiTarget, FiTrendingUp, FiActivity, FiLayers, FiZap, FiCpu } from 'react-icons/fi'
import { BiPulse } from 'react-icons/bi'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MANAGER_AGENT_ID = '699958857929f75fa2684e4f'
const FEATURE_AGENT_ID = '6999586b7929f75fa2684e46'
const SENTIMENT_AGENT_ID = '6999586bdb37e68c87a52d30'
const MARKET_AGENT_ID = '6999586b711ecaca449d061c'
const ONDEMAND_AGENT_ID = '69995899cfb4f05aa49ea8bc'
const SCHEDULE_ID = '69995899399dfadeac37e1c7'

const LS_COMPETITORS = 'competitorpulse_competitors'
const LS_REPORTS = 'competitorpulse_reports'
const LS_CHAT = 'competitorpulse_chat_history'

const CATEGORIES = ['SaaS', 'Analytics', 'CRM', 'Marketing', 'DevTools', 'Security', 'Other'] as const

const AGENTS_INFO = [
  { id: MANAGER_AGENT_ID, name: 'CI Coordinator', purpose: 'Orchestrates full competitive intelligence reports', icon: FiCpu },
  { id: FEATURE_AGENT_ID, name: 'Feature & Pricing Research', purpose: 'Analyzes feature sets and pricing models', icon: FiLayers },
  { id: SENTIMENT_AGENT_ID, name: 'Customer Sentiment', purpose: 'Tracks customer sentiment and reviews', icon: BiPulse },
  { id: MARKET_AGENT_ID, name: 'Market Context', purpose: 'Monitors market trends and positioning', icon: FiTrendingUp },
  { id: ONDEMAND_AGENT_ID, name: 'On-Demand Analyst', purpose: 'Answers ad-hoc competitor questions', icon: FiZap },
]

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Competitor {
  id: string
  name: string
  url: string
  category: string
  notes: string
  isActive: boolean
  addedDate: string
}

interface FeatureComparison {
  feature_name?: string
  category?: string
  our_status?: string
  competitor_statuses?: Array<{ competitor?: string; status?: string; notes?: string }>
  gap_severity?: string
}

interface PricingAnalysis {
  competitor?: string
  pricing_model?: string
  price_range?: string
  recent_changes?: string
  positioning?: string
}

interface SentimentOverview {
  competitor?: string
  sentiment_score?: string
  trend?: string
  key_strengths?: string[]
  key_weaknesses?: string[]
}

interface StrategicOpportunity {
  opportunity?: string
  description?: string
  impact?: string
  effort?: string
  priority_rank?: string
  related_competitors?: string[]
}

interface ReportData {
  report_title?: string
  report_date?: string
  executive_summary?: string
  competitors_analyzed?: string[]
  feature_comparison?: FeatureComparison[]
  pricing_analysis?: PricingAnalysis[]
  sentiment_overview?: SentimentOverview[]
  strategic_opportunities?: StrategicOpportunity[]
  market_context_summary?: string
  key_takeaways?: string[]
}

interface StoredReport {
  id: string
  timestamp: string
  data: ReportData
  pdfUrl?: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  parsed?: {
    question_received?: string
    answer?: string
    key_findings?: Array<{ finding?: string; source?: string; relevance?: string }>
    strategic_implications?: string[]
    confidence_level?: string
    data_freshness?: string
  }
}

type NavScreen = 'dashboard' | 'competitors' | 'reports' | 'history' | 'insight'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function genId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

function parseAgentResult(result: AIAgentResponse) {
  if (!result?.success) return null
  let data = result?.response?.result
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return null }
  }
  return data
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function getSeverityColor(severity?: string) {
  const s = (severity ?? '').toLowerCase()
  if (s === 'high' || s === 'critical') return 'text-red-400 bg-red-400/10'
  if (s === 'medium' || s === 'moderate') return 'text-yellow-400 bg-yellow-400/10'
  if (s === 'low' || s === 'minor') return 'text-emerald-400 bg-emerald-400/10'
  return 'text-muted-foreground bg-muted'
}

function getImpactColor(impact?: string) {
  const i = (impact ?? '').toLowerCase()
  if (i === 'high') return 'text-emerald-400 border-emerald-400/30'
  if (i === 'medium') return 'text-yellow-400 border-yellow-400/30'
  if (i === 'low') return 'text-muted-foreground border-muted'
  return 'text-muted-foreground border-muted'
}

function getEffortColor(effort?: string) {
  const e = (effort ?? '').toLowerCase()
  if (e === 'low') return 'text-emerald-400 border-emerald-400/30'
  if (e === 'medium') return 'text-yellow-400 border-yellow-400/30'
  if (e === 'high') return 'text-red-400 border-red-400/30'
  return 'text-muted-foreground border-muted'
}

// ---------------------------------------------------------------------------
// Sample Data
// ---------------------------------------------------------------------------

const SAMPLE_COMPETITORS: Competitor[] = [
  { id: 's1', name: 'Acme Analytics', url: 'https://acme-analytics.io', category: 'Analytics', notes: 'Main competitor in BI space', isActive: true, addedDate: '2025-01-15' },
  { id: 's2', name: 'DataForge', url: 'https://dataforge.com', category: 'SaaS', notes: 'Enterprise data platform', isActive: true, addedDate: '2025-01-20' },
  { id: 's3', name: 'InsightHub', url: 'https://insighthub.co', category: 'Analytics', notes: 'SMB analytics tool', isActive: true, addedDate: '2025-02-01' },
  { id: 's4', name: 'SecureFlow', url: 'https://secureflow.io', category: 'Security', notes: 'Security-focused analytics', isActive: false, addedDate: '2025-02-10' },
]

const SAMPLE_REPORT: ReportData = {
  report_title: 'Competitive Intelligence Report - Q1 2025',
  report_date: '2025-02-17',
  executive_summary: 'Our competitive landscape is shifting. Acme Analytics has aggressively expanded their enterprise features while DataForge continues to undercut on pricing. InsightHub is gaining traction in the SMB segment with their simplified onboarding. Key opportunities exist in AI-powered analytics and real-time collaboration features where no competitor has established dominance.',
  competitors_analyzed: ['Acme Analytics', 'DataForge', 'InsightHub'],
  feature_comparison: [
    { feature_name: 'Real-time Dashboards', category: 'Core Analytics', our_status: 'Available', competitor_statuses: [{ competitor: 'Acme Analytics', status: 'Advanced', notes: 'Sub-second latency' }, { competitor: 'DataForge', status: 'Basic', notes: 'Limited customization' }], gap_severity: 'Medium' },
    { feature_name: 'AI Insights', category: 'AI/ML', our_status: 'Beta', competitor_statuses: [{ competitor: 'Acme Analytics', status: 'Not Available', notes: 'On roadmap for Q3' }, { competitor: 'InsightHub', status: 'Available', notes: 'GPT-powered summaries' }], gap_severity: 'High' },
    { feature_name: 'Team Collaboration', category: 'Collaboration', our_status: 'Available', competitor_statuses: [{ competitor: 'Acme Analytics', status: 'Available', notes: 'Slack integration' }, { competitor: 'DataForge', status: 'Not Available', notes: '' }], gap_severity: 'Low' },
    { feature_name: 'Custom Connectors', category: 'Integrations', our_status: 'Limited', competitor_statuses: [{ competitor: 'DataForge', status: 'Extensive', notes: '200+ connectors' }, { competitor: 'InsightHub', status: 'Basic', notes: '50 connectors' }], gap_severity: 'High' },
  ],
  pricing_analysis: [
    { competitor: 'Acme Analytics', pricing_model: 'Per-seat + usage', price_range: '$49-$199/user/mo', recent_changes: 'Increased enterprise tier by 15% in Jan 2025', positioning: 'Premium Enterprise' },
    { competitor: 'DataForge', pricing_model: 'Flat-rate tiers', price_range: '$29-$149/mo', recent_changes: 'Launched new starter plan at $29/mo', positioning: 'Value Leader' },
    { competitor: 'InsightHub', pricing_model: 'Freemium + per-seat', price_range: 'Free-$79/user/mo', recent_changes: 'Added annual discount of 20%', positioning: 'SMB-focused' },
  ],
  sentiment_overview: [
    { competitor: 'Acme Analytics', sentiment_score: '7.8/10', trend: 'up', key_strengths: ['Enterprise reliability', 'Customer support', 'Feature depth'], key_weaknesses: ['Expensive', 'Steep learning curve', 'Slow onboarding'] },
    { competitor: 'DataForge', sentiment_score: '6.5/10', trend: 'down', key_strengths: ['Affordable pricing', 'Simple interface'], key_weaknesses: ['Limited features', 'Reliability issues', 'Poor documentation'] },
    { competitor: 'InsightHub', sentiment_score: '8.2/10', trend: 'up', key_strengths: ['Easy to use', 'Quick setup', 'Modern UI'], key_weaknesses: ['Limited scalability', 'Missing advanced features'] },
  ],
  strategic_opportunities: [
    { opportunity: 'AI-Powered Analytics', description: 'Build advanced AI insights before Acme catches up. InsightHub has basic AI but no deep analytics.', impact: 'High', effort: 'High', priority_rank: '1', related_competitors: ['Acme Analytics', 'InsightHub'] },
    { opportunity: 'Connector Marketplace', description: 'Close the integration gap with DataForge by launching a connector marketplace for community-built integrations.', impact: 'High', effort: 'Medium', priority_rank: '2', related_competitors: ['DataForge'] },
    { opportunity: 'SMB Starter Plan', description: 'Compete with InsightHub and DataForge freemium plans by launching a limited free tier.', impact: 'Medium', effort: 'Low', priority_rank: '3', related_competitors: ['InsightHub', 'DataForge'] },
  ],
  market_context_summary: 'The analytics market is experiencing a shift toward AI-augmented insights and self-service BI. Enterprise spending on analytics tools grew 12% YoY. Key trends include embedded analytics, real-time processing, and natural language querying. The competitive landscape is consolidating with several M&A activities expected in H2 2025.',
  key_takeaways: [
    'AI analytics is the biggest competitive differentiator opportunity',
    'Pricing pressure from DataForge requires a competitive response',
    'InsightHub is the fastest-growing threat in the SMB segment',
    'Integration ecosystem is a critical gap to address',
    'Customer sentiment favors our reliability but penalizes our complexity',
  ],
}

const SAMPLE_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'sc1', role: 'user', content: 'What are the latest pricing changes for Acme Analytics?', timestamp: '2025-02-17T10:30:00Z',
  },
  {
    id: 'sc2', role: 'assistant', content: '', timestamp: '2025-02-17T10:30:15Z',
    parsed: {
      question_received: 'What are the latest pricing changes for Acme Analytics?',
      answer: 'Acme Analytics increased their enterprise tier pricing by 15% in January 2025, bringing the per-seat cost from $173/user/mo to $199/user/mo. Their mid-tier (Professional) pricing remained unchanged at $99/user/mo. They also introduced a new "Acme AI" add-on at $30/user/mo which packages their upcoming AI features.',
      key_findings: [
        { finding: '15% price increase on Enterprise tier', source: 'Acme pricing page', relevance: 'High' },
        { finding: 'New AI add-on announced at $30/user/mo', source: 'Acme blog post', relevance: 'High' },
        { finding: 'Professional tier unchanged at $99/user/mo', source: 'Acme pricing page', relevance: 'Medium' },
      ],
      strategic_implications: [
        'Enterprise customers may be more open to switching due to price increase',
        'AI add-on pricing sets a market benchmark for AI features',
        'Opportunity to position our AI features as included, not add-on',
      ],
      confidence_level: 'High',
      data_freshness: 'Last 30 days',
    },
  },
]

// ---------------------------------------------------------------------------
// ErrorBoundary
// ---------------------------------------------------------------------------

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ---------------------------------------------------------------------------
// Sidebar Navigation
// ---------------------------------------------------------------------------

function Sidebar({ activeScreen, onNavigate, scheduleActive }: { activeScreen: NavScreen; onNavigate: (s: NavScreen) => void; scheduleActive: boolean | null }) {
  const navItems: { key: NavScreen; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <HiOutlineChartBar className="w-5 h-5" /> },
    { key: 'competitors', label: 'Competitors', icon: <HiOutlineBuildingOffice2 className="w-5 h-5" /> },
    { key: 'reports', label: 'Reports', icon: <HiOutlineDocumentText className="w-5 h-5" /> },
    { key: 'history', label: 'Report History', icon: <HiOutlineClock className="w-5 h-5" /> },
    { key: 'insight', label: 'Quick Insight', icon: <HiOutlineChatBubbleLeftRight className="w-5 h-5" /> },
  ]

  return (
    <div className="w-64 min-h-screen bg-card border-r border-border flex flex-col shrink-0">
      <div className="p-5 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-accent/20 flex items-center justify-center">
            <BiPulse className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-foreground">CompetitorPulse</h1>
            <p className="text-[10px] text-muted-foreground tracking-wide uppercase">Intelligence Hub</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => (
          <button key={item.key} onClick={() => onNavigate(item.key)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${activeScreen === item.key ? 'bg-accent/15 text-accent' : 'text-muted-foreground hover:text-foreground hover:bg-secondary'}`}>
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className={`w-2 h-2 rounded-full ${scheduleActive === null ? 'bg-muted-foreground' : scheduleActive ? 'bg-emerald-400' : 'bg-red-400'}`} />
          <span>{scheduleActive === null ? 'Checking...' : scheduleActive ? 'Schedule Active' : 'Schedule Paused'}</span>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1 ml-4">Next: Mon 8:00 AM ET</p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Dashboard Screen
// ---------------------------------------------------------------------------

function DashboardScreen({
  competitors,
  currentReport,
  reports,
  onGenerate,
  generating,
  activeAgentId,
  sampleMode,
  scheduleData,
  scheduleLoading,
  onToggleSchedule,
  onTriggerNow,
  onRefreshSchedule,
}: {
  competitors: Competitor[]
  currentReport: ReportData | null
  reports: StoredReport[]
  onGenerate: () => void
  generating: boolean
  activeAgentId: string | null
  sampleMode: boolean
  scheduleData: Schedule | null
  scheduleLoading: boolean
  onToggleSchedule: () => void
  onTriggerNow: () => void
  onRefreshSchedule: () => void
}) {
  const report = sampleMode && !currentReport ? SAMPLE_REPORT : currentReport
  const comps = sampleMode && competitors.length === 0 ? SAMPLE_COMPETITORS : competitors
  const activeComps = comps.filter(c => c.isActive)

  const featureGaps = Array.isArray(report?.feature_comparison) ? report.feature_comparison.filter(f => (f.gap_severity ?? '').toLowerCase() === 'high' || (f.gap_severity ?? '').toLowerCase() === 'medium').length : 0
  const avgSentiment = Array.isArray(report?.sentiment_overview) && report.sentiment_overview.length > 0
    ? (report.sentiment_overview.reduce((acc, s) => acc + parseFloat(s.sentiment_score?.split('/')[0] ?? '0'), 0) / report.sentiment_overview.length).toFixed(1)
    : null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1">Competitive intelligence overview</p>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Competitors Tracked</p>
                <p className="text-2xl font-bold mt-1">{activeComps.length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                <FiTarget className="w-5 h-5 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Feature Gaps Found</p>
                <p className="text-2xl font-bold mt-1">{report ? featureGaps : '--'}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-yellow-400/10 flex items-center justify-center">
                <HiOutlineExclamationTriangle className="w-5 h-5 text-yellow-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Avg Sentiment</p>
                <p className="text-2xl font-bold mt-1">{avgSentiment ? `${avgSentiment}/10` : '--'}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-400/10 flex items-center justify-center">
                <FiActivity className="w-5 h-5 text-emerald-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Last Report</p>
                <p className="text-2xl font-bold mt-1">{report?.report_date ?? '--'}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-400/10 flex items-center justify-center">
                <HiOutlineCalendarDays className="w-5 h-5 text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Report Highlights */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <HiOutlineDocumentText className="w-4 h-4 text-accent" />
              Report Highlights
            </CardTitle>
          </CardHeader>
          <CardContent>
            {report ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Executive Summary</p>
                  <p className="text-sm text-foreground/90 leading-relaxed">{(report.executive_summary ?? '').slice(0, 200)}{(report.executive_summary ?? '').length > 200 ? '...' : ''}</p>
                </div>
                <Separator className="bg-border" />
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Key Takeaways</p>
                  {Array.isArray(report.key_takeaways) ? report.key_takeaways.slice(0, 3).map((t, i) => (
                    <div key={i} className="flex items-start gap-2 mb-2">
                      <HiOutlineCheckCircle className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                      <p className="text-sm text-foreground/80">{t}</p>
                    </div>
                  )) : <p className="text-sm text-muted-foreground">No takeaways available</p>}
                </div>
                {Array.isArray(report.sentiment_overview) && report.sentiment_overview.length > 0 && (
                  <>
                    <Separator className="bg-border" />
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Sentiment Snapshot</p>
                      <div className="space-y-2">
                        {report.sentiment_overview.map((s, i) => (
                          <div key={i} className="flex items-center justify-between text-sm">
                            <span className="text-foreground/80">{s.competitor ?? 'Unknown'}</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">{s.sentiment_score ?? '--'}</Badge>
                              {s.trend === 'up' && <HiOutlineArrowTrendingUp className="w-4 h-4 text-emerald-400" />}
                              {s.trend === 'down' && <HiOutlineArrowTrendingDown className="w-4 h-4 text-red-400" />}
                              {s.trend === 'stable' && <HiMinus className="w-4 h-4 text-yellow-400" />}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <HiOutlineDocumentText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No report generated yet</p>
                <p className="text-xs text-muted-foreground mt-1">Click "Generate Report" to get started</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Strategic Opportunities */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FiTarget className="w-4 h-4 text-accent" />
              Strategic Opportunities
            </CardTitle>
          </CardHeader>
          <CardContent>
            {Array.isArray(report?.strategic_opportunities) && report.strategic_opportunities.length > 0 ? (
              <div className="space-y-3">
                {report.strategic_opportunities.map((op, i) => (
                  <div key={i} className="p-3 rounded-lg bg-secondary/50 border border-border">
                    <div className="flex items-start justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-accent">#{op.priority_rank ?? i + 1}</span>
                        <p className="text-sm font-medium">{op.opportunity ?? 'Unnamed'}</p>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">{(op.description ?? '').slice(0, 100)}{(op.description ?? '').length > 100 ? '...' : ''}</p>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={`text-[10px] ${getImpactColor(op.impact)}`}>Impact: {op.impact ?? '--'}</Badge>
                      <Badge variant="outline" className={`text-[10px] ${getEffortColor(op.effort)}`}>Effort: {op.effort ?? '--'}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <FiTarget className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No opportunities identified yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Generate Report + Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <HiOutlineSparkles className="w-4 h-4 text-accent" />
              Generate Report
            </CardTitle>
            <CardDescription className="text-xs">Run a full competitive intelligence analysis across all active competitors</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={onGenerate} disabled={generating || activeComps.length === 0} className="w-full bg-accent text-accent-foreground hover:bg-accent/90 transition-all duration-200">
              {generating ? (
                <span className="flex items-center gap-2"><HiOutlineArrowPath className="w-4 h-4 animate-spin" /> Generating Report...</span>
              ) : (
                <span className="flex items-center gap-2"><HiOutlineSparkles className="w-4 h-4" /> Generate Full Report</span>
              )}
            </Button>
            {activeComps.length === 0 && <p className="text-xs text-muted-foreground mt-2 text-center">Add active competitors first</p>}
            {generating && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <HiOutlineArrowPath className="w-3 h-3 animate-spin text-accent" />
                  <span>Analyzing competitors{activeAgentId ? ` (${AGENTS_INFO.find(a => a.id === activeAgentId)?.name ?? 'agent'})` : ''}...</span>
                </div>
                <Skeleton className="h-2 w-full bg-muted" />
                <Skeleton className="h-2 w-3/4 bg-muted" />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <HiOutlineCalendarDays className="w-4 h-4 text-accent" />
              Automated Schedule
            </CardTitle>
            <CardDescription className="text-xs">Weekly competitive intelligence reports</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Every Monday at 8:00 AM ET</p>
                <p className="text-xs text-muted-foreground">Automatic competitive analysis</p>
              </div>
              <Switch checked={scheduleData?.is_active ?? false} onCheckedChange={onToggleSchedule} disabled={scheduleLoading} />
            </div>
            <Separator className="bg-border" />
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <HiOutlineSignal className="w-3.5 h-3.5" />
              <span>Status: {scheduleData?.is_active ? 'Active' : 'Paused'}</span>
              {scheduleData?.last_run_at && <span className="ml-auto">Last run: {new Date(scheduleData.last_run_at).toLocaleDateString()}</span>}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onTriggerNow} disabled={scheduleLoading} className="flex-1 text-xs">
                <HiOutlineBolt className="w-3.5 h-3.5 mr-1" /> Run Now
              </Button>
              <Button variant="outline" size="sm" onClick={onRefreshSchedule} disabled={scheduleLoading} className="text-xs">
                <HiOutlineArrowPath className={`w-3.5 h-3.5 ${scheduleLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Agent Status */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <FiCpu className="w-4 h-4 text-accent" />
            Agent Network
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {AGENTS_INFO.map((agent) => {
              const IconComp = agent.icon
              const isActive = activeAgentId === agent.id
              return (
                <div key={agent.id} className={`flex items-center gap-2 p-2 rounded-lg border transition-all duration-200 ${isActive ? 'border-accent bg-accent/5' : 'border-border bg-secondary/30'}`}>
                  <div className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-accent animate-pulse' : 'bg-muted-foreground/30'}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{agent.name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{agent.purpose.slice(0, 35)}...</p>
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Competitors Screen
// ---------------------------------------------------------------------------

function CompetitorsScreen({ competitors, setCompetitors, sampleMode }: { competitors: Competitor[]; setCompetitors: (c: Competitor[]) => void; sampleMode: boolean }) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', url: '', category: 'SaaS', notes: '' })

  const comps = sampleMode && competitors.length === 0 ? SAMPLE_COMPETITORS : competitors

  const handleSave = () => {
    if (!form.name.trim()) return
    if (editId) {
      const updated = comps.map(c => c.id === editId ? { ...c, name: form.name, url: form.url, category: form.category, notes: form.notes } : c)
      setCompetitors(updated)
    } else {
      const newComp: Competitor = {
        id: genId(),
        name: form.name,
        url: form.url,
        category: form.category,
        notes: form.notes,
        isActive: true,
        addedDate: new Date().toISOString().split('T')[0],
      }
      setCompetitors([...comps, newComp])
    }
    setForm({ name: '', url: '', category: 'SaaS', notes: '' })
    setEditId(null)
    setDialogOpen(false)
  }

  const handleEdit = (comp: Competitor) => {
    setForm({ name: comp.name, url: comp.url, category: comp.category, notes: comp.notes })
    setEditId(comp.id)
    setDialogOpen(true)
  }

  const handleDelete = (id: string) => {
    setCompetitors(comps.filter(c => c.id !== id))
  }

  const handleToggle = (id: string) => {
    setCompetitors(comps.map(c => c.id === id ? { ...c, isActive: !c.isActive } : c))
  }

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'Analytics': return <HiOutlineChartBar className="w-4 h-4" />
      case 'Security': return <HiOutlineShieldCheck className="w-4 h-4" />
      case 'SaaS': return <HiOutlineGlobeAlt className="w-4 h-4" />
      case 'DevTools': return <HiOutlineCommandLine className="w-4 h-4" />
      default: return <HiOutlineBuildingOffice2 className="w-4 h-4" />
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Competitors</h2>
          <p className="text-sm text-muted-foreground mt-1">Manage your competitive landscape</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) { setEditId(null); setForm({ name: '', url: '', category: 'SaaS', notes: '' }) } }}>
          <DialogTrigger asChild>
            <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
              <HiOutlinePlus className="w-4 h-4 mr-1.5" /> Add Competitor
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-border">
            <DialogHeader>
              <DialogTitle>{editId ? 'Edit Competitor' : 'Add Competitor'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div>
                <Label className="text-xs">Company Name *</Label>
                <Input placeholder="e.g. Acme Corp" value={form.name} onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))} className="mt-1 bg-secondary border-border" />
              </div>
              <div>
                <Label className="text-xs">Website URL</Label>
                <Input placeholder="https://example.com" value={form.url} onChange={(e) => setForm(prev => ({ ...prev, url: e.target.value }))} className="mt-1 bg-secondary border-border" />
              </div>
              <div>
                <Label className="text-xs">Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm(prev => ({ ...prev, category: v }))}>
                  <SelectTrigger className="mt-1 bg-secondary border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border">
                    {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Notes</Label>
                <Textarea placeholder="Key details about this competitor..." value={form.notes} onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))} className="mt-1 bg-secondary border-border" rows={3} />
              </div>
              <Button onClick={handleSave} disabled={!form.name.trim()} className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
                {editId ? 'Save Changes' : 'Add Competitor'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {comps.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-16 text-center">
            <HiOutlineBuildingOffice2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No competitors added yet</h3>
            <p className="text-sm text-muted-foreground mb-4">Add your first competitor to start tracking the competitive landscape</p>
            <Button onClick={() => setDialogOpen(true)} className="bg-accent text-accent-foreground hover:bg-accent/90">
              <HiOutlinePlus className="w-4 h-4 mr-1.5" /> Add Your First Competitor
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {comps.map((comp) => (
            <Card key={comp.id} className={`bg-card border-border transition-all duration-200 ${!comp.isActive ? 'opacity-60' : ''}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground">
                      {getCategoryIcon(comp.category)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{comp.name}</p>
                      <Badge variant="outline" className="text-[10px] mt-0.5">{comp.category}</Badge>
                    </div>
                  </div>
                  <Switch checked={comp.isActive} onCheckedChange={() => handleToggle(comp.id)} />
                </div>
                {comp.url && (
                  <a href={comp.url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline flex items-center gap-1 mb-2">
                    <HiOutlineGlobeAlt className="w-3 h-3" /> {comp.url.replace(/^https?:\/\//, '')}
                  </a>
                )}
                {comp.notes && <p className="text-xs text-muted-foreground mb-3">{comp.notes}</p>}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <span className="text-[10px] text-muted-foreground">Added {comp.addedDate}</span>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleEdit(comp)}>
                      <HiOutlinePencil className="w-3.5 h-3.5 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleDelete(comp.id)}>
                      <HiOutlineTrash className="w-3.5 h-3.5 text-red-400" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Report View Screen
// ---------------------------------------------------------------------------

function ReportViewScreen({ report, pdfUrl, sampleMode }: { report: ReportData | null; pdfUrl?: string; sampleMode: boolean }) {
  const data = sampleMode && !report ? SAMPLE_REPORT : report

  if (!data) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold tracking-tight">Reports</h2>
        <Card className="bg-card border-border">
          <CardContent className="py-16 text-center">
            <HiOutlineDocumentText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No report available</h3>
            <p className="text-sm text-muted-foreground">Generate a report from the Dashboard to view it here</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{data.report_title ?? 'Competitive Intelligence Report'}</h2>
          <p className="text-sm text-muted-foreground mt-1">{data.report_date ?? 'No date'} | {Array.isArray(data.competitors_analyzed) ? data.competitors_analyzed.join(', ') : 'No competitors listed'}</p>
        </div>
        {pdfUrl && (
          <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" className="border-border">
              <HiOutlineArrowDownTray className="w-4 h-4 mr-1.5" /> Export PDF
            </Button>
          </a>
        )}
      </div>

      {/* Key Takeaways */}
      {Array.isArray(data.key_takeaways) && data.key_takeaways.length > 0 && (
        <Card className="bg-accent/5 border-accent/20">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-accent uppercase tracking-wide mb-3">Key Takeaways</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {data.key_takeaways.map((t, i) => (
                <div key={i} className="flex items-start gap-2">
                  <HiOutlineCheckCircle className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                  <p className="text-sm">{t}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Executive Summary */}
      {data.executive_summary && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Executive Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-foreground/90 leading-relaxed">{renderMarkdown(data.executive_summary)}</div>
          </CardContent>
        </Card>
      )}

      {/* Market Context */}
      {data.market_context_summary && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><FiTrendingUp className="w-4 h-4 text-accent" /> Market Context</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-foreground/90 leading-relaxed">{renderMarkdown(data.market_context_summary)}</div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="features" className="w-full">
        <TabsList className="bg-secondary border border-border">
          <TabsTrigger value="features" className="text-xs data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Feature Matrix</TabsTrigger>
          <TabsTrigger value="pricing" className="text-xs data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Pricing</TabsTrigger>
          <TabsTrigger value="sentiment" className="text-xs data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Sentiment</TabsTrigger>
          <TabsTrigger value="opportunities" className="text-xs data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Opportunities</TabsTrigger>
        </TabsList>

        {/* Feature Matrix */}
        <TabsContent value="features">
          <Card className="bg-card border-border">
            <CardContent className="p-0">
              <ScrollArea className="w-full">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead className="text-xs">Feature</TableHead>
                      <TableHead className="text-xs">Category</TableHead>
                      <TableHead className="text-xs">Our Status</TableHead>
                      <TableHead className="text-xs">Competitor Status</TableHead>
                      <TableHead className="text-xs text-right">Gap</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {Array.isArray(data.feature_comparison) && data.feature_comparison.length > 0 ? data.feature_comparison.map((f, i) => (
                      <TableRow key={i} className="border-border">
                        <TableCell className="text-sm font-medium">{f.feature_name ?? '--'}</TableCell>
                        <TableCell><Badge variant="outline" className="text-[10px]">{f.category ?? '--'}</Badge></TableCell>
                        <TableCell className="text-sm">{f.our_status ?? '--'}</TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {Array.isArray(f.competitor_statuses) ? f.competitor_statuses.map((cs, j) => (
                              <div key={j} className="text-xs">
                                <span className="font-medium">{cs.competitor ?? ''}:</span> {cs.status ?? ''}{cs.notes ? ` (${cs.notes})` : ''}
                              </div>
                            )) : <span className="text-xs text-muted-foreground">--</span>}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge className={`text-[10px] ${getSeverityColor(f.gap_severity)}`}>{f.gap_severity ?? 'N/A'}</Badge>
                        </TableCell>
                      </TableRow>
                    )) : (
                      <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">No feature comparison data</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pricing */}
        <TabsContent value="pricing">
          <Card className="bg-card border-border">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead className="text-xs">Competitor</TableHead>
                    <TableHead className="text-xs">Pricing Model</TableHead>
                    <TableHead className="text-xs">Price Range</TableHead>
                    <TableHead className="text-xs">Recent Changes</TableHead>
                    <TableHead className="text-xs">Positioning</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Array.isArray(data.pricing_analysis) && data.pricing_analysis.length > 0 ? data.pricing_analysis.map((p, i) => (
                    <TableRow key={i} className="border-border">
                      <TableCell className="text-sm font-medium">{p.competitor ?? '--'}</TableCell>
                      <TableCell className="text-sm">{p.pricing_model ?? '--'}</TableCell>
                      <TableCell><Badge variant="outline" className="text-xs">{p.price_range ?? '--'}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[200px]">{p.recent_changes ?? '--'}</TableCell>
                      <TableCell><Badge className="text-[10px] bg-accent/10 text-accent">{p.positioning ?? '--'}</Badge></TableCell>
                    </TableRow>
                  )) : (
                    <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">No pricing data</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Sentiment */}
        <TabsContent value="sentiment">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.isArray(data.sentiment_overview) && data.sentiment_overview.length > 0 ? data.sentiment_overview.map((s, i) => (
              <Card key={i} className="bg-card border-border">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold">{s.competitor ?? 'Unknown'}</h4>
                    <div className="flex items-center gap-1.5">
                      <span className="text-lg font-bold">{s.sentiment_score ?? '--'}</span>
                      {s.trend === 'up' && <HiOutlineArrowTrendingUp className="w-5 h-5 text-emerald-400" />}
                      {s.trend === 'down' && <HiOutlineArrowTrendingDown className="w-5 h-5 text-red-400" />}
                      {s.trend === 'stable' && <HiMinus className="w-5 h-5 text-yellow-400" />}
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Strengths</p>
                      <div className="flex flex-wrap gap-1">
                        {Array.isArray(s.key_strengths) ? s.key_strengths.map((st, j) => (
                          <Badge key={j} variant="outline" className="text-[10px] text-emerald-400 border-emerald-400/30">{st}</Badge>
                        )) : <span className="text-xs text-muted-foreground">--</span>}
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">Weaknesses</p>
                      <div className="flex flex-wrap gap-1">
                        {Array.isArray(s.key_weaknesses) ? s.key_weaknesses.map((w, j) => (
                          <Badge key={j} variant="outline" className="text-[10px] text-red-400 border-red-400/30">{w}</Badge>
                        )) : <span className="text-xs text-muted-foreground">--</span>}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )) : (
              <Card className="col-span-full bg-card border-border">
                <CardContent className="py-8 text-center text-sm text-muted-foreground">No sentiment data available</CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Opportunities */}
        <TabsContent value="opportunities">
          <div className="space-y-3">
            {Array.isArray(data.strategic_opportunities) && data.strategic_opportunities.length > 0 ? data.strategic_opportunities.map((op, i) => (
              <Card key={i} className="bg-card border-border">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center text-accent font-bold text-sm">#{op.priority_rank ?? i + 1}</div>
                      <div>
                        <p className="text-sm font-semibold">{op.opportunity ?? 'Unnamed'}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className={`text-[10px] ${getImpactColor(op.impact)}`}>Impact: {op.impact ?? '--'}</Badge>
                          <Badge variant="outline" className={`text-[10px] ${getEffortColor(op.effort)}`}>Effort: {op.effort ?? '--'}</Badge>
                        </div>
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">{op.description ?? ''}</p>
                  {Array.isArray(op.related_competitors) && op.related_competitors.length > 0 && (
                    <div className="flex items-center gap-1.5 mt-3">
                      <HiOutlineTag className="w-3 h-3 text-muted-foreground" />
                      {op.related_competitors.map((rc, j) => (
                        <Badge key={j} variant="outline" className="text-[10px]">{rc}</Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )) : (
              <Card className="bg-card border-border">
                <CardContent className="py-8 text-center text-sm text-muted-foreground">No opportunities data</CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Report History Screen
// ---------------------------------------------------------------------------

function HistoryScreen({ reports, onViewReport, sampleMode }: { reports: StoredReport[]; onViewReport: (r: StoredReport) => void; sampleMode: boolean }) {
  const displayReports = sampleMode && reports.length === 0 ? [
    { id: 'sr1', timestamp: '2025-02-17T10:00:00Z', data: SAMPLE_REPORT, pdfUrl: undefined },
    { id: 'sr2', timestamp: '2025-02-10T08:00:00Z', data: { ...SAMPLE_REPORT, report_title: 'Weekly CI Report - Feb 10', report_date: '2025-02-10' }, pdfUrl: undefined },
  ] as StoredReport[] : reports

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Report History</h2>
        <p className="text-sm text-muted-foreground mt-1">{displayReports.length} report{displayReports.length !== 1 ? 's' : ''} generated</p>
      </div>

      {displayReports.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-16 text-center">
            <HiOutlineClock className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No reports yet</h3>
            <p className="text-sm text-muted-foreground">Generated reports will appear here</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {displayReports.map((r) => {
            const competitorCount = Array.isArray(r.data?.competitors_analyzed) ? r.data.competitors_analyzed.length : 0
            const gapCount = Array.isArray(r.data?.feature_comparison) ? r.data.feature_comparison.filter(f => (f.gap_severity ?? '').toLowerCase() === 'high').length : 0
            const oppCount = Array.isArray(r.data?.strategic_opportunities) ? r.data.strategic_opportunities.length : 0
            return (
              <Card key={r.id} className="bg-card border-border hover:border-accent/30 transition-all duration-200 cursor-pointer" onClick={() => onViewReport(r)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                        <HiOutlineDocumentText className="w-5 h-5 text-accent" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{r.data?.report_title ?? 'Untitled Report'}</p>
                        <p className="text-xs text-muted-foreground">{new Date(r.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right hidden sm:block">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{competitorCount} competitors</span>
                          <span className="text-border">|</span>
                          <span>{gapCount} high gaps</span>
                          <span className="text-border">|</span>
                          <span>{oppCount} opportunities</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <HiOutlineEye className="w-4 h-4 text-accent" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Quick Insight Screen
// ---------------------------------------------------------------------------

function InsightScreen({ chatHistory, setChatHistory, sampleMode, activeAgentId, setActiveAgentId }: {
  chatHistory: ChatMessage[]
  setChatHistory: (msgs: ChatMessage[]) => void
  sampleMode: boolean
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const messages = sampleMode && chatHistory.length === 0 ? SAMPLE_CHAT_MESSAGES : chatHistory

  const suggestedQuestions = [
    'Latest pricing changes for Acme Analytics',
    'Feature comparison for AI analytics tools',
    'Market trends in business intelligence',
    'How does DataForge compare to InsightHub?',
  ]

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages.length])

  const handleSend = async (msg?: string) => {
    const text = msg ?? input.trim()
    if (!text) return
    setInput('')
    setError(null)

    const userMsg: ChatMessage = {
      id: genId(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    }
    const updatedHistory = [...chatHistory, userMsg]
    setChatHistory(updatedHistory)

    setLoading(true)
    setActiveAgentId(ONDEMAND_AGENT_ID)

    try {
      const result = await callAIAgent(text, ONDEMAND_AGENT_ID)
      const parsed = parseAgentResult(result)

      const assistantMsg: ChatMessage = {
        id: genId(),
        role: 'assistant',
        content: parsed?.answer ?? result?.response?.message ?? 'No response received.',
        timestamp: new Date().toISOString(),
        parsed: parsed ? {
          question_received: parsed?.question_received,
          answer: parsed?.answer,
          key_findings: Array.isArray(parsed?.key_findings) ? parsed.key_findings : undefined,
          strategic_implications: Array.isArray(parsed?.strategic_implications) ? parsed.strategic_implications : undefined,
          confidence_level: parsed?.confidence_level,
          data_freshness: parsed?.data_freshness,
        } : undefined,
      }
      setChatHistory([...updatedHistory, assistantMsg])
    } catch {
      setError('Failed to get response. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-2rem)]">
      <div className="mb-4">
        <h2 className="text-2xl font-bold tracking-tight">Quick Insight</h2>
        <p className="text-sm text-muted-foreground mt-1">Ask ad-hoc questions about competitors</p>
      </div>

      <Card className="bg-card border-border flex-1 flex flex-col min-h-0">
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          <div className="space-y-4">
            {messages.length === 0 && !loading && (
              <div className="text-center py-12">
                <HiOutlineMagnifyingGlass className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground mb-1">Ask anything about your competitors</p>
                <p className="text-xs text-muted-foreground">Powered by the On-Demand Analyst agent</p>
              </div>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] ${msg.role === 'user' ? 'bg-accent text-accent-foreground rounded-2xl rounded-br-md px-4 py-2.5' : 'w-full'}`}>
                  {msg.role === 'user' ? (
                    <p className="text-sm">{msg.content}</p>
                  ) : (
                    <div className="space-y-3">
                      {/* Main Answer */}
                      <div className="bg-secondary/50 rounded-2xl rounded-bl-md p-4 border border-border">
                        <div className="text-sm leading-relaxed">{renderMarkdown(msg.parsed?.answer ?? msg.content)}</div>
                        {msg.parsed?.confidence_level && msg.parsed?.data_freshness && (
                          <div className="flex items-center gap-2 mt-3 pt-2 border-t border-border">
                            <Badge variant="outline" className="text-[10px] text-accent border-accent/30">Confidence: {msg.parsed.confidence_level}</Badge>
                            <Badge variant="outline" className="text-[10px]">Data: {msg.parsed.data_freshness}</Badge>
                          </div>
                        )}
                      </div>

                      {/* Key Findings */}
                      {Array.isArray(msg.parsed?.key_findings) && msg.parsed.key_findings.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1">Key Findings</p>
                          {msg.parsed.key_findings.map((f, j) => (
                            <div key={j} className="bg-secondary/30 rounded-lg p-3 border border-border">
                              <p className="text-sm">{f.finding ?? ''}</p>
                              <div className="flex items-center gap-2 mt-1.5">
                                {f.source && <Badge variant="outline" className="text-[10px]">{f.source}</Badge>}
                                {f.relevance && <Badge variant="outline" className={`text-[10px] ${f.relevance === 'High' ? 'text-accent border-accent/30' : ''}`}>{f.relevance}</Badge>}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Strategic Implications */}
                      {Array.isArray(msg.parsed?.strategic_implications) && msg.parsed.strategic_implications.length > 0 && (
                        <div className="bg-accent/5 rounded-lg p-3 border border-accent/10">
                          <p className="text-xs font-semibold text-accent uppercase tracking-wide mb-2">Strategic Implications</p>
                          <ul className="space-y-1.5">
                            {msg.parsed.strategic_implications.map((si, j) => (
                              <li key={j} className="flex items-start gap-2 text-sm">
                                <HiOutlineChevronRight className="w-3.5 h-3.5 text-accent mt-0.5 shrink-0" />
                                {si}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-secondary/50 rounded-2xl rounded-bl-md p-4 border border-border max-w-[85%]">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <HiOutlineArrowPath className="w-4 h-4 animate-spin text-accent" />
                    Analyzing your question...
                  </div>
                  <div className="mt-2 space-y-2">
                    <Skeleton className="h-3 w-full bg-muted" />
                    <Skeleton className="h-3 w-4/5 bg-muted" />
                    <Skeleton className="h-3 w-3/5 bg-muted" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border">
          {error && (
            <div className="flex items-center gap-2 text-xs text-red-400 mb-2">
              <HiOutlineExclamationTriangle className="w-3.5 h-3.5" />
              {error}
            </div>
          )}

          {/* Suggested Questions */}
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {suggestedQuestions.map((q, i) => (
                <button key={i} onClick={() => handleSend(q)} className="text-xs px-3 py-1.5 rounded-full bg-secondary border border-border text-muted-foreground hover:text-foreground hover:border-accent/30 transition-all duration-200">{q}</button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <Input placeholder="Ask about competitors..." value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() } }} disabled={loading} className="bg-secondary border-border" />
            <Button onClick={() => handleSend()} disabled={!input.trim() || loading} className="bg-accent text-accent-foreground hover:bg-accent/90 shrink-0">
              <HiOutlinePaperAirplane className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function Page() {
  const [activeScreen, setActiveScreen] = useState<NavScreen>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)

  // Data state
  const [competitors, setCompetitors] = useState<Competitor[]>([])
  const [reports, setReports] = useState<StoredReport[]>([])
  const [currentReport, setCurrentReport] = useState<ReportData | null>(null)
  const [currentPdfUrl, setCurrentPdfUrl] = useState<string | undefined>(undefined)
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([])

  // Schedule state
  const [scheduleData, setScheduleData] = useState<Schedule | null>(null)
  const [scheduleLoading, setScheduleLoading] = useState(false)

  // Hydration safe flag
  const [mounted, setMounted] = useState(false)

  // Load from localStorage on mount
  useEffect(() => {
    setMounted(true)
    try {
      const storedComps = localStorage.getItem(LS_COMPETITORS)
      if (storedComps) setCompetitors(JSON.parse(storedComps))
    } catch { /* ignore */ }
    try {
      const storedReports = localStorage.getItem(LS_REPORTS)
      if (storedReports) {
        const parsed = JSON.parse(storedReports)
        if (Array.isArray(parsed)) {
          setReports(parsed)
          if (parsed.length > 0) {
            setCurrentReport(parsed[0].data)
            setCurrentPdfUrl(parsed[0].pdfUrl)
          }
        }
      }
    } catch { /* ignore */ }
    try {
      const storedChat = localStorage.getItem(LS_CHAT)
      if (storedChat) setChatHistory(JSON.parse(storedChat))
    } catch { /* ignore */ }
  }, [])

  // Save to localStorage on change
  useEffect(() => {
    if (!mounted) return
    try { localStorage.setItem(LS_COMPETITORS, JSON.stringify(competitors)) } catch { /* ignore */ }
  }, [competitors, mounted])

  useEffect(() => {
    if (!mounted) return
    try { localStorage.setItem(LS_REPORTS, JSON.stringify(reports)) } catch { /* ignore */ }
  }, [reports, mounted])

  useEffect(() => {
    if (!mounted) return
    try { localStorage.setItem(LS_CHAT, JSON.stringify(chatHistory)) } catch { /* ignore */ }
  }, [chatHistory, mounted])

  // Load schedule data
  const loadScheduleData = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await listSchedules()
      if (result.success && Array.isArray(result.schedules)) {
        const found = result.schedules.find(s => s.id === SCHEDULE_ID)
        if (found) {
          setScheduleData(found)
        } else if (result.schedules.length > 0) {
          setScheduleData(result.schedules[0])
        }
      }
    } catch { /* ignore */ }
    setScheduleLoading(false)
  }, [])

  useEffect(() => {
    loadScheduleData()
  }, [loadScheduleData])

  // Handle competitor update with save
  const handleSetCompetitors = useCallback((newComps: Competitor[]) => {
    setCompetitors(newComps)
  }, [])

  // Handle chat update
  const handleSetChatHistory = useCallback((msgs: ChatMessage[]) => {
    setChatHistory(msgs)
  }, [])

  // Generate Report
  const handleGenerate = useCallback(async () => {
    const activeComps = competitors.filter(c => c.isActive)
    if (activeComps.length === 0) return

    setGenerating(true)
    setGenerateError(null)
    setActiveAgentId(MANAGER_AGENT_ID)

    const competitorList = activeComps.map(c => `${c.name} (${c.url || 'no url'})`).join(', ')
    const message = `Generate a comprehensive competitive intelligence report for the following competitors: ${competitorList}. Analyze features, pricing, customer sentiment, and strategic opportunities.`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)
      const data = parseAgentResult(result)

      if (data) {
        setCurrentReport(data as ReportData)

        const files = Array.isArray(result?.module_outputs?.artifact_files) ? result.module_outputs.artifact_files : []
        const pdfFile = files.find(f => f.format_type === 'pdf' || (f.name ?? '').toLowerCase().includes('.pdf'))
        const pdfUrl = pdfFile?.file_url ?? (files.length > 0 ? files[0].file_url : undefined)
        setCurrentPdfUrl(pdfUrl)

        const storedReport: StoredReport = {
          id: genId(),
          timestamp: new Date().toISOString(),
          data: data as ReportData,
          pdfUrl,
        }
        setReports(prev => [storedReport, ...prev])
      } else {
        setGenerateError('Failed to parse report data. The agent may not have returned valid JSON.')
      }
    } catch {
      setGenerateError('Failed to generate report. Please try again.')
    } finally {
      setGenerating(false)
      setActiveAgentId(null)
    }
  }, [competitors])

  // Schedule actions
  const handleToggleSchedule = useCallback(async () => {
    if (!scheduleData) return
    setScheduleLoading(true)
    try {
      if (scheduleData.is_active) {
        await pauseSchedule(scheduleData.id)
      } else {
        await resumeSchedule(scheduleData.id)
      }
      await loadScheduleData()
    } catch { /* ignore */ }
    setScheduleLoading(false)
  }, [scheduleData, loadScheduleData])

  const handleTriggerNow = useCallback(async () => {
    if (!scheduleData) return
    setScheduleLoading(true)
    try {
      await triggerScheduleNow(scheduleData.id)
    } catch { /* ignore */ }
    setScheduleLoading(false)
  }, [scheduleData])

  // View report from history
  const handleViewReport = useCallback((r: StoredReport) => {
    setCurrentReport(r.data)
    setCurrentPdfUrl(r.pdfUrl)
    setActiveScreen('reports')
  }, [])

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3">
          <HiOutlineArrowPath className="w-5 h-5 animate-spin text-accent" />
          <p className="text-sm text-muted-foreground">Loading CompetitorPulse...</p>
        </div>
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <TooltipProvider>
        <div className="min-h-screen bg-background text-foreground flex">
          {/* Sidebar */}
          <Sidebar activeScreen={activeScreen} onNavigate={setActiveScreen} scheduleActive={scheduleData?.is_active ?? null} />

          {/* Main Content */}
          <div className="flex-1 min-h-screen overflow-y-auto">
            <div className="max-w-7xl mx-auto p-6">
              {/* Top Bar */}
              <div className="flex items-center justify-end mb-6 gap-3">
                {generateError && (
                  <div className="flex items-center gap-2 text-xs text-red-400 mr-auto bg-red-400/10 px-3 py-1.5 rounded-lg">
                    <HiOutlineExclamationTriangle className="w-3.5 h-3.5" />
                    {generateError}
                    <button onClick={() => setGenerateError(null)} className="ml-1 hover:text-red-300"><HiOutlineXMark className="w-3.5 h-3.5" /></button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
                  <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
                </div>
              </div>

              {/* Screen Content */}
              {activeScreen === 'dashboard' && (
                <DashboardScreen
                  competitors={competitors}
                  currentReport={currentReport}
                  reports={reports}
                  onGenerate={handleGenerate}
                  generating={generating}
                  activeAgentId={activeAgentId}
                  sampleMode={sampleMode}
                  scheduleData={scheduleData}
                  scheduleLoading={scheduleLoading}
                  onToggleSchedule={handleToggleSchedule}
                  onTriggerNow={handleTriggerNow}
                  onRefreshSchedule={loadScheduleData}
                />
              )}
              {activeScreen === 'competitors' && (
                <CompetitorsScreen
                  competitors={competitors}
                  setCompetitors={handleSetCompetitors}
                  sampleMode={sampleMode}
                />
              )}
              {activeScreen === 'reports' && (
                <ReportViewScreen
                  report={currentReport}
                  pdfUrl={currentPdfUrl}
                  sampleMode={sampleMode}
                />
              )}
              {activeScreen === 'history' && (
                <HistoryScreen
                  reports={reports}
                  onViewReport={handleViewReport}
                  sampleMode={sampleMode}
                />
              )}
              {activeScreen === 'insight' && (
                <InsightScreen
                  chatHistory={chatHistory}
                  setChatHistory={handleSetChatHistory}
                  sampleMode={sampleMode}
                  activeAgentId={activeAgentId}
                  setActiveAgentId={setActiveAgentId}
                />
              )}
            </div>
          </div>
        </div>
      </TooltipProvider>
    </ErrorBoundary>
  )
}
