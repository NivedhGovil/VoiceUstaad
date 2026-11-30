import type { Lang, MachineId } from '../domain/types';
import type { Cause, GuideEntry } from './guide';
import { MORE_CODES } from './errorCodesData';

/**
 * Error codes, by brand and machine: what the code means (said first, as the
 * root cause) and the checks for that code, in order. Only codes whose
 * meaning a source states are listed, with that source; anything else gets
 * the guide's general error-code checks, and the internet search (when it is
 * on) looks the code up.
 */

type Text = Partial<Record<Lang, string>> & { en: string };

export interface CodeEntry {
  /** Brand ids from the catalogue (lowercase). */
  brands: string[];
  machine: MachineId;
  /** Every spelling of the code as shown or said ("ACH", "ACH1", "AC H1"). */
  codes: string[];
  meaning: Text;
  steps: Cause[];
  /** Where the meaning comes from. */
  source: string;
}

const step = (text: Text, extra: Omit<Cause, 'text'> = {}): Cause => ({ text, ...extra });

export const CODES: CodeEntry[] = [
  {
    brands: ['ifb'],
    machine: 'washing_machine',
    codes: ['ACH', 'ACH1', 'AC H1', 'AC HIGH'],
    meaning: {
      hinglish: 'high voltage alert: supply voltage zyada hai, isliye machine apne control board (PCB) ko bachane ke liye ruk jaati hai',
      hi: 'हाई वोल्टेज अलर्ट: सप्लाई वोल्टेज ज़्यादा है, इसलिए मशीन अपने कंट्रोल बोर्ड (PCB) को बचाने के लिए रुक जाती है',
      en: 'a high voltage alert: the supply voltage is too high, so the machine stops to protect its control board (PCB)',
      gu: 'હાઇ વોલ્ટેજ એલર્ટ: સપ્લાય વોલ્ટેજ વધારે છે, એટલે મશીન તેના કંટ્રોલ બોર્ડ (PCB) ને બચાવવા અટકી જાય છે',
      mr: 'हाय व्होल्टेज अलर्ट: सप्लाय व्होल्टेज जास्त आहे, म्हणून मशीन आपल्या कंट्रोल बोर्डला (PCB) वाचवण्यासाठी थांबते',
      kn: 'ಹೈ ವೋಲ್ಟೇಜ್ ಎಚ್ಚರಿಕೆ: ಸರಬರಾಜು ವೋಲ್ಟೇಜ್ ಹೆಚ್ಚಾಗಿದೆ, ಆದ್ದರಿಂದ ಯಂತ್ರ ತನ್ನ ಕಂಟ್ರೋಲ್ ಬೋರ್ಡ್ (PCB) ಉಳಿಸಲು ನಿಲ್ಲುತ್ತದೆ',
    },
    steps: [
      step({
        hinglish: 'Reset: switch band karke plug 10–30 minute nikaal ke rakho, phir chalao',
        hi: 'रीसेट: स्विच बंद करके प्लग 10–30 मिनट निकालकर रखो, फिर चलाओ',
        en: 'Reset: switch off and unplug it for 10–30 minutes, then start it again',
        gu: 'રીસેટ: સ્વીચ બંધ કરીને પ્લગ 10–30 મિનિટ કાઢી રાખો, પછી ચાલુ કરો',
        mr: 'रीसेट: स्विच बंद करून प्लग 10–30 मिनिटे काढून ठेवा, मग चालू करा',
        kn: 'ರೀಸೆಟ್: ಸ್ವಿಚ್ ಆಫ್ ಮಾಡಿ 10–30 ನಿಮಿಷ ಪ್ಲಗ್ ತೆಗೆದಿಡಿ, ನಂತರ ಮತ್ತೆ ಆನ್ ಮಾಡಿ',
      }),
      step({
        hinglish: 'Socket ka voltage meter se naapo: zyada ho (model ke hisaab se lagbhag 240–250 V se upar) toh dikkat supply mein hai, machine mein nahi',
        hi: 'सॉकेट का वोल्टेज मीटर से नापो: ज़्यादा हो (मॉडल के हिसाब से लगभग 240–250 V से ऊपर) तो दिक़्क़त सप्लाई में है, मशीन में नहीं',
        en: 'Measure the voltage at the socket with a meter: if it is high (above about 240–250 V, depending on the model), the fault is the supply, not the machine',
        gu: 'સોકેટનો વોલ્ટેજ મીટરથી માપો: વધારે હોય (મોડેલ મુજબ લગભગ 240–250 V થી ઉપર) તો તકલીફ સપ્લાયમાં છે, મશીનમાં નહીં',
        mr: 'सॉकेटचा व्होल्टेज मीटरने मोजा: जास्त असेल (मॉडेलनुसार सुमारे 240–250 V पेक्षा जास्त) तर दोष सप्लायमध्ये आहे, मशीनमध्ये नाही',
        kn: 'ಸಾಕೆಟ್ ವೋಲ್ಟೇಜ್ ಮೀಟರ್‌ನಿಂದ ಅಳೆಯಿರಿ: ಹೆಚ್ಚಿದ್ದರೆ (ಮಾದರಿಯ ಪ್ರಕಾರ ಸುಮಾರು 240–250 V ಮೇಲೆ) ದೋಷ ಸರಬರಾಜಿನಲ್ಲಿ, ಯಂತ್ರದಲ್ಲಿ ಅಲ್ಲ',
      }),
      step(
        {
          hinglish: 'Sahi voltage stabilizer lagao, taaki zyada voltage par machine baar-baar band na ho',
          hi: 'सही वोल्टेज स्टेबलाइज़र लगाओ, ताकि ज़्यादा वोल्टेज पर मशीन बार-बार बंद न हो',
          en: 'Fit a suitable voltage stabilizer, so the machine does not keep stopping on high voltage',
          gu: 'યોગ્ય વોલ્ટેજ સ્ટેબિલાઇઝર લગાવો, જેથી વધારે વોલ્ટેજ પર મશીન વારંવાર બંધ ન થાય',
          mr: 'योग्य व्होल्टेज स्टॅबिलायझर लावा, म्हणजे जास्त व्होल्टेजवर मशीन वारंवार बंद होणार नाही',
          kn: 'ಸೂಕ್ತ ವೋಲ್ಟೇಜ್ ಸ್ಟೆಬಿಲೈಸರ್ ಹಾಕಿ, ಹೆಚ್ಚು ವೋಲ್ಟೇಜ್‌ನಲ್ಲಿ ಯಂತ್ರ ಪದೇ ಪದೇ ನಿಲ್ಲದಂತೆ',
        },
        { part: 'stabilizer', fix: 'replace' },
      ),
      step(
        {
          hinglish: 'Voltage theek ho aur error phir aaye: control board tak ke wire aur connector dekho, dheele ho toh theek se lagao',
          hi: 'वोल्टेज ठीक हो और एरर फिर आए: कंट्रोल बोर्ड तक के वायर और कनेक्टर देखो, ढीले हों तो ठीक से लगाओ',
          en: 'If the voltage is normal and the error comes back: check the wiring and connectors to the control board, and refit any that are loose',
          gu: 'વોલ્ટેજ બરાબર હોય અને એરર ફરી આવે: કંટ્રોલ બોર્ડ સુધીના વાયર અને કનેક્ટર જુઓ, ઢીલા હોય તો બરાબર લગાવો',
          mr: 'व्होल्टेज ठीक असून एरर पुन्हा आला: कंट्रोल बोर्डपर्यंतच्या वायर आणि कनेक्टर तपासा, सैल असतील तर नीट लावा',
          kn: 'ವೋಲ್ಟೇಜ್ ಸರಿಯಿದ್ದು ಎರರ್ ಮತ್ತೆ ಬಂದರೆ: ಕಂಟ್ರೋಲ್ ಬೋರ್ಡ್‌ಗೆ ಹೋಗುವ ವೈರ್ ಮತ್ತು ಕನೆಕ್ಟರ್ ನೋಡಿ, ಸಡಿಲವಿದ್ದರೆ ಸರಿಯಾಗಿ ಹಾಕಿ',
        },
        { part: 'wire', fix: 'reseat' },
      ),
      step(
        {
          hinglish: 'Phir bhi aaye toh control board (PCB) ya sensor: Ustaad ke saath, ya company service se',
          hi: 'फिर भी आए तो कंट्रोल बोर्ड (PCB) या सेंसर: उस्ताद के साथ, या कंपनी सर्विस से',
          en: 'If it still comes back, the control board (PCB) or a sensor: with the Ustaad, or the brand service',
          gu: 'તો પણ આવે તો કંટ્રોલ બોર્ડ (PCB) કે સેન્સર: ઉસ્તાદ સાથે, અથવા કંપની સર્વિસથી',
          mr: 'तरीही आला तर कंट्रोल बोर्ड (PCB) किंवा सेन्सर: उस्तादांसोबत, किंवा कंपनी सर्व्हिसकडून',
          kn: 'ಇನ್ನೂ ಬಂದರೆ ಕಂಟ್ರೋಲ್ ಬೋರ್ಡ್ (PCB) ಅಥವಾ ಸೆನ್ಸರ್: ಉಸ್ತಾದ್ ಜೊತೆ, ಅಥವಾ ಕಂಪನಿ ಸರ್ವಿಸ್‌ನಿಂದ',
        },
        { part: 'pcb', fix: 'repair', expert: true },
      ),
    ],
    source: 'IFB service guidance and appliance dealers (e.g. Gelco Sales), as summarised by a web search',
  },
  {
    brands: ['daikin'],
    machine: 'ac',
    codes: ['U4'],
    meaning: {
      hinglish: 'indoor aur outdoor unit ke beech communication (transmission) fail ho raha hai',
      hi: 'इनडोर और आउटडोर यूनिट के बीच कम्युनिकेशन (ट्रांसमिशन) फ़ेल हो रहा है',
      en: 'a communication (transmission) failure between the indoor and outdoor units',
      gu: 'ઇન્ડોર અને આઉટડોર યુનિટ વચ્ચે કમ્યુનિકેશન (ટ્રાન્સમિશન) ફેલ થાય છે',
      mr: 'इनडोअर आणि आउटडोअर युनिटमधील कम्युनिकेशन (ट्रान्समिशन) बिघडले आहे',
      kn: 'ಇಂಡೋರ್ ಮತ್ತು ಔಟ್‌ಡೋರ್ ಯುನಿಟ್ ನಡುವೆ ಸಂವಹನ (ಟ್ರಾನ್ಸ್‌ಮಿಷನ್) ವಿಫಲವಾಗಿದೆ',
    },
    steps: [
      step({
        hinglish: 'Reset: MCB se 1–5 minute band karo, phir chalu karo (chhoti gadbad saaf ho jaati hai)',
        hi: 'रीसेट: MCB से 1–5 मिनट बंद करो, फिर चालू करो (छोटी गड़बड़ साफ़ हो जाती है)',
        en: 'Reset: switch it off at the MCB for 1–5 minutes, then on again (clears a passing glitch)',
        gu: 'રીસેટ: MCB થી 1–5 મિનિટ બંધ કરો, પછી ચાલુ કરો (નાની ગરબડ દૂર થાય છે)',
        mr: 'रीसेट: MCB ने 1–5 मिनिटे बंद करा, मग चालू करा (तात्पुरती गडबड दूर होते)',
        kn: 'ರೀಸೆಟ್: MCB ಯಿಂದ 1–5 ನಿಮಿಷ ಆಫ್ ಮಾಡಿ, ನಂತರ ಆನ್ ಮಾಡಿ (ತಾತ್ಕಾಲಿಕ ದೋಷ ಹೋಗುತ್ತದೆ)',
      }),
      step(
        {
          hinglish: 'MCB trip ya fuse to nahi, aur outdoor unit tak bijli pahunch rahi hai, dekho',
          hi: 'MCB ट्रिप या फ़्यूज़ तो नहीं, और आउटडोर यूनिट तक बिजली पहुँच रही है, देखो',
          en: 'Check the breaker has not tripped, the fuse is fine, and power reaches the outdoor unit',
          gu: 'MCB ટ્રિપ કે ફ્યુઝ તો નથી, અને આઉટડોર યુનિટ સુધી વીજળી પહોંચે છે, જુઓ',
          mr: 'MCB ट्रिप किंवा फ्यूज तर नाही, आणि आउटडोअर युनिटपर्यंत वीज पोहोचते, ते पाहा',
          kn: 'MCB ಟ್ರಿಪ್ ಅಥವಾ ಫ್ಯೂಸ್ ಹೋಗಿಲ್ಲ, ಮತ್ತು ಔಟ್‌ಡೋರ್ ಯುನಿಟ್‌ಗೆ ವಿದ್ಯುತ್ ತಲುಪುತ್ತಿದೆ, ನೋಡಿ',
        },
        { part: 'fuse', fix: 'replace' },
      ),
      step(
        {
          hinglish: 'Indoor–outdoor ke beech ke connecting wire: dheele terminal, kata ya kharab cable, ya installation/service ke baad ulte lage wire',
          hi: 'इनडोर–आउटडोर के बीच के कनेक्टिंग वायर: ढीले टर्मिनल, कटा या ख़राब केबल, या इंस्टॉलेशन/सर्विस के बाद उल्टे लगे वायर',
          en: 'The connecting wires between indoor and outdoor units: loose terminals, a cut or damaged cable, or wires swapped after installation or service',
          gu: 'ઇન્ડોર–આઉટડોર વચ્ચેના કનેક્ટિંગ વાયર: ઢીલા ટર્મિનલ, કપાયેલો કે ખરાબ કેબલ, કે ઇન્સ્ટોલેશન/સર્વિસ પછી ઊંધા લાગેલા વાયર',
          mr: 'इनडोअर–आउटडोअरमधील कनेक्टिंग वायर: सैल टर्मिनल, तुटलेली किंवा खराब केबल, किंवा इन्स्टॉलेशन/सर्व्हिसनंतर उलट लावलेल्या वायर',
          kn: 'ಇಂಡೋರ್–ಔಟ್‌ಡೋರ್ ನಡುವಿನ ಕನೆಕ್ಟಿಂಗ್ ವೈರ್: ಸಡಿಲ ಟರ್ಮಿನಲ್, ಕತ್ತರಿಸಿದ ಅಥವಾ ಹಾಳಾದ ಕೇಬಲ್, ಅಥವಾ ಇನ್‌ಸ್ಟಾಲೇಶನ್/ಸರ್ವಿಸ್ ನಂತರ ಅದಲು ಬದಲಾದ ವೈರ್',
        },
        { part: 'wire', fix: 'reseat' },
      ),
      step(
        {
          hinglish: 'Terminal aur board par jung ya nami: saaf karke sukhao',
          hi: 'टर्मिनल और बोर्ड पर जंग या नमी: साफ़ करके सुखाओ',
          en: 'Rust or moisture on the terminals and boards: clean and dry them',
          gu: 'ટર્મિનલ અને બોર્ડ પર કાટ કે ભેજ: સાફ કરીને સૂકવો',
          mr: 'टर्मिनल आणि बोर्डवर गंज किंवा ओलावा: साफ करून सुकवा',
          kn: 'ಟರ್ಮಿನಲ್ ಮತ್ತು ಬೋರ್ಡ್ ಮೇಲೆ ತುಕ್ಕು ಅಥವಾ ತೇವ: ಸ್ವಚ್ಛಗೊಳಿಸಿ ಒಣಗಿಸಿ',
        },
        { part: 'pcb', fix: 'clean' },
      ),
      step(
        {
          hinglish: 'Phir bhi aaye toh indoor ya outdoor ka PCB: Ustaad ke saath',
          hi: 'फिर भी आए तो इनडोर या आउटडोर का PCB: उस्ताद के साथ',
          en: 'If it still comes back, the indoor or outdoor PCB: with the Ustaad',
          gu: 'તો પણ આવે તો ઇન્ડોર કે આઉટડોરનું PCB: ઉસ્તાદ સાથે',
          mr: 'तरीही आला तर इनडोअर किंवा आउटडोअरचा PCB: उस्तादांसोबत',
          kn: 'ಇನ್ನೂ ಬಂದರೆ ಇಂಡೋರ್ ಅಥವಾ ಔಟ್‌ಡೋರ್ PCB: ಉಸ್ತಾದ್ ಜೊತೆ',
        },
        { part: 'pcb', fix: 'replace', expert: true },
      ),
    ],
    source: 'Daikin India error-code list, as summarised by a web search',
  },
  ...MORE_CODES,
];

const norm = (code: string) => code.toUpperCase().replace(/[\s-]/g, '');

/**
 * The known entry for this machine and code: the brand's own when the brand
 * was said, or, with no brand, the one brand that uses that code on that
 * machine (it is then named in the reply).
 */
export function findCode(machine: MachineId, brand: string | undefined, code: string): CodeEntry | undefined {
  const want = norm(code);
  const matches = CODES.filter((e) => e.machine === machine && e.codes.some((c) => norm(c) === want));
  if (brand) return matches.find((e) => e.brands.includes(brand));
  const brands = new Set(matches.flatMap((e) => e.brands));
  return brands.size === 1 ? matches[0] : undefined;
}

/** A known code as a guide entry: its meaning first, then its own checks, two at a time. */
export function codeGuide(machine: MachineId, brand: string | undefined, code: string): { key: string; entry: GuideEntry } | undefined {
  const found = findCode(machine, brand, code);
  if (!found) return undefined;
  return {
    key: `${machine}:code:${found.brands[0]}:${norm(code)}`,
    entry: { causes: found.steps, meaning: found.meaning, source: found.source, brand: found.brands[0] },
  };
}
