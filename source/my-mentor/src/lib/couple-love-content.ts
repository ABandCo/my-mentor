// Couple Space "romance" content: the daily question bank, love-note templates, date ideas and couple rewards.
// All text is original, written for this app (ideas drawn from well-known research themes: knowing each other's
// inner world, gradual closeness questions, gratitude, shared dreams). Nothing explicit, nothing that scores a partner.
// Languages: English, Hindi (Devanagari), Hinglish.
import type { L3 } from './couple-content';

const L = (en: string, hi: string, hl: string): L3 => ({ en, hi, hl });

export type QCat = 'memory' | 'know' | 'deep' | 'dream' | 'thanks' | 'play';
export type Question = { id: string; cat: QCat; q: L3 };

export const Q_CAT_LABEL: Record<QCat, L3> = {
  memory: L('A memory', 'एक याद', 'Ek yaad'),
  know: L('Know me better', 'मुझे और जानो', 'Mujhe aur jaano'),
  deep: L('A deeper one', 'थोड़ा गहरा', 'Thoda gehra'),
  dream: L('Our dreams', 'हमारे सपने', 'Humare sapne'),
  thanks: L('Gratitude', 'शुक्रिया', 'Shukriya'),
  play: L('Just for fun', 'बस मज़े के लिए', 'Bas mazze ke liye'),
};

export const QUESTIONS: Question[] = [
  // memories
  { id: 'm1', cat: 'memory', q: L('Which small moment from our early days still makes you smile?', 'हमारे शुरुआती दिनों का कौन-सा छोटा पल आज भी आपको मुस्कुरा देता है?', 'Humare shuruaati dinon ka kaun sa chhota pal aaj bhi aapko smile de deta hai?') },
  { id: 'm2', cat: 'memory', q: L('Which trip or outing of ours would you happily live again tomorrow?', 'हमारी कौन-सी यात्रा या घूमना आप कल फिर से जीना चाहेंगे?', 'Humari kaun si trip ya outing aap kal phir se jeena chahoge?') },
  { id: 'm3', cat: 'memory', q: L('When did you first feel, "this is my person"?', 'आपको पहली बार कब लगा, "यही मेरा इंसान है"?', 'Aapko pehli baar kab laga, "yahi mera insaan hai"?') },
  { id: 'm4', cat: 'memory', q: L('Which meal we shared do you still remember, and why?', 'हमने साथ जो खाना खाया, उनमें से कौन-सा आपको अब भी याद है, और क्यों?', 'Humne saath jo khana khaya, usme se kaun sa aapko ab bhi yaad hai, aur kyun?') },
  { id: 'm5', cat: 'memory', q: L('What did I do in our first year that surprised you?', 'हमारे पहले साल में मैंने ऐसा क्या किया जिसने आपको हैरान किया?', 'Humare pehle saal mein maine aisa kya kiya jisne aapko surprise kiya?') },
  { id: 'm6', cat: 'memory', q: L('Which song reminds you of us?', 'कौन-सा गाना आपको हमारी याद दिलाता है?', 'Kaun sa gaana aapko humari yaad dilata hai?') },
  { id: 'm7', cat: 'memory', q: L('Which hard time did we get through that made us stronger?', 'कौन-सा कठिन समय हमने साथ पार किया जिसने हमें मज़बूत बनाया?', 'Kaun sa mushkil time humne saath paar kiya jisne humein mazboot banaya?') },
  { id: 'm8', cat: 'memory', q: L('What was the funniest thing that has happened to the two of us?', 'हम दोनों के साथ हुई सबसे मज़ेदार बात कौन-सी है?', 'Hum dono ke saath hui sabse funny baat kaun si hai?') },
  { id: 'm9', cat: 'memory', q: L('What did you think of me the very first time we met?', 'पहली मुलाक़ात में आपने मेरे बारे में क्या सोचा था?', 'Pehli mulaqat mein aapne mere baare mein kya socha tha?') },
  { id: 'm10', cat: 'memory', q: L('Which family occasion made you feel proud to be with me?', 'किस पारिवारिक मौक़े पर आपको मेरे साथ होने पर गर्व हुआ?', 'Kis family occasion par aapko mere saath hone par garv hua?') },
  // knowing each other's world
  { id: 'k1', cat: 'know', q: L('What is one worry on your mind this week that I may not know about?', 'इस हफ़्ते आपके मन में कौन-सी चिंता है जो शायद मुझे पता न हो?', 'Is hafte aapke mann mein kaun si chinta hai jo shayad mujhe pata na ho?') },
  { id: 'k2', cat: 'know', q: L('Which small gesture from me makes you feel most loved?', 'मेरा कौन-सा छोटा-सा इशारा आपको सबसे ज़्यादा प्यार महसूस कराता है?', 'Mera kaun sa chhota sa gesture aapko sabse zyada pyaar mehsoos karata hai?') },
  { id: 'k3', cat: 'know', q: L('What are you looking forward to this month?', 'इस महीने आप किस चीज़ का इंतज़ार कर रहे हैं?', 'Is mahine aap kis cheez ka intezaar kar rahe ho?') },
  { id: 'k4', cat: 'know', q: L('What stressed you today, and what would have helped?', 'आज किस बात ने आपको परेशान किया, और किस चीज़ से मदद मिलती?', 'Aaj kis baat ne aapko pareshan kiya, aur kis cheez se madad milti?') },
  { id: 'k5', cat: 'know', q: L('What is your idea of a perfect lazy Sunday together?', 'साथ में एक आरामदायक, परफ़ेक्ट रविवार आपके लिए कैसा होगा?', 'Saath mein ek perfect lazy Sunday aapke liye kaisa hoga?') },
  { id: 'k6', cat: 'know', q: L('Which comfort food would you love me to make or bring for you?', 'कौन-सा पसंदीदा खाना आप चाहेंगे कि मैं आपके लिए बनाऊँ या लाऊँ?', 'Kaun sa comfort food aap chahoge ki main aapke liye banaun ya laaun?') },
  { id: 'k7', cat: 'know', q: L('Which part of your day do you most wish I were there for?', 'दिन के किस हिस्से में आप सबसे ज़्यादा चाहते हैं कि मैं साथ होऊँ?', 'Din ke kis hisse mein aap sabse zyada chahte ho ki main saath hoon?') },
  { id: 'k8', cat: 'know', q: L('When do you feel most respected by me?', 'आपको मुझसे सबसे ज़्यादा सम्मान कब महसूस होता है?', 'Aapko mujhse sabse zyada respect kab feel hoti hai?') },
  { id: 'k9', cat: 'know', q: L('What is one way I can support you better this week?', 'इस हफ़्ते मैं आपका साथ और अच्छे से कैसे दे सकता/सकती हूँ?', 'Is hafte main aapka saath aur achhe se kaise de sakta/sakti hoon?') },
  { id: 'k10', cat: 'know', q: L('Who is a friend you would like us to spend more time with?', 'किस दोस्त के साथ आप चाहेंगे कि हम ज़्यादा समय बिताएँ?', 'Kis dost ke saath aap chahoge ki hum zyada time bitayein?') },
  // deeper closeness
  { id: 'd1', cat: 'deep', q: L('Which dream have you carried for a long time but not acted on yet?', 'कौन-सा सपना आप लंबे समय से संजोए हैं पर अभी तक उस पर काम नहीं किया?', 'Kaun sa sapna aap lambe time se sanjoye ho par abhi tak uspar kaam nahi kiya?') },
  { id: 'd2', cat: 'deep', q: L('What do you value most in our friendship, beyond being married?', 'शादी से आगे, हमारी दोस्ती में आपको सबसे ज़्यादा क्या अच्छा लगता है?', 'Shaadi se aage, humari dosti mein aapko sabse zyada kya achha lagta hai?') },
  { id: 'd3', cat: 'deep', q: L('Which memory from your whole life do you treasure most?', 'पूरी ज़िंदगी की कौन-सी याद आपको सबसे क़ीमती लगती है?', 'Poori zindagi ki kaun si yaad aapko sabse keemti lagti hai?') },
  { id: 'd4', cat: 'deep', q: L('What would make you feel your life was well lived?', 'किस बात से आपको लगेगा कि ज़िंदगी अच्छी तरह जी?', 'Kis baat se aapko lagega ki zindagi achhi tarah jee?') },
  { id: 'd5', cat: 'deep', q: L('Is there something you have never told me but would like to? Only if you want to.', 'क्या कोई बात है जो आपने कभी नहीं कही पर कहना चाहेंगे? सिर्फ़ अगर आप चाहें।', 'Kya koi baat hai jo aapne kabhi nahi kahi par kehna chahoge? Sirf agar aap chaho.') },
  { id: 'd6', cat: 'deep', q: L('What does "home" feel like to you?', 'आपके लिए "घर" कैसा महसूस होता है?', 'Aapke liye "ghar" kaisa feel hota hai?') },
  { id: 'd7', cat: 'deep', q: L('What are you proud of yourself for this year?', 'इस साल आपको अपने ऊपर किस बात का गर्व है?', 'Is saal aapko apne upar kis baat ka garv hai?') },
  { id: 'd8', cat: 'deep', q: L('What would you like our home to be known for?', 'आप चाहेंगे कि हमारा घर किस बात के लिए जाना जाए?', 'Aap chahoge ki humara ghar kis baat ke liye jaana jaaye?') },
  { id: 'd9', cat: 'deep', q: L('What from your childhood home would you like to keep in ours, and what would you leave behind?', 'अपने बचपन के घर की कौन-सी बात आप हमारे घर में रखना चाहेंगे, और कौन-सी पीछे छोड़ना?', 'Apne bachpan ke ghar ki kaun si baat aap humare ghar mein rakhna chahoge, aur kaun si peeche chhodna?') },
  { id: 'd10', cat: 'deep', q: L('When do you feel closest to me?', 'आप मुझसे सबसे ज़्यादा क़रीब कब महसूस करते हैं?', 'Aap mujhse sabse zyada close kab feel karte ho?') },
  // dreams and future
  { id: 'f1', cat: 'dream', q: L('Where in the world would you love us to go together next?', 'दुनिया में अगली बार हम साथ कहाँ जाएँ, आपका मन क्या कहता है?', 'Duniya mein agli baar hum saath kahan jaayein, aapka mann kya kehta hai?') },
  { id: 'f2', cat: 'dream', q: L('What would our ideal ordinary day look like ten years from now?', 'दस साल बाद हमारा एक आदर्श, साधारण दिन कैसा होगा?', 'Das saal baad humara ek ideal, normal din kaisa hoga?') },
  { id: 'f3', cat: 'dream', q: L('What is one new thing you would love us to learn together?', 'कौन-सी नई चीज़ आप चाहेंगे कि हम साथ सीखें?', 'Kaun si nayi cheez aap chahoge ki hum saath seekhein?') },
  { id: 'f4', cat: 'dream', q: L('Which tradition would you like the two of us to start?', 'कौन-सी परंपरा आप चाहेंगे कि हम दोनों शुरू करें?', 'Kaun si tradition aap chahoge ki hum dono shuru karein?') },
  { id: 'f5', cat: 'dream', q: L('If we had one free week with no work, how would you spend it with me?', 'अगर एक हफ़्ता बिना काम के मिले, तो आप उसे मेरे साथ कैसे बिताएँगे?', 'Agar ek hafta bina kaam ke mile, to aap use mere saath kaise bitaoge?') },
  { id: 'f6', cat: 'dream', q: L('Which goal of yours can I cheer for this year?', 'इस साल आपके किस लक्ष्य के लिए मैं आपका हौसला बढ़ाऊँ?', 'Is saal aapke kis goal ke liye main aapka hausla badhaun?') },
  { id: 'f7', cat: 'dream', q: L('What kind of old couple do you hope we become?', 'आप चाहते हैं कि बुढ़ापे में हम कैसा जोड़ा बनें?', 'Aap chahte ho ki budhape mein hum kaisa couple banein?') },
  { id: 'f8', cat: 'dream', q: L('Which small treat should we give ourselves this year?', 'इस साल हमें खुद को कौन-सा छोटा-सा तोहफ़ा देना चाहिए?', 'Is saal humein khud ko kaun sa chhota sa treat dena chahiye?') },
  { id: 'f9', cat: 'dream', q: L('What is one thing we should stop doing to have more time for us?', 'हमें क्या करना बंद करना चाहिए ताकि हमारे लिए ज़्यादा समय निकले?', 'Humein kya karna band karna chahiye taaki humare liye zyada time nikle?') },
  { id: 'f10', cat: 'dream', q: L('How would you like to celebrate our next anniversary?', 'हमारी अगली सालगिरह आप कैसे मनाना चाहेंगे?', 'Humari agli anniversary aap kaise manana chahoge?') },
  // gratitude
  { id: 't1', cat: 'thanks', q: L('What did I do recently that you were thankful for but did not say?', 'हाल में मैंने ऐसा क्या किया जिसके लिए आप शुक्रगुज़ार थे पर कहा नहीं?', 'Haal mein maine aisa kya kiya jiske liye aap thankful the par kaha nahi?') },
  { id: 't2', cat: 'thanks', q: L('What is something about me you hope never changes?', 'मेरी कौन-सी बात आप चाहते हैं कि कभी न बदले?', 'Meri kaun si baat aap chahte ho ki kabhi na badle?') },
  { id: 't3', cat: 'thanks', q: L('In what way do I make your life easier?', 'मैं आपकी ज़िंदगी को किस तरह आसान बनाता/बनाती हूँ?', 'Main aapki zindagi ko kis tarah aasan banata/banati hoon?') },
  { id: 't4', cat: 'thanks', q: L('Which quality of mine did you not notice at first but love now?', 'मेरी कौन-सी ख़ूबी आपने पहले नहीं देखी थी पर अब अच्छी लगती है?', 'Meri kaun si khoobi aapne pehle nahi dekhi thi par ab achhi lagti hai?') },
  { id: 't5', cat: 'thanks', q: L('What did I do this week that made you smile?', 'इस हफ़्ते मैंने क्या किया जिससे आप मुस्कुराए?', 'Is hafte maine kya kiya jisse aap muskuraye?') },
  { id: 't6', cat: 'thanks', q: L('In what way have you seen me grow since we met?', 'हमारे मिलने के बाद से आपने मुझे किस तरह बढ़ते देखा है?', 'Humare milne ke baad se aapne mujhe kis tarah grow karte dekha hai?') },
  { id: 't7', cat: 'thanks', q: L('What about our life together makes you feel lucky?', 'हमारी साथ की ज़िंदगी में किस बात से आप ख़ुद को ख़ुशक़िस्मत मानते हैं?', 'Humari saath ki zindagi mein kis baat se aap khud ko lucky maante ho?') },
  { id: 't8', cat: 'thanks', q: L('Which compliment from me do you still remember?', 'मेरी कौन-सी तारीफ़ आपको अब भी याद है?', 'Meri kaun si taareef aapko ab bhi yaad hai?') },
  { id: 't9', cat: 'thanks', q: L('What am I good at that you admire?', 'मैं किस चीज़ में अच्छा/अच्छी हूँ जिसकी आप क़द्र करते हैं?', 'Main kis cheez mein achha/achhi hoon jiski aap kadar karte ho?') },
  { id: 't10', cat: 'thanks', q: L('Which everyday thing about us do you secretly love?', 'हमारी रोज़ की कौन-सी बात आपको चुपके से बहुत अच्छी लगती है?', 'Humari roz ki kaun si baat aapko chupke se bahut achhi lagti hai?') },
  // playful
  { id: 'p1', cat: 'play', q: L('If the two of us were a dish, which dish would we be?', 'अगर हम दोनों एक पकवान होते, तो कौन-सा होते?', 'Agar hum dono ek dish hote, to kaun si hote?') },
  { id: 'p2', cat: 'play', q: L('Which film couple are we most like?', 'हम किस फ़िल्मी जोड़े जैसे सबसे ज़्यादा हैं?', 'Hum kis filmi couple jaise sabse zyada hain?') },
  { id: 'p3', cat: 'play', q: L('Which silly habit of mine do you find cute?', 'मेरी कौन-सी बेतुकी आदत आपको प्यारी लगती है?', 'Meri kaun si silly aadat aapko cute lagti hai?') },
  { id: 'p4', cat: 'play', q: L('If we opened a small café together, what would we name it?', 'अगर हम साथ एक छोटा कैफ़े खोलें, तो उसका नाम क्या रखेंगे?', 'Agar hum saath ek chhota café kholein, to uska naam kya rakhenge?') },
  { id: 'p5', cat: 'play', q: L('Chai date or coffee date? And where?', 'चाय डेट या कॉफ़ी डेट? और कहाँ?', 'Chai date ya coffee date? Aur kahan?') },
  { id: 'p6', cat: 'play', q: L('Which song should play when you walk into a room?', 'जब आप कमरे में आएँ तो कौन-सा गाना बजना चाहिए?', 'Jab aap room mein aao to kaun sa gaana bajna chahiye?') },
  { id: 'p7', cat: 'play', q: L('If we swapped roles for a day, what would you do first?', 'अगर एक दिन के लिए हम भूमिकाएँ बदल लें, तो आप सबसे पहले क्या करेंगे?', 'Agar ek din ke liye hum roles badal lein, to aap sabse pehle kya karoge?') },
  { id: 'p8', cat: 'play', q: L('Which nickname for me is your favourite, or should be?', 'मेरा कौन-सा प्यार का नाम आपको सबसे पसंद है, या होना चाहिए?', 'Mera kaun sa pyaar ka naam aapko sabse pasand hai, ya hona chahiye?') },
  { id: 'p9', cat: 'play', q: L('Which game should we play together this week?', 'इस हफ़्ते हमें साथ कौन-सा खेल खेलना चाहिए?', 'Is hafte humein saath kaun sa game khelna chahiye?') },
  { id: 'p10', cat: 'play', q: L('Plan me a dream surprise in your head, with no limits. What is it?', 'बिना किसी सीमा के, मन में मेरे लिए एक सपनों वाला सरप्राइज़ सोचिए। वह क्या है?', 'Bina kisi limit ke, mann mein mere liye ek dream surprise socho. Woh kya hai?') },
];

/** One-tap love-note templates. */
export const NOTE_TEMPLATES: { id: string; t: L3 }[] = [
  { id: 'think', t: L('Thinking of you ❤️', 'तुम्हारी याद आ रही है ❤️', 'Tumhari yaad aa rahi hai ❤️') },
  { id: 'thanks', t: L('Thank you for today 🙏', 'आज के लिए शुक्रिया 🙏', 'Aaj ke liye thank you 🙏') },
  { id: 'proud', t: L('So proud of you 🌟', 'मुझे तुम पर बहुत गर्व है 🌟', 'Mujhe tum par bahut garv hai 🌟') },
  { id: 'tea', t: L('Can’t wait for tonight’s tea ☕', 'आज शाम की चाय का इंतज़ार है ☕', 'Aaj shaam ki chai ka intezaar hai ☕') },
  { id: 'smile', t: L('You make me smile 😊', 'तुम मुझे मुस्कुरा देते/देती हो 😊', 'Tum mujhe smile de dete/deti ho 😊') },
  { id: 'eat', t: L('Did you eat? Take a small break 🍲', 'खाना खाया? थोड़ा आराम कर लो 🍲', 'Khana khaya? Thoda break le lo 🍲') },
];

export type DateIdea = { id: string; emoji: string; where: 'home' | 'out'; cost: 'free' | 'low' | 'treat'; t: L3 };
export const DATE_IDEAS: DateIdea[] = [
  { id: 'terrace', emoji: '🍵', where: 'home', cost: 'free', t: L('Terrace chai and stargazing', 'छत पर चाय और तारे देखना', 'Chhat par chai aur taare dekhna') },
  { id: 'movie', emoji: '🎬', where: 'home', cost: 'low', t: L('Movie night with home-made popcorn, phones away', 'घर के बने पॉपकॉर्न के साथ मूवी नाइट, फ़ोन दूर', 'Ghar ke popcorn ke saath movie night, phone door') },
  { id: 'cook', emoji: '🍳', where: 'home', cost: 'low', t: L('Cook a new recipe together', 'साथ मिलकर कोई नई रेसिपी बनाएँ', 'Saath milkar koi nayi recipe banao') },
  { id: 'candle', emoji: '🕯️', where: 'home', cost: 'low', t: L('Candle-light dinner at home', 'घर पर कैंडल-लाइट डिनर', 'Ghar par candle-light dinner') },
  { id: 'photos', emoji: '📸', where: 'home', cost: 'free', t: L('Look through old photos and pick our ten favourites', 'पुरानी तस्वीरें देखें और अपनी दस पसंदीदा चुनें', 'Purani photos dekho aur apni das favourite chuno') },
  { id: 'letters', emoji: '💌', where: 'home', cost: 'free', t: L('Write each other a letter and read it aloud', 'एक-दूसरे को पत्र लिखें और पढ़कर सुनाएँ', 'Ek dusre ko letter likho aur padhkar sunao') },
  { id: 'games', emoji: '🎲', where: 'home', cost: 'free', t: L('Carrom, cards or a board-game night', 'कैरम, ताश या बोर्ड-गेम की रात', 'Carrom, taash ya board-game night') },
  { id: 'dance', emoji: '🎶', where: 'home', cost: 'free', t: L('Make a playlist of "our songs" and dance in the living room', '"हमारे गानों" की प्लेलिस्ट बनाएँ और बैठक में नाचें', '"Humare gaano" ki playlist banao aur living room mein naacho') },
  { id: 'breakfast', emoji: '🧺', where: 'home', cost: 'low', t: L('Breakfast in bed for each other', 'एक-दूसरे के लिए बिस्तर पर नाश्ता', 'Ek dusre ke liye bed par breakfast') },
  { id: 'icecream', emoji: '🌙', where: 'out', cost: 'low', t: L('Late-night walk and an ice cream', 'रात की सैर और एक आइसक्रीम', 'Raat ki walk aur ek ice cream') },
  { id: 'sunrise', emoji: '🌅', where: 'out', cost: 'free', t: L('Sunrise walk at a lake or park nearby', 'पास की झील या पार्क में सूर्योदय की सैर', 'Paas ki lake ya park mein sunrise walk') },
  { id: 'street', emoji: '🛺', where: 'out', cost: 'low', t: L('Street-food trail in our city', 'अपने शहर में स्ट्रीट-फ़ूड की सैर', 'Apne shehar mein street-food trail') },
  { id: 'museum', emoji: '🏛️', where: 'out', cost: 'low', t: L('A museum or heritage place we have never seen', 'कोई संग्रहालय या धरोहर जो हमने कभी नहीं देखी', 'Koi museum ya heritage jagah jo humne kabhi nahi dekhi') },
  { id: 'picnic', emoji: '🌳', where: 'out', cost: 'low', t: L('Picnic in a park with home-made snacks', 'घर के बने नाश्ते के साथ पार्क में पिकनिक', 'Ghar ke snacks ke saath park mein picnic') },
  { id: 'temple', emoji: '🙏', where: 'out', cost: 'free', t: L('Temple visit and a quiet walk after', 'मंदिर दर्शन और उसके बाद शांत सैर', 'Mandir darshan aur uske baad shaant walk') },
  { id: 'pottery', emoji: '🎨', where: 'out', cost: 'treat', t: L('Try a pottery or painting class together', 'साथ में पॉटरी या पेंटिंग क्लास आज़माएँ', 'Saath mein pottery ya painting class try karo') },
  { id: 'show', emoji: '🎭', where: 'out', cost: 'treat', t: L('A play, stand-up show or music concert', 'कोई नाटक, स्टैंड-अप शो या संगीत कार्यक्रम', 'Koi play, stand-up show ya music concert') },
  { id: 'drive', emoji: '🚗', where: 'out', cost: 'low', t: L('Long drive with old Hindi songs', 'पुराने हिंदी गानों के साथ लंबी ड्राइव', 'Purane Hindi gaano ke saath long drive') },
  { id: 'daytrip', emoji: '🏞️', where: 'out', cost: 'treat', t: L('Day trip to a nearby hill, fort or waterfall', 'पास की पहाड़ी, क़िले या झरने की एक दिन की सैर', 'Paas ki pahadi, qile ya jharne ki day trip') },
  { id: 'firstdate', emoji: '🍽️', where: 'out', cost: 'treat', t: L('Dinner where we had an early date, or somewhere new', 'जहाँ हमारी शुरुआती डेट हुई थी वहाँ डिनर, या कहीं नई जगह', 'Jahan humari shuruaati date hui thi wahan dinner, ya kahin nayi jagah') },
  { id: 'books', emoji: '📚', where: 'out', cost: 'low', t: L('Bookshop date: pick a book for each other', 'किताबों की दुकान पर डेट: एक-दूसरे के लिए किताब चुनें', 'Bookshop date: ek dusre ke liye kitaab chuno') },
  { id: 'yoga', emoji: '🧘', where: 'home', cost: 'free', t: L('Yoga or stretching together, then fresh juice', 'साथ में योग या स्ट्रेचिंग, फिर ताज़ा जूस', 'Saath mein yoga ya stretching, phir fresh juice') },
  { id: 'plant', emoji: '🌿', where: 'home', cost: 'low', t: L('Plant something together on the balcony', 'बालकनी में साथ मिलकर कुछ पौधा लगाएँ', 'Balcony mein saath milkar koi paudha lagao') },
  { id: 'puzzle', emoji: '🧩', where: 'home', cost: 'low', t: L('A jigsaw puzzle with tea', 'चाय के साथ जिगसॉ पज़ल', 'Chai ke saath jigsaw puzzle') },
  { id: 'karaoke', emoji: '🎤', where: 'home', cost: 'free', t: L('Karaoke night at home', 'घर पर कराओके की रात', 'Ghar par karaoke night') },
  { id: 'massage', emoji: '💆', where: 'home', cost: 'free', t: L('Head-massage swap, ten minutes each', 'बारी-बारी से दस-दस मिनट सिर की मालिश', 'Baari baari das das minute sar ki maalish') },
  { id: 'market', emoji: '🛍️', where: 'out', cost: 'low', t: L('Local market: each buys a small surprise for the other', 'लोकल बाज़ार: दोनों एक-दूसरे के लिए छोटा सरप्राइज़ ख़रीदें', 'Local market: dono ek dusre ke liye chhota surprise khareedo') },
  { id: 'firstfilm', emoji: '🍿', where: 'home', cost: 'free', t: L('Re-watch a film from our early days', 'हमारे शुरुआती दिनों की कोई फ़िल्म फिर से देखें', 'Humare shuruaati dinon ki koi film phir se dekho') },
  { id: 'match', emoji: '🏏', where: 'home', cost: 'free', t: L('Watch a match together with snacks and cheer loudly', 'नाश्ते के साथ मैच देखें और ज़ोर से चीयर करें', 'Snacks ke saath match dekho aur zor se cheer karo') },
  { id: 'childhood', emoji: '🥘', where: 'home', cost: 'low', t: L('Cook a dish from each other’s childhood', 'एक-दूसरे के बचपन का कोई पकवान बनाएँ', 'Ek dusre ke bachpan ki koi dish banao') },
  { id: 'dreamtrip', emoji: '🗺️', where: 'home', cost: 'free', t: L('Plan a dream trip on paper, no booking needed', 'काग़ज़ पर सपनों की यात्रा की योजना, बुकिंग ज़रूरी नहीं', 'Kagaz par dream trip plan karo, booking zaroori nahi') },
  { id: 'rain', emoji: '🌧️', where: 'out', cost: 'low', t: L('Rain walk and pakoras (in season)', 'बारिश में सैर और पकौड़े (मौसम में)', 'Baarish mein walk aur pakode (season mein)') },
  { id: 'cycle', emoji: '🚲', where: 'out', cost: 'low', t: L('Early-morning cycle ride', 'सुबह-सुबह साइकिल की सवारी', 'Subah subah cycle ride') },
  { id: 'mela', emoji: '🎡', where: 'out', cost: 'low', t: L('A fair or mela: try the silliest snack', 'मेला: सबसे अजीब नाश्ता आज़माएँ', 'Mela: sabse ajeeb snack try karo') },
  { id: 'view', emoji: '🌃', where: 'out', cost: 'treat', t: L('Rooftop café with a view', 'नज़ारे वाला रूफ़टॉप कैफ़े', 'View wala rooftop café') },
  { id: 'best10', emoji: '✍️', where: 'home', cost: 'free', t: L('Write "our ten best moments" together', 'साथ मिलकर "हमारे दस सबसे अच्छे पल" लिखें', 'Saath milkar "humare das best pal" likho') },
  { id: 'phonefree', emoji: '📵', where: 'home', cost: 'free', t: L('A phone-free evening: three hours, just us', 'फ़ोन-रहित शाम: तीन घंटे, बस हम', 'Phone-free shaam: teen ghante, bas hum') },
  { id: 'cafe', emoji: '🫖', where: 'home', cost: 'low', t: L('Recreate our favourite café drink at home', 'अपनी पसंदीदा कैफ़े ड्रिंक घर पर बनाएँ', 'Apni favourite café drink ghar par banao') },
  { id: 'dancestep', emoji: '💃', where: 'home', cost: 'free', t: L('Learn one dance step together from a video', 'वीडियो से साथ में एक डांस स्टेप सीखें', 'Video se saath mein ek dance step seekho') },
  { id: 'staycation', emoji: '🌄', where: 'out', cost: 'treat', t: L('A one-night staycation somewhere nearby', 'पास में कहीं एक रात का स्टेकेशन', 'Paas mein kahin ek raat ka staycation') },
];

/** What each 100 "Our points" unlocks, in turn. Nothing is bought by the app; it is a promise between the two of you. */
export const UNLOCKS: { id: string; emoji: string; t: L3 }[] = [
  { id: 'choice-date', emoji: '💞', t: L('A planned date, the chooser’s pick', 'एक तय डेट, चुनने वाले की पसंद', 'Ek planned date, chunne wale ki pasand') },
  { id: 'outing', emoji: '🚗', t: L('An outing of the chooser’s choice', 'चुनने वाले की पसंद की एक सैर', 'Chunne wale ki pasand ki ek outing') },
  { id: 'breakfast', emoji: '🧺', t: L('Breakfast in bed, made with love', 'प्यार से बना बिस्तर पर नाश्ता', 'Pyaar se bana bed par breakfast') },
  { id: 'evening', emoji: '🕯️', t: L('A phone-free evening with a small surprise', 'एक छोटे सरप्राइज़ के साथ फ़ोन-रहित शाम', 'Ek chhote surprise ke saath phone-free shaam') },
  { id: 'daytrip', emoji: '🏞️', t: L('A day trip together, the chooser plans it', 'साथ में एक दिन की यात्रा, चुनने वाला योजना बनाए', 'Saath mein ek day trip, chunne wala plan kare') },
];
