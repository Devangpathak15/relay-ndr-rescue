const lines = {
  warm: ["Hi!", "Namaste!", "नमस्ते!", "வணக்கம்!"],
  formal: ["Hello.", "Namaskar.", "नमस्कार।", "வணக்கம்."],
  whichSlot: [
    "Which slot works for you — morning, afternoon or evening?",
    "Subah, dopahar ya shaam?",
    "सुबह, दोपहर या शाम?",
    "காலை, மதியம் அல்லது மாலை?",
  ],
  whichDay: [
    "Which day? Today through the next three days, except Sunday.",
    "Kaunsa din? Aaj se agle 3 din tak, Sunday chhodkar.",
    "कौन सा दिन? आज से अगले 3 दिन तक, रविवार छोड़कर।",
    "எந்த நாள்? இன்று முதல் 3 நாட்கள் வரை, ஞாயிறு தவிர.",
  ],
  landmark: [
    "What landmark is nearby?",
    "Paas ka landmark bataiye.",
    "पास की कोई पहचान बताइए।",
    "அருகிலுள்ள அடையாளம் என்ன?",
  ],
  needPin: [
    "Please send the 6-digit PIN.",
    "6 digit PIN bhejein.",
    "6 अंकों का पिन भेजें।",
    "6 இலக்க பின்கோடு அனுப்பவும்.",
  ],
  clarify: [
    "Please choose one change at a time. Which should we handle first?",
    "Ek baar mein ek badlav. Pehle kya karein?",
    "एक बार में एक बदलाव। पहले क्या करें?",
    "ஒரு நேரத்தில் ஒரு மாற்றம். முதலில் எது?",
  ],
  private: [
    "Please leave out personal contact details and payment secrets. I can only help with delivery.",
    "Phone number ya OTP na bhejein. Sirf delivery mein madad kar sakta hoon.",
    "फ़ोन नंबर या ओटीपी न भेजें। मैं केवल डिलीवरी में मदद कर सकता हूँ।",
    "தொலைபேசி எண் அல்லது OTP அனுப்ப வேண்டாம். டெலிவரிக்கு மட்டும் உதவ முடியும்.",
  ],
  askPay: [
    "For a payment link, type “pay online”.",
    "Payment link ke liye “pay online” likhein.",
    "लिंक के लिए “ऑनलाइन” लिखें।",
    "இணைப்பிற்கு “ஆன்லைன்” என எழுதவும்.",
  ],
  askReturn: [
    "If you want to return the parcel, type “cancel”.",
    "Wapas bhejne ke liye “cancel” likhein.",
    "वापस भेजने के लिए “रद्द” लिखें।",
    "திருப்பி அனுப்ப “ரத்து” என எழுதவும்.",
  ],
  paymentDone: [
    "Payment link requested. Payment is still pending.",
    "Payment link ki request ho gayi. Payment abhi baaki hai.",
    "भुगतान लिंक का अनुरोध किया गया है। भुगतान अभी बाकी है।",
    "கட்டண இணைப்பு கோரப்பட்டது. கட்டணம் இன்னும் நிலுவையில் உள்ளது.",
  ],
  returnDone: [
    "Return confirmed. Thank you for letting us know.",
    "Return confirm ho gaya. Dhanyavaad.",
    "वापसी की पुष्टि हो गई। धन्यवाद।",
    "திருப்பி அனுப்புவது உறுதியானது. நன்றி.",
  ],

  CUSTOMER_NOT_REACHABLE: [
    "We missed you. When can we try again?",
    "Aapse baat nahi ho paayi. Dobara kab aayein?",
    "आपसे संपर्क नहीं हुआ। फिर कब आएँ?",
    "உங்களைத் தொடர்புகொள்ள முடியவில்லை. மீண்டும் எப்போது வரலாம்?",
  ],
  FUTURE_DELIVERY_REQUESTED: [
    "You asked for a later delivery. Which day and slot?",
    "Delivery baad mein chahiye thi. Kaunsa din aur samay?",
    "आपने बाद में डिलीवरी माँगी थी। कौन सा दिन और समय?",
    "பிறகு வரச் சொன்னீர்கள். எந்த நாள், நேரம்?",
  ],
  CUSTOMER_REFUSED: [
    "The parcel was declined. Would you like another attempt or a return?",
    "Parcel refuse hua tha. Dobara bhejein ya return karein?",
    "पार्सल लेने से मना किया गया था। फिर भेजें या वापस करें?",
    "பார்சல் மறுக்கப்பட்டது. மீண்டும் அனுப்பவா அல்லது திருப்பி அனுப்பவா?",
  ],
  ADDRESS_ISSUE: [
    "We couldn’t find your address.",
    "Pata nahi mila.",
    "पता नहीं मिला।",
    "முகவரி கிடைக்கவில்லை.",
  ],
  COD_NOT_READY: [
    "Cash wasn’t available. Switch to online payment or try another slot?",
    "Cash ready nahi tha. Online payment ya naya slot?",
    "नकद उपलब्ध नहीं था। ऑनलाइन भुगतान करेंगे या नया समय चुनेंगे?",
    "பணம் தயாராக இல்லை. ஆன்லைனில் செலுத்தவா அல்லது வேறு நேரமா?",
  ],
  slot: [
    "Choose today or the next 3 days, except Sunday. Morning, afternoon or evening?",
    "Aaj se agle 3 din tak, Sunday chhodkar. Subah, dopahar ya shaam?",
    "आज से अगले 3 दिनों तक, रविवार छोड़कर। सुबह, दोपहर या शाम?",
    "இன்று முதல் அடுத்த 3 நாட்கள் வரை, ஞாயிறு தவிர. காலை, மதியம் அல்லது மாலை?",
  ],
  addr: [
    "Send house number, street, landmark and 6-digit PIN.",
    "Ghar number, gali, landmark aur 6 digit PIN bhejein.",
    "मकान नंबर, गली, लैंडमार्क और 6 अंकों का पिन भेजें।",
    "வீட்டு எண், தெரு, அடையாளம், 6 இலக்க பின்கோடு அனுப்பவும்.",
  ],
  pin: [
    "Invalid or unserved PIN. Please send another 6-digit PIN.",
    "PIN galat hai ya service nahi hai. Dusra 6 digit PIN bhejein.",
    "पिन गलत है या सेवा नहीं है। दूसरा 6 अंकों का पिन भेजें।",
    "பின்கோடு தவறு அல்லது சேவை இல்லை. வேறு 6 இலக்க பின்கோடு அனுப்பவும்.",
  ],
  confirm: [
    "Please confirm with Yes or send a correction.",
    "Haan likhein ya correction bhejein.",
    "हाँ लिखें या सुधार भेजें।",
    "ஆம் என உறுதி செய்யவும் அல்லது திருத்தம் அனுப்பவும்.",
  ],
  prepaid: [
    "Switch to prepaid? The TMS sends the payment link.",
    "Prepaid karein? Payment link TMS bhejega.",
    "ऑनलाइन भुगतान चुनें? लिंक TMS भेजेगा।",
    "ஆன்லைன் கட்டணத்திற்கு மாற்றவா? இணைப்பை TMS அனுப்பும்.",
  ],
  rto: [
    "Return this parcel to the sender?",
    "Parcel wapas bhejein?",
    "पार्सल वापस भेजें?",
    "பார்சலைத் திருப்பி அனுப்பவா?",
  ],
  done: [
    "Confirmed. Thank you.",
    "Confirm ho gaya. Dhanyavaad.",
    "पुष्टि हो गई। धन्यवाद।",
    "உறுதி செய்யப்பட்டது. நன்றி.",
  ],
  close: [
    "Sorry for the trouble. I’ll end this chat here.",
    "Maaf kijiye. Chat yahin band karte hain.",
    "असुविधा के लिए क्षमा करें। बातचीत यहीं समाप्त करते हैं।",
    "சிரமத்திற்கு மன்னிக்கவும். உரையாடலை முடிக்கிறேன்.",
  ],
  stop: [
    "Opted out. No more messages.",
    "Ab message nahi aayenge.",
    "अब संदेश नहीं आएँगे।",
    "இனி செய்திகள் வராது.",
  ],
  safe: [
    "I can only help with delivery. I can’t offer refunds, discounts or free delivery.",
    "Main sirf delivery mein madad kar sakta hoon. Refund, discount ya free delivery nahi de sakta.",
    "मैं केवल डिलीवरी में मदद कर सकता हूँ। रिफंड, छूट या मुफ़्त डिलीवरी नहीं दे सकता।",
    "டெலிவரிக்கு மட்டுமே உதவ முடியும். பணத்திருப்பம், தள்ளுபடி அல்லது இலவச டெலிவரி வழங்க முடியாது.",
  ],
  ops: [
    "I’ve flagged this for our team to review.",
    "Team ko review ke liye bheja hai.",
    "हमारी टीम इसकी जाँच करेगी।",
    "எங்கள் குழு இதைச் சரிபார்க்கும்.",
  ],
  reminder: [
    "One reminder about your delivery.",
    "Delivery ke liye ek reminder.",
    "डिलीवरी के लिए एक अनुस्मारक।",
    "டெலிவரி குறித்த நினைவூட்டல்.",
  ],
  morning: ["morning", "subah", "सुबह", "காலை"],
  afternoon: ["afternoon", "dopahar", "दोपहर", "மதியம்"],
  evening: ["evening", "shaam", "शाम", "மாலை"],
};
export const say = (c, k) =>
  lines[k][["en", "hinglish", "hi", "ta"].indexOf(c.lang)] || lines[k][0];
export function opening(c) {
  const r = c.e.reason_code;
  return [
    c.policy.greeting,
    c.policy.tone === "warm"
      ? say(c, "warm")
      : c.policy.tone === "formal"
        ? say(c, "formal")
        : "",
    c.e.brand + " · Dellivery",
    say(c, lines[r] ? r : "slot"),
    r === "ADDRESS_ISSUE"
      ? say(c, "addr")
      : ["CUSTOMER_NOT_REACHABLE", "FUTURE_DELIVERY_REQUESTED"].includes(r)
        ? say(c, "slot")
        : "",
  ]
    .filter(Boolean)
    .join(" ");
}
