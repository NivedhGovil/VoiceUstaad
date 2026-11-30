import type { Lang } from '../domain/types';

/**
 * The words of the troubleshooting guide, in all six languages:
 * [Hinglish, Hindi, English, Gujarati, Marathi, Kannada]. `{part}` is filled
 * with the part's own name in the same language.
 */
type Six = readonly [string, string, string, string, string, string];
const ORDER: Lang[] = ['hinglish', 'hi', 'en', 'gu', 'mr', 'kn'];
export const six = (t: Six, lang: Lang, part = ''): string => t[ORDER.indexOf(lang)].replace(/\{part\}/g, part);

/** How to check a part. */
export const CHECK = {
  continuity: ['{part} ki continuity multimeter se check karo', '{part} की कंटिन्यूटी मल्टीमीटर से चेक करो', 'check the {part} for continuity with a multimeter', '{part} ની કન્ટિન્યુટી મલ્ટિમીટરથી તપાસો', '{part} ची कंटिन्युटी मल्टिमीटरने तपासा', '{part} ನ ಕಂಟಿನ್ಯೂಟಿ ಮಲ್ಟಿಮೀಟರ್‌ನಿಂದ ಪರಿಶೀಲಿಸಿ'],
  visual: ['{part} ko dhyaan se dekho: toota, jala ya ghisa to nahi', '{part} को ध्यान से देखो: टूटा, जला या घिसा तो नहीं', 'look closely at the {part}: is it broken, burnt or worn', '{part} ધ્યાનથી જુઓ: તૂટેલું, બળેલું કે ઘસાયેલું તો નથી', '{part} नीट पाहा: तुटलेला, जळलेला किंवा झिजलेला तर नाही', '{part} ಅನ್ನು ಗಮನವಿಟ್ಟು ನೋಡಿ: ಮುರಿದಿದೆಯೇ, ಸುಟ್ಟಿದೆಯೇ ಅಥವಾ ಸವೆದಿದೆಯೇ'],
  seated: ['{part} apni jagah theek se baitha aur juda hai, dekho', '{part} अपनी जगह ठीक से बैठा और जुड़ा है, देखो', 'check that the {part} is seated and connected properly', '{part} પોતાની જગ્યાએ બરાબર બેઠું અને જોડાયેલું છે, જુઓ', '{part} आपल्या जागी नीट बसलेला आणि जोडलेला आहे, पाहा', '{part} ತನ್ನ ಜಾಗದಲ್ಲಿ ಸರಿಯಾಗಿ ಕೂತಿದೆ ಮತ್ತು ಜೋಡಿಸಿದೆ, ನೋಡಿ'],
  supply: ['{part} tak bijli (voltage) pahunch rahi hai, meter se check karo', '{part} तक बिजली (वोल्टेज) पहुँच रही है, मीटर से चेक करो', 'check with a meter that power (voltage) reaches the {part}', '{part} સુધી વીજળી (વોલ્ટેજ) પહોંચે છે, મીટરથી તપાસો', '{part} पर्यंत वीज (व्होल्टेज) पोहोचते आहे, मीटरने तपासा', '{part} ವರೆಗೆ ವಿದ್ಯುತ್ (ವೋಲ್ಟೇಜ್) ತಲುಪುತ್ತಿದೆ, ಮೀಟರ್‌ನಿಂದ ಪರಿಶೀಲಿಸಿ'],
  blocked: ['{part} mein kachra ya rukawat to nahi, dekho', '{part} में कचरा या रुकावट तो नहीं, देखो', 'check the {part} for dirt or a blockage', '{part} માં કચરો કે અવરોધ તો નથી, જુઓ', '{part} मध्ये कचरा किंवा अडथळा तर नाही, पाहा', '{part} ನಲ್ಲಿ ಕಸ ಅಥವಾ ಅಡಚಣೆ ಇದೆಯೇ, ನೋಡಿ'],
  free: ['band karke {part} haath se ghumao: aasaani se ghoomta hai', 'बंद करके {part} हाथ से घुमाओ: आसानी से घूमता है', 'with it off, turn the {part} by hand: does it turn freely', 'બંધ કરીને {part} હાથથી ફેરવો: સહેલાઈથી ફરે છે', 'बंद करून {part} हाताने फिरवा: सहज फिरतो का', 'ಆಫ್ ಮಾಡಿ {part} ಅನ್ನು ಕೈಯಿಂದ ತಿರುಗಿಸಿ: ಸುಲಭವಾಗಿ ತಿರುಗುತ್ತದೆಯೇ'],
  pressure: ['{part} ka pressure gauge laga kar check karwao', '{part} का प्रेशर गेज लगाकर चेक करवाओ', 'have the {part} pressure checked with a gauge', '{part} નું પ્રેશર ગેજ લગાવીને તપાસાવો', '{part} चे प्रेशर गेज लावून तपासून घ्या', '{part} ನ ಒತ್ತಡವನ್ನು ಗೇಜ್ ಹಾಕಿ ಪರಿಶೀಲಿಸಿ'],
  capacitance: ['{part} discharge karke uski value (µF) meter se check karo', '{part} डिस्चार्ज करके उसकी वैल्यू (µF) मीटर से चेक करो', 'discharge the {part}, then check its value (µF) with a meter', '{part} ડિસ્ચાર્જ કરીને તેની વેલ્યુ (µF) મીટરથી તપાસો', '{part} डिस्चार्ज करून त्याची व्हॅल्यू (µF) मीटरने तपासा', '{part} ಅನ್ನು ಡಿಸ್ಚಾರ್ಜ್ ಮಾಡಿ ಅದರ ಮೌಲ್ಯ (µF) ಮೀಟರ್‌ನಿಂದ ಪರಿಶೀಲಿಸಿ'],
  known_good: ['{part} ki jagah ek sahi chalta hua {part} laga kar test karo', '{part} की जगह एक सही चलता हुआ {part} लगाकर टेस्ट करो', 'test with a known good {part} in its place', '{part} ની જગ્યાએ એક સાચું ચાલતું {part} લગાવીને ટેસ્ટ કરો', '{part} च्या जागी एक चांगला चालणारा {part} लावून तपासा', '{part} ಬದಲಿಗೆ ಸರಿಯಾಗಿ ಕೆಲಸ ಮಾಡುವ {part} ಹಾಕಿ ಪರೀಕ್ಷಿಸಿ'],
  leak: ['{part} ke aas-paas rissav (leak) ke nishaan dekho', '{part} के आस-पास रिसाव (लीक) के निशान देखो', 'look for signs of a leak around the {part}', '{part} ની આસપાસ લીકેજના નિશાન જુઓ', '{part} च्या आसपास गळतीच्या खुणा पाहा', '{part} ಸುತ್ತ ಸೋರಿಕೆಯ ಗುರುತುಗಳನ್ನು ನೋಡಿ'],
  level: ['{part} seedha (level) aur zameen par mazboot hai, check karo', '{part} सीधा (लेवल) और ज़मीन पर मज़बूत है, चेक करो', 'check that the {part} is level and firm on the floor', '{part} સીધું (લેવલ) અને જમીન પર મજબૂત છે, તપાસો', '{part} सरळ (लेव्हल) आणि जमिनीवर स्थिर आहे, तपासा', '{part} ನೇರವಾಗಿ (ಲೆವೆಲ್) ಮತ್ತು ನೆಲದ ಮೇಲೆ ಗಟ್ಟಿಯಾಗಿದೆ, ಪರಿಶೀಲಿಸಿ'],
} as const satisfies Record<string, Six>;

/** What to do when the check shows the cause. */
export const FIX = {
  replace: ['kharab ho toh {part} badlo', 'ख़राब हो तो {part} बदलो', 'replace the {part} if it is faulty', 'ખરાબ હોય તો {part} બદલો', 'खराब असल्यास {part} बदला', 'ಕೆಟ್ಟಿದ್ದರೆ {part} ಬದಲಿಸಿ'],
  clean: ['{part} saaf karo', '{part} साफ़ करो', 'clean the {part}', '{part} સાફ કરો', '{part} स्वच्छ करा', '{part} ಸ್ವಚ್ಛಗೊಳಿಸಿ'],
  reseat: ['{part} theek se lagao', '{part} ठीक से लगाओ', 'refit the {part} properly', '{part} બરાબર લગાવો', '{part} नीट बसवा', '{part} ಅನ್ನು ಸರಿಯಾಗಿ ಜೋಡಿಸಿ'],
  tighten: ['{part} kas do (tight karo)', '{part} कस दो (टाइट करो)', 'tighten the {part}', '{part} કસી દો (ટાઇટ કરો)', '{part} घट्ट करा', '{part} ಅನ್ನು ಬಿಗಿಗೊಳಿಸಿ'],
  regas: ['leak dhoondh kar theek karo, phir {part} bharo', 'लीक ढूँढकर ठीक करो, फिर {part} भरो', 'find and fix the leak, then refill the {part}', 'લીક શોધીને ઠીક કરો, પછી {part} ભરો', 'गळती शोधून दुरुस्त करा, मग {part} भरा', 'ಸೋರಿಕೆ ಹುಡುಕಿ ಸರಿಪಡಿಸಿ, ನಂತರ {part} ತುಂಬಿಸಿ'],
  repair: ['{part} repair karo', '{part} रिपेयर करो', 'repair the {part}', '{part} રિપેર કરો', '{part} दुरुस्त करा', '{part} ರಿಪೇರಿ ಮಾಡಿ'],
  level: ['{part} ko seedha aur mazboot karo', '{part} को सीधा और मज़बूत करो', 'level the {part} and make it firm', '{part} ને સીધું અને મજબૂત કરો', '{part} सरळ आणि स्थिर करा', '{part} ಅನ್ನು ನೇರ ಮತ್ತು ಗಟ್ಟಿ ಮಾಡಿ'],
} as const satisfies Record<string, Six>;

/** A targeted question that tells the likelier cause apart. */
export const PROBE = {
  hums: ['Chalu karne par {part} se halki awaaz (hum) aati hai?', 'चालू करने पर {part} से हल्की आवाज़ (हम) आती है?', 'When it is on, does the {part} hum?', 'ચાલુ કરતાં {part} માંથી હળવો અવાજ (હમ) આવે છે?', 'चालू केल्यावर {part} मधून हलका आवाज (हम) येतो का?', 'ಆನ್ ಮಾಡಿದಾಗ {part} ನಿಂದ ಸಣ್ಣ ಶಬ್ದ (ಹಮ್) ಬರುತ್ತದೆಯೇ?'],
  moves: ['Chalu karne par {part} ghoomta hai?', 'चालू करने पर {part} घूमता है?', 'When it is on, does the {part} turn?', 'ચાલુ કરતાં {part} ફરે છે?', 'चालू केल्यावर {part} फिरतो का?', 'ಆನ್ ಮಾಡಿದಾಗ {part} ತಿರುಗುತ್ತದೆಯೇ?'],
  damage: ['{part} par jalne, tootne ya ghisne ka nishaan dikh raha hai?', '{part} पर जलने, टूटने या घिसने का निशान दिख रहा है?', 'Do you see any burn, crack or wear on the {part}?', '{part} પર બળવાના, તૂટવાના કે ઘસાવાના નિશાન દેખાય છે?', '{part} वर जळण्याचे, तुटण्याचे किंवा झिजण्याचे निशाण दिसते का?', '{part} ಮೇಲೆ ಸುಟ್ಟ, ಬಿರುಕು ಅಥವಾ ಸವೆತದ ಗುರುತು ಕಾಣುತ್ತಿದೆಯೇ?'],
  from: ['Awaaz {part} ki taraf se aati hai?', 'आवाज़ {part} की तरफ़ से आती है?', 'Is the noise coming from the {part}?', 'અવાજ {part} તરફથી આવે છે?', 'आवाज {part} च्या बाजूने येतो का?', 'ಶಬ್ದ {part} ಕಡೆಯಿಂದ ಬರುತ್ತಿದೆಯೇ?'],
  hot: ['{part} bahut garam ho jaata hai?', '{part} बहुत गरम हो जाता है?', 'Does the {part} get very hot?', '{part} બહુ ગરમ થઈ જાય છે?', '{part} खूप गरम होतो का?', '{part} ತುಂಬಾ ಬಿಸಿಯಾಗುತ್ತದೆಯೇ?'],
  full: ['{part} bhara hua ya bahut ganda hai?', '{part} भरा हुआ या बहुत गंदा है?', 'Is the {part} full or very dirty?', '{part} ભરેલું કે બહુ ગંદું છે?', '{part} भरलेला किंवा खूप घाण आहे का?', '{part} ತುಂಬಿದೆಯೇ ಅಥವಾ ತುಂಬಾ ಕೊಳೆಯಾಗಿದೆಯೇ?'],
  old: ['{part} bahut time se nahi badla?', '{part} बहुत समय से नहीं बदला?', 'Has the {part} not been changed for a long time?', '{part} લાંબા સમયથી બદલ્યું નથી?', '{part} बऱ्याच काळापासून बदललेला नाही का?', '{part} ಅನ್ನು ತುಂಬಾ ಸಮಯದಿಂದ ಬದಲಿಸಿಲ್ಲವೇ?'],
  wet: ['{part} poore geele hote hain?', '{part} पूरे गीले होते हैं?', 'Do the {part} get fully wet?', '{part} પૂરા ભીના થાય છે?', '{part} पूर्ण ओले होतात का?', '{part} ಪೂರ್ತಿ ಒದ್ದೆಯಾಗುತ್ತವೆಯೇ?'],
  power_ok: ['Socket mein bijli theek aa rahi hai (wahan doosra saaman chalta hai)?', 'सॉकेट में बिजली ठीक आ रही है (वहाँ दूसरा सामान चलता है)?', 'Is the socket live (does something else work there)?', 'સોકેટમાં વીજળી બરાબર આવે છે (ત્યાં બીજું સાધન ચાલે છે)?', 'सॉकेटमध्ये वीज नीट येते का (तिथे दुसरे उपकरण चालते का)?', 'ಸಾಕೆಟ್‌ನಲ್ಲಿ ವಿದ್ಯುತ್ ಸರಿಯಾಗಿ ಬರುತ್ತಿದೆಯೇ (ಅಲ್ಲಿ ಬೇರೆ ಉಪಕರಣ ಕೆಲಸ ಮಾಡುತ್ತದೆಯೇ)?'],
  others_work: ['Machine ka baaki sab (light, display, garam hona) theek chalta hai?', 'मशीन का बाक़ी सब (लाइट, डिस्प्ले, गरम होना) ठीक चलता है?', 'Does everything else on the machine (light, display, heating) work?', 'મશીનનું બાકીનું બધું (લાઇટ, ડિસ્પ્લે, ગરમ થવું) બરાબર ચાલે છે?', 'मशीनचे बाकी सर्व (लाइट, डिस्प्ले, गरम होणे) नीट चालते का?', 'ಯಂತ್ರದ ಉಳಿದೆಲ್ಲ (ಲೈಟ್, ಡಿಸ್ಪ್ಲೇ, ಬಿಸಿಯಾಗುವುದು) ಸರಿಯಾಗಿ ಕೆಲಸ ಮಾಡುತ್ತದೆಯೇ?'],
  error_code: ['Display par koi error code aata hai?', 'डिस्प्ले पर कोई एरर कोड आता है?', 'Does the display show an error code?', 'ડિસ્પ્લે પર કોઈ એરર કોડ આવે છે?', 'डिस्प्लेवर कोणता एरर कोड येतो का?', 'ಡಿಸ್ಪ್ಲೇಯಲ್ಲಿ ಯಾವುದಾದರೂ ಎರರ್ ಕೋಡ್ ಬರುತ್ತದೆಯೇ?'],
  indicator: ['Machine ki power ya standby light jalti hai?', 'मशीन की पावर या स्टैंडबाय लाइट जलती है?', 'Does the power or standby light come on?', 'મશીનની પાવર કે સ્ટેન્ડબાય લાઇટ ચાલુ થાય છે?', 'मशीनचा पॉवर किंवा स्टँडबाय लाइट लागतो का?', 'ಯಂತ್ರದ ಪವರ್ ಅಥವಾ ಸ್ಟ್ಯಾಂಡ್‌ಬೈ ಲೈಟ್ ಹೊತ್ತುತ್ತದೆಯೇ?'],
  other_charger: ['Doosre sahi charger se chalta ya charge hota hai?', 'दूसरे सही चार्जर से चलता या चार्ज होता है?', 'Does it work or charge with another good charger?', 'બીજા સાચા ચાર્જરથી ચાલે કે ચાર્જ થાય છે?', 'दुसऱ्या चांगल्या चार्जरने चालतो किंवा चार्ज होतो का?', 'ಬೇರೆ ಸರಿಯಾದ ಚಾರ್ಜರ್‌ನಿಂದ ಕೆಲಸ ಮಾಡುತ್ತದೆಯೇ ಅಥವಾ ಚಾರ್ಜ್ ಆಗುತ್ತದೆಯೇ?'],
  ir_camera: ['Phone ke camera se remote ki aage wali light dekho: button dabane par jalti dikhti hai?', 'फ़ोन के कैमरे से रिमोट की आगे वाली लाइट देखो: बटन दबाने पर जलती दिखती है?', 'Look at the remote\'s front light through a phone camera: does it flash when you press a button?', 'ફોનના કેમેરાથી રિમોટની આગળની લાઇટ જુઓ: બટન દબાવતાં ચમકે છે?', 'फोनच्या कॅमेऱ्यातून रिमोटचा पुढचा लाइट पाहा: बटण दाबल्यावर लुकलुकतो का?', 'ಫೋನ್ ಕ್ಯಾಮೆರಾದಲ್ಲಿ ರಿಮೋಟ್‌ನ ಮುಂದಿನ ಲೈಟ್ ನೋಡಿ: ಬಟನ್ ಒತ್ತಿದಾಗ ಮಿನುಗುತ್ತದೆಯೇ?'],
  torch: ['Screen par paas se torch maaro: halki si picture dikhti hai?', 'स्क्रीन पर पास से टॉर्च मारो: हल्की-सी तस्वीर दिखती है?', 'Shine a torch close to the screen: can you see a faint picture?', 'સ્ક્રીન પર નજીકથી ટોર્ચ મારો: આછું ચિત્ર દેખાય છે?', 'स्क्रीनवर जवळून टॉर्च मारा: अंधुक चित्र दिसते का?', 'ಸ್ಕ್ರೀನ್ ಮೇಲೆ ಹತ್ತಿರದಿಂದ ಟಾರ್ಚ್ ಹಾಕಿ: ಮಸುಕಾದ ಚಿತ್ರ ಕಾಣುತ್ತದೆಯೇ?'],
  external: ['Doosri screen ya speaker lagane par theek aata hai?', 'दूसरी स्क्रीन या स्पीकर लगाने पर ठीक आता है?', 'Does it work properly on another screen or speaker?', 'બીજી સ્ક્રીન કે સ્પીકર લગાવતાં બરાબર આવે છે?', 'दुसरी स्क्रीन किंवा स्पीकर लावल्यावर नीट येते का?', 'ಬೇರೆ ಸ್ಕ್ರೀನ್ ಅಥವಾ ಸ್ಪೀಕರ್ ಹಾಕಿದಾಗ ಸರಿಯಾಗಿ ಬರುತ್ತದೆಯೇ?'],
  level_ok: ['Machine seedhi (level) aur zameen par mazboot rakhi hai?', 'मशीन सीधी (लेवल) और ज़मीन पर मज़बूत रखी है?', 'Is the machine level and firm on the floor?', 'મશીન સીધું (લેવલ) અને જમીન પર મજબૂત મૂક્યું છે?', 'मशीन सरळ (लेव्हल) आणि जमिनीवर स्थिर ठेवली आहे का?', 'ಯಂತ್ರ ನೇರವಾಗಿ (ಲೆವೆಲ್) ಮತ್ತು ನೆಲದ ಮೇಲೆ ಗಟ್ಟಿಯಾಗಿ ಇಟ್ಟಿದೆಯೇ?'],
  tap_ok: ['Nal mein paani ka pressure theek aata hai?', 'नल में पानी का प्रेशर ठीक आता है?', 'Is the water pressure at the tap normal?', 'નળમાં પાણીનું પ્રેશર બરાબર આવે છે?', 'नळाला पाण्याचा दाब नीट येतो का?', 'ನಲ್ಲಿಯಲ್ಲಿ ನೀರಿನ ಒತ್ತಡ ಸರಿಯಾಗಿ ಬರುತ್ತದೆಯೇ?'],
  ice: ['Coil ya andar barf jamti hai?', 'कॉइल या अंदर बर्फ़ जमती है?', 'Does ice form on the coil or inside?', 'કોઇલ પર કે અંદર બરફ જામે છે?', 'कॉइलवर किंवा आत बर्फ जमतो का?', 'ಕಾಯಿಲ್ ಮೇಲೆ ಅಥವಾ ಒಳಗೆ ಐಸ್ ಕಟ್ಟುತ್ತದೆಯೇ?'],
  seal_ok: ['Darwaza band hone par rubber (gasket) poora chipakta hai?', 'दरवाज़ा बंद होने पर रबर (गैस्केट) पूरा चिपकता है?', 'When the door is shut, does the rubber gasket seal all round?', 'દરવાજો બંધ થતાં રબર (ગાસ્કેટ) પૂરું ચોંટે છે?', 'दार बंद केल्यावर रबर (गॅस्केट) पूर्ण चिकटते का?', 'ಬಾಗಿಲು ಮುಚ್ಚಿದಾಗ ರಬ್ಬರ್ (ಗ್ಯಾಸ್ಕೆಟ್) ಪೂರ್ತಿ ಅಂಟಿಕೊಳ್ಳುತ್ತದೆಯೇ?'],
  at_start: ['Chalu karte hi (start par hi) aisa hota hai?', 'चालू करते ही (स्टार्ट पर ही) ऐसा होता है?', 'Does it happen right at switch-on?', 'ચાલુ કરતાં જ (સ્ટાર્ટ પર જ) આવું થાય છે?', 'चालू करताच (स्टार्टलाच) असे होते का?', 'ಆನ್ ಮಾಡಿದ ತಕ್ಷಣವೇ ಹೀಗಾಗುತ್ತದೆಯೇ?'],
  some: ['Kuch button chalte hain aur kuch nahi?', 'कुछ बटन चलते हैं और कुछ नहीं?', 'Do some buttons work and some not?', 'કેટલાક બટન ચાલે છે અને કેટલાક નહીં?', 'काही बटणे चालतात आणि काही नाही?', 'ಕೆಲವು ಬಟನ್ ಕೆಲಸ ಮಾಡುತ್ತವೆ, ಕೆಲವು ಇಲ್ಲವೇ?'],
  when_filling: ['Paani bharte waqt leak hota hai (nikalte waqt nahi)?', 'पानी भरते समय लीक होता है (निकलते समय नहीं)?', 'Does it leak while filling (not while draining)?', 'પાણી ભરતી વખતે લીક થાય છે (કાઢતી વખતે નહીં)?', 'पाणी भरताना गळते का (काढताना नाही)?', 'ನೀರು ತುಂಬುವಾಗ ಸೋರುತ್ತದೆಯೇ (ಹೊರಹಾಕುವಾಗ ಅಲ್ಲ)?'],
  low_voltage: ['Wahan voltage kam rehta hai (light dheemi jalti hai)?', 'वहाँ वोल्टेज कम रहता है (लाइट धीमी जलती है)?', 'Is the voltage low there (lights look dim)?', 'ત્યાં વોલ્ટેજ ઓછો રહે છે (લાઇટ ધીમી બળે છે)?', 'तिथे व्होल्टेज कमी असतो का (लाइट मंद जळतात)?', 'ಅಲ್ಲಿ ವೋಲ್ಟೇಜ್ ಕಡಿಮೆ ಇರುತ್ತದೆಯೇ (ಲೈಟ್ ಮಂದವಾಗಿ ಉರಿಯುತ್ತದೆಯೇ)?'],
  weak_air: ['Hawa kam aa rahi hai?', 'हवा कम आ रही है?', 'Is the airflow weak?', 'હવા ઓછી આવે છે?', 'हवा कमी येते का?', 'ಗಾಳಿ ಕಡಿಮೆ ಬರುತ್ತಿದೆಯೇ?'],
} as const satisfies Record<string, Six>;

export type CheckKind = keyof typeof CHECK;
export type FixKind = keyof typeof FIX;
export type ProbeKind = keyof typeof PROBE;

/**
 * Which wire, said plainly: never just "wire". `{part}` is the part the wire goes to.
 */
export const WIRE_OF = ['{part} ki wire', '{part} की वायर', 'wire to the {part}', '{part} નો વાયર', '{part} ची वायर', '{part} ನ ವೈರ್'] as const satisfies Six;

/** Names for steps that are not a single catalogue part. `label` is the heading shown, when it differs. */
export const NAMES = {
  power_cord: { name: ['power cord aur plug', 'पावर कॉर्ड और प्लग', 'power cord and plug', 'પાવર કોર્ડ અને પ્લગ', 'पॉवर कॉर्ड आणि प्लग', 'ಪವರ್ ಕಾರ್ಡ್ ಮತ್ತು ಪ್ಲಗ್'] },
  inside_wiring: { name: ['andar ki wiring', 'अंदर की वायरिंग', 'wiring inside', 'અંદરનું વાયરિંગ', 'आतली वायरिंग', 'ಒಳಗಿನ ವೈರಿಂಗ್'] },
  supply_wiring: { name: ['supply wiring aur terminal', 'सप्लाई वायरिंग और टर्मिनल', 'supply wiring and terminals', 'સપ્લાય વાયરિંગ અને ટર્મિનલ', 'सप्लाय वायरिंग आणि टर्मिनल', 'ಸಪ್ಲೈ ವೈರಿಂಗ್ ಮತ್ತು ಟರ್ಮಿನಲ್'] },
  connectors: { name: ['PCB ke connector aur wire', 'PCB के कनेक्टर और वायर', 'wire connectors on the PCB', 'PCB ના કનેક્ટર અને વાયર', 'PCB चे कनेक्टर आणि वायर', 'PCB ಕನೆಕ್ಟರ್ ಮತ್ತು ವೈರ್'] },
  keypad_ribbon: { name: ['keypad ki ribbon cable', 'कीपैड की रिबन केबल', 'keypad ribbon cable', 'કીપેડની રિબન કેબલ', 'कीपॅडची रिबन केबल', 'ಕೀಪ್ಯಾಡ್ ರಿಬ್ಬನ್ ಕೇಬಲ್'] },
  // A microwave has no temperature thermostat as such: it has a thermal cut-out, a small safety thermostat on the magnetron or the cavity.
  mw_cutout: {
    name: ['thermal cut-out', 'थर्मल कट-आउट', 'thermal cut-out', 'થર્મલ કટ-આઉટ', 'थर्मल कट-आउट', 'ಥರ್ಮಲ್ ಕಟ್-ಔಟ್'],
    label: ['Thermal cut-out (magnetron ke paas wala safety thermostat)', 'थर्मल कट-आउट (मैग्नेट्रॉन के पास वाला सेफ़्टी थर्मोस्टैट)', 'Thermal cut-out (the safety thermostat on the magnetron)', 'થર્મલ કટ-આઉટ (મેગ્નેટ્રોન પાસેનું સેફ્ટી થર્મોસ્ટેટ)', 'थर्मल कट-आउट (मॅग्नेट्रॉनजवळचा सेफ्टी थर्मोस्टॅट)', 'ಥರ್ಮಲ್ ಕಟ್-ಔಟ್ (ಮ್ಯಾಗ್ನೆಟ್ರಾನ್ ಬಳಿಯ ಸುರಕ್ಷತಾ ಥರ್ಮೋಸ್ಟಾಟ್)'],
  },
} as const satisfies Record<string, { name: Six; label?: Six }>;
export type NameKey = keyof typeof NAMES;
