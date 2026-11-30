import type { EvalCase } from './understanding.cases';

/**
 * Held-out lines: written after the main set was used to find and fix misses, and never used
 * to change the app. Their score is reported as measured.
 */
export const HELD_OUT: EvalCase[] = [
  /* English */
  { lang: 'en', text: 'Sony TV no picture, sound is fine, changed the backlight strips, 3200 rupees', intent: 'job', machine: 'tv', fix: 'replace:backlight', amount: 3200 },
  { lang: 'en', text: 'the fridge is not cooling at all, what do I check first', intent: 'help', machine: 'fridge' },
  { lang: 'en', text: 'replaced the drain pump on the washing machine, eight hundred rupees', intent: 'job', machine: 'washing_machine', fix: 'replace:drain_pump', amount: 800 },
  { lang: 'en', text: 'sold a remote battery, 50 rupees', intent: 'sale', amount: 50 },
  { lang: 'en', text: 'AC is not cooling, I already cleaned the filter but no change', intent: 'help', machine: 'ac', checked: ['filter'] },
  { lang: 'en', text: 'microwave plate is not rotating, replaced the coupler, 150 rupees, send the bill to 91234 56789', intent: 'send', machine: 'microwave', fix: 'replace:coupler', amount: 150 },
  { lang: 'en', text: 'how many times have we fixed a fridge that is not cooling?', intent: 'past', machine: 'fridge' },
  { lang: 'en', text: 'geyser is giving a shock', intent: 'help', machine: 'geyser' },
  /* Hinglish */
  { lang: 'hinglish', text: 'Sony TV mein awaaz hai par picture nahi, backlight badli, battis sau', intent: 'job', machine: 'tv', fix: 'replace:backlight', amount: 3200 },
  { lang: 'hinglish', text: 'fridge bilkul thanda nahi kar raha, pehle kya dekhun', intent: 'help', machine: 'fridge' },
  { lang: 'hinglish', text: 'washing machine ka drain pump badla, aath sau rupaye', intent: 'job', machine: 'washing_machine', fix: 'replace:drain_pump', amount: 800 },
  { lang: 'hinglish', text: 'AC thanda nahi kar raha, filter saaf kar diya phir bhi wahi', intent: 'help', machine: 'ac', checked: ['filter'] },
  { lang: 'hinglish', text: 'microwave ki plate nahi ghoom rahi, coupler badla, dedh sau, bill 91234 56789 pe bhejo', intent: 'send', machine: 'microwave', fix: 'replace:coupler', amount: 150 },
  { lang: 'hinglish', text: 'kitni baar aaya hai fridge thanda nahi kar raha wala case?', intent: 'past', machine: 'fridge' },
  { lang: 'hinglish', text: 'geyser mein current aa raha hai', intent: 'help', machine: 'geyser' },
  { lang: 'hinglish', text: 'RO ka membrane badla, do hazaar rupaye', intent: 'job', machine: 'ro', fix: 'replace:membrane', amount: 2000 },
  /* Hindi */
  { lang: 'hi', text: 'टीवी में आवाज़ है पर पिक्चर नहीं, बैकलाइट बदली, बत्तीस सौ', intent: 'job', machine: 'tv', fix: 'replace:backlight', amount: 3200 },
  { lang: 'hi', text: 'फ्रिज बिल्कुल ठंडा नहीं कर रहा, पहले क्या देखूँ', intent: 'help', machine: 'fridge' },
  { lang: 'hi', text: 'वॉशिंग मशीन का ड्रेन पंप बदला, आठ सौ रुपये', intent: 'job', machine: 'washing_machine', fix: 'replace:drain_pump', amount: 800 },
  { lang: 'hi', text: 'एसी ठंडा नहीं कर रहा, फ़िल्टर साफ़ किया फिर भी वही', intent: 'help', machine: 'ac', checked: ['filter'] },
  { lang: 'hi', text: 'आरओ का मेम्ब्रेन बदला, दो हज़ार रुपये', intent: 'job', machine: 'ro', fix: 'replace:membrane', amount: 2000 },
  { lang: 'hi', text: 'गीज़र में करंट आ रहा है', intent: 'help', machine: 'geyser' },
  { lang: 'hi', text: 'माइक्रोवेव की प्लेट नहीं घूम रही, कपलर बदला, डेढ़ सौ, बिल 91234 56789 पर भेजो', intent: 'send', machine: 'microwave', fix: 'replace:coupler', amount: 150 },
  { lang: 'hi', text: 'कितनी बार आया है फ्रिज ठंडा नहीं कर रहा वाला केस?', intent: 'past', machine: 'fridge' },
  /* Gujarati */
  { lang: 'gu', text: 'ટીવી માં અવાજ છે પણ પિક્ચર નથી, બેકલાઇટ બદલી, 3200 રૂપિયા', intent: 'job', machine: 'tv', fix: 'replace:backlight', amount: 3200 },
  { lang: 'gu', text: 'ફ્રીજ બિલકુલ ઠંડુ નથી કરતું, પહેલા શું જોઉં', intent: 'help', machine: 'fridge' },
  { lang: 'gu', text: 'વોશિંગ મશીન નો ડ્રેન પંપ બદલ્યો, 800 રૂપિયા', intent: 'job', machine: 'washing_machine', fix: 'replace:drain_pump', amount: 800 },
  { lang: 'gu', text: 'AC ઠંડુ નથી કરતું, ફિલ્ટર સાફ કર્યું તોય એવું જ', intent: 'help', machine: 'ac', checked: ['filter'] },
  { lang: 'gu', text: 'RO નું મેમ્બ્રેન બદલ્યું, 2000 રૂપિયા', intent: 'job', machine: 'ro', fix: 'replace:membrane', amount: 2000 },
  { lang: 'gu', text: 'ગીઝર માં કરંટ આવે છે', intent: 'help', machine: 'geyser' },
  { lang: 'gu', text: 'માઇક્રોવેવ ની પ્લેટ ફરતી નથી, કપલર બદલ્યું, 150, બિલ 91234 56789 પર મોકલો', intent: 'send', machine: 'microwave', fix: 'replace:coupler', amount: 150 },
  { lang: 'gu', text: 'કેટલી વાર આવ્યું છે ફ્રીજ ઠંડુ નથી કરતું?', intent: 'past', machine: 'fridge' },
  /* Marathi */
  { lang: 'mr', text: 'टीव्हीला आवाज आहे पण चित्र नाही, बॅकलाइट बदलली, 3200 रुपये', intent: 'job', machine: 'tv', fix: 'replace:backlight', amount: 3200 },
  { lang: 'mr', text: 'फ्रीज अजिबात थंड होत नाही, आधी काय तपासू', intent: 'help', machine: 'fridge' },
  { lang: 'mr', text: 'वॉशिंग मशीनचा ड्रेन पंप बदलला, 800 रुपये', intent: 'job', machine: 'washing_machine', fix: 'replace:drain_pump', amount: 800 },
  { lang: 'mr', text: 'एसी थंड होत नाही, फिल्टर साफ केला तरीही तसेच', intent: 'help', machine: 'ac', checked: ['filter'] },
  { lang: 'mr', text: 'आरओचा मेम्ब्रेन बदलला, 2000 रुपये', intent: 'job', machine: 'ro', fix: 'replace:membrane', amount: 2000 },
  { lang: 'mr', text: 'गिझरमध्ये करंट येतो', intent: 'help', machine: 'geyser' },
  { lang: 'mr', text: 'मायक्रोवेव्हची प्लेट फिरत नाही, कपलर बदलला, 150, बिल 91234 56789 वर पाठवा', intent: 'send', machine: 'microwave', fix: 'replace:coupler', amount: 150 },
  { lang: 'mr', text: 'किती वेळा आले आहे फ्रीज थंड होत नाही?', intent: 'past', machine: 'fridge' },
  /* Kannada */
  { lang: 'kn', text: 'ಟಿವಿಯಲ್ಲಿ ಶಬ್ದ ಇದೆ ಆದರೆ ಚಿತ್ರ ಇಲ್ಲ, ಬ್ಯಾಕ್‌ಲೈಟ್ ಬದಲಾಯಿಸಿದೆ, 3200 ರೂಪಾಯಿ', intent: 'job', machine: 'tv', fix: 'replace:backlight', amount: 3200 },
  { lang: 'kn', text: 'ಫ್ರಿಜ್ ಸ್ವಲ್ಪವೂ ತಣ್ಣಗಾಗುತ್ತಿಲ್ಲ, ಮೊದಲು ಏನು ನೋಡಲಿ', intent: 'help', machine: 'fridge' },
  { lang: 'kn', text: 'ವಾಷಿಂಗ್ ಮೆಷಿನ್ ಡ್ರೈನ್ ಪಂಪ್ ಬದಲಾಯಿಸಿದೆ, 800 ರೂಪಾಯಿ', intent: 'job', machine: 'washing_machine', fix: 'replace:drain_pump', amount: 800 },
  { lang: 'kn', text: 'ಎಸಿ ತಣ್ಣಗಾಗುತ್ತಿಲ್ಲ, ಫಿಲ್ಟರ್ ಕ್ಲೀನ್ ಮಾಡಿದೆ ಆದರೂ ಹಾಗೆಯೇ', intent: 'help', machine: 'ac', checked: ['filter'] },
  { lang: 'kn', text: 'ಆರ್‌ಒ ಮೆಂಬ್ರೇನ್ ಬದಲಾಯಿಸಿದೆ, 2000 ರೂಪಾಯಿ', intent: 'job', machine: 'ro', fix: 'replace:membrane', amount: 2000 },
  { lang: 'kn', text: 'ಗೀಸರ್‌ನಲ್ಲಿ ಕರೆಂಟ್ ಬರುತ್ತಿದೆ', intent: 'help', machine: 'geyser' },
  { lang: 'kn', text: 'ಮೈಕ್ರೋವೇವ್ ಪ್ಲೇಟ್ ತಿರುಗುತ್ತಿಲ್ಲ, ಕಪ್ಲರ್ ಬದಲಾಯಿಸಿದೆ, 150, ಬಿಲ್ 91234 56789 ಗೆ ಕಳುಹಿಸಿ', intent: 'send', machine: 'microwave', fix: 'replace:coupler', amount: 150 },
  { lang: 'kn', text: 'ಎಷ್ಟು ಸಲ ಫ್ರಿಜ್ ತಣ್ಣಗಾಗದ ಕೇಸ್ ಬಂದಿದೆ?', intent: 'past', machine: 'fridge' },
];
