import { useState } from 'react'
import { toast } from './Toast'
import './ColonyShareCard.css'

export default function ColonyShareCard({ lang = 'en', colonyConfig, currentUser }) {
  const refCode = currentUser?.referralCode || 'AFF-MEMBER'
  const [shareLang, setShareLang] = useState(lang)
  const [copied, setCopied] = useState(false)

  const directBonus = colonyConfig?.directBonusGrains ?? 20
  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://affinovas.online'
  const referralLink = `${origin}/?ref=${encodeURIComponent(refCode)}`

  const shareText =
    shareLang === 'ta'
      ? `Affinovas-இல் இணையுங்கள்! கூட்டாளர் கடைகளில் கேஷ்பேக் பெறுங்கள் மற்றும் காலனியில் ஒவ்வொரு நேரடிப் பரிந்துரைக்கும் +${directBonus} தானியங்கள் (Grains) வெல்லுங்கள்.\n\nஎன் அழைப்பு குறியீடு: ${refCode}\n${referralLink}`
      : `Join Affinovas to earn cashback at partner stores and build your Colony! Use my invite code ${refCode} (+${directBonus} Grains direct referral bonus).\n\n${referralLink}`

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(referralLink)}&bgcolor=255-255-255&color=6-78-59&margin=10`

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(referralLink)
      setCopied(true)
      toast.success(lang === 'ta' ? 'அழைப்பு இணைப்பு நகலெடுக்கப்பட்டது.' : 'Invite link copied to clipboard.')
      setTimeout(() => setCopied(false), 3000)
    } catch {
      toast.warning(lang === 'ta' ? 'இணைப்பை நகலெடுக்க முடியவில்லை.' : 'Unable to copy automatically.')
    }
  }

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Affinovas Invite',
          text: shareText,
          url: referralLink
        })
        return
      } catch {
        // Fallback to copy
      }
    }
    handleCopy()
  }

  const handleWhatsApp = () => {
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="share-card-container">
      <div className="share-card-header">
        <div>
          <h3 className="share-card-title">
            {lang === 'ta' ? 'அழைப்பு இணைப்பைப் பகிரவும்' : 'Share your invite link'}
          </h3>
          <p className="share-card-sub">
            {lang === 'ta'
              ? 'உங்கள் குறியீட்டைப் பயன்படுத்தி இணையும் நண்பர்கள் உங்கள் காலனியில் சேர்வார்கள்.'
              : 'Friends who sign up with your link or code automatically join your Colony.'}
          </p>
        </div>
      </div>

      <div className="share-card-grid">
        <div className="share-form-col">
          <div className="input-field-group">
            <label className="field-label">
              {lang === 'ta' ? 'உங்கள் பரிந்துரை குறியீடு' : 'Your referral code'}
            </label>
            <div className="handle-input-wrap" style={{ padding: '0.65rem 1rem', fontWeight: 800, color: '#064e3b' }}>
              <span>{refCode}</span>
            </div>
          </div>

          <div className="link-preview-box">
            <span className="link-url-text">{referralLink}</span>
            <button type="button" className="copy-link-btn" style={{ minHeight: '40px' }} onClick={handleCopy}>
              {copied ? (lang === 'ta' ? 'நகலெடுக்கப்பட்டது' : 'Copied') : (lang === 'ta' ? 'நகலெடு' : 'Copy')}
            </button>
          </div>

          <div className="social-actions-row">
            <button type="button" className="social-btn whatsapp-btn" style={{ minHeight: '44px' }} onClick={handleNativeShare}>
              <span>{lang === 'ta' ? 'இணைப்பைப் பகிர்' : 'Share invite link'}</span>
            </button>
            <button type="button" className="social-btn telegram-btn" style={{ minHeight: '44px', background: '#ecfdf5', color: '#064e3b', border: '1px solid #10b981' }} onClick={handleWhatsApp}>
              <span>WhatsApp</span>
            </button>
          </div>

          <div className="share-message-preview">
            <div className="msg-preview-header">
              <span>{lang === 'ta' ? 'செய்தி மாதிரி:' : 'Message preview:'}</span>
              <div className="preview-lang-switch">
                <button
                  type="button"
                  className={`mini-lang-btn ${shareLang === 'en' ? 'active' : ''}`}
                  onClick={() => setShareLang('en')}
                >
                  English
                </button>
                <button
                  type="button"
                  className={`mini-lang-btn ${shareLang === 'ta' ? 'active' : ''}`}
                  onClick={() => setShareLang('ta')}
                >
                  தமிழ்
                </button>
              </div>
            </div>
            <pre className="msg-text-box">{shareText}</pre>
          </div>
        </div>

        <div className="qr-pass-col">
          <div className="digital-pass-card">
            <div className="pass-top">
              <div className="pass-brand">
                <span>Affinovas</span>
                <span className="pass-pill">{lang === 'ta' ? 'அழைப்பு' : 'Invite Pass'}</span>
              </div>
              <div className="pass-member-id">{refCode}</div>
            </div>

            <div className="pass-qr-frame">
              <img
                src={qrCodeUrl}
                alt="Affinovas Invite QR Code"
                className="qr-img"
                loading="lazy"
              />
              <span className="qr-scan-label">{lang === 'ta' ? 'இணைய ஸ்கேன் செய்யவும்' : 'Scan to join'}</span>
            </div>

            <div className="pass-bottom">
              <div className="pass-stat">
                <span className="pass-stat-lbl">{lang === 'ta' ? 'நேரடி போனஸ்' : 'Direct Bonus'}</span>
                <span className="pass-stat-val">+{directBonus} Grains</span>
              </div>
              <div className="pass-stat">
                <span className="pass-stat-lbl">{lang === 'ta' ? 'நிலை 1 அடிப்படை' : 'Level 1 Base'}</span>
                <span className="pass-stat-val">5 {lang === 'ta' ? 'நபர்கள்' : 'Referrals'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
