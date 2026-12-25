import type { AppLanguageCode } from "./languages";

export interface SampleStory {
  id: string;
  label: string;
  badge: string;
  languageCode: AppLanguageCode;
  vocabulary: string[];
  rawTranscript: string;
  cleanedText: string;
  followUpHint: string;
}

/**
 * Invented sample stories (zero real personal data) so judges and users without
 * a microphone can test the full live Sarvam API pipeline in under 30 seconds.
 */
export const SAMPLE_STORIES: readonly SampleStory[] = [
  {
    id: "hinglish-builder",
    label: "Hinglish Builder Update",
    badge: "Hinglish · Tech",
    languageCode: "hi-IN",
    vocabulary: ["BolPost", "Sarvam Prism", "Odia", "or-IN", "od-IN"],
    rawTranscript:
      "Um, aaj humne BolPost ka pehla version test kiya. Pehle hi run mein 5 Sarvam APIs chal gaye, lekin ek funny bug mila — Odia ka code Dictate mein or-IN hai aur Bulbul TTS mein od-IN. Chhota fix tha par isne poora 11-language pipeline bachaa liya.",
    cleanedText:
      "आज हमने BolPost का पहला वर्ज़न टेस्ट किया। पहले ही रन में 5 Sarvam APIs चल गए, लेकिन एक मज़ेदार बग मिला — Odia का कोड Dictate में or-IN है और Bulbul TTS में od-IN। छोटा फिक्स था पर इसने पूरा 11-language पाइपलाइन बचा लिया।",
    followUpHint: "Sample voice note (invented demo scenario)",
  },
  {
    id: "tamil-maker",
    label: "Tamil Student Maker",
    badge: "தமிழ் · Campus",
    languageCode: "ta-IN",
    vocabulary: ["Chennai", "CNC", "Raspberry Pi"],
    rawTranscript:
      "இன்னைக்கு காலேஜ் லேப்ல எங்க பழைய Raspberry Pi போர்டை மறுபடியும் ஓட வெச்சோம். மூணு மணி நேரம் wiring சரி பண்ணிட்டு பார்த்தா, வெறும் power cable தான் loose-ஆ இருந்தது. ஆனா முதல் தடவை sensor data screen-ல வந்தப்போ செம சந்தோஷம்.",
    cleanedText:
      "இன்னைக்கு காலேஜ் லேப்ல எங்க பழைய Raspberry Pi போர்டை மறுபடியும் ஓட வெச்சோம். மூணு மணி நேரம் wiring சரி பண்ணிட்டு பார்த்தா, வெறும் power cable தான் loose-ஆ இருந்தது. ஆனா முதல் தடவை sensor data screen-ல வந்தப்போ செம சந்தோஷம்.",
    followUpHint: "Sample voice note (invented demo scenario)",
  },
  {
    id: "english-founder",
    label: "English Indie Update",
    badge: "English · Product",
    languageCode: "en-IN",
    vocabulary: ["Indore", "KiranCraft", "WhatsApp"],
    rawTranscript:
      "Um, we spent the morning talking to four handloom weavers outside Indore for KiranCraft. None of them wanted another dashboard — they just wanted to send one voice note on WhatsApp when a batch is ready. So we deleted three screens before lunch.",
    cleanedText:
      "We spent the morning talking to four handloom weavers outside Indore for KiranCraft. None of them wanted another dashboard — they just wanted to send one voice note on WhatsApp when a batch is ready. So we deleted three screens before lunch.",
    followUpHint: "Sample voice note (invented demo scenario)",
  },
];
