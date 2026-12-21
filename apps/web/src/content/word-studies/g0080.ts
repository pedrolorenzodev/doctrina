import type { WordStudy } from "@/content/word-studies/word-study";

const lordVerses = [
  "Matt.12.46",
  "Matt.12.47",
  "Matt.12.48",
  "Matt.12.49",
  "Matt.13.55",
  "Matt.28.10",
  "Mark.3.31",
  "Mark.3.32",
  "Mark.3.33",
  "Mark.3.34",
  "Luke.8.19",
  "Luke.8.20",
  "Luke.8.21",
  "John.2.12",
  "John.7.3",
  "John.7.5",
  "John.7.10",
  "John.20.17",
  "Acts.1.14",
  "1Cor.9.5",
];

export const g0080: WordStudy = {
  es: {
    status: "draft",
    subtitle:
      "Los usos que distingue el léxico de Abbott-Smith (1922), resumidos en español, con un versículo de ejemplo de cada uno.",
    note: "Resúmenes en español generados por IA desde el texto del léxico; el original, en inglés, está abajo. Léxico de Abbott-Smith, A Manual Greek Lexicon of the New Testament (1922, dominio público), en la versión de STEPBible (CC BY 4.0). Texto de los ejemplos: {edition}.",
    chosenExample: "Ejemplo elegido por Doctrina: el léxico no cita un lugar para este uso.",
    senses: [
      {
        n: "1",
        title: "Hermano de sangre",
        summary:
          "Un hermano en sentido propio: nacido del mismo padre, de la misma madre o de los dos. Es el sentido de la palabra en el griego clásico.",
        morePlaces: true,
      },
      {
        n: "2",
        title: "El prójimo",
        summary: "Cualquier otra persona, el prójimo, como en la ley de Levítico 19:17.",
      },
      {
        n: "3",
        title: "Del mismo pueblo",
        summary:
          "Alguien de la misma nación: así se llaman los israelitas entre sí, en la ley (Éxodo 2:14; Deuteronomio 15:3) y en Pablo.",
      },
      {
        n: "4",
        title: "Hermano en la fe",
        summary:
          "Un cristiano para otro cristiano. El léxico anota que en los papiros la palabra se usaba igual para los miembros de una comunidad religiosa pagana.",
        debate: true,
      },
    ],
    abbreviationsTitle: "Las abreviaturas de esta entrada",
    abbreviationsSource:
      "Abreviaturas según la lista del propio léxico (edición de 1922, págs. xi–xv); las que no están en ella se indican.",
    abbreviations: [
      {
        term: "ἀ- copul.",
        text: "a- copulativa: el léxico explica el origen de la palabra con esa a- y δελφύς, «vientre».",
        note: "Abreviatura corriente; no está en la lista del léxico.",
      },
      { term: "in cl.", text: "En los clásicos: en el griego clásico." },
      { term: "LXX", text: "La Septuaginta, la traducción griega del Antiguo Testamento." },
      {
        term: "Hort, Ja., 102f.",
        text: "F. J. A. Hort, comentario al texto griego de la Carta de Santiago (Macmillan, 1898–1909), pág. 102 y siguiente.",
      },
      {
        term: "lit.",
        text: "Literalmente: en sentido propio.",
        note: "Abreviatura corriente; no está en la lista del léxico.",
      },
      { term: "al.", text: "Alibi: «en otros lugares»." },
      { term: "NT", text: "Nuevo Testamento." },
      { term: "π.", text: "Los papiros." },
      { term: "ἀ.", text: "La palabra misma, ἀδελφός, abreviada." },
      {
        term: "M, Th., I, 1:4",
        text: "G. Milligan, St. Paul’s Epistles to the Thessalonians (Macmillan, 1908), sobre 1 Tesalonicenses 1:4.",
      },
      {
        term: "MM, VGT",
        text: "J. H. Moulton y G. Milligan, The Vocabulary of the Greek Testament (Hodder, 1914–1915).",
      },
      {
        term: "see word",
        text: "En el artículo de esa palabra (en el original, «s.v.», sub voce).",
        note: "STEPBible cambió «s.v.» por «see word».",
      },
      { term: "τ.", text: "τοῦ, el artículo: ἀδελφοὶ τοῦ Κυρίου, «hermanos del Señor»." },
      {
        term: "Mayor, Ja., Intr. viff.",
        text: "J. B. Mayor, comentario a la Carta de Santiago (3.ª ed., 1910), introducción, pág. vi y siguientes.",
      },
      {
        term: "DB, i, 320ff.",
        text: "Dictionary of the Bible, dirigido por J. Hastings (5 vols., T. & T. Clark, 1898–1904), vol. 1, pág. 320 y siguientes.",
      },
      {
        term: "Lft., Gal., 252ff.",
        text: "J. B. Lightfoot, comentario a la Carta a los Gálatas (Macmillan, 1892), pág. 252 y siguientes.",
      },
      {
        term: "DCG, i, 232ff.",
        text: "Dictionary of Christ and the Gospels, dirigido por J. Hastings (2 vols., T. & T. Clark, 1907–1908), vol. 1, pág. 232 y siguientes.",
      },
      {
        term: "Cremer, 66.",
        text: "H. Cremer, Biblico-Theological Lexicon of New Testament Greek (3.ª ed. inglesa, T. & T. Clark, 1886), pág. 66.",
      },
    ],
    debate: {
      verses: lordVerses,
      inSense: {
        title: "Los hermanos del Señor",
        text: "Dentro de este uso, el léxico trata aparte a los «hermanos del Señor»: los que los evangelios, Hechos y 1 Corintios nombran como hermanos de Jesús. Quiénes eran se lee de distintas maneras.",
        placesLabel: "Los {n} versículos que cita el léxico",
        go: "Cómo lo lee cada tradición",
      },
      arrival: {
        before: ". Ahí la palabra nombra a los «hermanos del Señor», que se leen de distintas maneras: ",
        link: "cómo lo lee cada tradición",
      },
      readings: {
        title: "Cómo lo lee cada tradición",
        subtitle:
          "Mateo 13:55 nombra a «sus hermanos» Santiago, José, Simón y Judas, y 13:56 a «sus hermanas». Quiénes eran se lee de tres maneras; cada tradición lo dice con sus propias palabras.",
        rows: [
          {
            name: "Hijos de José y María, nacidos después de Jesús",
            label: "Lightfoot la llama helvidiana, por Helvidio",
          },
          {
            name: "Hijos de José de un matrimonio anterior",
            label: "Lightfoot la llama epifaniana, por Epifanio de Salamina",
          },
          { name: "Primos de Jesús", label: "Lightfoot la llama jeronimiana, por Jerónimo" },
        ],
        rowsSource:
          "Los nombres de las tres lecturas: J. B. Lightfoot, «The Brethren of the Lord», ensayo en su comentario a Gálatas, que Abbott-Smith cita.",
        traditions: [
          {
            tradition: "catholic",
            quote: {
              text: "Santiago y José «hermanos de Jesús» (Mt 13, 55) son los hijos de una María discípula de Cristo (cf. Mt 27, 56) que se designa de manera significativa como «la otra María» (Mt 28, 1). Se trata de parientes próximos de Jesús, según una expresión conocida del Antiguo Testamento",
              source: "Catecismo de la Iglesia Católica, 500",
              aiTranslated: false,
            },
            link: { href: "https://www.vatican.va/archive/catechism_sp/p122a3p2_sp.html", label: "Leer en vatican.va" },
          },
          {
            tradition: "orthodox",
            quote: {
              text: "El santo apóstol Santiago, el hermano de Dios (Adelphótheos), era hijo del justo José antes de que se desposara con la santísima Theotokos. La tradición dice que José tuvo otros hijos con su primera esposa.",
              source: "Iglesia Ortodoxa en América, Vidas de los santos, 23 de octubre",
              aiTranslated: true,
            },
            more: {
              text: "La misma Iglesia, en sus preguntas y respuestas: «rechazamos la idea de que ella haya tenido otros hijos después de Él».",
              source: "Iglesia Ortodoxa en América, «The Perpetual Virginity of Mary»",
              aiTranslated: true,
            },
          },
          {
            tradition: "lutheran",
            quote: {
              text: "nació de la pura, santa [y siempre] Virgen María",
              source: "Artículos de Esmalcalda (1537), parte I, art. 4; traducción inglesa de F. Bente y W. H. T. Dau",
              aiTranslated: true,
            },
            note: "El texto latino dice «semper virgine», «siempre virgen»; la traducción inglesa citada pone «siempre» entre corchetes. El artículo no dice quiénes eran los hermanos.",
          },
          {
            tradition: "reformed",
            quote: {
              text: "La palabra hermanos, como ya dijimos, se usa, según el modo hebreo, para cualquier pariente; por eso Helvidio mostró una ignorancia excesiva al concluir que María tuvo muchos hijos porque a veces se nombra a los hermanos de Cristo.",
              source:
                "Juan Calvino, Comentario a una armonía de los evangelios, sobre Mateo 13:55; traducción inglesa de W. Pringle (Calvin Translation Society), vol. 2, pág. 215",
              aiTranslated: true,
            },
            more: {
              text: "Su confesión dice que Cristo «nació de María siempre virgen».",
              source: "Segunda Confesión Helvética, cap. 11",
              aiTranslated: true,
            },
          },
        ],
        silent:
          "La tradición bautista no lo trata oficialmente en sus textos: su confesión dice solo que Jesús «nació de la virgen María» (Fe y Mensaje Bautista, 2000, art. II B).",
        author: {
          label: "Un autor bautista, no un texto oficial:",
          quote: {
            text: "estos eran hermanos y hermanas menores (técnicamente, medio hermanos y medio hermanas)",
            source:
              "A. T. Robertson, profesor del Seminario Teológico Bautista del Sur, Word Pictures in the New Testament, vol. 1 (Richard R. Smith, 1930), sobre Mateo 13:54",
            aiTranslated: true,
          },
        },
        lexicon: {
          label: "Lo que opina el léxico",
          text: "El léxico de esta página, Abbott-Smith (1922), nombra las dos primeras lecturas con autores para cada una y opina que la de Jerónimo, que hace de ἀδελφός un equivalente de ἀνεψιός, «primo», «no concuerda con el uso griego». Remite a Cremer, pág. 66. Es la opinión del léxico.",
        },
      },
      language: {
        title: "«Hermano» en la Biblia",
        subtitle:
          "Cómo usan la palabra el hebreo y la versión griega del Antiguo Testamento, y qué palabras tiene el griego para «primo» y «pariente». Son los datos que usan las tres lecturas.",
        lead: "ἀδελφός traduce en la Septuaginta la palabra hebrea אָח (ach), según el léxico. STEPBible separa las {n} veces que aparece אָח en el Antiguo Testamento en tres usos:",
        bars: [
          { id: "H0251G", label: "Hermano de sangre" },
          { id: "H0251H", label: "Pariente varón" },
          { id: "H0251I", label: "Compatriota" },
        ],
        keyBar: "H0251H",
        barsSource:
          "Usos de אָח: datos de STEPBible (TAHOT, TBESH), CC BY 4.0, que los separan versículo por versículo. Cada uso abre su propia página de palabra.",
        examplesTitle: "Tres de los {n} versículos donde אָח es «pariente varón»",
        examples: [
          {
            ref: "Gen.13.8",
            note: {
              navarra: "Abrán habla a Lot, que en Génesis 12:5 es «su sobrino».",
              rv1909: "Abram habla a Lot, que en Génesis 12:5 es «hijo de su hermano».",
            },
          },
          {
            ref: "Gen.29.15",
            note: {
              navarra: "Labán habla a Jacob, su sobrino: en Génesis 29:10, Labán es «su tío».",
              rv1909: "Labán habla a Jacob, su sobrino: en Génesis 29:10, Labán es «hermano de su madre».",
            },
          },
          {
            ref: "1Chr.23.22",
            note: {
              navarra:
                "Eleazar y Quis eran hermanos (23:21): los que se casan con las hijas de Eleazar son sus primos.",
              rv1909: "Eleazar y Cis eran hermanos (23:21): los que se casan con las hijas de Eleazar son sus primos.",
            },
          },
        ],
        notes: [
          {
            navarra:
              "La Biblia de Navarra traduce esa palabra a veces «hermanos» (Génesis 13:8) y a veces «pariente» (Génesis 29:15) o «sobrino» (Génesis 14:14 y 16).",
            rv1909:
              "La Reina-Valera 1909 traduce esa palabra «hermanos» (Génesis 13:8) o «hermano» (Génesis 14:14 y 16 y 29:15).",
          },
          "En la Septuaginta, Génesis 13:8 dice ἀδελφοί y Génesis 29:15 dice ἀδελφός para esos parientes; Génesis 14:16 usa otra palabra para Lot, ἀδελφιδοῦς, «sobrino».",
        ],
        notesSource: {
          navarra:
            "Septuaginta: texto griego de la edición de L. C. L. Brenton, en Open Bible Data. Texto en español: Sagrada Biblia (Navarra).",
          rv1909:
            "Septuaginta: texto griego de la edición de L. C. L. Brenton, en Open Bible Data. Texto en español: Reina-Valera 1909 (dominio público).",
        },
        wordsTitle: "Las palabras griegas para «primo» y «pariente» en el Nuevo Testamento",
        words: [
          { id: "G0431", gloss: "primo" },
          { id: "G4773", gloss: "pariente" },
          { id: "G4772", gloss: "parentela" },
        ],
        closing:
          "En la misma escena de Nazaret, Marcos 6:3 llama ἀδελφός a Santiago, José, Judas y Simón, y en 6:4 Jesús habla de sus συγγενεῖς, «parientes».",
        closingVerse: "Mark.6.4",
        countsSource: "Cuentas: datos de STEPBible (TAGNT), CC BY 4.0.",
      },
      early: {
        title: "Qué escribieron los primeros cristianos",
        subtitle: "En orden de fecha. Ninguno de estos textos pertenece a una tradición de hoy.",
        note: "Traducción de Doctrina asistida por IA, desde la traducción inglesa citada en cada uno.",
        writers: [
          {
            who: "Hegesipo",
            work: "Memorias, citadas por Eusebio",
            dateNote: "Eusebio lo sitúa en tiempos del emperador Adriano (Historia eclesiástica 4.8.2).",
            quotes: [
              {
                text: "Judas, de quien se dice que fue hermano del Señor según la carne",
                locator: "Historia eclesiástica 3.20.1",
              },
              {
                text: "Simeón, hijo del tío del Señor, Clopás, fue nombrado el siguiente obispo. Todos lo propusieron como segundo obispo porque era primo del Señor.",
                locator: "Historia eclesiástica 4.22.4",
              },
            ],
            edition: "Traducción inglesa: A. C. McGiffert, 1890.",
          },
          {
            who: "Tertuliano",
            work: "Sobre la carne de Cristo 7",
            date: "Vivió 155–220",
            quotes: [
              {
                text: "nadie le habría dicho que su madre y sus hermanos estaban afuera si no hubiera estado seguro de que tenía madre y hermanos",
              },
            ],
            edition: "Traducción inglesa: P. Holmes, 1885.",
          },
          {
            who: "Orígenes",
            work: "Comentario a Mateo 10.17",
            date: "Vivió 185–253",
            quotes: [
              {
                text: "algunos dicen, apoyándose en una tradición del llamado Evangelio según Pedro o del Libro de Santiago, que los hermanos de Jesús eran hijos de José de una esposa anterior, con la que se había casado antes que con María",
              },
            ],
            edition: "Traducción inglesa: J. Patrick, 1903.",
          },
          {
            who: "Eusebio de Cesarea",
            work: "Historia eclesiástica 2.1.2",
            date: "c. 311–325",
            quotes: [
              {
                text: "Este Santiago era llamado hermano del Señor porque se lo conocía como hijo de José, y José era tenido por padre de Cristo",
              },
            ],
            edition: "Traducción inglesa: A. C. McGiffert, 1890.",
          },
          {
            who: "Jerónimo",
            work: "Contra Helvidio 16",
            date: "c. 383",
            quotes: [
              {
                text: "En la Sagrada Escritura hay cuatro clases de hermanos: por naturaleza, por raza, por parentesco y por afecto.",
              },
            ],
            edition: "Traducción inglesa: Nicene and Post-Nicene Fathers, serie II, vol. 6.",
          },
        ],
      },
    },
  },
  en: {
    status: "draft",
    subtitle:
      "The uses the Abbott-Smith lexicon (1922) distinguishes, summarised in plain English, with an example verse for each.",
    note: "Summaries generated by AI from the lexicon’s text; the original entry is below. Abbott-Smith, A Manual Greek Lexicon of the New Testament (1922, public domain), in STEPBible’s version (CC BY 4.0). Text of the examples: {edition}.",
    chosenExample: "Example chosen by Doctrina: the lexicon cites no place for this use.",
    senses: [
      {
        n: "1",
        title: "Brother by birth",
        summary:
          "A brother in the proper sense: born of the same father, the same mother or both. This is the word’s sense in classical Greek.",
        morePlaces: true,
      },
      { n: "2", title: "The neighbour", summary: "Any other person, the neighbour, as in the law of Leviticus 19:17." },
      {
        n: "3",
        title: "Of the same people",
        summary:
          "Someone of the same nation: so the Israelites call one another, in the law (Exodus 2:14; Deuteronomy 15:3) and in Paul.",
      },
      {
        n: "4",
        title: "Brother in the faith",
        summary:
          "A Christian to another Christian. The lexicon notes that in the papyri the word was used the same way for the members of a pagan religious community.",
        debate: true,
      },
    ],
    abbreviationsTitle: "The abbreviations in this entry",
    abbreviationsSource:
      "Abbreviations as the lexicon’s own list gives them (1922 edition, pp. xi–xv); those not in it are marked.",
    abbreviations: [
      {
        term: "ἀ- copul.",
        text: "Copulative a-: the lexicon explains the word’s origin from that a- and δελφύς, “womb”.",
        note: "A common abbreviation; not in the lexicon’s list.",
      },
      { term: "in cl.", text: "In the classics: in classical Greek." },
      { term: "LXX", text: "The Septuagint, the Greek translation of the Old Testament." },
      {
        term: "Hort, Ja., 102f.",
        text: "F. J. A. Hort, commentary on the Greek text of the Epistle of James (Macmillan, 1898–1909), p. 102 and the next.",
      },
      {
        term: "lit.",
        text: "Literally: in the proper sense.",
        note: "A common abbreviation; not in the lexicon’s list.",
      },
      { term: "al.", text: "Alibi: “elsewhere”." },
      { term: "NT", text: "New Testament." },
      { term: "π.", text: "The papyri." },
      { term: "ἀ.", text: "The word itself, ἀδελφός, abbreviated." },
      {
        term: "M, Th., I, 1:4",
        text: "G. Milligan, St. Paul’s Epistles to the Thessalonians (Macmillan, 1908), on 1 Thessalonians 1:4.",
      },
      {
        term: "MM, VGT",
        text: "J. H. Moulton and G. Milligan, The Vocabulary of the Greek Testament (Hodder, 1914–1915).",
      },
      {
        term: "see word",
        text: "In that word’s article (in the original, “s.v.”, sub voce).",
        note: "STEPBible replaced “s.v.” with “see word”.",
      },
      { term: "τ.", text: "τοῦ, the article: ἀδελφοὶ τοῦ Κυρίου, “brothers of the Lord”." },
      {
        term: "Mayor, Ja., Intr. viff.",
        text: "J. B. Mayor, commentary on the Epistle of James (3rd ed., 1910), introduction, p. vi and following.",
      },
      {
        term: "DB, i, 320ff.",
        text: "Dictionary of the Bible, edited by J. Hastings (5 vols., T. & T. Clark, 1898–1904), vol. 1, p. 320 and following.",
      },
      {
        term: "Lft., Gal., 252ff.",
        text: "J. B. Lightfoot, commentary on the Epistle to the Galatians (Macmillan, 1892), p. 252 and following.",
      },
      {
        term: "DCG, i, 232ff.",
        text: "Dictionary of Christ and the Gospels, edited by J. Hastings (2 vols., T. & T. Clark, 1907–1908), vol. 1, p. 232 and following.",
      },
      {
        term: "Cremer, 66.",
        text: "H. Cremer, Biblico-Theological Lexicon of New Testament Greek (3rd English ed., T. & T. Clark, 1886), p. 66.",
      },
    ],
    debate: {
      verses: lordVerses,
      inSense: {
        title: "The brothers of the Lord",
        text: "Within this use, the lexicon treats separately the “brothers of the Lord”: those the Gospels, Acts and 1 Corinthians name as brothers of Jesus. Who they were is read in different ways.",
        placesLabel: "The {n} verses the lexicon cites",
        go: "How each tradition reads it",
      },
      arrival: {
        before: ". There the word names the “brothers of the Lord”, who are read in different ways: ",
        link: "how each tradition reads it",
      },
      readings: {
        title: "How each tradition reads it",
        subtitle:
          "Matthew 13:55 names “his brothers” James, Joseph, Simon and Judas, and 13:56 “his sisters”. Who they were is read in three ways; each tradition says it in its own words.",
        rows: [
          { name: "Sons of Joseph and Mary, born after Jesus", label: "Lightfoot calls it Helvidian, after Helvidius" },
          {
            name: "Sons of Joseph by an earlier marriage",
            label: "Lightfoot calls it Epiphanian, after Epiphanius of Salamis",
          },
          { name: "Cousins of Jesus", label: "Lightfoot calls it Hieronymian, after Jerome" },
        ],
        rowsSource:
          "The names of the three readings: J. B. Lightfoot, “The Brethren of the Lord”, an essay in his commentary on Galatians, which Abbott-Smith cites.",
        traditions: [
          {
            tradition: "catholic",
            quote: {
              text: "In fact James and Joseph, “brothers of Jesus”, are the sons of another Mary, a disciple of Christ, whom St. Matthew significantly calls “the other Mary”. They are close relations of Jesus, according to an Old Testament expression.",
              source: "Catechism of the Catholic Church, 500",
              aiTranslated: false,
            },
            link: { href: "https://www.vatican.va/archive/ENG0015/__P1K.HTM", label: "Read on vatican.va" },
          },
          {
            tradition: "orthodox",
            quote: {
              text: "The Holy Apostle James, the Brother of God (Adelphótheos) was the son of the Righteous Joseph before he was betrothed to the Most Holy Theotokos. Tradition says that Joseph had other sons with his first wife.",
              source: "Orthodox Church in America, Lives of the Saints, 23 October",
              aiTranslated: false,
            },
            more: {
              text: "The same Church, in its questions and answers: “we reject the notion that she had other children after Him”.",
              source: "Orthodox Church in America, “The Perpetual Virginity of Mary”",
              aiTranslated: false,
            },
          },
          {
            tradition: "lutheran",
            quote: {
              text: "born of the pure, holy [and always] Virgin Mary",
              source: "Smalcald Articles (1537), part I, art. 4; English translation by F. Bente and W. H. T. Dau",
              aiTranslated: false,
            },
            note: "The Latin text reads “semper virgine”, “always virgin”; the English translation cited puts “always” in brackets. The article does not say who the brothers were.",
          },
          {
            tradition: "reformed",
            quote: {
              text: "The word brothers, we have formerly mentioned, is employed, agreeably to the Hebrew idiom, to denote any relatives whatever; and, accordingly, Helvidius displayed excessive ignorance in concluding that Mary must have had many sons, because Christ’s brothers are sometimes mentioned.",
              source:
                "John Calvin, Commentary on a Harmony of the Evangelists, on Matthew 13:55; English translation by W. Pringle (Calvin Translation Society), vol. 2, p. 215",
              aiTranslated: false,
            },
            more: {
              text: "Its confession says that Christ was “born of the ever virgin Mary”.",
              source: "Second Helvetic Confession, ch. 11",
              aiTranslated: false,
            },
          },
        ],
        silent:
          "The Baptist tradition does not address it officially in its texts: its confession says only that Jesus was “born of the virgin Mary” (Baptist Faith and Message, 2000, art. II B).",
        author: {
          label: "A Baptist author, not an official text:",
          quote: {
            text: "these were younger brothers and sisters (half brothers and sisters technically)",
            source:
              "A. T. Robertson, professor at the Southern Baptist Theological Seminary, Word Pictures in the New Testament, vol. 1 (Richard R. Smith, 1930), on Matthew 13:54",
            aiTranslated: false,
          },
        },
        lexicon: {
          label: "What the lexicon thinks",
          text: "This page’s lexicon, Abbott-Smith (1922), names the first two readings with authors for each and judges that Jerome’s, which makes ἀδελφός equivalent to ἀνεψιός, “cousin”, “is inconsistent with Greek usage”. It refers to Cremer, p. 66. This is the lexicon’s opinion.",
        },
      },
      language: {
        title: "“Brother” in the Bible",
        subtitle:
          "How Hebrew and the Greek version of the Old Testament use the word, and which words Greek has for “cousin” and “relative”. These are the data the three readings use.",
        lead: "In the Septuagint ἀδελφός translates the Hebrew word אָח (ach), according to the lexicon. STEPBible divides the {n} times אָח appears in the Old Testament into three uses:",
        bars: [
          { id: "H0251G", label: "Brother by birth" },
          { id: "H0251H", label: "Male relative" },
          { id: "H0251I", label: "Fellow countryman" },
        ],
        keyBar: "H0251H",
        barsSource:
          "Uses of אָח: STEPBible data (TAHOT, TBESH), CC BY 4.0, which divides them verse by verse. Each use opens its own word page.",
        examplesTitle: "Three of the {n} verses where אָח is “male relative”",
        examples: [
          { ref: "Gen.13.8", note: "Abram speaks to Lot, who in Genesis 12:5 is “his nephew”." },
          {
            ref: "Gen.29.15",
            note: "Laban speaks to Jacob, his nephew: in Genesis 29:10, Laban is “his mother’s brother”.",
          },
          {
            ref: "1Chr.23.22",
            note: "Eleazar and Kish were brothers (23:21): those who marry Eleazar’s daughters are their cousins.",
          },
        ],
        notes: [
          "The Berean Standard Bible translates that word “brothers” (Genesis 13:8) and “relative” (Genesis 14:14 and 16, and 29:15).",
          "In the Septuagint, Genesis 13:8 reads ἀδελφοί and Genesis 29:15 ἀδελφός for those relatives; Genesis 14:16 uses another word for Lot, ἀδελφιδοῦς, “nephew”.",
        ],
        notesSource:
          "Septuagint: Greek text of L. C. L. Brenton’s edition, in Open Bible Data. English text: Berean Standard Bible.",
        wordsTitle: "The Greek words for “cousin” and “relative” in the New Testament",
        words: [
          { id: "G0431", gloss: "cousin" },
          { id: "G4773", gloss: "relative" },
          { id: "G4772", gloss: "kindred" },
        ],
        closing:
          "In the same scene at Nazareth, Mark 6:3 calls James, Joses, Judas and Simon ἀδελφός, and in 6:4 Jesus speaks of his συγγενεῖς, “relatives”.",
        closingVerse: "Mark.6.4",
        countsSource: "Counts: STEPBible data (TAGNT), CC BY 4.0.",
      },
      early: {
        title: "What the first Christians wrote",
        subtitle: "In order of date. None of these texts belongs to a present-day tradition.",
        note: "Quoted from the English translation cited under each one.",
        writers: [
          {
            who: "Hegesippus",
            work: "Memoirs, quoted by Eusebius",
            dateNote: "Eusebius places him in the time of the emperor Hadrian (Church History 4.8.2).",
            quotes: [
              {
                text: "Jude, who is said to have been the Lord’s brother according to the flesh",
                locator: "Church History 3.20.1",
              },
              {
                text: "Symeon, the son of the Lord’s uncle, Clopas, was appointed the next bishop. All proposed him as second bishop because he was a cousin of the Lord.",
                locator: "Church History 4.22.4",
              },
            ],
            edition: "English translation: A. C. McGiffert, 1890.",
          },
          {
            who: "Tertullian",
            work: "On the Flesh of Christ 7",
            date: "Lived 155–220",
            quotes: [
              {
                text: "nobody would have told Him that His mother and brethren were standing outside, if he were not certain both that He had a mother and brethren",
              },
            ],
            edition: "English translation: P. Holmes, 1885.",
          },
          {
            who: "Origen",
            work: "Commentary on Matthew 10.17",
            date: "Lived 185–253",
            quotes: [
              {
                text: "some say, basing it on a tradition in the Gospel according to Peter, as it is entitled, or “The Book of James,” that the brethren of Jesus were sons of Joseph by a former wife, whom he married before Mary",
              },
            ],
            edition: "English translation: J. Patrick, 1903.",
          },
          {
            who: "Eusebius of Caesarea",
            work: "Church History 2.1.2",
            date: "c. 311–325",
            quotes: [
              {
                text: "This James was called the brother of the Lord because he was known as a son of Joseph, and Joseph was supposed to be the father of Christ",
              },
            ],
            edition: "English translation: A. C. McGiffert, 1890.",
          },
          {
            who: "Jerome",
            work: "Against Helvidius 16",
            date: "c. 383",
            quotes: [{ text: "In Holy Scripture there are four kinds of brethren—by nature, race, kindred, love." }],
            edition: "English translation: Nicene and Post-Nicene Fathers, series II, vol. 6.",
          },
        ],
      },
    },
  },
};
