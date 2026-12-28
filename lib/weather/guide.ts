/** স্থির তথ্য: সংকেতের মানে, উৎসের তালিকা। বদলাতে হলে এখানেই। */

/** সমুদ্রবন্দরের সংকেত। উৎস: বাংলা ট্রিবিউন (আবহাওয়া অধিদপ্তরের বরাতে), ২৮ ডিসেম্বর ২০২৬-এ পড়া */
export const SIGNAL_SOURCE = 'https://www.banglatribune.com/weather/798547';
export const SIGNALS: { no: string; name: string; wind: string; text: string; level: 1 | 2 | 3 }[] = [
  { no: '১', name: 'দূরবর্তী সতর্ক সংকেত', wind: '৬১ কিমি', text: 'দূরের সাগরে ঝোড়ো হাওয়া, সেখান থেকে ঝড় হতে পারে।', level: 1 },
  { no: '২', name: 'দূরবর্তী হুঁশিয়ারি সংকেত', wind: '৬২–৮৮ কিমি', text: 'গভীর সাগরে ঝড় তৈরি হয়েছে। বন্দর এখনই বিপদে নেই, তবে ছেড়ে যাওয়া জাহাজ বিপদে পড়তে পারে।', level: 1 },
  { no: '৩', name: 'স্থানীয় সতর্ক সংকেত', wind: '৪০–৫০ কিমি', text: 'বন্দরে ঝোড়ো হাওয়া লাগতে পারে, নোঙর করা নৌযান ঝুঁকিতে।', level: 1 },
  { no: '৪', name: 'স্থানীয় হুঁশিয়ারি সংকেত', wind: '৫১–৬১ কিমি', text: 'বন্দর ঘূর্ণিঝড়ের কবলে, তবে চূড়ান্ত প্রস্তুতির সময় এখনো আসেনি।', level: 2 },
  { no: '৫, ৬, ৭', name: 'বিপদ সংকেত', wind: '৬২–৮৮ কিমি', text: 'ঝড় বন্দরের বাঁ পাশ (৫), ডান পাশ (৬) বা ওপর দিয়ে (৭) উপকূল পার হতে পারে।', level: 3 },
  { no: '৮, ৯, ১০', name: 'মহাবিপদ সংকেত', wind: '৮৯ কিমি বা বেশি', text: 'প্রচণ্ড ঝড় বন্দরের বাঁ পাশ (৮), ডান পাশ (৯) বা ওপর দিয়ে (১০) উপকূল পার হবে।', level: 3 },
  { no: '১১', name: 'যোগাযোগ বিচ্ছিন্ন সংকেত', wind: '', text: 'সতর্কতা কেন্দ্রের সঙ্গে যোগাযোগ বন্ধ, অবস্থা দুর্যোগপূর্ণ।', level: 3 },
];

export const SOURCES: { name: string; what: string; url: string; license: string }[] = [
  { name: 'বাংলাদেশ আবহাওয়া অধিদপ্তর', what: 'সরকারি সতর্কতা, তাদের নিজের ভাষায়', url: 'https://cap.bmd.gov.bd/bmd-cap-alerts/', license: 'ফিডে লেখা: public domain' },
  { name: 'Open-Meteo', what: 'এখনকার অবস্থা, পূর্বাভাস, জেলার মানচিত্র, ঢেউ, মডেলের তুলনা', url: 'https://open-meteo.com/', license: 'CC BY 4.0' },
  { name: 'Copernicus CAMS (Open-Meteo হয়ে)', what: 'বাতাসের মান', url: 'https://atmosphere.copernicus.eu/', license: 'CC BY 4.0' },
  { name: 'MET Norway', what: 'Open-Meteo না পাওয়া গেলে বিকল্প পূর্বাভাস', url: 'https://www.met.no/en', license: 'CC BY 4.0' },
  { name: 'NASA GIBS, হিমাওয়ারি উপগ্রহ', what: 'মেঘের ছবি। We acknowledge the use of imagery provided by services from NASA\'s Global Imagery Browse Services (GIBS), part of NASA\'s Earth Science Data and Information System (ESDIS).', url: 'https://www.earthdata.nasa.gov/gibs', license: 'খোলা তথ্য' },
  { name: 'BBS ও OCHA', what: 'জেলার সীমানা', url: 'https://data.humdata.org/dataset/cod-ab-bgd', license: 'CC BY-IGO' },
];

export const FFWC = 'https://www.ffwc.gov.bd/';
