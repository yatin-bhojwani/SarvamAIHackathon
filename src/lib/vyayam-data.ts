import type { AppLanguageCode } from "./languages";
import type { WorkoutMove } from "./types";

/**
 * Custom Indian food & fitness vocabulary passed to Sarvam Dictate / Saaras v4
 * so regional dishes and traditional Indian exercises are never misspelled.
 */
export const INDIAN_FITNESS_VOCABULARY: string[] = [
  "VyayamShala",
  "Dand",
  "Baithak",
  "Surya Namaskar",
  "Pranayama",
  "Akhada",
  "Roti",
  "Chapati",
  "Dal",
  "Rajma",
  "Chole",
  "Paneer Bhurji",
  "Sattu",
  "Poha",
  "Upma",
  "Idli",
  "Sambar",
  "Dosa",
  "Curd",
  "Dahi",
  "Chana",
  "Moong Dal Chilla",
  "Besan Chilla",
  "Soya Chunks",
  "Khichdi",
  "Paratha",
  "Bhurji",
  "Sprouts",
  "Pani",
  "Katori",
];

export interface MealPreset {
  id: string;
  title: string;
  subtitle: string;
  region: string;
  languageCode: AppLanguageCode;
  spokenText: string;
  accentHex: string;
}

export const SAMPLE_MEAL_PRESETS: readonly MealPreset[] = [
  {
    id: "hostel-thali",
    title: "Hostel Mess Thali",
    subtitle: "3 roti, rajma, jeera rice, 2 boiled eggs",
    region: "North · Hinglish",
    languageCode: "hi-IN",
    spokenText:
      "आज हॉस्टल मेस में मैंने 3 रोटी, एक कटोरी राजमा, थोड़ा चावल और 2 उबले अंडे खाए। शाम को जिम जाना है, प्रोटीन ठीक है क्या?",
    accentHex: "#C83E2B",
  },
  {
    id: "south-tiffin",
    title: "South Indian Tiffin",
    subtitle: "3 idli, sambar, coconut chutney, filter coffee",
    region: "South · தமிழ்",
    languageCode: "ta-IN",
    spokenText:
      "இன்னைக்கு காலைல மூணு இட்லி, ஒரு கப் சாம்பார், தேங்காய் சட்னி அப்புறம் ஒரு ஃபில்டர் காபி குடிச்சேன். இதுல புரோட்டீன் போதுமா?",
    accentHex: "#157A54",
  },
  {
    id: "chai-samosa",
    title: "Evening Chai & Samosa",
    subtitle: "2 samosas, masala chai, 4 Parle-G biscuits",
    region: "Campus · English",
    languageCode: "en-IN",
    spokenText:
      "I just had two samosas, one cutting masala chai, and four biscuits at the college canteen before evening study.",
    accentHex: "#E88D14",
  },
];

export interface WorkoutPreset {
  id: string;
  title: string;
  sanskrit: string;
  minutes: number;
  subtitle: string;
  prompt: string;
  languageCode: AppLanguageCode;
}

export const WORKOUT_PRESETS: readonly WorkoutPreset[] = [
  {
    id: "dand-baithak",
    title: "Akhada Dand-Baithak",
    sanskrit: "दंड-बैठक",
    minutes: 6,
    subtitle: "Classical Indian strength circuit — zero equipment",
    prompt: "I have 6 minutes and good energy. Give me a classic Indian Dand-Baithak strength session.",
    languageCode: "hi-IN",
  },
  {
    id: "surya-flow",
    title: "Pratah Surya Namaskar",
    sanskrit: "सूर्य नमस्कार",
    minutes: 5,
    subtitle: "Full-body morning mobility & breath rhythm",
    prompt: "Give me a 5 minute energizing Surya Namaskar and mobility flow for morning stiffness.",
    languageCode: "en-IN",
  },
  {
    id: "knee-safe",
    title: "Low-Impact Knee-Safe",
    sanskrit: "सौम्य व्यायाम",
    minutes: 5,
    subtitle: "Test Prism safety guard — knee pain adapted!",
    prompt: "मेरा दाहिना घुटना थोड़ा दर्द कर रहा है, सिर्फ 5 मिनट का आसान और सुरक्षित व्यायाम बताओ बिना कूदने या स्क्वाट के।",
    languageCode: "hi-IN",
  },
];

export const FALLBACK_MOVES_CLASSICAL: WorkoutMove[] = [
  {
    id: "m1",
    name: "Shoulder & Spine Awakening",
    sanskritName: "ताड़ासन संचलन",
    durationSec: 30,
    repsHint: "Slow deep breaths",
    cue: "Stand tall, interlock fingers overhead, stretch up on your toes and breathe deeply.",
    motion: "surya",
    lowImpactSafe: true,
  },
  {
    id: "m2",
    name: "Classical Baithak (Indian Squats)",
    sanskritName: "बैठक",
    durationSec: 40,
    repsHint: "12–15 steady reps",
    cue: "Feet shoulder-width apart, drop hips smoothly while swinging arms forward, rise strong.",
    motion: "baithak",
    lowImpactSafe: false,
  },
  {
    id: "m3",
    name: "Sadharan Dand (Hindu Push-ups)",
    sanskritName: "साधारण दंड",
    durationSec: 40,
    repsHint: "8–12 controlled reps",
    cue: "Start in downward mountain, swoop chest low through your hands, rise into cobra, and return.",
    motion: "dand",
    lowImpactSafe: true,
  },
  {
    id: "m4",
    name: "Kumbhakasana (Steadfast Plank)",
    sanskritName: "कुम्भकासन",
    durationSec: 35,
    repsHint: "Hold steady",
    cue: "Keep shoulders over wrists, core braced, gaze calm and steady ahead.",
    motion: "plank",
    lowImpactSafe: true,
  },
  {
    id: "m5",
    name: "Anulom Cool-Down Stretch",
    sanskritName: "विश्राम एवं श्वास",
    durationSec: 30,
    repsHint: "5 deep cycles",
    cue: "Roll shoulders back, inhale slowly for 4 counts, exhale for 6 counts to settle your heart rate.",
    motion: "stretch",
    lowImpactSafe: true,
  },
];

export const FALLBACK_MOVES_GENTLE: WorkoutMove[] = [
  {
    id: "g1",
    name: "Seated Neck & Shoulder Circles",
    sanskritName: "ग्रीवा एवं स्कंध चालन",
    durationSec: 35,
    repsHint: "Slow, pain-free circles",
    cue: "Sit or stand comfortably, drop shoulders away from ears, and trace gentle slow circles.",
    motion: "stretch",
    lowImpactSafe: true,
  },
  {
    id: "g2",
    name: "Wall Push-ups (Zero Knee Load)",
    sanskritName: "भित्ति दंड",
    durationSec: 40,
    repsHint: "10–12 smooth reps",
    cue: "Place palms on a wall at chest height, bend elbows with control, and press back without strain.",
    motion: "dand",
    lowImpactSafe: true,
  },
  {
    id: "g3",
    name: "Standing Core & Reach Flow",
    sanskritName: "त्रियक ताड़ासन",
    durationSec: 40,
    repsHint: "8 slow reaches each side",
    cue: "Reach one arm overhead and lengthen your side gently while keeping both feet grounded.",
    motion: "surya",
    lowImpactSafe: true,
  },
  {
    id: "g4",
    name: "Seated Breath & Spine Reset",
    sanskritName: "प्राणायाम विश्राम",
    durationSec: 35,
    repsHint: "Deep belly breaths",
    cue: "Inhale through your nose for 4 seconds, exhale calmly for 6 seconds. Stop immediately if any pain increases.",
    motion: "stretch",
    lowImpactSafe: true,
  },
];
