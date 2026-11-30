import type { Tpl } from '../i18n/messages';

/**
 * Talking like a person, not only like a form.
 *
 * Lines that name no machine, fault, repair or amount are often just
 * conversation: a greeting, thanks, "what can you do", "who are you", "ab
 * kya karun", or plain frustration. Each gets a short, friendly answer in the
 * person's language that says what to do next, instead of "I could not tell
 * the machine or the fault". Nothing here saves anything, and no repair
 * advice is made up: the replies only explain how to get one.
 */

export type ChatIntent = 'greet' | 'howAreYou' | 'thanks' | 'help' | 'who' | 'bye' | 'frustrated' | 'whatNow';

const PATTERNS: Array<[ChatIntent, RegExp]> = [
  ['howAreYou', /\b(kaise ho|kaise hain|kaisa hai|kaisi ho|how are you|how r u|kasa aahes|kase aahat|kem cho|majama)\b|कैसे हो|कैसे हैं|કેમ છો|મજામાં|कसा आहेस|कसे आहात|ಹೇಗಿದ್ದೀರ/i],
  ['thanks', /\b(thanks|thank you|thank u|thanku|thnx|thx|shukriya|dhanyavaad|dhanyawad|dhanyavad|dhanyavaad ji|aabhar|abhar)\b|धन्यवाद|शुक्रिया|थँक्स|આભાર|ધન્યવાદ|ಧನ್ಯವಾದ/i],
  ['help', /\b(help|madad|kya kar sakte|kya karte ho|kya karta hai|kaise use|kaise chalau|kaise chalaun|what can you do|how do i use|how to use|samjhao kaise)\b|मदद|क्या कर सकते|कैसे इस्तेमाल|મદદ|શું કરી શકો|मदत|काय करू शकता|ಸಹಾಯ|ಏನು ಮಾಡಬಲ್ಲಿರಿ/i],
  ['who', /\b(kaun ho|kon ho|who are you|tum kaun|aap kaun|tu kaun|what are you)\b|कौन हो|तुम कौन|आप कौन|તમે કોણ|तुम्ही कोण|ನೀವು ಯಾರು/i],
  ['whatNow', /\b(ab kya karu|ab kya karun|ab kya karoon|aage kya|next kya|phir kya karu|phir kya karun|what now|what next|ab kya)\b|अब क्या करूँ|अब क्या करूं|आगे क्या|હવે શું કરું|आता काय करू|ಈಗ ಏನು ಮಾಡಲಿ/i],
  ['frustrated', /\b(bekar|bakwas|faltu|useless|kuch samajh nahi|samajh nahi aa raha|samjha nahi|pagal|kaam ka nahi)\b|बेकार|बकवास|फालतू|કંઈ સમજાતું નથી|ನಿಷ್ಪ್ರಯೋಜಕ/i],
  ['bye', /\b(bye|byee|alvida|tata|phir milte|see you|good night|chalta hoon|chalo bye)\b|अलविदा|फिर मिलते|આવજો|बाय|ಬಾಯ್|ಹೋಗಿ ಬರುತ್ತೇನೆ/i],
  ['greet', /\b(hi|hii+|hello|helo|hey|namaste|namaskar|namaskaar|pranam|ram ram|jai shri krishna|jai shree krishna|salaam|salam|good morning|good afternoon|good evening|kem cho)\b|नमस्ते|नमस्कार|हेलो|हाय|राम राम|પ્રણામ|નમસ્તે|ನಮಸ್ಕಾರ|ನಮಸ್ತೆ/i],
];

/** What a line with no machine, fault, repair or amount is saying, if it is conversation. */
export function detectChat(text: string): ChatIntent | null {
  const line = text.trim();
  if (!line || line.length > 120) return null;
  for (const [intent, pattern] of PATTERNS) if (pattern.test(line)) return intent;
  return null;
}

type P = { name: string; ustaad: string; after: boolean };
const L = (t: Tpl<P>) => t;

export const CHAT: Record<ChatIntent, Tpl<P>> = {
  greet: L({
    hinglish: (_f, p) => `Namaste ${p.name}! Machine aur dikkat bolo, jaise "LG microwave garam nahi ho raha". Main shop ke record se jawab dunga.`,
    hi: (_f, p) => `नमस्ते ${p.name}! मशीन और दिक्कत बोलो, जैसे "LG माइक्रोवेव गरम नहीं हो रहा"। मैं दुकान के रिकॉर्ड से जवाब दूँगा।`,
    en: (_f, p) => `Hello ${p.name}! Tell me the machine and the problem, like "LG microwave not heating". I will answer from the shop's records.`,
    gu: (_f, p) => `નમસ્તે ${p.name}! મશીન અને તકલીફ બોલો, જેમ કે "LG માઇક્રોવેવ ગરમ નથી થતું". હું દુકાનના રેકોર્ડમાંથી જવાબ આપીશ.`,
    mr: (_f, p) => `नमस्कार ${p.name}! मशीन आणि अडचण सांगा, जसे "LG मायक्रोवेव्ह गरम होत नाही". मी दुकानाच्या नोंदीतून उत्तर देईन.`,
    kn: (_f, p) => `ನಮಸ್ಕಾರ ${p.name}! ಯಂತ್ರ ಮತ್ತು ಸಮಸ್ಯೆ ಹೇಳಿ, ಉದಾ. "LG ಮೈಕ್ರೋವೇವ್ ಬಿಸಿಯಾಗುತ್ತಿಲ್ಲ". ಅಂಗಡಿಯ ದಾಖಲೆಯಿಂದ ಉತ್ತರಿಸುತ್ತೇನೆ.`,
  }),
  howAreYou: L({
    hinglish: (_f, p) => `Main badhiya hoon, ${p.name}. Aaj kaunsi machine par kaam hai?`,
    hi: (_f, p) => `मैं बढ़िया हूँ, ${p.name}। आज कौन-सी मशीन पर काम है?`,
    en: (_f, p) => `I am well, ${p.name}. Which machine are you working on today?`,
    gu: (_f, p) => `હું મજામાં છું, ${p.name}. આજે કયા મશીન પર કામ છે?`,
    mr: (_f, p) => `मी छान आहे, ${p.name}. आज कोणत्या मशीनवर काम आहे?`,
    kn: (_f, p) => `ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ, ${p.name}. ಇಂದು ಯಾವ ಯಂತ್ರದ ಮೇಲೆ ಕೆಲಸ?`,
  }),
  thanks: L({
    hinglish: (_f, p) => `Koi baat nahi, ${p.name}! Aur kuch ho toh bolo.`,
    hi: (_f, p) => `कोई बात नहीं, ${p.name}! और कुछ हो तो बोलो।`,
    en: (_f, p) => `You are welcome, ${p.name}! Tell me if there is anything else.`,
    gu: (_f, p) => `કંઈ વાંધો નહીં, ${p.name}! બીજું કંઈ હોય તો બોલો.`,
    mr: (_f, p) => `काही हरकत नाही, ${p.name}! अजून काही असेल तर सांगा.`,
    kn: (_f, p) => `ಪರವಾಗಿಲ್ಲ, ${p.name}! ಇನ್ನೇನಾದರೂ ಇದ್ದರೆ ಹೇಳಿ.`,
  }),
  help: L({
    hinglish: (_f, p) =>
      `Main is shop ka repair madadgaar hoon. Aap ye kar sakte ho: 1) Dikkat theek karna: machine aur dikkat bolo, jaise "LG microwave garam nahi ho raha". Main batata hoon pehle kya check karna hai, shop ke purane kaam, repair guide aur error code chart se. 2) Job ek line mein: "HV diode badla, 350 rupaye". Bill, warranty aur record ban jaata hai. 3) Bill bhejna: "bill 98765 43210 par bhejo". 4) Phir bhi na bane toh main ${p.ustaad} ko bhejta hoon, jo aap check kar chuke ho uske saath. 5) Shop ke sawaal: "is hafte kitne job hue", "baaki payment dikhao". 6) Kabhi bhi sudhaaro: "LG nahi, Samsung hai". Hindi, English, Gujarati, Marathi ya Kannada, kisi mein bhi bolo.`,
    hi: (_f, p) =>
      `मैं इस दुकान का रिपेयर मददगार हूँ। आप ये कर सकते हो: 1) दिक़्क़त ठीक करना: मशीन और दिक़्क़त बोलो, जैसे "LG माइक्रोवेव गरम नहीं हो रहा"। मैं बताता हूँ पहले क्या जाँचना है, दुकान के पुराने काम, रिपेयर गाइड और एरर कोड चार्ट से। 2) जॉब एक लाइन में: "HV डायोड बदला, 350 रुपये"। बिल, वारंटी और रिकॉर्ड बन जाता है। 3) बिल भेजना: "बिल 98765 43210 पर भेजो"। 4) फिर भी न बने तो मैं ${p.ustaad} को भेजता हूँ, जो आप जाँच चुके हो उसके साथ। 5) दुकान के सवाल: "इस हफ़्ते कितने जॉब हुए", "बाक़ी पेमेंट दिखाओ"। 6) कभी भी सुधारो: "LG नहीं, Samsung है"। हिंदी, अंग्रेज़ी, गुजराती, मराठी या कन्नड़, किसी में भी बोलो।`,
    en: (_f, p) =>
      `I am this shop's repair helper. Here is what you can do: 1) Fix a fault: say the machine and the problem, like "LG microwave not heating". I tell you what to check first, from this shop's past repairs, the repair guide and the error-code chart. 2) Log a job in one line: "replaced the HV diode, 350 rupees". The bill, warranty and record are made for you. 3) Send the bill: "send the bill to 98765 43210". 4) Still not fixed? I send it to ${p.ustaad}, with what you already checked. 5) Ask about the shop: "how many jobs this week", "show pending payments". 6) Correct me any time: "not LG, Samsung". Speak in English, Hindi, Hinglish, Gujarati, Marathi or Kannada.`,
    gu: (_f, p) =>
      `હું આ દુકાનનો રિપેર મદદગાર છું. તમે આ કરી શકો: 1) તકલીફ ઠીક કરવી: મશીન અને તકલીફ બોલો, જેમ કે "LG માઇક્રોવેવ ગરમ નથી થતું". હું કહું છું પહેલાં શું તપાસવું, દુકાનના જૂના કામ, રિપેર ગાઇડ અને એરર કોડ ચાર્ટમાંથી. 2) જોબ એક લાઇનમાં: "HV ડાયોડ બદલ્યો, 350 રૂપિયા". બિલ, વોરંટી અને રેકોર્ડ બની જાય છે. 3) બિલ મોકલવું: "બિલ 98765 43210 પર મોકલો". 4) તો પણ ન થાય તો હું ${p.ustaad} ને મોકલું છું, તમે જે તપાસ્યું તેની સાથે. 5) દુકાનના સવાલ: "આ અઠવાડિયે કેટલા જોબ થયા", "બાકી પેમેન્ટ બતાવો". 6) ગમે ત્યારે સુધારો: "LG નહીં, Samsung છે". ગુજરાતી, હિન્દી, અંગ્રેજી, મરાઠી કે કન્નડ, કોઈપણમાં બોલો.`,
    mr: (_f, p) =>
      `मी या दुकानाचा रिपेअर मदतनीस आहे. तुम्ही हे करू शकता: 1) अडचण दुरुस्त करणे: मशीन आणि अडचण सांगा, जसे "LG मायक्रोवेव्ह गरम होत नाही". मी सांगतो आधी काय तपासायचे, दुकानाच्या जुन्या कामांतून, रिपेअर गाइड आणि एरर कोड चार्टमधून. 2) काम एका ओळीत: "HV डायोड बदलला, 350 रुपये". बिल, वॉरंटी आणि नोंद तयार होते. 3) बिल पाठवणे: "बिल 98765 43210 वर पाठवा". 4) तरीही नाही झाले तर मी ${p.ustaad} यांना पाठवतो, तुम्ही जे तपासले त्यासह. 5) दुकानाचे प्रश्न: "या आठवड्यात किती कामे झाली", "बाकी पेमेंट दाखवा". 6) कधीही दुरुस्त करा: "LG नाही, Samsung आहे". मराठी, हिंदी, इंग्रजी, गुजराती किंवा कन्नड, कोणत्याही भाषेत बोला.`,
    kn: (_f, p) =>
      `ನಾನು ಈ ಅಂಗಡಿಯ ರಿಪೇರಿ ಸಹಾಯಕ. ನೀವು ಇವನ್ನು ಮಾಡಬಹುದು: 1) ತೊಂದರೆ ಸರಿಪಡಿಸುವುದು: ಯಂತ್ರ ಮತ್ತು ತೊಂದರೆ ಹೇಳಿ, ಉದಾ "LG ಮೈಕ್ರೋವೇವ್ ಬಿಸಿಯಾಗುತ್ತಿಲ್ಲ". ಮೊದಲು ಏನು ಪರೀಕ್ಷಿಸಬೇಕೆಂದು ಅಂಗಡಿಯ ಹಳೆಯ ಕೆಲಸ, ರಿಪೇರಿ ಮಾರ್ಗದರ್ಶಿ ಮತ್ತು ಎರರ್ ಕೋಡ್ ಚಾರ್ಟ್‌ನಿಂದ ಹೇಳುತ್ತೇನೆ. 2) ಕೆಲಸ ಒಂದೇ ಸಾಲಿನಲ್ಲಿ: "HV ಡಯೋಡ್ ಬದಲಿಸಿದೆ, 350 ರೂಪಾಯಿ". ಬಿಲ್, ವಾರಂಟಿ ಮತ್ತು ದಾಖಲೆ ಸಿದ್ಧವಾಗುತ್ತದೆ. 3) ಬಿಲ್ ಕಳುಹಿಸುವುದು: "ಬಿಲ್ 98765 43210 ಗೆ ಕಳುಹಿಸಿ". 4) ಆದರೂ ಸರಿಯಾಗದಿದ್ದರೆ ನೀವು ಪರೀಕ್ಷಿಸಿದ್ದರ ಜೊತೆ ${p.ustaad} ಅವರಿಗೆ ಕಳುಹಿಸುತ್ತೇನೆ. 5) ಅಂಗಡಿಯ ಪ್ರಶ್ನೆಗಳು: "ಈ ವಾರ ಎಷ್ಟು ಕೆಲಸ ಆಯಿತು", "ಬಾಕಿ ಪಾವತಿ ತೋರಿಸಿ". 6) ಯಾವಾಗ ಬೇಕಾದರೂ ತಿದ್ದಿ: "LG ಅಲ್ಲ, Samsung". ಕನ್ನಡ, ಹಿಂದಿ, ಇಂಗ್ಲಿಷ್, ಗುಜರಾತಿ ಅಥವಾ ಮರಾಠಿ, ಯಾವುದರಲ್ಲಾದರೂ ಮಾತನಾಡಿ.`,
  }),
  who: L({
    hinglish: (_f, p) => `Main Voice Ustaad hoon, is shop ka madadgaar. Mere jawab shop ke apne kaam, troubleshooting guide aur ${p.ustaad} se aate hain; main apni taraf se fix nahi banata.`,
    hi: (_f, p) => `मैं वॉइस उस्ताद हूँ, इस दुकान का मददगार। मेरे जवाब दुकान के अपने काम, ट्रबलशूटिंग गाइड और ${p.ustaad} से आते हैं; मैं अपनी तरफ़ से फ़िक्स नहीं बनाता।`,
    en: (_f, p) => `I am Voice Ustaad, this shop's helper. My answers come from the shop's own work, the troubleshooting guide and ${p.ustaad}; I never make up a fix.`,
    gu: (_f, p) => `હું વૉઇસ ઉસ્તાદ છું, આ દુકાનનો મદદગાર. મારા જવાબ દુકાનના પોતાના કામ, ટ્રબલશૂટિંગ ગાઇડ અને ${p.ustaad} પાસેથી આવે છે; હું મારી રીતે ફિક્સ નથી બનાવતો.`,
    mr: (_f, p) => `मी व्हॉइस उस्ताद, या दुकानाचा मदतनीस. माझी उत्तरे दुकानाच्या स्वतःच्या कामातून, ट्रबलशूटिंग गाइडमधून आणि ${p.ustaad} यांच्याकडून येतात; मी स्वतःहून फिक्स बनवत नाही.`,
    kn: (_f, p) => `ನಾನು ವಾಯ್ಸ್ ಉಸ್ತಾದ್, ಈ ಅಂಗಡಿಯ ಸಹಾಯಕ. ನನ್ನ ಉತ್ತರಗಳು ಅಂಗಡಿಯ ಸ್ವಂತ ಕೆಲಸ, ಟ್ರಬಲ್‌ಶೂಟಿಂಗ್ ಮಾರ್ಗದರ್ಶಿ ಮತ್ತು ${p.ustaad} ಅವರಿಂದ ಬರುತ್ತವೆ; ನಾನು ನನ್ನಿಂದ ಫಿಕ್ಸ್ ರಚಿಸುವುದಿಲ್ಲ.`,
  }),
  whatNow: L({
    hinglish: (_f, p) =>
      p.after
        ? `Jo abhi bataya woh karke dekho. Kaam bane toh "kaam ban gaya" bolo, record ban jaayega; na bane toh "nahi bana" bolo, ya ${p.ustaad} ko bhejne ko kaho.`
        : 'Machine aur dikkat bolo, jaise "Samsung fridge thanda nahi kar raha". Wahin se shuru karte hain.',
    hi: (_f, p) =>
      p.after
        ? `जो अभी बताया वह करके देखो। काम बने तो "काम बन गया" बोलो, रिकॉर्ड बन जाएगा; न बने तो "नहीं बना" बोलो, या ${p.ustaad} को भेजने को कहो।`
        : 'मशीन और दिक्कत बोलो, जैसे "सैमसंग फ्रिज ठंडा नहीं कर रहा"। वहीं से शुरू करते हैं।',
    en: (_f, p) =>
      p.after
        ? `Try what I just said. If it works, say "it worked" and the record is made; if not, say "it did not work", or ask me to send it to ${p.ustaad}.`
        : 'Tell me the machine and the problem, like "Samsung fridge not cooling". We start from there.',
    gu: (_f, p) =>
      p.after
        ? `હમણાં કહ્યું તે કરી જુઓ. કામ થાય તો "કામ થઈ ગયું" બોલો, રેકોર્ડ બની જશે; ન થાય તો "નથી થયું" બોલો, અથવા ${p.ustaad} ને મોકલવા કહો.`
        : 'મશીન અને તકલીફ બોલો, જેમ કે "સેમસંગ ફ્રિજ ઠંડું નથી કરતું". ત્યાંથી શરૂ કરીએ.',
    mr: (_f, p) =>
      p.after
        ? `आत्ता सांगितले ते करून पाहा. काम झाले तर "काम झाले" म्हणा, नोंद होईल; नाही झाले तर "झाले नाही" म्हणा, किंवा ${p.ustaad} यांना पाठवायला सांगा.`
        : 'मशीन आणि अडचण सांगा, जसे "सॅमसंग फ्रीज थंड करत नाही". तिथून सुरू करू.',
    kn: (_f, p) =>
      p.after
        ? `ಈಗ ಹೇಳಿದ್ದನ್ನು ಮಾಡಿ ನೋಡಿ. ಕೆಲಸ ಆದರೆ "ಕೆಲಸ ಆಯಿತು" ಎನ್ನಿ, ದಾಖಲೆ ಆಗುತ್ತದೆ; ಆಗದಿದ್ದರೆ "ಆಗಲಿಲ್ಲ" ಎನ್ನಿ, ಅಥವಾ ${p.ustaad} ಅವರಿಗೆ ಕಳುಹಿಸಲು ಹೇಳಿ.`
        : 'ಯಂತ್ರ ಮತ್ತು ಸಮಸ್ಯೆ ಹೇಳಿ, ಉದಾ. "ಸ್ಯಾಮ್‌ಸಂಗ್ ಫ್ರಿಜ್ ತಂಪಾಗುತ್ತಿಲ್ಲ". ಅಲ್ಲಿಂದ ಆರಂಭಿಸೋಣ.',
  }),
  frustrated: L({
    hinglish: (_f, p) => `Maaf karna, ${p.name}. Seedha bolo: machine ka naam aur kya dikkat hai, jaise "AC thanda nahi kar raha". Ya ${p.ustaad} ko bhejne ko kaho.`,
    hi: (_f, p) => `माफ़ करना, ${p.name}। सीधा बोलो: मशीन का नाम और क्या दिक्कत है, जैसे "AC ठंडा नहीं कर रहा"। या ${p.ustaad} को भेजने को कहो।`,
    en: (_f, p) => `Sorry, ${p.name}. Just say the machine and the problem, like "AC not cooling". Or ask me to send it to ${p.ustaad}.`,
    gu: (_f, p) => `માફ કરજો, ${p.name}. સીધું બોલો: મશીનનું નામ અને શું તકલીફ છે, જેમ કે "AC ઠંડું નથી કરતું". અથવા ${p.ustaad} ને મોકલવા કહો.`,
    mr: (_f, p) => `माफ करा, ${p.name}. सरळ सांगा: मशीनचे नाव आणि काय अडचण आहे, जसे "AC थंड करत नाही". किंवा ${p.ustaad} यांना पाठवायला सांगा.`,
    kn: (_f, p) => `ಕ್ಷಮಿಸಿ, ${p.name}. ನೇರವಾಗಿ ಹೇಳಿ: ಯಂತ್ರದ ಹೆಸರು ಮತ್ತು ಏನು ಸಮಸ್ಯೆ, ಉದಾ. "AC ತಂಪಾಗುತ್ತಿಲ್ಲ". ಅಥವಾ ${p.ustaad} ಅವರಿಗೆ ಕಳುಹಿಸಲು ಹೇಳಿ.`,
  }),
  bye: L({
    hinglish: (_f, p) => `Theek hai ${p.name}, phir milte hain!`,
    hi: (_f, p) => `ठीक है ${p.name}, फिर मिलते हैं!`,
    en: (_f, p) => `All right ${p.name}, see you!`,
    gu: (_f, p) => `બરાબર ${p.name}, ફરી મળીએ!`,
    mr: (_f, p) => `ठीक आहे ${p.name}, पुन्हा भेटू!`,
    kn: (_f, p) => `ಸರಿ ${p.name}, ಮತ್ತೆ ಸಿಗೋಣ!`,
  }),
};
