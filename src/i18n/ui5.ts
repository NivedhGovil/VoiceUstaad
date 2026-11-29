/** Interface text added for the hackathon build: command results, provenance, lifecycle. Merged into `ui.ts`. */
export const S5 = {
  // --- what a spoken command found ---
  'res.fault': ['{n} job · {v} verified', '{n} जॉब · {v} वेरिफ़ाइड', '{n} jobs · {v} verified'],
  'res.person': ['{n} job poore · {v} verified', '{n} जॉब पूरे · {v} वेरिफ़ाइड', '{n} jobs done · {v} verified'],
  'res.fixBy': ['{name} ka fix', '{name} का फ़िक्स', 'Fix by {name}'],
  'res.open': ['Records mein dekho', 'रिकॉर्ड में देखें', 'Open in Records'],

  // --- where an answer comes from ---
  'prov.shop': ['Shop ka pakka anubhav', 'दुकान का पक्का अनुभव', 'Verified shop experience'],
  'prov.ustaad': ['{name} ka manzoor jawab', '{name} का मंज़ूर जवाब', 'Approved by {name}'],
  'prov.approvedBy': ['{name} ne manzoor kiya.', '{name} ने मंज़ूर किया।', 'Approved by {name}.'],
  'prov.records': ['Shop ke record se', 'दुकान के रिकॉर्ड से', "From the shop's records"],
  'prov.none': ['Shop mein pakka record nahi', 'दुकान में पक्का रिकॉर्ड नहीं', 'No verified shop record'],
  'prov.pending': ['Ustaad ki manzoori baaki', 'उस्ताद की मंज़ूरी बाक़ी', 'Waiting for Ustaad approval'],
  'prov.internet': ['Internet se · shop ka record nahi', 'इंटरनेट से · दुकान का रिकॉर्ड नहीं', 'From the internet · not shop-verified'],
  'prov.evidence': [
    'Shop ke {total} milte-julte verified job mein se {count} mein yahi nikla.',
    'दुकान के {total} मिलते-जुलते वेरिफ़ाइड जॉब में से {count} में यही निकला।',
    'Your shop found this in {count} of {total} matching verified jobs.',
  ],
  'prov.scope.brand': ['Sirf {brand} ke job gine gaye.', 'सिर्फ़ {brand} के जॉब गिने गए।', 'Only {brand} jobs were counted.'],
  'prov.scope.machine': ['{machine} ke sab brand gine gaye.', '{machine} के सब ब्रांड गिने गए।', 'All brands of {machine} were counted.'],
  'prov.never': [
    'Sirf Ustaad ke manzoor kiye fix gine jaate hain. Manzoori baaki ya reject hue fix kabhi jawab nahi bante.',
    'सिर्फ़ उस्ताद के मंज़ूर किए फ़िक्स गिने जाते हैं। मंज़ूरी बाक़ी या रिजेक्ट हुए फ़िक्स कभी जवाब नहीं बनते।',
    'Only fixes the Ustaad approved are counted. Pending or rejected fixes never become an answer.',
  ],

  // --- the knowledge lifecycle ---
  'life.title': ['Gyaan kaise banta hai', 'ज्ञान कैसे बनता है', 'How knowledge is made'],
  'life.ask': ['Technician poochhta hai', 'टेक्नीशियन पूछता है', 'Technician asks'],
  'life.search': ['Shop ka record dekha', 'दुकान का रिकॉर्ड देखा', 'Shop record searched'],
  'life.escalate': ['Ustaad ko bheja', 'उस्ताद को भेजा', 'Sent to Ustaad'],
  'life.review': ['Ustaad dekhte hain', 'उस्ताद देखते हैं', 'Ustaad reviews'],
  'life.approved': ['Manzoor', 'मंज़ूर', 'Approved'],
  'life.rejected': ['Reject', 'रिजेक्ट', 'Rejected'],
  'life.shared': ['Sab ke liye', 'सबके लिए', 'Available to all'],
  'life.now': ['Abhi yahan', 'अभी यहाँ', 'Now here'],

  // --- the Ustaad's desk ---
  'ust.desk': ['Ustaad ki desk', 'उस्ताद की डेस्क', "Ustaad's desk"],
  'ust.search': ['Pakke gyaan mein dhoondo: machine, part, dikkat…', 'पक्के ज्ञान में ढूँढें: मशीन, पार्ट, दिक्कत…', 'Search verified knowledge: machine, part, fault…'],
  'ust.waiting': ['Aapke faisle ke liye', 'आपके फ़ैसले के लिए', 'Waiting for your decision'],
  'ust.nothing': ['Abhi kuch baaki nahi.', 'अभी कुछ बाक़ी नहीं।', 'Nothing is waiting.'],
  'ust.awaitingReply': ['{n} fix technician ke jawab ka intezaar kar rahe hain.', '{n} फ़िक्स टेक्नीशियन के जवाब का इंतज़ार कर रहे हैं।', '{n} fixes are waiting for a technician to reply.'],
  'ust.decided': ['Haal ke faisle', 'हाल के फ़ैसले', 'Recent decisions'],
  'ust.noDecisions': ['Abhi tak koi faisla nahi.', 'अभी तक कोई फ़ैसला नहीं।', 'No decisions yet.'],
  'ust.gaps': ['Gyaan ki kami', 'ज्ञान की कमी', 'Knowledge gaps'],
  'ust.gaps.hint': ['Jahan technician ne poochha aur shop ke paas pakka jawab nahi tha.', 'जहाँ टेक्नीशियन ने पूछा और दुकान के पास पक्का जवाब नहीं था।', 'Faults technicians asked about where the shop had no verified answer.'],
  'ust.noGaps': ['Koi khuli kami nahi.', 'कोई खुली कमी नहीं।', 'No open gaps.'],
  'ust.asked': ['{n} baar poochha', '{n} बार पूछा', 'Asked {n}×'],
  'ust.withYou': ['aapke paas', 'आपके पास', 'with you'],
  'ust.frequent': ['Sabse zyada poochhe gaye', 'सबसे ज़्यादा पूछे गए', 'Asked most often'],
  'ust.noQuestions': ['Abhi koi sawaal nahi aaya.', 'अभी कोई सवाल नहीं आया।', 'No questions yet.'],
  'ust.team': ['Is mahine team', 'इस महीने टीम', 'Team this month'],
  'ust.show': ['Desk dikhao', 'डेस्क दिखाएँ', 'Show desk'],

  'ap.askInfo': ['Aur jaankari maango', 'और जानकारी माँगें', 'Ask for more info'],

  // --- the landing page ---
  'welcome.who': ['Kiske liye:', 'किसके लिए:', 'Who it helps:'],
  'welcome.who.body': [
    'chhoti repair dukaanein: appliance, electronics, mobile, AC, garage, bijli, plumbing. Junior technician, senior Ustaad aur malik.',
    'छोटी रिपेयर दुकानें: अप्लायंस, इलेक्ट्रॉनिक्स, मोबाइल, AC, गैराज, बिजली, प्लंबिंग। जूनियर टेक्नीशियन, सीनियर उस्ताद और मालिक।',
    'small repair shops: appliances, electronics, mobiles, AC, garages, electrical, plumbing. Junior technicians, the senior Ustaad, and the owner.',
  ],
  'welcome.voice': ['Bolkar kyun:', 'बोलकर क्यों:', 'Why voice:'],
  'welcome.voice.body': [
    'machine khuli hai, haath mein multimeter: likhna mushkil, bolna aasaan. Hinglish, Hindi, English, Gujarati, Marathi, Kannada.',
    'मशीन खुली है, हाथ में मल्टीमीटर: लिखना मुश्किल, बोलना आसान। हिंग्लिश, हिन्दी, अंग्रेज़ी, गुजराती, मराठी, कन्नड़।',
    'the machine is open and a multimeter is in hand: typing is hard, speaking is easy. In Hinglish, Hindi, English, Gujarati, Marathi or Kannada.',
  ],
  'welcome.verified': ['Pakka gyaan kyun:', 'पक्का ज्ञान क्यों:', 'Why verified knowledge:'],
  'welcome.verified.body': [
    'jawab dukaan ke apne job se, ginti ke saath. Naya fix Ustaad ki "yes" ke baad hi gyaan banta hai, aur record na ho toh app saaf kehta hai.',
    'जवाब दुकान के अपने जॉब से, गिनती के साथ। नया फ़िक्स उस्ताद की "हाँ" के बाद ही ज्ञान बनता है, और रिकॉर्ड न हो तो ऐप साफ़ कहता है।',
    "answers come from the shop's own jobs, with the count behind them. A new fix becomes knowledge only after the Ustaad says yes, and with no record the app says so.",
  ],

  // --- How it works ---
  'how.title': ['Voice Ustaad kaise kaam karta hai', 'Voice Ustaad कैसे काम करता है', 'How Voice Ustaad works'],
  'how.short': ['Kaise kaam karta hai', 'कैसे काम करता है', 'How it works'],
  'how.problem': [
    'Dukaan ka asli gyaan senior mistri ke dimaag mein hota hai. Wo na ho toh junior andaaze se part badalta hai, aur galat part ka nuksaan dukaan uthati hai.',
    'दुकान का असली ज्ञान सीनियर मिस्त्री के दिमाग़ में होता है। वे न हों तो जूनियर अंदाज़े से पार्ट बदलता है, और ग़लत पार्ट का नुक़सान दुकान उठाती है।',
    "A repair shop's real knowledge lives in its senior technician's head. When they are away, a junior guesses, and the shop pays for the wrong part.",
  ],
  'how.1.title': ['Bolkar poochho', 'बोलकर पूछें', 'Ask by voice'],
  'how.1.body': ['Haath gande, mic band: technician Hinglish, Hindi, English, Gujarati, Marathi ya Kannada mein seedha bolta hai.', 'हाथ गंदे, टाइप करना मुश्किल: टेक्नीशियन हिंग्लिश, हिन्दी, अंग्रेज़ी, गुजराती, मराठी या कन्नड़ में सीधे बोलता है।', 'Hands full, no time to type: the technician just speaks, in Hinglish, Hindi, English, Gujarati, Marathi or Kannada.'],
  'how.2.title': ['Dukaan ke anubhav se jawab', 'दुकान के अनुभव से जवाब', "Answers from the shop's experience"],
  'how.2.body': ['Jawab dukaan ke apne verified job se aata hai, ginti ke saath: "11 mein se 9 mein HV diode". Internet ki aam list nahi.', 'जवाब दुकान के अपने वेरिफ़ाइड जॉब से आता है, गिनती के साथ: "11 में से 9 में HV diode"। इंटरनेट की आम सूची नहीं।', 'Answers come from the shop\'s own verified jobs, with the count behind them: "9 of 11 LG jobs: HV diode". Not a generic list from the internet.'],
  'how.3.title': ['Ustaad gyaan bachate hain', 'उस्ताद ज्ञान बचाते हैं', 'The Ustaad preserves expertise'],
  'how.3.body': ['Naya fix tab hi pakka hota hai jab Ustaad \'yes\' bolte hain. Record na ho toh pehle do aam wajah check karwata hai; tab bhi na mile toh sawaal Ustaad ke paas, aur unki baat se na bane toh photo ke saath dobara.', 'नया फ़िक्स तभी पक्का होता है जब उस्ताद \'हाँ\' कहते हैं। रिकॉर्ड न हो तो पहले दो आम वजहें जँचवाता है; तब भी न मिले तो सवाल उस्ताद के पास, और उनकी बात से न बने तो फ़ोटो के साथ दोबारा।', 'A new fix counts only after the Ustaad says \'yes\'. With no record, it first has you check the two common causes; if that fails, the question goes to the Ustaad, and back to him with photos if his answer does not fix it.'],
  'how.4.title': ['Kaam bhi bolkar', 'काम भी बोलकर', 'Finish the work by voice'],
  'how.4.body': ['Ek line mein job, bill, hisaab aur warranty: "HV diode badla, 350 rupaye". Har badlav "yes" ke baad hi.', 'एक लाइन में जॉब, बिल, हिसाब और वारंटी: "HV diode बदला, 350 रुपये"। हर बदलाव "हाँ" के बाद ही।', 'One sentence logs the job, the bill, the account and the warranty: "HV diode badla, 350 rupaye". Every change only after "yes".'],
  'how.why.chat': ['Aam chatbot kyun nahi?', 'आम चैटबॉट क्यों नहीं?', 'Why not an ordinary chatbot?'],
  'how.why.chat.body': ['Chatbot paanch sambhav kharabiyan bata deta hai. Voice Ustaad sirf wahi batata hai jo is dukaan mein baar-baar sahi nikla, aur saaf kehta hai jab record nahi hai.', 'चैटबॉट पाँच संभव ख़राबियाँ बता देता है। Voice Ustaad सिर्फ़ वही बताता है जो इस दुकान में बार-बार सही निकला, और साफ़ कहता है जब रिकॉर्ड नहीं है।', 'A chatbot lists five possible faults. Voice Ustaad says only what this shop has repeatedly found to be right, and says plainly when it has no record.'],
  'how.lifecycle': ['Ek technician ka anubhav, poori dukaan ka gyaan', 'एक टेक्नीशियन का अनुभव, पूरी दुकान का ज्ञान', "One technician's experience becomes knowledge the whole shop can use"],
  'how.small': ['Chhoti dukaan ke liye: koi server ya account nahi, data isi device par, bina API key ke chalta hai.', 'छोटी दुकान के लिए: कोई सर्वर या अकाउंट नहीं, डेटा इसी डिवाइस पर, बिना API key के चलता है।', 'Built for small shops: no account, data stays on the device, and it runs without any API key.'],
  'how.safety': ['Bijli ya high voltage ke kaam mein pehle suraksha line aati hai; shak ho toh Ustaad se poochho.', 'बिजली या हाई वोल्टेज के काम में पहले सुरक्षा लाइन आती है; शक हो तो उस्ताद से पूछें।', 'For electrical and high-voltage work the safety line always comes first; when in doubt, ask the Ustaad.'],
  'menu.how': ['Kaise kaam karta hai', 'कैसे काम करता है', 'How it works'],

  // --- Records: sorting and customers ---
  'sort.label': ['Kram', 'क्रम', 'Sort'],
  'sort.new': ['Naye pehle', 'नए पहले', 'Newest first'],
  'sort.old': ['Purane pehle', 'पुराने पहले', 'Oldest first'],
  'sort.high': ['Zyada paisa pehle', 'ज़्यादा पैसा पहले', 'Highest amount'],
  'sort.low': ['Kam paisa pehle', 'कम पैसा पहले', 'Lowest amount'],
  'portal.customers': ['Customer', 'ग्राहक', 'Customers'],
  'cust.count': ['Customer', 'ग्राहक', 'Customers'],
  'cust.repeat': ['Dobara aaye', 'दोबारा आए', 'Came back'],
  'cust.unnamed': ['{n} job mein customer ka naam nahi likha; wo yahan nahi gine gaye.', '{n} जॉब में ग्राहक का नाम नहीं लिखा; वे यहाँ नहीं गिने गए।', '{n} jobs have no customer name; they are not counted here.'],
  'cust.jobs': ['{n} job', '{n} जॉब', '{n} jobs'],
  'cust.jobs.label': ['Job (poore / kul)', 'जॉब (पूरे / कुल)', 'Jobs (done / all)'],
  'cust.phone': ['Phone', 'फ़ोन', 'Phone'],
  'cust.area': ['Ilaka', 'इलाक़ा', 'Area'],
  'cust.history': ['Is customer ke job', 'इस ग्राहक के जॉब', "This customer's jobs"],

  // --- reviewing a proposed fix ---
  'rev.observed': ['Aur kya dekha', 'और क्या देखा', 'Also observed'],
  'rev.missing': ['Jo nahi bataya', 'जो नहीं बताया', 'Not stated'],
  'rev.missing.brand': ['brand', 'ब्रांड', 'brand'],
  'rev.missing.fault': ['dikkat', 'दिक्कत', 'fault'],
  'rev.missing.amount': ['paisa', 'पैसा', 'amount'],
  'rev.oneJob': ['sirf 1 job', 'सिर्फ़ 1 जॉब', 'only 1 job'],
  'rev.history': ['Shop ka record, isi dikkat par', 'दुकान का रिकॉर्ड, इसी दिक्कत पर', "The shop's record for this fault"],
  'rev.history.row': ['{fix}: {n} verified job', '{fix}: {n} वेरिफ़ाइड जॉब', '{fix}: {n} verified jobs'],
  'rev.history.none': ['Is dikkat par shop ka koi verified job nahi. Ye pehla hoga.', 'इस दिक्कत पर दुकान का कोई वेरिफ़ाइड जॉब नहीं। यह पहला होगा।', 'The shop has no verified job for this fault. This would be the first.'],

  // --- the Ustaad asks for more detail ---
  'info.asked': ['{name} ne poochha', '{name} ने पूछा', '{name} asked'],
  'info.replied': ['{name} ka jawab', '{name} का जवाब', '{name} replied'],
  'info.waiting': ['{name} ke jawab ka intezaar', '{name} के जवाब का इंतज़ार', 'Waiting for {name} to reply'],
} as const satisfies Record<string, readonly [string, string, string]>;
