// Athens' real public transport network, for the trip planner. Station positions and stop order come from
// OpenStreetMap (© OpenStreetMap contributors, ODbL), read November 2026. Lines, airport buses, fares and service
// hours follow OASA (https://www.oasa.gr/en/oasa-network/) and STASY (https://www.stasy.gr/en/timetables/line-3/).
// Frequencies are typical daytime values and ride times are estimated from the distance between stations: Doko is
// a prototype and has no OASA timetable feed.
//
// The current simulator shares the downtown rail stations and line IDs below. Keep the old line aliases so a
// rider build still interprets events correctly when it connects to an older deployed provider.
import type { NetLine, NetStation, NetTransfer, Route, Topology } from './planner'

export type ServiceHours = {
  first?: string
  last?: string
  // Lines 2 and 3 run later on Friday and Saturday nights.
  late_fri_sat?: string
  // OASA runs Metro 2 and 3, Tram T6 and T7 and 11 bus lines through the night on Saturdays.
  sat_24h?: boolean
  all_day?: boolean
}

export type AthensStation = NetStation & { name_el: string; access_s: number }

export type AthensLine = NetLine & {
  name_el: string
  // Terminals in words, for example 'Piraeus – Kifissia'.
  route: string
  // Typical time between departures, and ride time between each pair of neighbouring stations.
  headway_s: number
  segment_s: number[]
  // The simulator line whose vehicles stand in for this line's trains.
  sim_line?: string
  // Airport express buses take only their own ticket.
  airport_express?: boolean
  hours: ServiceHours
}

const stations: AthensStation[] = [
  {"id":"piraeus","name":"Piraeus","name_el":"Πειραιάς","mode":"metro","lat":37.94802,"lon":23.64325,"lines":["M1","M3","M3A","A1","A4","X96"],"access_s":150},
  {"id":"faliro","name":"Faliro","name_el":"Φάληρο","mode":"metro","lat":37.94503,"lon":23.66529,"lines":["M1"],"access_s":90},
  {"id":"moschato","name":"Moschato","name_el":"Μοσχάτο","mode":"metro","lat":37.95527,"lon":23.68049,"lines":["M1"],"access_s":90},
  {"id":"kallithea","name":"Kallithea","name_el":"Καλλιθέα","mode":"metro","lat":37.96054,"lon":23.69741,"lines":["M1"],"access_s":90},
  {"id":"tavros-eleftherios-venizelos","name":"Tavros-Eleftherios Venizelos","name_el":"Ταύρος-Ελευθέριος Βενιζέλος","mode":"metro","lat":37.96251,"lon":23.70371,"lines":["M1"],"access_s":90},
  {"id":"petralona","name":"Petralona","name_el":"Πετράλωνα","mode":"metro","lat":37.96896,"lon":23.70941,"lines":["M1"],"access_s":90},
  {"id":"thiseio","name":"Thiseio","name_el":"Θησείο","mode":"metro","lat":37.97669,"lon":23.72054,"lines":["M1"],"access_s":90},
  {"id":"monastiraki","name":"Monastiraki","name_el":"Μοναστηράκι","mode":"metro","lat":37.97634,"lon":23.72583,"lines":["M1","M3","M3A"],"access_s":150},
  {"id":"OMO","name":"Omonia","name_el":"Ομόνοια","mode":"metro","lat":37.9845,"lon":23.72818,"lines":["M1","M2"],"access_s":150},
  {"id":"victoria","name":"Victoria","name_el":"Βικτώρια","mode":"metro","lat":37.99349,"lon":23.7304,"lines":["M1"],"access_s":90},
  {"id":"attiki","name":"Attiki","name_el":"Αττική","mode":"metro","lat":37.99953,"lon":23.72285,"lines":["M1","M2"],"access_s":150},
  {"id":"agios-nikolaos","name":"Agios Nikolaos","name_el":"Άγιος Νικόλαος","mode":"metro","lat":38.00699,"lon":23.72773,"lines":["M1"],"access_s":90},
  {"id":"kato-patisia","name":"Kato Patisia","name_el":"Κάτω Πατήσια","mode":"metro","lat":38.01192,"lon":23.72866,"lines":["M1"],"access_s":90},
  {"id":"agios-eleftherios","name":"Agios Eleftherios","name_el":"Άγιος Ελευθέριος","mode":"metro","lat":38.02034,"lon":23.73194,"lines":["M1"],"access_s":90},
  {"id":"ano-patisia","name":"Ano Patisia","name_el":"Άνω Πατήσια","mode":"metro","lat":38.02414,"lon":23.73652,"lines":["M1"],"access_s":90},
  {"id":"perissos","name":"Perissos","name_el":"Περισσός","mode":"metro","lat":38.0332,"lon":23.74507,"lines":["M1"],"access_s":90},
  {"id":"pefkakia","name":"Pefkakia","name_el":"Πευκάκια","mode":"metro","lat":38.03741,"lon":23.75051,"lines":["M1"],"access_s":90},
  {"id":"nea-ionia","name":"Nea Ionia","name_el":"Νέα Ιωνία","mode":"metro","lat":38.04162,"lon":23.75541,"lines":["M1"],"access_s":90},
  {"id":"irakleio","name":"Irakleio","name_el":"Ηράκλειο","mode":"metro","lat":38.04601,"lon":23.76656,"lines":["M1"],"access_s":90},
  {"id":"eirini","name":"Eirini","name_el":"Ειρήνη","mode":"metro","lat":38.04299,"lon":23.78379,"lines":["M1"],"access_s":90},
  {"id":"neratziotissa","name":"Neratziotissa","name_el":"Νεραντζιώτισσα","mode":"metro","lat":38.04553,"lon":23.79342,"lines":["M1","A1","A2"],"access_s":150},
  {"id":"marousi","name":"Marousi","name_el":"Μαρούσι","mode":"metro","lat":38.05653,"lon":23.80551,"lines":["M1"],"access_s":90},
  {"id":"kat","name":"KAT","name_el":"ΚΑΤ","mode":"metro","lat":38.06636,"lon":23.80424,"lines":["M1"],"access_s":90},
  {"id":"kifissia","name":"Kifissia","name_el":"Κηφισιά","mode":"metro","lat":38.0734,"lon":23.80822,"lines":["M1"],"access_s":90},
  {"id":"anthoupoli","name":"Anthoupoli","name_el":"Ανθούπολη","mode":"metro","lat":38.01715,"lon":23.69092,"lines":["M2"],"access_s":90},
  {"id":"peristeri","name":"Peristeri","name_el":"Περιστέρι","mode":"metro","lat":38.0129,"lon":23.69579,"lines":["M2"],"access_s":90},
  {"id":"agios-antonios","name":"Agios Antonios","name_el":"Άγιος Αντώνιος","mode":"metro","lat":38.00611,"lon":23.69974,"lines":["M2"],"access_s":90},
  {"id":"sepolia","name":"Sepolia","name_el":"Σεπόλια","mode":"metro","lat":38.00263,"lon":23.71404,"lines":["M2"],"access_s":90},
  {"id":"LAR","name":"Larissa Station","name_el":"Σταθμός Λαρίσης","mode":"metro","lat":37.99228,"lon":23.72074,"lines":["M2","A1","A4"],"access_s":150},
  {"id":"metaxourgeio","name":"Metaxourgeio","name_el":"Μεταξουργείο","mode":"metro","lat":37.98586,"lon":23.7214,"lines":["M2"],"access_s":90},
  {"id":"PAN","name":"Panepistimio","name_el":"Πανεπιστήμιο","mode":"metro","lat":37.98036,"lon":23.73304,"lines":["M2"],"access_s":90},
  {"id":"SYN","name":"Syntagma","name_el":"Σύνταγμα","mode":"metro","lat":37.9755,"lon":23.73569,"lines":["M2","M3","M3A","T6"],"access_s":150},
  {"id":"akropoli","name":"Akropoli","name_el":"Ακρόπολη","mode":"metro","lat":37.96885,"lon":23.72959,"lines":["M2"],"access_s":90},
  {"id":"syngrou-fix","name":"Syngrou-Fix","name_el":"Συγγρού-Φιξ","mode":"metro","lat":37.96461,"lon":23.72683,"lines":["M2"],"access_s":90},
  {"id":"neos-kosmos","name":"Neos Kosmos","name_el":"Νέος Κόσμος","mode":"metro","lat":37.95769,"lon":23.72838,"lines":["M2","T6"],"access_s":150},
  {"id":"agios-ioannis","name":"Agios Ioannis","name_el":"Άγιος Ιωάννης","mode":"metro","lat":37.95644,"lon":23.73469,"lines":["M2"],"access_s":90},
  {"id":"dafni","name":"Dafni","name_el":"Δάφνη","mode":"metro","lat":37.94956,"lon":23.73725,"lines":["M2"],"access_s":90},
  {"id":"agios-dimitrios","name":"Agios Dimitrios","name_el":"Άγιος Δημήτριος","mode":"metro","lat":37.9407,"lon":23.74054,"lines":["M2"],"access_s":90},
  {"id":"ilioupoli","name":"Ilioupoli","name_el":"Ηλιούπολη","mode":"metro","lat":37.92985,"lon":23.7448,"lines":["M2"],"access_s":90},
  {"id":"alimos","name":"Alimos","name_el":"Άλιμος","mode":"metro","lat":37.9189,"lon":23.74412,"lines":["M2"],"access_s":90},
  {"id":"argyroupoli","name":"Argyroupoli","name_el":"Αργυρούπολη","mode":"metro","lat":37.90317,"lon":23.7455,"lines":["M2"],"access_s":90},
  {"id":"elliniko","name":"Elliniko","name_el":"Ελληνικό","mode":"metro","lat":37.8926,"lon":23.74715,"lines":["M2","X97"],"access_s":90},
  {"id":"dimotiko-theatro","name":"Dimotiko Theatro","name_el":"Δημοτικό Θέατρο","mode":"metro","lat":37.94292,"lon":23.64759,"lines":["M3","M3A"],"access_s":90},
  {"id":"maniatika","name":"Maniatika","name_el":"Μανιάτικα","mode":"metro","lat":37.96006,"lon":23.63979,"lines":["M3","M3A"],"access_s":90},
  {"id":"nikaia","name":"Nikaia","name_el":"Νίκαια","mode":"metro","lat":37.96608,"lon":23.64784,"lines":["M3","M3A"],"access_s":90},
  {"id":"korydallos","name":"Korydallos","name_el":"Κορυδαλλός","mode":"metro","lat":37.97704,"lon":23.65042,"lines":["M3","M3A"],"access_s":90},
  {"id":"agia-varvara","name":"Agia Varvara","name_el":"Αγία Βαρβάρα","mode":"metro","lat":37.98996,"lon":23.65935,"lines":["M3","M3A"],"access_s":90},
  {"id":"agia-marina","name":"Agia Marina","name_el":"Αγία Μαρίνα","mode":"metro","lat":37.99681,"lon":23.66777,"lines":["M3","M3A"],"access_s":90},
  {"id":"egaleo","name":"Egaleo","name_el":"Αιγάλεω","mode":"metro","lat":37.99138,"lon":23.6818,"lines":["M3","M3A"],"access_s":90},
  {"id":"eleonas","name":"Eleonas","name_el":"Ελαιώνας","mode":"metro","lat":37.98775,"lon":23.69336,"lines":["M3","M3A"],"access_s":90},
  {"id":"kerameikos","name":"Kerameikos","name_el":"Κεραμεικός","mode":"metro","lat":37.97852,"lon":23.71153,"lines":["M3","M3A"],"access_s":90},
  {"id":"evangelismos","name":"Evangelismos","name_el":"Ευαγγελισμός","mode":"metro","lat":37.97611,"lon":23.74711,"lines":["M3","M3A"],"access_s":90},
  {"id":"megaro-mousikis","name":"Megaro Mousikis","name_el":"Μέγαρο Μουσικής","mode":"metro","lat":37.97902,"lon":23.75302,"lines":["M3","M3A"],"access_s":90},
  {"id":"ambelokipi","name":"Ambelokipi","name_el":"Αμπελόκηποι","mode":"metro","lat":37.98719,"lon":23.7577,"lines":["M3","M3A"],"access_s":90},
  {"id":"panormou","name":"Panormou","name_el":"Πανόρμου","mode":"metro","lat":37.9932,"lon":23.76358,"lines":["M3","M3A"],"access_s":90},
  {"id":"katechaki","name":"Katechaki","name_el":"Κατεχάκη","mode":"metro","lat":37.99374,"lon":23.77676,"lines":["M3","M3A"],"access_s":90},
  {"id":"ethniki-amyna","name":"Ethniki Amyna","name_el":"Εθνική Άμυνα","mode":"metro","lat":37.99917,"lon":23.78449,"lines":["M3","M3A"],"access_s":90},
  {"id":"cholargos","name":"Cholargos","name_el":"Χολαργός","mode":"metro","lat":38.0049,"lon":23.79472,"lines":["M3","M3A"],"access_s":90},
  {"id":"nomismatokopio","name":"Nomismatokopio","name_el":"Νομισματοκοπείο","mode":"metro","lat":38.00909,"lon":23.80579,"lines":["M3","M3A"],"access_s":90},
  {"id":"agia-paraskevi","name":"Agia Paraskevi","name_el":"Αγία Παρασκευή","mode":"metro","lat":38.01712,"lon":23.8125,"lines":["M3","M3A"],"access_s":90},
  {"id":"chalandri","name":"Chalandri","name_el":"Χαλάνδρι","mode":"metro","lat":38.0217,"lon":23.82076,"lines":["M3","M3A"],"access_s":90},
  {"id":"doukissis-plakentias","name":"Doukissis Plakentias","name_el":"Δουκίσσης Πλακεντίας","mode":"metro","lat":38.02398,"lon":23.83256,"lines":["M3","M3A","A1","A2"],"access_s":150},
  {"id":"pallini","name":"Pallini","name_el":"Παλλήνη","mode":"metro","lat":38.00458,"lon":23.86995,"lines":["M3A","A1","A2"],"access_s":150},
  {"id":"peania-kantza","name":"Peania-Kantza","name_el":"Παιανία-Κάντζα","mode":"metro","lat":37.98494,"lon":23.87007,"lines":["M3A","A1","A2"],"access_s":150},
  {"id":"koropi","name":"Koropi","name_el":"Κορωπί","mode":"metro","lat":37.91254,"lon":23.89608,"lines":["M3A","A1","A2"],"access_s":150},
  {"id":"airport","name":"Airport","name_el":"Αεροδρόμιο","mode":"metro","lat":37.93688,"lon":23.94473,"lines":["M3A","A1","A2","X95","X96","X97","X93"],"access_s":240},
  {"id":"ZAP","name":"Zappeion","name_el":"Ζάππειο","mode":"tram","lat":37.96931,"lon":23.73642,"lines":["T6"],"access_s":30},
  {"id":"vouliagmenis","name":"Vouliagmenis","name_el":"Βουλιαγμένης","mode":"tram","lat":37.96672,"lon":23.73173,"lines":["T6"],"access_s":30},
  {"id":"fix","name":"Fix","name_el":"Φίξ","mode":"tram","lat":37.96482,"lon":23.72761,"lines":["T6"],"access_s":30},
  {"id":"kasomouli","name":"Kasomouli","name_el":"Κασομούλη","mode":"tram","lat":37.96043,"lon":23.72348,"lines":["T6"],"access_s":30},
  {"id":"baknana","name":"Baknana","name_el":"Μπακνανά","mode":"tram","lat":37.95467,"lon":23.72388,"lines":["T6"],"access_s":30},
  {"id":"aegeou","name":"Aegeou","name_el":"Αιγαίου","mode":"tram","lat":37.95015,"lon":23.7189,"lines":["T6"],"access_s":30},
  {"id":"agias-fotinis","name":"Agias Fotinis","name_el":"Αγίας Φωτεινής-Πλατεία","mode":"tram","lat":37.94674,"lon":23.71504,"lines":["T6"],"access_s":30},
  {"id":"alexander-the-great","name":"Alexander the Great","name_el":"Μεγάλου Αλεξάνδρου","mode":"tram","lat":37.9427,"lon":23.71379,"lines":["T6"],"access_s":30},
  {"id":"agia-paraskevi-tram","name":"Agia Paraskevi (tram)","name_el":"Αγία Παρασκευή (τραμ)","mode":"tram","lat":37.94021,"lon":23.71303,"lines":["T6"],"access_s":30},
  {"id":"medeas-mykalis","name":"Medeas - Mykalis","name_el":"Μηδείας - Μυκάλης","mode":"tram","lat":37.93715,"lon":23.71206,"lines":["T6"],"access_s":30},
  {"id":"evangeliki-scholi","name":"Evangeliki Scholi","name_el":"Ευαγγελική Σχολή","mode":"tram","lat":37.9333,"lon":23.71085,"lines":["T6"],"access_s":30},
  {"id":"achilleos","name":"Achilleos","name_el":"Αχιλλέως","mode":"tram","lat":37.93011,"lon":23.70987,"lines":["T6"],"access_s":30},
  {"id":"amfitheas","name":"Amfitheas","name_el":"Αμφιθέας","mode":"tram","lat":37.92814,"lon":23.70504,"lines":["T6"],"access_s":30},
  {"id":"panaghitsa","name":"Panaghitsa","name_el":"Παναγίτσα","mode":"tram","lat":37.92527,"lon":23.70187,"lines":["T6"],"access_s":30},
  {"id":"mousson","name":"Mousson","name_el":"Μουσών","mode":"tram","lat":37.922,"lon":23.69974,"lines":["T6"],"access_s":30},
  {"id":"edem","name":"Edem","name_el":"Έδεμ","mode":"tram","lat":37.91873,"lon":23.70068,"lines":["T6","T7"],"access_s":30},
  {"id":"pikrodafni","name":"Pikrodafni","name_el":"Πικροδάφνη","mode":"tram","lat":37.91593,"lon":23.70547,"lines":["T6","T7"],"access_s":30},
  {"id":"akti-poseidonos","name":"Akti Poseidonos","name_el":"Ακτή Ποσειδώνος","mode":"tram","lat":37.94491,"lon":23.64302,"lines":["T7"],"access_s":30},
  {"id":"agia-triada","name":"Agia Triada","name_el":"Αγία Τριάδα","mode":"tram","lat":37.94494,"lon":23.6452,"lines":["T7"],"access_s":30},
  {"id":"plateia-ippodameias","name":"Plateia Ippodameias","name_el":"Πλατεία Ιπποδαμείας","mode":"tram","lat":37.94747,"lon":23.64758,"lines":["T7"],"access_s":30},
  {"id":"34-syntagmatos-pezikou","name":"34 Syntagmatos Pezikou","name_el":"34ου Συντάγματος Πεζικού","mode":"tram","lat":37.94854,"lon":23.65225,"lines":["T7"],"access_s":30},
  {"id":"androutsou","name":"Androutsou","name_el":"Ανδρούτσου","mode":"tram","lat":37.94783,"lon":23.65605,"lines":["T7"],"access_s":30},
  {"id":"omiridou-skylitsi","name":"Omiridou Skylitsi","name_el":"Ομηρίδου Σκυλίτση","mode":"tram","lat":37.94504,"lon":23.66092,"lines":["T7"],"access_s":30},
  {"id":"peace-and-friendship-stadium","name":"Peace and Friendship Stadium","name_el":"Στάδιο Ειρήνης και Φιλίας","mode":"tram","lat":37.94386,"lon":23.66381,"lines":["T7"],"access_s":30},
  {"id":"FAL","name":"Neo Faliro","name_el":"Νέο Φάληρο","mode":"tram","lat":37.94457,"lon":23.66855,"lines":["T7"],"access_s":30},
  {"id":"moschato-tram","name":"Moschato (tram)","name_el":"Μοσχάτο (τραμ)","mode":"tram","lat":37.94426,"lon":23.67796,"lines":["T7"],"access_s":30},
  {"id":"kallithea-tram","name":"Kallithea (tram)","name_el":"Καλλιθέα (τραμ)","mode":"tram","lat":37.94271,"lon":23.68402,"lines":["T7"],"access_s":30},
  {"id":"tzitzifies","name":"Tzitzifies","name_el":"Τζιτζιφιές","mode":"tram","lat":37.94071,"lon":23.68802,"lines":["T7"],"access_s":30},
  {"id":"delta-falirou","name":"Delta Falirou","name_el":"Δέλτα Φαλήρου","mode":"tram","lat":37.93741,"lon":23.69229,"lines":["T7"],"access_s":30},
  {"id":"aghia-skepi","name":"Aghia Skepi","name_el":"Αγία Σκέπη","mode":"tram","lat":37.93402,"lon":23.69393,"lines":["T7"],"access_s":30},
  {"id":"trocadero","name":"Trocadero","name_el":"Τροκαντερό","mode":"tram","lat":37.93139,"lon":23.68723,"lines":["T7"],"access_s":30},
  {"id":"parko-flisvou","name":"Parko Flisvou","name_el":"Πάρκο Φλοίσβου","mode":"tram","lat":37.92785,"lon":23.68844,"lines":["T7"],"access_s":30},
  {"id":"flisvos","name":"Flisvos","name_el":"Φλοίσβος","mode":"tram","lat":37.92356,"lon":23.69271,"lines":["T7"],"access_s":30},
  {"id":"batis","name":"Batis","name_el":"Μπάτης","mode":"tram","lat":37.92153,"lon":23.69642,"lines":["T7"],"access_s":30},
  {"id":"marina-alimou","name":"Marina Alimou","name_el":"Μαρίνα Αλίμου","mode":"tram","lat":37.91299,"lon":23.70872,"lines":["T7"],"access_s":30},
  {"id":"kalamaki","name":"Kalamaki","name_el":"Καλαμάκι","mode":"tram","lat":37.90968,"lon":23.71286,"lines":["T7"],"access_s":30},
  {"id":"zefyros","name":"Zefyros","name_el":"Ζέφυρος","mode":"tram","lat":37.90638,"lon":23.71702,"lines":["T7"],"access_s":30},
  {"id":"loutra-alimou","name":"Loutra Alimou","name_el":"Λουτρά Αλίμου","mode":"tram","lat":37.90223,"lon":23.71953,"lines":["T7"],"access_s":30},
  {"id":"elliniko-tram","name":"Elliniko (tram)","name_el":"Ελληνικό (τραμ)","mode":"tram","lat":37.89759,"lon":23.72017,"lines":["T7"],"access_s":30},
  {"id":"1st-aghiou-kosma","name":"1st Aghiou Kosma","name_el":"1η Αγίου Κοσμά","mode":"tram","lat":37.8943,"lon":23.72117,"lines":["T7"],"access_s":30},
  {"id":"2nd-aghiou-kosma","name":"2nd Aghiou Kosma","name_el":"2η Αγίου Κοσμά","mode":"tram","lat":37.89078,"lon":23.7232,"lines":["T7"],"access_s":30},
  {"id":"aghios-alexandros","name":"Aghios Alexandros","name_el":"Άγιος Αλέξανδρος","mode":"tram","lat":37.88505,"lon":23.72693,"lines":["T7"],"access_s":30},
  {"id":"ellinon-olymbionikon","name":"Ellinon Olymbionikon","name_el":"Ελλήνων Ολυμπιονικών","mode":"tram","lat":37.88116,"lon":23.72946,"lines":["T7"],"access_s":30},
  {"id":"kentro-istioploias","name":"Kentro Istioploias","name_el":"Κέντρο Ιστιοπλοΐας","mode":"tram","lat":37.87588,"lon":23.73186,"lines":["T7"],"access_s":30},
  {"id":"platia-vergoti","name":"Platia Vergoti","name_el":"Πλατεία Βεργωτή","mode":"tram","lat":37.87147,"lon":23.73519,"lines":["T7"],"access_s":30},
  {"id":"paralia-glyfadas","name":"Paralia Glyfadas","name_el":"Παραλία Γλυφάδας","mode":"tram","lat":37.86773,"lon":23.73838,"lines":["T7"],"access_s":30},
  {"id":"paleo-demarhio","name":"Paleo Demarhio","name_el":"Παλαιό Δημαρχείο","mode":"tram","lat":37.86466,"lon":23.74319,"lines":["T7"],"access_s":30},
  {"id":"platia-vaso-katraki","name":"Platia Vaso Katraki","name_el":"Πλατεία Βάσω Κατράκη","mode":"tram","lat":37.86347,"lon":23.74751,"lines":["T7"],"access_s":30},
  {"id":"agheiou-metaxa","name":"Agheiou Metaxa","name_el":"Άγγελου Μεταξά","mode":"tram","lat":37.86271,"lon":23.7514,"lines":["T7"],"access_s":30},
  {"id":"platia-esperidon","name":"Platia Esperidon","name_el":"Πλατεία Εσπερίδων","mode":"tram","lat":37.86015,"lon":23.7542,"lines":["T7"],"access_s":30},
  {"id":"kolymvitirio","name":"Kolymvitirio","name_el":"Κολυμβητήριο","mode":"tram","lat":37.85609,"lon":23.75424,"lines":["T7"],"access_s":30},
  {"id":"asklipiio-voulas","name":"Asklipiio Voulas","name_el":"Ασκληπιείο Βούλας","mode":"tram","lat":37.84966,"lon":23.75259,"lines":["T7"],"access_s":30},
  {"id":"lefka","name":"Lefka","name_el":"Λεύκα","mode":"suburban","lat":37.95558,"lon":23.65412,"lines":["A1","A4"],"access_s":90},
  {"id":"rentis","name":"Rentis","name_el":"Ρέντης","mode":"suburban","lat":37.96226,"lon":23.66831,"lines":["A1","A4"],"access_s":90},
  {"id":"tavros","name":"Tavros","name_el":"Ταύρος","mode":"suburban","lat":37.96894,"lon":23.69422,"lines":["A1","A4"],"access_s":90},
  {"id":"rouf","name":"Rouf","name_el":"Ρουφ","mode":"suburban","lat":37.9736,"lon":23.70401,"lines":["A1","A4"],"access_s":90},
  {"id":"agioi-anargyroi","name":"Agioi Anargyroi","name_el":"Άγιοι Ανάργυροι","mode":"suburban","lat":38.02246,"lon":23.71865,"lines":["A1","A4"],"access_s":90},
  {"id":"pyrgos-vasilissis","name":"Pyrgos Vasilissis","name_el":"Πύργος Βασιλίσσης","mode":"suburban","lat":38.04004,"lon":23.72768,"lines":["A1","A4"],"access_s":90},
  {"id":"kato-acharnai","name":"Kato Acharnai","name_el":"Κάτω Αχαρναί","mode":"suburban","lat":38.05473,"lon":23.73281,"lines":["A1","A4"],"access_s":90},
  {"id":"zefyri","name":"Zefyri","name_el":"Ζεφύρι","mode":"suburban","lat":38.06996,"lon":23.71634,"lines":["A4"],"access_s":90},
  {"id":"ANL","name":"Ano Liosia","name_el":"Άνω Λιόσια","mode":"suburban","lat":38.0708,"lon":23.71001,"lines":["A2","A4"],"access_s":90},
  {"id":"aspropyrgos","name":"Aspropyrgos","name_el":"Ασπρόπυργος","mode":"suburban","lat":38.08104,"lon":23.60426,"lines":["A4"],"access_s":90},
  {"id":"magoula","name":"Magoula","name_el":"Μαγούλα","mode":"suburban","lat":38.07308,"lon":23.52917,"lines":["A4"],"access_s":90},
  {"id":"metamorfosi","name":"Metamorfosi","name_el":"Μεταμόρφωση","mode":"suburban","lat":38.06007,"lon":23.75621,"lines":["A1","A2"],"access_s":90},
  {"id":"irakleio-train","name":"Irakleio (train)","name_el":"Ηράκλειο (Προαστιακός)","mode":"suburban","lat":38.05678,"lon":23.77209,"lines":["A1","A2"],"access_s":90},
  {"id":"kifisias","name":"Kifisias","name_el":"Κηφισίας","mode":"suburban","lat":38.04192,"lon":23.80407,"lines":["A1","A2"],"access_s":90},
  {"id":"pentelis","name":"Pentelis","name_el":"Πεντέλης","mode":"suburban","lat":38.03288,"lon":23.82258,"lines":["A1","A2"],"access_s":90},
  {"id":"ska-acharnon","name":"SKA Acharnon","name_el":"Σιδηροδρομικό Κέντρο Αχαρνών","mode":"suburban","lat":38.06564,"lon":23.73765,"lines":["A2"],"access_s":90},
  {"id":"VOU","name":"Syntagma (Vasilissis Amalias)","name_el":"Σύνταγμα (Βασιλίσσης Αμαλίας)","mode":"bus","lat":37.9756,"lon":23.7366,"lines":["X95"],"access_s":15},
  {"id":"kifissos-bus-terminal","name":"Kifissos Bus Terminal","name_el":"ΚΤΕΛ Κηφισού","mode":"bus","lat":38.0013,"lon":23.7105,"lines":["X93"],"access_s":15},
]

const lines: Omit<AthensLine, 'vehicles' | 'travel_s' | 'dwell_s'>[] = [
  {"id":"M1","mode":"metro","name":"Metro Line 1","name_el":"Γραμμή 1","route":"Piraeus – Kifissia","color":"#00A651","stations":["piraeus","faliro","moschato","kallithea","tavros-eleftherios-venizelos","petralona","thiseio","monastiraki","OMO","victoria","attiki","agios-nikolaos","kato-patisia","agios-eleftherios","ano-patisia","perissos","pefkakia","nea-ionia","irakleio","eirini","neratziotissa","marousi","kat","kifissia"],"headway_s":480,"hours":{"first":"05:30","last":"00:30"},"segment_s":[203,185,171,83,107,145,71,112,120,113,113,79,117,82,141,89,86,127,167,109,173,127,106]},
  {"id":"M2","mode":"metro","name":"Metro Line 2","name_el":"Γραμμή 2","route":"Anthoupoli – Elliniko","color":"#E2231A","stations":["anthoupoli","peristeri","agios-antonios","sepolia","attiki","LAR","metaxourgeio","OMO","PAN","SYN","akropoli","syngrou-fix","neos-kosmos","agios-ioannis","dafni","agios-dimitrios","ilioupoli","alimos","argyroupoli","elliniko"],"headway_s":300,"sim_line":"M1","hours":{"first":"05:30","last":"00:30","late_fri_sat":"02:00","sat_24h":true},"segment_s":[82,98,138,99,98,89,80,82,78,105,74,94,77,95,114,134,130,174,127]},
  {"id":"M3","mode":"metro","name":"Metro Line 3","name_el":"Γραμμή 3","route":"Dimotiko Theatro – Doukissis Plakentias","color":"#0072BC","stations":["dimotiko-theatro","piraeus","maniatika","nikaia","korydallos","agia-varvara","agia-marina","egaleo","eleonas","kerameikos","monastiraki","SYN","evangelismos","megaro-mousikis","ambelokipi","panormou","katechaki","ethniki-amyna","cholargos","nomismatokopio","agia-paraskevi","chalandri","doukissis-plakentias"],"headway_s":300,"hours":{"first":"05:30","last":"00:30","late_fri_sat":"02:00","sat_24h":true},"segment_s":[86,143,110,132,164,117,143,120,186,135,101,112,80,112,99,125,105,120,118,118,103,117]},
  {"id":"M3A","mode":"metro","name":"Metro Line 3 to the Airport","name_el":"Γραμμή 3 προς Αεροδρόμιο","route":"Dimotiko Theatro – Airport","color":"#0072BC","stations":["dimotiko-theatro","piraeus","maniatika","nikaia","korydallos","agia-varvara","agia-marina","egaleo","eleonas","kerameikos","monastiraki","SYN","evangelismos","megaro-mousikis","ambelokipi","panormou","katechaki","ethniki-amyna","cholargos","nomismatokopio","agia-paraskevi","chalandri","doukissis-plakentias","pallini","peania-kantza","koropi","airport"],"headway_s":2160,"hours":{"first":"05:30","last":"00:36"},"segment_s":[86,143,110,132,164,117,143,120,186,135,101,112,80,112,99,125,105,120,118,118,103,117,231,209,460,289]},
  {"id":"T6","mode":"tram","name":"Tram T6","name_el":"Τραμ Τ6","route":"Syntagma – Pikrodafni","color":"#6BAA1F","stations":["SYN","ZAP","vouliagmenis","fix","kasomouli","neos-kosmos","baknana","aegeou","agias-fotinis","alexander-the-great","agia-paraskevi-tram","medeas-mykalis","evangeliki-scholi","achilleos","amfitheas","panaghitsa","mousson","edem","pikrodafni"],"headway_s":600,"sim_line":"T1","hours":{"first":"05:30","last":"01:00","sat_24h":true},"segment_s":[142,109,94,128,113,112,138,110,102,70,82,98,85,104,95,92,86,113]},
  {"id":"T7","mode":"tram","name":"Tram T7","name_el":"Τραμ Τ7","route":"Akti Poseidonos – Asklipiio Voulas","color":"#4E8A1A","stations":["akti-poseidonos","agia-triada","plateia-ippodameias","34-syntagmatos-pezikou","androutsou","omiridou-skylitsi","peace-and-friendship-stadium","FAL","moschato-tram","kallithea-tram","tzitzifies","delta-falirou","aghia-skepi","trocadero","parko-flisvou","flisvos","batis","edem","pikrodafni","marina-alimou","kalamaki","zefyros","loutra-alimou","elliniko-tram","1st-aghiou-kosma","2nd-aghiou-kosma","aghios-alexandros","ellinon-olymbionikon","kentro-istioploias","platia-vergoti","paralia-glyfadas","paleo-demarhio","platia-vaso-katraki","agheiou-metaxa","platia-esperidon","kolymvitirio","asklipiio-voulas"],"headway_s":600,"hours":{"first":"05:30","last":"01:00","sat_24h":true},"segment_s":[54,82,95,81,113,70,95,166,119,93,113,91,136,92,127,90,106,113,97,111,112,110,112,87,96,147,106,130,121,109,116,91,82,87,100,149]},
  {"id":"A1","mode":"suburban","name":"Suburban A1","name_el":"Προαστιακός Α1","route":"Piraeus – Airport","color":"#F2A900","stations":["piraeus","lefka","rentis","tavros","rouf","LAR","agioi-anargyroi","pyrgos-vasilissis","kato-acharnai","metamorfosi","irakleio-train","neratziotissa","kifisias","pentelis","doukissis-plakentias","pallini","peania-kantza","koropi","airport"],"headway_s":3600,"hours":{"first":"05:00","last":"23:30"},"segment_s":[118,128,182,103,191,166,166,142,168,128,174,103,155,121,186,171,346,227]},
  {"id":"A2","mode":"suburban","name":"Suburban A2","name_el":"Προαστιακός Α2","route":"Ano Liosia – Airport","color":"#F2A900","stations":["ANL","ska-acharnon","metamorfosi","irakleio-train","neratziotissa","kifisias","pentelis","doukissis-plakentias","pallini","peania-kantza","koropi","airport"],"headway_s":3600,"hours":{"first":"05:00","last":"23:30"},"segment_s":[188,145,128,174,103,155,121,186,171,346,227]},
  {"id":"A4","mode":"suburban","name":"Suburban A4","name_el":"Προαστιακός Α4","route":"Piraeus – Ano Liosia – Magoula (towards Kiato)","color":"#F2A900","stations":["piraeus","lefka","rentis","tavros","rouf","LAR","agioi-anargyroi","pyrgos-vasilissis","kato-acharnai","zefyri","ANL","aspropyrgos","magoula"],"headway_s":3600,"sim_line":"P1","hours":{"first":"05:00","last":"23:30"},"segment_s":[118,128,182,103,191,166,166,142,173,77,380,283]},
  {"id":"X95","mode":"bus","name":"Airport bus X95","name_el":"Λεωφορείο X95","route":"Syntagma – Airport","color":"#E8821E","stations":["VOU","airport"],"headway_s":900,"airport_express":true,"hours":{"all_day":true},"segment_s":[3600]},
  {"id":"X96","mode":"bus","name":"Airport bus X96","name_el":"Λεωφορείο X96","route":"Piraeus – Airport","color":"#E8821E","stations":["piraeus","airport"],"headway_s":1200,"airport_express":true,"hours":{"all_day":true},"segment_s":[5400]},
  {"id":"X97","mode":"bus","name":"Airport bus X97","name_el":"Λεωφορείο X97","route":"Elliniko – Airport","color":"#E8821E","stations":["elliniko","airport"],"headway_s":1800,"airport_express":true,"hours":{"all_day":true},"segment_s":[2700]},
  {"id":"X93","mode":"bus","name":"Airport bus X93","name_el":"Λεωφορείο X93","route":"Kifissos Bus Terminal – Airport","color":"#E8821E","stations":["kifissos-bus-terminal","airport"],"headway_s":1800,"airport_express":true,"hours":{"all_day":true},"segment_s":[3900]},
]

const transfers: NetTransfer[] = [
  {"from":"piraeus","to":"akti-poseidonos","walk_s":435,"step_free":true},
  {"from":"piraeus","to":"agia-triada","walk_s":475,"step_free":true},
  {"from":"piraeus","to":"plateia-ippodameias","walk_s":477,"step_free":true},
  {"from":"faliro","to":"omiridou-skylitsi","walk_s":475,"step_free":true},
  {"from":"faliro","to":"peace-and-friendship-stadium","walk_s":259,"step_free":true},
  {"from":"faliro","to":"FAL","walk_s":375,"step_free":true},
  {"from":"sepolia","to":"kifissos-bus-terminal","walk_s":432,"step_free":true},
  {"from":"SYN","to":"VOU","walk_s":147,"step_free":true},
  {"from":"akropoli","to":"vouliagmenis","walk_s":387,"step_free":true},
  {"from":"syngrou-fix","to":"fix","walk_s":138,"step_free":true},
  {"from":"dimotiko-theatro","to":"agia-triada","walk_s":393,"step_free":true},
  {"from":"mousson","to":"batis","walk_s":381,"step_free":true},
]

export const networkSources = {
  en: 'Station and route data © OpenStreetMap contributors (ODbL). Fares and service information from OASA and STASY.',
  el: 'Δεδομένα σταθμών και διαδρομών © συντελεστές OpenStreetMap (ODbL). Κόμιστρα και πληροφορίες λειτουργίας από ΟΑΣΑ και ΣΤΑΣΥ.',
}

export function isAthensLine(line: NetLine | undefined): line is AthensLine {
  return !!line && 'segment_s' in line
}

// Athens' network with the Doko server's live parts: station names, lifts and the vehicles that stand in for
// real trains. Works without the server too (no lifts, no vehicles).
export function athensTopology(server?: Partial<Topology> | null): Topology {
  const serverStations = new Map((server?.stations ?? []).map(station => [station.id, station]))
  const serverLines = new Map((server?.lines ?? []).map(line => [line.id, line]))
  const localBus = serverLines.get('040')
  const own = stations.map(station => {
    const sim = serverStations.get(station.id)
    if (!sim) return station
    // The simulator calls the X95 terminus Vouli. Use the name riders see for that stop.
    return {
      ...station, live: true,
      name: station.id === 'VOU' ? station.name : sim.name,
      name_el: (station.id === 'VOU' ? station.name_el : sim.name_el) ?? station.name_el,
    }
  })
  const known = new Set(own.map(station => station.id))
  const extra = [...serverStations.values()].filter(station => !known.has(station.id)).map(station => ({
    ...station, lines: localBus?.stations.includes(station.id) ? [localBus.id] : [], live: true,
  }))
  const ownLines: AthensLine[] = lines.map(line => {
    const matchingId = serverLines.get(line.id)
    const sim = matchingId && matchingId.stations.filter(id => line.stations.includes(id)).length >= 2
      ? matchingId : line.sim_line ? serverLines.get(line.sim_line) : undefined
    const travel = line.segment_s.reduce((sum, seconds) => sum + seconds, 0) / line.segment_s.length
    return { ...line, sim_line: sim?.id, travel_s: Math.round(travel), dwell_s: 0, vehicles: sim?.vehicles ?? [] }
  })
  // Keep the lifts a walk between stations needs, where the simulator knows them.
  const sameEndpoints = (a: NetTransfer, b: NetTransfer) =>
    (a.from === b.from && a.to === b.to) || (a.from === b.to && a.to === b.from)
  const ownTransfers = transfers.map(transfer => {
    const sim = server?.transfers?.find(item => sameEndpoints(item, transfer))
    return sim?.requires_equipment?.length ? { ...transfer, requires_equipment: sim.requires_equipment } : transfer
  })
  for (const transfer of server?.transfers ?? []) {
    if (localBus?.stations.some(id => id === transfer.from || id === transfer.to)
      && !ownTransfers.some(item => sameEndpoints(item, transfer))) ownTransfers.push(transfer)
  }
  return { stations: [...own, ...extra], lines: localBus ? [...ownLines, localBus] : ownLines,
    transfers: ownTransfers, equipment: server?.equipment ?? [] }
}

// Ride time between two stations of a line, in seconds.
export function rideSeconds(line: AthensLine, from: string, to: string) {
  const a = line.stations.indexOf(from)
  const b = line.stations.indexOf(to)
  if (a < 0 || b < 0) return null
  return line.segment_s.slice(Math.min(a, b), Math.max(a, b)).reduce((sum, seconds) => sum + seconds, 0)
}

// The terminal a rider heads towards, for 'towards Kifissia'. Stations, platforms and trains show it.
export function towards(line: NetLine, from: string, to: string) {
  const a = line.stations.indexOf(from)
  const b = line.stations.indexOf(to)
  if (a < 0 || b < 0 || a === b) return null
  return b > a ? line.stations[line.stations.length - 1] : line.stations[0]
}

const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

const athensClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Athens', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

// Hours past midnight belong to the previous evening, in Athens time wherever the rider is.
export function runsAt(line: AthensLine, when: Date) {
  const hours = line.hours
  if (hours.all_day || !hours.first || !hours.last) return true
  const parts = athensClock.formatToParts(when)
  const day = parts.find(part => part.type === 'weekday')?.value
  const now = Number(parts.find(part => part.type === 'hour')?.value) * 60
    + Number(parts.find(part => part.type === 'minute')?.value)
  const first = minutesOf(hours.first)
  // Saturday from the first train, through the night, into Sunday morning.
  if (hours.sat_24h && (day === 'Sat' && now >= first || day === 'Sun' && now < first)) return true
  // The night before: Friday or Saturday night for the late service, otherwise the usual last train.
  const lateNight = (day === 'Sat' || day === 'Sun') && hours.late_fri_sat
  const last = minutesOf(lateNight ? hours.late_fri_sat! : hours.last)
  if (last < first) return now >= first || now < last
  return now >= first && now < last
}

export function hoursText(line: AthensLine, lang: 'en' | 'el' = 'en') {
  const hours = line.hours
  if (hours.all_day || !hours.first || !hours.last) return lang === 'el' ? 'όλο το 24ωρο' : '24 hours a day'
  let text = `${hours.first}–${hours.last}`
  if (hours.late_fri_sat) text += lang === 'el' ? `, Παρασκευή και Σάββατο ως ${hours.late_fri_sat}` : `, until ${hours.late_fri_sat} on Friday and Saturday nights`
  if (hours.sat_24h) text += lang === 'el' ? ', όλη τη νύχτα το Σάββατο' : ', all night on Saturdays'
  return text
}

// OASA fares, November 2026 (https://www.oasa.gr/en/tickets/prices-of-products/). Prices in euro.
export const prices = {
  single: { full: 1.2, reduced: 0.5 },
  airportRail: { full: 9, reduced: 4.5 },
  airportRailEast: { full: 5.5, reduced: 2.7 },
  airportBus: { full: 5.5, reduced: 2.7 },
}
// The cheaper airport rail ticket covers trips between the airport and these stations only.
const airportEast = new Set(['pallini', 'peania-kantza', 'koropi'])
const airport = 'airport'

export type FarePart = { ticket: keyof typeof prices; en: string; el: string; full: number; reduced: number }
export type Fare = { parts: FarePart[]; full: number; reduced: number; note?: { en: string; el: string } }

const tickets: Record<keyof typeof prices, { en: string; el: string }> = {
  single: { en: '90-minute ticket', el: 'Εισιτήριο 90 λεπτών' },
  airportRail: { en: 'Airport metro/train ticket', el: 'Εισιτήριο μετρό/Προαστιακού αεροδρομίου' },
  airportRailEast: { en: 'Airport ticket for Pallini, Kantza or Koropi', el: 'Εισιτήριο αεροδρομίου για Παλλήνη, Κάντζα ή Κορωπί' },
  airportBus: { en: 'Airport bus ticket', el: 'Εισιτήριο λεωφορείου αεροδρομίου' },
}

// What the rider pays for a route. One 90-minute ticket covers bus, trolley, tram, metro and train in the city
// zone; rail to or from the airport needs the airport ticket instead (it covers the rest of the trip too), and
// each airport express bus needs its own ticket. Contactless bank cards pay the full fares.
export function routeFare(route: Route, line: (id: string) => NetLine | undefined): Fare | null {
  const kinds: (keyof typeof prices)[] = []
  let fareIndex = -1
  let validUntil = -Infinity
  let validations = 0
  let elapsed = 0
  for (const leg of route.legs) {
    if (leg.kind === 'ride') {
      const ride = line(leg.line)
      elapsed += (leg.access ?? 0) + leg.wait
      if (isAthensLine(ride) && ride.airport_express) kinds.push('airportBus')
      else {
        if (elapsed > validUntil) {
          fareIndex = kinds.push('single') - 1
          validUntil = elapsed + 90 * 60
          validations++
        }
        if (leg.from === airport || leg.to === airport) {
          const other = leg.from === airport ? leg.to : leg.from
          if (kinds[fareIndex] !== 'airportRail') kinds[fareIndex] = airportEast.has(other) ? 'airportRailEast' : 'airportRail'
        }
      }
      elapsed += leg.seconds
    } else elapsed += leg.seconds
  }
  if (!kinds.length) return null
  const parts = kinds.map(ticket => ({ ticket, ...tickets[ticket], ...prices[ticket] }))
  const round = (value: number) => Math.round(value * 100) / 100
  const fare: Fare = {
    parts, full: round(parts.reduce((sum, part) => sum + part.full, 0)), reduced: round(parts.reduce((sum, part) => sum + part.reduced, 0)),
  }
  // A ticket is checked at the last boarding: it must still be within 90 minutes of the first validation.
  if (validations > 1) {
    fare.note = {
      en: 'Validate another ticket when you board after the 90-minute validity period has expired.',
      el: 'Επικύρωσε νέο εισιτήριο αν επιβιβαστείς μετά τη λήξη της ισχύος των 90 λεπτών.',
    }
  }
  return fare
}

export function euro(value: number) {
  return '€' + value.toFixed(2)
}
