// The help page: how to use Doko, what an alert looks and feels like (with a test alert), what happens without a
// connection, rider reports, the text routes to 112, and what Doko can't do. The 112 routes are the ones the
// Greek Civil Protection lists today (docs/doko-research.md); planned ones such as real-time text are left out.
import { L } from './i18n'

export function HelpView({ onSettings, onTestAlert, vibration }: {
  onSettings: () => void
  onTestAlert: () => void
  vibration: boolean
}) {
  return <>
    <section className="section-block" aria-labelledby="help-start">
      <h2 id="help-start">{L('Getting started', 'Πρώτα βήματα')}</h2>
      <ol className="steps">
        <li>{L('On the station board, choose your station. You see arrivals, announcements and whether the lifts work.',
          'Στον πίνακα σταθμού, διάλεξε τον σταθμό σου. Βλέπεις αφίξεις, ανακοινώσεις και αν λειτουργούν οι ανελκυστήρες.')}</li>
        <li>{L('Choose the vehicle you are waiting for and start arrival alerts. Doko tells you when it is about to arrive and when it is at the station.',
          'Διάλεξε το όχημα που περιμένεις και ξεκίνα τις ειδοποιήσεις άφιξης. Το Doko σε ειδοποιεί λίγο πριν φτάσει και όταν είναι στον σταθμό.')}</li>
        <li>{L('Watch station disruptions to hear about closures and broken lifts or escalators while you wait.',
          'Παρακολούθησε τις αλλαγές στον σταθμό για να μαθαίνεις για κλεισίματα και χαλασμένους ανελκυστήρες ή κυλιόμενες σκάλες όσο περιμένεις.')}</li>
        <li>{L('In Plan a trip, Doko finds a route that avoids closed stations and, if you need it, broken lifts. Follow the route and Doko tells you if something on it changes.',
          'Στο «Σχεδίασε διαδρομή», το Doko βρίσκει διαδρομή που αποφεύγει κλειστούς σταθμούς και, αν το χρειάζεσαι, χαλασμένους ανελκυστήρες. Ακολούθησε τη διαδρομή και το Doko σου λέει αν αλλάξει κάτι σε αυτήν.')}</li>
      </ol>
    </section>

    <section className="section-block" aria-labelledby="help-alerts">
      <h2 id="help-alerts">{L('What an alert looks like', 'Πώς φαίνεται μια ειδοποίηση')}</h2>
      <p>{L('An alert appears as a strip above the menu at the bottom of the screen, and stays in the Alerts tab. Screen readers read it out. If you turn on vibration, each kind of alert has its own pattern; with notifications on, it also reaches you when Doko is in the background.',
        'Η ειδοποίηση εμφανίζεται ως λωρίδα πάνω από το μενού στο κάτω μέρος της οθόνης και μένει στην καρτέλα «Ειδοποιήσεις». Οι αναγνώστες οθόνης τη διαβάζουν. Αν ενεργοποιήσεις τη δόνηση, κάθε είδος ειδοποίησης έχει δικό του μοτίβο· με τις ειδοποιήσεις συστήματος ενεργές, σε βρίσκει και όταν το Doko είναι στο παρασκήνιο.')}</p>
      <button className="button full" onClick={onTestAlert} type="button">{L('Send a test alert', 'Στείλε δοκιμαστική ειδοποίηση')}</button>
      {!vibration && <p className="setting-note">{L('Vibration is off. ', 'Η δόνηση είναι κλειστή. ')}
        <button className="inline-link" onClick={onSettings} type="button">{L('Turn it on in Settings', 'Άνοιξέ την στις Ρυθμίσεις')}</button>.</p>}
    </section>

    <section className="section-block" aria-labelledby="help-offline">
      <h2 id="help-offline">{L('Without a connection', 'Χωρίς σύνδεση')}</h2>
      <p>{L('In the metro, or anywhere without signal, Doko keeps the last board it saw and shows when it saw it. If you watch a vehicle, Doko estimates when it arrives and alerts you then, marked as an estimate. When the connection returns, Doko tells you what you missed.',
        'Στο μετρό, ή όπου δεν έχει σήμα, το Doko κρατά τον τελευταίο πίνακα που είδε και δείχνει πότε τον είδε. Αν παρακολουθείς όχημα, το Doko υπολογίζει πότε φτάνει και σε ειδοποιεί τότε, με την ένδειξη «εκτίμηση». Όταν επανέλθει η σύνδεση, σου λέει τι έχασες.')}</p>
    </section>

    <section className="section-block" aria-labelledby="help-reports">
      <h2 id="help-reports">{L('Rider reports', 'Αναφορές επιβατών')}</h2>
      <p>{L('If a lift is broken or a station is closed and Doko does not show it, report it from the station board, under Lifts and escalators. You choose from a list; there is nothing to type. Other riders see it marked as a rider report, and it goes away when two riders say it is fixed again.',
        'Αν ένας ανελκυστήρας είναι χαλασμένος ή ένας σταθμός κλειστός και το Doko δεν το δείχνει, ανάφερέ το από τον πίνακα σταθμού, στο «Ανελκυστήρες και κυλιόμενες σκάλες». Διαλέγεις από λίστα· δεν χρειάζεται να γράψεις τίποτα. Οι άλλοι επιβάτες τη βλέπουν ως αναφορά επιβάτη, και φεύγει όταν δύο επιβάτες πουν ότι διορθώθηκε ξανά.')}</p>
    </section>

    <section className="section-block emergency" aria-labelledby="help-112">
      <h2 id="help-112">{L('Emergencies: 112 without a voice call', 'Έκτακτη ανάγκη: 112 χωρίς φωνητική κλήση')}</h2>
      <p>{L('Doko is not an emergency service. If you or someone else is in danger, contact 112. You can reach it in writing:',
        'Το Doko δεν είναι υπηρεσία έκτακτης ανάγκης. Αν κινδυνεύεις εσύ ή κάποιος άλλος, επικοινώνησε με το 112. Μπορείς και γραπτώς:')}</p>
      <ul className="link-list">
        <li><a href="sms:112">{L('Send an SMS to 112', 'Στείλε SMS στο 112')}</a> {L('(MMS also works). Your phone sends its location with the message.',
          '(και MMS). Το κινητό σου στέλνει μαζί και την τοποθεσία σου.')}</li>
        <li><a href="mailto:contact@112.gov.gr">{L('Email contact@112.gov.gr', 'Email στο contact@112.gov.gr')}</a></li>
        <li>{L('The gov.gr app (“gov.gr Wallet” in the app stores) can also contact 112.',
          'Η εφαρμογή gov.gr («gov.gr Wallet» στα καταστήματα εφαρμογών) μπορεί επίσης να επικοινωνήσει με το 112.')}</li>
      </ul>
      <p>{L('Say what happened, where, when, and whether anyone is hurt.', 'Γράψε τι έγινε, πού, πότε και αν υπάρχουν τραυματίες.')}</p>
      <p className="setting-note">{L('Source: Greek General Secretariat for Civil Protection, “112: when and how to call” (October 2024).',
        'Πηγή: Γενική Γραμματεία Πολιτικής Προστασίας, «112: Πότε και πώς καλώ» (Οκτώβριος 2024).')}</p>
    </section>

    <section className="section-block" aria-labelledby="help-limits">
      <h2 id="help-limits">{L('What Doko cannot do yet', 'Τι δεν κάνει ακόμα το Doko')}</h2>
      <p>{L('This demo runs on a simulated Athens network: the trains, buses, lifts and announcements are not real. Always check the station signs and staff too.',
        'Αυτή η επίδειξη τρέχει σε προσομοιωμένο δίκτυο της Αθήνας: τα τρένα, τα λεωφορεία, οι ανελκυστήρες και οι ανακοινώσεις δεν είναι πραγματικά. Έλεγχε πάντα και τις πινακίδες και το προσωπικό του σταθμού.')}</p>
      <p><button className="inline-link" onClick={onSettings} type="button">{L('Open Settings', 'Άνοιξε τις Ρυθμίσεις')}</button>
        {L(' for vibration, notifications, language, step-free routes and larger text.',
          ' για δόνηση, ειδοποιήσεις, γλώσσα, διαδρομές χωρίς σκαλιά και μεγαλύτερα γράμματα.')}</p>
    </section>
  </>
}
