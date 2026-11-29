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
