import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Edit3,
  FileText,
  Globe,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Sparkles,
  Stethoscope,
  Trash2,
  User,
  Users,
} from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || "https://inceptrix-medbrief.onrender.com";

const LANGUAGES = [
  { key: 'Hindi', label: 'हिन्दी (Hindi)', code: 'hi-IN' },
  { key: 'Kannada', label: 'ಕನ್ನಡ (Kannada)', code: 'kn-IN' },
  { key: 'English', label: 'English', code: 'en-IN' },
]

const UI_TEXT = {
  English: {
    consentBadge: 'No login required • Under 2 minutes',
    consentTitle: 'Before we begin',
    consentSub: 'Quick fever check-in to help your OPD doctor prepare a 15-second brief.',
    consentPoints: [
      'We collect minimal details only for today’s doctor visit (name is optional).',
      'Voice audio is NOT stored after creating your text summary.',
      'Access is restricted to OPD care staff during this visit.',
    ],
    agreeBtn: 'I Agree & Start',
    infoTitle: 'Patient Details',
    infoSub: 'Tap an age group or enter name/initials (optional).',
    nameLabel: 'Patient Name or Initials (optional)',
    namePlaceholder: 'e.g., R.K. or Priya',
    ageLabel: 'Age (tap a group or enter number)',
    agePlaceholder: 'Years',
    durationTitle: 'How long have you had fever?',
    durationSub: 'Tap one button below.',
    symptomsTitle: 'Any other symptoms with fever?',
    symptomsSub: 'Tap all that apply, or tap Skip / None.',
    medsTitle: 'Medicines taken & dates',
    medsSub: 'Tap common options, speak, type, or attach a strip photo. Uncertain items are marked UNVERIFIED.',
    allergiesTitle: 'Known allergies or health conditions?',
    allergiesSub: 'Tap any that apply, or tap Skip.',
    confirmTitle: 'Check & Confirm Details',
    confirmSub: 'Review everything carefully before sending to the doctor. Tap Edit to fix mistakes.',
    back: 'Back',
    next: 'Next',
    skip: 'Skip / None',
    sendBtn: 'Confirm & Send to Doctor',
    sending: 'Creating Brief...',
    headsetNote: 'Noisy waiting room? Use a headset/handset for clearer voice, or simply tap buttons.',
    pttStart: 'Push to Talk',
    pttStop: 'Listening… Tap to stop',
    photoLabel: 'Attach medicine strip photo',
    photoPending: 'Attached — pending doctor review (UNVERIFIED)',
    audioClearedNote: 'Raw audio is cleared immediately after creating the summary — only structured text is stored.',
  },
  Hindi: {
    consentBadge: 'लॉगिन की ज़रूरत नहीं • 2 मिनट से कम',
    consentTitle: 'शुरू करने से पहले',
    consentSub: 'डॉक्टर के 15-सेकंड संक्षिप्त नोट के लिए बुखार की त्वरित जानकारी।',
    consentPoints: [
      'केवल आज की जांच के लिए न्यूनतम जानकारी ली जाती है (नाम वैकल्पिक है)।',
      'सारांश बनने के बाद आपकी आवाज़ (ऑडियो) सुरक्षित नहीं रखी जाती।',
      'यह जानकारी केवल OPD स्टाफ और डॉक्टर के लिए सीमित है।',
    ],
    agreeBtn: 'मैं सहमत हूँ — शुरू करें',
    infoTitle: 'मरीज़ की जानकारी',
    infoSub: 'आयु वर्ग चुनें या नाम / शुरुआती अक्षर लिखें (वैकल्पिक)।',
    nameLabel: 'मरीज़ का नाम या अक्षर (वैकल्पिक)',
    namePlaceholder: 'जैसे: आर.के. या प्रिया',
    ageLabel: 'उम्र (बटन चुनें या संख्या लिखें)',
    agePlaceholder: 'साल',
    durationTitle: 'बुखार कितने दिनों से है?',
    durationSub: 'नीचे एक बटन चुनें।',
    symptomsTitle: 'बुखार के साथ और क्या तकलीफ़ है?',
    symptomsSub: 'जो लागू हों चुनें, या आगे बढ़ें (Skip)।',
    medsTitle: 'ली गई दवाइयाँ और तारीख',
    medsSub: 'दवा चुनें, बोलें, लिखें या पत्ते की फोटो जोड़ें। अनिश्चित जानकारी UNVERIFIED दिखेगी।',
    allergiesTitle: 'कोई एलर्जी या पुरानी बीमारी?',
    allergiesSub: 'लागू विकल्प चुनें, या Skip दबाएँ।',
    confirmTitle: 'जानकारी जाँचें और पुष्टि करें',
    confirmSub: 'डॉक्टर को भेजने से पहले हर जानकारी देखें। गलती बदलने के लिए Edit दबाएँ।',
    back: 'पीछे',
    next: 'आगे',
    skip: 'छोड़ें / कोई नहीं',
    sendBtn: 'पुष्टि करें और डॉक्टर को भेजें',
    sending: 'सारांश बन रहा है...',
    headsetNote: 'शोर वाली OPD में बेहतर आवाज़ के लिए हेडसेट/हैंडसेट का उपयोग करें, या बटन दबाएँ।',
    pttStart: 'बोलने के लिए दबाएँ',
    pttStop: 'सुन रहे हैं… रोकने को दबाएँ',
    photoLabel: 'दवाई के पत्ते की फोटो जोड़ें',
    photoPending: 'फोटो संलग्न — डॉक्टर की जाँच बाकी (UNVERIFIED)',
    audioClearedNote: 'सारांश बनने के तुरंत बाद ऑडियो हटा दिया जाता है — केवल टेक्स्ट सेव होता है।',
  },
  Kannada: {
    consentBadge: 'ಲಾಗಿನ್ ಅಗತ್ಯವಿಲ್ಲ • 2 ನಿಮಿಷದೊಳಗೆ',
    consentTitle: 'ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು',
    consentSub: 'ವೈದ್ಯರಿಗೆ 15-ಸೆಕೆಂಡ್ ಸಾರಾಂಶ ನೀಡಲು ಜ್ವರದ ತ್ವರಿತ ಮಾಹಿತಿ.',
    consentPoints: [
      'ಇಂದಿನ ಭೇಟಿಗಾಗಿ ಕನಿಷ್ಠ ಮಾಹಿತಿ ಮಾತ್ರ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ (ಹೆಸರು ಐಚ್ಛಿಕ).',
      'ಸಾರಾಂಶ ತಯಾರಾದ ನಂತರ ಧ್ವನಿ (ಆಡಿಯೋ) ಸಂಗ್ರಹಿಸುವುದಿಲ್ಲ.',
      'ಈ ಮಾಹಿತಿಯನ್ನು OPD ಸಿಬ್ಬಂದಿ ಮತ್ತು ವೈದ್ಯರಿಗೆ ಮಾತ್ರ ಸೀಮಿತಗೊಳಿಸಲಾಗಿದೆ.',
    ],
    agreeBtn: 'ನಾನು ಒಪ್ಪುತ್ತೇನೆ — ಪ್ರಾರಂಭಿಸಿ',
    infoTitle: 'ರೋಗಿಯ ವಿವರಗಳು',
    infoSub: 'ವಯಸ್ಸಿನ ಗುಂಪನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ಅಥವಾ ಹೆಸರು ಬರೆಯಿರಿ (ಐಚ್ಛಿಕ).',
    nameLabel: 'ಹೆಸರು ಅಥವಾ ಸಂಕ್ಷಿಪ್ತ ಅಕ್ಷರ (ಐಚ್ಛಿಕ)',
    namePlaceholder: 'ಉದಾ: ಆರ್.ಕೆ. ಅಥವಾ ಪ್ರಿಯಾ',
    ageLabel: 'ವಯಸ್ಸು (ಬಟನ್ ಆಯ್ಕೆ ಮಾಡಿ ಅಥವಾ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ)',
    agePlaceholder: 'ವರ್ಷ',
    durationTitle: 'ಜ್ವರ ಎಷ್ಟು ದಿನಗಳಿಂದ ಇದೆ?',
    durationSub: 'ಕೆಳಗಿನ ಒಂದು ಬಟನ್ ಒತ್ತಿರಿ.',
    symptomsTitle: 'ಜ್ವರದ ಜೊತೆಗೆ ಬೇರೆ ಲಕ್ಷಣಗಳಿವೆಯೇ?',
    symptomsSub: 'ಅನ್ವಯಿಸುವ ಎಲ್ಲವನ್ನೂ ಆಯ್ಕೆ ಮಾಡಿ ಅಥವಾ Skip ಒತ್ತಿರಿ.',
    medsTitle: 'ತೆಗೆದುಕೊಂಡ ಔಷಧಿಗಳು ಮತ್ತು ದಿನಾಂಕ',
    medsSub: 'ಆಯ್ಕೆ ಮಾಡಿ, ಮಾತನಾಡಿ, ಬರೆಯಿರಿ ಅಥವಾ ಔಷಧಿ ಪಟ್ಟಿಯ ಫೋಟೋ ಸೇರಿಸಿ.',
    allergiesTitle: 'ಅಲರ್ಜಿ ಅಥವಾ ದೀರ್ಘಕಾಲದ ಕಾಯಿಲೆ?',
    allergiesSub: 'ಅನ್ವಯಿಸುವುದನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ಅಥವಾ Skip ಒತ್ತಿರಿ.',
    confirmTitle: 'ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ',
    confirmSub: 'ವೈದ್ಯರಿಗೆ ಕಳುಹಿಸುವ ಮೊದಲು ಎಲ್ಲವನ್ನೂ ನೋಡಿ. ತಿದ್ದುಪಡಿಗೆ Edit ಒತ್ತಿರಿ.',
    back: 'ಹಿಂದೆ',
    next: 'ಮುಂದೆ',
    skip: 'ಬಿಡಿ / ಯಾವುದೂ ಇಲ್ಲ',
    sendBtn: 'ದೃಢೀಕರಿಸಿ ಮತ್ತು ವೈದ್ಯರಿಗೆ ಕಳುಹಿಸಿ',
    sending: 'ಸಾರಾಂಶ ತಯಾರಾಗುತ್ತಿದೆ...',
    headsetNote: 'ಗದ್ದಲದ OPD ಯಲ್ಲಿ ಹೆಡ್‌ಸೆಟ್ ಬಳಸಿ, ಅಥವಾ ಬಟನ್‌ಗಳ ಮೂಲಕ ಆಯ್ಕೆ ಮಾಡಿ.',
    pttStart: 'ಮಾತನಾಡಲು ಒತ್ತಿರಿ',
    pttStop: 'ಕೇಳುತ್ತಿದೆ… ನಿಲ್ಲಿಸಲು ಒತ್ತಿರಿ',
    photoLabel: 'ಔಷಧಿ ಪಟ್ಟಿಯ ಫೋಟೋ ಸೇರಿಸಿ',
    photoPending: 'ಫೋಟೋ ಲಗತ್ತಿಸಲಾಗಿದೆ — ವೈದ್ಯರ ಪರಿಶೀಲನೆ ಬಾಕಿ (UNVERIFIED)',
    audioClearedNote: 'ಸಾರಾಂಶ ತಯಾರಾದ ತಕ್ಷಣ ಆಡಿಯೋ ಅಳಿಸಲಾಗುತ್ತದೆ — ಪಠ್ಯ ಮಾತ್ರ ಉಳಿಯುತ್ತದೆ.',
  },
}

const AGE_GROUPS = [
  { value: '8', label: { English: 'Child (<12)', Hindi: 'बच्चा (<12)', Kannada: 'ಮಗು (<12)' } },
  { value: '15', label: { English: 'Teen (12–18)', Hindi: 'किशोर (12–18)', Kannada: 'ಹದಿಹರೆಯ (12–18)' } },
  { value: '35', label: { English: 'Adult (19–59)', Hindi: 'वयस्क (19–59)', Kannada: 'ವಯಸ್ಕರು (19–59)' } },
  { value: '65', label: { English: 'Senior (60+)', Hindi: 'वरिष्ठ (60+)', Kannada: 'ಹಿರಿಯರು (60+)' } },
]

const DURATION_OPTIONS = [
  {
    value: 'Today',
    label: { English: 'Today', Hindi: 'आज से (Today)', Kannada: 'ಇಂದಿನಿಂದ (Today)' },
    sub: '< 24 hours',
    danger: false,
  },
  {
    value: '2–3 days',
    label: { English: '2–3 days', Hindi: '2–3 दिन', Kannada: '2–3 ದಿನಗಳು' },
    sub: 'Short fever',
    danger: false,
  },
  {
    value: '4–7 days',
    label: { English: '4–7 days', Hindi: '4–7 दिन', Kannada: '4–7 ದಿನಗಳು' },
    sub: 'Moderate duration',
    danger: false,
  },
  {
    value: '>7 days',
    label: { English: '>7 days', Hindi: '7 दिन से ज़्यादा', Kannada: '7 ದಿನಕ್ಕಿಂತ ಹೆಚ್ಚು' },
    sub: 'Needs urgent check',
    danger: true,
  },
]

const SYMPTOM_OPTIONS = [
  { value: 'Cough', label: { English: 'Cough', Hindi: 'खाँसी', Kannada: 'ಕೆಮ್ಮು' }, danger: false },
  { value: 'Cold', label: { English: 'Cold', Hindi: 'जुकाम / सर्दी', Kannada: 'ಶೀತ' }, danger: false },
  { value: 'Body ache', label: { English: 'Body ache', Hindi: 'बदन दर्द', Kannada: 'ಮೈ ಕೈ ನೋವು' }, danger: false },
  { value: 'Headache', label: { English: 'Headache', Hindi: 'सिरदर्द', Kannada: 'ತಲೆನೋವು' }, danger: false },
  { value: 'Chills', label: { English: 'Chills', Hindi: 'ठंड लगना / कंपकंपी', Kannada: 'ಚಳಿ / ನಡುಕ' }, danger: false },
  {
    value: 'Vomiting/Loose stools',
    label: { English: 'Vomiting / Loose stools', Hindi: 'उल्टी / दस्त', Kannada: 'ವಾಂತಿ / ಭೇದಿ' },
    danger: false,
  },
  { value: 'Rash', label: { English: 'Rash', Hindi: 'दाने / चकत्ते', Kannada: 'ಚರ್ಮದ ದದ್ದು' }, danger: false },
  {
    value: 'Breathing difficulty',
    label: { English: 'Breathing difficulty', Hindi: 'सांस लेने में तकलीफ', Kannada: 'ಉಸಿರಾಟದ ತೊಂದರೆ' },
    danger: true,
  },
  {
    value: 'Chest pain',
    label: { English: 'Chest pain', Hindi: 'सीने में दर्द', Kannada: 'ಎದೆ ನೋವು' },
    danger: true,
  },
  {
    value: 'Confusion/Drowsiness',
    label: { English: 'Confusion / Drowsiness', Hindi: 'भ्रम / बहुत ज़्यादा सुस्ती', Kannada: 'ಗೊಂದಲ / ತೀವ್ರ ಮಂಪರು' },
    danger: true,
  },
]

const QUICK_MEDS = [
  'Paracetamol / Dolo',
  'Cold / Cough syrup',
  'Antibiotic (unsure name)',
  'Other tablet (unsure)',
]

const QUICK_DATES = ['Today', 'Yesterday', '2–3 days ago', 'Unsure date']

const ALLERGY_OPTIONS = [
  { value: 'Diabetes', label: { English: 'Diabetes', Hindi: 'शुगर / मधुमेह', Kannada: 'ಮಧುಮೇಹ' } },
  { value: 'High BP', label: { English: 'High BP', Hindi: 'हाई बीपी', Kannada: 'ಹೆಚ್ಚು ಬಿಪಿ' } },
  { value: 'Asthma', label: { English: 'Asthma', Hindi: 'दमा / अस्थमा', Kannada: 'ಆಸ್ತಮಾ' } },
  { value: 'Kidney/Liver issue', label: { English: 'Kidney / Liver issue', Hindi: 'किडनी / लिवर समस्या', Kannada: 'ಕಿಡ್ನಿ / ಲಿವರ್ ಸಮಸ್ಯೆ' } },
  { value: 'Penicillin allergy', label: { English: 'Penicillin allergy', Hindi: 'पेनिसिलिन एलर्जी', Kannada: 'ಪೆನಿಸಿಲಿನ್ ಅಲರ್ಜಿ' } },
  { value: 'Sulfa allergy', label: { English: 'Sulfa allergy', Hindi: 'सल्फा एलर्जी', Kannada: 'ಸಲ್ಫಾ ಅಲರ್ಜಿ' } },
  { value: 'Painkiller allergy', label: { English: 'Painkiller allergy', Hindi: 'पेनकिलर एलर्जी', Kannada: 'ನೋವು ನಿವಾರಕ ಅಲರ್ಜಿ' } },
]

const TRIAGE_META = {
  RED: { label: 'RED • Immediate', className: 'triage-red', Icon: AlertOctagon },
  AMBER: { label: 'AMBER • Priority', className: 'triage-amber', Icon: AlertTriangle },
  GREEN: { label: 'GREEN • Routine', className: 'triage-green', Icon: CheckCircle2 },
}

function getTriageMeta(level) {
  const key = String(level || 'GREEN').toUpperCase()
  return TRIAGE_META[key] || TRIAGE_META.GREEN
}

function detectClientRedFlags(feverDuration, selectedSymptoms, notesText) {
  const flags = []
  const text = `${feverDuration} ${selectedSymptoms.join(' ')} ${notesText}`.toLowerCase()
  if (
    selectedSymptoms.includes('Breathing difficulty') ||
    text.includes('breathing difficulty') ||
    text.includes('shortness of breath') ||
    text.includes('सांस') ||
    text.includes('ಉಸಿರಾಟ')
  ) {
    flags.push('Breathing difficulty / shortness of breath')
  }
  if (
    selectedSymptoms.includes('Chest pain') ||
    text.includes('chest pain') ||
    text.includes('सीने में दर्द') ||
    text.includes('ಎದೆ ನೋವು')
  ) {
    flags.push('Chest pain')
  }
  if (
    selectedSymptoms.includes('Confusion/Drowsiness') ||
    text.includes('confusion') ||
    text.includes('drowsy') ||
    text.includes('seizure') ||
    text.includes('बेहोश') ||
    text.includes('ಗೊಂದಲ')
  ) {
    flags.push('Confusion / severe drowsiness / seizures')
  }
  if (
    feverDuration === '>7 days' ||
    text.includes('persistent vomiting') ||
    text.includes('dehydration')
  ) {
    flags.push('Fever > 7 days or persistent vomiting/dehydration')
  }
  if (text.includes('bleeding') || text.includes('severe rash') || text.includes('खून') || text.includes('ರಕ್ತ')) {
    flags.push('Bleeding / severe rash')
  }
  return flags
}

function PushToTalk({ language, onFinalText, t }) {
  const recognitionRef = useRef(null)
  const [recording, setRecording] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')

  const supported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.onend = null
      try {
        recognitionRef.current.stop()
      } catch {
        // Ignore already stopped error.
      }
      recognitionRef.current = null
    }
    setRecording(false)
    setInterim('')
  }, [])

  useEffect(() => {
    return () => stop()
  }, [stop])

  const langMeta = LANGUAGES.find((l) => l.key === language) || LANGUAGES[0]

  const toggle = () => {
    setError('')
    if (recording) {
      stop()
      return
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      setError('Voice not supported here — tap the large buttons instead.')
      return
    }
    const rec = new SR()
    rec.lang = langMeta.code
    rec.continuous = false
    rec.interimResults = true

    rec.onresult = (event) => {
      let finalized = ''
      let partial = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i]
        const txt = res[0]?.transcript || ''
        if (res.isFinal) finalized += txt
        else partial += txt
      }
      if (finalized.trim()) {
        onFinalText(finalized.trim())
      }
      setInterim(partial.trim())
    }

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Mic permission denied — please use the tap buttons above.')
      } else if (event.error === 'no-speech') {
        setError('No speech heard — try again or use tap buttons.')
      } else {
        setError(`Voice error (${event.error}) — use tap buttons instead.`)
      }
      stop()
    }

    rec.onend = () => {
      recognitionRef.current = null
      setRecording(false)
      setInterim('')
    }

    try {
      rec.start()
      recognitionRef.current = rec
      setRecording(true)
    } catch {
      setError('Could not start mic — use tap buttons instead.')
      stop()
    }
  }

  return (
    <div className={`ptt-box ${recording ? 'recording' : ''}`}>
      <div className="ptt-row">
        <button
          type="button"
          className={`ptt-btn ${recording ? 'recording' : ''}`}
          onClick={toggle}
          disabled={!supported}
        >
          {recording ? <MicOff size={18} /> : <Mic size={18} />}
          {recording ? t.pttStop : `${t.pttStart} (${langMeta.code})`}
        </button>
        <span className="ptt-meta">
          <Headphones size={14} />
          {t.headsetNote}
        </span>
      </div>
      {interim && <div className="ptt-interim">{interim}…</div>}
      {!supported && (
        <div className="alert alert-info" style={{ marginTop: 0 }}>
          <AlertTriangle size={15} />
          <span>Voice dictation unavailable in this browser. Every step works by tapping buttons.</span>
        </div>
      )}
      {error && (
        <div className="alert alert-warn" style={{ marginTop: 0 }}>
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}

function PrintableTokenSlip({ patient }) {
  if (!patient) return null
  const redFlags = Array.isArray(patient.red_flags) ? patient.red_flags : []
  const symptoms = Array.isArray(patient.associated_symptoms) ? patient.associated_symptoms : []
  const meds = Array.isArray(patient.current_meds) ? patient.current_meds : []
  const allergies = Array.isArray(patient.allergies) ? patient.allergies : []
  const unverified = Array.isArray(patient.unverified_items) ? patient.unverified_items : []

  return (
    <div className="print-only-slip" aria-hidden="true">
      <div className="slip-header">
        <div>
          <div className="slip-brand">MedBrief OPD Brief</div>
          <div className="slip-subtitle">15-Second Fever Intake &amp; Triage Token Slip</div>
        </div>
        <div className="slip-token-box">
          <div className="slip-token-label">Queue Token</div>
          <div className="slip-token-value">{patient.token_number || patient.id}</div>
        </div>
      </div>

      <div className="slip-triage-bar">
        <span>Triage Priority: {String(patient.triage || 'GREEN').toUpperCase()}</span>
        <span>Time: {patient.timestamp || '--:--'} • ID: {patient.id}</span>
      </div>

      {redFlags.length > 0 && (
        <div className="slip-red-flags">
          <div className="slip-red-flags-title">⚠ RED FLAGS — IMMEDIATE STAFF ALERT</div>
          <ul>
            {redFlags.map((flag, i) => (
              <li key={i}>{flag}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="slip-patient-grid">
        <div>
          <div className="slip-label">Patient</div>
          <div className="slip-val">{patient.patient_name || 'Walk-in'}</div>
        </div>
        <div>
          <div className="slip-label">Age</div>
          <div className="slip-val">{patient.age ?? 'Not given'}</div>
        </div>
        <div>
          <div className="slip-label">Fever Duration</div>
          <div className="slip-val">{patient.duration || 'Not specified'}</div>
        </div>
        <div>
          <div className="slip-label">Language</div>
          <div className="slip-val">{patient.language || 'Hindi'}</div>
        </div>
      </div>

      <div className="slip-section">
        <div className="slip-section-title">15-Second Clinical Summary</div>
        <div>{patient.doctor_summary || patient.chief_complaint || 'Fever intake recorded.'}</div>
      </div>

      <div className="slip-section">
        <div className="slip-section-title">Key Symptoms</div>
        <div>{symptoms.length > 0 ? symptoms.join(' • ') : 'No associated symptoms reported'}</div>
      </div>

      <div className="slip-section">
        <div className="slip-section-title">
          Current Medicines / Dates
          {(unverified.length > 0 || patient.med_photo_attached) && (
            <span className="slip-unverified">UNVERIFIED</span>
          )}
        </div>
        <div>{meds.length > 0 ? meds.join(' • ') : 'None reported'}</div>
        {patient.med_photo_attached && (
          <div style={{ marginTop: 4, fontSize: '9.5pt', fontWeight: 700 }}>
            Photo: {patient.med_photo_status || 'Medicine strip photo attached — pending doctor review'}
          </div>
        )}
      </div>

      <div className="slip-section">
        <div className="slip-section-title">Allergies / Chronic Conditions</div>
        <div>{allergies.length > 0 ? allergies.join(' • ') : 'None reported'}</div>
      </div>

      {patient.needs_deeper_review && (
        <div className="slip-section">
          <div className="slip-section-title">Needs Deeper Review (Complex/Rare Pattern)</div>
          <div>
            {Array.isArray(patient.review_reasons) && patient.review_reasons.length > 0
              ? patient.review_reasons.join('; ')
              : 'Multi-system or recurring pattern noted.'}
          </div>
        </div>
      )}

      <div className="slip-footer">
        <span>Assists history capture and triage only — does not diagnose or prescribe.</span>
        <span>Audio not stored</span>
      </div>
    </div>
  )
}

function ChipGroup({ label, items, variant = '', emptyText = 'None reported', badge = null }) {
  const list = Array.isArray(items) ? items.filter(Boolean) : []
  return (
    <div>
      <div className="detail-section-label">
        <span>{label}</span>
        {badge}
      </div>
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

function PatientBriefCard({ patient, onPrint }) {
  const [showTranscript, setShowTranscript] = useState(false)
  const meta = getTriageMeta(patient.triage)
  const TriageIcon = meta.Icon

  const redFlags = Array.isArray(patient.red_flags) ? patient.red_flags : []
  const unverifiedItems = Array.isArray(patient.unverified_items) ? patient.unverified_items : []
  const hasUnverifiedMeds =
    unverifiedItems.length > 0 || Boolean(patient.med_photo_attached)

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
          <div className="patient-identity-row">
            <span className="token-badge">{patient.token_number || patient.id}</span>
            <h2>{patient.patient_name}</h2>
          </div>
          <div className="patient-submeta">
            <span>
              <User size={13} />
              Age {patient.age}
            </span>
            <span>
              <Globe size={13} />
              {patient.language || 'Hindi'}
            </span>
            <span>
              <Clock size={13} />
              {patient.timestamp || '--:--'}
            </span>
            <span className="mono">ID: {patient.id}</span>
          </div>
        </div>
        <div className="brief-top-right">
          <span className={`triage-pill ${meta.className}`}>
            <TriageIcon size={14} />
            {meta.label}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onPrint(patient)}
          >
            <Printer size={14} />
            Print Token Slip
          </button>
        </div>
      </div>

      {/* RED FLAGS BOX RIGHT AT THE TOP (ABOVE EVERYTHING ELSE) */}
      {redFlags.length > 0 && (
        <div className="red-flags-top-box" role="alert">
          <div className="red-flags-top-title">
            <Siren size={16} />
            Red Flags — Immediate Staff Attention
          </div>
          <ul className="red-flags-top-list">
            {redFlags.map((flag, idx) => (
              <li key={idx}>{flag}</li>
            ))}
          </ul>
        </div>
      )}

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
          <div className="metric-value">{patient.chief_complaint || 'Fever complaint'}</div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Fever Duration</div>
          <div className="metric-value">{patient.duration || 'Not specified'}</div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Severity</div>
          <div className="metric-value" style={{ textTransform: 'capitalize' }}>
            {patient.severity || 'unknown'}
          </div>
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
          label="Key Symptoms"
          items={patient.associated_symptoms}
          emptyText="None selected"
        />
        <ChipGroup
          label="Allergies / Conditions"
          items={patient.allergies}
          variant="chip-allergy"
          emptyText="None reported"
        />
        <ChipGroup
          label="Current Medicines / Dates"
          items={patient.current_meds}
          variant="chip-med"
          emptyText="None reported"
          badge={
            hasUnverifiedMeds ? (
              <span className="unverified-badge">UNVERIFIED</span>
            ) : null
          }
        />
        <ChipGroup
          label="Red Flags"
          items={redFlags}
          variant="chip-redflag"
          emptyText="No red flags detected"
        />
      </div>

      {hasUnverifiedMeds && (
        <div className="unverified-note">
          <strong>UNVERIFIED items (check with patient):</strong>{' '}
          {unverifiedItems.length > 0
            ? unverifiedItems.join(' • ')
            : patient.med_photo_status || 'Medicine strip photo pending doctor review'}
        </div>
      )}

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

  // Kiosk flow step: 0=Consent, 1=Info, 2=Duration, 3=Symptoms, 4=Meds, 5=Allergies, 6=ReadBack
  const [step, setStep] = useState(0)
  const [returnToConfirm, setReturnToConfirm] = useState(false)

  // Intake state
  const [language, setLanguage] = useState('Hindi')
  const [consentGiven, setConsentGiven] = useState(false)
  const [patientName, setPatientName] = useState('')
  const [age, setAge] = useState('')
  const [feverDuration, setFeverDuration] = useState('')
  const [selectedSymptoms, setSelectedSymptoms] = useState([])
  const [selectedQuickMeds, setSelectedQuickMeds] = useState([])
  const [medsText, setMedsText] = useState('')
  const [medDates, setMedDates] = useState('')
  const [medPhotoName, setMedPhotoName] = useState('')
  const [medPhotoPreview, setMedPhotoPreview] = useState('')
  const [selectedAllergies, setSelectedAllergies] = useState([])
  const [extraNotes, setExtraNotes] = useState('')

  // Submission & confirmation
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submittedRecord, setSubmittedRecord] = useState(null)

  // Doctor queue
  const [queue, setQueue] = useState([])
  const [loadingQueue, setLoadingQueue] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [queueError, setQueueError] = useState('')

  // Printable token slip target
  const [printPatient, setPrintPatient] = useState(null)

  const t = UI_TEXT[language] || UI_TEXT.English

  const triggerPrint = useCallback((record) => {
    setPrintPatient(record)
    setTimeout(() => {
      window.print()
    }, 80)
  }, [])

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
        // Silent initial fetch.
      }
    }
    loadInitialQueue()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      if (medPhotoPreview) URL.revokeObjectURL(medPhotoPreview)
    }
  }, [medPhotoPreview])

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    if (tab === 'queue') {
      fetchQueue()
    }
  }

  const goNext = (nextStep) => {
    if (returnToConfirm) {
      setReturnToConfirm(false)
      setStep(6)
    } else {
      setStep(nextStep)
    }
  }

  const editStep = (targetStep) => {
    setReturnToConfirm(true)
    setStep(targetStep)
  }

  const toggleSymptom = (value) => {
    setSelectedSymptoms((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    )
  }

  const toggleQuickMed = (value) => {
    setSelectedQuickMeds((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    )
  }

  const toggleAllergy = (value) => {
    setSelectedAllergies((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    )
  }

  const handlePhotoSelect = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (medPhotoPreview) URL.revokeObjectURL(medPhotoPreview)
    setMedPhotoName(file.name)
    setMedPhotoPreview(URL.createObjectURL(file))
  }

  const clearPhoto = () => {
    if (medPhotoPreview) URL.revokeObjectURL(medPhotoPreview)
    setMedPhotoName('')
    setMedPhotoPreview('')
  }

  const combinedMedsText = [...selectedQuickMeds, medsText.trim()].filter(Boolean).join(', ')
  const liveRedFlags = detectClientRedFlags(feverDuration, selectedSymptoms, extraNotes)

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

  const handleSubmit = async () => {
    setSubmitError('')
    setSubmitting(true)

    const unverifiedList = []
    if (combinedMedsText) {
      unverifiedList.push(
        `Medicine/dates: ${combinedMedsText}${medDates ? ` (${medDates})` : ''}`
      )
    } else if (medDates) {
      unverifiedList.push(`Medicine dates: ${medDates}`)
    }
    if (medPhotoName) {
      unverifiedList.push(`Photo attached (pending review): ${medPhotoName}`)
    }

    try {
      const response = await fetch(`${API_URL}/api/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_name: patientName.trim() || 'Walk-in Patient',
          age: age.trim() || 'Not given',
          language,
          consent_given: consentGiven,
          fever_duration: feverDuration || 'Not specified',
          selected_symptoms: selectedSymptoms,
          medications_text: combinedMedsText,
          medication_dates: medDates.trim(),
          med_photo_attached: Boolean(medPhotoName),
          med_photo_name: medPhotoName,
          allergies_conditions: selectedAllergies,
          transcript: extraNotes.trim(),
          unverified_items: unverifiedList,
        }),
      })

      if (!response.ok) {
        let message = `Request failed (HTTP ${response.status})`
        try {
          const errBody = await response.json()
          if (errBody?.detail) message = errBody.detail
        } catch {
          // Keep default error.
        }
        throw new Error(message)
      }

      const record = await response.json()
      // Clear raw local preview/photo references immediately after summary creation.
      clearPhoto()
      setExtraNotes('')
      setSubmittedRecord(record)
      setPrintPatient(record)
      setQueue((prev) => [record, ...prev])
      fetchQueue({ silent: true })
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `${err.message}. Check connection to ${API_URL}.`
          : 'Could not reach MedBrief server.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const resetKiosk = () => {
    clearPhoto()
    setStep(0)
    setReturnToConfirm(false)
    setConsentGiven(false)
    setPatientName('')
    setAge('')
    setFeverDuration('')
    setSelectedSymptoms([])
    setSelectedQuickMeds([])
    setMedsText('')
    setMedDates('')
    setSelectedAllergies([])
    setExtraNotes('')
    setSubmitError('')
    setSubmittedRecord(null)
  }

  const redPatients = queue.filter((p) => String(p.triage).toUpperCase() === 'RED')
  const redCount = redPatients.length
  const amberCount = queue.filter((p) => String(p.triage).toUpperCase() === 'AMBER').length
  const greenCount = queue.filter((p) => String(p.triage).toUpperCase() === 'GREEN').length

  const progressPercent = step === 0 ? 10 : Math.min(100, Math.round((step / 6) * 100))

  return (
    <div className="app-shell">
      <header className="navbar no-print">
        <div className="navbar-inner">
          <div className="brand">
            <div className="brand-icon" aria-hidden="true">
              <Stethoscope size={20} />
            </div>
            <div>
              <div className="brand-name">MedBrief</div>
              <div className="brand-subtitle">Fever OPD Kiosk &amp; 15-Second Brief</div>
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

      <main className="main-content no-print">
        {activeTab === 'intake' ? (
          <div className="kiosk-container">
            {submittedRecord ? (
              (() => {
                const meta = getTriageMeta(submittedRecord.triage)
                const TriageIcon = meta.Icon
                const flags = Array.isArray(submittedRecord.red_flags)
                  ? submittedRecord.red_flags
                  : []
                return (
                  <section className={`card confirmation-card ${meta.className}`}>
                    {submittedRecord.triage === 'RED' && (
                      <div className="staff-alert-banner" role="alert">
                        <div className="staff-alert-header">
                          <Siren size={22} />
                          STAFF ALERT — IMMEDIATE EVALUATION REQUIRED
                        </div>
                        <div className="staff-alert-body">
                          Please call the OPD triage nurse or doctor right away for token{' '}
                          <strong>{submittedRecord.token_number}</strong>.
                        </div>
                        {flags.length > 0 && (
                          <ul className="staff-alert-list">
                            {flags.map((f, i) => (
                              <li key={i}>
                                <strong>{f}</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    <div className="confirm-header">
                      <div>
                        <span className="token-badge token-badge-lg">
                          Token {submittedRecord.token_number || submittedRecord.id}
                        </span>
                      </div>
                      <span className={`triage-pill ${meta.className}`}>
                        <TriageIcon size={15} />
                        {meta.label}
                      </span>
                    </div>

                    <h2 style={{ margin: '0 0 0.75rem', color: 'var(--text-strong)' }}>
                      Sent to Doctor Queue
                    </h2>

                    <div className="confirm-meta">
                      <div>
                        <span className="confirm-meta-label">Patient</span>
                        <span className="confirm-meta-value">{submittedRecord.patient_name}</span>
                      </div>
                      <div>
                        <span className="confirm-meta-label">Age</span>
                        <span className="confirm-meta-value">{submittedRecord.age}</span>
                      </div>
                      <div>
                        <span className="confirm-meta-label">ID</span>
                        <span className="confirm-meta-value mono">{submittedRecord.id}</span>
                      </div>
                      <div>
                        <span className="confirm-meta-label">Time</span>
                        <span className="confirm-meta-value">{submittedRecord.timestamp}</span>
                      </div>
                    </div>

                    {submittedRecord.needs_deeper_review && (
                      <div className="deep-review-banner" style={{ marginBottom: '0.85rem' }} role="alert">
                        <div className="deep-review-title">
                          <ShieldAlert size={16} />
                          Needs Deeper Review (Complex/Rare Pattern)
                        </div>
                        {Array.isArray(submittedRecord.review_reasons) &&
                          submittedRecord.review_reasons.length > 0 && (
                            <ul className="deep-review-reasons">
                              {submittedRecord.review_reasons.map((r, i) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                          )}
                      </div>
                    )}

                    {Array.isArray(submittedRecord.unverified_items) &&
                      submittedRecord.unverified_items.length > 0 && (
                        <div className="unverified-note" style={{ marginBottom: '0.85rem' }}>
                          <span className="unverified-badge" style={{ marginRight: 6 }}>
                            UNVERIFIED
                          </span>
                          Doctor will confirm: {submittedRecord.unverified_items.join(' • ')}
                        </div>
                      )}

                    <div className="summary-box">
                      <div className="summary-label">
                        <Sparkles size={13} />
                        15-Second Brief Preview
                      </div>
                      <p>{submittedRecord.doctor_summary}</p>
                    </div>

                    <div className="confirm-actions">
                      <button
                        type="button"
                        className="btn btn-slate"
                        onClick={() => triggerPrint(submittedRecord)}
                      >
                        <Printer size={18} />
                        Print Token Slip
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleTabChange('queue')}
                      >
                        <ClipboardList size={18} />
                        View Doctor Queue
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={resetKiosk}
                      >
                        <RefreshCw size={16} />
                        New Patient
                      </button>
                    </div>
                  </section>
                )
              })()
            ) : (
              <>
                {/* Language switcher always visible at top of kiosk */}
                <div className="lang-pills" role="group" aria-label="Select language">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      className={`lang-pill ${language === lang.key ? 'active' : ''}`}
                      onClick={() => setLanguage(lang.key)}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>

                {step > 0 && (
                  <div className="progress-wrap">
                    <div className="progress-meta">
                      <span>Step {step} of 6</span>
                      <span>{progressPercent}%</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                    </div>
                  </div>
                )}

                {/* STEP 0: Consent */}
                {step === 0 && (
                  <section className="card">
                    <span className="consent-badge">
                      <ShieldCheck size={15} />
                      {t.consentBadge}
                    </span>
                    <h1 className="kiosk-step-title">{t.consentTitle}</h1>
                    <p className="kiosk-step-subtitle">{t.consentSub}</p>

                    <ul className="consent-points">
                      {t.consentPoints.map((pt, i) => (
                        <li key={i}>
                          <CheckCircle2 size={18} />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      onClick={() => {
                        setConsentGiven(true)
                        setStep(1)
                      }}
                    >
                      <Check size={19} />
                      {t.agreeBtn}
                    </button>
                  </section>
                )}

                {/* STEP 1: Patient Info */}
                {step === 1 && (
                  <section className="card">
                    <h1 className="kiosk-step-title">{t.infoTitle}</h1>
                    <p className="kiosk-step-subtitle">{t.infoSub}</p>

                    <div className="field">
                      <label htmlFor="patient-name">{t.nameLabel}</label>
                      <input
                        id="patient-name"
                        className="input"
                        type="text"
                        placeholder={t.namePlaceholder}
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="patient-age">{t.ageLabel}</label>
                      <div className="choice-grid cols-2" style={{ marginBottom: '0.65rem' }}>
                        {AGE_GROUPS.map((grp) => (
                          <button
                            key={grp.value}
                            type="button"
                            className={`touch-btn ${age === grp.value ? 'selected' : ''}`}
                            onClick={() => setAge(grp.value)}
                          >
                            <div className="touch-btn-top">
                              <span>{grp.label[language] || grp.label.English}</span>
                              {age === grp.value && <Check size={18} />}
                            </div>
                          </button>
                        ))}
                      </div>
                      <input
                        id="patient-age"
                        className="input"
                        type="number"
                        min="0"
                        max="120"
                        placeholder={t.agePlaceholder}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                      />
                    </div>

                    <div className="step-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setStep(0)}
                      >
                        <ArrowLeft size={16} />
                        {t.back}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-grow"
                        onClick={() => goNext(2)}
                      >
                        {t.next}
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 2: Fever Duration */}
                {step === 2 && (
                  <section className="card">
                    <h1 className="kiosk-step-title">{t.durationTitle}</h1>
                    <p className="kiosk-step-subtitle">{t.durationSub}</p>

                    <div className="choice-grid cols-responsive">
                      {DURATION_OPTIONS.map((opt) => {
                        const selected = feverDuration === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`touch-btn ${selected ? 'selected' : ''} ${
                              opt.danger ? 'danger-option' : ''
                            }`}
                            onClick={() => setFeverDuration(opt.value)}
                          >
                            <div className="touch-btn-top">
                              <span>{opt.label[language] || opt.label.English}</span>
                              {opt.danger && <span className="danger-tag">Alert</span>}
                              {!opt.danger && selected && <Check size={18} />}
                            </div>
                            <span className="touch-btn-sub">{opt.sub}</span>
                          </button>
                        )
                      })}
                    </div>

                    <div className="step-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setStep(1)}
                      >
                        <ArrowLeft size={16} />
                        {t.back}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-grow"
                        onClick={() => goNext(3)}
                        disabled={!feverDuration}
                      >
                        {t.next}
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 3: Associated Symptoms */}
                {step === 3 && (
                  <section className="card">
                    <h1 className="kiosk-step-title">{t.symptomsTitle}</h1>
                    <p className="kiosk-step-subtitle">{t.symptomsSub}</p>

                    <div className="choice-grid cols-responsive">
                      {SYMPTOM_OPTIONS.map((opt) => {
                        const selected = selectedSymptoms.includes(opt.value)
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`touch-btn ${selected ? 'selected' : ''} ${
                              opt.danger ? 'danger-option' : ''
                            }`}
                            onClick={() => toggleSymptom(opt.value)}
                          >
                            <div className="touch-btn-top">
                              <span>{opt.label[language] || opt.label.English}</span>
                              {opt.danger ? (
                                <span className="danger-tag">Red Flag</span>
                              ) : (
                                selected && <Check size={18} />
                              )}
                            </div>
                            <span className="touch-btn-sub">{opt.value}</span>
                          </button>
                        )
                      })}
                    </div>

                    {liveRedFlags.length > 0 && (
                      <div className="red-flags-top-box" role="alert">
                        <div className="red-flags-top-title">
                          <Siren size={16} />
                          Urgent Warning Detected
                        </div>
                        <ul className="red-flags-top-list">
                          {liveRedFlags.map((flag, i) => (
                            <li key={i}>{flag}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="step-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setStep(2)}
                      >
                        <ArrowLeft size={16} />
                        {t.back}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setSelectedSymptoms([])
                          goNext(4)
                        }}
                      >
                        {t.skip}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-grow"
                        onClick={() => goNext(4)}
                      >
                        {t.next}
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 4: Current Medicines / Dates + Photo */}
                {step === 4 && (
                  <section className="card">
                    <h1 className="kiosk-step-title">{t.medsTitle}</h1>
                    <p className="kiosk-step-subtitle">{t.medsSub}</p>

                    <div className="detail-section-label">Quick Tap Medicines</div>
                    <div className="quick-chips">
                      {QUICK_MEDS.map((med) => (
                        <button
                          key={med}
                          type="button"
                          className={`quick-chip ${selectedQuickMeds.includes(med) ? 'selected' : ''}`}
                          onClick={() => toggleQuickMed(med)}
                        >
                          {med}
                        </button>
                      ))}
                    </div>

                    <div className="detail-section-label">When taken?</div>
                    <div className="quick-chips">
                      {QUICK_DATES.map((dt) => (
                        <button
                          key={dt}
                          type="button"
                          className={`quick-chip ${medDates === dt ? 'selected' : ''}`}
                          onClick={() => setMedDates(medDates === dt ? '' : dt)}
                        >
                          {dt}
                        </button>
                      ))}
                    </div>

                    <PushToTalk
                      language={language}
                      t={t}
                      onFinalText={(spoken) =>
                        setMedsText((prev) => (prev.trim() ? `${prev.trim()}, ${spoken}` : spoken))
                      }
                    />

                    <div className="field">
                      <label htmlFor="meds-input">
                        <span>Medicine names / notes (optional)</span>
                        <span className="unverified-badge">UNVERIFIED</span>
                      </label>
                      <input
                        id="meds-input"
                        className="input"
                        type="text"
                        placeholder="e.g., Dolo 650, started 2 days ago"
                        value={medsText}
                        onChange={(e) => setMedsText(e.target.value)}
                      />
                    </div>

                    <div className="photo-box">
                      <label className="photo-upload-label">
                        <Camera size={17} />
                        {t.photoLabel}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          style={{ display: 'none' }}
                          onChange={handlePhotoSelect}
                        />
                      </label>
                      {medPhotoName && (
                        <div className="photo-attached-row">
                          <div className="photo-thumb-wrap">
                            {medPhotoPreview && (
                              <img
                                src={medPhotoPreview}
                                alt="Medicine strip preview"
                                className="photo-thumb"
                              />
                            )}
                            <div style={{ minWidth: 0 }}>
                              <div className="photo-name">{medPhotoName}</div>
                              <span className="unverified-badge">{t.photoPending}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="text-link-btn danger"
                            onClick={clearPhoto}
                          >
                            <Trash2 size={15} />
                            Remove
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="step-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setStep(3)}
                      >
                        <ArrowLeft size={16} />
                        {t.back}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setSelectedQuickMeds([])
                          setMedsText('')
                          setMedDates('')
                          clearPhoto()
                          goNext(5)
                        }}
                      >
                        {t.skip}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-grow"
                        onClick={() => goNext(5)}
                      >
                        {t.next}
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 5: Known Allergies / Chronic Conditions */}
                {step === 5 && (
                  <section className="card">
                    <h1 className="kiosk-step-title">{t.allergiesTitle}</h1>
                    <p className="kiosk-step-subtitle">{t.allergiesSub}</p>

                    <div className="choice-grid cols-responsive">
                      {ALLERGY_OPTIONS.map((opt) => {
                        const selected = selectedAllergies.includes(opt.value)
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`touch-btn ${selected ? 'selected' : ''}`}
                            onClick={() => toggleAllergy(opt.value)}
                          >
                            <div className="touch-btn-top">
                              <span>{opt.label[language] || opt.label.English}</span>
                              {selected && <Check size={18} />}
                            </div>
                            <span className="touch-btn-sub">{opt.value}</span>
                          </button>
                        )
                      })}
                    </div>

                    <div className="step-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setStep(4)}
                      >
                        <ArrowLeft size={16} />
                        {t.back}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setSelectedAllergies([])
                          goNext(6)
                        }}
                      >
                        {t.skip}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-grow"
                        onClick={() => goNext(6)}
                      >
                        {t.next}
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </section>
                )}

                {/* STEP 6: Read-Back Confirmation Screen */}
                {step === 6 && (
                  <section className="card">
                    <h1 className="kiosk-step-title">{t.confirmTitle}</h1>
                    <p className="kiosk-step-subtitle">{t.confirmSub}</p>

                    {liveRedFlags.length > 0 && (
                      <div className="staff-alert-banner" role="alert">
                        <div className="staff-alert-header">
                          <Siren size={20} />
                          STAFF ALERT WILL TRIGGER (RED PRIORITY)
                        </div>
                        <ul className="staff-alert-list">
                          {liveRedFlags.map((flag, i) => (
                            <li key={i}>{flag}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="readback-list">
                      <div className="readback-row">
                        <div className="readback-content">
                          <div className="readback-label">Name / Age / Language</div>
                          <div className="readback-value">
                            {patientName.trim() || 'Walk-in Patient'} • Age {age || 'Not given'} •{' '}
                            {language}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => editStep(1)}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                      </div>

                      <div className="readback-row">
                        <div className="readback-content">
                          <div className="readback-label">Fever Duration</div>
                          <div className="readback-value">{feverDuration || 'Not specified'}</div>
                        </div>
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => editStep(2)}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                      </div>

                      <div className="readback-row">
                        <div className="readback-content">
                          <div className="readback-label">Associated Symptoms</div>
                          <div className="readback-value">
                            {selectedSymptoms.length > 0
                              ? selectedSymptoms.join(', ')
                              : 'None selected'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => editStep(3)}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                      </div>

                      <div className="readback-row">
                        <div className="readback-content">
                          <div className="readback-label">
                            <span>Medicines / Dates</span>
                            {(combinedMedsText || medDates || medPhotoName) && (
                              <span className="unverified-badge">UNVERIFIED</span>
                            )}
                          </div>
                          <div className="readback-value">
                            {combinedMedsText || 'None reported'}
                            {medDates ? ` (${medDates})` : ''}
                            {medPhotoName ? ` • Photo: ${medPhotoName} (pending review)` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => editStep(4)}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                      </div>

                      <div className="readback-row">
                        <div className="readback-content">
                          <div className="readback-label">Allergies / Chronic Conditions</div>
                          <div className="readback-value">
                            {selectedAllergies.length > 0
                              ? selectedAllergies.join(', ')
                              : 'None reported'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-link-btn"
                          onClick={() => editStep(5)}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                      </div>
                    </div>

                    <div className="field">
                      <label htmlFor="extra-notes">Optional extra voice note for doctor</label>
                      <PushToTalk
                        language={language}
                        t={t}
                        onFinalText={(spoken) =>
                          setExtraNotes((prev) =>
                            prev.trim() ? `${prev.trim()} ${spoken}` : spoken
                          )
                        }
                      />
                      <textarea
                        id="extra-notes"
                        className="input textarea"
                        placeholder="Anything else the doctor should know (optional)..."
                        value={extraNotes}
                        onChange={(e) => setExtraNotes(e.target.value)}
                      />
                    </div>

                    <div className="alert alert-info" style={{ marginTop: 0 }}>
                      <ShieldCheck size={16} />
                      <span>{t.audioClearedNote}</span>
                    </div>

                    {submitError && (
                      <div className="alert alert-error" role="alert">
                        <AlertOctagon size={16} />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="step-actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setStep(5)}
                        disabled={submitting}
                      >
                        <ArrowLeft size={16} />
                        {t.back}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-grow ${
                          liveRedFlags.length > 0 ? 'btn-danger' : 'btn-primary'
                        }`}
                        onClick={handleSubmit}
                        disabled={submitting}
                      >
                        {submitting ? (
                          <>
                            <Loader2 size={18} className="spin" />
                            {t.sending}
                          </>
                        ) : (
                          <>
                            <CheckCircle2 size={18} />
                            {t.sendBtn}
                          </>
                        )}
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        ) : (
          <section>
            {/* INSTANT STAFF ALERT AT TOP OF DOCTOR QUEUE */}
            {redCount > 0 && (
              <div className="staff-alert-banner" role="alert">
                <div className="staff-alert-header">
                  <Siren size={22} />
                  STAFF ALERT — {redCount} RED-PRIORITY {redCount === 1 ? 'PATIENT' : 'PATIENTS'} WAITING
                </div>
                <ul className="staff-alert-list">
                  {redPatients.map((p) => (
                    <li key={p.id}>
                      <strong>
                        {p.token_number || p.id} ({p.patient_name})
                      </strong>
                      : {(p.red_flags || []).join(', ') || 'Urgent warning flagged'}
                    </li>
                  ))}
                </ul>
              </div>
            )}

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
                <p>Fetching 15-second clinical briefs from MedBrief API.</p>
              </div>
            ) : queue.length === 0 ? (
              <div className="empty-state">
                <Activity size={34} />
                <h3>No patients in queue yet</h3>
                <p>
                  Complete the guided fever intake or seed 3 sample OPD cases (GREEN, AMBER
                  recurring pattern, and RED breathing difficulty / chest pain).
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
                    Start Patient Intake
                  </button>
                </div>
              </div>
            ) : (
              <div className="queue-list">
                {queue.map((patient) => (
                  <PatientBriefCard
                    key={patient.id}
                    patient={patient}
                    onPrint={triggerPrint}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer no-print">
        <strong>MedBrief</strong> &mdash; Assists history capture and triage only &mdash; does not
        diagnose or prescribe.
      </footer>

      {/* Sole element visible when printing */}
      <PrintableTokenSlip patient={printPatient} />
    </div>
  )
}
