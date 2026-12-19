#!/usr/bin/env node

import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { createSign } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'

const DEFAULT_CONFIG_DIR = join(homedir(), '.config', 'lydias-ax')
const DEFAULT_ENV_FILE = join(DEFAULT_CONFIG_DIR, 'ga4-briefing.env')
const DEFAULT_SA_JSON_PATH = join(DEFAULT_CONFIG_DIR, 'ga4-sa.json')
const SITE_URL = 'https://lydia-s-ax.vercel.app'

const loadEnvFile = (filePath) => {
  if (!existsSync(filePath)) {
    return
  }
  const content = readFileSync(filePath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '' || line.startsWith('#')) {
      continue
    }
    const eqIndex = line.indexOf('=')
    if (eqIndex <= 0) {
      continue
    }
    const key = line.slice(0, eqIndex).trim()
    let value = line.slice(eqIndex + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith('\'') && value.endsWith('\''))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined || process.env[key] === '') {
      process.env[key] = value
    }
  }
}

const parseArgs = (argv) => {
  const args = {
    date: null,
    dryRun: false,
    mock: false,
    noThread: false,
    envFile: DEFAULT_ENV_FILE,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token === '--dry-run') {
      args.dryRun = true
    }
    else if (token === '--mock') {
      args.mock = true
    }
    else if (token === '--no-thread') {
      args.noThread = true
    }
    else if (token === '--date' && argv[i + 1]) {
      args.date = argv[i + 1]
      i += 1
    }
    else if (token === '--env-file' && argv[i + 1]) {
      args.envFile = argv[i + 1]
      i += 1
    }
  }
  return args
}

const formatDateKst = (dateObj) => {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatter.format(dateObj)
}

const shiftDateStr = (yyyyMmDd, deltaDays) => {
  const [y, m, d] = yyyyMmDd.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays))
  return utc.toISOString().slice(0, 10)
}

const formatKoreanMonthDay = (yyyyMmDd) => {
  const [, m, d] = yyyyMmDd.split('-').map(Number)
  return `${m}월 ${d}일`
}

const formatDuration = (seconds) => {
  const rounded = Math.max(0, Math.round(Number(seconds) || 0))
  const mins = Math.floor(rounded / 60)
  const secs = rounded % 60
  if (mins === 0) {
    return `${secs}초`
  }
  return `${mins}분 ${secs}초`
}

const formatDeltaText = (current, previous) => {
  if (previous === 0) {
    if (current === 0) {
      return '어제와 동일'
    }
    return '전일 방문자 없음'
  }
  const diff = current - previous
  if (diff === 0) {
    return '어제와 동일'
  }
  const pct = Math.round((Math.abs(diff) / previous) * 100)
  return diff > 0 ? `어제보다 ${pct}%↑` : `어제보다 ${pct}%↓`
}

const base64UrlEncode = (input) => {
  const buffer = typeof input === 'string' ? Buffer.from(input, 'utf8') : input
  return buffer
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/g, '')
}

const getGoogleAccessToken = async (serviceAccount) => {
  const now = Math.floor(Date.now() / 1000)
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claimSet = base64UrlEncode(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }))
  const signingInput = `${header}.${claimSet}`
  const signer = createSign('RSA-SHA256')
  signer.update(signingInput)
  signer.end()
  const signature = base64UrlEncode(signer.sign(serviceAccount.private_key))
  const assertion = `${signingInput}.${signature}`

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Google OAuth token exchange failed (${res.status}): ${errText}`)
  }

  const data = await res.json()
  return data.access_token
}

const runGa4Report = async (propertyId, accessToken, body, dimensionFilter) => {
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`
  const payload = dimensionFilter ? { ...body, dimensionFilter } : body
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`GA4 runReport failed (${res.status}): ${errText}`)
  }

  return res.json()
}

const buildDimensionFilter = ({ streamId, hostName }) => {
  const filters = []
  if (streamId) {
    filters.push({
      filter: {
        fieldName: 'streamId',
        stringFilter: { matchType: 'EXACT', value: streamId },
      },
    })
  }
  if (hostName) {
    filters.push({
      filter: {
        fieldName: 'hostName',
        stringFilter: { matchType: 'EXACT', value: hostName },
      },
    })
  }
  if (filters.length === 0) {
    return null
  }
  if (filters.length === 1) {
    return filters[0]
  }
  return { andGroup: { expressions: filters } }
}

const numMetric = (row, idx) => Number(row?.metricValues?.[idx]?.value ?? 0)
const strDim = (row, idx) => row?.dimensionValues?.[idx]?.value ?? ''

const fetchGa4Snapshot = async (propertyId, serviceAccountPath, targetDate, filterOptions = {}) => {
  const prevDate = shiftDateStr(targetDate, -1)
  const weekStartDate = shiftDateStr(targetDate, -6)
  const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf8'))
  const accessToken = await getGoogleAccessToken(serviceAccount)
  const dimensionFilter = buildDimensionFilter(filterOptions)

  const [overviewCurrent, overviewPrev, trafficRes, pagesRes, flowRes, trendRes] = await Promise.all([
    runGa4Report(propertyId, accessToken, {
      dateRanges: [{ startDate: targetDate, endDate: targetDate }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'newUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' },
        { name: 'averageSessionDuration' },
        { name: 'engagementRate' },
      ],
    }, dimensionFilter),
    runGa4Report(propertyId, accessToken, {
      dateRanges: [{ startDate: prevDate, endDate: prevDate }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' },
      ],
    }, dimensionFilter),
    runGa4Report(propertyId, accessToken, {
      dateRanges: [{ startDate: targetDate, endDate: targetDate }],
      dimensions: [
        { name: 'sessionDefaultChannelGroup' },
        { name: 'sessionSourceMedium' },
      ],
      metrics: [
        { name: 'activeUsers' },
        { name: 'sessions' },
        { name: 'screenPageViews' },
      ],
      orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      limit: 10,
    }, dimensionFilter),
    runGa4Report(propertyId, accessToken, {
      dateRanges: [{ startDate: targetDate, endDate: targetDate }],
      dimensions: [
        { name: 'pagePath' },
        { name: 'pageTitle' },
      ],
      metrics: [
        { name: 'screenPageViews' },
        { name: 'activeUsers' },
        { name: 'averageSessionDuration' },
        { name: 'bounceRate' },
      ],
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
      limit: 15,
    }, dimensionFilter),
    runGa4Report(propertyId, accessToken, {
      dateRanges: [{ startDate: targetDate, endDate: targetDate }],
      dimensions: [
        { name: 'landingPagePlusQueryString' },
        { name: 'pagePath' },
        { name: 'pageTitle' },
      ],
      metrics: [
        { name: 'sessions' },
        { name: 'activeUsers' },
        { name: 'screenPageViews' },
      ],
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      limit: 20,
    }, dimensionFilter),
    runGa4Report(propertyId, accessToken, {
      dateRanges: [{ startDate: weekStartDate, endDate: targetDate }],
      dimensions: [{ name: 'date' }],
      metrics: [
        { name: 'activeUsers' },
        { name: 'screenPageViews' },
      ],
      orderBys: [{ dimension: { dimensionName: 'date' }, desc: false }],
    }, dimensionFilter),
  ])

  const currRow = overviewCurrent.rows?.[0]
  const prevRow = overviewPrev.rows?.[0]

  return {
    targetDate,
    prevDate,
    overview: {
      activeUsers: numMetric(currRow, 0),
      newUsers: numMetric(currRow, 1),
      sessions: numMetric(currRow, 2),
      pageViews: numMetric(currRow, 3),
      averageSessionDurationSec: Math.round(numMetric(currRow, 4)),
      engagementRatePct: Math.round(numMetric(currRow, 5) * 100),
      prevActiveUsers: numMetric(prevRow, 0),
      prevSessions: numMetric(prevRow, 1),
      prevPageViews: numMetric(prevRow, 2),
    },
    traffic: (trafficRes.rows ?? []).map(row => ({
      channel: strDim(row, 0),
      sourceMedium: strDim(row, 1),
      activeUsers: numMetric(row, 0),
      sessions: numMetric(row, 1),
      pageViews: numMetric(row, 2),
    })),
    pages: (pagesRes.rows ?? []).map(row => ({
      path: strDim(row, 0),
      title: strDim(row, 1),
      pageViews: numMetric(row, 0),
      activeUsers: numMetric(row, 1),
      avgDurationSec: Math.round(numMetric(row, 2)),
      bounceRatePct: Math.round(numMetric(row, 3) * 100),
    })),
    flows: (flowRes.rows ?? []).map(row => ({
      landingPage: strDim(row, 0),
      pagePath: strDim(row, 1),
      pageTitle: strDim(row, 2),
      sessions: numMetric(row, 0),
      activeUsers: numMetric(row, 1),
      pageViews: numMetric(row, 2),
    })),
    weeklyTrend: (trendRes.rows ?? []).map(row => ({
      date: strDim(row, 0),
      activeUsers: numMetric(row, 0),
      pageViews: numMetric(row, 1),
    })),
  }
}

const buildMockSnapshot = targetDate => ({
  targetDate,
  prevDate: shiftDateStr(targetDate, -1),
  overview: {
    activeUsers: 12,
    newUsers: 9,
    sessions: 15,
    pageViews: 31,
    averageSessionDurationSec: 142,
    engagementRatePct: 67,
    prevActiveUsers: 8,
    prevSessions: 10,
    prevPageViews: 19,
  },
  traffic: [
    { channel: 'Direct', sourceMedium: '(direct) / (none)', activeUsers: 6, sessions: 7, pageViews: 16 },
    { channel: 'Organic Social', sourceMedium: 'linkedin.com / referral', activeUsers: 4, sessions: 5, pageViews: 11 },
    { channel: 'Organic Search', sourceMedium: 'google / organic', activeUsers: 2, sessions: 3, pageViews: 4 },
  ],
  pages: [
    { path: '/lb-20261218170103', title: '팀 AI 도입, 사용법보다 먼저 정했어야 할 것 - Lydia\'s AX', pageViews: 13, activeUsers: 8, avgDurationSec: 168, bounceRatePct: 25 },
    { path: '/', title: 'Lydia\'s AX - AI를 도입하는 실무자를 위한 AX 칼럼 · 가이드 · 일상', pageViews: 9, activeUsers: 7, avgDurationSec: 54, bounceRatePct: 29 },
    { path: '/welcome-to-lydias-ax', title: 'Lydia\'s AX를 시작하며: 실무에 닿는 AI 경험(AX)을 기록한다. - Lydia\'s AX', pageViews: 6, activeUsers: 4, avgDurationSec: 121, bounceRatePct: 33 },
    { path: '/about', title: '소개 - Lydia\'s AX', pageViews: 3, activeUsers: 3, avgDurationSec: 95, bounceRatePct: 33 },
  ],
  flows: [
    { landingPage: '/lb-20261218170103', pagePath: '/lb-20261218170103', pageTitle: '팀 AI 도입, 사용법보다 먼저 정했어야 할 것', sessions: 6, activeUsers: 6, pageViews: 8 },
    { landingPage: '/lb-20261218170103', pagePath: '/welcome-to-lydias-ax', pageTitle: 'Lydia\'s AX를 시작하며', sessions: 3, activeUsers: 3, pageViews: 3 },
    { landingPage: '/lb-20261218170103', pagePath: '/about', pageTitle: '소개', sessions: 2, activeUsers: 2, pageViews: 2 },
    { landingPage: '/', pagePath: '/lb-20261218170103', pageTitle: '팀 AI 도입, 사용법보다 먼저 정했어야 할 것', sessions: 4, activeUsers: 4, pageViews: 5 },
  ],
  weeklyTrend: [
    { date: shiftDateStr(targetDate, -2).replaceAll('-', ''), activeUsers: 6, pageViews: 14 },
    { date: shiftDateStr(targetDate, -1).replaceAll('-', ''), activeUsers: 8, pageViews: 19 },
    { date: targetDate.replaceAll('-', ''), activeUsers: 12, pageViews: 31 },
  ],
})

const extractJsonObject = (rawText) => {
  const trimmed = rawText.trim()
  const candidate = trimmed.startsWith('```')
    ? trimmed.replace(/^```(?:json)?\r?\n?/i, '').replace(/\r?\n?```$/, '').trim()
    : trimmed
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`Model output did not contain valid JSON: ${trimmed.slice(0, 300)}`)
  }
  return JSON.parse(candidate.slice(start, end + 1))
}

const buildSummaryPrompt = (snapshot, site) => {
  return [
    `너는 "${site.name}"(${site.url} — ${site.desc})의 전담 애널리스트야.`,
    '아래 GA4 어제 데이터를 보고, Slack에서 5초 만에 훑어볼 수 있게 아주 간결한 한국어 해요체로 데일리 브리핑 JSON을 작성해 줘.',
    '',
    '핵심 규칙:',
    '- 절대로 데이터에 없는 숫자나 페이지 제목을 지어내지 마.',
    '- 모든 항목은 군더더기·부연 설명을 빼고 **짧은 1문장**으로 끝내. 길게 늘여 쓰지 마.',
    `- 페이지 제목에서 " - ${site.name}" 같은 사이트 접미사는 빼고, 핵심 제목만 「...」로 짧게 적어.`,
    '- 방문자가 0명이라면 0명임을 짧게 말하고, 오늘 바로 해볼 액션 1가지만 제안해.',
    '- 반드시 아래 키만 가진 순수 JSON 객체 하나만 출력해 (추가 설명·마크다운 금지):',
    '  {',
    '    "headline": "어제 흐름 핵심 요약 (짧은 1문장, 공백 포함 45자 이내, 해요체)",',
    '    "traffic": "유입 채널 핵심만 (짧은 1문장, 55자 이내, 해요체)",',
    '    "pages": "가장 많이 본 페이지와 흐름 핵심만 (짧은 1문장, 70자 이내, 해요체)",',
    '    "signal": "눈여겨볼 방문자 시그널 1가지 (짧은 1문장, 60자 이내, 해요체)",',
    '    "action": "오늘 바로 할 구체적 액션 1가지 (짧은 1문장, 65자 이내, 해요체)",',
    '    "deepDive": "2문단 상세 코멘트(\\n\\n 구분, 각 문단 2문장·전체 220자 이내). 1문단은 방문자 의도 핵심, 2문단은 개선 제안 1~2가지."',
    '  }',
    '',
    'GA4 데이터(JSON):',
    JSON.stringify(snapshot, null, 2),
  ].join('\n')
}

const generateBriefingWithCli = (snapshot, site) => {
  const prompt = buildSummaryPrompt(snapshot, site)
  const agyBin = process.env.AGY_BIN || '/opt/homebrew/bin/agy'
  const claudeBin = process.env.CLAUDE_BIN || join(homedir(), '.local', 'bin', 'claude')

  try {
    const out = execFileSync(
      agyBin,
      ['-p', prompt, '--output-format', 'text', '--disable-slash-commands', '--print-timeout', '90s'],
      { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, timeout: 100_000 },
    )
    return { provider: 'agy', result: extractJsonObject(out) }
  }
  catch (agyError) {
    console.warn(`[ga4-briefing] agy CLI failed, falling back to claude CLI: ${agyError.message}`)
    const out = execFileSync(
      claudeBin,
      ['-p', prompt, '--output-format', 'text'],
      { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, timeout: 100_000 },
    )
    return { provider: 'claude', result: extractJsonObject(out) }
  }
}

const formatSlackMessages = (snapshot, summary, propertyId, site) => {
  const dateLabel = formatKoreanMonthDay(snapshot.targetDate)
  const { activeUsers, prevActiveUsers, pageViews, averageSessionDurationSec } = snapshot.overview
  const deltaText = formatDeltaText(activeUsers, prevActiveUsers)
  const durationText = formatDuration(averageSessionDurationSec)

  const gaUrl = propertyId
    ? `https://analytics.google.com/analytics/web/#/p${propertyId}/reports/reportinghub`
    : 'https://analytics.google.com/'

  const escapedSiteName = site.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const suffixRe = new RegExp(`\\s*-\\s*${escapedSiteName}.*$`, 'i')
  const topPagesLines = snapshot.pages.slice(0, 3).map((page, index) => {
    const cleanTitle = page.title.replace(suffixRe, '').trim() || page.path
    return `  ${index + 1}. \`${page.path}\` · ${cleanTitle} (${page.pageViews}뷰 / ${page.activeUsers}명)`
  })

  const mainLines = [
    `📊 *${dateLabel} ${site.name} 데일리 브리핑*`,
    summary.headline,
    '',
    `· 웹페이지 접속자 *${activeUsers}명* (${deltaText}) · 페이지뷰 *${pageViews}회* · 평균 체류 *${durationText}*`,
    '',
    `📈 *트래픽* — ${summary.traffic}`,
    `🔍 *조회 페이지* — ${summary.pages}`,
    `🔥 *오늘의 시그널* — ${summary.signal}`,
    `🎯 *추천 액션* — ${summary.action}`,
  ]

  if (topPagesLines.length > 0) {
    mainLines.push('', '*페이지별 상위 조회*', ...topPagesLines)
  }

  mainLines.push('', `<${gaUrl}|GA4 대시보드 보기> · <${site.url}|${site.name} 바로가기>`)

  return {
    mainText: mainLines.join('\n'),
    deepDiveText: summary.deepDive,
  }
}

const sendSlackDmViaClaude = ({ channelId, mainText, deepDiveText, useThread }) => {
  const claudeBin = process.env.CLAUDE_BIN || join(homedir(), '.local', 'bin', 'claude')

  const sendPrompt = useThread
    ? [
        'Use ONLY the mcp__claude_ai_Slack__slack_send_message tool to send TWO Slack messages:',
        `1. Send the FIRST message to channel_id "${channelId}" with this exact text (preserve all formatting and line breaks verbatim):`,
        '<<<MAIN_MESSAGE>>>',
        mainText,
        '<<<END_MAIN_MESSAGE>>>',
        `2. Take the message timestamp (ts) returned from step 1, and send the SECOND message as a thread reply (thread_ts = that ts) in channel_id "${channelId}" with this exact text verbatim:`,
        '<<<DEEP_DIVE_MESSAGE>>>',
        deepDiveText,
        '<<<END_DEEP_DIVE_MESSAGE>>>',
        'Do not modify, translate, or summarize either message. After both calls succeed, print ONLY: SENT_OK',
      ].join('\n')
    : [
        'Use ONLY the mcp__claude_ai_Slack__slack_send_message tool to send TWO consecutive Slack messages to channel_id '
        + `"${channelId}":`,
        '1. First message (verbatim):',
        '<<<MAIN_MESSAGE>>>',
        mainText,
        '<<<END_MAIN_MESSAGE>>>',
        '2. Second message right after (verbatim):',
        '<<<DEEP_DIVE_MESSAGE>>>',
        deepDiveText,
        '<<<END_DEEP_DIVE_MESSAGE>>>',
        'Do not modify either message. After both calls succeed, print ONLY: SENT_OK',
      ].join('\n')

  const out = execFileSync(
    claudeBin,
    [
      '-p',
      sendPrompt,
      '--output-format',
      'text',
      '--allowedTools',
      'mcp__claude_ai_Slack__slack_send_message',
      '--permission-mode',
      'bypassPermissions',
    ],
    { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024, timeout: 90_000 },
  )

  if (!out.includes('SENT_OK')) {
    throw new Error(`Unexpected Slack delivery response from claude CLI: ${out.trim()}`)
  }
}

const main = async () => {
  const args = parseArgs(process.argv.slice(2))
  loadEnvFile(args.envFile)

  const todayKst = formatDateKst(new Date())
  const targetDate = args.date ?? shiftDateStr(todayKst, -1)
  const propertyId = (process.env.GA4_PROPERTY_ID ?? '').trim()
  const streamId = (process.env.GA4_STREAM_ID ?? '').trim()
  const hostName = (process.env.GA4_HOSTNAME ?? '').trim()
  const saPath = (process.env.GA4_SERVICE_ACCOUNT_JSON_PATH || DEFAULT_SA_JSON_PATH).trim()
  const slackChannelId = (process.env.SLACK_DM_CHANNEL_ID ?? '').trim()

  let snapshot
  if (args.mock) {
    console.log(`[ga4-briefing] Running in --mock mode for ${targetDate}`)
    snapshot = buildMockSnapshot(targetDate)
  }
  else {
    if (propertyId === '' || !existsSync(saPath)) {
      console.log(
        `[ga4-briefing] Skipping run: configure GA4_PROPERTY_ID and ${saPath} in ${args.envFile} first.`,
      )
      return
    }
    snapshot = await fetchGa4Snapshot(propertyId, saPath, targetDate, { streamId, hostName })
  }

  const site = {
    name: (process.env.SITE_NAME || 'Lydia\'s AX').trim(),
    url: (process.env.SITE_URL || SITE_URL).trim(),
    desc: (process.env.SITE_DESC || 'PM Lydia가 쓰는 AX/AI 실무 칼럼·가이드·포트폴리오 개인 블로그').trim(),
  }

  const { provider, result: summary } = generateBriefingWithCli(snapshot, site)
  console.log(`[ga4-briefing] Summary generated via ${provider} CLI for ${site.name} (${targetDate})`)

  const { mainText, deepDiveText } = formatSlackMessages(snapshot, summary, propertyId, site)

  if (args.dryRun) {
    console.log('\n========== SLACK MAIN DM ==========')
    console.log(mainText)
    console.log('\n========== SLACK DEEP DIVE ==========')
    console.log(deepDiveText)
    console.log('=====================================\n')
    return
  }

  if (slackChannelId === '') {
    throw new Error(`SLACK_DM_CHANNEL_ID is missing. Set it in ${args.envFile}.`)
  }

  sendSlackDmViaClaude({
    channelId: slackChannelId,
    mainText,
    deepDiveText,
    useThread: !args.noThread,
  })
  console.log(`[ga4-briefing] Sent daily briefing DM to ${slackChannelId} for ${targetDate}`)
}

main().catch((error) => {
  console.error('[ga4-briefing] Fatal error:', error)
  process.exit(1)
})
