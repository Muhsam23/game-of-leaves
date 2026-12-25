// v110: Schriftstücke der Rechenstelle als zerfallende Akten.
// Je höher die Nummer eines Blattes (Anweisung Nr. 1 ... Nr. 1 979, danach die Fortschreibungen),
// desto größer der Anteil an Glyphen- und ASCII-Systemen (Lochstreifen, Regelkreise, Matrizen,
// Formeln, Treppentext, Spiegelschrift, verschachtelte Kästen, Neuralese) und desto mehr Fußnoten.
// Die Fußnoten mischen erfundene Arbeiten zu Verwaltung und Kybernetik mit echten Arbeiten, überwiegend
// aus dem Ostblock. Bis v126 stammten fast alle aus den 1970er Jahren; seit v127 reichen sie von 1867 bis
// 2021 (die erfundenen von 1882 bis 2061), ein Blatt zitiert reihum aus verschiedenen Zeiten, und
// Archivvermerke tragen eigene Jahre. Echte Werke werden nur allgemein zitiert, ohne Seitenangaben zu Inhalten.
// Alles ist deterministisch: dasselbe Blatt sieht bei jedem Öffnen gleich aus.
(() => {
'use strict';
// ---------------------------------------------------------------- Quellen
// Echte Arbeiten: [Kurzform, Erscheinungsjahr, Vollzitat]
const REAL=[
 ['Gluškov 1972',1972,'V. M. Gluškov: Vvedenie v ASU [Einführung in die automatisierten Leitungssysteme]. Kiev: Technika 1972.'],
 ['Gluškov 1982',1982,'V. M. Gluškov: Osnovy bezbumažnoj informatiki [Grundlagen der papierlosen Informatik]. Moskva: Nauka 1982.'],
 ['Gluškov/Dobrov/Tereščenko 1974',1974,'V. M. Gluškov, G. M. Dobrov, V. I. Tereščenko: Besedy ob upravlenii [Gespräche über Leitung]. Moskva: Nauka 1974.'],
 ['Afanas’ev 1975',1975,'V. G. Afanas’ev: Social’naja informacija i upravlenie obščestvom [Soziale Information und Leitung der Gesellschaft]. Moskva: Politizdat 1975.'],
 ['Pospelov 1986',1986,'D. A. Pospelov: Situacionnoe upravlenie. Teorija i praktika [Situative Steuerung. Theorie und Praxis]. Moskva: Nauka 1986.'],
 ['Pospelov/Irikov 1976',1976,'G. S. Pospelov, V. A. Irikov: Programmno-celevoe planirovanie i upravlenie [Programm- und zielorientierte Planung und Leitung]. Moskva: Sovetskoe radio 1976.'],
 ['Tyugu 1984',1984,'Ė. Ch. Tyugu [E. Tõugu]: Konceptual’noe programmirovanie [Konzeptuelle Programmierung]. Moskva: Nauka 1984 (Problemy iskusstvennogo intellekta 5).'],
 ['Klaus/Liebscher 1976',1976,'G. Klaus, H. Liebscher (Hrsg.): Wörterbuch der Kybernetik. 4., völlig überarb. Aufl. Berlin: Dietz 1976.'],
 ['Klaus/Liebscher 1974',1974,'G. Klaus, H. Liebscher: Systeme, Informationen, Strategien. Berlin: VEB Verlag Technik 1974.'],
 ['Fuchs-Kittowski u. a. 1976',1976,'K. Fuchs-Kittowski, H. Kaiser, R. Tschirschwitz, B. Wenzlaff: Informatik und Automatisierung. Theorie und Praxis der Struktur und Organisation der Informationsverarbeitung. Berlin: Akademie-Verlag 1976.'],
 ['Kossecki 1975',1975,'J. Kossecki: Cybernetyka społeczna [Soziale Kybernetik]. Warszawa: PWN 1975.'],
 ['Mazur 1976',1976,'M. Mazur: Cybernetyka i charakter [Kybernetik und Charakter]. Warszawa: PIW 1976.'],
 ['Kornai 1980',1980,'J. Kornai: A hiány [Der Mangel]. Budapest: Közgazdasági és Jogi Könyvkiadó 1980.'],
 ['Kornai 1971',1971,'J. Kornai: Anti-Equilibrium. On Economic Systems Theory and the Tasks of Research. Amsterdam: North-Holland 1971.'],
 ['Gluškov 1986',1986,'V. M. Gluškov: Kibernetika. Voprosy teorii i praktiki [Kybernetik. Fragen der Theorie und Praxis]. Moskva: Nauka 1986.'],
 ['Gluškov 1975',1975,'V. M. Gluškov: Makroėkonomičeskie modeli i principy postroenija OGAS [Makroökonomische Modelle und Prinzipien des Aufbaus des OGAS]. Moskva: Statistika 1975.'],
 ['Gluškov u. a. 1977',1977,'V. M. Gluškov u. a.: Avtomatizirovannaja sistema upravlenija rajonom. Puskovoj kompleks [Automatisiertes Leitungssystem eines Rayons. Startkomplex]. In: Upravljajuščie sistemy i mašiny 1977, Nr. 4, S. 104–112.'],
 ['Liivak 1977',1977,'Ju. Liivak: Organizacija seti vyčislitel’nych centrov v ĖSSR [Die Organisation des Netzes der Rechenzentren in der ESSR]. In: Izvestija AN ĖSSR. Fizika. Matematika 26 (1977), Nr. 2, S. 225–228.'],
 ['Tamm u. a. 1978',1978,'B. Tamm, H. Tani, R. Tavast, E. Tõugu: Naučno-techničeskaja programma Akademii nauk ĖSSR po vyčislitel’noj technike [Das wissenschaftlich-technische Programm der Akademie der Wissenschaften der ESSR für Rechentechnik]. In: Izvestija AN ĖSSR. Fizika. Matematika 27 (1978), Nr. 4, S. 388–397.'],
 ['Võhandu 1971',1971,'L. K. Vychandu [L. Võhandu]: Ob integrirovannych sistemach obrabotki diskretnoj informacii [Über integrierte Systeme der Verarbeitung diskreter Information]. In: Trudy Tallinskogo politechničeskogo instituta, Serija A, Nr. 313. Tallinn 1971, S. 3–14.'],
 ['Mereste 1973',1973,'U. Mereste: Ettevõtete töö majanduslik analüüs [Die ökonomische Analyse der Betriebstätigkeit]. In: Sotsialistliku tootmise arendamise ja juhtimise ülesandeid. Tallinn: Eesti Raamat 1973, S. 284–305.'],
 ['Gvišiani 1970',1970,'D. M. Gvišiani: Organizacija i upravlenie [Organisation und Leitung]. Moskva: Nauka 1970.'],
 ['Wörterbuch zum sozialistischen Staat 1974',1974,'Wörterbuch zum sozialistischen Staat. Berlin: Dietz 1974.'],
 ['Verwaltungsrecht 1979',1979,'Verwaltungsrecht. Lehrbuch. Berlin: Staatsverlag der DDR 1979.'],
 ['EGSD 1974',1974,'Edinaja gosudarstvennaja sistema deloproizvodstva. Osnovnye položenija [Einheitliches staatliches System der Schriftgutverwaltung. Grundbestimmungen]. Moskva: Glavarchiv SSSR 1974.'],
 ['Chlumský u. a. 1976',1976,'V. Chlumský, J. Havlík, Z. Neštráková: Informační systém o lidském činiteli v podniku [Ein Informationssystem über den menschlichen Faktor im Betrieb]. In: Sociologický časopis 12 (1976), Nr. 3, S. 264–281.'],
 ['Beer 1973',1973,'S. Beer: Kybernetische Führungslehre. Frankfurt am Main, New York: Herder & Herder 1973 (engl. Brain of the Firm, London 1972).'],
 // v127: Jahreszahlen weit gestreut (Nutzer: „mehr Abwechslung in den Jahreszahlen, insbesondere bei den Referenzen“).
 // Weiterhin überwiegend Ostblock, dazu Grundlagen der Kybernetik, Verwaltung, Archiv, Pilze und Labyrinthe von 1867 bis 2021.
 ['Marx 1867',1867,'K. Marx: Das Kapital. Kritik der politischen Oekonomie. Bd. 1. Hamburg: Otto Meissner 1867.'],
 ['Pavlov 1897',1897,'I. P. Pavlov: Lekcii o rabote glavnych piščevaritel’nych želez [Vorlesungen über die Arbeit der Hauptverdauungsdrüsen]. Sankt-Peterburg 1897.'],
 ['Bogdanov 1908',1908,'A. A. Bogdanov: Krasnaja zvezda [Der rote Stern]. Sankt-Peterburg 1908.'],
 ['Taylor 1911',1911,'F. W. Taylor: The Principles of Scientific Management. New York, London: Harper & Brothers 1911.'],
 ['Bogdanov 1913',1913,'A. A. Bogdanov: Vseobščaja organizacionnaja nauka (Tektologija) [Allgemeine Organisationswissenschaft]. Teil 1. Sankt-Peterburg 1913.'],
 ['Markov 1913',1913,'A. A. Markov: Primer statističeskogo issledovanija nad tekstom „Evgenija Onegina“, illjustrirujuščij svjaz’ ispytanij v cep’ [Ein Beispiel statistischer Untersuchung am Text des „Eugen Onegin“]. In: Izvestija Imperatorskoj Akademii nauk, VI. Serie, 7 (1913), Nr. 3, S. 153–162.'],
 ['Saussure 1916',1916,'F. de Saussure: Cours de linguistique générale. Lausanne, Paris: Payot 1916.'],
 ['Lenin 1918',1918,'V. I. Lenin: Gosudarstvo i revoljucija [Staat und Revolution]. Petrograd: Žizn’ i znanie 1918.'],
 ['Wittgenstein 1921',1921,'L. Wittgenstein: Logisch-philosophische Abhandlung. In: Annalen der Naturphilosophie 14 (1921), S. 185–262.'],
 ['Weber 1922',1922,'M. Weber: Wirtschaft und Gesellschaft. Tübingen: Mohr 1922 (Grundriss der Sozialökonomik III).'],
 ['Zamjatin 1924',1924,'E. Zamjatin: We. Übers. von G. Zilboorg. New York: Dutton 1924 (russ. My, entstanden 1920).'],
 ['Kafka 1925',1925,'F. Kafka: Der Proceß. Berlin: Die Schmiede 1925.'],
 ['Kafka 1926',1926,'F. Kafka: Das Schloß. München: Kurt Wolff 1926.'],
 ['Vernadskij 1926',1926,'V. I. Vernadskij: Biosfera [Die Biosphäre]. Leningrad: Naučnoe chimiko-techničeskoe izdatel’stvo 1926.'],
 ['Propp 1928',1928,'V. Ja. Propp: Morfologija skazki [Morphologie des Märchens]. Leningrad: Academia 1928.'],
 ['Hilbert/Ackermann 1928',1928,'D. Hilbert, W. Ackermann: Grundzüge der theoretischen Logik. Berlin: Springer 1928.'],
 ['Bachtin 1929',1929,'M. M. Bachtin: Problemy tvorčestva Dostoevskogo [Probleme des Werks Dostoevskijs]. Leningrad: Priboj 1929.'],
 ['Gödel 1931',1931,'K. Gödel: Über formal unentscheidbare Sätze der Principia Mathematica und verwandter Systeme I. In: Monatshefte für Mathematik und Physik 38 (1931), S. 173–198.'],
 ['Kolmogorov 1933',1933,'A. N. Kolmogorov: Grundbegriffe der Wahrscheinlichkeitsrechnung. Berlin: Springer 1933.'],
 ['Otlet 1934',1934,'P. Otlet: Traité de documentation. Le livre sur le livre. Bruxelles: Editiones Mundaneum 1934.'],
 ['Turing 1936',1936,'A. M. Turing: On Computable Numbers, with an Application to the Entscheidungsproblem. In: Proceedings of the London Mathematical Society (2) 42 (1936/37), S. 230–265.'],
 ['Wells 1938',1938,'H. G. Wells: World Brain. London: Methuen 1938.'],
 ['Kantorovič 1939',1939,'L. V. Kantorovič: Matematičeskie metody organizacii i planirovanija proizvodstva [Mathematische Methoden der Organisation und Planung der Produktion]. Leningrad: Izdatel’stvo LGU 1939.'],
 ['Borges 1941',1941,'J. L. Borges: La biblioteca de Babel. In: Ders.: El jardín de senderos que se bifurcan. Buenos Aires: Sur 1941.'],
 ['McCulloch/Pitts 1943',1943,'W. S. McCulloch, W. Pitts: A Logical Calculus of the Ideas Immanent in Nervous Activity. In: Bulletin of Mathematical Biophysics 5 (1943), S. 115–133.'],
 ['Vernadskij 1944',1944,'V. I. Vernadskij: Neskol’ko slov o noosfere [Einige Worte über die Noosphäre]. In: Uspechi sovremennoj biologii 18 (1944), Nr. 2.'],
 ['Schrödinger 1944',1944,'E. Schrödinger: What Is Life? The Physical Aspect of the Living Cell. Cambridge: Cambridge University Press 1944.'],
 ['Bush 1945',1945,'V. Bush: As We May Think. In: The Atlantic Monthly 176 (1945), Nr. 1, S. 101–108.'],
 ['Simon 1947',1947,'H. A. Simon: Administrative Behavior. New York: Macmillan 1947.'],
 ['Wiener 1948',1948,'N. Wiener: Cybernetics, or Control and Communication in the Animal and the Machine. Paris: Hermann; New York: Wiley 1948.'],
 ['Shannon 1948',1948,'C. E. Shannon: A Mathematical Theory of Communication. In: Bell System Technical Journal 27 (1948), S. 379–423, 623–656.'],
 ['Turing 1950',1950,'A. M. Turing: Computing Machinery and Intelligence. In: Mind 59 (1950), Nr. 236, S. 433–460.'],
 ['Wiener 1950',1950,'N. Wiener: The Human Use of Human Beings. Boston: Houghton Mifflin 1950.'],
 ['Markov 1954',1954,'A. A. Markov: Teorija algorifmov [Theorie der Algorithmen]. Moskva, Leningrad: Izdatel’stvo AN SSSR 1954 (Trudy Matematičeskogo instituta im. V. A. Steklova 42).'],
 ['Sobolev/Kitov/Ljapunov 1955',1955,'S. L. Sobolev, A. I. Kitov, A. A. Ljapunov: Osnovnye čerty kibernetiki [Grundzüge der Kybernetik]. In: Voprosy filosofii 1955, Nr. 4.'],
 ['Ashby 1956',1956,'W. R. Ashby: An Introduction to Cybernetics. London: Chapman & Hall 1956.'],
 ['Wasson 1957',1957,'R. G. Wasson: Seeking the Magic Mushroom. In: Life, 13. Mai 1957.'],
 ['Hofmann u. a. 1958',1958,'A. Hofmann, R. Heim, A. Brack, H. Kobel: Psilocybin, ein psychotroper Wirkstoff aus dem mexikanischen Rauschpilz Psilocybe mexicana Heim. In: Experientia 14 (1958), S. 107–109.'],
 ['Viner 1958',1958,'N. Viner [N. Wiener]: Kibernetika, ili upravlenie i svjaz’ v životnom i mašine. Moskva: Sovetskoe radio 1958.'],
 ['Poletaev 1958',1958,'I. A. Poletaev: Signal. O nekotorych ponjatijach kibernetiki [Signal. Über einige Begriffe der Kybernetik]. Moskva: Sovetskoe radio 1958.'],
 ['Rosenblatt 1958',1958,'F. Rosenblatt: The Perceptron. A Probabilistic Model for Information Storage and Organization in the Brain. In: Psychological Review 65 (1958), Nr. 6, S. 386–408.'],
 ['Berg 1961',1961,'A. I. Berg (Hrsg.): Kibernetiku – na službu kommunizmu [Die Kybernetik in den Dienst des Kommunismus]. Bd. 1. Moskva, Leningrad: Gosėnergoizdat 1961.'],
 ['Klaus 1961',1961,'G. Klaus: Kybernetik in philosophischer Sicht. Berlin: Dietz 1961.'],
 ['Steinbuch 1961',1961,'K. Steinbuch: Automat und Mensch. Berlin, Göttingen, Heidelberg: Springer 1961.'],
 ['Forrester 1961',1961,'J. W. Forrester: Industrial Dynamics. Cambridge, Mass.: MIT Press 1961.'],
 ['Lem 1961',1961,'S. Lem: Pamiętnik znaleziony w wannie [Memoiren, gefunden in der Badewanne]. Kraków: Wydawnictwo Literackie 1961.'],
 ['Lem 1961a',1961,'S. Lem: Solaris. Warszawa: Wydawnictwo Ministerstwa Obrony Narodowej 1961.'],
 ['Gluškov 1962',1962,'V. M. Gluškov: Sintez cifrovych avtomatov [Synthese digitaler Automaten]. Moskva: Fizmatgiz 1962.'],
 ['Lem 1964',1964,'S. Lem: Summa technologiae. Kraków: Wydawnictwo Literackie 1964.'],
 ['Kolmogorov 1965',1965,'A. N. Kolmogorov: Tri podchoda k opredeleniju ponjatija „količestvo informacii“ [Drei Zugänge zur Bestimmung des Begriffs „Informationsmenge“]. In: Problemy peredači informacii 1 (1965), Nr. 1, S. 3–11.'],
 ['Bernštejn 1966',1966,'N. A. Bernštejn: Očerki po fiziologii dviženij i fiziologii aktivnosti [Studien zur Physiologie der Bewegungen und der Aktivität]. Moskva: Medicina 1966.'],
 ['Steinbuch 1966',1966,'K. Steinbuch: Die informierte Gesellschaft. Stuttgart: Deutsche Verlags-Anstalt 1966.'],
 ['von Neumann 1966',1966,'J. von Neumann: Theory of Self-Reproducing Automata. Hrsg. von A. W. Burks. Urbana: University of Illinois Press 1966.'],
 ['Klaus 1967',1967,'G. Klaus (Hrsg.): Wörterbuch der Kybernetik. Berlin: Dietz 1967.'],
 ['ENE 1968',1968,'Eesti Nõukogude Entsüklopeedia [Estnische Sowjetenzyklopädie]. Bd. 1. Tallinn: Valgus 1968.'],
 ['Lurija 1968',1968,'A. R. Lurija: Malen’kaja knižka o bol’šoj pamjati [Ein kleines Buch über ein großes Gedächtnis]. Moskva: Izdatel’stvo MGU 1968.'],
 ['Anochin 1968',1968,'P. K. Anochin: Biologija i nejrofiziologija uslovnogo refleksa [Biologie und Neurophysiologie des bedingten Reflexes]. Moskva: Medicina 1968.'],
 ['Bertalanffy 1968',1968,'L. von Bertalanffy: General System Theory. New York: Braziller 1968.'],
 ['Luhmann 1968',1968,'N. Luhmann: Zweckbegriff und Systemrationalität. Tübingen: Mohr 1968.'],
 ['Lotman 1970',1970,'Ju. M. Lotman: Struktura chudožestvennogo teksta [Die Struktur des künstlerischen Textes]. Moskva: Iskusstvo 1970.'],
 ['Codd 1970',1970,'E. F. Codd: A Relational Model of Data for Large Shared Data Banks. In: Communications of the ACM 13 (1970), Nr. 6, S. 377–387.'],
 ['Calvino 1972',1972,'I. Calvino: Le città invisibili. Torino: Einaudi 1972.'],
 ['Strugackie 1972',1972,'A. Strugackij, B. Strugackij: Piknik na obočine [Picknick am Wegesrand]. In: Avrora 1972, Nr. 7–10.'],
 ['Meadows u. a. 1972',1972,'D. H. Meadows, D. L. Meadows, J. Randers, W. W. Behrens III: The Limits to Growth. New York: Universe Books 1972.'],
 ['Bateson 1972',1972,'G. Bateson: Steps to an Ecology of Mind. San Francisco: Chandler 1972.'],
 ['Lotman 1973',1973,'Ju. M. Lotman: Semiotika kino i problemy kinoėstetiki [Semiotik des Films und Probleme der Filmästhetik]. Tallinn: Ėėsti raamat 1973.'],
 ['Maturana/Varela 1973',1973,'H. Maturana, F. Varela: De máquinas y seres vivos. Santiago de Chile: Editorial Universitaria 1973.'],
 ['Perec 1978',1978,'G. Perec: La Vie mode d’emploi. Paris: Hachette 1978.'],
 ['Schultes/Hofmann 1979',1979,'R. E. Schultes, A. Hofmann: Plants of the Gods. New York: McGraw-Hill 1979.'],
 ['Prigogine/Stengers 1979',1979,'I. Prigogine, I. Stengers: La nouvelle alliance. Métamorphose de la science. Paris: Gallimard 1979.'],
 ['Eco 1980',1980,'U. Eco: Il nome della rosa. Milano: Bompiani 1980.'],
 ['Baudrillard 1981',1981,'J. Baudrillard: Simulacres et simulation. Paris: Galilée 1981.'],
 ['Hopfield 1982',1982,'J. J. Hopfield: Neural networks and physical systems with emergent collective computational abilities. In: Proceedings of the National Academy of Sciences 79 (1982), Nr. 8, S. 2554–2558.'],
 ['Guzmán 1983',1983,'G. Guzmán: The Genus Psilocybe. Vaduz: J. Cramer 1983 (Beihefte zur Nova Hedwigia 74).'],
 ['Lotman 1984',1984,'Ju. M. Lotman: O semiosfere [Über die Semiosphäre]. In: Trudy po znakovym sistemam 17. Tartu 1984 (Učenye zapiski Tartuskogo gosudarstvennogo universiteta 641), S. 5–23.'],
 ['Luhmann 1984',1984,'N. Luhmann: Soziale Systeme. Grundriß einer allgemeinen Theorie. Frankfurt am Main: Suhrkamp 1984.'],
 ['Rumelhart u. a. 1986',1986,'D. E. Rumelhart, G. E. Hinton, R. J. Williams: Learning representations by back-propagating errors. In: Nature 323 (1986), S. 533–536.'],
 ['Latour 1991',1991,'B. Latour: Nous n’avons jamais été modernes. Paris: La Découverte 1991.'],
 ['Verdery 1996',1996,'K. Verdery: What Was Socialism, and What Comes Next? Princeton: Princeton University Press 1996.'],
 ['Stamets 1996',1996,'P. Stamets: Psilocybin Mushrooms of the World. Berkeley: Ten Speed Press 1996.'],
 ['Castells 1996',1996,'M. Castells: The Rise of the Network Society. Malden, Mass., Oxford: Blackwell 1996.'],
 ['Scott 1998',1998,'J. C. Scott: Seeing Like a State. New Haven: Yale University Press 1998.'],
 ['Bowker/Star 1999',1999,'G. C. Bowker, S. L. Star: Sorting Things Out. Classification and Its Consequences. Cambridge, Mass.: MIT Press 1999.'],
 ['Vismann 2000',2000,'C. Vismann: Akten. Medientechnik und Recht. Frankfurt am Main: Fischer 2000.'],
 ['Gerovitch 2002',2002,'S. Gerovitch: From Newspeak to Cyberspeak. A History of Soviet Cybernetics. Cambridge, Mass.: MIT Press 2002.'],
 ['Yurchak 2006',2006,'A. Yurchak: Everything Was Forever, Until It Was No More. The Last Soviet Generation. Princeton: Princeton University Press 2006.'],
 ['Spufford 2010',2010,'F. Spufford: Red Plenty. London: Faber and Faber 2010.'],
 ['Medina 2011',2011,'E. Medina: Cybernetic Revolutionaries. Technology and Politics in Allende’s Chile. Cambridge, Mass.: MIT Press 2011.'],
 ['Carhart-Harris u. a. 2012',2012,'R. L. Carhart-Harris u. a.: Neural correlates of the psychedelic state as determined by fMRI studies with psilocybin. In: Proceedings of the National Academy of Sciences 109 (2012), Nr. 6, S. 2138–2143.'],
 ['Tsing 2015',2015,'A. L. Tsing: The Mushroom at the End of the World. On the Possibility of Life in Capitalist Ruins. Princeton: Princeton University Press 2015.'],
 ['Graeber 2015',2015,'D. Graeber: The Utopia of Rules. On Technology, Stupidity, and the Secret Joys of Bureaucracy. Brooklyn, London: Melville House 2015.'],
 ['Peters 2016',2016,'B. Peters: How Not to Network a Nation. The Uneasy History of the Soviet Internet. Cambridge, Mass.: MIT Press 2016.'],
 ['Bratton 2016',2016,'B. H. Bratton: The Stack. On Software and Sovereignty. Cambridge, Mass.: MIT Press 2016.'],
 ['Fisher 2016',2016,'M. Fisher: The Weird and the Eerie. London: Repeater 2016.'],
 ['Vaswani u. a. 2017',2017,'A. Vaswani u. a.: Attention Is All You Need. In: Advances in Neural Information Processing Systems 30 (2017).'],
 ['Sheldrake 2020',2020,'M. Sheldrake: Entangled Life. How Fungi Make Our Worlds, Change Our Minds and Shape Our Futures. London: The Bodley Head 2020.'],
 ['Crawford 2021',2021,'K. Crawford: Atlas of AI. New Haven: Yale University Press 2021.']
];
// Erfundene Arbeiten. Verfasser, Reihen und Titel gibt es nicht.
const FAKE=[
 ['Kask 1974',1974,'A. Kask: Die Meldedisziplin als Regelgröße. In: Mitteilungen der Rechenstelle 3 (1974), S. 11–29.'],
 ['Rebane/Pärn 1975',1975,'M. Rebane, L. Pärn: Der Bedarf als errechnete Größe. Zur Rückkopplung von Verteilung und Meldung. Schriftenreihe Leitung und Information 7. Tallinn 1975.'],
 ['Vetrov 1976',1976,'I. S. Vetrov: Perfolenta kak nositel’ administrativnogo rešenija [Der Lochstreifen als Träger der Verwaltungsentscheidung]. In: Sbornik trudov Kustovogo vyčislitel’nogo centra 12 (1976), S. 3–41.'],
 ['Kranich 1977',1977,'W. Kranich: Kybernetische Grundlagen der Wohnraumlenkung. Leipzig 1977 (Manuskriptdruck, nur für den Dienstgebrauch).'],
 ['Sepp 1975',1975,'T. Sepp: Ein Verfahren zur Errechnung des zustehenden Schlafes. In: Mitteilungen der Rechenstelle 9 (1975), S. 2–8.'],
 ['Õunap 1976',1976,'J. Õunap: Arvutuse soojus. Jääksoojus kui jaotatav hüve [Die Wärme der Rechnung. Abwärme als Verteilungsgut]. Tallinn 1976.'],
 ['Lepikson 1978',1978,'V. Lepikson: Zur Frage der Stelle, die nicht meldet. In: Arbeitsblätter zur Meldedisziplin 4 (1978), S. [unleserlich].'],
 ['Riisalu 1979',1979,'K. Riisalu: Der Vermesser als Messglied. Rückmeldung aus nicht kartierten Räumen. Schriftenreihe Leitung und Information 19. Tallinn 1979.'],
 ['Mäeots 1976',1976,'R. Mäeots: Ferkelzahl und Zitzenzahl. Planung bei unvollständiger Meldung. Tartu 1976.'],
 ['Valgma 1979',1979,'E. Valgma: Über die Berichtigung von Anweisungen durch spätere Anweisungen gleicher Nummer. In: Mitteilungen der Rechenstelle 31 (1979), S. 1–1.'],
 ['N. N. o. J.',1979,'N. N.: Bestand des Inneren. Unveröffentlichtes Manuskript, Archiv der Rechenstelle, Bl. 1–∞.'],
 ['Suchov 1978',1978,'A. P. Suchov: O rekursivnych instrukcijach [Über rekursive Anweisungen]. Moskva 1978.'],
 ['Kuusik 1975',1975,'L. Kuusik: Rauschen im Kanal. Die Sendeordnung als erzwungene Redundanz. Tallinn 1975.'],
 ['Röbel 1977',1977,'H.-J. Röbel: Die Türen der Lagerverwaltung. Ein Beitrag zur Topologie zweier Bestände. Beiträge zur Organisationswissenschaft 22 (1977).'],
 ['Pukk 1978',1978,'M. Pukk: Das Feuer als Signal ohne Empfänger. In: Mitteilungen der Rechenstelle 17 (1978), S. 40–44.'],
 ['Kolosova 1977',1977,'N. G. Kolosova: Blagodarnost’ kak nepredusmotrennaja obratnaja svjaz’ [Dank als nicht vorgesehene Rückkopplung]. In: Sbornik trudov Kustovogo vyčislitel’nogo centra 15 (1977), S. 66–70.'],
 ['Hennig 1976',1976,'G. Hennig: Die Rückseite des Formulars. Zur Ökonomie des beschriebenen Papiers. Leipzig 1976.'],
 ['Jõesaar 1977',1977,'S. Jõesaar: Abschrift und Original in der rechnergestützten Verwaltung. Tallinn 1977.'],
 ['Ammer 1979',1979,'P. Ammer: Der Gesichtsbefund als Datensatz. In: Beiträge zur Organisationswissenschaft 30 (1979), S. 9–9.'],
 ['Laidvee 1981',1981,'O. Laidvee: Fortschreibung ohne Ende. Zur Konvergenz administrativer Reihen. Tallinn 1979 [erschienen 1981].'],
 ['Kollektiv 1978',1978,'Kollektiv der Rechenstelle: Verzeichnis der Stellen, die melden. 4. Aufl. Bezirk 1978 (nur für den Dienstgebrauch).'],
 ['Brettschneider 1980',1980,'U. Brettschneider: Die Nachfolgestelle. Übergabeprotokolle in selbstbezüglichen Systemen. Berlin 1980.'],
 ['Vetrov 1977',1977,'I. S. Vetrov: Perfolenta i son [Lochstreifen und Schlaf]. In: Sbornik trudov Kustovogo vyčislitel’nogo centra 14 (1977), S. 88–91.'],
 ['Kask o. J.',1979,'A. Kask: Nachtrag zu „Die Meldedisziplin als Regelgröße“. In: Mitteilungen der Rechenstelle 3a (o. J.), S. 30–∞.'],
 ['Rebane 1976',1976,'M. Rebane: Die Zählung der Münder. Bevölkerungsstatistik als Verteilungsgrundlage. Schriftenreihe Leitung und Information 11. Tallinn 1976.'],
 ['Valgma 1978',1978,'E. Valgma: Die zweite Anlage. Redundanz und doppelte Buchführung im Rechenbetrieb. Tallinn 1978.'],
 ['Lepikson 1979',1979,'V. Lepikson: Licht als Meldung. Das Leuchtfeuer im Informationssystem der Küste. In: Arbeitsblätter zur Meldedisziplin 7 (1979).'],
 ['o. V. 19__',1979,'Ohne Verfasser: Was die Rechenstelle weiß. Tallinn 19[unleserlich].'],
 // v127: erfundene Arbeiten aus allen Zeiten, auch aus Jahren nach dem Blatt und aus der Zukunft.
 ['Kurvits 1891',1891,'H. Kurvits: Über die Zählung der Herdstellen im Kirchspiel. Dorpat 1891 (Sonderdruck).'],
 ['Wahl 1907',1907,'E. Wahl: Die Kartei als Gedächtnis der Verwaltung. Reval 1907.'],
 ['Saarik 1912',1912,'J. Saarik: Das Feuerbuch der Küste. Verzeichnis der Leuchtfeuer, ihrer Wärter und der Nächte ohne Feuer. Reval 1912.'],
 ['Lunin 1924',1924,'P. Lunin: O normirovanii sna v kommune [Über die Normierung des Schlafes in der Kommune]. Moskva 1924.'],
 ['Vahter 1931',1931,'A. Vahter: Kartoteegi teooria [Theorie der Kartei]. Tallinn 1931.'],
 ['Matvejev 1947',1947,'S. K. Matvejev: Učet bez ostatka [Abrechnung ohne Rest]. Leningrad 1947 (Rotaprint).'],
 ['Instrukcija 1953',1953,'Instrukcija po vedeniju kartočki žil’ca [Anweisung zur Führung der Bewohnerkarte]. Tallinn 1953 (dlja služebnogo pol’zovanija).'],
 ['Nõmmik 1959',1959,'E. Nõmmik: Die Wärmebilanz der Siedlung. Ein Versuch über vier Stränge. Tallinn 1959.'],
 ['Vetrov 1962',1962,'I. S. Vetrov: Kibernetika i deloproizvodstvo [Kybernetik und Schriftgutverwaltung]. In: Sbornik trudov Kustovogo vyčislitel’nogo centra 1 (1962), S. 1–19.'],
 ['Kask 1968',1968,'A. Kask: Vorstudie zur Meldedisziplin. Tallinn 1968 (Typoskript, drei Durchschläge).'],
 ['Riisalu 1986',1986,'K. Riisalu: Die Räume nach der Vermessung. Schriftenreihe Leitung und Information 31. Tallinn 1986.'],
 ['Laidvee 1991',1991,'O. Laidvee: Liquidationsprotokoll der Rechenstelle. Tallinn 1991 (nicht ausgeführt).'],
 ['Sepp 1994',1994,'T. Sepp: Der zustehende Schlaf, neu berechnet. Tartu 1994.'],
 ['Mäeots 2003',2003,'R. Mäeots: Die Ferkel nach der Planung. Eine Nachuntersuchung. Tartu 2003.'],
 ['Pukk 2011',2011,'M. Pukk: Das Feuer brennt weiter. Bericht über einen Leuchtturm ohne Wärter. Tallinn 2011.'],
 ['Findbuch 2019',2019,'Findbuch zum Bestand der Rechenstelle (Bestand R-1979). Tallinn 2019, Bl. 1–[fehlt].'],
 ['Õunap 2024',2024,'J. Õunap: Jääksoojus. Die Nachnutzung verlassener Rechenzentren. Tallinn 2024.'],
 ['Valgma 2031',2031,'E. Valgma: Über die Berichtigung dieses Blattes. In: Mitteilungen der Rechenstelle 1979 (2031), S. 1–1.'],
 ['Kollektiv 2047',2047,'Kollektiv der Rechenstelle: Anweisung Nr. 1 980. Entwurf. Bezirk 2047 (noch nicht erlassen).'],
 ['N. N. 2061',2061,'N. N.: Abschlussbericht der Vermessung. Bezirk 2061 (Vorabdruck, liegt der Rechenstelle seit 1974 vor).'],
 ['Rebane 1938',1938,'M. Rebane [d. Ä.]: Die Münder des Kreises. Eine Zählung. Tallinn 1938.'],
 ['Kolosova 1957',1957,'N. G. Kolosova: Pis’ma bez otveta [Briefe ohne Antwort]. Riga 1957.'],
 ['Hennig 1963',1963,'G. Hennig: Das Formular als Maschine. Leipzig 1963.'],
 ['Suchov 1999',1999,'A. P. Suchov: O rekursivnych instrukcijach. Vtoroe izdanie, ne ispravlennoe [Über rekursive Anweisungen. Zweite, nicht verbesserte Auflage]. Moskva 1999.'],
 ['Kuusik 1882',1882,'L. Kuusik [d. Ä.]: Vom Rauschen in den Telegraphendrähten. Dorpat 1882.']
];
// v112: meist "Siehe dazu", nur selten "Dazu grundlegend" (vorher jede achte Anmerkung).
// Gewichte in Promille.
const LEAD=[['Siehe dazu ',460],['Vgl. ',140],['',160],['Zum Begriff ',60],['Ausführlich ',60],['Anders ',50],['Siehe ',40],['Dazu grundlegend ',30]];
function lead(r){let x=r()*1000;for(const [t,w]of LEAD){if((x-=w)<0)return t;}return '';}
// Kommentare im Ton eines Herausgebers, der dem Bestand nicht mehr traut. {c}: Kurzform einer Quelle, {n}/{m}: Anmerkungsnummern.
const REMARKS=[
 'Der Begriff wird hier im Sinne von {c} gebraucht, nicht im Sinne der Rechenstelle.',
 'Der Verfasser ist in den Unterlagen der Rechenstelle nicht verzeichnet. Die Arbeit ist es.',
 'Zitiert nach einer Abschrift. Das Original wurde dem Bestand des Inneren zugeschlagen.',
 'Die Seitenangabe bezieht sich auf eine Ausgabe, die erst nach diesem Blatt erschienen ist.',
 'Ein Exemplar liegt in der Rechenstelle aus. Es ist ausgeliehen.',
 'Siehe Anm. {m}.',
 'Die Anmerkung wurde nachträglich eingefügt. Die Schreibmaschine ist dieselbe.',
 'Hier bricht die Zählung der Anmerkungen in der Vorlage ab und beginnt an anderer Stelle neu.',
 'So auch {c}, allerdings ohne die Rechenstelle zu nennen, die es damals noch nicht gab.',
 'Vgl. Anm. {n}.',
 'Diese Anmerkung ist leer.',
 'Die Rechenstelle bestreitet, diese Arbeit je gemeldet zu haben.',
 // v127: Anmerkungen mit eigenen Jahren ({y}, {z} um das Jahr des Blattes, später weit gestreut)
 'Die Anmerkung stammt aus einer Bearbeitung von {y}.',
 'Diese Anmerkung wurde {y} gestrichen und {z} wieder eingesetzt.',
 'Das Blatt wurde {y} zum ersten und {z} zum zweiten Mal abgelegt.',
 'Bis {y} stand hier ein Verweis auf {c}. Er wurde {z} entfernt.'
];
// v127: Archivvermerk hinter einer Quelle, mit eigenem Jahr: wann die Rechenstelle das Werk erhielt, verlieh,
// abschrieb. Auf späten Blättern liegt das Jahr auch vor dem Erscheinen oder weit nach dem Blatt.
function stamp(r,work,sheet,L){
 const odd=r()<L*.5,after=work+1+Math.floor(r()*Math.max(1,sheet-work));
 const y=odd?(r()<.5?work-1-Math.floor(r()*60):sheet+1+Math.floor(r()*70)):Math.min(Math.max(sheet,work),after),y2=y+1+Math.floor(r()*30);
 return pick(r,[`[Eingang Rechenstelle ${y}.]`,`[Zitiert nach einer Abschrift von ${y}.]`,`[Ausgeliehen ${y}, nicht zurückgegeben.]`,`[Angefordert ${y}, geliefert ${y2}.]`,`[Im Verzeichnis von ${y} noch nicht geführt.]`,`[Stempel: ${y}. Darunter: ${y2}.]`,`[Wiedervorlage ${y2}.]`]);
}
// ---------------------------------------------------------------- Zufall und Rangfolge
function hash(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
const pick=(r,list)=>list[Math.floor(r()*list.length)];
function shuffled(r,list){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
// Ordnungszahl eines Blattes: Anweisung Nr. n, danach Fortschreibung k.
function orderKey(d){
 const first=String(d.body||'').split('\n')[0];
 for(const s of [first,String(d.title||'')]){
  let m=s.match(/Fortschreibung\s+([\d ]+)/);if(m)return 100000+parseInt(m[1].replace(/\s/g,''),10);
  m=s.match(/Anweisung Nr\.\s*([\d ]+)/);if(m)return parseInt(m[1].replace(/\s/g,''),10);
 }
 return 50000;
}
let levels=null;
function levelOf(id){
 if(!levels){levels=new Map();// v128: the Plane notes (plane-notes.js) are not sheets of the Rechenstelle and have no rank here.
  const docs=(window.NovaDocuments?.list?.()||[]).filter(d=>d.kind!=='plane');const sorted=[...docs].sort((a,b)=>orderKey(a)-orderKey(b)||String(a.id).localeCompare(String(b.id)));
  sorted.forEach((d,i)=>levels.set(d.id,sorted.length>1?i/(sorted.length-1):0));}
 return levels.get(id)??0;
}
// ---------------------------------------------------------------- Glyphen
const GLYPH='⊓⊔⊏⊐⊑⊒⋔⋈⊢⊣⊤⊥⊨⊩⋀⋁⌐⌊⌋⌈⌉∴∵∷≡≢∤⊕⊗⊘⊙⊚⊛ϟϞЖЩЮЯΞΨΩ§¶†‡';
const LOOK={a:'∂',A:'Λ',e:'ε',E:'Ξ',o:'⊙',O:'⊕',i:'ı',I:'⊥',n:'η',N:'И',r:'г',R:'Я',s:'§',S:'§',t:'τ',T:'⊤',u:'⊔',U:'⊔',d:'∂',D:'⊐',m:'⋔',M:'⋈',h:'ħ',H:'Ħ',l:'⌊',L:'⌊',c:'⊂',C:'⊏',g:'ϟ',G:'Ϟ',b:'ß',B:'ß',w:'ω',W:'Ш',z:'ʒ',Z:'Ʒ',ä:'∂̈',ö:'ö',ü:'ü'};
// Inside boxes and tables only characters of the monospace font (Greek, Cyrillic, Latin-1) keep the columns straight.
const GLYPH_MONO='ЖЩЮЯΞΨΩΛΣΔΦЂЋЊЉЏ§¶†‡¤×ßðþøæŁŊ';
const LOOK_MONO={a:'α',A:'Λ',e:'ε',E:'Ξ',o:'ø',O:'Ø',i:'ı',I:'Ι',n:'η',N:'И',r:'г',R:'Я',s:'§',S:'§',t:'τ',T:'Т',u:'υ',U:'Ц',d:'δ',D:'Ð',m:'м',M:'Μ',h:'ђ',H:'Н',l:'ł',L:'Ł',c:'ç',C:'Ç',g:'ğ',G:'Ğ',b:'ь',B:'Β',w:'ш',W:'Ш',z:'ž',Z:'Ž',Ä:'Δ',Ö:'Ø',Ü:'Ц'};
function corruptText(r,text,amount,mono=false){if(amount<=0)return text;const look=mono?LOOK_MONO:LOOK,set=mono?GLYPH_MONO:GLYPH;let out='';for(const ch of text){out+=/[\p{L}]/u.test(ch)&&r()<amount?(r()<.7&&look[ch]?look[ch]:pick(r,set)):ch;}return out;}
function glyphWord(r,n,mono=false){let s='';for(let i=0;i<n;i++)s+=pick(r,mono?GLYPH_MONO:GLYPH);return s;}
const ERR=['АВОСТ','СБОЙ','ОТКАЗ','VIGA','TÕRGE','FEHLER','ERR','STOP','HALT','ABEND'];
const LABELS={
 factory:['PLAN','RECHENSTELLE','BEZIRK','MELDUNG'],sawmill:['ZUSCHNITT','LAGER A','LAGER B','BESTAND'],
 lighthouse:['FEUER','WÄRTER','KÜSTE','SICHTMELDUNG'],pigfarm:['FERKEL','ZITZEN','BEDARF','LEBENDGEWICHT'],
 radio_tower:['SENDER','ZIFFERN','EMPFÄNGER','ABSCHRIFT'],apartments:['GERÄT','ZIFFERN','SCHLAF','KARTE'],
 backrooms:['RAUM 17','VERMESSER','INNERES','BESTAND'],ruins:['TÜR','RAHMEN','RAUM','TÜR']
};
const WORDS={factory:'MELDUNG',sawmill:'BESTAND',lighthouse:'FEUER',pigfarm:'BEDARF',radio_tower:'ZIFFERN',apartments:'SCHLAF',backrooms:'INNERES',ruins:'TÜR'};
const pad=(s,n)=>s.length>=n?s.slice(0,n):s+' '.repeat(n-s.length);
const center=(s,n)=>{const l=Math.max(0,Math.floor((n-s.length)/2));return pad(' '.repeat(l)+s,n);};
// Lochstreifen: jedes Zeichen als 8-Spur-Lochung (Bit 3 und 4 trennt die Transportspur).
function tape(r,word){
 const rows=['╓'+'─'.repeat(11)+'╖'];
 for(const ch of word){const code=ch.charCodeAt(0)&255;let row='';for(let b=7;b>=0;b--){row+=(code>>b)&1?'●':' ';if(b===3)row+='·';}rows.push('║ '+row+' ║'+(r()<.3?'   '+ch:''));}
 rows.push('╙'+'─'.repeat(11)+'╜');
 return rows.join('\n');
}
function loop(r,labels,g){
 const [a,b,c,m]=labels.map(s=>corruptText(r,s,g,true));const w=Math.max(a.length,b.length,c.length)+2;
 const box=s=>['┌'+'─'.repeat(w)+'┐','│'+center(s,w)+'│','└'+'─'.repeat(w)+'┘'];
 const A=box(a),B=box(b),C=box(c),gap='───►',sp='    ';
 const top=' '+A[0]+sp+B[0]+sp+C[0];
 const mid='─'+A[1].replace(/^│/,'┤').replace(/│$/,'├')+gap+B[1].replace(/│$/,'├')+gap+C[1].replace(/│$/,'├')+'──┐';
 const bot=' '+A[2]+sp+B[2]+sp+C[2]+'  │';
 const inner=top.length-2;const back='     └'+center(' '+m+' ◄',inner-6).replace(/ /g,'─')+'┘';
 const up='     ▲'+' '.repeat(Math.max(0,bot.length-7))+'│';
 const lines=[top,mid,bot,up,back.slice(0,bot.length)];
 if(g>.12)lines.push(' '.repeat(6)+'└─► '+corruptText(r,'SELBST',g*1.5,true)+' ◄─┘');
 return lines.join('\n');
}
function matrix(r,g){
 const cols=['HOLZ fm','VIEH kg','MÜNDER'],rows=['I','II','III','IV','V'].slice(0,3+Math.floor(r()*3));
 const out=['      '+cols.map(c=>pad(c,10)).join('')];
 for(const row of rows)out.push(pad(row,6)+cols.map(()=>pad(r()<g*1.4?glyphWord(r,3,true):(r()*900+10).toFixed(1).replace('.',','),10)).join(''));
 out.push('      '+'─'.repeat(30));
 out.push(pad('Σ',6)+cols.map(()=>pad(g>.25&&r()<.6?pick(r,['∞','∅','—','?']):(r()*4000+900).toFixed(0),10)).join(''));
 return out.join('\n');
}
const FORMULAS=['H(M) = − Σ p(m) · log₂ p(m)','B(t+1) = B(t) + k · ( M(t) − V(t) )','Σ Bedarf − Σ Zuteilung = 0','P( Meldung | Stelle ) = 1','x̄ = (1/n) · Σ xᵢ','σ² = Σ (xᵢ − x̄)² / (n − 1)','Δ Schlaf = f( Ziffern )','lim n→∞ Fortschreibung(n) = Anweisung Nr. 1','W = Σ Wärme · 4 Stränge','Δt = 0','R = M · V⁻¹ · M','dB/dt = − dM/dt'];
function formula(r,g){const n=1+Math.floor(r()*2.2+g*2);const out=[];for(let i=0;i<n;i++)out.push('   '+corruptText(r,pick(r,FORMULAS),g*.5)+(r()<.5?'    ('+(Math.floor(r()*40)+1)+')':''));return out.join('\n\n');}
function xrow(r,g){const out=[];const n=1+Math.floor(g*4);for(let i=0;i<n;i++){let s='';const len=14+Math.floor(r()*12);for(let k=0;k<len;k++)s+=r()<.9?'x ':pick(r,GLYPH)+' ';out.push(s.trimEnd()+(r()<.6?'   '+pick(r,ERR)+' '+String(Math.floor(r()*9999)).padStart(4,'0'):''));}return out.join('\n');}
function glyphRows(r,g){const out=[];const n=2+Math.floor(g*5);for(let i=0;i<n;i++){const words=[];let len=0;while(len<44){const w=glyphWord(r,2+Math.floor(r()*6));words.push(w);len+=w.length+1;}out.push(words.join(' '));}return out.join('\n');}
function stair(r,sentence){const words=sentence.split(/\s+/).filter(Boolean).slice(0,9);let x=0;return words.map(w=>{const line=' '.repeat(x)+w;x+=Math.min(w.length,12)+1;return line;}).join('\n');}
function nested(r,word,g){const depth=3+Math.floor(g*3),w=word.length+4+depth*4;const lines=[];for(let i=0;i<depth;i++)lines.push('│ '.repeat(i)+'┌'+'─'.repeat(w-i*4-2)+'┐'+' │'.repeat(i));lines.push('│ '.repeat(depth)+center(corruptText(r,word,g*.6,true),w-depth*4)+' │'.repeat(depth));for(let i=depth-1;i>=0;i--)lines.push('│ '.repeat(i)+'└'+'─'.repeat(w-i*4-2)+'┘'+' │'.repeat(i));return lines.join('\n');}
function neural(r,words,g){const out=[];const n=2+Math.floor(g*4);for(let i=0;i<n;i++){const t=[];for(let k=0;k<6+Math.floor(r()*5);k++){const roll=r();t.push(roll<.45?'⟨'+pick(r,words).toLowerCase().slice(0,3+Math.floor(r()*4))+'⟩':roll<.6?'⟨'+pick(r,words).toLowerCase().slice(0,4)+':'+r().toFixed(2)+'⟩':roll<.75?'░'.repeat(1+Math.floor(r()*3)):roll<.88?'0x'+Math.floor(r()*255).toString(16).toUpperCase().padStart(2,'0'):'⟨∅⟩');}out.push(t.join(''));}return out.join('\n');}
function corridor(r,g){const h=6+Math.floor(g*4),w=10+Math.floor(r()*6);const out=[];for(let i=0;i<h;i++)out.push('█▓▒░ '+(i===0?'┌'+'─'.repeat(w)+'┐':i===h-1?'└'+'─'.repeat(w)+'┘':'│'+(i===Math.floor(h/2)&&g>.1?center(glyphWord(r,3,true),w):' '.repeat(w))+'│')+' ░▒▓█');return out.join('\n');}
// ---------------------------------------------------------------- Aufbau eines Blattes
// Sentences end at . ! ? : followed by space and a capital or quote; not after numbers ("11. Oktober",
// "Nr. 1") or short abbreviations.
function sentencesOf(p){
 const out=[];let start=0;const re=/[.!?:]["“”]?\s+/g;let m;
 while((m=re.exec(p))){const end=m.index+m[0].length,next=p[end]||'',before=p.slice(start,m.index),last=(before.match(/(\S+)$/)||['',''])[1];
  if(!/[\p{Lu}„"“]/u.test(next))continue;if(p[m.index]==='.'&&(/^\d+$/.test(last)||/^(Nr|z|B|bzw|usw|ca|Abt|Bl|Anm|S|vgl|Vgl|o|J)$/.test(last)))continue;
  out.push(p.slice(start,end));start=end;}
 if(start<p.length)out.push(p.slice(start));return out.length?out:[p];
}
function build(d){
 const L=levelOf(d.id),r=rng(hash('nova-doc-v110:'+d.id)),year=parseInt(String(d.date||'1979').slice(0,4),10)||1979;
 const words=String(d.body).match(/\p{Lu}\p{Ll}{4,}/gu)||['Meldung','Bestand'];
 const g=Math.max(0,L-.45)*.55;// glyph corruption inside blocks
 const wordRate=.32*Math.pow(Math.max(0,(L-.4)/.6),1.4),strikeRate=L>.3?.035*L:0;
 // Paragraphs; at high levels long paragraphs are split at a sentence so blocks can cut into the text.
 let paras=String(d.body).split(/\n\s*\n/).map(p=>p.replace(/\s+$/,''));
 if(L>.7)paras=paras.flatMap(p=>{const s=sentencesOf(p);if(s.length<3||r()>.6)return[p];const k=1+Math.floor(r()*(s.length-1));return[s.slice(0,k).join('').trim(),s.slice(k).join('').trim()];});
 // Footnotes
 const noteCount=Math.round(L*9),notes=[];
 // v127: early sheets cite only what had appeared by their date (now back to 1867), later ones more and more
 // works from after it, from L .7 on anything, the invented future included.
 const ahead=L<.25?0:L<.7?Math.round((L-.25)/.45*45):Infinity;
 const pool=shuffled(r,[...REAL.map(c=>({c,real:true})),...FAKE.map(c=>({c,real:false}))]).filter(x=>x.c[1]<=year+ahead);
 // one work per era in turn (eras of 15 years, in random order): a sheet's notes do not all come from one decade
 const spread=list=>{const eras=new Map();for(const x of list){const e=Math.floor(x.c[1]/15);if(!eras.has(e))eras.set(e,[]);eras.get(e).push(x);}
  const order=shuffled(r,[...eras.values()]),out=[];while(order.some(a=>a.length))for(const a of order)if(a.length)out.push(a.shift());return out;};
 const realShare=.4;let realPool=spread(pool.filter(x=>x.real)),fakePool=spread(pool.filter(x=>!x.real)),remarks=shuffled(r,REMARKS);
 // v131: with fewer sheets the ranks lie wider apart; no era twice in a sheet's notes while another is left, whichever of the two lists is asked
 const cited=new Set(),take=list=>{const era=x=>Math.floor(x.c[1]/15),i=list.findIndex(x=>!cited.has(era(x)));const x=list.splice(Math.max(0,i),1)[0];if(x)cited.add(era(x));return x;};
 const noteYear=()=>year+Math.round((r()-.35)*(16+L*110));
 const plainRemark=()=>{const i=remarks.findIndex(s=>!s.includes('{'));return i<0?'':remarks.splice(i,1)[0];};
 for(let i=0;i<noteCount;i++){
  const n=i+1;let text;
  if(i>0&&remarks.length&&r()<.12+L*.18){const y=noteYear();text=remarks.shift().replace('{n}',String(n)).replace('{m}',String(n+2+Math.floor(r()*9))).replace('{y}',String(y)).replace('{z}',String(y+1+Math.floor(r()*(4+L*30))));const src=(r()<.5?realPool:fakePool)[0]||pool[0];text=text.replace('{c}',src?src.c[0]:'Kask 1974');}
  else{const from=r()<realShare&&realPool.length?realPool:fakePool.length?fakePool:realPool;const x=take(from);if(!x)break;text=lead(r)+x.c[2];
   if(!x.real&&r()<.25){const extra=plainRemark();if(extra)text+=' '+extra;}
   if(r()<.1+L*.3)text+=' '+stamp(r,x.c[1],year,L);}
  if(L>.75)text=corruptText(r,text,(L-.75)*.5);
  notes.push({n:String(n),text});
 }
 if(L>=.9&&notes.length>3){notes.splice(3,0,{n:notes[2].n,text:corruptText(r,'Diese Anmerkung trägt dieselbe Nummer wie die vorige. Beide sind richtig.',.08)});notes.push({n:'∞',text:'Vgl. Anm. 0.'});}
 // Sentence slots for footnote markers, spread across the whole text.
 // The first paragraph is the sheet's number line when it starts with "Anweisung" or "Fortschreibung".
 const skipFirst=/^(Anweisung Nr\.|Fortschreibung)\s*[\d ]+$/.test(paras[0]||'');
 const slots=[];paras.forEach((p,pi)=>{if(pi===0&&skipFirst)return;sentencesOf(p).forEach((s,si)=>slots.push([pi,si]));});
 const marks=new Map();notes.forEach((note,i)=>{const slot=slots[Math.min(slots.length-1,Math.floor((i+.5+r()*.4)*slots.length/Math.max(1,notes.length)))];if(!slot)return;const key=slot.join(':');if(!marks.has(key))marks.set(key,[]);marks.get(key).push(note.n);});
 const blocks=[];
 paras.forEach((p,pi)=>{
  const segs=[],clean=pi===0&&skipFirst;sentencesOf(p).forEach((s,si)=>{
   const parts=s.split(/(\s+)/);for(const w of parts){if(!w)continue;if(/^\s+$/.test(w)||clean){segs.push({t:w});continue;}
    if(r()<strikeRate&&w.length>3)segs.push({t:w,strike:true});else segs.push({t:r()<wordRate?corruptText(r,w,.35+r()*.5):w});}
   const m=marks.get(pi+':'+si);if(m){// marker after the sentence's last word, before trailing space
    let k=segs.length-1;while(k>=0&&/^\s+$/.test(segs[k].t))k--;segs.splice(k+1,0,...m.map(n=>({ref:n})));}
  });
  blocks.push({type:'p',segs});
 });
 // Glyph and ASCII systems: more and larger the later the sheet.
 const count=Math.floor(L*L*8+.3)+(L>=.12&&L<.35?1:0);
 const kinds=L<.35?['tape','formula','xrow']:L<.6?['tape','formula','xrow','loop','matrix','glyph','stair']:['tape','formula','xrow','loop','matrix','glyph','stair','mirror','nested','neural','corridor'];
 const labels=LABELS[d.landmark]||LABELS.factory,word=WORDS[d.landmark]||'BESTAND';
 const sentences=paras.flatMap(sentencesOf).map(s=>s.trim()).filter(s=>s.length>20);
 const made=[];let order=shuffled(r,kinds);
 for(let i=0;i<count;i++){
  if(!order.length)order=shuffled(r,kinds);const kind=order.shift();let text,cls='';
  if(kind==='tape')text=tape(r,(r()<.5?word:pick(r,words).toUpperCase()).slice(0,10));
  else if(kind==='loop')text=loop(r,labels,g);
  else if(kind==='matrix')text=matrix(r,g);
  else if(kind==='formula')text=formula(r,g);
  else if(kind==='xrow')text=xrow(r,g);
  else if(kind==='glyph'){text=glyphRows(r,g);cls='blue';}
  else if(kind==='stair')text=stair(r,pick(r,sentences)||'Es wird niemandem etwas fehlen, der meldet.');
  else if(kind==='mirror'){text=pick(r,sentences)||'Ein Dank ist nicht erforderlich.';cls='mirror';}
  else if(kind==='nested'){text=nested(r,word,g);cls='blue';}
  else if(kind==='neural'){text=neural(r,words,g);cls='blue';}
  else text=corridor(r,g);
  if(kind!=='mirror'&&kind!=='stair'&&g>.1)text=text.split('\n').map(line=>corruptText(r,line,g*.15,['loop','matrix','nested','corridor','tape'].includes(kind))).join('\n');
  made.push({type:'block',kind,text,cls});
 }
 // Insert blocks between paragraphs (never before the first line, which carries the number).
 for(const b of made){const at=1+Math.floor(r()*Math.max(1,blocks.length));blocks.splice(Math.min(at,blocks.length),0,b);}
 return{level:L,blocks,notes};
}
function plain(model){return model.blocks.map(b=>b.type==='p'?b.segs.map(s=>s.ref?'['+s.ref+']':s.t).join(''):b.text).join('\n\n')+(model.notes.length?'\n\n'+model.notes.map(n=>n.n+' '+n.text).join('\n'):'');}
function render(el,d){
 const model=build(d);
 if(!el||typeof document==='undefined'||!document.createElement||!el.appendChild){if(el)el.textContent=plain(model);return model;}
 el.textContent='';el.classList?.add('dg-sheet');
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 for(const b of model.blocks){
  if(b.type==='p'){const p=make('p','dg-p');for(const s of b.segs){if(s.ref)p.appendChild(make('sup','dg-ref',s.ref));else if(s.strike)p.appendChild(make('s','dg-strike',s.t));else p.appendChild(document.createTextNode(s.t));}el.appendChild(p);}
  else{const pre=make('pre','dg-block dg-'+b.kind+(b.cls?' dg-'+b.cls:''),b.text);pre.setAttribute?.('aria-hidden','true');el.appendChild(pre);}
 }
 if(model.notes.length){const box=make('div','dg-notes');for(const n of model.notes){const p=make('p','dg-note');p.appendChild(make('sup',null,n.n));p.appendChild(document.createTextNode(' '+n.text));box.appendChild(p);}el.appendChild(box);}
 return model;
}
// Rows for the sheet lying on the floor: null draws a plain text bar, a string draws glyphs.
function textureRows(id,count=12){const L=levelOf(id),r=rng(hash('nova-doc-tex:'+id)),n=Math.round(count*L*.8);const rows=Array(count).fill(null);for(const i of shuffled(r,[...Array(count).keys()]).slice(0,n))rows[i]=glyphWord(r,8+Math.floor(r()*10));return rows;}
window.NovaDocumentGlyphs={levelOf,orderKey,build,render,plain,textureRows,REAL,FAKE,tools:{hash,rng,pick,corruptText,glyphWord,tape,xrow,glyphRows,neural,corridor}};
})();
