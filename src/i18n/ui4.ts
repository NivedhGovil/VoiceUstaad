/** Interface text for recording, review and speech errors, in Hinglish, Hindi and English. Merged into `ui.ts`. */
export const S4 = {
  // --- recording and review ---
  'rec.listening': ['Sun raha hoon… bolkar Ruko dabao', 'सुन रहा हूँ… बोलकर रुकें दबाएँ', 'Listening… tap Stop when you are done'],
  'rec.speaking': ['Awaaz aa rahi hai', 'आवाज़ आ रही है', 'Hearing you'],
  'rec.processing': ['Awaaz ko shabd mein badal raha hoon…', 'आवाज़ को शब्दों में बदल रहा हूँ…', 'Turning your speech into text…'],
  'rec.review': ['Shabd dekh lo. Thodi der mein bhejunga; badalna ho toh text dabao.', 'शब्द देख लें। थोड़ी देर में भेजूँगा; बदलना हो तो टेक्स्ट दबाएँ।', 'Check the words. Sending in a moment; tap the text to change it.'],
  'rec.hold': ['Shabd theek karke Bhejo dabao.', 'शब्द ठीक करके भेजें दबाएँ।', 'Correct the words if needed, then tap Send.'],
  'rec.unsure': ['Pakka nahi ki sahi suna. Shabd dekh kar Bhejo dabao.', 'पक्का नहीं कि सही सुना। शब्द देखकर भेजें दबाएँ।', 'Not sure I heard this right. Check the words, then tap Send.'],
  'rec.cut': ['Recording {max} second par ruk gayi. Baaki baat nayi recording mein bolo.', 'रिकॉर्डिंग {max} सेकंड पर रुक गई। बाक़ी बात नई रिकॉर्डिंग में बोलें।', 'The recording stopped at {max} seconds. Say the rest in a new recording.'],
  'rec.left': ['{n} sec baaki', '{n} सेकंड बाक़ी', '{n} s left'],
  'rec.level': ['Mic ki awaaz', 'माइक की आवाज़', 'Microphone level'],
  'rec.retry': ['Dobara bolo', 'दोबारा बोलें', 'Record again'],
  'rec.sendNow': ['Abhi bhejo', 'अभी भेजें', 'Send now'],
  'rec.edit': ['Badlo', 'बदलें', 'Edit'],
  'rec.typeInstead': ['Likh do', 'लिख दें', 'Type instead'],

  // --- what was heard, kept beside what was sent ---
  'heard.original': ['Asli suna hua', 'असली सुना हुआ', 'Original transcript'],
  'heard.by': ['{engine} ne suna', '{engine} ने सुना', 'Heard by {engine}'],
  'heard.edited': ['Bhejne se pehle badla gaya', 'भेजने से पहले बदला गया', 'Corrected before sending'],
  'heard.tidied': ['Shop ke shabdon se theek kiya', 'दुकान के शब्दों से ठीक किया', "Tidied with the shop's words"],
  'heard.language': ['Bhasha: {lang}', 'भाषा: {lang}', 'Language: {lang}'],
  'heard.level.weak': ['Mic par awaaz kam thi', 'माइक पर आवाज़ कम थी', 'The microphone level was low'],
  'heard.level.noisy': ['Peeche shor tha', 'पीछे शोर था', 'There was background noise'],

  // --- errors: one per real cause ---
  'mic.busy': [
    'Mic koi aur app istemal kar raha hai. Use band karke dobara bolo.',
    'माइक कोई और ऐप इस्तेमाल कर रहा है। उसे बंद करके दोबारा बोलें।',
    'Another app is using the microphone. Close it and try again.',
  ],
  'mic.badAudio': ['Ye recording process nahi ho payi. Dobara bolo.', 'यह रिकॉर्डिंग प्रोसेस नहीं हो पाई। दोबारा बोलें।', "I couldn't process that recording. Please try again."],
  'mic.format': [
    'Is browser ki recording ka format speech service nahi le rahi. Chrome ya Safari ka naya version try karo.',
    'इस ब्राउज़र की रिकॉर्डिंग का फ़ॉर्मेट स्पीच सर्विस नहीं ले रही। Chrome या Safari का नया वर्शन आज़माएँ।',
    "The speech service can't read this browser's recording format. Try a recent Chrome or Safari.",
  ],
  'mic.offline': [
    'Internet nahi hai, isliye awaaz text mein nahi badal sakti. Likho ya button dabao.',
    'इंटरनेट नहीं है, इसलिए आवाज़ टेक्स्ट में नहीं बदल सकती। लिखें या बटन दबाएँ।',
    "You're offline, so speech can't be turned into text. Type, or tap the buttons.",
  ],
  'mic.timeout': ['Speech service ne time par jawab nahi diya. Dobara bolo.', 'स्पीच सर्विस ने समय पर जवाब नहीं दिया। दोबारा बोलें।', "The speech service didn't answer in time. Please try again."],
  'mic.service': [
    'Speech service abhi chal nahi rahi. Thodi der baad dobara bolo, ya likh do.',
    'स्पीच सर्विस अभी चल नहीं रही। थोड़ी देर बाद दोबारा बोलें, या लिख दें।',
    'The speech recognition service is temporarily unavailable. Try again shortly, or type.',
  ],
  'mic.serviceBusy': ['Speech service abhi busy hai. Kuch second baad dobara bolo.', 'स्पीच सर्विस अभी व्यस्त है। कुछ सेकंड बाद दोबारा बोलें।', 'The speech service is busy. Try again in a few seconds.'],
  'mic.key': [
    'Sarvam ne server ki API key nahi maani. Malik server par SARVAM_API_KEY dekhein. Tab tak likho.',
    'Sarvam ने सर्वर की API key नहीं मानी। मालिक सर्वर पर SARVAM_API_KEY देखें। तब तक लिखें।',
    'Sarvam rejected the server\'s API key. The owner should check SARVAM_API_KEY on the server. Type meanwhile.',
  ],
  'mic.quota': ['Sarvam account ka balance khatam hai. Malik recharge karein. Tab tak likho.', 'Sarvam अकाउंट का बैलेंस ख़त्म है। मालिक रिचार्ज करें। तब तक लिखें।', 'The Sarvam account has run out of credit. The owner should top it up. Type meanwhile.'],
  'mic.daily': ['Aaj ki speech limit poori ho gayi (SPEECH_DAILY_LIMIT). Likho ya button dabao.', 'आज की स्पीच सीमा पूरी हो गई (SPEECH_DAILY_LIMIT)। लिखें या बटन दबाएँ।', "Today's speech limit (SPEECH_DAILY_LIMIT) has been reached. Type, or tap the buttons."],
  'mic.notConfigured': ['Speech service set nahi hai.', 'स्पीच सर्विस सेट नहीं है।', 'No speech service is set up.'],
  'mic.stopped': ['Mic band ho gaya. Dobara bolo.', 'माइक बंद हो गया। दोबारा बोलें।', 'The microphone stopped. Please try again.'],

  // --- Voice status sheet ---
  'voice.engine': ['Kaun sun raha hai', 'कौन सुन रहा है', 'Speech engine'],
  'voice.primary': ['Mukhya', 'मुख्य', 'Primary'],
  'voice.fallbackTag': ['Fallback', 'फ़ॉलबैक', 'Fallback'],
  'voice.inUse': ['Abhi yahi', 'अभी यही', 'In use'],
  'voice.sarvam.on': ['Chalu hai (server par Sarvam key lagi hai)', 'चालू है (सर्वर पर Sarvam key लगी है)', 'On (a Sarvam key is set on the server)'],
  'voice.sarvam.off': ['Key set nahi (SARVAM_API_KEY): phone ki apni speech pehchaan chal rahi hai', 'Key सेट नहीं (SARVAM_API_KEY): फ़ोन की अपनी स्पीच पहचान चल रही है', "Key not set (SARVAM_API_KEY): using the phone's own speech recognition"],
  'voice.sarvam.body': [
    'Hindi, Gujarati, Marathi, Kannada, English aur mili-juli boli ke liye. Server se Sarvam ko jaati hai; lagbhag ₹30 prati ghanta awaaz.',
    'हिन्दी, गुजराती, मराठी, कन्नड़, अंग्रेज़ी और मिली-जुली बोली के लिए। सर्वर से Sarvam को जाती है; लगभग ₹30 प्रति घंटा आवाज़।',
    'For Hindi, Gujarati, Marathi, Kannada, English and mixed speech. Audio goes from the server to Sarvam; about ₹30 per hour of audio.',
  ],
  'voice.browser.body': [
    'Bina key ke chalta hai. Ek recording mein ek hi bhasha sunta hai, aur mili-juli boli mein kam sahi hai.',
    'बिना key के चलता है। एक रिकॉर्डिंग में एक ही भाषा सुनता है, और मिली-जुली बोली में कम सही है।',
    'Works with no key. Listens in one language per recording and is less accurate with mixed speech.',
  ],
  'voice.noiseFilter': ['Shor kam karne ka filter', 'शोर कम करने का फ़िल्टर', 'Background noise filter'],
  'voice.noiseFilter.body': [
    'Bahut shor wali dukaan mein chalu karo. Kabhi-kabhi ye shabd bhi kaat deta hai, isliye shuru mein band hai.',
    'बहुत शोर वाली दुकान में चालू करें। कभी-कभी यह शब्द भी काट देता है, इसलिए शुरू में बंद है।',
    'Turn on in a very loud shop. It can also clip words, so it starts off.',
  ],

  // --- speech terms (Records → Dictionary) ---
  'terms.title': ['Speech ke liye shabd', 'स्पीच के लिए शब्द', 'Words for speech recognition'],
  'terms.hint': [
    'Part, brand, chhote naam (PCB, HV diode) jo speech engine ko dhyan se sunne chahiye. Ye sunna aasaan karte hain, suna hua badalte nahi.',
    'पार्ट, ब्रांड, छोटे नाम (PCB, HV diode) जो स्पीच इंजन को ध्यान से सुनने चाहिए। ये सुनना आसान करते हैं, सुना हुआ बदलते नहीं।',
    'Parts, brands and abbreviations (PCB, HV diode) the speech engine should listen for. They help it hear; they never change what was heard.',
  ],
  'terms.add': ['Jodo', 'जोड़ें', 'Add'],
  'terms.placeholder': ['Jaise: thermistor', 'जैसे: thermistor', 'e.g. thermistor'],
  'terms.remove': ['Hatao', 'हटाएँ', 'Remove'],
  'terms.none': ['Abhi koi nahi. Dukaan ke part aur brand apne aap bheje jaate hain.', 'अभी कोई नहीं। दुकान के पार्ट और ब्रांड अपने आप भेजे जाते हैं।', "None yet. The shop's parts and brands are sent anyway."],
  'terms.err.empty': ['Shabd likho.', 'शब्द लिखें।', 'Type a term.'],
  'terms.err.long': ['64 akshar se chhota rakho.', '64 अक्षर से छोटा रखें।', 'Keep it under 64 characters.'],
  'terms.err.known': ['Ye pehle se list mein hai.', 'यह पहले से सूची में है।', 'That term is already on the list.'],
  'terms.err.full': ['50 shabd poore ho gaye. Pehle koi hatao.', '50 शब्द पूरे हो गए। पहले कोई हटाएँ।', 'The list is full (50). Remove one first.'],
  'terms.sent': ['Speech engine ko pehle {n} shabd jaate hain.', 'स्पीच इंजन को पहले {n} शब्द जाते हैं।', 'The first {n} terms go to the speech engine.'],
} as const satisfies Record<string, readonly [string, string, string]>;
