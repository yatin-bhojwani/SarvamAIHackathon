export type AppLanguageCode =
  | "en-IN"
  | "hi-IN"
  | "bn-IN"
  | "ta-IN"
  | "te-IN"
  | "gu-IN"
  | "kn-IN"
  | "ml-IN"
  | "mr-IN"
  | "pa-IN"
  | "od-IN";

export interface LanguageConfig {
  code: AppLanguageCode;
  name: string;
  nativeName: string;
  /** BCP-47 code for Saaras v4 REST, Mayura, and Bulbul v4 Flash */
  sarvamCode: AppLanguageCode;
  /** BCP-47 code for Sarvam Dictate (/v2/dictate) — Odia is or-IN! */
  dictateCode: string;
  /** Live-verified Bulbul v4 Flash speaker persona ID */
  v4Speaker: string;
  /** Friendly fallback prompt if follow-up API is unavailable */
  fallbackFollowUp: string;
  /** Sample greeting for quick language verification */
  sampleLine: string;
}

/**
 * Canonical 11-language registry (10 Indian languages + English).
 * Speaker IDs were live-verified against POST /text-to-speech (bulbul:v4-flash) on 25 Dec 2026.
 * Note: Odia is `od-IN` on Saaras REST, Mayura, and Bulbul, but `or-IN` on Dictate (/v2/dictate).
 */
export const SUPPORTED_LANGUAGES: readonly LanguageConfig[] = [
  {
    code: "en-IN",
    name: "English",
    nativeName: "English",
    sarvamCode: "en-IN",
    dictateCode: "en-IN",
    v4Speaker: "aparna_en_companion",
    fallbackFollowUp: "What was the single most surprising or tricky detail from what you just shared?",
    sampleLine: "Today we shipped the first working build after fixing our audio pipeline.",
  },
  {
    code: "hi-IN",
    name: "Hindi",
    nativeName: "हिन्दी",
    sarvamCode: "hi-IN",
    dictateCode: "hi-IN",
    v4Speaker: "aayan_hi_conversational",
    fallbackFollowUp: "जो आपने अभी बताया, उसमें सबसे चौंकाने वाली या मुश्किल चीज़ क्या थी?",
    sampleLine: "आज हमने बोलपोस्ट का पहला वर्किंग वर्ज़न बनाया और लाइव टेस्ट किया।",
  },
  {
    code: "bn-IN",
    name: "Bengali",
    nativeName: "বাংলা",
    sarvamCode: "bn-IN",
    dictateCode: "bn-IN",
    v4Speaker: "roopa_bn_conversational",
    fallbackFollowUp: "আপনি যা বললেন, তার মধ্যে সবচেয়ে অবাক করা বা কঠিন অংশ কোনটা ছিল?",
    sampleLine: "আজ আমরা আমাদের অ্যাপের প্রথম সংস্করণ তৈরি করে পরীক্ষা করলাম।",
  },
  {
    code: "ta-IN",
    name: "Tamil",
    nativeName: "தமிழ்",
    sarvamCode: "ta-IN",
    dictateCode: "ta-IN",
    v4Speaker: "gokul_ta_narration",
    fallbackFollowUp: "நீங்கள் சொன்னதில் மிகவும் ஆச்சரியமான அல்லது சவாலான விஷயம் என்ன?",
    sampleLine: "இன்று எங்கள் செயலியின் முதல் பதிப்பை வெற்றிகரமாக சோதித்தோம்.",
  },
  {
    code: "te-IN",
    name: "Telugu",
    nativeName: "తెలుగు",
    sarvamCode: "te-IN",
    dictateCode: "te-IN",
    v4Speaker: "kavitha_te_conversation",
    fallbackFollowUp: "మీరు చెప్పిన దానిలో అత్యంత ఆశ్చర్యకరమైన లేదా కష్టమైన విషయం ఏమిటి?",
    sampleLine: "ఈరోజు మా యాప్ మొదటి వెర్షన్‌ను విజయవంతంగా పరీక్షించాము.",
  },
  {
    code: "gu-IN",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    sarvamCode: "gu-IN",
    dictateCode: "gu-IN",
    v4Speaker: "bhavik_gu_conversation",
    fallbackFollowUp: "તમે જે કહ્યું તેમાં સૌથી આશ્ચર્યજનક કે મુશ્કેલ બાબત કઈ હતી?",
    sampleLine: "આજે અમે અમારી એપનું પહેલું વર્ઝન બનાવીને લાઇવ ટેસ્ટ કર્યું.",
  },
  {
    code: "kn-IN",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    sarvamCode: "kn-IN",
    dictateCode: "kn-IN",
    v4Speaker: "chaitra_kn_conversation",
    fallbackFollowUp: "ನೀವು ಹೇಳಿದ್ದರಲ್ಲಿ ಅತ್ಯಂತ ಅಚ್ಚರಿಯ ಅಥವಾ ಕಷ್ಟದ ಭಾಗ ಯಾವುದು?",
    sampleLine: "ಇಂದು ನಾವು ನಮ್ಮ ಆ್ಯಪ್‌ನ ಮೊದಲ ಆವೃತ್ತಿಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಪರೀಕ್ಷಿಸಿದೆವು.",
  },
  {
    code: "ml-IN",
    name: "Malayalam",
    nativeName: "മലയാളം",
    sarvamCode: "ml-IN",
    dictateCode: "ml-IN",
    v4Speaker: "anagha_ml_companion",
    fallbackFollowUp: "നിങ്ങൾ പറഞ്ഞതിൽ ഏറ്റവും ആശ്ചര്യപ്പെടുത്തിയതോ ബുദ്ധിമുട്ടുള്ളതോ ആയ കാര്യം എന്തായിരുന്നു?",
    sampleLine: "ഇന്ന് ഞങ്ങൾ ഞങ്ങളുടെ ആപ്പിന്റെ ആദ്യ പതിപ്പ് വിജയകരമായി പരീക്ഷിച്ചു.",
  },
  {
    code: "mr-IN",
    name: "Marathi",
    nativeName: "मराठी",
    sarvamCode: "mr-IN",
    dictateCode: "mr-IN",
    v4Speaker: "ishita_mr_conversational",
    fallbackFollowUp: "तुम्ही जे सांगितले, त्यात सर्वात अनपेक्षित किंवा कठीण गोष्ट कोणती होती?",
    sampleLine: "आज आम्ही आमच्या अ‍ॅपची पहिली आवृत्ती तयार करून तपासली.",
  },
  {
    code: "pa-IN",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    sarvamCode: "pa-IN",
    dictateCode: "pa-IN",
    v4Speaker: "anand_pa_conversation",
    fallbackFollowUp: "ਤੁਸੀਂ ਜੋ ਦੱਸਿਆ, ਉਸ ਵਿੱਚ ਸਭ ਤੋਂ ਹੈਰਾਨ ਕਰਨ ਵਾਲੀ ਜਾਂ ਔਖੀ ਗੱਲ ਕਿਹੜੀ ਸੀ?",
    sampleLine: "ਅੱਜ ਅਸੀਂ ਆਪਣੀ ਐਪ ਦਾ ਪਹਿਲਾ ਵਰਜ਼ਨ ਬਣਾ ਕੇ ਲਾਈਵ ਟੈਸਟ ਕੀਤਾ।",
  },
  {
    code: "od-IN",
    name: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    sarvamCode: "od-IN",
    dictateCode: "or-IN",
    v4Speaker: "debasish_or_narration",
    fallbackFollowUp: "ଆପଣ ଯାହା କହିଲେ, ସେଥିରେ ସବୁଠାରୁ ଆଶ୍ଚର୍ଯ୍ୟଜନକ କିମ୍ବା କଠିନ କଥା କ’ଣ ଥିଲା?",
    sampleLine: "ଆଜି ଆମେ ଆମ ଆପ୍‌ର ପ୍ରଥମ ସଂସ୍କରଣ ତିଆରି କରି ପରୀକ୍ଷା କଲୁ।",
  },
] as const;

export const LANGUAGE_MAP: Record<AppLanguageCode, LanguageConfig> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((lang) => [lang.code, lang])
) as Record<AppLanguageCode, LanguageConfig>;

export function isSupportedLanguage(code: string): code is AppLanguageCode {
  return code in LANGUAGE_MAP;
}

export function normalizeIncomingLanguageCode(code?: string | null): AppLanguageCode {
  if (!code) return "en-IN";
  if (code === "or-IN") return "od-IN";
  if (isSupportedLanguage(code)) return code;
  return "en-IN";
}
