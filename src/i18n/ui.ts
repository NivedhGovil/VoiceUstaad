import { isExtraLang, type BaseLang, type Lang } from '../domain/types';
import { LOCALE_UI } from './locales/registry';
import { S2 } from './ui2';
import { S3 } from './ui3';
import { S4 } from './ui4';
import { S5 } from './ui5';
import { S6 } from './ui6';
import { S7 } from './ui7';

/**
 * Interface text in Hinglish, Hindi and English. Written to be said the way
 * a technician would say it, not translated word for word.
 */
const S1 = {
  // --- roles and navigation ---
  'role.technician': ['Technician', 'टेक्नीशियन', 'Technician'],
  'role.ustaad': ['Ustaad', 'उस्ताद', 'Ustaad'],
  'role.owner': ['Owner', 'मालिक', 'Owner'],
  'nav.technician': ['Technician', 'टेक्नीशियन', 'Technician'],
  'nav.ustaad': ['Ustaad', 'उस्ताद', 'Ustaad'],
  'nav.records': ['Records', 'रिकॉर्ड', 'Records'],
  'nav.setup': ['Setup', 'सेटअप', 'Setup'],

  // --- login portal ---
  'login.title': ['Login', 'लॉगिन', 'Log in'],
  'login.sub': ['Apna naam chuniye aur shuru kijiye.', 'अपना नाम चुनिए और शुरू कीजिए।', 'Choose your name to begin.'],
  'login.role': ['Main hoon', 'मैं हूँ', 'I am'],
  'login.name.technician': ['Technician ka naam', 'टेक्नीशियन का नाम', 'Technician name'],
  'login.name.ustaad': ['Ustaad ka naam', 'उस्ताद का नाम', 'Ustaad name'],
  'login.name.owner': ['Owner ka naam', 'मालिक का नाम', 'Owner name'],
  'login.choose': ['Naam chuniye', 'नाम चुनिए', 'Choose a name'],
  'login.ustaads': ['Aapke Ustaad, machine ke hisaab se', 'आपके उस्ताद, मशीन के हिसाब से', 'Your Ustaad for each machine'],
  'login.ustaads.hint': [
    'Ustaad har product ke liye alag ho sakte hain. Sawaal aur naya fix usi machine ke Ustaad ko jaata hai. Zaroorat ho toh badlo.',
    'उस्ताद हर प्रोडक्ट के लिए अलग हो सकते हैं। सवाल और नया फ़िक्स उसी मशीन के उस्ताद को जाता है। ज़रूरत हो तो बदलें।',
    'The Ustaad varies by product. A question or a new fix goes to the Ustaad for that machine. Change any of them if you need to.',
  ],
  'login.covers': ['Aap in machines ke Ustaad hain', 'आप इन मशीनों के उस्ताद हैं', 'You are the Ustaad for'],
  'login.covers.none': ['Abhi koi machine nahi', 'अभी कोई मशीन नहीं', 'No machine yet'],
  'login.start': ['Shuru karo', 'शुरू करें', 'Start'],
  'login.noPassword': [
    'Password nahi hai. Naye naam {owner} Setup page par jodte hain.',
    'पासवर्ड नहीं है। नए नाम {owner} Setup पेज पर जोड़ते हैं।',
    'There is no password. {owner} adds new names on the Setup page.',
  ],
  'login.logout': ['Logout', 'लॉगआउट', 'Log out'],

  // --- owner's setup page ---
  'setup.title': ['Shop setup', 'दुकान का सेटअप', 'Shop setup'],
  'setup.sub': [
    'Naye technician aur Ustaad yahan jodo, aur batao kaun si machine kaun Ustaad dekhta hai.',
    'नए टेक्नीशियन और उस्ताद यहाँ जोड़ें, और बताएँ कौन सी मशीन कौन उस्ताद देखता है।',
    'Add new technicians and Ustaads here, and say which Ustaad covers which machine.',
  ],
  'setup.technicians': ['Technician', 'टेक्नीशियन', 'Technicians'],
  'setup.ustaads': ['Ustaad', 'उस्ताद', 'Ustaads'],
  'setup.addTechnician': ['Naya technician jodo', 'नया टेक्नीशियन जोड़ें', 'Add a technician'],
  'setup.addUstaad': ['Naya Ustaad jodo', 'नया उस्ताद जोड़ें', 'Add an Ustaad'],
  'setup.byMachine': ['Kaun si machine, kaun Ustaad', 'कौन सी मशीन, कौन उस्ताद', 'Which Ustaad covers which machine'],
  'setup.byMachine.hint': [
    'Sawaal aur naye fix isi list ke hisaab se jaate hain. Technician login par apne liye badal sakta hai.',
    'सवाल और नए फ़िक्स इसी लिस्ट के हिसाब से जाते हैं। टेक्नीशियन लॉगिन पर अपने लिए बदल सकता है।',
    'Questions and new fixes follow this list. A technician can choose differently for themselves at login.',
  ],
  'setup.remove': ['Hatao', 'हटाएँ', 'Remove'],
  'setup.remove.confirm': ['Pakka hatao?', 'पक्का हटाएँ?', 'Really remove?'],
  'setup.removed': ['{name} ko hata diya. Purana record rahega.', '{name} को हटा दिया। पुराना रिकॉर्ड रहेगा।', '{name} removed. Their past records stay.'],
  'setup.remove.lastUstaad': ['Kam se kam ek Ustaad chahiye.', 'कम से कम एक उस्ताद चाहिए।', 'The shop needs at least one Ustaad.'],
  'setup.remove.lastTechnician': ['Kam se kam ek technician chahiye.', 'कम से कम एक टेक्नीशियन चाहिए।', 'The shop needs at least one technician.'],
  'setup.remove.owner': ['Owner ko hataya nahi ja sakta.', 'मालिक को हटाया नहीं जा सकता।', 'The owner cannot be removed.'],
  'setup.person.edit': ['Vyakti badlo', 'व्यक्ति बदलें', 'Edit person'],
  'setup.person.covers': ['Ye machines dekhenge', 'ये मशीनें देखेंगे', 'Machines this Ustaad covers'],
  'setup.person.covers.hint': [
    'Chuni hui machines ke sawaal aur naye fix inke paas aayenge.',
    'चुनी हुई मशीनों के सवाल और नए फ़िक्स इनके पास आएँगे।',
    'Questions and new fixes for the chosen machines will come to this Ustaad.',
  ],
  'setup.added': ['{name} jud gaye. Ab login par dikhenge.', '{name} जुड़ गए। अब लॉगिन पर दिखेंगे।', '{name} added. They now appear at login.'],
  'setup.saved': ['{name} save ho gaya.', '{name} सेव हो गया।', '{name} saved.'],
  'lang.hinglish': ['Hinglish', 'Hinglish', 'Hinglish'],
  'lang.hi': ['हिन्दी', 'हिन्दी', 'हिन्दी (Hindi)'],
  'lang.en': ['English', 'English', 'English'],

  // --- header ---
  'menu.title': ['Menu', 'मेन्यू', 'Menu'],
  'menu.demo': ['Demo guide', 'डेमो गाइड', 'Demo guide'],
  'menu.shop': ['Shop settings', 'दुकान की सेटिंग', 'Shop settings'],
  'menu.profile': ['Meri profile', 'मेरी प्रोफ़ाइल', 'My profile'],
  'menu.voice': ['Voice status', 'वॉइस स्टेटस', 'Voice status'],
  'menu.reset': ['Demo data reset', 'डेमो डेटा रीसेट', 'Reset demo data'],
  'sound.on': ['Awaaz chalu hai', 'आवाज़ चालू है', 'Voice replies on'],
  'sound.off': ['Awaaz band hai', 'आवाज़ बंद है', 'Voice replies off'],
  'switch.user': ['Vyakti badlo', 'व्यक्ति बदलें', 'Switch person'],
  'close': ['Band karo', 'बंद करें', 'Close'],
  'save': ['Save', 'सेव करें', 'Save'],
  'cancel': ['Rehne do', 'रहने दें', 'Cancel'],
  'copy': ['Copy', 'कॉपी', 'Copy'],
  'copied': ['Copy ho gaya', 'कॉपी हो गया', 'Copied'],
  'share': ['Share', 'शेयर', 'Share'],
  'delete': ['Hatao', 'हटाएँ', 'Remove'],
  'optional': ['zaroori nahi', 'ज़रूरी नहीं', 'optional'],

  // --- banners ---
  'banner.offline': [
    'Internet nahi hai. Bolkar nahi chalega: button dabao ya likho. Shop ka record phone mein hi hai.',
    'इंटरनेट नहीं है। बोलकर नहीं चलेगा: बटन दबाएँ या लिखें। दुकान का रिकॉर्ड फ़ोन में ही है।',
    'You are offline. Speech will not work: tap buttons or type. The shop record is on this phone.',
  ],
  'banner.storage': [
    'Ye browser data save nahi kar pa raha. Page band karte hi sab chala jayega.',
    'यह ब्राउज़र डेटा सेव नहीं कर पा रहा। पेज बंद करते ही सब चला जाएगा।',
    'This browser cannot save data. Everything will be lost when the page closes.',
  ],
  'banner.noHindiVoice': [
    'Is device mein Hindi awaaz nahi hai, isliye English awaaz padh rahi hai.',
    'इस डिवाइस में हिन्दी आवाज़ नहीं है, इसलिए English आवाज़ पढ़ रही है।',
    'This device has no Hindi voice, so an English voice is reading.',
  ],
  'banner.noTts': [
    'Is browser mein awaaz nahi nikalti. Jawab screen par padho.',
    'इस ब्राउज़र में आवाज़ नहीं निकलती। जवाब स्क्रीन पर पढ़ें।',
    'This browser cannot speak. Read the reply on screen.',
  ],

  // --- composer ---
  'bolo': ['Bolo', 'बोलें', 'Speak'],
  'bolo.stop': ['Ruko', 'रुकें', 'Stop'],
  'mic.chip': ['Mic: {lang}', 'माइक: {lang}', 'Mic: {lang}'],
  'mic.chip.title': [
    'Mic kis bhasha mein sune. Galat sun raha ho toh dabakar badlo.',
    'माइक किस भाषा में सुने। ग़लत सुन रहा हो तो दबाकर बदलें।',
    'The language the microphone listens in. Tap to change it if words are heard wrong.',
  ],
  'composer.placeholder': ['Yahan bolo ya likho…', 'यहाँ बोलें या लिखें…', 'Speak or type here…'],
  'composer.send': ['Bhejo', 'भेजें', 'Send'],
  'composer.clear': ['Mitao', 'मिटाएँ', 'Clear'],
  'status.idle': [
    'Bolo dabao, ya Wispr Flow se seedha bolo',
    'बोलें दबाएँ, या Wispr Flow से सीधे बोलें',
    'Tap Speak, or dictate straight in with Wispr Flow',
  ],
  'status.listening': ['Sun raha hoon…', 'सुन रहा हूँ…', 'Listening…'],
  'status.heard': ['Suna. Bhej raha hoon…', 'सुना। भेज रहा हूँ…', 'Heard. Sending…'],
  'status.sending': ['Ruk gaye toh bhej dunga…', 'रुकते ही भेज दूँगा…', 'Sending when you stop…'],
  'status.thinking': ['Samajh raha hoon…', 'समझ रहा हूँ…', 'Working it out…'],
  'status.speaking': ['Bol raha hoon…', 'बोल रहा हूँ…', 'Speaking…'],
  'status.quiet': ['Chup', 'चुप', 'Stop'],
  'status.replay': ['Dobara suno', 'दोबारा सुनें', 'Hear again'],
  'heard.nothing': ['(kuch sunai nahi diya)', '(कुछ सुनाई नहीं दिया)', '(nothing heard)'],
  'mic.denied': [
    'Mic ki ijazat nahi mili. Browser mein mic allow karo, ya yahan likho, ya button dabao.',
    'माइक की इजाज़त नहीं मिली। ब्राउज़र में माइक allow करें, या यहाँ लिखें, या बटन दबाएँ।',
    'Microphone permission was not given. Allow the mic in your browser, or type, or tap the buttons.',
  ],
  'mic.unsupported': [
    'Is browser mein bolkar likhna nahi chalta. Chrome kholo, ya Wispr Flow / keyboard ke mic se bolo, ya likho.',
    'इस ब्राउज़र में बोलकर लिखना नहीं चलता। Chrome खोलें, या Wispr Flow / कीबोर्ड के माइक से बोलें, या लिखें।',
    'This browser has no speech recognition. Open Chrome, dictate with Wispr Flow or your keyboard mic, or type.',
  ],
  'mic.insecure': [
    'Mic sirf https ya localhost par chalta hai. Tab tak likho ya button dabao.',
    'माइक सिर्फ़ https या localhost पर चलता है। तब तक लिखें या बटन दबाएँ।',
    'The mic only works on https or localhost. Type or tap the buttons meanwhile.',
  ],
  'mic.nomic': ['Mic nahi mila. Likho ya button dabao.', 'माइक नहीं मिला। लिखें या बटन दबाएँ।', 'No microphone found. Type or tap the buttons.'],
  'mic.network': [
    'Speech service tak nahi pahunch paya. Internet dekho, ya likho, ya button dabao.',
    'स्पीच सर्विस तक नहीं पहुँच पाया। इंटरनेट देखें, या लिखें, या बटन दबाएँ।',
    'Could not reach the speech service. Check the internet, or type, or tap the buttons.',
  ],
  'mic.lang': [
    'Ye bhasha is browser mein nahi suni jaati. Profile mein mic ki bhasha badlo.',
    'यह भाषा इस ब्राउज़र में नहीं सुनी जाती। प्रोफ़ाइल में माइक की भाषा बदलें।',
    'This browser cannot listen in that language. Change the mic language in your profile.',
  ],
  'mic.unknown': ['Mic chalu nahi hua. Likho ya button dabao.', 'माइक चालू नहीं हुआ। लिखें या बटन दबाएँ।', 'The mic did not start. Type or tap the buttons.'],

  // --- how a line arrived ---
  'src.mic': ['Mic', 'माइक', 'Mic'],
  'src.mic.title': ['Browser speech recognition se suna', 'ब्राउज़र स्पीच रिकग्निशन से सुना', 'Heard by browser speech recognition'],
  'src.dictation': ['Dictation', 'डिक्टेशन', 'Dictation'],
  'src.dictation.title': ['Wispr Flow, keyboard mic ya paste', 'Wispr Flow, कीबोर्ड माइक या पेस्ट', 'Wispr Flow, keyboard mic or paste'],
  'src.typed': ['Likha', 'लिखा', 'Typed'],
  'src.sample': ['Sample', 'सैंपल', 'Sample'],
  'src.sample.title': ['Demo ka sample button, asli awaaz nahi', 'डेमो का सैंपल बटन, असली आवाज़ नहीं', 'Demo sample button, not real speech'],
  'src.tap': ['Button', 'बटन', 'Tapped'],
  'understood': ['Samjha', 'समझा', 'Understood'],

  // --- technician screen ---
  'hero.title': ['Kya dikkat hai? Bolo.', 'क्या दिक्कत है? बोलें।', 'What is the fault? Just say it.'],
  'hero.sub': [
    'Machine aur dikkat ek line mein bolo. Kaam ho jaaye toh ek line mein job bolo.',
    'मशीन और दिक्कत एक लाइन में बोलें। काम हो जाए तो एक लाइन में जॉब बोलें।',
    'Say the machine and the fault in one line. When the job is done, log it in one line.',
  ],
  'hero.source': [
    'Jawab sirf is shop ke pakke record se aata hai.',
    'जवाब सिर्फ़ इस दुकान के पक्के रिकॉर्ड से आता है।',
    "Answers come only from this shop's confirmed records.",
  ],
  'openJob': ['Khula kaam', 'खुला काम', 'Open job'],
  'samples.label': ['Aise bolo', 'ऐसे बोलें', 'Try saying'],
  'samples.toggle': ['Sample lines', 'सैंपल लाइनें', 'Sample lines'],
  'tap.title': ['Button se batao', 'बटन से बताएँ', 'Tell me with buttons'],
  'tap.machine': ['Kaunsi machine?', 'कौन सी मशीन?', 'Which machine?'],
  'answer.label': ['Jawab do', 'जवाब दें', 'Answer'],

  // --- diagnosis card ---
  'diag.fromRecords': ['Shop ke record se', 'दुकान के रिकॉर्ड से', 'From shop records'],
  'diag.fromUstaad': ['{name} ke jawab se', '{name} के जवाब से', "From {name}'s answer"],
  'diag.safety': ['Pehle suraksha', 'पहले सुरक्षा', 'Safety first'],
  'diag.trained': [
    'High voltage. Sirf trained technician kholein. Shak ho toh {name} se poochho.',
    'हाई वोल्टेज। सिर्फ़ ट्रेंड टेक्नीशियन खोलें। शक हो तो {name} से पूछें।',
    'High voltage. Only a trained technician should open this. If unsure, ask {name}.',
  ],
  'diag.checkFirst': ['Pehle ye check karo', 'पहले यह चेक करें', 'Check this first'],
  'diag.alsoSeen': ['Ye bhi nikla', 'यह भी निकला', 'Also seen'],
  'diag.ruledOut': ['theek nikla', 'ठीक निकला', 'ruled out'],
  'diag.recheck': ['{name} dobara check kar rahe hain', '{name} दोबारा चेक कर रहे हैं', '{name} is checking this again'],
  'diag.tip': ['{name} ki tip', '{name} की टिप', "{name}'s tip"],
  'diag.answer': ['{name} ka jawab', '{name} का जवाब', "{name}'s answer"],
  'diag.bill': ['Bill lagbhag', 'बिल लगभग', 'Usual bill'],
  'diag.part': ['Part ka daam', 'पार्ट का दाम', 'Part price'],
  'diag.why': ['Kyun? {n} job dekho', 'क्यों? {n} जॉब देखें', 'Why? See the {n} jobs'],
  'diag.hide': ['Chhupao', 'छिपाएँ', 'Hide'],
  'diag.notGuarantee': [
    'Ye pichhle kaam ka record hai, guarantee nahi. Badalne se pehle check karo.',
    'यह पिछले काम का रिकॉर्ड है, गारंटी नहीं। बदलने से पहले चेक करें।',
    'This is a record of past jobs, not a guarantee. Check before you replace anything.',
  ],
  'diag.fix': ['Fix', 'फ़िक्स', 'Fix'],
  'diag.record': ['Record', 'रिकॉर्ड', 'Record'],
  'diag.noJobs': ['Is par abhi koi verified job nahi hai.', 'इस पर अभी कोई वेरिफ़ाइड जॉब नहीं है।', 'No verified job on this yet.'],

  // --- job ---
  'job.check': ['Save se pehle dekh lo', 'सेव से पहले देख लें', 'Check before saving'],
  'job.customer': ['Customer', 'ग्राहक', 'Customer'],
  'job.machine': ['Machine', 'मशीन', 'Machine'],
  'job.fault': ['Dikkat', 'दिक्कत', 'Fault'],
  'job.work': ['Kaam', 'काम', 'Work done'],
  'job.amount': ['Paisa', 'पैसा', 'Amount'],
  'job.warranty': ['Warranty', 'वारंटी', 'Warranty'],
  'job.technician': ['Technician', 'टेक्नीशियन', 'Technician'],
  'job.statement': ['Technician ne kaha', 'टेक्नीशियन ने कहा', 'Technician said'],
  'job.source': ['Kaise aaya', 'कैसे आया', 'How it arrived'],
  'job.notSaid': ['nahi bola', 'नहीं बोला', 'not said'],
  'job.saved': ['Job save ho gaya', 'जॉब सेव हो गया', 'Job saved'],
  'job.undo': ['Galti se hua? Undo', 'ग़लती से हुआ? वापस लें', 'Saved by mistake? Undo'],
  'job.outputs': ['Ek line, chaar kaam', 'एक लाइन, चार काम', 'One line, four outputs'],
  'job.newFix': [
    'Ye fix abhi {name} ke approval ka intezaar kar raha hai. Aapka kaam poora: bill tayyar hai.',
    'यह फ़िक्स अभी {name} के अप्रूवल का इंतज़ार कर रहा है। आपका काम पूरा: बिल तैयार है।',
    'This fix is waiting for {name} to approve it. Your part is done: the bill is ready.',
  ],
  'job.rejectedFix': [
    'Ye fix {name} ne pehle reject kiya tha. Job save hai, par record mein verified nahi ginega.',
    'यह फ़िक्स {name} ने पहले रिजेक्ट किया था। जॉब सेव है, पर रिकॉर्ड में वेरिफ़ाइड नहीं गिनेगा।',
    '{name} rejected this fix earlier. The job is saved but does not count as verified.',
  ],
  'tile.bill': ['WhatsApp bill', 'WhatsApp बिल', 'WhatsApp bill'],
  'tile.bill.upi': ['UPI link ke saath', 'UPI लिंक के साथ', 'with UPI link'],
  'tile.bill.noUpi': ['UPI ID set nahi', 'UPI ID सेट नहीं', 'UPI ID not set'],
  'tile.hisaab': ['Hisaab & warranty', 'हिसाब और वारंटी', 'Hisaab & warranty'],
  'tile.hisaab.none': ['Warranty record nahi', 'वारंटी रिकॉर्ड नहीं', 'Warranty not recorded'],
  'tile.skill': ['Skill log', 'स्किल लॉग', 'Skill log'],
  'tile.card': ['Diagnostic card', 'डायग्नोस्टिक कार्ड', 'Diagnostic card'],
  'status.open': ['Khula', 'खुला', 'Open'],
  'status.verified': ['Verified', 'वेरिफ़ाइड', 'Verified'],
  'status.pending': ['Approval baaki', 'अप्रूवल बाक़ी', 'Awaiting approval'],
  'status.rejected': ['Reject', 'रिजेक्ट', 'Rejected'],
  'status.approved': ['Pakka', 'पक्का', 'Approved'],
  'status.none': ['Record nahi', 'रिकॉर्ड नहीं', 'No record'],
  'status.answered': ['Jawab diya', 'जवाब दिया', 'Answered'],
  'status.waiting': ['Jawab baaki', 'जवाब बाक़ी', 'Waiting for answer'],
  'status.done': ['Poora', 'पूरा', 'Completed'],

  // --- bill sheet ---
  'bill.send': ['WhatsApp par bhejo', 'WhatsApp पर भेजें', 'Send on WhatsApp'],
  'bill.pay': ['UPI app kholo', 'UPI ऐप खोलें', 'Open UPI app'],
  'bill.noUpi': [
    'UPI ID set nahi hai, isliye payment link nahi bana. Koi ID khud se nahi banayi jaati.',
    'UPI ID सेट नहीं है, इसलिए पेमेंट लिंक नहीं बना। कोई ID ख़ुद से नहीं बनाई जाती।',
    'No UPI ID is set, so there is no payment link. A payment ID is never made up.',
  ],
  'bill.addUpi': ['Shop ki UPI ID daalo', 'दुकान की UPI ID डालें', "Add the shop's UPI ID"],
  'bill.phone': ['Customer ka WhatsApp number', 'ग्राहक का WhatsApp नंबर', "Customer's WhatsApp number"],
  'bill.phone.hint': [
    'Khaali chhodo toh WhatsApp khud poochhega kise bhejna hai.',
    'ख़ाली छोड़ें तो WhatsApp ख़ुद पूछेगा किसे भेजना है।',
    'Leave empty and WhatsApp will ask who to send it to.',
  ],
  'bill.name': ['Customer ka naam', 'ग्राहक का नाम', "Customer's name"],
  'bill.preview': ['Customer ko ye message jayega', 'ग्राहक को यह मैसेज जाएगा', 'The customer will get this message'],

  // --- hisaab sheet ---
  'hisaab.title': ['Hisaab & warranty entry', 'हिसाब और वारंटी एंट्री', 'Hisaab & warranty entry'],
  'hisaab.payment': ['Paisa kaise mila?', 'पैसा कैसे मिला?', 'How was it paid?'],
  'hisaab.cash': ['Cash', 'कैश', 'Cash'],
  'hisaab.upi': ['UPI', 'UPI', 'UPI'],
  'hisaab.due': ['Baaki hai', 'बाक़ी है', 'Still due'],
  'hisaab.notRecorded': ['record nahi hua', 'रिकॉर्ड नहीं हुआ', 'not recorded'],
  'hisaab.warranty': ['Part ki warranty', 'पार्ट की वारंटी', 'Part warranty'],
  'hisaab.warranty.hint': [
    'Jo bola ya chuna gaya wahi likha jaata hai. Warranty khud se nahi maani jaati.',
    'जो बोला या चुना गया वही लिखा जाता है। वारंटी ख़ुद से नहीं मानी जाती।',
    'Only what was said or chosen is recorded. A warranty is never assumed.',
  ],
  'hisaab.until': ['{date} tak', '{date} तक', 'until {date}'],
  'warranty.0': ['Nahi', 'नहीं', 'None'],
  'warranty.1': ['1 mahina', '1 महीना', '1 month'],
  'warranty.3': ['3 mahine', '3 महीने', '3 months'],
  'warranty.6': ['6 mahine', '6 महीने', '6 months'],
  'warranty.12': ['1 saal', '1 साल', '1 year'],

  // --- skill log ---
  'skill.title': ['Skill log', 'स्किल लॉग', 'Skill log'],
  'skill.summary': ['{name}: {done} job, {verified} verified', '{name}: {done} जॉब, {verified} वेरिफ़ाइड', '{name}: {done} jobs, {verified} verified'],
  'skill.line': ['Is job ki line', 'इस जॉब की लाइन', 'This job'],
  'skill.all': ['Poora log', 'पूरा लॉग', 'Full log'],

  // --- ustaad screen ---
  'ustaad.waiting': ['{n} baaki', '{n} बाक़ी', '{n} waiting'],
  'ustaad.none': ['Kuch baaki nahi', 'कुछ बाक़ी नहीं', 'Nothing waiting'],
  'ustaad.queue': ['Baaki', 'बाक़ी', 'Waiting'],
  'ustaad.decided': ['Ho chuke', 'हो चुके', 'Decided'],
  'ustaad.newFix': ['Naya fix', 'नया फ़िक्स', 'New fix'],
  'ustaad.question': ['Sawaal', 'सवाल', 'Question'],
  'ustaad.recheck': ['Dobara check', 'दोबारा चेक', 'Re-check'],
  'ustaad.repeats': ['{n} baar customer wapas aaya', '{n} बार ग्राहक वापस आया', 'customer came back {n} times'],
  'ustaad.tipHint': [
    'Koi tip? Bol do, wapas padhkar "yes" par save hogi. Nahi toh Next.',
    'कोई टिप? बोल दें, वापस पढ़कर "yes" पर सेव होगी। नहीं तो Next।',
    'Any tip? Say it: it is read back and saved on "yes". Otherwise tap Next.',
  ],
  'ustaad.answerHint': [
    'Jawab bol do. Wapas padhkar "yes" par {name} ko jayega.',
    'जवाब बोल दें। वापस पढ़कर "yes" पर {name} को जाएगा।',
    'Say your answer. It is read back and goes to {name} on "yes".',
  ],
  'ustaad.jobs': ['{n} job is fix se jude hain', '{n} जॉब इस फ़िक्स से जुड़े हैं', '{n} jobs use this fix'],
  'ustaad.empty.title': ['Sab ho gaya', 'सब हो गया', 'All done'],
  'ustaad.empty.sub': [
    'Naya fix ya sawaal aate hi yahan dikhega aur bolkar sunaya jayega.',
    'नया फ़िक्स या सवाल आते ही यहाँ दिखेगा और बोलकर सुनाया जाएगा।',
    'A new fix or question will show up here and be read out.',
  ],
  'ustaad.tip': ['Tip', 'टिप', 'Tip'],
  'ustaad.answerText': ['Jawab', 'जवाब', 'Answer'],
  'ustaad.checked': ['Check ho chuka', 'चेक हो चुका', 'Already checked'],
  'ustaad.webTried': ['Internet ne ye bataya tha', 'इंटरनेट ने यह बताया था', 'What the internet suggested'],

  // --- internet answers ---
  'web.chip': ['Internet se · pakka record nahi', 'इंटरनेट से · पक्का रिकॉर्ड नहीं', 'From the internet · not a confirmed record'],
  'web.sources': ['Kahan se mila', 'कहाँ से मिला', 'Where this comes from'],
  'web.note': [
    'Ye internet se mila hai. Is shop ka verified record nahi hai, aur ginti mein nahi aata. Shak ho toh {name} se poochho.',
    'यह इंटरनेट से मिला है। इस दुकान का वेरिफ़ाइड रिकॉर्ड नहीं है, और गिनती में नहीं आता। शक हो तो {name} से पूछें।',
    "This comes from the internet. It is not this shop's verified record and is never counted as one. If in doubt, ask {name}.",
  ],
  'web.searching': ['Internet par dhoondh raha hoon…', 'इंटरनेट पर ढूँढ रहा हूँ…', 'Searching the internet…'],
  'voice.web': ['Internet se jawab', 'इंटरनेट से जवाब', 'Internet answers'],
  'voice.web.body': [
    'Jab shop ke record mein jawab nahi hota, tab app internet par dhoondhta hai, aur saaf batata hai ki jawab internet se hai.',
    'जब दुकान के रिकॉर्ड में जवाब नहीं होता, तब ऐप इंटरनेट पर ढूँढता है, और साफ़ बताता है कि जवाब इंटरनेट से है।',
    'When the shop has no record, the app looks on the internet and says clearly that the answer comes from there.',
  ],
  'voice.web.on': ['Chalu hai', 'चालू है', 'On'],
  'voice.web.off': ['Band hai: server par key nahi lagi', 'बंद है: सर्वर पर key नहीं लगी', 'Off: no key is set on the server'],
  'voice.web.offline': ['Abhi offline', 'अभी ऑफ़लाइन', 'Offline right now'],
  'ustaad.open': ['Kholo', 'खोलें', 'Open'],

  // --- escalation ---
  'esc.sent': ['{name} ke paas gaya', '{name} के पास गया', 'Sent to {name}'],
  'esc.wait': ['Jawab aane tak part mat badlo.', 'जवाब आने तक पार्ट मत बदलो।', 'Do not replace any part until the answer comes.'],
  'word.added': ['Shop ki list mein jud gaya', 'दुकान की लिस्ट में जुड़ गया', "Added to the shop's word list"],
  'word.means': ['matlab', 'मतलब', 'means'],

  // --- records ---
  'rec.jobs': ['Jobs', 'जॉब', 'Jobs'],
  'rec.fixes': ['Fixes', 'फ़िक्स', 'Fixes'],
  'rec.questions': ['Sawaal', 'सवाल', 'Questions'],
  'rec.hisaab': ['Hisaab', 'हिसाब', 'Hisaab'],
  'rec.skills': ['Skill log', 'स्किल लॉग', 'Skill log'],
  'rec.words': ['Shabd', 'शब्द', 'Words'],
  'rec.search': ['Dhoondo: machine, brand, part, naam, bill…', 'ढूँढें: मशीन, ब्रांड, पार्ट, नाम, बिल…', 'Search: machine, brand, part, name, bill…'],
  'rec.allMachines': ['Sab machine', 'सब मशीन', 'All machines'],
  'rec.allBrands': ['Sab brand', 'सब ब्रांड', 'All brands'],
  'rec.allTechs': ['Sab log', 'सब लोग', 'Everyone'],
  'rec.allStatus': ['Sab status', 'सब स्टेटस', 'All statuses'],
  'rec.anyDate': ['Kabhi bhi', 'कभी भी', 'Any date'],
  'rec.today': ['Aaj', 'आज', 'Today'],
  'rec.7d': ['7 din', '7 दिन', '7 days'],
  'rec.30d': ['30 din', '30 दिन', '30 days'],
  'rec.empty': ['Kuch nahi mila.', 'कुछ नहीं मिला।', 'Nothing found.'],
  'rec.count': ['{n} mile', '{n} मिले', '{n} found'],
  'rec.clear': ['Filter hatao', 'फ़िल्टर हटाएँ', 'Clear filters'],
  'rec.total': ['Total', 'कुल', 'Total'],
  'rec.builtIn': ['Pehle se bani list', 'पहले से बनी लिस्ट', 'Built-in list'],
  'rec.shopWords': ['Shop ke apne shabd', 'दुकान के अपने शब्द', "The shop's own words"],
  'rec.noWords': [
    'Abhi koi shabd nahi seekha. Bolo: "Naya shabd: pankho matlab fan".',
    'अभी कोई शब्द नहीं सीखा। बोलें: "Naya shabd: pankho matlab fan"।',
    'No words learned yet. Say: "Naya shabd: pankho matlab fan".',
  ],
  'rec.addWord': ['Shabd jodo', 'शब्द जोड़ें', 'Add a word'],
  'rec.word': ['Shabd', 'शब्द', 'Word'],
  'rec.meaning': ['Matlab (machine ya part)', 'मतलब (मशीन या पार्ट)', 'Meaning (machine or part)'],
  'rec.wordBad': ['Matlab list mein nahi mila.', 'मतलब लिस्ट में नहीं मिला।', 'That meaning is not on the list.'],
  'rec.wordKnown': ['Ye shabd pehle se list mein hai.', 'यह शब्द पहले से लिस्ट में है।', 'That word is already on the list.'],
  'rec.taught': ['sikhaya', 'सिखाया', 'taught'],
  'rec.confirmed': ['pooch kar seekha', 'पूछकर सीखा', 'learned by asking'],
  'rec.manual': ['likh kar joda', 'लिखकर जोड़ा', 'added by hand'],
  'rec.by': ['{name} ne', '{name} ने', 'by {name}'],
  'rec.repeat': ['Customer wapas aaya (30 din mein)', 'ग्राहक वापस आया (30 दिन में)', 'Customer came back (within 30 days)'],
  'rec.recheck': ['Dobara check karwao', 'दोबारा चेक करवाएँ', 'Send back for re-check'],
  'rec.recheck.sent': [
    '{name} ke paas dobara check ke liye gaya. Tab tak har jawab mein ye baat boli jayegi.',
    '{name} के पास दोबारा चेक के लिए गया। तब तक हर जवाब में यह बात बोली जाएगी।',
    'Sent back to {name} for a re-check. Until then every answer that names it says so.',
  ],
  'rec.repeat.count': ['{n} repeat visit', '{n} रिपीट विज़िट', '{n} repeat visits'],
  'rec.pilot': ['Pilot ke number', 'पायलट के नंबर', 'Pilot numbers'],
  'rec.pilot.voice': ['bolkar log hue', 'बोलकर लॉग हुए', 'logged by voice'],
  'rec.pilot.repeat': ['repeat visit · 100 job par {rate}', 'रिपीट विज़िट · 100 जॉब पर {rate}', 'repeat visits · {rate} per 100 jobs'],
  'rec.pilot.jobs': ['poore job', 'पूरे जॉब', 'completed jobs'],
  'rec.pilot.note': [
    'Sirf is app se log hue job gine jaate hain; demo ke seed job nahi.',
    'सिर्फ़ इस ऐप से लॉग हुए जॉब गिने जाते हैं; डेमो के सीड जॉब नहीं।',
    'Only jobs logged in this app are counted; seeded demo jobs are not.',
  ],
  'rec.seed': ['demo seed', 'डेमो सीड', 'demo seed'],
  'rec.jobsLinked': ['{n} job', '{n} जॉब', '{n} jobs'],

  // --- people ---
  'who.title': ['Kaun use kar raha hai?', 'कौन इस्तेमाल कर रहा है?', 'Who is using the app?'],
  'who.sub': ['Koi password nahi. Naam dabao.', 'कोई पासवर्ड नहीं। नाम दबाएँ।', 'No passwords. Tap a name.'],
  'who.add': ['Naya vyakti jodo', 'नया व्यक्ति जोड़ें', 'Add a person'],
  'who.edit': ['Badlo', 'बदलें', 'Edit'],
  'profile.title': ['Profile', 'प्रोफ़ाइल', 'Profile'],
  'profile.once': ['Ek baar set karo: naam, bhasha aur Ustaad.', 'एक बार सेट करें: नाम, भाषा और उस्ताद।', 'Set once: name, language and Ustaad.'],
  'profile.name': ['Naam', 'नाम', 'Name'],
  'profile.lang': ['Jawab ki bhasha', 'जवाब की भाषा', 'Reply language'],
  'profile.role': ['Kaam', 'काम', 'Role'],
  'profile.ustaad': ['Ustaad', 'उस्ताद', 'Ustaad'],
  'profile.noUstaad': ['koi nahi', 'कोई नहीं', 'none'],
  'profile.mic': ['Mic kis bhasha mein sune', 'माइक किस भाषा में सुने', 'Microphone language'],
  'profile.mic.auto': ['Apne aap (bhasha ke hisaab se)', 'अपने आप (भाषा के हिसाब से)', 'Automatic (from reply language)'],
  'profile.nameNeeded': ['Naam likho.', 'नाम लिखें।', 'Enter a name.'],

  // --- shop settings ---
  'shop.title': ['Shop settings', 'दुकान की सेटिंग', 'Shop settings'],
  'shop.name': ['Shop ka naam', 'दुकान का नाम', 'Shop name'],
  'shop.city': ['Sheher', 'शहर', 'City'],
  'shop.upi': ['Shop ki UPI ID', 'दुकान की UPI ID', "Shop's UPI ID"],
  'shop.upi.hint': [
    'Jaise naam@bank. Bill mein payment link isi par banta hai. Khaali ho toh link nahi banta.',
    'जैसे naam@bank। बिल में पेमेंट लिंक इसी पर बनता है। ख़ाली हो तो लिंक नहीं बनता।',
    'Like name@bank. The payment link in the bill uses it. Left empty, no link is made.',
  ],
  'shop.upi.bad': ['UPI ID sahi nahi lag rahi (naam@bank).', 'UPI ID सही नहीं लग रही (naam@bank)।', 'That does not look like a UPI ID (name@bank).'],
  'shop.upiName': ['UPI par dikhne wala naam', 'UPI पर दिखने वाला नाम', 'Name shown in the UPI app'],
  'shop.server': ['Server se aaya hai: {value}', 'सर्वर से आया है: {value}', 'Provided by the server: {value}'],
  'shop.local': [
    'Ye settings sirf is phone / browser mein save hoti hain.',
    'ये सेटिंग सिर्फ़ इस फ़ोन / ब्राउज़र में सेव होती हैं।',
    'These settings are saved only on this phone / browser.',
  ],

  // --- reset ---
  'reset.title': ['Demo data reset karein?', 'डेमो डेटा रीसेट करें?', 'Reset the demo data?'],
  'reset.body': [
    'Is browser mein save sab kuch mit jayega: naye job, approvals, sawaal, seekhe hue shabd, log aur shop settings.',
    'इस ब्राउज़र में सेव सब कुछ मिट जाएगा: नए जॉब, अप्रूवल, सवाल, सीखे हुए शब्द, लोग और दुकान की सेटिंग।',
    'Everything saved in this browser will be erased: new jobs, approvals, questions, learned words, people and shop settings.',
  ],
  'reset.restores': [
    'Wapas aayega: 40 verified job, Rohan ka pending Samsung HV capacitor fix, aur Mrs Shah ka khula LG microwave job.',
    'वापस आएगा: 40 वेरिफ़ाइड जॉब, Rohan का पेंडिंग Samsung HV कैपेसिटर फ़िक्स, और Mrs Shah का खुला LG माइक्रोवेव जॉब।',
    "Restored: the 40 verified jobs, Rohan's pending Samsung HV capacitor fix, and Mrs Shah's open LG microwave job.",
  ],
  'reset.go': ['Haan, reset karo', 'हाँ, रीसेट करें', 'Yes, reset'],
  'reset.done': ['Demo data wapas aa gaya.', 'डेमो डेटा वापस आ गया।', 'Demo data restored.'],

  // --- voice status ---
  'voice.title': ['Voice status', 'वॉइस स्टेटस', 'Voice status'],
  'voice.stt': ['Sunna (speech to text)', 'सुनना (स्पीच टू टेक्स्ट)', 'Listening (speech to text)'],
  'voice.tts': ['Bolna (text to speech)', 'बोलना (टेक्स्ट टू स्पीच)', 'Speaking (text to speech)'],
  'voice.flow': ['Wispr Flow / keyboard dictation', 'Wispr Flow / कीबोर्ड डिक्टेशन', 'Wispr Flow / keyboard dictation'],
  'voice.flow.body': [
    'Text box hamesha tayyar hai. Wispr Flow ka hotkey ya phone keyboard ka mic dabakar bolo: likha hua aate hi 2 second baad apne aap chala jaata hai.',
    'टेक्स्ट बॉक्स हमेशा तैयार है। Wispr Flow की हॉटकी या फ़ोन कीबोर्ड का माइक दबाकर बोलें: लिखा हुआ आते ही 2 सेकंड बाद अपने आप चला जाता है।',
    'The text box is always ready. Hold your Wispr Flow hotkey or use your phone keyboard mic: the text is sent by itself two seconds after it lands.',
  ],
  'voice.ok': ['Chalu hai', 'चालू है', 'Available'],
  'voice.no': ['Is browser mein nahi hai', 'इस ब्राउज़र में नहीं है', 'Not available in this browser'],
  'voice.insecure': ['Sirf https ya localhost par', 'सिर्फ़ https या localhost पर', 'Needs https or localhost'],
  'voice.key': ['API key ki zaroorat nahi', 'API key की ज़रूरत नहीं', 'No API key needed'],
  'voice.micLang': ['Mic ki bhasha', 'माइक की भाषा', 'Microphone language'],
  'voice.hindiVoice': ['Hindi awaaz', 'हिन्दी आवाज़', 'Hindi voice'],
  'voice.englishVoice': ['English awaaz', 'English आवाज़', 'English voice'],
  'voice.missing': ['is device mein nahi', 'इस डिवाइस में नहीं', 'not on this device'],
  'voice.fallback': [
    'Mic na chale toh: likho, dictation se bolo, ya button dabao. Do baar samajh na aaye toh button apne aap aa jaate hain.',
    'माइक न चले तो: लिखें, डिक्टेशन से बोलें, या बटन दबाएँ। दो बार समझ न आए तो बटन अपने आप आ जाते हैं।',
    'If the mic fails: type, dictate, or tap. After two unclear tries the buttons appear by themselves.',
  ],
  'voice.test': ['Awaaz test karo', 'आवाज़ टेस्ट करें', 'Test the voice'],
  'voice.test.line': ['Voice Ustaad tayyar hai.', 'Voice Ustaad तैयार है।', 'Voice Ustaad is ready.'],

  // --- demo guide ---
  'demo.title': ['Demo guide', 'डेमो गाइड', 'Demo guide'],
  'demo.about': [
    'Voice Ustaad: junior technician bolkar dikkat poochhta hai, apni hi shop ka pakka fix sunta hai, aur ek line mein job log karta hai. Jawab sirf Ustaad ke approved record se aata hai, kabhi andaze se nahi.',
    'Voice Ustaad: जूनियर टेक्नीशियन बोलकर दिक्कत पूछता है, अपनी ही दुकान का पक्का फ़िक्स सुनता है, और एक लाइन में जॉब लॉग करता है। जवाब सिर्फ़ उस्ताद के अप्रूव्ड रिकॉर्ड से आता है, कभी अंदाज़े से नहीं।',
    'Voice Ustaad: a junior technician asks about a fault aloud, hears the fix his own shop has verified, and logs the job in one sentence. Answers come only from records the Ustaad approved, never from guesswork.',
  ],
  'demo.open': ['Pehli baar? Demo guide dekho', 'पहली बार? डेमो गाइड देखें', 'First time here? Open the demo guide'],
  'demo.intro': [
    'Har line ka sample button hai. Dabao aur wahi jawab suno jo script mein likha hai. Sample par hamesha "Sample" ka nishaan rehta hai.',
    'हर लाइन का सैंपल बटन है। दबाएँ और वही जवाब सुनें जो स्क्रिप्ट में लिखा है। सैंपल पर हमेशा "Sample" का निशान रहता है।',
    'Every scripted line has a sample button. Tap it and hear the scripted reply. Samples are always marked "Sample".',
  ],
  'demo.run': ['Chalao', 'चलाएँ', 'Run'],
  'demo.s1': ['Rohan atka hai', 'Rohan अटका है', 'Rohan is stuck'],
  'demo.s2': ['Kaam ho gaya', 'काम हो गया', 'The job is done'],
  'demo.s3': ['Rameshbhai fursat mein', 'Rameshbhai फ़ुर्सत में', 'Rameshbhai is free'],
  'demo.s4': ['Shor, lehja, mili-juli bhasha, galat suna', 'शोर, लहजा, मिली-जुली भाषा, ग़लत सुना', 'Noise, accents, mixed languages, misheard'],
  'demo.needs': ['Pehle: {step}', 'पहले: {step}', 'First: {step}'],
  'demo.gone': [
    'Ye step jiska hai, wo ab shop ki list mein nahi hain. Demo data reset karo.',
    'यह स्टेप जिनका है, वे अब दुकान की लिस्ट में नहीं हैं। डेमो डेटा रीसेट करें।',
    'The person this step belongs to is no longer in the shop. Reset the demo data.',
  ],
  'demo.reset.hint': [
    'Count asli record se bante hain, isliye job save karne ke baad "11 mein se 9" badal kar "12 mein se 10" ho jaata hai. Script par lautne ke liye reset karo.',
    'काउंट असली रिकॉर्ड से बनते हैं, इसलिए जॉब सेव करने के बाद "11 में से 9" बदलकर "12 में से 10" हो जाता है। स्क्रिप्ट पर लौटने के लिए रीसेट करें।',
    'Counts come from real records, so after you save the job "9 of 11" honestly becomes "10 of 12". Reset to return to the script.',
  ],
} as const satisfies Record<string, readonly [string, string, string]>;

const S = { ...S1, ...S2, ...S3, ...S4, ...S5, ...S6 };

/** Keys written in the three base languages and translated into the others in src/i18n/locales. */
export type BaseUiKey = keyof typeof S;
/** Every interface key: the base table, plus the newer keys written in all six languages (ui7.ts). */
export type UiKey = BaseUiKey | keyof typeof S7;
/** The base-language table, for the translation tools and the completeness test. */
export const UI_BASE: Record<BaseUiKey, readonly [string, string, string]> = S;
const SIX_INDEX: Record<Lang, number> = { hinglish: 0, hi: 1, en: 2, gu: 3, mr: 4, kn: 5 };

const INDEX: Record<BaseLang, 0 | 1 | 2> = { hinglish: 0, hi: 1, en: 2 };

/** Interface text for a language, with `{name}` style placeholders filled in. */
export function tr(key: UiKey, lang: Lang, vars?: Record<string, string | number>): string {
  let text: string =
    key in S7
      ? S7[key as keyof typeof S7][SIX_INDEX[lang]]
      : isExtraLang(lang)
        ? (LOCALE_UI[lang]?.[key as BaseUiKey] ?? S[key as BaseUiKey][2])
        : S[key as BaseUiKey][INDEX[lang]];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}
