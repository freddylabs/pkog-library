/* The library's book list: covers, colours, categories and the books that can be ordered.
   Shared by Explore and All Books, so a book is added or repriced here once. */
(() => {
  const SHEET = {
    cover_fire: ["/books/fire-cover.webp", 1071, 1500],
    spine_fire: ["/books/fire-spine.webp", 200, 1500],
    cover_visioned: ["/assets/aistudio/image_d14fb712.webp", 1280, 1792],
    spine_visioned: ["/books/spine-visioned.webp", 176, 1785],
    cover_lingering: ["/books/continents-cover.webp", 1071, 1500],
    spine_lingering: ["/books/continents-spine.webp", 226, 1500],
    cover_fueling: ["/assets/aistudio/image_8e274185.webp", 1280, 1792],
    spine_fueling: ["/books/spine-fueling.webp", 200, 1730],
    cover_chosen: ["/books/chosen-cover.webp", 1071, 1500],
    spine_chosen: ["/books/chosen-spine.webp", 226, 1500],
    cover_compendium: ["/books/compendium-cover.webp", 1071, 1500],
    spine_compendium: ["/books/compendium-spine.webp", 226, 1500],
    cover_numbers: ["/assets/aistudio/image_5e1a182f.webp", 1280, 1792],
    spine_numbers: ["/books/spine-numbers.webp", 164, 1716],
    cover_star: ["/books/star-cover.webp", 1071, 1500],
    spine_star: ["/books/star-spine.webp", 226, 1500],
    cover_creatures: ["/books/creatures-cover.webp", 1071, 1500],
    spine_creatures: ["/books/creatures-spine.webp", 226, 1500],
    cover_women: ["/assets/aistudio/image_1658ea44.webp", 1280, 1792],
    spine_women: ["/books/spine-women.webp", 236, 1770],
    cover_excited: ["/books/excited-cover.webp", 1071, 1500],
    spine_excited: ["/books/excited-spine.webp", 226, 1500],
    cover_rhema: ["/books/rhema-cover.webp", 1071, 1500],
    spine_rhema: ["/books/rhema-spine.webp", 226, 1500],
  };

  // Curated gallery cyclorama colour palettes for the PKOG Library categories
  // One tonal family: every category has the same lightness and softness, only the hue changes.
  // Light tones lean towards cream, like lamplight, to keep every shelf warm.
  const THEMES = {
    Glacier:   { bgA:"#A8BBD0", bgB:"#ECEDEE", bgDeep:"#8BA1B8", glow:"#FCF6EC", ink:"#14283C", sub:"#2B445F", esp:"#14283C", gold:"#C6DAEF", burnt:"#2A5885", tip:"#6197CD", pale:"#F8F4EE", sh:"#122334", disc:"#EDF1F5", keyInk:"#14283C", hexS:"#14283C" },
    Navy:      { bgA:"#A3B8EC", bgB:"#EBECF4", bgDeep:"#869DD7", glow:"#FCF5ED", ink:"#1D253D", sub:"#364160", esp:"#1D253D", gold:"#C7D7FE", burnt:"#405287", tip:"#7890D0", pale:"#F7F4F1", sh:"#192135", disc:"#EBF0FB", keyInk:"#1D253D", hexS:"#1D253D" },
    // Same cream, silver and brown as the landing page, so Explore opens without a change of colour
    Ivory:     { bgA:"#E4DFD4", bgB:"#F4F1EB", bgDeep:"#CBCABD", glow:"#FBF9F5", ink:"#6B4617", sub:"#7A5321", esp:"#5A3A12", gold:"#E7CF9C", burnt:"#84581F", tip:"#B98A3C", pale:"#F8F5EF", sh:"#3A2A16", disc:"#F2EEE6", keyInk:"#6B4617", hexS:"#6B4617", tone:"#DCC08A" },
    Aqua:      { bgA:"#8BC2DA", bgB:"#E4EFF1", bgDeep:"#69A9C3", glow:"#FAF6EC", ink:"#082B37", sub:"#1D4859", esp:"#082B37", gold:"#A9E1F9", burnt:"#005E7A", tip:"#429FC1", pale:"#F4F5EF", sh:"#082530", disc:"#E7F2F7", keyInk:"#082B37", hexS:"#082B37" },
    Sandstone: { bgA:"#D2B38E", bgB:"#F9EBDB", bgDeep:"#BA986D", glow:"#FEF5E8", ink:"#34230B", sub:"#553D1F", esp:"#34230B", gold:"#F2D2AB", burnt:"#744C0E", tip:"#B88848", pale:"#FCF3E6", sh:"#2D1E0A", disc:"#F5EFE7", keyInk:"#34230B", hexS:"#34230B" },
    Olive:     { bgA:"#B0C09E", bgB:"#EEEFDF", bgDeep:"#94A67F", glow:"#FCF6E9", ink:"#202B12", sub:"#3A4827", esp:"#202B12", gold:"#CEDEBB", burnt:"#475E23", tip:"#809E5A", pale:"#F8F4E8", sh:"#1C2510", disc:"#EEF1EA", keyInk:"#202B12", hexS:"#202B12" },
    Lavender:  { bgA:"#BDB0E3", bgB:"#F1EAF4", bgDeep:"#A394CD", glow:"#FDF5ED", ink:"#28223A", sub:"#453C5C", esp:"#28223A", gold:"#DBD0FE", burnt:"#5A4A81", tip:"#9885C9", pale:"#FAF3F0", sh:"#231D33", disc:"#F1EEF9", keyInk:"#28223A", hexS:"#28223A" },
    Coral:     { bgA:"#E6A798", bgB:"#FFE8DD", bgDeep:"#D08A79", glow:"#FFF5E9", ink:"#391E17", sub:"#5C372F", esp:"#391E17", gold:"#FEC9BC", burnt:"#7F4132", tip:"#C87B69", pale:"#FFF2E8", sh:"#321A15", disc:"#FAEDE9", keyInk:"#391E17", hexS:"#391E17" },
    Burgundy:  { bgA:"#E1A7B0", bgB:"#FEE7E4", bgDeep:"#CA8A95", glow:"#FFF5EA", ink:"#391D22", sub:"#5C363D", esp:"#391D22", gold:"#FEC7CF", burnt:"#7E3E4C", tip:"#C67886", pale:"#FEF2EA", sh:"#32191E", disc:"#F9ECEE", keyInk:"#391D22", hexS:"#391D22" },
    Ember:     { bgA:"#E1AC8A", bgB:"#FEE9D9", bgDeep:"#CA8F68", glow:"#FFF5E8", ink:"#372010", sub:"#593A25", esp:"#372010", gold:"#FECBAB", burnt:"#7B461F", tip:"#C28155", pale:"#FEF2E6", sh:"#301C0E", disc:"#F9EEE7", keyInk:"#372010", hexS:"#372010" },
    Rose:      { bgA:"#D8AABD", bgB:"#FBE8E8", bgDeep:"#C18DA3", glow:"#FEF5EB", ink:"#371D29", sub:"#593645", esp:"#371D29", gold:"#F8C8DC", burnt:"#7A3F5A", tip:"#C17899", pale:"#FDF2EC", sh:"#301924", disc:"#F7EDF1", keyInk:"#371D29", hexS:"#371D29" },
    Volt:      { bgA:"#9DC4AE", bgB:"#E9F0E3", bgDeep:"#7EAA92", glow:"#FBF6EA", ink:"#0F2D1F", sub:"#264B38", esp:"#0F2D1F", gold:"#BBE3CC", burnt:"#1A6444", tip:"#55A57D", pale:"#F6F5EA", sh:"#0E271B", disc:"#EBF2EE", keyInk:"#0F2D1F", hexS:"#0F2D1F" },
  };

  const CATEGORIES = [
    {
      id: "holy-spirit",
      name: "The Holy Spirit and Prayer",
      short: "Holy Spirit",
      icon: "holy-spirit",
      theme: "Glacier",
      books: [
        { title: "The Spirit of Jesus" },
        { title: "The Language of the Spirit" },
        { title: "The Voice of God" },
        { title: "Synesthesia" },
        { title: "Prayer Manual" },
        { title: "The Night Seasons", sub: "Understanding Your Dreams, Whether from God or from You" },
        { title: "The Night Seasons Dream Journal" },
      ],
    },
    {
      id: "mysteries",
      name: "Mysteries of the Kingdom",
      short: "Mysteries",
      icon: "mysteries",
      theme: "Navy",
      books: [
        { title: "The Mystery of the Gates" },
        { title: "The Mystery of the Mountains" },
        { title: "Keys" },
        { title: "Bulwarks" },
        { title: "The Gates and Doors of Your Body" },
        { title: "Portals and Gates of Time" },
        { title: "The Angelic Portfolio", sub: "The Ranks, Assignments and Nature of Heaven’s Ministers" },
        { title: "Guardian Angels", sub: "Knowing, Discerning and Walking with the Angels Who Keep You" },
        { title: "The Mystery of Light and Sound", sub: "The Seven Voices, the Seven Colours and the Rainbow of God" },
        { title: "Harpazo", sub: "Teleportation, Translation and the Catching Away" },
        { title: "Mole Concept", sub: "Reading the Marks God Wrote on Your Body" },
        { title: "The Voice of the Waters", sub: "Exposing the Powers of the Deep and Walking in Dominion over the Waters" },
        { title: "The Voice of the Waters Prayer Manual", sub: "Prayer Points and Declarations for Every Chapter" },
        { title: "The Visioned Christ by His Signified Angel", assetKey: "visioned" },
      ],
    },
    {
      id: "creation",
      name: "Creation and the Heavens",
      short: "Creation",
      icon: "creation",
      theme: "Ivory",
      books: [
        { title: "Compendium of the Stars Vol. 1", assetKey: "compendium" },
        { title: "The Star of Bethlehem", assetKey: "star" },
        { title: "Frequencies" },
        { title: "The Elements" },
        { title: "Living Creatures", assetKey: "creatures" },
        { title: "The Biblical Perspective of the Continents of the World", assetKey: "lingering" },
      ],
    },
    {
      id: "foundations",
      name: "Foundations of the Faith",
      short: "Foundations",
      icon: "foundations",
      theme: "Sandstone",
      books: [
        { title: "The Concept of Sin" },
        { title: "The Concept of Righteousness" },
        { title: "Zoe" },
        { title: "Consciousness" },
        { title: "Go On to Perfection" },
        { title: "Baptisms" },
        { title: "From Dust to Glory" },
      ],
    },
    {
      id: "word",
      name: "The Word and Its World",
      short: "The Word",
      icon: "word",
      theme: "Olive",
      books: [
        { title: "The Summary of the Bible" },
        { title: "The Letters of Paul" },
        { title: "Chosen Words", assetKey: "chosen" },
        { title: "Chosen Words: A Pocket Dictionary of Biblical Idioms" },
        { title: "The Language of Numbers", sub: "A Beginner’s Guide to Biblical Numbers" },
        { title: "The Book of Numbers", assetKey: "numbers" },
        { title: "Moedim" },
        { title: "Traditions of Men" },
      ],
    },
    {
      id: "church",
      name: "The Church and Sonship",
      short: "Church",
      icon: "church",
      theme: "Lavender",
      books: [
        { title: "Sonship" },
        { title: "Spots, Wrinkles and Blemishes" },
        { title: "The Man of God" },
        { title: "The Blueprint of God" },
        { title: "The Army of God" },
      ],
    },
    {
      id: "world",
      name: "Reaching the World",
      short: "World",
      icon: "world",
      theme: "Coral",
      books: [
        { title: "Contending for the Faith" },
        { title: "The Gospel to the Atheist" },
        { title: "The Gospel to the Buddhist" },
        { title: "The Gospel to the Hindu" },
        { title: "The Gospel to the Jew" },
        { title: "The Gospel to the Muslim" },
        { title: "The Missionary Believer" },
      ],
    },
    {
      id: "leadership",
      name: "Character and Leadership",
      short: "Leadership",
      icon: "leadership",
      theme: "Burgundy",
      books: [
        { title: "Biblical Leadership" },
        { title: "Discipline That Makes a Disciple" },
        { title: "An Excellent Spirit" },
        { title: "Kavod" },
        { title: "A Perfect Heart and a Willing Mind" },
        { title: "Who Is Carrying You?" },
        { title: "The Weight of the Shepherd's Robe" },
        { title: "Women and the Work of the Ministry", assetKey: "women" },
      ],
    },
    {
      id: "mind-heart",
      name: "Mind, Heart and Identity",
      short: "Mind & Heart",
      icon: "mind",
      theme: "Ember",
      books: [
        { title: "The Mental Library" },
        { title: "Emotional Intelligence" },
        { title: "God's Original Design" },
        { title: "The Fire", assetKey: "fire" },
        { title: "Fueling Your Desires", assetKey: "fueling" },
        { title: "The Excited State", assetKey: "excited" },
        { title: "Seared Conscience", sub: "How the Heart Grows Numb and How the Spirit Makes It Tender Again" },
        { title: "The Wisdom Series 1: The Divine Fusion", sub: "Christ Our Wisdom and the Kinds of Wisdom" },
        { title: "The Wisdom Series 2: The Discovery of Wisdom", sub: "Asking, Seeking, Knocking and the Dwelling Place of Wisdom" },
        { title: "The Wisdom Series 3: The Sources of Wisdom", sub: "Impartation and the Garments of Power" },
        { title: "The Wisdom Series 4: The Seven Houses of Wisdom", sub: "The Seven Lamps and the Eye of Understanding" },
        { title: "The Wisdom Series 5: The Secrets of Wisdom", sub: "Mysteries, Numbers and the House That Wisdom Builds" },
        { title: "The Wisdom Series 6: The Commerce of Wisdom", sub: "Money, Riches and the Four Streams of Wisdom" },
        { title: "The Wisdom Series 7: The Wisdom Cure for Poverty", sub: "Giving, Faithfulness and the Danger of Withholding" },
      ],
    },
    {
      id: "marriage",
      name: "Marriage and Family",
      short: "Marriage",
      icon: "marriage",
      theme: "Rose",
      books: [
        { title: "Before You Ask the Question" },
        { title: "Before You Take His Hand" },
        { title: "Before You Make the Vow" },
        { title: "Biblical Perspective of Sex in Marriage" },
        { title: "Don't Put Down That Ring Yet!", sub: "God’s Word for the Marriage You Are Ready to Leave" },
        { title: "Mother of All Living" },
        { title: "Biblical Parenting" },
      ],
    },
    {
      id: "money",
      name: "Money and Work",
      short: "Money",
      icon: "money",
      theme: "Volt",
      books: [
        { title: "Biblical Finance" },
        { title: "Principles of Wealth" },
        { title: "My Seat Is Mine" },
      ],
    },
    {
      id: "devotionals", // also opens at /devotionals
      name: "Devotionals",
      short: "Devotionals",
      icon: "devotionals",
      theme: "Aqua",
      books: [
        { title: "Rhema Dosage: January 2027", assetKey: "rhema" },
      ],
    },
  ];

  const BOOKS = [
    {
      id: "visioned",
      assetKey: "visioned",
      tone: "#f0dcbd", // main colour of the cover
      catIdx: 1,
      title: "The Visioned Christ by His Signified Angel",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 24.99,
      genre: "Mysteries of the Kingdom",
      min: 124,
      synopsis:
        "A radiant revelation of Christ beheld through heavenly light and angelic witness.",
    },
    {
      id: "compendium",
      assetKey: "compendium",
      tone: "#14404d", // main colour of the cover
      catIdx: 2,
      title: "Compendium of the Stars Vol. 1",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 29.99,
      genre: "Creation and the Heavens",
      min: 140,
      synopsis: "Explore the cosmic symphony orchestrated by God, the master architect of the universe. From subatomic particles to interstellar space, His fingerprints are everywhere.",
      about: "“Compendium of the Stars” invites readers to explore the cosmic symphony orchestrated by God, the master architect of the universe. From subatomic particles to interstellar space, His fingerprints are everywhere. The laws governing our reality (the speed of light, gravitational forces, and other constants) are not arbitrary; they reflect His hidden wisdom. As we delve into this celestial choreography, accidents find no place; instead, they harmonize with God’s invisible hand. Within these pages, wonder awaits: a journey from stardust to supernovae, revealing the intentional design that underpins all.",
    },
    {
      id: "star",
      assetKey: "star",
      tone: "#17294b", // main colour of the cover
      catIdx: 2,
      title: "The Star of Bethlehem",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 18.99,
      genre: "Creation and the Heavens",
      min: 96,
      synopsis: "The second volume of the Compendium of the Stars keeps its eyes on one star: the Star that announced the birth of Jesus.",
      about: "The second volume of the Compendium of the Stars keeps its eyes on one star: the Star that announced the birth of Jesus. Starting from what Matthew actually records, the book separates the Word from what tradition later added, and walks through how the Star can be known and its existence shown. It then follows the evidence to its goal: the Star stands as a witness that Jesus truly lived. Written for the modern reader who wants proof as well as wonder, this book shows that the God who placed a sign in the heavens still points the way to His Son.",
    },
    {
      id: "creatures",
      assetKey: "creatures",
      tone: "#ec7430", // main colour of the cover
      catIdx: 2,
      title: "Living Creatures",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 22.99,
      genre: "Creation and the Heavens",
      min: 118,
      synopsis: "From the creatures of the field to the four living creatures around God’s throne, this book shows what Scripture teaches about the living things God made.",
      about: "From the creatures of the field to the four living creatures around God’s throne, this book shows what Scripture teaches about the living things God made. All creation waits for the manifestation of the sons of God, and believers are called to treat God’s creatures with care. Pastor Kelvin teaches what animals are, how they relate to their Maker, and how to keep pets at home in a way that honours God, including his own story with his dog, Ahava. The book then lifts the reader’s eyes to the lion, the ox, the man and the eagle before the throne: their meaning, their prophetic importance and what they show about the ministry of Christ.",
    },
    {
      id: "lingering",
      assetKey: "lingering",
      tone: "#0a3a55", // main colour of the cover
      catIdx: 2,
      title: "The Biblical Perspective of the Continents of the World",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 26.99,
      genre: "Creation and the Heavens",
      min: 132,
      synopsis: "How does God see the nations? In seven chapters, one for each continent, Pastor Kelvin teaches what the Word says about the lands and peoples of the earth and their place in God’s plan.",
      about: "How does God see the nations? In seven chapters, one for each continent, Pastor Kelvin teaches what the Word says about the lands and peoples of the earth and their place in God’s plan. Written as a teaching spoken to the reader, mainly from the King James Version, it is for new believers, church members, study groups and every reader who wants to see the world through God’s eyes and pray for the nations with understanding.",
    },
    {
      id: "chosen",
      assetKey: "chosen",
      tone: "#4a1f1d", // main colour of the cover
      catIdx: 4,
      title: "Chosen Words",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 21.99,
      genre: "The Word and Its World",
      min: 104,
      synopsis: "God did not choose His words at random. Chosen Words explains how the words of the Bible were chosen, the Hebraic idioms hidden in familiar verses, and the customs that give them meaning.",
      about: "God did not choose His words at random. Behind the language of Scripture stand a people, a culture and a way of speaking that shaped what the first readers heard. Chosen Words opens that world to everyday believers. It explains how the words of the Bible were chosen, the Hebraic idioms hidden in familiar verses, and the customs that give them meaning. Passages read for years suddenly come alive, and readers learn to hear the Bible as it was first heard. Written in plain language with the King James Version as its base, this large study is a companion for a lifetime of reading.",
    },
    {
      id: "numbers",
      assetKey: "numbers",
      tone: "#e6cba2", // main colour of the cover
      catIdx: 4,
      title: "The Book of Numbers",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 19.99,
      genre: "The Word and Its World",
      min: 101,
      synopsis:
        "A journey through sacred pattern, order, and revelation illuminated across ancient desert camps.",
    },
    {
      id: "women",
      assetKey: "women",
      tone: "#5a2a5c", // main colour of the cover
      catIdx: 7,
      title: "Women and the Work of the Ministry",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 20.99,
      genre: "Character and Leadership",
      min: 112,
      synopsis:
        "A reflection on calling, devotion, and the enduring work of women in the ministry.",
    },
    {
      id: "fire",
      assetKey: "fire",
      tone: "#4a200a", // main colour of the cover
      catIdx: 8,
      title: "The Fire",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 17.99,
      genre: "Mind, Heart and Identity",
      min: 108,
      synopsis:
        "Imagination and Realization. How a God-given picture is formed on the inside, kept burning by the Word and the Spirit, and carried until it becomes real on the outside.",
      about: "God gave man the power to imagine, and He meant it to be holy. Taken from Pastor Kelvin’s teaching “The Fire: Imagination and Realization”, this book shows how a God-given picture is formed on the inside, kept burning by the Word and the Spirit, and carried until it becomes real on the outside. It teaches the believer to guard the imagination from what defiles, to fill it with what God has said, and to walk in faith until what was seen in the spirit stands in the natural. For every believer who has seen something from God and is waiting to see it come to pass.",
    },
    {
      id: "fueling",
      assetKey: "fueling",
      tone: "#a03208", // main colour of the cover
      catIdx: 8,
      title: "Fueling Your Desires",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: 19.5,
      genre: "Mind, Heart and Identity",
      min: 98,
      synopsis:
        "Ignite your passion and pursue God's purpose with steadfast focus and living fire.",
    },
    {
      id: "excited",
      assetKey: "excited",
      tone: "#f3b669", // main colour of the cover
      catIdx: 8,
      title: "The Excited State",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2026,
      price: null, // shown as "Coming soon", and cannot be ordered, until a price is set
      genre: "Mind, Heart and Identity",
      min: 100,
      synopsis: "In science, an excited state is the moment energy lifts something to a higher level. Youth is that season. A call to young people to answer God now rather than later.",
      about: "In science, an excited state is the moment energy lifts something to a higher level. Youth is that season. Written for teenagers, university students and young adults in their first jobs, wherever they live, The Excited State calls young people to answer God now rather than later. Pastor Kelvin shares his own story of being called as a child, ministering while still in school, and walking with God through loneliness and opposition. In nine chapters with questions for discussion, he shows young readers how to carry the yoke of the Lord early, use the advantage they have as believers, and give their best years to the greatest work there is.",
    },
    {
      id: "rhema",
      assetKey: "rhema",
      tone: "#4b4a4a", // main colour of the cover
      catIdx: 11,
      title: "Rhema Dosage: January 2027",
      romaji: "Pastor Kelvin Offeh-Gyimah",
      year: 2027,
      price: null, // cannot be ordered until a price is set, for example  price: 17.99,
      out: true, // shown as "Available now" while it has no price
      genre: "Devotionals",
      min: 100,
      synopsis: "A daily dose of the Word for every day of the month, with a Scripture, a short teaching, a confession and three prayer points each day.",
      about: "A daily dose of the Word for every day of the month. Each day gives two pages with a Scripture, a short teaching, a confession and three prayer points, and the study plan takes you through the whole Bible in a year. Every edition stands on its own, with pages for your goals and notes, the church calendar and teaching on the feasts of the Lord that fall in the month.",
    },
  ];

  /* ---------- Paperback or hardcover ----------
     Each book's "price" is its paperback. The hardcover costs HARDCOVER_EXTRA more,
     unless the book has its own "hardcover" price, for example  hardcover: 39.99,  */
  const HARDCOVER_EXTRA = 10;
  const FORMATS = { paperback: "Paperback", hardcover: "Hardcover", ebook: "Ebook" };
  const formatOf = (it) => (FORMATS[it.format] ? it.format : "paperback"); // orders from before the choice are paperbacks
  const priceOf = (id, format) => {
    const b = BOOKS.find((x) => x.id === id);
    if (!b?.price) return null;
    if (format === "ebook") return b.ebook ?? b.price; // a book can have its own "ebook" price, for example  ebook: 12.99,
    return format === "hardcover" ? b.hardcover ?? Math.round((b.price + HARDCOVER_EXTRA) * 100) / 100 : b.price;
  };
  // One line of an order: the same book in two formats makes two lines
  const linePrice = (it) => priceOf(it.id, formatOf(it));
  const lineKey = (it) => `${it.id}:${formatOf(it)}`;
  const addLine = (cart, id, format) => {
    const found = cart.find((it) => lineKey(it) === `${id}:${format}`);
    if (found && format === "ebook") return false; // one copy of an ebook is enough
    if (found) found.qty += 1;
    else cart.push({ id, format, qty: 1 });
    return true;
  };
  // Reading is only for people who bought the ebook. account.js fills this in for the signed-in
  // reader; it only changes what the page shows, and the server decides for itself.
  const owns = (id) => Boolean(window.PKOG.owned?.includes(id));

  // Draws the choice inside every [data-formats] box on the page, and keeps them in step
  const choice = { format: "paperback" };
  // A book drawn as the chosen format; real-books.css gives each one its shape
  const bookLook = (b) => `<span class="book-swap"><span class="book-slide"><span class="book-look" data-format="${choice.format}" style="--tone:${b.tone}"><span class="bl-back"></span><span class="bl-pages"></span><span class="bl-rim"></span><span class="bl-leaf"></span><span class="bl-edge"></span><span class="bl-spine" style="background-image:url(${SHEET[`spine_${b.assetKey}`][0]})"></span><span class="bl-front"><img src="${SHEET[`cover_${b.assetKey}`][0]}" alt="${b.title}" /></span></span></span></span>`;
  /* Paperback to hardcover (or back): one book slides out while the other slides in behind it */
  const swapLook = (swap, format) => {
    const slide = swap.firstElementChild;
    const book = slide.firstElementChild;
    for (const old of swap.querySelectorAll(".book-slide.is-old")) old.remove();
    const from = slide.style.translate || "0px"; // where a finger left it
    slide.style.translate = "";
    if (book.dataset.format === format) return;
    const still = !swap.offsetWidth || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const old = still ? null : slide.cloneNode(true);
    book.style.transition = "none"; // the new book arrives already standing at its own angle
    book.dataset.format = format;
    book.offsetWidth;
    book.style.transition = "";
    if (still) return;
    old.classList.add("is-old");
    old.setAttribute("aria-hidden", "true");
    swap.append(old);
    const way = format === "hardcover" ? -1 : 1;
    const far = swap.offsetWidth;
    const timing = { duration: 560, easing: "cubic-bezier(.35, .1, .2, 1)", fill: "backwards" };
    for (const a of slide.getAnimations()) a.cancel();
    slide.animate({ translate: [`calc(${from} + ${-way * far}px)`, "0px"] }, timing);
    old.animate({ translate: [from, `${way * far}px`] }, { ...timing, fill: "both" }).finished.then(() => old.remove(), () => {});
  };
  /* The book can also be swiped by hand: left for hardcover, right for paperback */
  let drag = null;
  const pick = (format) => [...document.querySelectorAll(`[data-formats] input[value="${format}"]`)].find((input) => input.offsetWidth);
  document.addEventListener("pointerdown", (e) => {
    const swap = e.isPrimary && e.button === 0 && e.target instanceof Element && e.target.closest(".book-swap");
    if (swap && pick("paperback")) drag = { swap, x: e.clientX, id: e.pointerId };
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    // Hold on to the finger, so letting go outside the pop-up does not close it
    if (Math.abs(dx) > 4 && !drag.swap.hasPointerCapture(e.pointerId)) drag.swap.setPointerCapture(e.pointerId);
    const open = (dx < 0) === (choice.format === "paperback"); // is there a book on that side?
    drag.swap.firstElementChild.style.translate = `${Math.round(open ? dx : dx * .2)}px`;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { swap, x } = drag;
    drag = null;
    const dx = e.clientX - x;
    const next = dx < 0 ? "hardcover" : "paperback";
    if (e.type === "pointerup" && Math.abs(dx) > 40 && next !== choice.format) { pick(next).click(); return; }
    const slide = swap.firstElementChild;
    const from = slide.style.translate;
    slide.style.translate = "";
    if (from) slide.animate({ translate: [from, "0px"] }, { duration: 260, easing: "ease-out" });
  };
  document.addEventListener("pointerup", drop);
  document.addEventListener("pointercancel", drop);
  document.addEventListener("dragstart", (e) => { if (e.target instanceof Element && e.target.closest(".book-swap")) e.preventDefault(); });
  const setUpFormats = (onChange) => {
    const boxes = [...document.querySelectorAll("[data-formats]")];
    boxes.forEach((box, i) => {
      box.innerHTML = ["paperback", "hardcover"].map((key) =>
        `<label><input type="radio" name="format-${i}" value="${key}"${key === choice.format ? " checked" : ""} /><span>${FORMATS[key]}</span></label>`).join("");
      box.addEventListener("change", (e) => {
        choice.format = e.target.value;
        for (const input of document.querySelectorAll("[data-formats] input")) input.checked = input.value === choice.format;
        for (const swap of document.querySelectorAll(".book-swap")) swapLook(swap, choice.format);
        onChange();
      });
    });
  };

  /* ---------- Preorders ----------
     While this is true, every page shows a Preorder button instead of prices and orders.
     Change it to false to go back to prices and ordering. */
  const PREORDER = true;
  if (PREORDER) document.documentElement?.classList.add("is-preorder"); // app.css hides the order buttons
  // Titles still being written have no page of their own, so their name makes their id
  const titleId = (title) => `soon-${title.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

  // Without a price a book is coming soon, unless it is marked  out: true
  const isOut = (b) => Boolean(b.price || b.out);
  const stage = (b) => (PREORDER ? "Preorder now" : isOut(b) ? "Available now" : "Coming soon");
  // Each card takes its cover's colour; pale covers get dark lettering
  const isPale = (hex) => [1, 3, 5].reduce((sum, i, n) => sum + parseInt(hex.slice(i, i + 2), 16) * [.299, .587, .114][n], 0) > 140;

  window.PKOG = { SHEET, THEMES, CATEGORIES, BOOKS, FORMATS, formatOf, priceOf, linePrice, lineKey, addLine, owns, choice, bookLook, setUpFormats, isPale, isOut, stage, PREORDER, titleId };
})();
