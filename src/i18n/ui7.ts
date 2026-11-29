/**
 * Interface text added after the translation tables were made, written in all
 * six languages at once: Hinglish, Hindi, English, Gujarati, Marathi, Kannada.
 * Merged into `ui.ts`.
 */
import { LP } from './landing';

type Six = readonly [string, string, string, string, string, string];

export const S7 = {
  ...LP,
  'lang.gu': ['ગુજરાતી', 'ગુજરાતી', 'ગુજરાતી', 'ગુજરાતી', 'ગુજરાતી', 'ગુજરાતી'],
  'lang.mr': ['मराठी', 'मराठी', 'मराठी', 'मराठी', 'मराठी', 'मराठी'],
  'lang.kn': ['ಕನ್ನಡ', 'ಕನ್ನಡ', 'ಕನ್ನಡ', 'ಕನ್ನಡ', 'ಕನ್ನಡ', 'ಕನ್ನಡ'],
  'send.to': ['{name} ko', '{name} को', 'To {name}', '{name} ને', '{name} यांना', '{name} ಅವರಿಗೆ'],
  'send.st.confirm': ['Aapke yes ka intezaar', 'आपके हाँ का इंतज़ार', 'Waiting for your yes', 'તમારા હા ની રાહ', 'तुमच्या होकाराची वाट', 'ನಿಮ್ಮ ಹೌದು ಗಾಗಿ ಕಾಯುತ್ತಿದೆ'],
  'send.st.sending': ['WhatsApp par bhej rahe hain', 'WhatsApp पर भेज रहे हैं', 'Sending on WhatsApp', 'WhatsApp પર મોકલી રહ્યા છીએ', 'WhatsApp वर पाठवत आहे', 'WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ'],
  'send.st.sent': ['WhatsApp ne accept kiya', 'WhatsApp ने स्वीकार किया', 'Accepted by WhatsApp', 'WhatsApp એ સ્વીકાર્યું', 'WhatsApp ने स्वीकारले', 'WhatsApp ಸ್ವೀಕರಿಸಿದೆ'],
  'send.st.failed': ['Nahi bheja gaya', 'नहीं भेजा गया', 'Not sent', 'મોકલાયું નથી', 'पाठवले नाही', 'ಕಳುಹಿಸಿಲ್ಲ'],
  'send.st.not_set_up': ['Nahi bheja: WhatsApp set nahi', 'नहीं भेजा: WhatsApp सेट नहीं', 'Not sent: WhatsApp not set up', 'મોકલ્યું નથી: WhatsApp સેટ નથી', 'पाठवले नाही: WhatsApp सेट नाही', 'ಕಳುಹಿಸಿಲ್ಲ: WhatsApp ಸೆಟ್ ಆಗಿಲ್ಲ'],
  'send.st.no_phone': ['Nahi bheja: phone number nahi', 'नहीं भेजा: फ़ोन नंबर नहीं', 'Not sent: no phone number', 'મોકલ્યું નથી: ફોન નંબર નથી', 'पाठवले नाही: फोन नंबर नाही', 'ಕಳುಹಿಸಿಲ್ಲ: ಫೋನ್ ಸಂಖ್ಯೆ ಇಲ್ಲ'],
  'send.preview': ['Jo bheja jayega', 'जो भेजा जाएगा', 'What is sent', 'જે મોકલાશે', 'जे पाठवले जाईल', 'ಕಳುಹಿಸುವುದು'],
  'send.share': ['WhatsApp kholo, khud bhejo', 'WhatsApp खोलें, ख़ुद भेजें', 'Open WhatsApp and send it yourself', 'WhatsApp ખોલો, જાતે મોકલો', 'WhatsApp उघडा, स्वतः पाठवा', 'WhatsApp ತೆರೆಯಿರಿ, ನೀವೇ ಕಳುಹಿಸಿ'],
  'send.share.note': [
    'Ye link aapke phone ka WhatsApp kholta hai, message bhara hua. Bhejna aapke haath mein hai; app ne kuch nahi bheja.',
    'यह लिंक आपके फ़ोन का WhatsApp खोलता है, मैसेज भरा हुआ। भेजना आपके हाथ में है; ऐप ने कुछ नहीं भेजा।',
    'This link opens WhatsApp on your phone with the message filled in. You send it; the app has sent nothing.',
    'આ લિંક તમારા ફોનનું WhatsApp ખોલે છે, મેસેજ ભરેલો. મોકલવાનું તમારા હાથમાં છે; એપે કંઈ મોકલ્યું નથી.',
    'ही लिंक तुमच्या फोनवर WhatsApp उघडते, संदेश भरलेला. पाठवणे तुमच्या हातात आहे; अ‍ॅपने काहीही पाठवले नाही.',
    'ಈ ಲಿಂಕ್ ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ WhatsApp ತೆರೆಯುತ್ತದೆ, ಸಂದೇಶ ತುಂಬಿರುತ್ತದೆ. ಕಳುಹಿಸುವುದು ನಿಮ್ಮ ಕೈಯಲ್ಲಿ; ಆ್ಯಪ್ ಏನೂ ಕಳುಹಿಸಿಲ್ಲ.',
  ],
  'send.receipt': ['+ receipt (document)', '+ रसीद (डॉक्यूमेंट)', '+ receipt (document)', '+ રસીદ (ડોક્યુમેન્ટ)', '+ पावती (दस्तऐवज)', '+ ರಸೀದಿ (ದಾಖಲೆ)'],
  'web.off.notSetUp': [
    'Internet search is app mein set nahi hai, isliye internet par nahi dhoondha. Ustaad ko bhejna sabse sahi rasta hai.',
    'इंटरनेट खोज इस ऐप में सेट नहीं है, इसलिए इंटरनेट पर नहीं ढूँढा। उस्ताद को भेजना सबसे सही रास्ता है।',
    'Internet search is not set up on this app, so the web was not searched. Sending it to the Ustaad is the way forward.',
    'ઇન્ટરનેટ સર્ચ આ એપમાં સેટ નથી, એટલે ઇન્ટરનેટ પર શોધ્યું નથી. ઉસ્તાદને મોકલવું એ સાચો રસ્તો છે.',
    'इंटरनेट शोध या अ‍ॅपमध्ये सेट नाही, म्हणून इंटरनेटवर शोधले नाही. उस्तादांना पाठवणे हाच योग्य मार्ग आहे.',
    'ಇಂಟರ್ನೆಟ್ ಹುಡುಕಾಟ ಈ ಆ್ಯಪ್‌ನಲ್ಲಿ ಸೆಟ್ ಆಗಿಲ್ಲ, ಆದ್ದರಿಂದ ಇಂಟರ್ನೆಟ್‌ನಲ್ಲಿ ಹುಡುಕಿಲ್ಲ. ಉಸ್ತಾದ್‌ಗೆ ಕಳುಹಿಸುವುದೇ ಸರಿಯಾದ ದಾರಿ.',
  ],
  'web.off.offline': [
    'Phone internet se juda nahi hai, isliye internet par nahi dhoondha. Ustaad ko bhejo.',
    'फ़ोन इंटरनेट से जुड़ा नहीं है, इसलिए इंटरनेट पर नहीं ढूँढा। उस्ताद को भेजें।',
    'This phone is offline, so the web was not searched. Send it to the Ustaad instead.',
    'ફોન ઇન્ટરનેટ સાથે જોડાયેલો નથી, એટલે ઇન્ટરનેટ પર શોધ્યું નથી. ઉસ્તાદને મોકલો.',
    'फोन इंटरनेटशी जोडलेला नाही, म्हणून इंटरनेटवर शोधले नाही. उस्तादांना पाठवा.',
    'ಫೋನ್ ಇಂಟರ್ನೆಟ್‌ಗೆ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ, ಆದ್ದರಿಂದ ಇಂಟರ್ನೆಟ್‌ನಲ್ಲಿ ಹುಡುಕಿಲ್ಲ. ಉಸ್ತಾದ್‌ಗೆ ಕಳುಹಿಸಿ.',
  ],
  'banner.noVoice': [
    'Is phone mein {lang} bolne wali awaaz nahi hai, isliye jawab sirf likha dikhega. Phone ki Settings mein {lang} text-to-speech daalo.',
    'इस फ़ोन में {lang} बोलने वाली आवाज़ नहीं है, इसलिए जवाब सिर्फ़ लिखा दिखेगा। फ़ोन की सेटिंग्स में {lang} टेक्स्ट-टू-स्पीच जोड़ें।',
    'This phone has no {lang} voice, so replies are shown as text only. Add {lang} text-to-speech in the phone settings.',
    'આ ફોનમાં {lang} બોલતો અવાજ નથી, એટલે જવાબ ફક્ત લખેલો દેખાશે. ફોનના સેટિંગ્સમાં {lang} ટેક્સ્ટ-ટુ-સ્પીચ ઉમેરો.',
    'या फोनमध्ये {lang} आवाज नाही, म्हणून उत्तर फक्त लिहिलेले दिसेल. फोनच्या सेटिंग्जमध्ये {lang} टेक्स्ट-टू-स्पीच जोडा.',
    'ಈ ಫೋನ್‌ನಲ್ಲಿ {lang} ಧ್ವನಿ ಇಲ್ಲ, ಆದ್ದರಿಂದ ಉತ್ತರ ಬರಹದಲ್ಲಿ ಮಾತ್ರ ಕಾಣುತ್ತದೆ. ಫೋನ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ {lang} ಟೆಕ್ಸ್ಟ್-ಟು-ಸ್ಪೀಚ್ ಸೇರಿಸಿ.',
  ],
} as const satisfies Record<string, Six>;
