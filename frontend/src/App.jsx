import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  FileText,
  Globe,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  User,
  Users,
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || "https://inceptrix-medbrief.onrender.com";

const LANGUAGES = [
  { label: 'English', code: 'en-IN' },
  { label: 'Hindi', code: 'hi-IN' },
  { label: 'Kannada', code: 'kn-IN' },
]

const TRIAGE_META = {
  RED: { label: 'RED • Urgent', className: 'triage-red', Icon: AlertOctagon },
  AMBER: { label: 'AMBER • Priority', className: 'triage-amber', Icon: AlertTriangle },
  GREEN: { label: 'GREEN • Routine', className: 'triage-green', Icon: CheckCircle2 },
}

function getTriageMeta(level) {
  const key = String(level || 'GREEN').toUpperCase()
  return TRIAGE_META[key] || TRIAGE_META.GREEN
}

function ChipGroup({ label, items, variant = '', emptyText = 'None reported' }) {
  const list = Array.isArray(items) ? items.filter(Boolean) : []
  return (
    <div>
      <div className="detail-section-label">{label}</div>
      {list.length > 0 ? (
        <div className="chip-list">
          {list.map((item, idx) => (
            <span key={`${item}-${idx}`} className={`chip ${variant}`}>
              {item}
            </span>
          ))}
        </div>
      ) : (
        <span className="none-text">{emptyText}</span>
      )}
    </div>
  )
}

function PatientBriefCard({ patient }) {
  const [showTranscript, setShowTranscript] = useState(false)
  const meta = getTriageMeta(patient.triage)
  const TriageIcon = meta.Icon

  const reviewReasons =
    Array.isArray(patient.review_reasons) && patient.review_reasons.length > 0
      ? patient.review_reasons
      : Array.isArray(patient.rare_case_flags) && patient.rare_case_flags.length > 0
        ? [`Rare/unresolved cues: ${patient.rare_case_flags.join(', ')}`]
        : []

  return (
    <article className={`brief-card ${meta.className}`}>
      <div className="brief-top">
        <div className="patient-identity">
          <h2>{patient.patient_name}</h2>
          <div className="patient-submeta">
            <span>
              <User size={13} />
              Age {patient.age}
            </span>
            <span>
              <Globe size={13} />
              {patient.language || 'English'}
            </span>
            <span>
              <Clock size={13} />
              {patient.timestamp || '--:--'}
            </span>
            <span className="mono">ID: {patient.id}</span>
          </div>
        </div>
        <span className={`triage-pill ${meta.className}`}>
          <TriageIcon size={14} />
          {meta.label}
        </span>
      </div>

      {patient.needs_deeper_review && (
        <div className="deep-review-banner" role="alert">
          <div className="deep-review-title">
            <ShieldAlert size={16} />
            Needs Deeper Review (Complex/Rare Pattern)
          </div>
          {reviewReasons.length > 0 && (
            <ul className="deep-review-reasons">
              {reviewReasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="brief-metrics">
        <div className="metric-box">
          <div className="metric-label">Chief Complaint</div>
          <div className="metric-value">{patient.chief_complaint || 'Not specified'}</div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Duration</div>
          <div className="metric-value">{patient.duration || 'Not specified'}</div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Severity</div>
          <div className="metric-value">{patient.severity || 'unknown'}</div>
        </div>
      </div>

      {patient.doctor_summary && (
        <div className="summary-box">
          <div className="summary-label">
            <Sparkles size={13} />
            15-Second Clinical Summary
          </div>
          <p>{patient.doctor_summary}</p>
        </div>
      )}

      <div className="brief-sections">
        <ChipGroup
          label="Associated Symptoms"
          items={patient.associated_symptoms}
          emptyText="None noted"
        />
        <ChipGroup
          label="Red Flags"
          items={patient.red_flags}
          variant="chip-redflag"
          emptyText="No red flags detected"
        />
        <ChipGroup
          label="Current Medications"
          items={patient.current_meds}
          variant="chip-med"
          emptyText="None reported"
        />
        <ChipGroup
          label="Allergies"
          items={patient.allergies}
          variant="chip-allergy"
          emptyText="No known allergies stated"
        />
      </div>

      <div className="transcript-section">
        <button
          type="button"
          className="transcript-toggle"
          aria-expanded={showTranscript}
          onClick={() => setShowTranscript((prev) => !prev)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <FileText size={14} />
            View Full Raw Transcript
          </span>
          {showTranscript ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        {showTranscript && (
          <div className="transcript-body">{patient.transcript || 'No transcript available.'}</div>
        )}
      </div>
    </article>
  )
}

export default function App() {
  const [activeTab, setActiveTab] = useState('intake')

  // Intake form state
  const [patientName, setPatientName] = useState('')
  const [age, setAge] = useState('')
  const [language, setLanguage] = useState('English')
  const [transcript, setTranscript] = useState('')
  const [interimTranscript, setInterimTranscript] = useState('')

  // Speech recognition state
  const recognitionRef = useRef(null)
  const [isRecording, setIsRecording] = useState(false)
  const [speechError, setSpeechError] = useState('')
  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  // Submission state
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [confirmation, setConfirmation] = useState(null)

  // Doctor queue state
  const [queue, setQueue] = useState([])
  const [loadingQueue, setLoadingQueue] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [queueError, setQueueError] = useState('')

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.onend = null
      try {
        recognitionRef.current.stop()
      } catch {
        // Ignore if recognition already stopped.
      }
      recognitionRef.current = null
    }
    setIsRecording(false)
    setInterimTranscript('')
  }, [])

  useEffect(() => {
    return () => {
      stopRecording()
    }
  }, [stopRecording])

  const fetchQueue = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoadingQueue(true)
      setQueueError('')
    }
    try {
      const response = await fetch(`${API_URL}/api/queue`)
      if (!response.ok) {
        throw new Error(`Unable to fetch queue (HTTP ${response.status})`)
      }
      const data = await response.json()
      setQueue(Array.isArray(data) ? data : [])
    } catch (err) {
      if (!silent) {
        setQueueError(
          err instanceof Error
            ? `${err.message}. Ensure the backend is running at ${API_URL}.`
            : 'Unable to load queue.'
        )
      }
    } finally {
      if (!silent) {
        setLoadingQueue(false)
      }
    }
  }, [])

  // Initial silent load for live badge count
  useEffect(() => {
    let cancelled = false
    async function loadInitialQueue() {
      try {
        const response = await fetch(`${API_URL}/api/queue`)
        if (!response.ok) return
        const data = await response.json()
        if (!cancelled && Array.isArray(data)) {
          setQueue(data)
        }
      } catch {
        // Silent initial load failure; errors surface on Doctor Queue tab.
      }
    }
    loadInitialQueue()
    return () => {
      cancelled = true
    }
  }, [])

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    if (tab === 'queue') {
      fetchQueue()
    }
  }

  const handleSeedDemo = async () => {
    setSeeding(true)
    setQueueError('')
    try {
      const response = await fetch(`${API_URL}/api/seed`, { method: 'POST' })
      if (!response.ok) {
        throw new Error(`Unable to seed demo patients (HTTP ${response.status})`)
      }
      const data = await response.json()
      if (Array.isArray(data?.queue)) {
        setQueue(data.queue)
      } else {
        await fetchQueue()
      }
    } catch (err) {
      setQueueError(
        err instanceof Error
          ? `${err.message}. Ensure the backend is running at ${API_URL}.`
          : 'Unable to seed demo patients.'
      )
    } finally {
      setSeeding(false)
    }
  }

  const handleLanguageChange = (nextLanguage) => {
    if (isRecording) {
      stopRecording()
    }
    setLanguage(nextLanguage)
    setSpeechError('')
  }

  const toggleRecording = () => {
    setSpeechError('')
    if (isRecording) {
      stopRecording()
      return
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setSpeechError('Voice dictation is not supported in this browser. Please type symptoms below.')
      return
    }

    const selectedLang = LANGUAGES.find((l) => l.label === language) || LANGUAGES[0]
    const recognition = new SpeechRecognition()
    recognition.lang = selectedLang.code
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      let finalized = ''
      let interim = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        const text = result[0]?.transcript || ''
        if (result.isFinal) {
          finalized += text
        } else {
          interim += text
        }
      }
      if (finalized.trim()) {
        setTranscript((prev) => {
          const base = prev.trim()
          return base ? `${base} ${finalized.trim()}` : finalized.trim()
        })
      }
      setInterimTranscript(interim.trim())
    }

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setSpeechError('Microphone access was blocked. Allow microphone permission or type below.')
      } else if (event.error === 'no-speech') {
        setSpeechError('No speech detected. Tap the microphone and speak clearly.')
      } else {
        setSpeechError(`Voice recognition error: ${event.error}`)
      }
      stopRecording()
    }

    recognition.onend = () => {
      recognitionRef.current = null
      setIsRecording(false)
      setInterimTranscript('')
    }

    try {
      recognition.start()
      recognitionRef.current = recognition
      setIsRecording(true)
    } catch {
      setSpeechError('Could not start voice recording. Please try again.')
      stopRecording()
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isRecording) {
      stopRecording()
    }
    setSubmitError('')

    const trimmedName = patientName.trim()
    const trimmedTranscript = transcript.trim()
    if (!trimmedName) {
      setSubmitError('Please enter the patient name.')
      return
    }
    if (age === '' || Number(age) < 0 || Number(age) > 130) {
      setSubmitError('Please enter a valid age.')
      return
    }
    if (!trimmedTranscript) {
      setSubmitError('Please record or type the patient symptoms before submitting.')
      return
    }

    setSubmitting(true)
    try {
      const response = await fetch(`${API_URL}/api/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_name: trimmedName,
          age: Number(age),
          language,
          transcript: trimmedTranscript,
        }),
      })

      if (!response.ok) {
        let message = `Request failed (HTTP ${response.status})`
        try {
          const errBody = await response.json()
          if (errBody?.detail) {
            message = errBody.detail
          }
        } catch {
          // Keep default error message.
        }
        throw new Error(message)
      }

      const record = await response.json()
      setConfirmation(record)
      setQueue((prev) => [record, ...prev])
      fetchQueue({ silent: true })
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not reach the MedBrief server. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const resetForNextPatient = () => {
    stopRecording()
    setPatientName('')
    setAge('')
    setTranscript('')
    setInterimTranscript('')
    setSubmitError('')
    setSpeechError('')
    setConfirmation(null)
  }

  const redCount = queue.filter((p) => String(p.triage).toUpperCase() === 'RED').length
  const amberCount = queue.filter((p) => String(p.triage).toUpperCase() === 'AMBER').length
  const greenCount = queue.filter((p) => String(p.triage).toUpperCase() === 'GREEN').length
  const selectedLangCode =
    (LANGUAGES.find((l) => l.label === language) || LANGUAGES[0]).code

  return (
    <div className="app-shell">
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <Stethoscope size={20} />
            </div>
            <div>
              <div className="brand-name">MedBrief</div>
              <div className="brand-subtitle">OPD Pre-Visit Triage &amp; Clinical Brief</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'intake' ? 'active' : ''}`}
              onClick={() => handleTabChange('intake')}
            >
              <Mic size={15} />
              Patient Intake
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'queue' ? 'active' : ''}`}
              onClick={() => handleTabChange('queue')}
            >
              <ClipboardList size={15} />
              Doctor Queue
              <span className="tab-badge" aria-label={`${queue.length} patients in queue`}>
                {queue.length}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'intake' ? (
          <div className="intake-container">
            <div className="page-header">
              <h1>Patient Voice Intake</h1>
              <p>Capture symptoms in English, Hindi, or Kannada to generate a 15-second doctor brief.</p>
            </div>

            {confirmation ? (
              (() => {
                const meta = getTriageMeta(confirmation.triage)
                const TriageIcon = meta.Icon
                return (
                  <section className={`card confirmation-card ${meta.className}`}>
                    <div className="confirm-header">
                      <div className="confirm-title-row">
                        <CheckCircle2 size={26} className="confirm-icon" />
                        <div>
                          <h2>Sent to Doctor Queue</h2>
                        </div>
                      </div>
                      <span className={`triage-pill ${meta.className}`}>
                        <TriageIcon size={14} />
                        {meta.label}
                      </span>
                    </div>

                    <div className="confirm-meta">
                      <div>
                        <span className="confirm-meta-label">Patient ID</span>
                        <span className="confirm-meta-value mono">{confirmation.id}</span>
                      </div>
                      <div>
                        <span className="confirm-meta-label">Patient</span>
                        <span className="confirm-meta-value">
                          {confirmation.patient_name}, {confirmation.age} yrs
                        </span>
                      </div>
                      <div>
                        <span className="confirm-meta-label">Checked In</span>
                        <span className="confirm-meta-value">{confirmation.timestamp}</span>
                      </div>
                      <div>
                        <span className="confirm-meta-label">Language</span>
                        <span className="confirm-meta-value">{confirmation.language}</span>
                      </div>
                    </div>

                    {confirmation.needs_deeper_review && (
                      <div className="deep-review-banner" style={{ marginBottom: '0.85rem' }} role="alert">
                        <div className="deep-review-title">
                          <ShieldAlert size={16} />
                          Needs Deeper Review (Complex/Rare Pattern)
                        </div>
                        {Array.isArray(confirmation.review_reasons) &&
                          confirmation.review_reasons.length > 0 && (
                            <ul className="deep-review-reasons">
                              {confirmation.review_reasons.map((reason, idx) => (
                                <li key={idx}>{reason}</li>
                              ))}
                            </ul>
                          )}
                      </div>
                    )}

                    {Array.isArray(confirmation.red_flags) && confirmation.red_flags.length > 0 && (
                      <div className="alert alert-error" style={{ marginTop: 0, marginBottom: '0.85rem' }}>
                        <AlertOctagon size={16} />
                        <span>
                          <strong>Red flags flagged:</strong> {confirmation.red_flags.join(', ')}
                        </span>
                      </div>
                    )}

                    {confirmation.chief_complaint && (
                      <div className="metric-box" style={{ marginBottom: '0.75rem' }}>
                        <div className="metric-label">Chief Complaint</div>
                        <div className="metric-value">{confirmation.chief_complaint}</div>
                      </div>
                    )}

                    {confirmation.doctor_summary && (
                      <div className="summary-box">
                        <div className="summary-label">
                          <Sparkles size={13} />
                          Clinical Brief Preview
                        </div>
                        <p>{confirmation.doctor_summary}</p>
                      </div>
                    )}

                    <div className="confirm-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={resetForNextPatient}
                      >
                        <Mic size={16} />
                        New Patient Intake
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleTabChange('queue')}
                      >
                        <ClipboardList size={16} />
                        View Doctor Queue
                      </button>
                    </div>
                  </section>
                )
              })()
            ) : (
              <form className="card" onSubmit={handleSubmit} noValidate>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="patient-name">Patient Name</label>
                    <input
                      id="patient-name"
                      className="input"
                      type="text"
                      placeholder="e.g., Priya Sharma"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="patient-age">Age</label>
                    <input
                      id="patient-age"
                      className="input"
                      type="number"
                      min="0"
                      max="130"
                      placeholder="e.g., 42"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="patient-language">Language</label>
                    <select
                      id="patient-language"
                      className="input"
                      value={language}
                      onChange={(e) => handleLanguageChange(e.target.value)}
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.label}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className={`voice-panel ${isRecording ? 'recording' : ''}`}>
                  <button
                    type="button"
                    className={`mic-btn ${isRecording ? 'recording' : ''}`}
                    onClick={toggleRecording}
                    disabled={!speechSupported}
                    aria-label={isRecording ? 'Stop recording symptoms' : 'Start recording symptoms'}
                  >
                    {isRecording ? <MicOff size={30} /> : <Mic size={30} />}
                  </button>
                  <div className="voice-status">
                    {isRecording
                      ? `Listening in ${language} (${selectedLangCode})... Tap to stop`
                      : `Tap microphone to speak in ${language}`}
                  </div>
                  <div className="voice-hint">
                    Speech is transcribed live below. You can also type or edit the text directly.
                  </div>

                  {interimTranscript && (
                    <div className="interim-box">{interimTranscript}...</div>
                  )}

                  {!speechSupported && (
                    <div className="alert alert-warn">
                      <AlertTriangle size={16} />
                      <span>
                        Web Speech API is unavailable in this browser. Use Chrome/Edge for voice
                        input, or type symptoms directly below.
                      </span>
                    </div>
                  )}

                  {speechError && (
                    <div className="alert alert-warn">
                      <AlertTriangle size={16} />
                      <span>{speechError}</span>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="symptom-transcript">
                    <span>Symptom Transcript</span>
                    {transcript && (
                      <button
                        type="button"
                        className="text-link-btn"
                        onClick={() => setTranscript('')}
                      >
                        Clear text
                      </button>
                    )}
                  </label>
                  <textarea
                    id="symptom-transcript"
                    className="input textarea"
                    placeholder="Describe main symptoms, how long they have lasted, severity, current medications, and any allergies..."
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    required
                  />
                </div>

                {submitError && (
                  <div className="alert alert-error" role="alert">
                    <AlertOctagon size={16} />
                    <span>{submitError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary btn-block"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={18} className="spin" />
                      Generating Clinical Brief...
                    </>
                  ) : (
                    <>
                      <Send size={17} />
                      Submit to Doctor
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        ) : (
          <section>
            <div className="queue-header">
              <div>
                <h1>Doctor Triage Queue</h1>
                <p>Prioritized automatically: RED first, then AMBER, then GREEN.</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fetchQueue()}
                disabled={loadingQueue}
              >
                <RefreshCw size={15} className={loadingQueue ? 'spin' : ''} />
                Refresh
              </button>
            </div>

            <div className="queue-stats">
              <div className="stat-card">
                <span className="stat-label">Total Waiting</span>
                <span className="stat-value">{queue.length}</span>
              </div>
              <div className="stat-card stat-red">
                <span className="stat-label">RED Urgent</span>
                <span className="stat-value">{redCount}</span>
              </div>
              <div className="stat-card stat-amber">
                <span className="stat-label">AMBER Priority</span>
                <span className="stat-value">{amberCount}</span>
              </div>
              <div className="stat-card stat-green">
                <span className="stat-label">GREEN Routine</span>
                <span className="stat-value">{greenCount}</span>
              </div>
            </div>

            {queueError && (
              <div className="alert alert-error" style={{ marginBottom: '1rem' }} role="alert">
                <AlertOctagon size={16} />
                <span>{queueError}</span>
              </div>
            )}

            {loadingQueue && queue.length === 0 ? (
              <div className="empty-state">
                <Loader2 size={30} className="spin" />
                <h3>Loading patient queue...</h3>
                <p>Fetching clinical briefs from MedBrief API.</p>
              </div>
            ) : queue.length === 0 ? (
              <div className="empty-state">
                <Activity size={34} />
                <h3>No patients in queue yet</h3>
                <p>
                  Submit a patient voice intake or load 3 sample OPD cases (GREEN, AMBER rare
                  pattern, and RED chest pain emergency).
                </p>
                <div className="empty-actions">
                  <button
                    type="button"
                    className="btn btn-slate btn-sm"
                    onClick={handleSeedDemo}
                    disabled={seeding}
                  >
                    {seeding ? (
                      <>
                        <Loader2 size={15} className="spin" />
                        Seeding...
                      </>
                    ) : (
                      <>
                        <Users size={15} />
                        Seed Demo Patients
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleTabChange('intake')}
                  >
                    <Mic size={15} />
                    Go to Patient Intake
                  </button>
                </div>
              </div>
            ) : (
              <div className="queue-list">
                {queue.map((patient) => (
                  <PatientBriefCard key={patient.id} patient={patient} />
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <strong>MedBrief</strong> &mdash; Assists history capture and triage only &mdash; does not
        diagnose or prescribe.
      </footer>
    </div>
  )
}
