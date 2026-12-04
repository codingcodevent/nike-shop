/* ==========================================================================
   ATLETE TREND — Store Catalog, Categories, Contact & Localization Data
   ========================================================================== */

window.STORE_DATA = {
  brandIcons: {
    all: `<svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>`,
    nike: `<svg width="28" height="20" viewBox="0 0 48 24" fill="currentColor"><path d="M46.5 4.2C36.8 11.4 20.8 18.9 12.1 18.9c-4.2 0-6.8-2.1-6.8-5.6 0-2.5 1.3-5.3 3.4-7.8C4.4 9.2 1.2 13.7 1.2 17.5c0 4 3.1 6.3 7.9 6.3 5.5 0 13.2-2.7 37.4-19.6Z"/></svg>`,
    adidas: `<svg width="26" height="20" viewBox="0 0 36 24" fill="currentColor"><path d="M4.5 22h5.2l-3.2-5.4-4.5 2.6L4.5 22Zm8.8 0h5.2L12.7 12l-4.5 2.6L13.3 22Zm8.9 0h5.3L18.9 7.2l-4.5 2.6L22.2 22Z"/></svg>`,
    newbalance: `<svg width="28" height="20" viewBox="0 0 40 24" fill="currentColor"><path d="M2 19h5.6l3-9.2L14 19h5.2l4.4-14h-5.3l-2.7 8.8L12.4 5H6.5L2 19Zm21.2 0h9.4c3.3 0 5.4-1.7 6.1-4.2.5-1.8-.3-3.2-1.8-3.8 1.5-.6 2.7-1.9 3.1-3.4.6-2.3-1-3.9-4.1-3.9h-8.3L23.2 19Zm5.5-8.6.9-3h3.2c1.1 0 1.6.5 1.4 1.4-.2 1-.9 1.6-2.1 1.6h-3.4Zm-1.4 4.9 1-3.2h3.7c1.2 0 1.8.6 1.5 1.6-.3 1-1.1 1.6-2.4 1.6h-3.8Z"/></svg>`
  },

  brands: [
    { id: "all", label: { en: "All", uz: "Barchasi" } },
    { id: "nike", label: { en: "Nike", uz: "Nike" } },
    { id: "adidas", label: { en: "Adidas", uz: "Adidas" } },
    { id: "newbalance", label: { en: "New Balance", uz: "New Balance" } }
  ],

  categories: [
    {
      id: "all",
      title: { en: "All Sneakers", uz: "Barcha krossovkalar" },
      subtitle: { en: "120+ Models", uz: "120+ model" },
      image: "./assets/images/sneaker-af1-bone.jpg"
    },
    {
      id: "lifestyle",
      title: { en: "Lifestyle", uz: "Kundalik uslub" },
      subtitle: { en: "Everyday Style", uz: "Har kunlik kiyim" },
      image: "./assets/images/sneaker-nb2002r.jpg"
    },
    {
      id: "running",
      title: { en: "Running", uz: "Yugurish uchun" },
      subtitle: { en: "Performance", uz: "Yuqori qulaylik" },
      image: "./assets/images/sneaker-nb530.jpg"
    },
    {
      id: "classic",
      title: { en: "Classic", uz: "Klassika" },
      subtitle: { en: "Timeless Models", uz: "Doimiy trend" },
      image: "./assets/images/sneaker-samba.jpg"
    },
    {
      id: "chunky",
      title: { en: "Chunky", uz: "Massiv modellar" },
      subtitle: { en: "Bold Looks", uz: "Yorqin ko'rinish" },
      image: "./assets/images/sneaker-campus-black.jpg"
    },
    {
      id: "slides",
      title: { en: "Slides & Sandals", uz: "Shippaklar" },
      subtitle: { en: "Comfort First", uz: "Yengil va qulay" },
      image: "./assets/images/sneaker-slides.jpg"
    },
    {
      id: "kids",
      title: { en: "Kids", uz: "Bolalar uchun" },
      subtitle: { en: "Little Trends", uz: "Kichik o'lchamlar" },
      image: "./assets/images/sneaker-af1-white.jpg"
    },
    {
      id: "sale",
      title: { en: "Sale", uz: "Chegirmalar" },
      subtitle: { en: "Best Deals", uz: "Eng zo'r narxlar" },
      image: "./assets/images/sneaker-dunk-pink.jpg"
    }
  ],

  products: [
    {
      id: "af1-07",
      name: "Nike Air Force 1 '07",
      shortName: "Nike Air Force 1",
      brand: "nike",
      price: 129,
      rating: 4.8,
      reviews: 124,
      trending: true,
      categories: ["all", "lifestyle", "classic", "kids"],
      sizes: [36, 37, 38, 39, 40, 41, 42, 43],
      description: {
        en: "A timeless classic, the Nike Air Force 1 '07 combines iconic style with everyday comfort. Perfect for any occasion.",
        uz: "Klassik dizayn va kundalik qulaylik uyg'unligi. Nike Air Force 1 '07 har qanday obrazga mos tushadi."
      },
      colors: [
        { name: "Light Bone", hex: "#d6d1c4", image: "./assets/images/sneaker-af1-bone.jpg" },
        { name: "Pure White", hex: "#f5f5f5", image: "./assets/images/sneaker-af1-white.jpg" },
        { name: "Triple Black", hex: "#1c1c1e", image: "./assets/images/sneaker-airmax-black.jpg" },
        { name: "Slate Grey", hex: "#8e9299", image: "./assets/images/sneaker-nb2002r.jpg" }
      ]
    },
    {
      id: "nb-530",
      name: "New Balance 530",
      shortName: "New Balance 530",
      brand: "newbalance",
      price: 139,
      rating: 4.9,
      reviews: 98,
      trending: true,
      categories: ["all", "running", "lifestyle", "chunky"],
      sizes: [36, 37, 38, 39, 40, 41, 42, 43],
      description: {
        en: "Retro 2000s running heritage meets breathable mesh and ABZORB cushioning for effortless all-day wear.",
        uz: "2000-yillar retro yugurish uslubi, havo o'tkazuvchi to'rli material va yumshoq ABZORB amortizatsiyasi."
      },
      colors: [
        { name: "White Silver", hex: "#d8dce3", image: "./assets/images/sneaker-nb530.jpg" },
        { name: "Steel Grey", hex: "#767b84", image: "./assets/images/sneaker-nb2002r.jpg" }
      ]
    },
    {
      id: "dunk-low",
      name: "Nike Dunk Low",
      shortName: "Nike Dunk Low",
      brand: "nike",
      price: 129,
      originalPrice: 145,
      rating: 4.7,
      reviews: 86,
      trending: true,
      categories: ["all", "lifestyle", "sale", "kids"],
      sizes: [36, 37, 38, 39, 40, 41, 42, 43],
      description: {
        en: "Created for the hardwood and taken to the streets, featuring crisp leather overlays and soft foam cushioning.",
        uz: "Basketbol maydonidan ko'cha uslubiga kirib kelgan afsonaviy model. Tabiiy charm va yengil taglik."
      },
      colors: [
        { name: "Rose Whisper", hex: "#d89aa8", image: "./assets/images/sneaker-dunk-pink.jpg" },
        { name: "Light Bone", hex: "#d6d1c4", image: "./assets/images/sneaker-af1-bone.jpg" },
        { name: "Pure White", hex: "#f5f5f5", image: "./assets/images/sneaker-af1-white.jpg" }
      ]
    },
    {
      id: "nb-2002r",
      name: "New Balance 2002R",
      shortName: "New Balance 2002R",
      brand: "newbalance",
      price: 149,
      rating: 4.8,
      reviews: 74,
      trending: true,
      categories: ["all", "running", "lifestyle", "chunky"],
      sizes: [37, 38, 39, 40, 41, 42, 43, 44],
      description: {
        en: "Premium suede panels paired with technical mesh and N-ergy shock absorption for superior street comfort.",
        uz: "Yuqori sifatli zamsh va N-ergy texnologiyasi bilan jihozlangan zamonaviy shahar krossovkasi."
      },
      colors: [
        { name: "Rain Cloud", hex: "#828791", image: "./assets/images/sneaker-nb2002r.jpg" },
        { name: "Silver Navy", hex: "#cbd2dc", image: "./assets/images/sneaker-nb530.jpg" }
      ]
    },
    {
      id: "samba-og",
      name: "Adidas Samba OG",
      shortName: "Adidas Samba",
      brand: "adidas",
      price: 119,
      rating: 4.9,
      reviews: 142,
      trending: true,
      categories: ["all", "classic", "lifestyle"],
      sizes: [36, 37, 38, 39, 40, 41, 42, 43],
      description: {
        en: "Born on the pitch, the Samba OG stays an icon with smooth full-grain leather, suede T-toe, and gum outsole.",
        uz: "Haqiqiy klassika: silliq charm, zamsh tumshuq qismi va mustahkam kauchuk taglik."
      },
      colors: [
        { name: "Cloud White", hex: "#f1f1ef", image: "./assets/images/sneaker-samba.jpg" },
        { name: "Core Black", hex: "#1b1c20", image: "./assets/images/sneaker-campus-black.jpg" }
      ]
    },
    {
      id: "airmax-270",
      name: "Nike Air Max 270",
      shortName: "Nike Air Max 270",
      brand: "nike",
      price: 159,
      originalPrice: 179,
      rating: 4.7,
      reviews: 65,
      trending: false,
      categories: ["all", "running", "sale"],
      sizes: [38, 39, 40, 41, 42, 43, 44],
      description: {
        en: "Engineered with Nike's largest lifestyle heel Air unit for ultra-soft strides and sleek breathable knit upper.",
        uz: "Katta Air havo yostiqchasi va nafas oluvchi yengil mato bilan kun bo'yi yumshoq qadamlar."
      },
      colors: [
        { name: "Triple Black", hex: "#161618", image: "./assets/images/sneaker-airmax-black.jpg" },
        { name: "Pure White", hex: "#f3f3f3", image: "./assets/images/sneaker-af1-white.jpg" }
      ]
    },
    {
      id: "campus-00s",
      name: "Adidas Campus 00s",
      shortName: "Adidas Campus 00s",
      brand: "adidas",
      price: 119,
      rating: 4.8,
      reviews: 91,
      trending: false,
      categories: ["all", "chunky", "lifestyle"],
      sizes: [36, 37, 38, 39, 40, 41, 42, 43],
      description: {
        en: "Inspired by 2000s skate culture with plush suede upper, wide laces, and bold oversized three-stripes.",
        uz: "2000-yillar skeyt uslubidagi yumshoq zamsh, keng bog'ichlar va qalin taglikli mashhur model."
      },
      colors: [
        { name: "Black", hex: "#18181b", image: "./assets/images/sneaker-campus-black.jpg" },
        { name: "White Gum", hex: "#ebe9e4", image: "./assets/images/sneaker-samba.jpg" }
      ]
    },
    {
      id: "adilette-slide",
      name: "Adidas Adilette Slide",
      shortName: "Adilette Slide",
      brand: "adidas",
      price: 49,
      originalPrice: 59,
      rating: 4.6,
      reviews: 53,
      trending: false,
      categories: ["all", "slides", "sale"],
      sizes: [37, 38, 39, 40, 41, 42, 43, 44],
      description: {
        en: "Lightweight contoured footbed built for quick recovery, poolside days, and relaxed indoor comfort.",
        uz: "Yengil va suvga chidamli anatomik taglik. Dam olish va kundalik kiyish uchun juda qulay."
      },
      colors: [
        { name: "Matte Black", hex: "#141416", image: "./assets/images/sneaker-slides.jpg" }
      ]
    }
  ],

  onboardingSlides: [
    {
      title: {
        en: "More\nThan Sneakers.\nA Lifestyle.",
        uz: "Shunchaki\nKrossovka Emas.\nHayot Tarzi."
      },
      subtitle: {
        en: "Original brands. New trends.\nYour next favorite pair.",
        uz: "Original brendlar. Yangi trendlar.\nSizning navbatdagi sevimli juftligingiz."
      }
    },
    {
      title: {
        en: "Curated\nStreetwear\nDrops.",
        uz: "Saralangan\nKo'cha Uslubi\nTo'plami."
      },
      subtitle: {
        en: "Verified Nike, Adidas & New Balance\nready inside Telegram.",
        uz: "Sertifikatlangan Nike, Adidas va New Balance\nbevosita Telegram ichida."
      }
    },
    {
      title: {
        en: "Fast Order.\nDirect To\nYour Door.",
        uz: "Tez Buyurtma.\nEshigingizgacha\nYetkazib Berish."
      },
      subtitle: {
        en: "Pick your size, checkout in seconds,\nand send straight to our bot.",
        uz: "O'lchamni tanlang va buyurtmani\nbir necha soniyada botga yuboring."
      }
    }
  ],

  i18n: {
    en: {
      skip: "SKIP",
      exploreNow: "Explore Now",
      searchPlaceholder: "Search for sneakers, brands...",
      heroTitle: "New Season\nNew Energy",
      heroDesc: "Discover the latest sneaker collection.",
      shopNow: "Shop Now",
      trendingNow: "Trending Now",
      searchResults: "Search Results",
      seeAll: "See All",
      navHome: "Home",
      navShop: "Shop",
      navFavorites: "Favorites",
      navCart: "Cart",
      navProfile: "Profile",
      categoriesTitle: "Categories",
      favoritesTitle: "Favorites",
      cartTitle: "Your Cart",
      clearAll: "Clear All",
      orderSummary: "Order Summary",
      subtotal: "Subtotal",
      shipping: "Shipping",
      free: "Free",
      total: "Total",
      checkout: "Checkout",
      size: "Size",
      sizeGuide: "Size Guide",
      color: "Color",
      addToCart: "Add to Cart",
      addedToCart: "Added to cart",
      removedFromCart: "Removed from cart",
      emptyFavTitle: "No favorites yet",
      emptyFavDesc: "Tap the heart icon on any sneaker to save it for later.",
      emptyCartTitle: "Your cart is empty",
      emptyCartDesc: "Looks like you haven't picked your next favorite pair yet.",
      browseSneakers: "Browse Sneakers",
      noResultsTitle: "No sneakers found",
      noResultsDesc: "Try searching a different brand or model name.",
      profileTitle: "Profile",
      aboutTitle: "About Store",
      contactTitle: "Contact Us",
      moreThanStore: "More\nThan a Store.",
      aboutDesc:
        "ATLETE TREND is built for everyone who lives with sneaker style and passion. We bring the latest original models, carefully curated to deliver more than footwear — a lifestyle.",
      trustOriginal: "100% Original",
      trustDelivery: "Fast Delivery",
      trustPay: "Pay on Delivery",
      trustSupport: "24/7 Support",
      learnMore: "Contact Store",
      ourLocation: "Our Location",
      getDirections: "Get Directions",
      language: "Language",
      themeMode: "Appearance",
      light: "Light",
      dark: "Dark",
      checkoutSheetTitle: "Complete Order",
      fullName: "Full Name",
      phone: "Phone Number",
      address: "City & Street Address",
      deliveryMethod: "Delivery Method",
      courierDelivery: "Courier Delivery (Free)",
      storePickup: "Store Pickup",
      noteOptional: "Order Note (optional)",
      sendToBot: "Send Order to Bot",
      tgMainBtnCheckout: "Checkout",
      tgMainBtnSendOrder: "Send Order",
      orderSentTitle: "Order Prepared for Bot!",
      orderSentNote: "Inside Telegram, tg.sendData(json) sends this payload straight to your bot and closes the Mini App.",
      guestShopper: "Guest Shopper",
      telegramShopper: "Telegram Shopper",
      browserPreviewMode: "Browser Preview Mode",
      aboutStorySub: "ATLETE TREND Story",
      contactSub: "Phone, Instagram & Store Map",
      welcomeScreen: "Welcome Screen",
      welcomeScreenSub: "Preview onboarding view",
      langDesc: "Interface language",
      sortTitle: "Sort Sneakers",
      sortFeatured: "Featured",
      sortPriceAsc: "Price: Low to High",
      sortPriceDesc: "Price: High to Low",
      sortRating: "Top Rated",
      notificationsTitle: "Notifications",
      notif1Title: "New Season Drop",
      notif1Sub: "New Balance 530 & Nike Air Force 1 '07 restocked.",
      notif2Title: "Free Delivery Active",
      notif2Sub: "Order through Telegram Mini App with 0€ shipping.",
      contactHours: "Mon – Sat, 09:00 – 20:00",
      contactInsta: "Follow us on Instagram",
      contactEmail: "For orders & partnerships",
      storeAddress: "Amir Temur Ave 45, Tashkent",
      storeHours: "Open daily: 09:00 – 20:00",
      done: "Done",
      notePlaceholder: "Call 15 minutes before arrival...",
      promoCode: "Promo Code",
      promoPlaceholder: "Enter promo code (e.g. SALE10)",
      applyPromo: "Apply",
      removePromo: "Remove",
      promoDiscount: "Promo Discount",
      orderConfirmedTitle: "Order Confirmed!",
      orderConfirmedSub: "Your order has been saved and sent to our store team.",
      orderNumberLabel: "Order Number",
      myOrders: "My Orders",
      noOrdersYet: "No orders yet",
      openAdminPanel: "Admin / Moderator Panel",
      openAdminPanelSub: "Manage products, discounts, promo codes & stats",
      submittingOrder: "Sending order..."
    },
    uz: {
      skip: "O'TKAZISH",
      exploreNow: "Ko'rishni boshlash",
      searchPlaceholder: "Krossovka, brend qidirish...",
      heroTitle: "Yangi Mavsum\nYangi Energiya",
      heroDesc: "Eng so'nggi krossovkalar to'plamini kashf eting.",
      shopNow: "Xarid qilish",
      trendingNow: "Ommabop modellar",
      searchResults: "Qidiruv natijalari",
      seeAll: "Barchasi",
      navHome: "Bosh sahifa",
      navShop: "Katalog",
      navFavorites: "Sevimlilar",
      navCart: "Savat",
      navProfile: "Profil",
      categoriesTitle: "Kategoriyalar",
      favoritesTitle: "Sevimlilar",
      cartTitle: "Savatingiz",
      clearAll: "Tozalash",
      orderSummary: "Buyurtma xulosasi",
      subtotal: "Mahsulotlar",
      shipping: "Yetkazib berish",
      free: "Bepul",
      total: "Jami",
      checkout: "Buyurtma berish",
      size: "O'lcham",
      sizeGuide: "O'lcham jadvali",
      color: "Rang",
      addToCart: "Savatga qo'shish",
      addedToCart: "Savatga qo'shildi",
      removedFromCart: "Savatdan o'chirildi",
      emptyFavTitle: "Sevimlilar bo'sh",
      emptyFavDesc: "Yoqqan krossovkani saqlash uchun yurakcha belgisini bosing.",
      emptyCartTitle: "Savatingiz bo'sh",
      emptyCartDesc: "Hali hech qanday mahsulot tanlamadingiz.",
      browseSneakers: "Katalogga o'tish",
      noResultsTitle: "Krossovka topilmadi",
      noResultsDesc: "Boshqa model yoki brend nomini yozib ko'ring.",
      profileTitle: "Profil",
      aboutTitle: "Do'kon haqida",
      contactTitle: "Bog'lanish",
      moreThanStore: "Shunchaki\nDo'kon Emas.",
      aboutDesc:
        "ATLETE TREND krossovka madaniyati va uslubini qadrlaydiganlar uchun yaratilgan. Biz faqat original va saralangan yangi modellarni taqdim etamiz.",
      trustOriginal: "100% Original",
      trustDelivery: "Tez yetkazish",
      trustPay: "Olganda to'lov",
      trustSupport: "24/7 Yordam",
      learnMore: "Aloqa sahifasi",
      ourLocation: "Bizning manzil",
      getDirections: "Xaritada ochish",
      language: "Til",
      themeMode: "Mavzu (Tema)",
      light: "Yorug'",
      dark: "Qorong'i",
      checkoutSheetTitle: "Buyurtmani rasmiylashtirish",
      fullName: "Ism va familiya",
      phone: "Telefon raqam",
      address: "Shahar va manzil",
      deliveryMethod: "Yetkazib berish usuli",
      courierDelivery: "Kuryer orqali (Bepul)",
      storePickup: "Do'kondan olib ketish",
      noteOptional: "Izoh (ixtiyoriy)",
      sendToBot: "Botga yuborish",
      tgMainBtnCheckout: "Buyurtma berish",
      tgMainBtnSendOrder: "Botga yuborish",
      orderSentTitle: "Buyurtma Botga Tayyor!",
      orderSentNote: "Telegram ichida tg.sendData(json) ushbu ma'lumotni botga yuboradi va sahifani yopadi.",
      guestShopper: "Mehmon Foydalanuvchi",
      telegramShopper: "Telegram Xaridori",
      browserPreviewMode: "Brauzer ko'rish rejimi",
      aboutStorySub: "ATLETE TREND tarixi",
      contactSub: "Telefon, Instagram va xarita",
      welcomeScreen: "Kirish ekrani",
      welcomeScreenSub: "Tanishuv sahifasini ko'rish",
      langDesc: "Ilova tili",
      sortTitle: "Saralash",
      sortFeatured: "Tavsiya etilgan",
      sortPriceAsc: "Narx: Arzondan qimmatga",
      sortPriceDesc: "Narx: Qimmatdan arzonga",
      sortRating: "Eng yuqori reyting",
      notificationsTitle: "Bildirishnomalar",
      notif1Title: "Yangi mavsum keldi",
      notif1Sub: "New Balance 530 va Nike Air Force 1 '07 sotuvda.",
      notif2Title: "Bepul yetkazib berish",
      notif2Sub: "Telegram Mini App orqali 0€ yetkazib berish bilan buyurtma bering.",
      contactHours: "Du – Sha, 09:00 – 20:00",
      contactInsta: "Instagram sahifamiz",
      contactEmail: "Buyurtma va hamkorlik uchun",
      storeAddress: "Toshkent, Amir Temur shoh ko'chasi 45",
      storeHours: "Har kuni ochiq: 09:00 – 20:00",
      done: "Tayyor",
      notePlaceholder: "Yetib kelishdan 15 daqiqa oldin qo'ng'iroq qiling...",
      promoCode: "Promo kod",
      promoPlaceholder: "Promo kodni kiriting (masalan: SALE10)",
      applyPromo: "Qo'llash",
      removePromo: "Bekor qilish",
      promoDiscount: "Promo chegirma",
      orderConfirmedTitle: "Buyurtma qabul qilindi!",
      orderConfirmedSub: "Buyurtmangiz bazaga saqlandi va do'kon jamoasiga yuborildi.",
      orderNumberLabel: "Buyurtma raqami",
      myOrders: "Mening buyurtmalarim",
      noOrdersYet: "Hali buyurtmalar yo'q",
      openAdminPanel: "Admin / Moderator Paneli",
      openAdminPanelSub: "Mahsulotlar, skidkalar, promo kodlar va statistika",
      submittingOrder: "Buyurtma yuborilmoqda..."
    }
  }
};
