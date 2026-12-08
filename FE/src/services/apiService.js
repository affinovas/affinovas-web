// ========================================================
// AFFINOVAS API SERVICE (LIVE PROXY + EXPLICIT DEMO MODE)
// ========================================================

export const API_BASE = import.meta.env.VITE_API_URL || '/api'

export class ApiError extends Error {
  constructor(message, { status = 500, code = null, isRetryable = false, isApiUnavailable = false, missingConfig = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.isRetryable = isRetryable
    this.isApiUnavailable = isApiUnavailable
    this.missingConfig = missingConfig
  }
}

export const USER_TYPES = {
  SUPER_ADMIN: 0,
  ADMIN: 1,
  MANAGER: 2,
  MEMBER: 3
}

const DEMO_USERS_KEY = 'affinovas_demo_users_v1'
const DEMO_WITHDRAWALS_KEY = 'affinovas_demo_withdrawals_v1'
const DEMO_MERCHANTS_KEY = 'affinovas_demo_merchants_v1'
const DEMO_SETTINGS_KEY = 'affinovas_demo_settings_v1'
const DEMO_POSTBACKS_KEY = 'affinovas_demo_postbacks_v1'
const DEMO_TXS_KEY = 'affinovas_demo_txs_v1'

const INITIAL_DEMO_USERS = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'admin@affinovas.com',
    phoneNumber: '9999999999',
    password: 'admin123',
    name: 'Affinovas Admin',
    userType: 0,
    role: 'superadmin',
    referralCode: 'AFF-ADMIN',
    referredBy: null,
    grainsBalance: 240,
    cashbackBalance: 0.0,
    upiId: 'treasury@affinovas',
    directAntsCount: 2,
    activeBranchDepth: 2,
    isActive: true,
    createdAt: '2026-10-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    email: '9876543210@member.affinovas.online',
    phoneNumber: '9876543210',
    password: 'demo123',
    name: 'Karthik Demo',
    userType: 3,
    role: 'member',
    referralCode: 'AFF-KARTH101',
    referredBy: 'AFF-ADMIN',
    grainsBalance: 160,
    cashbackBalance: 325.5,
    upiId: 'karthik@okaxis',
    directAntsCount: 3,
    activeBranchDepth: 2,
    isActive: true,
    createdAt: '2026-11-10T08:30:00Z'
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    email: '9876500001@member.affinovas.online',
    phoneNumber: '9876500001',
    password: 'demo123',
    name: 'Priya S',
    userType: 3,
    role: 'member',
    referralCode: 'AFF-PRIYA201',
    referredBy: 'AFF-KARTH101',
    grainsBalance: 50,
    cashbackBalance: 90,
    upiId: 'priya@ybl',
    directAntsCount: 1,
    activeBranchDepth: 1,
    isActive: true,
    createdAt: '2026-11-15T10:15:00Z'
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    email: '9876500002@member.affinovas.online',
    phoneNumber: '9876500002',
    password: 'demo123',
    name: 'Arun Kumar',
    userType: 3,
    role: 'member',
    referralCode: 'AFF-ARUN202',
    referredBy: 'AFF-KARTH101',
    grainsBalance: 20,
    cashbackBalance: 0,
    upiId: 'arun@oksbi',
    directAntsCount: 0,
    activeBranchDepth: 1,
    isActive: true,
    createdAt: '2026-11-18T14:20:00Z'
  },
  {
    id: '55555555-5555-5555-5555-555555555555',
    email: '9876500003@member.affinovas.online',
    phoneNumber: '9876500003',
    password: 'demo123',
    name: 'Meena R',
    userType: 3,
    role: 'member',
    referralCode: 'AFF-MEENA203',
    referredBy: 'AFF-KARTH101',
    grainsBalance: 0,
    cashbackBalance: 0,
    upiId: null,
    directAntsCount: 0,
    activeBranchDepth: 1,
    isActive: true,
    createdAt: '2026-11-22T16:40:00Z'
  }
]

const INITIAL_DEMO_MERCHANTS = [
  { id: '20000000-0000-0000-0000-000000000001', name: 'Flipkart', category: 'Electronics & Fashion', cashbackRate: 8.5, logo: '🛒', redirectUrl: 'https://flipkart.com', trackingTimeline: 'Tracks within 24–48 hrs', exclusions: 'Excludes gift cards & gold coins', isActive: true, clicks: 42 },
  { id: '20000000-0000-0000-0000-000000000002', name: 'Amazon', category: 'All Categories', cashbackRate: 7.0, logo: '📦', redirectUrl: 'https://amazon.in', trackingTimeline: 'Tracks within 48 hrs', exclusions: 'Excludes Amazon Pay wallet loads', isActive: true, clicks: 68 },
  { id: '20000000-0000-0000-0000-000000000003', name: 'Myntra', category: 'Fashion & Lifestyle', cashbackRate: 10.0, logo: '👗', redirectUrl: 'https://myntra.com', trackingTimeline: 'Tracks within 24 hrs', exclusions: null, isActive: true, clicks: 29 },
  { id: '20000000-0000-0000-0000-000000000004', name: 'Swiggy & Instamart', category: 'Food & Grocery', cashbackRate: 5.0, logo: '🍔', redirectUrl: 'https://swiggy.com', trackingTimeline: null, exclusions: null, isActive: true, clicks: 51 },
  { id: '20000000-0000-0000-0000-000000000005', name: 'MakeMyTrip', category: 'Flights & Hotels', cashbackRate: 12.0, logo: '✈️', redirectUrl: 'https://makemytrip.com', trackingTimeline: 'Confirmed after travel completion', exclusions: 'Excludes convenience fees & taxes', isActive: true, clicks: 19 },
  { id: '20000000-0000-0000-0000-000000000006', name: 'Ajio', category: 'Trends & Luxury', cashbackRate: 9.0, logo: '✨', redirectUrl: 'https://ajio.com', trackingTimeline: null, exclusions: null, isActive: true, clicks: 22 }
]

const INITIAL_DEMO_SETTINGS = {
  entryFeeGrains: 123,
  directBonusGrains: 20,
  levelExpansionMultiplier: 5,
  maxLevelsPerBranch: 10,
  grainToInrRatio: 1.0,
  cashbackToGrainMultiplier: 1.5,
  minimumWithdrawalInr: 50.0,
  registrationsOpen: true,
  requireReferralCode: false
}

const INITIAL_DEMO_POSTBACKS = [
  {
    id: 'pb-demo-1',
    orderId: 'OD-849201',
    userId: '22222222-2222-2222-2222-222222222222',
    merchantName: 'Flipkart',
    orderAmount: 1800,
    cashbackRate: 8.5,
    cashbackAmount: 153.0,
    status: 'Pending',
    createdAtUtc: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString()
  }
]

const INITIAL_DEMO_WITHDRAWALS = [
  {
    id: 'w-demo-1',
    referenceCode: 'WDR-20261207-DEMO01',
    idempotencyKey: 'demo-seed-1',
    userId: '22222222-2222-2222-2222-222222222222',
    userEmail: '9876543210@member.affinovas.online',
    userName: 'Karthik Demo',
    amount: 120.0,
    upiId: 'karthik@okaxis',
    status: 'Pending',
    statusLabel: 'Pending',
    utrNumber: null,
    adminNote: null,
    reviewedByName: null,
    createdAtUtc: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    auditLogs: [
      {
        id: 'al-1',
        status: 'Pending',
        actorName: 'Karthik Demo',
        actorRole: 'Member',
        note: 'Submitted UPI withdrawal to karthik@okaxis',
        payoutReference: null,
        createdAtUtc: new Date(Date.now() - 1000 * 60 * 42).toISOString()
      }
    ]
  }
]

const INITIAL_DEMO_TXS = [
  {
    id: 'tx-demo-1',
    userId: '22222222-2222-2222-2222-222222222222',
    date: new Date(Date.now() - 1000 * 60 * 60 * 72).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    createdAtUtc: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    desc: 'Direct referral bonus (+20 Grains from Priya S)',
    cat: 'DirectBonus',
    rawAmount: 20,
    amount: '+20 Grains',
    isGrains: true,
    isNegative: false,
    status: 'Settled'
  },
  {
    id: 'tx-demo-2',
    userId: '22222222-2222-2222-2222-222222222222',
    date: new Date(Date.now() - 1000 * 60 * 60 * 24).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    createdAtUtc: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    desc: 'Partner Cashback (Myntra Order #MYN-3041)',
    cat: 'Cashback',
    rawAmount: 325.5,
    amount: '+₹325.50',
    isGrains: false,
    isNegative: false,
    status: 'Settled'
  },
  {
    id: 'tx-demo-3',
    userId: '22222222-2222-2222-2222-222222222222',
    date: new Date(Date.now() - 1000 * 60 * 60 * 5).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    createdAtUtc: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    desc: 'Pending Cashback (Flipkart Order #OD-849201)',
    cat: 'PendingCashback',
    rawAmount: 153,
    amount: '+₹153.00',
    isGrains: false,
    isNegative: false,
    status: 'Pending'
  },
  {
    id: 'tx-demo-4',
    userId: '22222222-2222-2222-2222-222222222222',
    date: new Date(Date.now() - 1000 * 60 * 42).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    createdAtUtc: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
    desc: 'UPI Payout Request (karthik@okaxis) • WDR-20261207-DEMO01',
    cat: 'Withdrawal',
    rawAmount: 120,
    amount: '-₹120.00',
    isGrains: false,
    isNegative: true,
    status: 'Pending',
    referenceKey: 'WDR-20261207-DEMO01'
  }
]

function getDemoStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function setDemoStore(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val))
  } catch {
    // Ignore storage quota errors
  }
}

function ensureDemoSeeded() {
  if (!localStorage.getItem(DEMO_USERS_KEY)) setDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
  if (!localStorage.getItem(DEMO_MERCHANTS_KEY)) setDemoStore(DEMO_MERCHANTS_KEY, INITIAL_DEMO_MERCHANTS)
  if (!localStorage.getItem(DEMO_SETTINGS_KEY)) setDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
  if (!localStorage.getItem(DEMO_WITHDRAWALS_KEY)) setDemoStore(DEMO_WITHDRAWALS_KEY, INITIAL_DEMO_WITHDRAWALS)
  if (!localStorage.getItem(DEMO_POSTBACKS_KEY)) setDemoStore(DEMO_POSTBACKS_KEY, INITIAL_DEMO_POSTBACKS)
  if (!localStorage.getItem(DEMO_TXS_KEY)) setDemoStore(DEMO_TXS_KEY, INITIAL_DEMO_TXS)
}

function normalizePhone(input) {
  const digits = String(input || '').replace(/\D/g, '')
  if (digits.length > 10 && digits.startsWith('91')) return digits.slice(2)
  return digits
}

function getAuthHeaders(extra = {}) {
  const token = localStorage.getItem('affinovas_token')
  const headers = { 'Content-Type': 'application/json', ...extra }
  if (token && !token.startsWith('demo-token-')) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

async function liveFetch(path, options = {}) {
  let res
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: getAuthHeaders(options.headers || {})
    })
  } catch {
    throw new ApiError(
      'Unable to reach Affinovas server. Check your connection and retry.',
      { status: 0, code: 'API_UNAVAILABLE', isRetryable: true, isApiUnavailable: true }
    )
  }

  // Proxy error (e.g. Nginx 502/504 when backend container is down)
  if (res.status === 502 || res.status === 504) {
    throw new ApiError(
      'Affinovas server is temporarily unavailable. Please retry.',
      { status: res.status, code: 'API_UNAVAILABLE', isRetryable: true, isApiUnavailable: true }
    )
  }

  let data = null
  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => null)
  } else {
    const text = await res.text().catch(() => '')
    if (!res.ok && res.status >= 500 && !data) {
      throw new ApiError(
        'Server returned an unexpected error. Please retry.',
        { status: res.status, code: 'API_UNAVAILABLE', isRetryable: true, isApiUnavailable: true }
      )
    }
    data = text ? { message: text } : null
  }

  if (!res.ok) {
    if (res.status === 401) {
      // Allow callers to differentiate invalid credentials vs expired session
      throw new ApiError(data?.message || 'Authentication required. Please sign in again.', {
        status: 401,
        code: data?.code || 'UNAUTHORIZED',
        isRetryable: false
      })
    }
    throw new ApiError(data?.message || `Request failed (${res.status}).`, {
      status: res.status,
      code: data?.code || null,
      isRetryable: res.status >= 500 && data?.code !== 'SMS_NOT_CONFIGURED' && data?.code !== 'PAYOUT_GATEWAY_NOT_CONFIGURED',
      isApiUnavailable: res.status >= 500 && !data?.code,
      missingConfig: data?.missingConfig || null
    })
  }

  return data
}

export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export const apiService = {
  isDemoMode() {
    return localStorage.getItem('affinovas_demo_mode') === 'true'
  },

  enableDemoMode() {
    ensureDemoSeeded()
    localStorage.setItem('affinovas_demo_mode', 'true')
    localStorage.removeItem('affinovas_token')
    localStorage.removeItem('affinovas_current_user')
  },

  disableDemoMode() {
    localStorage.removeItem('affinovas_demo_mode')
    localStorage.removeItem('affinovas_token')
    localStorage.removeItem('affinovas_current_user')
  },

  getCurrentUser() {
    try {
      const raw = localStorage.getItem('affinovas_current_user')
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (!parsed) return null
      if (parsed.userType === undefined) {
        parsed.userType = parsed.role === 'superadmin' ? 0 : parsed.role === 'admin' ? 1 : parsed.role === 'manager' ? 2 : 3
      }
      return parsed
    } catch {
      return null
    }
  },

  logout() {
    localStorage.removeItem('affinovas_token')
    localStorage.removeItem('affinovas_current_user')
  },

  async getCapabilities() {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      return {
        ...settings,
        smsDeliveryConfigured: true, // Demo mode includes simulated OTP preview banner
        payoutConfirmationConfigured: false,
        missingSmsConfig: [],
        missingPayoutConfig: [
          'PayoutGateway:Provider',
          'PayoutGateway:ApiKey',
          'PayoutGateway:ApiSecret',
          'PayoutGateway:SourceAccount',
          'PayoutGateway:WebhookSecret'
        ],
        demoMode: true
      }
    }

    return await liveFetch('/auth/capabilities')
  },

  async refreshMe() {
    if (this.isDemoMode()) {
      const curr = this.getCurrentUser()
      if (!curr) return null
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const fresh = users.find((u) => u.id === curr.id) || curr
      const postbacks = getDemoStore(DEMO_POSTBACKS_KEY, INITIAL_DEMO_POSTBACKS)
      const pending = postbacks
        .filter((p) => p.userId === fresh.id && p.status === 'Pending')
        .reduce((s, p) => s + Number(p.cashbackAmount || 0), 0)
      const hydrated = { ...fresh, pendingCashbackBalance: pending }
      localStorage.setItem('affinovas_current_user', JSON.stringify(hydrated))
      return hydrated
    }

    const user = await liveFetch('/auth/me')
    localStorage.setItem('affinovas_current_user', JSON.stringify(user))
    return user
  },

  async sendOtp(phoneNumber) {
    const clean = normalizePhone(phoneNumber)
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      if (clean.length !== 10) {
        throw new ApiError('Please enter a valid 10-digit mobile number.', { status: 400 })
      }
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      const existing = users.find((u) => normalizePhone(u.phoneNumber) === clean)
      if (!existing && settings.registrationsOpen === false) {
        throw new ApiError('New registrations are currently paused by administrator.', { status: 403 })
      }
      const demoOtp = String(Math.floor(100000 + Math.random() * 900000))
      sessionStorage.setItem(`affinovas_demo_otp_${clean}`, JSON.stringify({ otp: demoOtp, exp: Date.now() + 600000 }))
      return {
        success: true,
        isNewUser: !existing,
        requireReferralCode: Boolean(settings.requireReferralCode),
        maskedPhone: `+91 ******${clean.slice(-4)}`,
        message: `Demo verification code generated for +91 ******${clean.slice(-4)}.`,
        demoOnlyOtp: demoOtp
      }
    }

    return await liveFetch('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber: clean })
    })
  },

  async verifyOtp({ phoneNumber, otpCode, antName, referralCode, password }) {
    const clean = normalizePhone(phoneNumber)
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const stored = JSON.parse(sessionStorage.getItem(`affinovas_demo_otp_${clean}`) || 'null')
      if (!stored || stored.exp < Date.now() || (stored.otp !== otpCode.trim() && otpCode.trim() !== '123456')) {
        throw new ApiError('Invalid or expired demo verification code.', { status: 400 })
      }
      sessionStorage.removeItem(`affinovas_demo_otp_${clean}`)

      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      let user = users.find((u) => normalizePhone(u.phoneNumber) === clean)

      if (!user) {
        const refTrim = (referralCode || '').trim().toUpperCase()
        if (settings.requireReferralCode && !refTrim) {
          throw new ApiError('A referral code is required to join.', { status: 400 })
        }
        const rawName = (antName || `Member_${clean.slice(-4)}`).trim()
        const prefix = rawName.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'ANT'
        const newRefCode = `AFF-${prefix}${Math.floor(100 + Math.random() * 900)}`

        user = {
          id: `u-${Date.now()}`,
          email: `${clean}@member.affinovas.online`,
          phoneNumber: clean,
          password: password?.trim() || 'demo123',
          name: rawName,
          userType: 3,
          role: 'member',
          referralCode: newRefCode,
          referredBy: refTrim || null,
          grainsBalance: 0,
          cashbackBalance: 0,
          upiId: null,
          directAntsCount: 0,
          activeBranchDepth: 1,
          isActive: true,
          createdAt: new Date().toISOString()
        }

        if (refTrim) {
          const sponsor = users.find((u) => u.referralCode?.toUpperCase() === refTrim)
          if (sponsor) {
            const bonus = Number(settings.directBonusGrains ?? 20)
            sponsor.directAntsCount = (sponsor.directAntsCount || 0) + 1
            if (bonus > 0) {
              sponsor.grainsBalance = (sponsor.grainsBalance || 0) + bonus
              const txs = getDemoStore(DEMO_TXS_KEY, INITIAL_DEMO_TXS)
              txs.unshift({
                id: `tx-${Date.now()}`,
                userId: sponsor.id,
                date: 'Just now',
                createdAtUtc: new Date().toISOString(),
                desc: `Direct referral bonus (+${bonus} Grains from ${rawName})`,
                cat: 'DirectBonus',
                rawAmount: bonus,
                amount: `+${bonus} Grains`,
                isGrains: true,
                isNegative: false,
                status: 'Settled'
              })
              setDemoStore(DEMO_TXS_KEY, txs)
            }
          }
        }

        users.push(user)
        setDemoStore(DEMO_USERS_KEY, users)
      }

      const authData = { token: `demo-token-${user.id}`, user }
      localStorage.setItem('affinovas_token', authData.token)
      localStorage.setItem('affinovas_current_user', JSON.stringify(user))
      return authData
    }

    const data = await liveFetch('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber: clean, otpCode, antName, referralCode, password })
    })
    localStorage.setItem('affinovas_token', data.token)
    localStorage.setItem('affinovas_current_user', JSON.stringify(data.user))
    return data
  },

  async login(identifier, password) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const clean = (identifier || '').trim().toLowerCase()
      const cleanDigits = normalizePhone(clean)
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const found = users.find((u) => {
        const emailMatch = u.email?.toLowerCase() === clean
        const phoneMatch = cleanDigits.length === 10 && normalizePhone(u.phoneNumber) === cleanDigits
        const refMatch = u.referralCode?.toLowerCase() === clean
        return (emailMatch || phoneMatch || refMatch) && u.password === password
      })
      if (!found) {
        throw new ApiError('Invalid mobile number, email, or password.', { status: 401 })
      }
      if (!found.isActive) {
        throw new ApiError('This account is suspended.', { status: 400 })
      }
      const postbacks = getDemoStore(DEMO_POSTBACKS_KEY, INITIAL_DEMO_POSTBACKS)
      const pending = postbacks
        .filter((p) => p.userId === found.id && p.status === 'Pending')
        .reduce((s, p) => s + Number(p.cashbackAmount || 0), 0)
      const hydrated = { ...found, pendingCashbackBalance: pending }
      const authData = { token: `demo-token-${found.id}`, user: hydrated }
      localStorage.setItem('affinovas_token', authData.token)
      localStorage.setItem('affinovas_current_user', JSON.stringify(hydrated))
      return authData
    }

    const data = await liveFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: identifier, password })
    })
    localStorage.setItem('affinovas_token', data.token)
    localStorage.setItem('affinovas_current_user', JSON.stringify(data.user))
    return data
  },

  async register({ email, phoneNumber, password, name, referralCode, upiId }) {
    const cleanPhone = normalizePhone(phoneNumber)
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      if (settings.registrationsOpen === false) {
        throw new ApiError('New registrations are currently paused.', { status: 403 })
      }
      const refTrim = (referralCode || '').trim().toUpperCase()
      if (settings.requireReferralCode && !refTrim) {
        throw new ApiError('Referral code is required.', { status: 400 })
      }
      const effEmail = email?.trim() || `${cleanPhone}@member.affinovas.online`
      if (users.some((u) => u.email?.toLowerCase() === effEmail.toLowerCase() || (cleanPhone && normalizePhone(u.phoneNumber) === cleanPhone))) {
        throw new ApiError('An account with this mobile number or email already exists.', { status: 400 })
      }
      const cleanName = (name || `Member_${cleanPhone.slice(-4)}`).trim()
      const prefix = cleanName.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'ANT'
      const newUser = {
        id: `u-${Date.now()}`,
        email: effEmail,
        phoneNumber: cleanPhone,
        password,
        name: cleanName,
        userType: 3,
        role: 'member',
        referralCode: `AFF-${prefix}${Math.floor(100 + Math.random() * 900)}`,
        referredBy: refTrim || null,
        grainsBalance: 0,
        cashbackBalance: 0,
        upiId: upiId || null,
        directAntsCount: 0,
        activeBranchDepth: 1,
        isActive: true,
        createdAt: new Date().toISOString()
      }
      users.push(newUser)
      setDemoStore(DEMO_USERS_KEY, users)
      const authData = { token: `demo-token-${newUser.id}`, user: newUser }
      localStorage.setItem('affinovas_token', authData.token)
      localStorage.setItem('affinovas_current_user', JSON.stringify(newUser))
      return authData
    }

    const data = await liveFetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: email || null,
        phoneNumber: cleanPhone || null,
        password,
        firstName: name,
        lastName: '',
        referralCode: referralCode || null,
        upiId: upiId || null
      })
    })
    localStorage.setItem('affinovas_token', data.token)
    localStorage.setItem('affinovas_current_user', JSON.stringify(data.user))
    return data
  },

  async getColonyMatrixStatus(userId) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const me = users.find((u) => u.id === userId) || users[1]
      const directs = users.filter((u) => u.referredBy?.toUpperCase() === me.referralCode?.toUpperCase())
      const postbacks = getDemoStore(DEMO_POSTBACKS_KEY, INITIAL_DEMO_POSTBACKS)
      const pending = postbacks
        .filter((p) => p.userId === me.id && p.status === 'Pending')
        .reduce((s, p) => s + Number(p.cashbackAmount || 0), 0)

      const tiersDef = [
        [1, 5, '5 Direct Base', 100],
        [2, 25, '5× Multiplier', 200],
        [3, 125, '5× Multiplier', 300],
        [4, 625, '5× Multiplier', 400],
        [5, 3125, '5× Multiplier', 500],
        [6, 15625, '5× Multiplier', 600],
        [7, 78125, '5× Multiplier', 700],
        [8, 390625, '5× Multiplier', 800],
        [9, 1953125, '5× Multiplier', 900],
        [10, 9765625, '5× Multiplier', 1000]
      ]
      const txs = getDemoStore(DEMO_TXS_KEY, INITIAL_DEMO_TXS).filter((t) => t.userId === me.id)
      const creditedDirect = txs.filter((t) => t.cat === 'DirectBonus').reduce((s, t) => s + (t.rawAmount || 0), 0)
      const creditedMilestone = txs.filter((t) => t.cat === 'Milestone').reduce((s, t) => s + (t.rawAmount || 0), 0)

      return {
        directAntsCount: directs.length,
        activeBranchDepth: directs.length > 0 ? 1 : 1,
        totalHarvestedGrains: me.grainsBalance || 0,
        cashbackBalance: me.cashbackBalance || 0,
        pendingCashbackBalance: pending,
        level1BaseCompleted: directs.length >= 5,
        creditedDirectGrains: creditedDirect,
        creditedMilestoneGrains: creditedMilestone,
        tiers: tiersDef.map(([level, antsRequired, multiplier, milestoneBonus]) => ({
          level,
          antsRequired,
          multiplier,
          milestoneBonus,
          currentAnts: level === 1 ? directs.length : 0,
          isUnlocked: level === 1 ? directs.length >= 5 : false,
          isCredited: level === 1 ? directs.length >= 5 && creditedMilestone >= 100 : false
        })),
        baseSlots: [1, 2, 3, 4, 5].map((n) => {
          const d = directs[n - 1]
          return {
            slotNumber: n,
            antName: d?.name || null,
            antCode: d?.referralCode || null,
            isFilled: Boolean(d),
            joinedAt: d?.createdAt || null
          }
        })
      }
    }

    return await liveFetch(`/colony/matrix-status?userId=${encodeURIComponent(userId)}`)
  },

  async getColonyTree(userId) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const me = users.find((u) => u.id === userId) || users[1]
      const directs = users.filter((u) => u.referredBy?.toUpperCase() === me.referralCode?.toUpperCase())
      return {
        id: me.id,
        name: me.name,
        role: me.role,
        referralCode: me.referralCode,
        grainsEarned: me.grainsBalance || 0,
        totalDownline: directs.length,
        directBranches: directs.map((d) => {
          const subs = users.filter((s) => s.referredBy?.toUpperCase() === d.referralCode?.toUpperCase())
          return {
            id: d.id,
            name: d.name,
            role: 'Member',
            referralCode: d.referralCode,
            level: 1,
            antsCount: subs.length,
            grainsContributed: d.grainsBalance || 0,
            subDownlines: subs.map((s) => ({
              id: s.id,
              name: s.name,
              role: 'Member',
              referralCode: s.referralCode,
              level: 2,
              antsCount: 0,
              grainsContributed: s.grainsBalance || 0,
              subDownlines: []
            }))
          }
        })
      }
    }

    return await liveFetch(`/colony/tree?userId=${encodeURIComponent(userId)}`)
  },

  async getWallet() {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const curr = this.getCurrentUser()
      if (!curr) return null
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const me = users.find((u) => u.id === curr.id) || curr
      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      const withdrawals = getDemoStore(DEMO_WITHDRAWALS_KEY, INITIAL_DEMO_WITHDRAWALS).filter((w) => w.userId === me.id)
      const transactions = getDemoStore(DEMO_TXS_KEY, INITIAL_DEMO_TXS).filter((t) => t.userId === me.id)
      const postbacks = getDemoStore(DEMO_POSTBACKS_KEY, INITIAL_DEMO_POSTBACKS).filter((p) => p.userId === me.id)
      const pending = postbacks.filter((p) => p.status === 'Pending').reduce((s, p) => s + Number(p.cashbackAmount || 0), 0)
      return {
        cashbackBalance: Number(me.cashbackBalance || 0),
        pendingCashbackBalance: pending,
        grainsBalance: Number(me.grainsBalance || 0),
        upiId: me.upiId || '',
        minimumWithdrawalInr: settings.minimumWithdrawalInr ?? 50,
        cashbackToGrainMultiplier: settings.cashbackToGrainMultiplier ?? 1.5,
        grainToInrRatio: settings.grainToInrRatio ?? 1.0,
        withdrawals,
        transactions,
        postbacks
      }
    }

    return await liveFetch('/user/wallet')
  },

  async requestWithdrawal({ userId, amount, upiId, idempotencyKey, verificationPassword, otpCode }) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const withdrawals = getDemoStore(DEMO_WITHDRAWALS_KEY, INITIAL_DEMO_WITHDRAWALS)
      const existing = withdrawals.find((w) => w.idempotencyKey === idempotencyKey)
      if (existing) {
        return {
          success: true,
          isDuplicate: true,
          message: `Withdrawal already recorded under reference ${existing.referenceCode}.`,
          withdrawal: existing,
          cashbackBalance: this.getCurrentUser()?.cashbackBalance ?? 0
        }
      }

      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const user = users.find((u) => u.id === userId)
      if (!user) throw new ApiError('Member not found.', { status: 404 })
      if (!verificationPassword || user.password !== verificationPassword) {
        throw new ApiError('Incorrect account password.', { status: 401 })
      }

      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      const minInr = settings.minimumWithdrawalInr ?? 50
      const amt = Number(amount)
      if (amt < minInr) throw new ApiError(`Minimum withdrawal amount is ₹${minInr}.`, { status: 400 })
      if ((user.cashbackBalance || 0) < amt) throw new ApiError('Insufficient withdrawable balance.', { status: 400 })

      user.cashbackBalance = Number((user.cashbackBalance - amt).toFixed(2))
      user.upiId = upiId
      setDemoStore(DEMO_USERS_KEY, users)
      localStorage.setItem('affinovas_current_user', JSON.stringify(user))

      const now = new Date().toISOString()
      const refCode = `WDR-${now.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
      const newW = {
        id: `w-${Date.now()}`,
        referenceCode: refCode,
        idempotencyKey,
        userId: user.id,
        userEmail: user.email,
        userName: user.name,
        amount: amt,
        upiId,
        status: 'Pending',
        statusLabel: 'Pending',
        utrNumber: null,
        adminNote: null,
        reviewedByName: null,
        createdAtUtc: now,
        auditLogs: [
          {
            id: `al-${Date.now()}`,
            status: 'Pending',
            actorName: user.name,
            actorRole: 'Member',
            note: `Submitted UPI withdrawal to ${upiId}`,
            payoutReference: null,
            createdAtUtc: now
          }
        ]
      }
      withdrawals.unshift(newW)
      setDemoStore(DEMO_WITHDRAWALS_KEY, withdrawals)

      const txs = getDemoStore(DEMO_TXS_KEY, INITIAL_DEMO_TXS)
      txs.unshift({
        id: `tx-${Date.now()}`,
        userId: user.id,
        date: 'Just now',
        createdAtUtc: now,
        desc: `UPI Payout Request (${upiId}) • ${refCode}`,
        cat: 'Withdrawal',
        rawAmount: amt,
        amount: `-₹${amt.toFixed(2)}`,
        isGrains: false,
        isNegative: true,
        status: 'Pending',
        referenceKey: refCode
      })
      setDemoStore(DEMO_TXS_KEY, txs)

      return {
        success: true,
        isDuplicate: false,
        cashbackBalance: user.cashbackBalance,
        message: `Withdrawal request ${refCode} submitted for ₹${amt.toFixed(2)}.`,
        withdrawal: newW
      }
    }

    return await liveFetch('/user/withdraw', {
      method: 'POST',
      body: JSON.stringify({
        userId,
        amount: Number(amount),
        upiId,
        idempotencyKey,
        verificationPassword: verificationPassword || null,
        otpCode: otpCode || null
      })
    })
  },

  async swapCashback(userId, cashbackAmount = 100) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const user = users.find((u) => u.id === userId)
      if (!user) throw new ApiError('User not found.', { status: 404 })
      if ((user.cashbackBalance || 0) < cashbackAmount) {
        throw new ApiError('Insufficient withdrawable cashback.', { status: 400 })
      }
      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      const mult = settings.cashbackToGrainMultiplier ?? 1.5
      const grainsEarned = Math.floor(cashbackAmount * mult)
      user.cashbackBalance = Number((user.cashbackBalance - cashbackAmount).toFixed(2))
      user.grainsBalance = (user.grainsBalance || 0) + grainsEarned
      setDemoStore(DEMO_USERS_KEY, users)
      localStorage.setItem('affinovas_current_user', JSON.stringify(user))
      const txs = getDemoStore(DEMO_TXS_KEY, INITIAL_DEMO_TXS)
      txs.unshift({
        id: `tx-${Date.now()}`,
        userId: user.id,
        date: 'Just now',
        createdAtUtc: new Date().toISOString(),
        desc: `Converted ₹${cashbackAmount} Cashback to ${grainsEarned} Grains (${mult}×)`,
        cat: 'Swap',
        rawAmount: grainsEarned,
        amount: `+${grainsEarned} Grains`,
        isGrains: true,
        isNegative: false,
        status: 'Settled'
      })
      setDemoStore(DEMO_TXS_KEY, txs)
      return {
        success: true,
        cashbackBalance: user.cashbackBalance,
        grainsBalance: user.grainsBalance,
        grainsCredited: grainsEarned
      }
    }

    return await liveFetch('/user/swap-cashback', {
      method: 'POST',
      body: JSON.stringify({ userId, cashbackAmount })
    })
  },

  async getMerchants() {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      return getDemoStore(DEMO_MERCHANTS_KEY, INITIAL_DEMO_MERCHANTS).filter((m) => m.isActive !== false)
    }
    return await liveFetch('/cashback/merchants')
  },

  async trackMerchantClick(id) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const merchants = getDemoStore(DEMO_MERCHANTS_KEY, INITIAL_DEMO_MERCHANTS)
      const m = merchants.find((item) => item.id === id)
      if (m) {
        m.clicks = (m.clicks || 0) + 1
        setDemoStore(DEMO_MERCHANTS_KEY, merchants)
      }
      return { success: true, redirectUrl: m?.redirectUrl }
    }
    return await liveFetch(`/cashback/merchants/${encodeURIComponent(id)}/click`, { method: 'POST' })
  },

  async getAdminOverview() {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const withdrawals = getDemoStore(DEMO_WITHDRAWALS_KEY, INITIAL_DEMO_WITHDRAWALS)
      const merchants = getDemoStore(DEMO_MERCHANTS_KEY, INITIAL_DEMO_MERCHANTS)
      const settings = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      const pending = withdrawals.filter((w) => w.status === 'Pending')
      const approved = withdrawals.filter((w) => w.status === 'Approved')
      const paid = withdrawals.filter((w) => w.status === 'Paid')
      return {
        kpis: {
          totalAnts: users.length,
          circulatingGrains: users.reduce((s, u) => s + (u.grainsBalance || 0), 0),
          vaultReserveInr: users.reduce((s, u) => s + (u.cashbackBalance || 0), 0),
          cashbackDisbursedInr: paid.reduce((s, w) => s + (w.amount || 0), 0),
          approvedAwaitingCount: approved.length,
          approvedAwaitingAmount: approved.reduce((s, w) => s + (w.amount || 0), 0),
          pendingPayoutCount: pending.length,
          pendingPayoutAmount: pending.reduce((s, w) => s + (w.amount || 0), 0),
          activeMerchants: merchants.filter((m) => m.isActive).length
        },
        systemHealth: 'Demo Simulation',
        colonySettings: settings,
        capabilities: {
          smsDeliveryConfigured: true,
          payoutConfirmationConfigured: false,
          missingSmsConfig: [],
          missingPayoutConfig: ['PayoutGateway:Provider', 'PayoutGateway:ApiKey', 'PayoutGateway:ApiSecret', 'PayoutGateway:SourceAccount', 'PayoutGateway:WebhookSecret']
        }
      }
    }
    return await liveFetch('/admin/overview')
  },

  async getAdminMembers(search = '') {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      if (!search) return users
      const q = search.toLowerCase()
      return users.filter(
        (u) =>
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phoneNumber?.includes(q) ||
          u.referralCode?.toLowerCase().includes(q)
      )
    }
    return await liveFetch(`/admin/members?search=${encodeURIComponent(search)}`)
  },

  async toggleMemberStatus(userId) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const u = users.find((x) => x.id === userId)
      if (!u) throw new ApiError('Member not found.', { status: 404 })
      u.isActive = !u.isActive
      setDemoStore(DEMO_USERS_KEY, users)
      return { success: true, isActive: u.isActive }
    }
    return await liveFetch(`/admin/members/${encodeURIComponent(userId)}/toggle-status`, { method: 'POST' })
  },

  async updateUserRole(userId, newRoleOrType) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
      const u = users.find((x) => x.id === userId)
      if (!u) throw new ApiError('User not found.', { status: 404 })
      const uType = Number(newRoleOrType)
      const roleStr = uType === 0 ? 'superadmin' : uType === 1 ? 'admin' : uType === 2 ? 'manager' : 'member'
      u.userType = uType
      u.role = roleStr
      setDemoStore(DEMO_USERS_KEY, users)
      return { success: true, userType: uType, role: roleStr }
    }
    return await liveFetch(`/admin/members/${encodeURIComponent(userId)}/role`, {
      method: 'POST',
      body: JSON.stringify({ role: String(newRoleOrType) })
    })
  },

  async getAdminWithdrawals() {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      return getDemoStore(DEMO_WITHDRAWALS_KEY, INITIAL_DEMO_WITHDRAWALS)
    }
    return await liveFetch('/admin/withdrawals')
  },

  async processWithdrawal(id, approved, utrNumber, note, confirmPaid = false) {
    if (this.isDemoMode()) {
      if (confirmPaid) {
        throw new ApiError(
          'Live payout confirmation ("Paid") is disabled because PayoutGateway is not configured.',
          {
            status: 503,
            code: 'PAYOUT_GATEWAY_NOT_CONFIGURED',
            missingConfig: ['PayoutGateway:Provider', 'PayoutGateway:ApiKey', 'PayoutGateway:ApiSecret', 'PayoutGateway:SourceAccount', 'PayoutGateway:WebhookSecret']
          }
        )
      }
      ensureDemoSeeded()
      const withdrawals = getDemoStore(DEMO_WITHDRAWALS_KEY, INITIAL_DEMO_WITHDRAWALS)
      const item = withdrawals.find((w) => w.id === id)
      if (!item) throw new ApiError('Withdrawal request not found.', { status: 404 })

      const actor = this.getCurrentUser()
      const now = new Date().toISOString()
      const status = approved ? 'Approved' : 'Rejected'
      item.status = status
      item.statusLabel = approved ? 'Approved (Awaiting Transfer)' : 'Rejected'
      item.utrNumber = null
      item.processedAt = now
      item.reviewedByName = actor?.name || 'Admin'
      item.reviewedByEmail = actor?.email || 'admin@affinovas.com'
      item.adminNote = note || (approved ? 'Approved for transfer; awaiting bank confirmation' : 'Rejected & refunded to wallet')
      item.auditLogs = [
        ...(item.auditLogs || []),
        {
          id: `al-${Date.now()}`,
          status,
          actorName: item.reviewedByName,
          actorRole: actor?.role || 'Admin',
          note: item.adminNote,
          payoutReference: null,
          createdAtUtc: now
        }
      ]
      setDemoStore(DEMO_WITHDRAWALS_KEY, withdrawals)

      const txs = getDemoStore(DEMO_TXS_KEY, INITIAL_DEMO_TXS)
      const txItem = txs.find((t) => t.referenceKey === item.referenceCode && t.cat === 'Withdrawal')
      if (txItem) txItem.status = approved ? 'Approved (Awaiting Transfer)' : 'Rejected'

      if (!approved) {
        const users = getDemoStore(DEMO_USERS_KEY, INITIAL_DEMO_USERS)
        const owner = users.find((u) => u.id === item.userId)
        if (owner) {
          owner.cashbackBalance = Number(((owner.cashbackBalance || 0) + Number(item.amount)).toFixed(2))
          setDemoStore(DEMO_USERS_KEY, users)
          txs.unshift({
            id: `tx-ref-${Date.now()}`,
            userId: owner.id,
            date: 'Just now',
            createdAtUtc: now,
            desc: `Refund for rejected withdrawal ${item.referenceCode}`,
            cat: 'WithdrawalRefund',
            rawAmount: Number(item.amount),
            amount: `+₹${Number(item.amount).toFixed(2)}`,
            isGrains: false,
            isNegative: false,
            status: 'Settled'
          })
        }
      }
      setDemoStore(DEMO_TXS_KEY, txs)
      return { success: true, status, withdrawal: item }
    }

    return await liveFetch(`/admin/withdrawals/${encodeURIComponent(id)}/process`, {
      method: 'POST',
      body: JSON.stringify({ approved, utrNumber: utrNumber || null, note: note || null, confirmPaid })
    })
  },

  async getAdminMerchants() {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      return getDemoStore(DEMO_MERCHANTS_KEY, INITIAL_DEMO_MERCHANTS)
    }
    return await liveFetch('/admin/merchants')
  },

  async updateMerchantRate(id, cashbackRate, isActive, trackingTimeline, exclusions) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const merchants = getDemoStore(DEMO_MERCHANTS_KEY, INITIAL_DEMO_MERCHANTS)
      const m = merchants.find((item) => item.id === id)
      if (!m) throw new ApiError('Merchant not found.', { status: 404 })
      if (cashbackRate !== undefined) m.cashbackRate = Number(cashbackRate)
      if (isActive !== undefined) m.isActive = Boolean(isActive)
      if (trackingTimeline !== undefined) m.trackingTimeline = trackingTimeline || null
      if (exclusions !== undefined) m.exclusions = exclusions || null
      setDemoStore(DEMO_MERCHANTS_KEY, merchants)
      return { success: true, merchant: m }
    }
    return await liveFetch(`/admin/merchants/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ cashbackRate, isActive, trackingTimeline, exclusions })
    })
  },

  async getColonySettings() {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      return getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
    }
    return await liveFetch('/admin/settings')
  },

  async updateColonySettings(newSettings) {
    if (this.isDemoMode()) {
      ensureDemoSeeded()
      const curr = getDemoStore(DEMO_SETTINGS_KEY, INITIAL_DEMO_SETTINGS)
      const updated = { ...curr, ...newSettings }
      setDemoStore(DEMO_SETTINGS_KEY, updated)
      return { success: true, settings: updated }
    }
    return await liveFetch('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(newSettings)
    })
  }
}
