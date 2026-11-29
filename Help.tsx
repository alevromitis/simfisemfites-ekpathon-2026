// How to use Doko, test alerts, read the offline board and share rider reports.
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
      <p>{L('The station board shows provider updates. Under Lifts and escalators, you can also share a broken lift, broken escalator or station closure. Choose the problem from the list.',
        'Ο πίνακας σταθμού δείχνει ενημερώσεις του φορέα. Στην ενότητα «Ανελκυστήρες και κυλιόμενες σκάλες» μπορείς επίσης να αναφέρεις βλάβη σε ανελκυστήρα ή κυλιόμενη σκάλα ή κλείσιμο σταθμού. Διάλεξε το πρόβλημα από τη λίστα.')}</p>
      <p>{L('Two riders reporting the same problem mark it as confirmed by riders. Use Still true or Fixed now to update a report. Two riders can clear it, or the original reporter can withdraw it if nobody else confirms it. Reports also expire after one hour for closures or three hours for equipment faults, counted from the latest confirmation.',
        'Όταν δύο επιβάτες αναφέρουν το ίδιο πρόβλημα, η αναφορά εμφανίζεται ως επιβεβαιωμένη από επιβάτες. Για να την ενημερώσεις, πάτησε «Ισχύει ακόμα» ή «Διορθώθηκε». Δύο επιβάτες μπορούν να την κλείσουν ή ο αρχικός συντάκτης μπορεί να την αποσύρει αν δεν την επιβεβαιώσει άλλος. Οι αναφορές λήγουν επίσης μία ώρα μετά την τελευταία επιβεβαίωση για κλείσιμο σταθμού και τρεις ώρες μετά για βλάβη στον εξοπλισμό.')}</p>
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
