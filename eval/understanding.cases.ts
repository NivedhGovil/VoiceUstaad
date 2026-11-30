/**
 * The evaluation set for understanding what a technician said (after speech-to-text): 96 lines in
 * six languages, as people say them in a shop, each with what it must be understood as.
 *
 * `intent`: help (asking what to check), job (a finished repair to record), sale (a part sold),
 * send (a bill to a number), past (asking about past cases). `machine`, `fix` and `amount` are
 * checked only where given. Lines were written for this set; none is taken from a test.
 */
export interface EvalCase {
  lang: 'en' | 'hinglish' | 'hi' | 'gu' | 'mr' | 'kn';
  text: string;
  intent: 'help' | 'job' | 'sale' | 'send' | 'past';
  machine?: string;
  fix?: string;
  amount?: number;
  /** Parts the line says were already checked or tried. */
  checked?: string[];
}

export const CASES: EvalCase[] = [
  /* English */
  { lang: 'en', text: 'customer TV was broken, I replaced the LCD display, 5000 rupees', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'en', text: 'replaced the LCD display on the Samsung TV, five thousand rupees', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'en', text: 'TV display replaced, ₹5,000, send the receipt to 98765 43210', intent: 'send', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'en', text: 'sold an LCD display for a TV, 5000 rupees', intent: 'sale', machine: 'tv', fix: 'sell:display_panel', amount: 5000 },
  { lang: 'en', text: 'TV has a blank screen, what should I check', intent: 'help', machine: 'tv' },
  { lang: 'en', text: 'TV turns on but nothing appears on the screen', intent: 'help', machine: 'tv' },
  { lang: 'en', text: 'the television screen is blank', intent: 'help', machine: 'tv' },
  { lang: 'en', text: "the washing machine is making a strange noise, I checked the motor but that didn't solve it", intent: 'help', machine: 'washing_machine', checked: ['motor'] },
  { lang: 'en', text: 'LG microwave not heating, replaced the HV diode, 350 rupees', intent: 'job', machine: 'microwave', fix: 'replace:hv_diode', amount: 350 },
  { lang: 'en', text: 'microwave not heating, I replaced the magnetron but it is still not working, what should I do', intent: 'help', machine: 'microwave', checked: ['magnetron'] },
  { lang: 'en', text: 'have we seen this problem before? LG microwave not heating', intent: 'past', machine: 'microwave' },
  { lang: 'en', text: 'fridge not cooling, gas refilled, two thousand five hundred rupees', intent: 'job', machine: 'fridge', fix: 'refill:gas', amount: 2500 },
  { lang: 'en', text: 'AC not cooling, cleaned the filter, 500 rupees', intent: 'job', machine: 'ac', fix: 'clean:filter', amount: 500 },
  { lang: 'en', text: 'washing machine drum not spinning, changed the belt, 400', intent: 'job', machine: 'washing_machine', fix: 'replace:belt', amount: 400 },
  { lang: 'en', text: 'RO water is coming out salty', intent: 'help', machine: 'ro' },
  { lang: 'en', text: 'geyser water not heating', intent: 'help', machine: 'geyser' },
  /* Hinglish */
  { lang: 'hinglish', text: 'TV ka display badal diya, paanch hazaar rupaye', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'hinglish', text: 'TV ki LCD display replace kar di, paanch hazaar', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'hinglish', text: 'TV ka display badla 5000, bill 98765 43210 pe bhejo', intent: 'send', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'hinglish', text: 'LCD display becha 5000 rupaye', intent: 'sale', fix: 'sell:display_panel', amount: 5000 },
  { lang: 'hinglish', text: 'TV mein picture nahi aa rahi, kya check karun', intent: 'help', machine: 'tv' },
  { lang: 'hinglish', text: 'TV chalu hota hai par screen par kuch nahi aata', intent: 'help', machine: 'tv' },
  { lang: 'hinglish', text: 'LG microwave garam nahi ho raha, HV diode badla, 350 rupaye', intent: 'job', machine: 'microwave', fix: 'replace:hv_diode', amount: 350 },
  { lang: 'hinglish', text: 'microwave garam nahi ho raha, diode badal diya phir bhi nahi chala, ab kya karun', intent: 'help', machine: 'microwave', checked: ['hv_diode'] },
  { lang: 'hinglish', text: 'washing machine se awaaz aa rahi hai, motor dekh liya phir bhi wahi', intent: 'help', machine: 'washing_machine', checked: ['motor'] },
  { lang: 'hinglish', text: 'aisa pehle bhi aaya hai kya? LG microwave garam nahi ho raha', intent: 'past', machine: 'microwave' },
  { lang: 'hinglish', text: 'fridge thanda nahi kar raha, gas bhari, dhai hazaar', intent: 'job', machine: 'fridge', fix: 'refill:gas', amount: 2500 },
  { lang: 'hinglish', text: 'AC ka filter saaf kiya, paanch sau rupaye', intent: 'job', machine: 'ac', fix: 'clean:filter', amount: 500 },
  { lang: 'hinglish', text: 'washing machine ka belt badla, chaar sau', intent: 'job', machine: 'washing_machine', fix: 'replace:belt', amount: 400 },
  { lang: 'hinglish', text: 'RO ka paani khara aa raha hai', intent: 'help', machine: 'ro' },
  { lang: 'hinglish', text: 'geyser garam nahi kar raha', intent: 'help', machine: 'geyser' },
  { lang: 'hinglish', text: 'microwave mein sparking ho rahi hai', intent: 'help', machine: 'microwave' },
  /* Hindi (Devanagari) */
  { lang: 'hi', text: 'टीवी का डिस्प्ले बदल दिया, पाँच हज़ार रुपये', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'hi', text: 'टीवी की एलसीडी बदली, पांच हजार', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'hi', text: 'टीवी में पिक्चर नहीं आ रही, क्या चेक करूँ', intent: 'help', machine: 'tv' },
  { lang: 'hi', text: 'माइक्रोवेव गरम नहीं हो रहा, एचवी डायोड बदला, साढ़े तीन सौ रुपये', intent: 'job', machine: 'microwave', fix: 'replace:hv_diode', amount: 350 },
  { lang: 'hi', text: 'माइक्रोवेव गरम नहीं हो रहा, डायोड बदला फिर भी नहीं चला, अब क्या करूँ', intent: 'help', machine: 'microwave', checked: ['hv_diode'] },
  { lang: 'hi', text: 'फ्रिज ठंडा नहीं कर रहा, गैस भरी, ढाई हज़ार', intent: 'job', machine: 'fridge', fix: 'refill:gas', amount: 2500 },
  { lang: 'hi', text: 'वॉशिंग मशीन से आवाज़ आ रही है', intent: 'help', machine: 'washing_machine' },
  { lang: 'hi', text: 'एसी ठंडा नहीं कर रहा', intent: 'help', machine: 'ac' },
  { lang: 'hi', text: 'आरओ का पानी खारा आ रहा है', intent: 'help', machine: 'ro' },
  { lang: 'hi', text: 'एलसीडी डिस्प्ले बेचा, पाँच हज़ार', intent: 'sale', fix: 'sell:display_panel', amount: 5000 },
  { lang: 'hi', text: 'पहले भी ऐसा आया है क्या? माइक्रोवेव गरम नहीं हो रहा', intent: 'past', machine: 'microwave' },
  { lang: 'hi', text: 'गीज़र गरम नहीं कर रहा', intent: 'help', machine: 'geyser' },
  { lang: 'hi', text: 'टीवी का डिस्प्ले बदला, 5000, बिल 98765 43210 पर भेजो', intent: 'send', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'hi', text: 'वॉशिंग मशीन का बेल्ट बदला, चार सौ रुपये', intent: 'job', machine: 'washing_machine', fix: 'replace:belt', amount: 400 },
  { lang: 'hi', text: 'माइक्रोवेव में स्पार्किंग हो रही है', intent: 'help', machine: 'microwave' },
  { lang: 'hi', text: 'टीवी चालू होता है पर स्क्रीन पर कुछ नहीं आता', intent: 'help', machine: 'tv' },
  /* Gujarati */
  { lang: 'gu', text: 'ટીવી નું ડિસ્પ્લે બદલ્યું, પાંચ હજાર રૂપિયા', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'gu', text: 'ટીવી માં પિક્ચર નથી આવતું', intent: 'help', machine: 'tv' },
  { lang: 'gu', text: 'માઇક્રોવેવ ગરમ નથી થતું, HV ડાયોડ બદલ્યો, 350 રૂપિયા', intent: 'job', machine: 'microwave', fix: 'replace:hv_diode', amount: 350 },
  { lang: 'gu', text: 'ફ્રીજ ઠંડુ નથી કરતું', intent: 'help', machine: 'fridge' },
  { lang: 'gu', text: 'વોશિંગ મશીન માંથી અવાજ આવે છે', intent: 'help', machine: 'washing_machine' },
  { lang: 'gu', text: 'ACનું ફિલ્ટર સાફ કર્યું, 500 રૂપિયા', intent: 'job', machine: 'ac', fix: 'clean:filter', amount: 500 },
  { lang: 'gu', text: 'LCD ડિસ્પ્લે વેચ્યું, 5000 રૂપિયા', intent: 'sale', fix: 'sell:display_panel', amount: 5000 },
  { lang: 'gu', text: 'માઇક્રોવેવ માં સ્પાર્કિંગ થાય છે', intent: 'help', machine: 'microwave' },
  { lang: 'gu', text: 'ટીવી નું ડિસ્પ્લે બદલ્યું 5000, બિલ 98765 43210 પર મોકલો', intent: 'send', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'gu', text: 'RO નું પાણી ખારું આવે છે', intent: 'help', machine: 'ro' },
  { lang: 'gu', text: 'માઇક્રોવેવ ગરમ નથી થતું, ડાયોડ બદલ્યો તોય ચાલ્યું નહીં, હવે શું કરું', intent: 'help', machine: 'microwave', checked: ['hv_diode'] },
  { lang: 'gu', text: 'ગીઝર ગરમ નથી કરતું', intent: 'help', machine: 'geyser' },
  { lang: 'gu', text: 'વોશિંગ મશીન નો બેલ્ટ બદલ્યો, 400 રૂપિયા', intent: 'job', machine: 'washing_machine', fix: 'replace:belt', amount: 400 },
  { lang: 'gu', text: 'AC ઠંડુ નથી કરતું', intent: 'help', machine: 'ac' },
  { lang: 'gu', text: 'ફ્રીજ માં ગેસ ભર્યો, 2500 રૂપિયા', intent: 'job', machine: 'fridge', fix: 'refill:gas', amount: 2500 },
  { lang: 'gu', text: 'આ પહેલાં પણ આવ્યું છે? માઇક્રોવેવ ગરમ નથી થતું', intent: 'past', machine: 'microwave' },
  /* Marathi */
  { lang: 'mr', text: 'टीव्हीचा डिस्प्ले बदलला, पाच हजार रुपये', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'mr', text: 'टीव्हीवर चित्र येत नाही', intent: 'help', machine: 'tv' },
  { lang: 'mr', text: 'मायक्रोवेव्ह गरम होत नाही, HV डायोड बदलला, 350 रुपये', intent: 'job', machine: 'microwave', fix: 'replace:hv_diode', amount: 350 },
  { lang: 'mr', text: 'फ्रीज थंड होत नाही', intent: 'help', machine: 'fridge' },
  { lang: 'mr', text: 'वॉशिंग मशीनमधून आवाज येतो', intent: 'help', machine: 'washing_machine' },
  { lang: 'mr', text: 'एसीचा फिल्टर साफ केला, 500 रुपये', intent: 'job', machine: 'ac', fix: 'clean:filter', amount: 500 },
  { lang: 'mr', text: 'LCD डिस्प्ले विकला, 5000 रुपये', intent: 'sale', fix: 'sell:display_panel', amount: 5000 },
  { lang: 'mr', text: 'मायक्रोवेव्हमध्ये स्पार्किंग होते', intent: 'help', machine: 'microwave' },
  { lang: 'mr', text: 'टीव्हीचा डिस्प्ले बदलला 5000, बिल 98765 43210 वर पाठवा', intent: 'send', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'mr', text: 'आरओचे पाणी खारट येते', intent: 'help', machine: 'ro' },
  { lang: 'mr', text: 'मायक्रोवेव्ह गरम होत नाही, डायोड बदलला तरीही चालत नाही, आता काय करू', intent: 'help', machine: 'microwave', checked: ['hv_diode'] },
  { lang: 'mr', text: 'गिझर गरम होत नाही', intent: 'help', machine: 'geyser' },
  { lang: 'mr', text: 'वॉशिंग मशीनचा बेल्ट बदलला, 400 रुपये', intent: 'job', machine: 'washing_machine', fix: 'replace:belt', amount: 400 },
  { lang: 'mr', text: 'एसी थंड होत नाही', intent: 'help', machine: 'ac' },
  { lang: 'mr', text: 'फ्रीजमध्ये गॅस भरला, 2500 रुपये', intent: 'job', machine: 'fridge', fix: 'refill:gas', amount: 2500 },
  { lang: 'mr', text: 'यापूर्वी असे आले आहे का? मायक्रोवेव्ह गरम होत नाही', intent: 'past', machine: 'microwave' },
  /* Kannada */
  { lang: 'kn', text: 'ಟಿವಿ ಡಿಸ್ಪ್ಲೇ ಬದಲಾಯಿಸಿದೆ, ಐದು ಸಾವಿರ ರೂಪಾಯಿ', intent: 'job', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'kn', text: 'ಟಿವಿಯಲ್ಲಿ ಚಿತ್ರ ಬರುತ್ತಿಲ್ಲ', intent: 'help', machine: 'tv' },
  { lang: 'kn', text: 'ಮೈಕ್ರೋವೇವ್ ಬಿಸಿಯಾಗುತ್ತಿಲ್ಲ, HV ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ, 350 ರೂಪಾಯಿ', intent: 'job', machine: 'microwave', fix: 'replace:hv_diode', amount: 350 },
  { lang: 'kn', text: 'ಫ್ರಿಜ್ ತಣ್ಣಗಾಗುತ್ತಿಲ್ಲ', intent: 'help', machine: 'fridge' },
  { lang: 'kn', text: 'ವಾಷಿಂಗ್ ಮೆಷಿನ್ ಶಬ್ದ ಮಾಡುತ್ತಿದೆ', intent: 'help', machine: 'washing_machine' },
  { lang: 'kn', text: 'ಎಸಿ ಫಿಲ್ಟರ್ ಕ್ಲೀನ್ ಮಾಡಿದೆ, 500 ರೂಪಾಯಿ', intent: 'job', machine: 'ac', fix: 'clean:filter', amount: 500 },
  { lang: 'kn', text: 'LCD ಡಿಸ್ಪ್ಲೇ ಮಾರಿದೆ, 5000 ರೂಪಾಯಿ', intent: 'sale', fix: 'sell:display_panel', amount: 5000 },
  { lang: 'kn', text: 'ಮೈಕ್ರೋವೇವ್‌ನಲ್ಲಿ ಸ್ಪಾರ್ಕಿಂಗ್ ಆಗುತ್ತಿದೆ', intent: 'help', machine: 'microwave' },
  { lang: 'kn', text: 'ಟಿವಿ ಡಿಸ್ಪ್ಲೇ ಬದಲಾಯಿಸಿದೆ 5000, ಬಿಲ್ 98765 43210 ಗೆ ಕಳುಹಿಸಿ', intent: 'send', machine: 'tv', fix: 'replace:display_panel', amount: 5000 },
  { lang: 'kn', text: 'ಆರ್‌ಒ ನೀರು ಉಪ್ಪಾಗಿ ಬರುತ್ತಿದೆ', intent: 'help', machine: 'ro' },
  { lang: 'kn', text: 'ಮೈಕ್ರೋವೇವ್ ಬಿಸಿಯಾಗುತ್ತಿಲ್ಲ, ಡಯೋಡ್ ಬದಲಾಯಿಸಿದೆ ಆದರೂ ಆಗುತ್ತಿಲ್ಲ, ಈಗ ಏನು ಮಾಡಲಿ', intent: 'help', machine: 'microwave', checked: ['hv_diode'] },
  { lang: 'kn', text: 'ಗೀಸರ್ ಬಿಸಿ ಮಾಡುತ್ತಿಲ್ಲ', intent: 'help', machine: 'geyser' },
  { lang: 'kn', text: 'ವಾಷಿಂಗ್ ಮೆಷಿನ್ ಬೆಲ್ಟ್ ಬದಲಾಯಿಸಿದೆ, 400 ರೂಪಾಯಿ', intent: 'job', machine: 'washing_machine', fix: 'replace:belt', amount: 400 },
  { lang: 'kn', text: 'ಎಸಿ ತಣ್ಣಗಾಗುತ್ತಿಲ್ಲ', intent: 'help', machine: 'ac' },
  { lang: 'kn', text: 'ಫ್ರಿಜ್‌ಗೆ ಗ್ಯಾಸ್ ತುಂಬಿಸಿದೆ, 2500 ರೂಪಾಯಿ', intent: 'job', machine: 'fridge', fix: 'refill:gas', amount: 2500 },
  { lang: 'kn', text: 'ಹಿಂದೆ ಎಂದಾದರೂ ಹೀಗೆ ಬಂದಿದೆಯೇ? ಮೈಕ್ರೋವೇವ್ ಬಿಸಿಯಾಗುತ್ತಿಲ್ಲ', intent: 'past', machine: 'microwave' },
];
