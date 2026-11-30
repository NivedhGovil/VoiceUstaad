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
          hinglish: 'Phir bhi aaye: control board (PCB) tak supply aa rahi hai, meter se dekho; sensor ka resistance uski rating se milao; board par jala track ya phoola capacitor dekho. Kharab cheez Ustaad ke saath repair karo ya badlo, ya company service bulao',
          hi: 'फिर भी आए: कंट्रोल बोर्ड (PCB) तक सप्लाई आ रही है, मीटर से देखो; सेंसर का रेज़िस्टेंस उसकी रेटिंग से मिलाओ; बोर्ड पर जला ट्रैक या फूला कैपेसिटर देखो। ख़राब चीज़ उस्ताद के साथ रिपेयर करो या बदलो, या कंपनी सर्विस बुलाओ',
          en: 'If it still shows: check with a meter that supply reaches the control board (PCB); compare the sensor\'s resistance with its rating; look for burnt tracks or a swollen capacitor on the board. Repair or replace the faulty one with the Ustaad, or call the brand service',
          gu: 'તો પણ આવે: કંટ્રોલ બોર્ડ (PCB) સુધી સપ્લાય આવે છે, મીટરથી જુઓ; સેન્સરનો રેઝિસ્ટન્સ તેના રેટિંગ સાથે મેળવો; બોર્ડ પર બળેલો ટ્રેક કે ફૂલેલો કેપેસિટર જુઓ. ખરાબ વસ્તુ ઉસ્તાદ સાથે રિપેર કરો કે બદલો, અથવા કંપની સર્વિસ બોલાવો',
          mr: 'तरीही आला: कंट्रोल बोर्ड (PCB) पर्यंत सप्लाय येतो का, मीटरने पाहा; सेन्सरचा रेझिस्टन्स त्याच्या रेटिंगशी जुळवा; बोर्डवर जळलेला ट्रॅक किंवा फुगलेला कॅपॅसिटर पाहा. खराब भाग उस्तादांसोबत दुरुस्त करा किंवा बदला, किंवा कंपनी सर्व्हिस बोलवा',
          kn: 'ಇನ್ನೂ ಬಂದರೆ: ಕಂಟ್ರೋಲ್ ಬೋರ್ಡ್ (PCB) ಗೆ ಸಪ್ಲೈ ಬರುತ್ತಿದೆಯೇ ಮೀಟರ್‌ನಿಂದ ನೋಡಿ; ಸೆನ್ಸರ್ ರೆಸಿಸ್ಟೆನ್ಸ್ ಅನ್ನು ಅದರ ರೇಟಿಂಗ್ ಜೊತೆ ಹೋಲಿಸಿ; ಬೋರ್ಡ್ ಮೇಲೆ ಸುಟ್ಟ ಟ್ರ್ಯಾಕ್ ಅಥವಾ ಉಬ್ಬಿದ ಕೆಪಾಸಿಟರ್ ನೋಡಿ. ಕೆಟ್ಟ ಭಾಗವನ್ನು ಉಸ್ತಾದ್ ಜೊತೆ ರಿಪೇರಿ ಮಾಡಿ ಅಥವಾ ಬದಲಿಸಿ, ಅಥವಾ ಕಂಪನಿ ಸರ್ವಿಸ್ ಕರೆಯಿರಿ',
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
          hinglish: 'Dono board check karo: indoor aur outdoor PCB tak 230 V pahunch raha hai, aur dono ki status LED blink karti hai? Board ka fuse uda ya track jala to nahi, dekho; jo board band hai use repair karo ya badlo. Ye kaam Ustaad ke saath karo',
          hi: 'दोनों बोर्ड चेक करो: इनडोर और आउटडोर PCB तक 230 V पहुँच रहा है, और दोनों की स्टेटस LED ब्लिंक करती है? बोर्ड का फ़्यूज़ उड़ा या ट्रैक जला तो नहीं, देखो; जो बोर्ड बंद है उसे रिपेयर करो या बदलो। ये काम उस्ताद के साथ करो',
          en: 'Check both boards: is 230 V reaching the indoor and the outdoor PCB, and does each status LED blink? Look for a blown board fuse or burnt tracks; repair or replace the board that is dead. Do this with the Ustaad',
          gu: 'બંને બોર્ડ તપાસો: ઇન્ડોર અને આઉટડોર PCB સુધી 230 V પહોંચે છે, અને બંનેની સ્ટેટસ LED બ્લિંક કરે છે? બોર્ડનો ફ્યુઝ ઊડ્યો કે ટ્રેક બળ્યો તો નથી, જુઓ; જે બોર્ડ બંધ છે તેને રિપેર કરો કે બદલો. આ કામ ઉસ્તાદ સાથે કરો',
          mr: 'दोन्ही बोर्ड तपासा: इनडोअर आणि आउटडोअर PCB पर्यंत 230 V पोहोचते का, आणि दोघांची स्टेटस LED ब्लिंक करते का? बोर्डचा फ्यूज उडाला किंवा ट्रॅक जळला तर नाही, पाहा; जो बोर्ड बंद आहे तो दुरुस्त करा किंवा बदला. हे काम उस्तादांसोबत करा',
          kn: 'ಎರಡೂ ಬೋರ್ಡ್ ಪರಿಶೀಲಿಸಿ: ಇಂಡೋರ್ ಮತ್ತು ಔಟ್‌ಡೋರ್ PCB ಗೆ 230 V ತಲುಪುತ್ತಿದೆಯೇ, ಎರಡರ ಸ್ಟೇಟಸ್ LED ಬ್ಲಿಂಕ್ ಆಗುತ್ತದೆಯೇ? ಬೋರ್ಡ್ ಫ್ಯೂಸ್ ಹಾರಿದೆಯೇ ಅಥವಾ ಟ್ರ್ಯಾಕ್ ಸುಟ್ಟಿದೆಯೇ ನೋಡಿ; ಕೆಲಸ ಮಾಡದ ಬೋರ್ಡ್ ರಿಪೇರಿ ಮಾಡಿ ಅಥವಾ ಬದಲಿಸಿ. ಈ ಕೆಲಸ ಉಸ್ತಾದ್ ಜೊತೆ ಮಾಡಿ',
        },
        { part: 'pcb', fix: 'replace', expert: true },
      ),
    ],
    source: 'Daikin India error-code list, as summarised by a web search',
  },
  {
    brands: ['daikin'],
    machine: 'ac',
    codes: ['AF'],
    meaning: {
      hinglish: 'aam taur par indoor blower/fan motor ya airflow ki kharabi (ductable unit mein); kuch VRV aur ventilation model mein humidifier ya indoor drain ki kharabi. Daikin alag model line mein AF alag cheez ke liye deta hai, isliye model number dekh lo',
      hi: 'आम तौर पर इनडोर ब्लोअर/फ़ैन मोटर या एयरफ़्लो की ख़राबी (डक्टेबल यूनिट में); कुछ VRV और वेंटिलेशन मॉडल में ह्यूमिडिफ़ायर या इनडोर ड्रेन की ख़राबी। Daikin अलग मॉडल लाइन में AF अलग चीज़ के लिए देता है, इसलिए मॉडल नंबर देख लो',
      en: 'usually an indoor blower/fan motor or airflow fault on ductable units, or a humidifier or indoor drain fault on some VRV and ventilation models. Daikin uses AF for different parts on different model lines, so confirm the model number',
      gu: 'સામાન્ય રીતે ઇન્ડોર બ્લોઅર/ફેન મોટર કે એરફ્લોની ખામી (ડક્ટેબલ યુનિટમાં); કેટલાક VRV અને વેન્ટિલેશન મોડેલમાં હ્યુમિડિફાયર કે ઇન્ડોર ડ્રેનની ખામી. Daikin જુદી મોડેલ લાઇનમાં AF જુદી વસ્તુ માટે વાપરે છે, એટલે મોડેલ નંબર જોઈ લો',
      mr: 'सहसा इनडोअर ब्लोअर/फॅन मोटर किंवा एअरफ्लोचा बिघाड (डक्टेबल युनिटमध्ये); काही VRV आणि व्हेंटिलेशन मॉडेलमध्ये ह्युमिडिफायर किंवा इनडोअर ड्रेनचा बिघाड. Daikin वेगवेगळ्या मॉडेल लाइनमध्ये AF वेगवेगळ्या भागासाठी वापरते, म्हणून मॉडेल नंबर तपासा',
      kn: 'ಸಾಮಾನ್ಯವಾಗಿ ಇಂಡೋರ್ ಬ್ಲೋವರ್/ಫ್ಯಾನ್ ಮೋಟಾರ್ ಅಥವಾ ಏರ್‌ಫ್ಲೋ ದೋಷ (ಡಕ್ಟಬಲ್ ಯುನಿಟ್‌ಗಳಲ್ಲಿ); ಕೆಲವು VRV ಮತ್ತು ವೆಂಟಿಲೇಶನ್ ಮಾದರಿಗಳಲ್ಲಿ ಹ್ಯೂಮಿಡಿಫೈಯರ್ ಅಥವಾ ಇಂಡೋರ್ ಡ್ರೇನ್ ದೋಷ. Daikin ಬೇರೆ ಮಾದರಿ ಸಾಲುಗಳಲ್ಲಿ AF ಅನ್ನು ಬೇರೆ ಭಾಗಗಳಿಗೆ ಬಳಸುತ್ತದೆ, ಆದ್ದರಿಂದ ಮಾದರಿ ಸಂಖ್ಯೆ ಖಚಿತಪಡಿಸಿ',
    },
    steps: [
      step({
        hinglish: 'AC band karo aur chalate mat raho, taaki motor par zor na pade aur paani/drain se nuksaan na ho',
        hi: 'AC बंद करो और चलाते मत रहो, ताकि मोटर पर ज़ोर न पड़े और पानी/ड्रेन से नुक़सान न हो',
        en: 'Switch the AC off and do not keep running it, so the motor is not strained and water from the drain does no damage',
        gu: 'AC બંધ કરો અને ચલાવતા ન રહો, જેથી મોટર પર ભાર ન પડે અને પાણી/ડ્રેનથી નુકસાન ન થાય',
        mr: 'AC बंद करा आणि चालू ठेवू नका, म्हणजे मोटरवर ताण येणार नाही आणि पाणी/ड्रेनमुळे नुकसान होणार नाही',
        kn: 'AC ಆಫ್ ಮಾಡಿ, ಚಾಲೂ ಇಡಬೇಡಿ, ಮೋಟಾರ್ ಮೇಲೆ ಒತ್ತಡ ಬೀಳದಂತೆ ಮತ್ತು ನೀರು/ಡ್ರೇನ್‌ನಿಂದ ಹಾನಿಯಾಗದಂತೆ',
      }),
      step({
        hinglish: 'Exact model number, controller, aur error kis fan speed par aata hai (low/medium) likh lo: AF ka matlab model line par depend karta hai',
        hi: 'सही मॉडल नंबर, कंट्रोलर, और एरर किस फ़ैन स्पीड पर आता है (लो/मीडियम) लिख लो: AF का मतलब मॉडल लाइन पर निर्भर करता है',
        en: 'Note the exact model number, the controller, and the fan speed at which it appears (low or medium): what AF means depends on the model line',
        gu: 'ચોક્કસ મોડેલ નંબર, કંટ્રોલર, અને એરર કઈ ફેન સ્પીડ પર આવે છે (લો/મીડિયમ) લખી લો: AF નો અર્થ મોડેલ લાઇન પર આધાર રાખે છે',
        mr: 'नेमका मॉडेल नंबर, कंट्रोलर, आणि एरर कोणत्या फॅन स्पीडवर येतो (लो/मीडियम) ते लिहून ठेवा: AF चा अर्थ मॉडेल लाइनवर अवलंबून असतो',
        kn: 'ನಿಖರ ಮಾದರಿ ಸಂಖ್ಯೆ, ಕಂಟ್ರೋಲರ್, ಮತ್ತು ಯಾವ ಫ್ಯಾನ್ ವೇಗದಲ್ಲಿ (ಲೋ/ಮೀಡಿಯಮ್) ಎರರ್ ಬರುತ್ತದೆ ಎಂದು ಬರೆದುಕೊಳ್ಳಿ: AF ಅರ್ಥ ಮಾದರಿ ಸಾಲಿನ ಮೇಲೆ ಅವಲಂಬಿತ',
      }),
      step(
        {
          hinglish: 'Indoor blower aur filter: band ya kachre se ruka to nahi, dekho aur saaf karo',
          hi: 'इनडोर ब्लोअर और फ़िल्टर: बंद या कचरे से रुका तो नहीं, देखो और साफ़ करो',
          en: 'The indoor blower and filters: check they are not blocked, and clean them',
          gu: 'ઇન્ડોર બ્લોઅર અને ફિલ્ટર: બંધ કે કચરાથી અટકેલા તો નથી, જુઓ અને સાફ કરો',
          mr: 'इनडोअर ब्लोअर आणि फिल्टर: अडकलेले तर नाहीत, पाहा आणि साफ करा',
          kn: 'ಇಂಡೋರ್ ಬ್ಲೋವರ್ ಮತ್ತು ಫಿಲ್ಟರ್: ಕಟ್ಟಿಕೊಂಡಿಲ್ಲವೇ ನೋಡಿ, ಸ್ವಚ್ಛಗೊಳಿಸಿ',
        },
        { part: 'air_filter', fix: 'clean' },
      ),
      step(
        {
          hinglish: 'Fan motor ka capacitor: kamzor ho toh badlo',
          hi: 'फ़ैन मोटर का कैपेसिटर: कमज़ोर हो तो बदलो',
          en: 'The fan motor capacitor: replace it if it is weak',
          gu: 'ફેન મોટરનું કેપેસિટર: નબળું હોય તો બદલો',
          mr: 'फॅन मोटरचा कॅपॅसिटर: कमकुवत असेल तर बदला',
          kn: 'ಫ್ಯಾನ್ ಮೋಟಾರ್ ಕೆಪಾಸಿಟರ್: ದುರ್ಬಲವಾಗಿದ್ದರೆ ಬದಲಿಸಿ',
        },
        { part: 'capacitor', fix: 'replace' },
      ),
      step(
        {
          hinglish: 'Fan speed relay, motor winding aur indoor PCB ka output test karo: Ustaad ke saath, andaaze se part mat badlo',
          hi: 'फ़ैन स्पीड रिले, मोटर वाइंडिंग और इनडोर PCB का आउटपुट टेस्ट करो: उस्ताद के साथ, अंदाज़े से पार्ट मत बदलो',
          en: 'Test the fan speed relay, the motor windings and the indoor PCB output: with the Ustaad, not by guessing parts',
          gu: 'ફેન સ્પીડ રિલે, મોટર વાઇન્ડિંગ અને ઇન્ડોર PCB નો આઉટપુટ ટેસ્ટ કરો: ઉસ્તાદ સાથે, અંદાજે પાર્ટ ન બદલો',
          mr: 'फॅन स्पीड रिले, मोटर वाइंडिंग आणि इनडोअर PCB चा आउटपुट तपासा: उस्तादांसोबत, अंदाजाने पार्ट बदलू नका',
          kn: 'ಫ್ಯಾನ್ ಸ್ಪೀಡ್ ರಿಲೇ, ಮೋಟಾರ್ ವೈಂಡಿಂಗ್ ಮತ್ತು ಇಂಡೋರ್ PCB ಔಟ್‌ಪುಟ್ ಪರೀಕ್ಷಿಸಿ: ಉಸ್ತಾದ್ ಜೊತೆ, ಊಹೆಯಿಂದ ಪಾರ್ಟ್ ಬದಲಿಸಬೇಡಿ',
        },
        { part: 'fan_motor', fix: 'repair', expert: true },
      ),
      step(
        {
          hinglish: 'VRV/ventilation model ho toh humidifier aur indoor drain dekho: leak ya drain ruka to nahi',
          hi: 'VRV/वेंटिलेशन मॉडल हो तो ह्यूमिडिफ़ायर और इनडोर ड्रेन देखो: लीक या ड्रेन रुका तो नहीं',
          en: 'On a VRV or ventilation model, check the humidifier and the indoor drain for a leak or a blockage',
          gu: 'VRV/વેન્ટિલેશન મોડેલ હોય તો હ્યુમિડિફાયર અને ઇન્ડોર ડ્રેન જુઓ: લીક કે ડ્રેન અટકેલો તો નથી',
          mr: 'VRV/व्हेंटिलेशन मॉडेल असेल तर ह्युमिडिफायर आणि इनडोअर ड्रेन तपासा: गळती किंवा ड्रेन अडकलेला तर नाही',
          kn: 'VRV/ವೆಂಟಿಲೇಶನ್ ಮಾದರಿಯಾದರೆ ಹ್ಯೂಮಿಡಿಫೈಯರ್ ಮತ್ತು ಇಂಡೋರ್ ಡ್ರೇನ್ ನೋಡಿ: ಸೋರಿಕೆ ಅಥವಾ ಡ್ರೇನ್ ಕಟ್ಟಿಕೊಂಡಿಲ್ಲವೇ',
        },
        { part: 'drain_pipe', fix: 'clean' },
      ),
    ],
    source: 'Daikin model-specific service guides (e.g. Snowflake Aircon), with Daikin Global and Daikin India fault details, as summarised by a web search',
  },
  {
    // Door error: what dE means on washing machines across brands (IFB, LG, Samsung); also IFB "door", "dor", "dLEr".
    brands: ['ifb', '*'],
    machine: 'washing_machine',
    codes: ['dE', 'DE', 'door', 'dor', 'dLEr'],
    meaning: {
      hinglish: 'door error: darwaza theek se band ya lock nahi hua, isliye cycle shuru ya aage nahi ho rahi',
      hi: 'डोर एरर: दरवाज़ा ठीक से बंद या लॉक नहीं हुआ, इसलिए साइकिल शुरू या आगे नहीं हो रही',
      en: 'a door error: the door is not properly closed or locked, so the cycle cannot start or continue',
      gu: 'ડોર એરર: દરવાજો બરાબર બંધ કે લોક નથી થયો, એટલે સાયકલ શરૂ કે આગળ નથી થતી',
      mr: 'डोअर एरर: दार नीट बंद किंवा लॉक झालेले नाही, म्हणून सायकल सुरू किंवा पुढे होत नाही',
      kn: 'ಡೋರ್ ಎರರ್: ಬಾಗಿಲು ಸರಿಯಾಗಿ ಮುಚ್ಚಿಲ್ಲ ಅಥವಾ ಲಾಕ್ ಆಗಿಲ್ಲ, ಆದ್ದರಿಂದ ಸೈಕಲ್ ಶುರು ಅಥವಾ ಮುಂದುವರಿಯುತ್ತಿಲ್ಲ',
    },
    steps: [
      step({
        hinglish: 'Door seal ya latch mein kapda, roowan ya chhoti cheez to nahi phansi, dekho',
        hi: 'डोर सील या लैच में कपड़ा, रुआँ या छोटी चीज़ तो नहीं फँसी, देखो',
        en: 'Check that no clothes, lint or small items are caught in the door seal or latch',
        gu: 'ડોર સીલ કે લેચમાં કપડું, રુંવાટી કે નાની વસ્તુ તો નથી ફસાઈ, જુઓ',
        mr: 'डोअर सील किंवा लॅचमध्ये कपडा, धागे किंवा छोटी वस्तू अडकली तर नाही, पाहा',
        kn: 'ಡೋರ್ ಸೀಲ್ ಅಥವಾ ಲ್ಯಾಚ್‌ನಲ್ಲಿ ಬಟ್ಟೆ, ನೂಲು ಅಥವಾ ಚಿಕ್ಕ ವಸ್ತು ಸಿಕ್ಕಿಕೊಂಡಿಲ್ಲವೇ ನೋಡಿ',
      }),
      step({
        hinglish: 'Darwaza poora kholo, phir zor se band karo jab tak "click" na ho',
        hi: 'दरवाज़ा पूरा खोलो, फिर ज़ोर से बंद करो जब तक "क्लिक" न हो',
        en: 'Open the door fully, then push it shut firmly until it clicks',
        gu: 'દરવાજો પૂરો ખોલો, પછી "ક્લિક" થાય ત્યાં સુધી જોરથી બંધ કરો',
        mr: 'दार पूर्ण उघडा, मग "क्लिक" होईपर्यंत घट्ट बंद करा',
        kn: 'ಬಾಗಿಲನ್ನು ಪೂರ್ತಿ ತೆರೆದು, "ಕ್ಲಿಕ್" ಆಗುವವರೆಗೆ ಗಟ್ಟಿಯಾಗಿ ಮುಚ್ಚಿ',
      }),
      step({
        hinglish: 'Power reset: machine band karo, plug nikaal ke 2–5 minute ruko, phir lagao aur chalao',
        hi: 'पावर रीसेट: मशीन बंद करो, प्लग निकालकर 2–5 मिनट रुको, फिर लगाओ और चलाओ',
        en: 'Power reset: switch off, unplug it for 2–5 minutes, plug it back in and try again',
        gu: 'પાવર રીસેટ: મશીન બંધ કરો, પ્લગ કાઢીને 2–5 મિનિટ રાહ જુઓ, પછી લગાવીને ચાલુ કરો',
        mr: 'पॉवर रीसेट: मशीन बंद करा, प्लग काढून 2–5 मिनिटे थांबा, मग लावून चालू करा',
        kn: 'ಪವರ್ ರೀಸೆಟ್: ಯಂತ್ರ ಆಫ್ ಮಾಡಿ, ಪ್ಲಗ್ ತೆಗೆದು 2–5 ನಿಮಿಷ ಕಾಯಿರಿ, ನಂತರ ಹಾಕಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
      }),
      step(
        {
          hinglish: 'Machine level par hai, dekho: tedhi body se door latch line se hat jaata hai',
          hi: 'मशीन लेवल पर है, देखो: टेढ़ी बॉडी से डोर लैच लाइन से हट जाता है',
          en: 'Check the machine stands level on a flat floor: a twisted cabinet pulls the door latch out of line',
          gu: 'મશીન લેવલમાં છે, જુઓ: વાંકી બોડીથી ડોર લેચ લાઇનમાંથી ખસી જાય છે',
          mr: 'मशीन लेव्हलमध्ये आहे का, पाहा: वाकड्या बॉडीमुळे डोअर लॅच रेषेबाहेर जाते',
          kn: 'ಯಂತ್ರ ಸಮತಟ್ಟಾಗಿ ನಿಂತಿದೆಯೇ ನೋಡಿ: ತಿರುಚಿದ ಕ್ಯಾಬಿನೆಟ್ ಡೋರ್ ಲ್ಯಾಚ್ ಅನ್ನು ಸಾಲಿನಿಂದ ತಪ್ಪಿಸುತ್ತದೆ',
        },
        { part: 'stand', fix: 'level' },
      ),
      step(
        {
          hinglish: 'Phir bhi aaye toh door lock switch/assembly, uski wiring ya control board: Ustaad ke saath. Atke darwaze ko zabardasti mat kholo',
          hi: 'फिर भी आए तो डोर लॉक स्विच/असेंबली, उसकी वायरिंग या कंट्रोल बोर्ड: उस्ताद के साथ। अटके दरवाज़े को ज़बरदस्ती मत खोलो',
          en: 'If it stays, the door lock switch or assembly, its wiring, or the control board: with the Ustaad. Do not force a jammed door open',
          gu: 'તો પણ રહે તો ડોર લોક સ્વીચ/એસેમ્બલી, તેની વાયરિંગ કે કંટ્રોલ બોર્ડ: ઉસ્તાદ સાથે. અટકેલો દરવાજો જોરથી ન ખોલો',
          mr: 'तरीही राहिला तर डोअर लॉक स्विच/असेंब्ली, त्याची वायरिंग किंवा कंट्रोल बोर्ड: उस्तादांसोबत. अडकलेले दार जबरदस्तीने उघडू नका',
          kn: 'ಇನ್ನೂ ಇದ್ದರೆ ಡೋರ್ ಲಾಕ್ ಸ್ವಿಚ್/ಅಸೆಂಬ್ಲಿ, ಅದರ ವೈರಿಂಗ್ ಅಥವಾ ಕಂಟ್ರೋಲ್ ಬೋರ್ಡ್: ಉಸ್ತಾದ್ ಜೊತೆ. ಸಿಕ್ಕಿಕೊಂಡ ಬಾಗಿಲನ್ನು ಬಲವಂತವಾಗಿ ತೆರೆಯಬೇಡಿ',
        },
        { part: 'door_switch', fix: 'replace' },
      ),
    ],
    source: 'IFB Appliances and service guides (e.g. swiftappliances.in), as summarised by a web search; LG and Samsung use dE for the door too',
  },
  ...MORE_CODES,
];

const norm = (code: string) => code.toUpperCase().replace(/[\s-]/g, '');

/**
 * The known entry for this machine and code: the brand's own when the brand
 * was said, or, with no brand, the one brand that uses that code on that
 * machine (it is then named in the reply).
 */
/** How much the error-code chart holds, for the landing page: codes, the steps to check them, and brands. */
export function codeCounts(): { codes: number; steps: number; brands: number } {
  return {
    codes: CODES.length,
    steps: CODES.reduce((n, c) => n + c.steps.length, 0),
    brands: new Set(CODES.flatMap((c) => c.brands).filter((b) => b !== '*')).size,
  };
}

export function findCode(machine: MachineId, brand: string | undefined, code: string): CodeEntry | undefined {
  const want = norm(code);
  const matches = CODES.filter((e) => e.machine === machine && e.codes.some((c) => norm(c) === want));
  // "*": a code that means the same on every brand of that machine (dE, the door, on washing machines).
  const any = matches.find((e) => e.brands.includes('*'));
  if (brand) return matches.find((e) => e.brands.includes(brand)) ?? any;
  if (any) return any;
  const brands = new Set(matches.flatMap((e) => e.brands));
  return brands.size === 1 ? matches[0] : undefined;
}

/** A known code as a guide entry: its meaning first, then its own checks, two at a time. */
export function codeGuide(machine: MachineId, brand: string | undefined, code: string): { key: string; entry: GuideEntry } | undefined {
  const found = findCode(machine, brand, code);
  if (!found) return undefined;
  return {
    key: `${machine}:code:${found.brands[0]}:${norm(code)}`,
    // The brand is named from the code only when the code belongs to one brand.
    entry: { causes: found.steps, meaning: found.meaning, source: found.source, brand: found.brands.includes('*') ? brand : found.brands[0] },
  };
}
