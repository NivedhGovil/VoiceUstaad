import type { BrandDef, Gender, Label, PartDef } from '../types';
import { L } from './shared';

/**
 * Parts and brands for trades beyond appliance repair. Ids are unique across
 * every trade. Prices are never invented: a new shop's price list is empty.
 */

const p = (id: string, label: Label, gender: Gender, words: string[]): PartDef => ({ id, label, gender, words });

export const extraParts: PartDef[] = [
  /* electronics, mobile, computer */
  p('display_panel', L('display', 'डिस्प्ले', 'display panel'), 'm', ['display panel', 'lcd', 'led panel', 'panel', 'combo', 'folder', 'display badla', 'एलसीडी', 'पैनल', 'કોમ્બો']),
  p('battery', L('battery', 'बैटरी', 'battery'), 'f', ['battery', 'betri', 'battri', 'batri', 'cell', 'बैटरी', 'बेटरी', 'બેટરી']),
  p('charging_port', L('charging port', 'चार्जिंग पोर्ट', 'charging port'), 'm', ['charging port', 'charging jack', 'charging pin', 'type c port', 'usb port', 'चार्जिंग पोर्ट', 'चार्जिंग जैक']),
  p('motherboard', L('motherboard', 'मदरबोर्ड', 'motherboard'), 'm', ['motherboard', 'mother board', 'mainboard', 'logic board', 'मदरबोर्ड', 'મધરબોર્ડ']),
  p('power_board', L('power board', 'पावर बोर्ड', 'power board'), 'm', ['power board', 'smps board', 'power supply board', 'पावर बोर्ड', 'एसएमपीएस बोर्ड']),
  p('tcon_board', L('T-con board', 'टी-कॉन बोर्ड', 'T-con board', { sayHi: 'टी कॉन बोर्ड', sayEn: 'T con board' }), 'm', ['tcon', 't con', 'tcon board', 't con board', 'टीकॉन']),
  p('speaker', L('speaker', 'स्पीकर', 'speaker'), 'm', ['speaker', 'ringer', 'buzzer', 'स्पीकर', 'સ્પીકર']),
  p('microphone', L('mic', 'माइक', 'microphone'), 'm', ['mic part', 'mic badla', 'microphone part']),
  p('keyboard', L('keyboard', 'कीबोर्ड', 'keyboard'), 'm', ['keyboard', 'keypad board', 'कीबोर्ड', 'કીબોર્ડ']),
  p('hard_disk', L('hard disk', 'हार्ड डिस्क', 'hard disk'), 'f', ['hard disk', 'harddisk', 'hdd', 'ssd', 'storage', 'हार्ड डिस्क', 'एसएसडी']),
  p('ram', L('RAM', 'रैम', 'RAM'), 'f', ['ram', 'memory', 'रैम', 'રેમ']),
  p('charger', L('charger', 'चार्जर', 'charger'), 'm', ['charger', 'adapter', 'adaptor', 'charging cable', 'data cable', 'चार्जर', 'ચાર્જર']),
  p('hinge', L('hinge', 'हिंज', 'hinge'), 'm', ['hinge', 'hinj', 'kabja', 'कब्ज़ा', 'हिंज']),
  p('camera_module', L('camera', 'कैमरा', 'camera module'), 'm', ['camera module', 'camera lens', 'back camera', 'front camera']),
  p('touch_glass', L('touch glass', 'टच ग्लास', 'touch glass'), 'm', ['touch glass', 'touch panel', 'digitizer', 'glass', 'टच ग्लास', 'ग्लास']),
  p('ic_chip', L('IC', 'आईसी', 'IC chip', { sayHi: 'आई सी', sayEn: 'I C' }), 'f', ['ic', 'i c', 'chip', 'power ic', 'charging ic', 'आईसी', 'चिप']),
  p('flex_cable', L('flex cable', 'फ्लेक्स केबल', 'flex cable'), 'f', ['flex', 'flex cable', 'ribbon cable', 'फ्लेक्स']),
  p('cooling_fan', L('cooling fan', 'कूलिंग फैन', 'cooling fan'), 'm', ['cooling fan', 'cpu fan', 'processor fan', 'कूलिंग फैन']),

  /* AC and refrigeration */
  p('condenser_coil', L('condenser coil', 'कंडेंसर कॉइल', 'condenser coil'), 'f', ['condenser', 'condenser coil', 'kandenser', 'कंडेंसर']),
  p('expansion_valve', L('expansion valve', 'एक्सपेंशन वाल्व', 'expansion valve'), 'm', ['expansion valve', 'capillary', 'capillary tube', 'केपिलरी']),
  p('defrost_heater', L('defrost heater', 'डीफ्रॉस्ट हीटर', 'defrost heater'), 'm', ['defrost heater', 'defrost timer', 'डीफ्रॉस्ट']),

  /* vehicles */
  p('spark_plug', L('spark plug', 'स्पार्क प्लग', 'spark plug'), 'm', ['spark plug', 'plug', 'sparkplug', 'स्पार्क प्लग', 'प्लग']),
  p('clutch_plate', L('clutch plate', 'क्लच प्लेट', 'clutch plate'), 'f', ['clutch plate', 'clutch plates', 'clutch kit', 'क्लच प्लेट']),
  p('clutch_cable', L('clutch cable', 'क्लच केबल', 'clutch cable'), 'f', ['clutch cable', 'clutch wire', 'क्लच केबल', 'क्लच वायर']),
  p('brake_pad', L('brake pad', 'ब्रेक पैड', 'brake pad'), 'm', ['brake pad', 'brake pads', 'brake shoe', 'brake liner', 'ब्रेक पैड', 'ब्रेक शू']),
  p('brake_oil', L('brake oil', 'ब्रेक ऑयल', 'brake fluid'), 'm', ['brake oil', 'brake fluid', 'ब्रेक ऑयल']),
  p('chain_sprocket', L('chain set', 'चेन सेट', 'chain and sprocket'), 'm', ['chain sprocket', 'chain set', 'chain kit', 'chain', 'sprocket', 'चेन', 'चेन सेट', 'ચેન']),
  p('tyre', L('tyre', 'टायर', 'tyre'), 'm', ['tyre', 'tire', 'tube', 'tayar', 'टायर', 'ट्यूब', 'ટાયર']),
  p('engine_oil', L('engine oil', 'इंजन ऑयल', 'engine oil'), 'm', ['engine oil', 'oil change', 'mobil oil', 'इंजन ऑयल', 'मोबिल']),
  p('air_filter', L('air filter', 'एयर फ़िल्टर', 'air filter'), 'm', ['air filter', 'एयर फिल्टर']),
  p('carburettor', L('carburettor', 'कार्बोरेटर', 'carburettor'), 'm', ['carburettor', 'carburetor', 'carb', 'karborator', 'कार्बोरेटर', 'कार्बुरेटर']),
  p('self_motor', L('self motor', 'सेल्फ़ मोटर', 'starter motor'), 'f', ['self motor', 'starter motor', 'self starter motor', 'सेल्फ मोटर']),
  p('clutch_bearing', L('bearing', 'बेयरिंग', 'wheel bearing'), 'm', ['wheel bearing', 'clutch bearing']),
  p('radiator', L('radiator', 'रेडिएटर', 'radiator'), 'm', ['radiator', 'coolant', 'रेडिएटर', 'कूलेंट']),
  p('fan_belt', L('belt', 'बेल्ट', 'fan belt'), 'm', ['fan belt', 'timing belt', 'drive belt', 'फैन बेल्ट']),
  p('headlight', L('headlight', 'हेडलाइट', 'headlight'), 'f', ['headlight', 'head light', 'headlamp', 'हेडलाइट', 'હેડલાઇટ']),
  p('horn_part', L('horn', 'हॉर्न', 'horn'), 'm', ['horn badla', 'horn lagaya', 'new horn']),
  p('shock_absorber', L('shocker', 'शॉकर', 'shock absorber'), 'm', ['shock absorber', 'shocker', 'shockup', 'शॉकर', 'શોકર']),
  p('cdi', L('CDI', 'सीडीआई', 'CDI unit', { sayHi: 'सी डी आई', sayEn: 'C D I' }), 'm', ['cdi', 'c d i', 'सीडीआई']),
  p('rectifier', L('regulator rectifier', 'रेगुलेटर रेक्टिफायर', 'regulator rectifier'), 'm', ['rectifier', 'regulator rectifier', 'रेक्टिफायर']),
  p('silencer', L('silencer', 'साइलेंसर', 'silencer'), 'm', ['silencer', 'exhaust', 'साइलेंसर', 'સાયલેન્સર']),
  p('gearbox', L('gearbox', 'गियरबॉक्स', 'gearbox'), 'm', ['gearbox', 'gear box', 'गियरबॉक्स']),
  p('injector', L('injector', 'इंजेक्टर', 'fuel injector'), 'm', ['injector', 'fuel injector', 'इंजेक्टर']),
  p('fuel_pump', L('fuel pump', 'फ्यूल पंप', 'fuel pump'), 'm', ['fuel pump', 'petrol pump motor', 'फ्यूल पंप']),

  /* electrical */
  p('mcb', L('MCB', 'एमसीबी', 'MCB', { sayHi: 'एम सी बी', sayEn: 'M C B' }), 'f', ['mcb', 'm c b', 'circuit breaker', 'rccb', 'elcb', 'एमसीबी']),
  p('socket_part', L('socket', 'सॉकेट', 'socket'), 'm', ['socket badla', 'new socket', 'plug socket', 'सॉकेट']),
  p('choke', L('choke', 'चोक', 'choke'), 'm', ['choke badla', 'ballast', 'चोक बदला']),
  p('led_driver', L('LED driver', 'एलईडी ड्राइवर', 'LED driver', { sayHi: 'एल ई डी ड्राइवर', sayEn: 'L E D driver' }), 'm', ['led driver', 'driver', 'ड्राइवर']),
  p('contactor', L('contactor', 'कॉन्टैक्टर', 'contactor'), 'm', ['contactor', 'starter', 'dol starter', 'कॉन्टैक्टर', 'स्टार्टर']),
  p('earthing', L('earthing', 'अर्थिंग', 'earthing'), 'f', ['earthing', 'earth wire', 'arthing', 'अर्थिंग']),

  /* plumbing */
  p('washer', L('washer', 'वॉशर', 'washer'), 'm', ['washer', 'rubber washer', 'vasher', 'वॉशर', 'वाशर', 'વોશર']),
  p('valve', L('valve', 'वाल्व', 'valve'), 'm', ['valve', 'gate valve', 'ball valve', 'angle valve', 'stop cock', 'वाल्व', 'वॉल्व', 'વાલ્વ']),
  p('cartridge', L('cartridge', 'कार्ट्रिज', 'cartridge'), 'm', ['cartridge', 'spindle', 'कार्ट्रिज', 'स्पिंडल']),
  p('flush_valve', L('flush valve', 'फ्लश वाल्व', 'flush valve'), 'm', ['flush valve', 'flush tank', 'siphon', 'cistern', 'फ्लश वाल्व', 'फ्लश टैंक']),
  p('float_valve', L('float valve', 'फ्लोट वाल्व', 'float valve'), 'm', ['float valve', 'ball cock', 'float', 'फ्लोट वाल्व']),
  p('foot_valve', L('foot valve', 'फुट वाल्व', 'foot valve'), 'm', ['foot valve', 'non return valve', 'फुट वाल्व']),
  p('impeller', L('impeller', 'इम्पेलर', 'impeller'), 'm', ['impeller', 'impellar', 'इम्पेलर']),
  p('pipe_fitting', L('fitting', 'फिटिंग', 'pipe fitting'), 'f', ['elbow', 'tee', 'coupling', 'union', 'socket joint', 'joint', 'एल्बो', 'जोड़']),
  p('trap', L('trap', 'ट्रैप', 'trap'), 'm', ['trap', 'p trap', 'bottle trap', 'waste pipe', 'ट्रैप']),
  p('health_faucet', L('health faucet', 'हेल्थ फॉसेट', 'health faucet'), 'm', ['health faucet', 'jet spray', 'हेल्थ फॉसेट', 'जेट स्प्रे']),
];

const b = (id: string, name: string, words: string[], sayHi?: string): BrandDef => ({ id, name, words, ...(sayHi ? { sayHi } : {}) });

export const extraBrands: BrandDef[] = [
  /* electronics, mobile, computer */
  b('sony', 'Sony', ['sony', 'सोनी'], 'सोनी'),
  b('mi', 'Xiaomi', ['mi', 'redmi', 'xiaomi', 'शाओमी', 'रेडमी'], 'रेडमी'),
  b('oneplus', 'OnePlus', ['oneplus', 'one plus', 'वनप्लस'], 'वनप्लस'),
  b('apple', 'Apple', ['apple', 'iphone', 'एप्पल'], 'एप्पल'),
  b('vivo', 'Vivo', ['vivo', 'वीवो'], 'वीवो'),
  b('oppo', 'Oppo', ['oppo', 'ओप्पो'], 'ओप्पो'),
  b('realme', 'Realme', ['realme', 'real me', 'रियलमी'], 'रियलमी'),
  b('motorola', 'Motorola', ['motorola', 'moto', 'मोटोरोला'], 'मोटोरोला'),
  b('nokia', 'Nokia', ['nokia', 'नोकिया'], 'नोकिया'),
  b('dell', 'Dell', ['dell', 'डेल'], 'डेल'),
  b('hp', 'HP', ['hp', 'h p', 'एचपी'], 'एच पी'),
  b('lenovo', 'Lenovo', ['lenovo', 'लेनोवो'], 'लेनोवो'),
  b('asus', 'Asus', ['asus', 'आसुस'], 'आसुस'),
  b('acer', 'Acer', ['acer', 'एसर'], 'एसर'),
  b('tcl', 'TCL', ['tcl', 't c l'], 'टी सी एल'),
  b('microtek', 'Microtek', ['microtek', 'माइक्रोटेक'], 'माइक्रोटेक'),
  b('luminous', 'Luminous', ['luminous', 'ल्यूमिनस'], 'ल्यूमिनस'),
  b('exide', 'Exide', ['exide', 'एक्साइड'], 'एक्साइड'),
  b('amaron', 'Amaron', ['amaron', 'अमरॉन'], 'अमरॉन'),
  b('canon', 'Canon', ['canon', 'कैनन'], 'कैनन'),
  b('epson', 'Epson', ['epson', 'एप्सन'], 'एप्सन'),
  b('tplink', 'TP-Link', ['tp link', 'tplink', 'टीपी लिंक'], 'टी पी लिंक'),
  b('boat', 'boAt', ['boat', 'बोट'], 'बोट'),
  /* vehicles */
  b('maruti', 'Maruti Suzuki', ['maruti', 'maruti suzuki', 'suzuki', 'मारुति', 'સુઝુકી'], 'मारुति'),
  b('hyundai', 'Hyundai', ['hyundai', 'hundai', 'हुंडई'], 'हुंडई'),
  b('tata', 'Tata', ['tata', 'टाटा', 'ટાટા'], 'टाटा'),
  b('mahindra', 'Mahindra', ['mahindra', 'महिंद्रा'], 'महिंद्रा'),
  b('honda', 'Honda', ['honda', 'होंडा', 'હોન્ડા'], 'होंडा'),
  b('hero', 'Hero', ['hero', 'hero honda', 'हीरो'], 'हीरो'),
  b('tvs', 'TVS', ['tvs', 't v s', 'टीवीएस'], 'टी वी एस'),
  b('royal_enfield', 'Royal Enfield', ['royal enfield', 'enfield', 'bullet', 'रॉयल एनफील्ड'], 'रॉयल एनफील्ड'),
  b('yamaha', 'Yamaha', ['yamaha', 'यामाहा'], 'यामाहा'),
  b('toyota', 'Toyota', ['toyota', 'टोयोटा'], 'टोयोटा'),
  b('kia', 'Kia', ['kia', 'किआ'], 'किआ'),
  b('ather', 'Ather', ['ather', 'एथर'], 'एथर'),
  b('ola', 'Ola Electric', ['ola', 'ola electric', 'ओला'], 'ओला'),
  b('piaggio', 'Piaggio', ['piaggio', 'ape', 'पियाजियो'], 'पियाजियो'),
  b('ashok_leyland', 'Ashok Leyland', ['ashok leyland', 'leyland', 'अशोक लेलैंड'], 'अशोक लेलैंड'),
  /* electrical and plumbing */
  b('anchor', 'Anchor', ['anchor', 'एंकर'], 'एंकर'),
  b('legrand', 'Legrand', ['legrand', 'लेग्रांड'], 'लेग्रांड'),
  b('polycab', 'Polycab', ['polycab', 'पॉलीकैब'], 'पॉलीकैब'),
  b('finolex', 'Finolex', ['finolex', 'फिनोलेक्स'], 'फिनोलेक्स'),
  b('philips', 'Philips', ['philips', 'फिलिप्स'], 'फिलिप्स'),
  b('syska', 'Syska', ['syska', 'सिस्का'], 'सिस्का'),
  b('schneider', 'Schneider', ['schneider', 'श्नाइडर'], 'श्नाइडर'),
  b('kirloskar', 'Kirloskar', ['kirloskar', 'किर्लोस्कर'], 'किर्लोस्कर'),
  b('texmo', 'Texmo', ['texmo', 'टेक्समो'], 'टेक्समो'),
  b('jaquar', 'Jaquar', ['jaquar', 'jaguar', 'जैक्वार'], 'जैक्वार'),
  b('cera', 'Cera', ['cera', 'सेरा'], 'सेरा'),
  b('hindware', 'Hindware', ['hindware', 'हिंदवेयर'], 'हिंदवेयर'),
  b('parryware', 'Parryware', ['parryware', 'पैरीवेयर'], 'पैरीवेयर'),
  b('supreme', 'Supreme', ['supreme', 'सुप्रीम'], 'सुप्रीम'),
  b('astral', 'Astral', ['astral', 'एस्ट्रल'], 'एस्ट्रल'),
  b('ashirvad', 'Ashirvad', ['ashirvad', 'ashirwad', 'आशीर्वाद'], 'आशीर्वाद'),
  b('sintex', 'Sintex', ['sintex brand'], 'सिंटेक्स'),
];
