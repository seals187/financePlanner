/* =========================================================
   1. DATA
   Two lists keep everything in memory. Every goal and
   every account gets an id so they can be linked and
   deleted.
   ========================================================= */
let goals = [];
let accounts = [];
let editingGoalId = null;
let depositingGoalId = null;
let editingAccountId = null;
let editingTransactionGoalId = null;
let editingDepositId = null; // id of the deposit in the edit dialog
let draggedGoalId = null;
let prognoseGoalId = null;
let prognoseEditMonth = null;
let prognoseMonthlyOverrides = {}; // { monthIndex: amount }
let selectedIcon = ""; // Selected icon for a new goal
let expandedNotes = {}; // { goalId: true/false }
let expandedDates = {}; // { goalId: true/false }
let expandedHistory = {}; // { goalId: true/false } - deposit history opened
let showAllHistory = {}; // { goalId: true/false } - show all deposits instead of the latest few
const HISTORY_PREVIEW_COUNT = 5;
let sortMode = "manual";
let goalViewMode = "normal";
let selectedCategory = "";
let dragModeEnabled = false;
let availableMoney = 0;
let maxMoney = 0;
let currentLanguage = "de";

const translations = {
    de: {
        // Navigation & Tabs
        "nav.myGoals": "Meine Ziele",
        "nav.newGoal": "Neues Ziel",
        "nav.myAccounts": "Meine Konten",
        "nav.dashboard": "Dashboard",
        "nav.settings": "Einstellungen",

        // Header
        "header.title": "Meine Finanzziele",

        // My Goals Tab
        "myGoals.title": "Meine Ziele",
        "myGoals.sort": "Sortieren:",
        "myGoals.sortManual": "Manuell",
        "myGoals.sortProgress": "% erreicht",
        "myGoals.sortDate": "Zieldatum",
        "myGoals.category": "Kategorie:",
        "myGoals.categoryAll": "Alle",
        "myGoals.viewMode": "Ansicht:",
        "myGoals.viewNormal": "📊 Detail",
        "myGoals.viewList": "📋 Liste",
        "myGoals.noGoals": "Keine Ziele vorhanden. Erstelle dein erstes Ziel!",

        // Goal Display
        "goal.perMonth": "/ Monat",
        "goal.reached": "Ziel erreicht 🎉",
        "goal.noMonthly": "Keine monatliche Einzahlung",
        "goal.showNotes": "▶ Notiz anzeigen",
        "goal.hideNotes": "▼ einklappen",
        "goal.showDate": "▶ Zieldatum anzeigen",
        "goal.hideDate": "▼ einklappen",
        "goal.accounts": "Konten",
        "goal.deposit": "Einzahlen",
        "goal.monthly": "Monatswert",
        "goal.edit": "Bearbeiten",
        "goal.delete": "Löschen",
        "goal.forecast": "Prognose",

        // New Goal Tab
        "newGoal.title": "Neues Ziel erstellen",
        "newGoal.name": "Zielname",
        "newGoal.namePlaceholder": "z.B. Auto, Urlaub, etc.",
        "newGoal.target": "Zielbetrag (CHF)",
        "newGoal.monthly": "Monatliche Einzahlung (CHF)",
        "newGoal.targetDate": "Zieldatum",
        "newGoal.selectDate": "Datum auswählen",
        "newGoal.startDate": "Startdatum (ab wann einzahlen?)",
        "newGoal.noStartDate": "Keine Angabe (sofort beginnen)",
        "newGoal.category": "Kategorie",
        "newGoal.tags": "Tags (komma-getrennt)",
        "newGoal.notes": "Notizen",
        "newGoal.icon": "Icon wählen",
        "newGoal.save": "Ziel erstellen",
        "newGoal.selectAccount": "Konto",
        "newGoal.newAccount": "Neues Konto erstellen",
        "newGoal.accountName": "Kontoname",

        // Edit Goal
        "editGoal.title": "Ziel bearbeiten",
        "editGoal.save": "Speichern",
        "editGoal.cancel": "Abbrechen",
        "editGoal.delete": "Ziel löschen",

        // Accounts Tab
        "accounts.title": "Meine Konten",
        "accounts.totalAccounts": "Konten (Gesamt)",
        "accounts.noAccounts": "Keine Konten vorhanden",
        "accounts.edit": "Bearbeiten",
        "accounts.delete": "Löschen",

        // Edit Account
        "editAccount.title": "Konto bearbeiten",
        "editAccount.name": "Kontoname",
        "editAccount.save": "Speichern",
        "editAccount.cancel": "Abbrechen",

        // Deposit Modal
        "deposit.title": "Einzahlung",
        "deposit.amount": "Betrag (CHF)",
        "deposit.comment": "Bemerkung (optional)",
        "deposit.save": "Einzahlen",
        "deposit.cancel": "Abbrechen",

        // Transactions
        "transactions.title": "Transaktionen",
        "transactions.edit": "Bearbeiten",
        "transactions.delete": "Löschen",

        // Dashboard
        "dashboard.title": "Dashboard",
        "dashboard.overallProgress": "Gesamtfortschritt",
        "dashboard.topGoals": "Top Ziele",
        "dashboard.categories": "Kategorien",
        "dashboard.accounts": "Konten (Gesamt)",

        // Forecast/Prognose
        "forecast.title": "Prognose",
        "forecast.month": "Monat",
        "forecast.amount": "Betrag",
        "forecast.save": "Speichern",
        "forecast.cancel": "Abbrechen",

        // Settings
        "settings.title": "Einstellungen",
        "settings.backup": "Sicherung & Wiederherstellung",
        "settings.backupDesc": "Exportiere deine Ziele und Konten als Backup oder importiere sie auf einem anderen Gerät",
        "settings.export": "📥 Exportieren",
        "settings.import": "📤 Importieren",
        "settings.colorScheme": "Farbschema",
        "settings.blue": "Blau",
        "settings.pink": "Rosa",
        "settings.green": "Grün",
        "settings.orange": "Orange",
        "settings.theme": "Design",
        "settings.dark": "🌙 Dunkel",
        "settings.light": "☀️ Hell",
        "settings.language": "Sprache",
        "settings.german": "🇩🇪 Deutsch",
        "settings.english": "🇬🇧 English",
        "settings.french": "🇫🇷 Français",

        // Messages & Alerts
        "msg.goalCreated": "Ziel erfolgreich erstellt",
        "msg.goalUpdated": "Ziel erfolgreich aktualisiert",
        "msg.goalDeleted": "Ziel gelöscht",
        "msg.accountCreated": "Konto erstellt",
        "msg.accountUpdated": "Konto aktualisiert",
        "msg.accountDeleted": "Konto gelöscht",
        "msg.depositAdded": "Einzahlung hinzugefügt",
        "msg.transactionDeleted": "Transaktion gelöscht",
        "msg.dataExported": "Daten exportiert",
        "msg.dataImported": "Daten importiert",
        "msg.nothingNeeded": "Monatlich nichts nötig",

        // Months
        "month.january": "Januar",
        "month.february": "Februar",
        "month.march": "März",
        "month.april": "April",
        "month.may": "Mai",
        "month.june": "Juni",
        "month.july": "Juli",
        "month.august": "August",
        "month.september": "September",
        "month.october": "Oktober",
        "month.november": "November",
        "month.december": "Dezember",

        // Time
        "time.months": "Monate",
        "time.month": "Monat",
        "time.years": "Jahre",
        "time.year": "Jahr",
        "time.lessThanMonth": "unter 1 Monat",
        "time.in": "in",

        // Empty states
        "empty.noGoals": "Noch keine Ziele. Lege unten dein erstes an.",
        "empty.noAccounts": "Noch keine Konten.",
        "empty.noTransactions": "Noch keine Transaktionen",

        // Goal details
        "goal.perMonth": "/ Monat",
        "goal.monthlyNeeded": "/Monat nötig",
        "goal.pastDeadline": "Termin in der Vergangenheit",
        "goal.selectGoal": "-- Ziel wählen --",
        "goal.reachText": "erreicht ca.",
        "goal.deleted": "(Ziel gelöscht)",

        // Edit Modal
        "editGoal.title": "Ziel bearbeiten",
        "editGoal.name": "Name des Ziels",
        "editGoal.target": "Zielbetrag (CHF)",
        "editGoal.monthly": "Monatlich (CHF)",
        "editGoal.targetDate": "Zieldatum (optional)",
        "editGoal.selectTargetDate": "Datum auswählen",
        "editGoal.startDate": "Startdatum (ab wann einzahlen?)",
        "editGoal.noStartDate": "Keine Angabe (sofort beginnen)",
        "editGoal.selectDate": "Datum auswählen",
        "editGoal.category": "Kategorie",
        "editGoal.customCategory": "Oder eigene",
        "editGoal.accountName": "Kontoname",
        "editGoal.icon": "Icon",
        "editGoal.tags": "Tags (kommagetrennt)",
        "editGoal.notes": "Notizen",
        "editGoal.save": "Speichern",
        "editGoal.cancel": "Abbrechen",
        "editGoal.transactions": "Transaktionen",
        "editGoal.delete": "Ziel löschen",

        // Deposit Modal
        "deposit.title": "Einzahlung für",
        "deposit.amount": "Betrag (CHF)",
        "deposit.amountPlaceholder": "Beliebiger Betrag",
        "deposit.comment": "Bemerkung (optional)",
        "deposit.commentPlaceholder": "z.B. Gehalt, Bonus, Geschenk...",
        "deposit.save": "Einzahlen",
        "deposit.cancel": "Abbrechen",

        // Account Modal
        "account.title": "Konto bearbeiten",
        "account.name": "Kontoname",
        "account.save": "Speichern",
        "account.cancel": "Abbrechen",

        // Add Account Modal
        "addAccount.title": "Neues Konto",
        "addAccount.goalSelect": "Ziel",
        "addAccount.name": "Kontoname",
        "addAccount.save": "Erstellen",
        "addAccount.cancel": "Abbrechen",

        // Date Picker
        "datePicker.title": "Datum wählen",
        "datePicker.select": "Auswählen",
        "datePicker.ok": "OK",
        "datePicker.cancel": "Abbrechen",

        // Prognose
        "prognose.title": "Prognose",
        "prognose.month": "Monat",
        "prognose.amount": "Betrag",
        "prognose.hint": "💡 Klick auf einen Monat um den Betrag anzupassen",
        "prognose.reset": "🔄 Zurücksetzen",
        "prognose.close": "Schließen",
        "prognose.save": "Speichern",
        "prognose.edit": "Ändern",

        // Transaction Edit
        "transEdit.title": "Einzahlung bearbeiten",
        "transEdit.date": "Datum",
        "transEdit.amount": "Betrag (CHF)",
        "transEdit.comment": "Bemerkung",
        "transEdit.save": "Speichern",
        "transEdit.cancel": "Abbrechen",

        // Deposit dialog
        "deposit.date": "Datum",
        "deposit.currentState": "Aktueller Stand",
        "deposit.newState": "Neuer Stand",
        "deposit.availableAfter": "Verfügbar danach",
        "deposit.monthlyChip": "Monatsrate",
        "deposit.submit": "{amount} einzahlen",
        "deposit.submitEmpty": "Einzahlen",
        "deposit.reachesGoal": "🎉 Damit ist das Ziel erreicht!",
        "deposit.warnExceeds": "Der Betrag ist höher als dein verfügbares Geld ({available}). Verfügbar wird negativ.",
        "deposit.initialBalance": "Startguthaben",

        // Deposit history
        "history.title": "Einzahlungen",
        "history.count": "{n} Einzahlungen",
        "history.countOne": "1 Einzahlung",
        "history.last": "letzte {when}",
        "history.empty": "Noch keine Einzahlungen",
        "history.showAll": "Alle anzeigen ({n})",
        "history.showLess": "Weniger anzeigen",
        "history.collapse": "einklappen",
        "history.edit": "Einzahlung bearbeiten",
        "history.delete": "Einzahlung löschen",
        "history.deleteConfirm": "Einzahlung vom {date} ({amount}) wirklich löschen?",
        "history.amountInvalid": "Betrag muss grösser als 0 sein!",

        // Dynamic messages
        "msg.today": "(heute)",
        "msg.target": "Ziel",
        "msg.currentlySaved": "Aktuell gespart",
        "msg.planned": "Geplant",
        "msg.current": "Aktuell",
        "msg.progress": "Fortschritt",
        "msg.saved": "Gespart",
        "msg.targetShort": "Zielb.",
        "msg.currentShort": "Akt.",
        "msg.from": "von",
        "msg.to": "bis",
        "msg.planned": "Geplant",
        "msg.saved": "Gespart",
        "msg.monthly": "Monatlich",
        "msg.search": "Suchen...",
        "msg.noResults": "Keine Ergebnisse",
        "msg.startFrom": "Ab",
        "msg.inactive": "Beginnt",
    },
    en: {
        // Navigation & Tabs
        "nav.myGoals": "My Goals",
        "nav.newGoal": "New Goal",
        "nav.myAccounts": "My Accounts",
        "nav.dashboard": "Dashboard",
        "nav.settings": "Settings",

        // Header
        "header.title": "My Financial Goals",

        // My Goals Tab
        "myGoals.title": "My Goals",
        "myGoals.sort": "Sort:",
        "myGoals.sortManual": "Manual",
        "myGoals.sortProgress": "% Reached",
        "myGoals.sortDate": "Target Date",
        "myGoals.category": "Category:",
        "myGoals.categoryAll": "All",
        "myGoals.viewMode": "View:",
        "myGoals.viewNormal": "📊 Detail",
        "myGoals.viewList": "📋 List",
        "myGoals.noGoals": "No goals yet. Create your first goal!",

        // Goal Display
        "goal.perMonth": "/ Month",
        "goal.reached": "Goal reached 🎉",
        "goal.noMonthly": "No monthly savings",
        "goal.showNotes": "▶ Show notes",
        "goal.hideNotes": "▼ Collapse",
        "goal.showDate": "▶ Show target date",
        "goal.hideDate": "▼ Collapse",
        "goal.accounts": "Accounts",
        "goal.deposit": "Deposit",
        "goal.monthly": "Monthly amount",
        "goal.edit": "Edit",
        "goal.delete": "Delete",
        "goal.forecast": "Forecast",

        // New Goal Tab
        "newGoal.title": "Create New Goal",
        "newGoal.name": "Goal Name",
        "newGoal.namePlaceholder": "e.g., Car, Vacation, etc.",
        "newGoal.target": "Target Amount (CHF)",
        "newGoal.monthly": "Monthly Savings (CHF)",
        "newGoal.targetDate": "Target Date",
        "newGoal.selectDate": "Select Date",
        "newGoal.startDate": "Start Date (when to start saving?)",
        "newGoal.noStartDate": "No date specified (start immediately)",
        "newGoal.category": "Category",
        "newGoal.tags": "Tags (comma-separated)",
        "newGoal.notes": "Notes",
        "newGoal.icon": "Choose Icon",
        "newGoal.save": "Create Goal",
        "newGoal.selectAccount": "Account",
        "newGoal.newAccount": "Create New Account",
        "newGoal.accountName": "Account Name",

        // Edit Goal
        "editGoal.title": "Edit Goal",
        "editGoal.save": "Save",
        "editGoal.cancel": "Cancel",
        "editGoal.delete": "Delete Goal",

        // Accounts Tab
        "accounts.title": "My Accounts",
        "accounts.totalAccounts": "Accounts (Total)",
        "accounts.noAccounts": "No accounts yet",
        "accounts.edit": "Edit",
        "accounts.delete": "Delete",

        // Edit Account
        "editAccount.title": "Edit Account",
        "editAccount.name": "Account Name",
        "editAccount.save": "Save",
        "editAccount.cancel": "Cancel",

        // Deposit Modal
        "deposit.title": "Deposit",
        "deposit.amount": "Amount (CHF)",
        "deposit.comment": "Note (optional)",
        "deposit.save": "Deposit",
        "deposit.cancel": "Cancel",

        // Transactions
        "transactions.title": "Transactions",
        "transactions.edit": "Edit",
        "transactions.delete": "Delete",

        // Dashboard
        "dashboard.title": "Dashboard",
        "dashboard.overallProgress": "Overall Progress",
        "dashboard.topGoals": "Top Goals",
        "dashboard.categories": "Categories",
        "dashboard.accounts": "Accounts (Total)",

        // Forecast/Prognose
        "forecast.title": "Forecast",
        "forecast.month": "Month",
        "forecast.amount": "Amount",
        "forecast.save": "Save",
        "forecast.cancel": "Cancel",

        // Settings
        "settings.title": "Settings",
        "settings.backup": "Backup & Restore",
        "settings.backupDesc": "Export your goals and accounts as a backup or import them on another device",
        "settings.export": "📥 Export",
        "settings.import": "📤 Import",
        "settings.colorScheme": "Color Scheme",
        "settings.blue": "Blue",
        "settings.pink": "Pink",
        "settings.green": "Green",
        "settings.orange": "Orange",
        "settings.theme": "Theme",
        "settings.dark": "🌙 Dark",
        "settings.light": "☀️ Light",
        "settings.language": "Language",
        "settings.german": "🇩🇪 Deutsch",
        "settings.english": "🇬🇧 English",
        "settings.french": "🇫🇷 Français",

        // Messages & Alerts
        "msg.goalCreated": "Goal created successfully",
        "msg.goalUpdated": "Goal updated successfully",
        "msg.goalDeleted": "Goal deleted",
        "msg.accountCreated": "Account created",
        "msg.accountUpdated": "Account updated",
        "msg.accountDeleted": "Account deleted",
        "msg.depositAdded": "Deposit added",
        "msg.transactionDeleted": "Transaction deleted",
        "msg.dataExported": "Data exported",
        "msg.dataImported": "Data imported",
        "msg.nothingNeeded": "Nothing needed monthly",

        // Months
        "month.january": "January",
        "month.february": "February",
        "month.march": "March",
        "month.april": "April",
        "month.may": "May",
        "month.june": "June",
        "month.july": "July",
        "month.august": "August",
        "month.september": "September",
        "month.october": "October",
        "month.november": "November",
        "month.december": "December",

        // Time
        "time.months": "Months",
        "time.month": "Month",
        "time.years": "Years",
        "time.year": "Year",
        "time.lessThanMonth": "Less than 1 month",
        "time.in": "in",

        // Empty states
        "empty.noGoals": "No goals yet. Create your first goal below!",
        "empty.noAccounts": "No accounts yet.",
        "empty.noTransactions": "No transactions yet",

        // Goal details
        "goal.perMonth": "/ Month",
        "goal.monthlyNeeded": "/Month needed",
        "goal.pastDeadline": "Deadline in the past",
        "goal.selectGoal": "-- Select goal --",
        "goal.reachText": "reached approx.",
        "goal.deleted": "(Goal deleted)",

        // Edit Modal
        "editGoal.title": "Edit Goal",
        "editGoal.name": "Goal Name",
        "editGoal.target": "Target Amount (CHF)",
        "editGoal.monthly": "Monthly (CHF)",
        "editGoal.targetDate": "Target Date (optional)",
        "editGoal.selectTargetDate": "Select Date",
        "editGoal.startDate": "Start Date (when to start saving?)",
        "editGoal.noStartDate": "No date specified (start immediately)",
        "editGoal.selectDate": "Select Date",
        "editGoal.category": "Category",
        "editGoal.customCategory": "Or custom",
        "editGoal.accountName": "Account Name",
        "editGoal.icon": "Icon",
        "editGoal.tags": "Tags (comma-separated)",
        "editGoal.notes": "Notes",
        "editGoal.save": "Save",
        "editGoal.cancel": "Cancel",
        "editGoal.transactions": "Transactions",
        "editGoal.delete": "Delete Goal",

        // Deposit Modal
        "deposit.title": "Deposit for",
        "deposit.amount": "Amount (CHF)",
        "deposit.amountPlaceholder": "Any amount",
        "deposit.comment": "Note (optional)",
        "deposit.commentPlaceholder": "E.g. Salary, Bonus, Gift...",
        "deposit.save": "Deposit",
        "deposit.cancel": "Cancel",

        // Account Modal
        "account.title": "Edit Account",
        "account.name": "Account Name",
        "account.save": "Save",
        "account.cancel": "Cancel",

        // Add Account Modal
        "addAccount.title": "New Account",
        "addAccount.goalSelect": "Goal",
        "addAccount.name": "Account Name",
        "addAccount.save": "Create",
        "addAccount.cancel": "Cancel",

        // Date Picker
        "datePicker.title": "Select Date",
        "datePicker.select": "Select",
        "datePicker.ok": "OK",
        "datePicker.cancel": "Cancel",

        // Prognose
        "prognose.title": "Forecast",
        "prognose.month": "Month",
        "prognose.amount": "Amount",
        "prognose.hint": "💡 Click on a month to adjust the amount",
        "prognose.reset": "🔄 Reset",
        "prognose.close": "Close",
        "prognose.save": "Save",
        "prognose.edit": "Change",

        // Transaction Edit
        "transEdit.title": "Edit deposit",
        "transEdit.date": "Date",
        "transEdit.amount": "Amount (CHF)",
        "transEdit.comment": "Note",
        "transEdit.save": "Save",
        "transEdit.cancel": "Cancel",

        // Deposit dialog
        "deposit.date": "Date",
        "deposit.currentState": "Current balance",
        "deposit.newState": "New balance",
        "deposit.availableAfter": "Available afterwards",
        "deposit.monthlyChip": "Monthly rate",
        "deposit.submit": "Deposit {amount}",
        "deposit.submitEmpty": "Deposit",
        "deposit.reachesGoal": "🎉 This reaches the goal!",
        "deposit.warnExceeds": "The amount exceeds your available money ({available}). Available will become negative.",
        "deposit.initialBalance": "Initial balance",

        // Deposit history
        "history.title": "Deposits",
        "history.count": "{n} deposits",
        "history.countOne": "1 deposit",
        "history.last": "last {when}",
        "history.empty": "No deposits yet",
        "history.showAll": "Show all ({n})",
        "history.showLess": "Show less",
        "history.collapse": "collapse",
        "history.edit": "Edit deposit",
        "history.delete": "Delete deposit",
        "history.deleteConfirm": "Really delete the deposit from {date} ({amount})?",
        "history.amountInvalid": "Amount must be greater than 0!",

        // Dynamic messages
        "msg.today": "(today)",
        "msg.target": "Target",
        "msg.currentlySaved": "Currently saved",
        "msg.planned": "Planned",
        "msg.current": "Current",
        "msg.progress": "Progress",
        "msg.saved": "Saved",
        "msg.targetShort": "Target",
        "msg.currentShort": "Curr.",
        "msg.from": "of",
        "msg.to": "to",
        "msg.monthly": "Monthly",
        "msg.search": "Search...",
        "msg.noResults": "No results",
        "msg.startFrom": "From",
        "msg.inactive": "Starts",
    },
    fr: {
        // Navigation & Tabs
        "nav.myGoals": "Mes Objectifs",
        "nav.newGoal": "Nouvel Objectif",
        "nav.myAccounts": "Mes Comptes",
        "nav.dashboard": "Tableau de Bord",
        "nav.settings": "Paramètres",

        // Header
        "header.title": "Mes Objectifs Financiers",

        // My Goals Tab
        "myGoals.title": "Mes Objectifs",
        "myGoals.sort": "Trier:",
        "myGoals.sortManual": "Manuel",
        "myGoals.sortProgress": "% Atteint",
        "myGoals.sortDate": "Date Cible",
        "myGoals.category": "Catégorie:",
        "myGoals.categoryAll": "Tous",
        "myGoals.viewMode": "Affichage:",
        "myGoals.viewNormal": "📊 Détail",
        "myGoals.viewList": "📋 Liste",
        "myGoals.noGoals": "Pas d'objectifs. Créez votre premier objectif!",

        // Goal Display
        "goal.perMonth": "/ Mois",
        "goal.reached": "Objectif atteint 🎉",
        "goal.noMonthly": "Pas d'épargne mensuelle",
        "goal.showNotes": "▶ Afficher notes",
        "goal.hideNotes": "▼ Réduire",
        "goal.showDate": "▶ Afficher date cible",
        "goal.hideDate": "▼ Réduire",
        "goal.accounts": "Comptes",
        "goal.deposit": "Dépôt",
        "goal.monthly": "Montant mensuel",
        "goal.edit": "Modifier",
        "goal.delete": "Supprimer",
        "goal.forecast": "Prévisions",

        // New Goal Tab
        "newGoal.title": "Créer Nouvel Objectif",
        "newGoal.name": "Nom de l'Objectif",
        "newGoal.namePlaceholder": "ex. Voiture, Vacances, etc.",
        "newGoal.target": "Montant Cible (CHF)",
        "newGoal.monthly": "Épargne Mensuelle (CHF)",
        "newGoal.targetDate": "Date Cible",
        "newGoal.selectDate": "Sélectionner Date",
        "newGoal.startDate": "Date de Début (à partir de quand épargner?)",
        "newGoal.noStartDate": "Aucune date (commencer immédiatement)",
        "newGoal.category": "Catégorie",
        "newGoal.tags": "Étiquettes (séparées par virgule)",
        "newGoal.notes": "Notes",
        "newGoal.icon": "Choisir Icône",
        "newGoal.save": "Créer Objectif",
        "newGoal.selectAccount": "Compte",
        "newGoal.newAccount": "Créer Nouveau Compte",
        "newGoal.accountName": "Nom du Compte",

        // Edit Goal
        "editGoal.title": "Modifier Objectif",
        "editGoal.save": "Enregistrer",
        "editGoal.cancel": "Annuler",
        "editGoal.delete": "Supprimer Objectif",

        // Accounts Tab
        "accounts.title": "Mes Comptes",
        "accounts.totalAccounts": "Comptes (Total)",
        "accounts.noAccounts": "Pas de comptes encore",
        "accounts.edit": "Modifier",
        "accounts.delete": "Supprimer",

        // Edit Account
        "editAccount.title": "Modifier Compte",
        "editAccount.name": "Nom du Compte",
        "editAccount.save": "Enregistrer",
        "editAccount.cancel": "Annuler",

        // Deposit Modal
        "deposit.title": "Dépôt",
        "deposit.amount": "Montant (CHF)",
        "deposit.comment": "Remarque (optionnel)",
        "deposit.save": "Déposer",
        "deposit.cancel": "Annuler",

        // Transactions
        "transactions.title": "Transactions",
        "transactions.edit": "Modifier",
        "transactions.delete": "Supprimer",

        // Dashboard
        "dashboard.title": "Tableau de Bord",
        "dashboard.overallProgress": "Progrès Global",
        "dashboard.topGoals": "Meilleurs Objectifs",
        "dashboard.categories": "Catégories",
        "dashboard.accounts": "Comptes (Total)",

        // Forecast/Prognose
        "forecast.title": "Prévisions",
        "forecast.month": "Mois",
        "forecast.amount": "Montant",
        "forecast.save": "Enregistrer",
        "forecast.cancel": "Annuler",

        // Settings
        "settings.title": "Paramètres",
        "settings.backup": "Sauvegarde et Restauration",
        "settings.backupDesc": "Exportez vos objectifs et comptes en sauvegarde ou importez-les sur un autre appareil",
        "settings.export": "📥 Exporter",
        "settings.import": "📤 Importer",
        "settings.colorScheme": "Schéma de Couleurs",
        "settings.blue": "Bleu",
        "settings.pink": "Rose",
        "settings.green": "Vert",
        "settings.orange": "Orange",
        "settings.theme": "Thème",
        "settings.dark": "🌙 Sombre",
        "settings.light": "☀️ Clair",
        "settings.language": "Langue",
        "settings.german": "🇩🇪 Deutsch",
        "settings.english": "🇬🇧 English",
        "settings.french": "🇫🇷 Français",

        // Messages & Alerts
        "msg.goalCreated": "Objectif créé avec succès",
        "msg.goalUpdated": "Objectif mis à jour avec succès",
        "msg.goalDeleted": "Objectif supprimé",
        "msg.accountCreated": "Compte créé",
        "msg.accountUpdated": "Compte mis à jour",
        "msg.accountDeleted": "Compte supprimé",
        "msg.depositAdded": "Dépôt ajouté",
        "msg.transactionDeleted": "Transaction supprimée",
        "msg.dataExported": "Données exportées",
        "msg.dataImported": "Données importées",
        "msg.nothingNeeded": "Rien nécessaire mensuellement",

        // Months
        "month.january": "Janvier",
        "month.february": "Février",
        "month.march": "Mars",
        "month.april": "Avril",
        "month.may": "Mai",
        "month.june": "Juin",
        "month.july": "Juillet",
        "month.august": "Août",
        "month.september": "Septembre",
        "month.october": "Octobre",
        "month.november": "Novembre",
        "month.december": "Décembre",

        // Time
        "time.months": "Mois",
        "time.month": "Mois",
        "time.years": "Ans",
        "time.year": "An",
        "time.lessThanMonth": "moins d'1 mois",
        "time.in": "dans",

        // Empty states
        "empty.noGoals": "Pas d'objectifs. Créez votre premier objectif ci-dessous!",
        "empty.noAccounts": "Pas de comptes encore.",
        "empty.noTransactions": "Pas de transactions encore",

        // Goal details
        "goal.perMonth": "/ Mois",
        "goal.monthlyNeeded": "/Mois nécessaire",
        "goal.pastDeadline": "Date limite passée",
        "goal.selectGoal": "-- Sélectionner objectif --",
        "goal.reachText": "atteint environ",
        "goal.deleted": "(Objectif supprimé)",

        // Edit Modal
        "editGoal.title": "Modifier Objectif",
        "editGoal.name": "Nom de l'Objectif",
        "editGoal.target": "Montant Cible (CHF)",
        "editGoal.monthly": "Mensuel (CHF)",
        "editGoal.targetDate": "Date Cible (optionnel)",
        "editGoal.selectTargetDate": "Sélectionner Date",
        "editGoal.startDate": "Date de Début (à partir de quand épargner?)",
        "editGoal.noStartDate": "Aucune date (commencer immédiatement)",
        "editGoal.selectDate": "Sélectionner Date",
        "editGoal.category": "Catégorie",
        "editGoal.customCategory": "Ou personnalisé",
        "editGoal.accountName": "Nom du Compte",
        "editGoal.icon": "Icône",
        "editGoal.tags": "Étiquettes (séparées par virgule)",
        "editGoal.notes": "Notes",
        "editGoal.save": "Enregistrer",
        "editGoal.cancel": "Annuler",
        "editGoal.transactions": "Transactions",
        "editGoal.delete": "Supprimer Objectif",

        // Deposit Modal
        "deposit.title": "Dépôt pour",
        "deposit.amount": "Montant (CHF)",
        "deposit.amountPlaceholder": "Montant quelconque",
        "deposit.comment": "Remarque (optionnel)",
        "deposit.commentPlaceholder": "Ex. Salaire, Prime, Cadeau...",
        "deposit.save": "Déposer",
        "deposit.cancel": "Annuler",

        // Account Modal
        "account.title": "Modifier Compte",
        "account.name": "Nom du Compte",
        "account.save": "Enregistrer",
        "account.cancel": "Annuler",

        // Add Account Modal
        "addAccount.title": "Nouveau Compte",
        "addAccount.goalSelect": "Objectif",
        "addAccount.name": "Nom du Compte",
        "addAccount.save": "Créer",
        "addAccount.cancel": "Annuler",

        // Date Picker
        "datePicker.title": "Sélectionner Date",
        "datePicker.select": "Sélectionner",
        "datePicker.ok": "OK",
        "datePicker.cancel": "Annuler",

        // Prognose
        "prognose.title": "Prévisions",
        "prognose.month": "Mois",
        "prognose.amount": "Montant",
        "prognose.hint": "💡 Cliquez sur un mois pour ajuster le montant",
        "prognose.reset": "🔄 Réinitialiser",
        "prognose.close": "Fermer",
        "prognose.save": "Enregistrer",
        "prognose.edit": "Modifier",

        // Transaction Edit
        "transEdit.title": "Modifier le versement",
        "transEdit.date": "Date",
        "transEdit.amount": "Montant (CHF)",
        "transEdit.comment": "Remarque",
        "transEdit.save": "Enregistrer",
        "transEdit.cancel": "Annuler",

        // Deposit dialog
        "deposit.date": "Date",
        "deposit.currentState": "Solde actuel",
        "deposit.newState": "Nouveau solde",
        "deposit.availableAfter": "Disponible ensuite",
        "deposit.monthlyChip": "Mensualité",
        "deposit.submit": "Verser {amount}",
        "deposit.submitEmpty": "Verser",
        "deposit.reachesGoal": "🎉 L'objectif est ainsi atteint !",
        "deposit.warnExceeds": "Le montant dépasse ton argent disponible ({available}). Le disponible deviendra négatif.",
        "deposit.initialBalance": "Solde initial",

        // Deposit history
        "history.title": "Versements",
        "history.count": "{n} versements",
        "history.countOne": "1 versement",
        "history.last": "dernier {when}",
        "history.empty": "Pas encore de versements",
        "history.showAll": "Tout afficher ({n})",
        "history.showLess": "Afficher moins",
        "history.collapse": "réduire",
        "history.edit": "Modifier le versement",
        "history.delete": "Supprimer le versement",
        "history.deleteConfirm": "Supprimer vraiment le versement du {date} ({amount}) ?",
        "history.amountInvalid": "Le montant doit être supérieur à 0 !",

        // Dynamic messages
        "msg.today": "(aujourd'hui)",
        "msg.target": "Objectif",
        "msg.currentlySaved": "Actuellement économisé",
        "msg.planned": "Prévu",
        "msg.current": "Actuel",
        "msg.progress": "Progrès",
        "msg.saved": "Économisé",
        "msg.targetShort": "Obj.",
        "msg.currentShort": "Act.",
        "msg.from": "de",
        "msg.to": "à",
        "msg.monthly": "Mensuel",
        "msg.search": "Rechercher...",
        "msg.noResults": "Pas de résultats",
        "msg.startFrom": "À partir de",
        "msg.inactive": "Débute",
    }
};

function t(key) {
    const text = translations[currentLanguage]?.[key];
    if (!text) {
        console.warn(`Missing translation key: ${key} for language: ${currentLanguage}`);
        return translations.de[key] || key;
    }
    return text;
}

/* Translate a key and fill {placeholders}, e.g. tf("history.count", { n: 3 }) */
function tf(key, vars = {}) {
    return Object.keys(vars).reduce(
        (text, name) => text.split("{" + name + "}").join(vars[name]),
        t(key)
    );
}

/* Persist data on the server so it survives a reload.
   If the request fails (e.g. in a static preview), the app
   keeps working - just without saving. */
function save() {
    fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goals, accounts, availableMoney, maxMoney })
    }).catch(e => console.error('Saving failed:', e));
}

async function load() {
    try {
        const response = await fetch('/api/data');
        const data = await response.json();
        goals = data.goals || [];
        accounts = data.accounts || [];
        availableMoney = data.availableMoney || 0;
        maxMoney = data.maxMoney || 0;
    } catch (e) {
        goals = []; accounts = []; availableMoney = 0; maxMoney = 0;
    }
    cleanupOrphanedAccounts();
    if (normalizeDeposits()) save();
    render();
}

function cleanupOrphanedAccounts() {
    const goalIds = new Set(goals.map(g => g.id));
    accounts = accounts.filter(a => goalIds.has(a.goalId));
}

/* =========================================================
   1.1 DEPOSITS
   A deposit is stored on the account it was paid into:
   account.transactions = [{ id, date, amount, comment }].
   The balance of an account is always the sum of its deposits.
   ========================================================= */

/* Create a numeric id that is unique enough for local data */
function newId() {
    return Date.now() * 1000 + Math.floor(Math.random() * 1000);
}

/* Today's date as YYYY-MM-DD in local time */
function todayIso() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function sumDeposits(account) {
    return (account.transactions || []).reduce((sum, d) => sum + d.amount, 0);
}

/* Recalculate an account's balance from its deposits */
function recalcAccount(account) {
    account.amount = Math.round(sumDeposits(account) * 100) / 100;
}

/* Bring older data in line with the rule "balance = sum of deposits".
   Missing ids are added, and a balance that is higher than its deposits
   gets an "initial balance" deposit so no money is lost.
   Returns true if anything changed. */
function normalizeDeposits() {
    let changed = false;
    accounts.forEach(account => {
        if (!Array.isArray(account.transactions)) {
            account.transactions = [];
        }
        account.transactions.forEach(deposit => {
            if (deposit.id === undefined || deposit.id === null) {
                deposit.id = newId();
                changed = true;
            }
            deposit.amount = Number(deposit.amount) || 0;
        });

        const stored = Number(account.amount) || 0;
        const difference = Math.round((stored - sumDeposits(account)) * 100) / 100;
        if (difference > 0) {
            const dates = account.transactions.map(d => d.date).filter(Boolean).sort();
            account.transactions.unshift({
                id: newId(),
                date: dates[0] || todayIso(),
                amount: difference,
                comment: t("deposit.initialBalance")
            });
            changed = true;
        }
        if (difference !== 0) changed = true;
        recalcAccount(account);
    });
    return changed;
}

/* All deposits of a goal (across its accounts), newest first */
function getDeposits(goalId) {
    return accounts
        .filter(a => a.goalId === goalId)
        .flatMap(account => (account.transactions || []).map(d => ({ ...d, accountId: account.id, accountName: account.name })))
        .sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.id - a.id);
}

/* Find a deposit by id; returns { account, deposit } or null */
function findDeposit(depositId) {
    for (const account of accounts) {
        const deposit = (account.transactions || []).find(d => d.id === depositId);
        if (deposit) return { account, deposit };
    }
    return null;
}

/* Add a deposit to the goal's first account and reduce the available money */
function addDeposit(goalId, amount, date, comment) {
    const account = accounts.find(a => a.goalId === goalId);
    if (!account || !(amount > 0)) return false;

    if (!account.transactions) account.transactions = [];
    const deposit = { id: newId(), date: date || todayIso(), amount: amount };
    if (comment) deposit.comment = comment;
    account.transactions.push(deposit);
    recalcAccount(account);
    availableMoney -= amount;
    return true;
}

/* =========================================================
   2. HELPERS
   ========================================================= */

/* Format a number as Swiss francs, e.g. 1200 -> "1'200 CHF" */
function chf(n) {
    return Math.round(n).toLocaleString("de-CH") + " CHF";
}

/* Format a date string (from <input type="date">) for display */
function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString("de-CH", { day: "numeric", month: "long", year: "numeric" });
}

/* Locale for the current UI language */
function getLocale() {
    return currentLanguage === "en" ? "en-US" : currentLanguage === "fr" ? "fr-FR" : "de-CH";
}

/* Format an amount with up to 2 decimals, e.g. 80.5 -> "80.50 CHF" */
function chfExact(n) {
    const rounded = Math.round(n * 100) / 100;
    const hasCents = Math.abs(rounded % 1) > 0.001;
    return rounded.toLocaleString("de-CH", {
        minimumFractionDigits: hasCents ? 2 : 0,
        maximumFractionDigits: 2
    }) + " CHF";
}

/* Short date in the UI language, e.g. "28. Nov. 2026" */
function formatShortDate(isoDate) {
    if (!isoDate) return "";
    const d = new Date(isoDate + "T12:00:00");
    return d.toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" });
}

/* Relative time from an ISO date, e.g. "vor 3 Tagen" / "3 days ago" */
function relativeWhen(isoDate) {
    const today = new Date(todayIso() + "T12:00:00");
    const then = new Date(isoDate + "T12:00:00");
    const days = Math.round((then - today) / (1000 * 60 * 60 * 24));
    const rtf = new Intl.RelativeTimeFormat(getLocale(), { numeric: "auto" });
    if (Math.abs(days) < 30) return rtf.format(days, "day");
    if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30.44), "month");
    return rtf.format(Math.round(days / 365), "year");
}

/* Escape user input before putting it into HTML */
function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/* Calculate the monthly deposit needed to reach the target date */
function requiredMonthly(goal, saved) {
    if (!goal.targetDate) return null;

    const targetDate = new Date(goal.targetDate);
    const rest = goal.target - saved;

    if (rest <= 0) return 0;

    // Count from the start date (or today) until the target date
    let startDate = new Date();
    if (isGoalInFuture(goal)) {
        startDate = new Date(goal.startDate);
    }

    const diffMs = targetDate - startDate;
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    const diffMonths = Math.ceil(diffDays / 30.44);

    if (diffMonths <= 0) return null;

    return Math.ceil(rest / diffMonths);
}

/* How much is currently saved for a goal? Sums the
   balances of all accounts linked to this goal. */
function savedForGoal(goalId) {
    return accounts
        .filter(a => a.goalId === goalId)
        .reduce((summe, a) => summe + a.amount, 0);
}

/* Calculate the expected date the goal is reached (as a Date object) */
function getReachDate(goal, saved) {
    const rest = goal.target - saved;
    if (rest <= 0) return new Date(0);
    if (goal.monthly <= 0) return new Date(8640000000000000);

    const monate = Math.ceil(rest / goal.monthly);
    const datum = new Date();
    datum.setMonth(datum.getMonth() + monate);
    return datum;
}

/* Check whether a goal is active (start date reached or not set) */
function isGoalActive(goal) {
    if (!goal.startDate) return true;

    const today = new Date();
    const startDate = new Date(goal.startDate);

    return today >= startDate;
}

/* Check whether a goal still lies in the future (before its start date) */
function isGoalInFuture(goal) {
    if (!goal.startDate) return false;

    const today = new Date();
    const startDate = new Date(goal.startDate);

    return today < startDate;
}

/* Check whether the start date badge should be shown */
function shouldShowStartDateIcon(goal) {
    if (!goal.startDate) return false;

    const today = new Date();
    const startDate = new Date(goal.startDate);

    // Show the badge if the goal is in the future OR we are in the start month
    if (today < startDate) return true;

    // Check whether we are in the same month/year as the start date
    if (today.getMonth() === startDate.getMonth() && today.getFullYear() === startDate.getFullYear()) {
        return true;
    }

    return false;
}

/* Calculate the expected reach date based on the monthly
   deposit and return a ready-to-display text. */
function reachText(goal, saved) {
    const rest = goal.target - saved;

    if (rest <= 0) return t("goal.reached");
    if (goal.monthly <= 0) return t("goal.noMonthly");

    // Calculate the reach date, honouring forecast overrides
    let reachDate = null;
    let hasPrognose = false;
    let startingPoint = new Date();
    if (isGoalInFuture(goal)) {
        startingPoint = new Date(goal.startDate);
    }

    if (goal.prognoseOverrides && Object.keys(goal.prognoseOverrides).length > 0) {
        hasPrognose = true;
        let plannedAmount = saved;
        let monthCount = 0;
        const maxMonths = 240; // Max 20 years

        const checkMonth = new Date(startingPoint);
        checkMonth.setDate(1);
        checkMonth.setHours(0, 0, 0, 0);

        while (plannedAmount < goal.target && monthCount < maxMonths) {
            monthCount++;
            const monthlyAmount = goal.prognoseOverrides[monthCount] || goal.monthly;
            plannedAmount += monthlyAmount;

            if (plannedAmount < goal.target) {
                checkMonth.setMonth(checkMonth.getMonth() + 1);
            }
        }

        reachDate = new Date(checkMonth);
    } else {
        // Default calculation without forecast overrides
        const monate = Math.ceil(rest / goal.monthly);
        reachDate = new Date(startingPoint);
        reachDate.setMonth(reachDate.getMonth() + monate);
    }

    const locale = currentLanguage === "en" ? "en-US" : currentLanguage === "fr" ? "fr-FR" : "de-DE";
    const monatsName = reachDate.toLocaleDateString(locale, { month: "long", year: "numeric" });

    // Calculate the duration
    const diffMs = reachDate - startingPoint;
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    const diffMonths = Math.ceil(diffDays / 30.44);

    const jahre = Math.floor(diffMonths / 12);
    const restMonate = diffMonths % 12;
    let dauer = "";
    if (jahre > 0) dauer += jahre + " " + (jahre === 1 ? t("time.year") : t("time.years"));
    if (jahre > 0 && restMonate > 0) dauer += " ";
    if (restMonate > 0) dauer += restMonate + " " + (restMonate === 1 ? t("time.month") : t("time.months"));
    if (dauer === "") dauer = t("time.lessThanMonth");

    let result = t("goal.reachText") + " " + monatsName + " (" + t("time.in") + " " + dauer + ")";
    if (hasPrognose) {
        result += " 📊";
    }

    return result;
}

/* =========================================================
   3. MODALS
   ========================================================= */
function openEditModal(id) {
    editingGoalId = id;
    const goal = goals.find(g => g.id === id);
    if (!goal) return;

    document.getElementById("edit-name").value = goal.name;
    document.getElementById("edit-target").value = goal.target;
    document.getElementById("edit-monthly").value = goal.monthly;

    // Extract month/year from targetDate
    if (goal.targetDate) {
        const date = new Date(goal.targetDate);
        const month = date.getMonth() + 1;
        const year = date.getFullYear();
        document.getElementById("edit-month").value = month;
        document.getElementById("edit-year").value = year;
        const monthNames = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
        document.getElementById("edit-date-btn").textContent = `${monthNames[month - 1]} ${year}`;
    } else {
        document.getElementById("edit-month").value = "";
        document.getElementById("edit-year").value = "";
        document.getElementById("edit-date-btn").textContent = t("editGoal.selectTargetDate");
    }

    // Extract month/year from startDate
    if (goal.startDate) {
        const startDate = new Date(goal.startDate);
        const startMonth = startDate.getMonth() + 1;
        const startYear = startDate.getFullYear();
        document.getElementById("edit-start-month").value = startMonth;
        document.getElementById("edit-start-year").value = startYear;
        const monthNames = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
        document.getElementById("edit-start-date-btn").textContent = `${monthNames[startMonth - 1]} ${startYear}`;
    } else {
        document.getElementById("edit-start-month").value = "";
        document.getElementById("edit-start-year").value = "";
        document.getElementById("edit-start-date-btn").textContent = t("editGoal.noStartDate");
    }

    const primaryAccount = accounts.find(a => a.goalId === id);
    document.getElementById("edit-account-name-input").value = primaryAccount ? primaryAccount.name : "";

    // Load category
    if (goal.category) {
        // Check whether it is a predefined category
        const predefinedCategories = ["steuern", "kamera", "pc", "velo", "auto", "ferien"];
        if (predefinedCategories.includes(goal.category)) {
            document.getElementById("edit-category").value = goal.category;
            document.getElementById("edit-category-custom").value = "";
        } else {
            // Custom category
            document.getElementById("edit-category").value = "";
            document.getElementById("edit-category-custom").value = goal.category;
        }
    } else {
        document.getElementById("edit-category").value = "";
        document.getElementById("edit-category-custom").value = "";
    }

    // Load icon, tags and notes
    document.getElementById("edit-icon").value = goal.icon || "";
    if (goal.icon) {
        const iconBtn = document.querySelector(`.icon-btn-edit[data-icon="${goal.icon}"]`);
        if (iconBtn) {
            selectEditIcon(goal.icon, iconBtn);
        }
    }
    document.getElementById("edit-tags").value = goal.tags ? goal.tags.join(", ") : "";
    document.getElementById("edit-notes").value = goal.notes ? goal.notes : "";

    document.getElementById("edit-modal").classList.remove("hidden");
}

function closeEditModal() {
    document.getElementById("edit-modal").classList.add("hidden");
    editingGoalId = null;
}

// Close the edit modal when clicking outside of it
document.getElementById("edit-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closeEditModal();
    }
});

function openDepositModal(id) {
    depositingGoalId = id;
    const goal = goals.find(g => g.id === id);
    if (!goal) return;

    // Check whether the goal is already active
    if (!isGoalActive(goal)) {
        const startDate = new Date(goal.startDate);
        const locale = currentLanguage === "en" ? "en-US" : currentLanguage === "fr" ? "fr-FR" : "de-DE";
        const formattedDate = startDate.toLocaleDateString(locale, { month: "long", year: "numeric" });
        const alertMsg = currentLanguage === "en"
            ? `⏳ This goal will only be active from ${formattedDate}. Deposits are only possible then.`
            : currentLanguage === "fr"
            ? `⏳ Cet objectif ne sera actif qu'à partir de ${formattedDate}. Les dépôts ne sont possibles qu'à ce moment-là.`
            : `⏳ Dieses Ziel wird erst ab ${formattedDate} aktiv. Einzahlungen sind erst dann möglich.`;
        alert(alertMsg);
        return;
    }

    document.getElementById("deposit-goal-icon").textContent = goal.icon || "💰";
    document.getElementById("deposit-goal-name").textContent = goal.name;

    const saved = savedForGoal(goal.id);
    const pct = goal.target > 0 ? Math.min((saved / goal.target) * 100, 100) : 0;
    document.getElementById("deposit-current-value").textContent = chf(saved) + " / " + chf(goal.target);
    document.getElementById("deposit-current-bar").style.width = pct + "%";

    // Quick amount chips: they fill in the amount, the user confirms with the button
    const chips = document.getElementById("deposit-buttons");
    chips.innerHTML = "";
    const quickAmounts = [];
    if (goal.monthly > 0) quickAmounts.push({ amount: goal.monthly, label: t("deposit.monthlyChip") + " · " + chf(goal.monthly), monthly: true });
    [50, 100, 200, 500, 1000].forEach(amount => quickAmounts.push({ amount, label: chf(amount) }));

    quickAmounts.forEach(chip => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "deposit-chip" + (chip.monthly ? " deposit-chip-monthly" : "");
        btn.textContent = chip.label;
        btn.dataset.amount = chip.amount;
        btn.onclick = () => {
            document.getElementById("deposit-amount").value = chip.amount;
            updateDepositPreview();
        };
        chips.appendChild(btn);
    });

    const dateInput = document.getElementById("deposit-date");
    dateInput.value = todayIso();
    dateInput.max = todayIso();
    document.getElementById("deposit-amount").value = "";
    document.getElementById("deposit-comment").value = "";
    updateDepositPreview();

    document.getElementById("deposit-modal").classList.remove("hidden");
    setTimeout(() => document.getElementById("deposit-amount").focus(), 0);
}

/* Update the preview (new balance, available money, warning) while typing */
function updateDepositPreview() {
    const goal = goals.find(g => g.id === depositingGoalId);
    if (!goal) return;

    const amount = Number(document.getElementById("deposit-amount").value) || 0;
    const preview = document.getElementById("deposit-preview");
    const warning = document.getElementById("deposit-warning");
    const submit = document.getElementById("deposit-submit");

    // Highlight the chip that matches the entered amount
    document.querySelectorAll("#deposit-buttons .deposit-chip").forEach(btn => {
        btn.classList.toggle("active", Number(btn.dataset.amount) === amount);
    });

    if (amount <= 0) {
        preview.classList.add("hidden");
        warning.classList.add("hidden");
        submit.textContent = t("deposit.submitEmpty");
        return;
    }

    const saved = savedForGoal(goal.id);
    const newSaved = saved + amount;
    const pct = goal.target > 0 ? (newSaved / goal.target) * 100 : 0;
    const availableAfter = availableMoney - amount;

    preview.innerHTML =
        '<div class="deposit-preview-row">' +
            '<span>' + t("deposit.newState") + '</span>' +
            '<strong>' + chf(newSaved) + ' / ' + chf(goal.target) + ' <em>(' + Math.round(pct) + '%)</em></strong>' +
        '</div>' +
        '<div class="bar"><span style="width:' + Math.min(pct, 100) + '%"></span></div>' +
        '<div class="deposit-preview-row deposit-preview-sub">' +
            '<span>' + t("deposit.availableAfter") + '</span>' +
            '<span class="' + (availableAfter < 0 ? "negative" : "") + '">' + chf(availableAfter) + '</span>' +
        '</div>' +
        (saved < goal.target && newSaved >= goal.target ? '<div class="deposit-preview-goal">' + t("deposit.reachesGoal") + '</div>' : '');
    preview.classList.remove("hidden");

    if (amount > availableMoney) {
        warning.textContent = "⚠️ " + tf("deposit.warnExceeds", { available: chf(availableMoney) });
        warning.classList.remove("hidden");
    } else {
        warning.classList.add("hidden");
    }

    submit.textContent = tf("deposit.submit", { amount: chfExact(amount) });
}

function closeDepositModal() {
    document.getElementById("deposit-modal").classList.add("hidden");
    depositingGoalId = null;
}

document.getElementById("deposit-amount").addEventListener("input", updateDepositPreview);

// Close the deposit modal when clicking outside of it
document.getElementById("deposit-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closeDepositModal();
    }
});

function openEditAccountModal(id) {
    editingAccountId = id;
    const account = accounts.find(a => a.id === id);
    if (!account) return;

    document.getElementById("edit-account-name").value = account.name;
    document.getElementById("edit-account-modal").classList.remove("hidden");
}

function closeEditAccountModal() {
    document.getElementById("edit-account-modal").classList.add("hidden");
    editingAccountId = null;
}

// Close the edit account modal when clicking outside of it
document.getElementById("edit-account-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closeEditAccountModal();
    }
});

function openDatePicker(mode, dateType = 'target') {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    let month = currentMonth;
    let year = currentYear;

    // If a date has already been selected, start from it
    if (mode === "goal") {
        if (dateType === 'target') {
            month = Number(document.getElementById("g-month").value) || currentMonth;
            year = Number(document.getElementById("g-year").value) || currentYear;
        } else if (dateType === 'start') {
            month = Number(document.getElementById("g-start-month").value) || currentMonth;
            year = Number(document.getElementById("g-start-year").value) || currentYear;
        }
    } else if (mode === "edit") {
        if (dateType === 'target') {
            month = Number(document.getElementById("edit-month").value) || currentMonth;
            year = Number(document.getElementById("edit-year").value) || currentYear;
        } else if (dateType === 'start') {
            month = Number(document.getElementById("edit-start-month").value) || currentMonth;
            year = Number(document.getElementById("edit-start-year").value) || currentYear;
        }
    }

    // Generate years (2020-2100)
    const yearPicker = document.getElementById("year-picker");
    yearPicker.innerHTML = "";
    for (let y = 2020; y <= 2100; y++) {
        const div = document.createElement("div");
        div.textContent = y;
        div.className = y === year ? "picker-selected" : "";
        div.style.padding = "10px; text-align: center; cursor: pointer;";
        div.onclick = () => selectYear(y);
        yearPicker.appendChild(div);
    }

    // Generate months
    const monthPicker = document.getElementById("month-picker");
    monthPicker.innerHTML = "";
    const monthNames = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
    for (let m = 1; m <= 12; m++) {
        const div = document.createElement("div");
        div.textContent = monthNames[m - 1];
        div.className = m === month ? "picker-selected" : "";
        div.style.padding = "10px; text-align: center; cursor: pointer;";
        div.onclick = () => selectMonth(m);
        monthPicker.appendChild(div);
    }

    // Remember the mode and the date type
    document.getElementById("date-picker-modal").dataset.mode = mode;
    document.getElementById("date-picker-modal").dataset.dateType = dateType;
    document.getElementById("date-picker-modal").classList.remove("hidden");

    // Scroll to the selected values
    yearPicker.scrollTop = (year - 2020) * 30 - 60;
    monthPicker.scrollTop = (month - 1) * 30 - 60;
}

let selectedYear = null;
let selectedMonth = null;

function selectYear(y) {
    selectedYear = y;
    document.querySelectorAll("#year-picker div").forEach(d => d.className = "");
    document.querySelectorAll("#year-picker div")[y - 2020].className = "picker-selected";
}

function selectMonth(m) {
    selectedMonth = m;
    document.querySelectorAll("#month-picker div").forEach(d => d.className = "");
    document.querySelectorAll("#month-picker div")[m - 1].className = "picker-selected";
}

function confirmDatePicker() {
    const mode = document.getElementById("date-picker-modal").dataset.mode;
    const dateType = document.getElementById("date-picker-modal").dataset.dateType || 'target';

    if (mode === "goal") {
        if (dateType === 'target') {
            document.getElementById("g-month").value = selectedMonth || new Date().getMonth() + 1;
            document.getElementById("g-year").value = selectedYear || new Date().getFullYear();
        } else if (dateType === 'start') {
            document.getElementById("g-start-month").value = selectedMonth || new Date().getMonth() + 1;
            document.getElementById("g-start-year").value = selectedYear || new Date().getFullYear();
        }
        updateDatePickerBtn("goal", dateType);
    } else if (mode === "edit") {
        if (dateType === 'target') {
            document.getElementById("edit-month").value = selectedMonth || new Date().getMonth() + 1;
            document.getElementById("edit-year").value = selectedYear || new Date().getFullYear();
        } else if (dateType === 'start') {
            document.getElementById("edit-start-month").value = selectedMonth || new Date().getMonth() + 1;
            document.getElementById("edit-start-year").value = selectedYear || new Date().getFullYear();
        }
        updateDatePickerBtn("edit", dateType);
    }
    closeDatePicker();
}

function closeDatePicker() {
    document.getElementById("date-picker-modal").classList.add("hidden");
    selectedYear = null;
    selectedMonth = null;
}

// Close the date picker modal when clicking outside of it
document.getElementById("date-picker-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closeDatePicker();
    }
});

function updateDatePickerBtn(mode, dateType = 'target') {
    const monthNames = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
    if (mode === "goal") {
        if (dateType === 'target') {
            const m = Number(document.getElementById("g-month").value);
            const y = Number(document.getElementById("g-year").value);
            if (m && y) {
                document.getElementById("g-date-btn").textContent = `${monthNames[m - 1]} ${y}`;
            }
        } else if (dateType === 'start') {
            const m = Number(document.getElementById("g-start-month").value);
            const y = Number(document.getElementById("g-start-year").value);
            if (m && y) {
                document.getElementById("g-start-date-btn").textContent = `${monthNames[m - 1]} ${y}`;
            }
        }
    } else if (mode === "edit") {
        if (dateType === 'target') {
            const m = Number(document.getElementById("edit-month").value);
            const y = Number(document.getElementById("edit-year").value);
            if (m && y) {
                document.getElementById("edit-date-btn").textContent = `${monthNames[m - 1]} ${y}`;
            }
        } else if (dateType === 'start') {
            const m = Number(document.getElementById("edit-start-month").value);
            const y = Number(document.getElementById("edit-start-year").value);
            if (m && y) {
                document.getElementById("edit-start-date-btn").textContent = `${monthNames[m - 1]} ${y}`;
            }
        }
    }
}

function openAddAccountModal() {
    document.getElementById("add-account-modal").classList.remove("hidden");
}

function closeAddAccountModal() {
    document.getElementById("add-account-modal").classList.add("hidden");
    document.getElementById("account-form").reset();
}

// Close the add account modal when clicking outside of it
document.getElementById("add-account-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closeAddAccountModal();
    }
});

function closeTransactionEditModal() {
    document.getElementById("trans-edit-modal").classList.add("hidden");
    editingTransactionGoalId = null;
    editingDepositId = null;
}

// Close the transaction edit modal when clicking outside of it
document.getElementById("trans-edit-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closeTransactionEditModal();
    }
});

function openPrognoseModal(goalId) {
    prognoseGoalId = goalId;
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return;

    // Load saved overrides
    prognoseMonthlyOverrides = goal.prognoseOverrides ? { ...goal.prognoseOverrides } : {};

    const saved = savedForGoal(goalId);
    document.getElementById("prognose-goal-name").textContent = goal.name;
    document.getElementById("prognose-target-display").textContent = chf(goal.target);
    document.getElementById("prognose-saved-display").textContent = chf(saved);

    // Translate the modal table headers
    updatePageText();

    updatePrognose();
    document.getElementById("prognose-modal").classList.remove("hidden");
}

function updatePrognose() {
    if (!prognoseGoalId) return;

    const goal = goals.find(g => g.id === prognoseGoalId);
    if (!goal) return;

    const saved = savedForGoal(prognoseGoalId);
    const table = document.getElementById("prognose-table");
    table.innerHTML = "";

    // The forecast starts today or at the start date, whichever is later
    let startDate = new Date();
    if (goal.startDate) {
        const checkStartDate = new Date(goal.startDate);
        if (startDate < checkStartDate) {
            startDate = checkStartDate;
        }
    }

    let currentMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    let plannedAmount = 0;
    let monthCount = 0;
    const maxMonths = 60; // Max 5 years

    while (plannedAmount < goal.target && monthCount < maxMonths) {
        monthCount++;

        // Check whether a custom amount exists for this month
        const monthlyAmount = prognoseMonthlyOverrides[monthCount] || goal.monthly;
        plannedAmount += monthlyAmount;

        const locale = currentLanguage === "en" ? "en-US" : currentLanguage === "fr" ? "fr-FR" : "de-DE";
        const monthName = currentMonth.toLocaleDateString(locale, { month: "long", year: "numeric" });
        const isCurrentMonth = monthCount === 1;
        const isGoalReached = plannedAmount >= goal.target;
        const progress = Math.round((plannedAmount / goal.target) * 100);
        const isCustom = prognoseMonthlyOverrides[monthCount] !== undefined;

        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid rgba(71, 85, 105, 0.2)";
        if (isGoalReached) tr.style.background = "rgba(16, 185, 129, 0.1)";

        tr.innerHTML =
            '<td style="padding: 8px; font-weight: 600;">' + monthName + (isCurrentMonth ? ' ' + t("msg.today") : '') + '</td>' +
            '<td style="text-align: right; padding: 8px;">' + chf(plannedAmount) + '</td>' +
            '<td style="text-align: right; padding: 8px; color: var(--muted);">' + chf(Math.min(saved, plannedAmount)) + '</td>' +
            '<td style="text-align: right; padding: 8px; cursor: pointer; background: ' + (isCustom ? 'rgba(14, 165, 233, 0.15)' : 'transparent') + '; border-radius: 4px;" onclick="openPrognoseEditModal(' + monthCount + ')">' +
            '<span style="font-weight: 600; color: ' + (isGoalReached ? 'var(--success)' : 'var(--accent)') + ';">' +
            chf(monthlyAmount) + (isCustom ? ' ✎' : '') +
            '</span></td>';

        table.appendChild(tr);

        currentMonth.setMonth(currentMonth.getMonth() + 1);
    }
}

function openPrognoseEditModal(monthIndex) {
    prognoseEditMonth = monthIndex;
    const goal = goals.find(g => g.id === prognoseGoalId);
    if (!goal) return;

    const today = new Date();
    const editMonth = new Date(today.getFullYear(), today.getMonth() + (monthIndex - 1), 1);
    const locale = currentLanguage === "en" ? "en-US" : currentLanguage === "fr" ? "fr-FR" : "de-DE";
    const monthName = editMonth.toLocaleDateString(locale, { month: "long", year: "numeric" });

    document.getElementById("prognose-edit-month").textContent = monthName;
    const currentAmount = prognoseMonthlyOverrides[monthIndex] || goal.monthly;
    document.getElementById("prognose-edit-amount").value = currentAmount;

    const modal = document.getElementById("prognose-edit-modal");
    modal.classList.remove("hidden");

    // Scroll the modal into view
    setTimeout(() => {
        const inputField = document.getElementById("prognose-edit-amount");
        inputField.focus();
        inputField.select();
        modal.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
}

function savePrognoseEdit() {
    if (prognoseEditMonth === null) return;

    const amount = Number(document.getElementById("prognose-edit-amount").value) || 0;
    if (amount >= 0) {
        if (amount === 0) {
            delete prognoseMonthlyOverrides[prognoseEditMonth];
        } else {
            prognoseMonthlyOverrides[prognoseEditMonth] = amount;
        }
    }

    closePrognoseEditModal();
    updatePrognose();
}

function closePrognoseEditModal() {
    document.getElementById("prognose-edit-modal").classList.add("hidden");
    prognoseEditMonth = null;
}

// Close the forecast edit modal when clicking outside of it
document.getElementById("prognose-edit-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closePrognoseEditModal();
    }
});

function closePrognoseModal() {
    document.getElementById("prognose-modal").classList.add("hidden");
    prognoseGoalId = null;
}

// Close the forecast modal when clicking outside of it
document.getElementById("prognose-modal").addEventListener("click", function(e) {
    if (e.target === this) {
        closePrognoseModal();
    }
});

function savePrognose() {
    if (!prognoseGoalId) return;

    const goal = goals.find(g => g.id === prognoseGoalId);
    if (!goal) return;

    // Store the overrides on the goal
    if (Object.keys(prognoseMonthlyOverrides).length > 0) {
        goal.prognoseOverrides = { ...prognoseMonthlyOverrides };
    } else {
        delete goal.prognoseOverrides;
    }

    save();
    render();
    alert("Prognose gespeichert! ✅");
}

function resetPrognose() {
    if (!prognoseGoalId) return;

    if (confirm("Möchtest du die Prognose wirklich auf Standard zurücksetzen?")) {
        const goal = goals.find(g => g.id === prognoseGoalId);
        if (goal) {
            delete goal.prognoseOverrides;
            prognoseMonthlyOverrides = {};
            save();
            updatePrognose();
            alert("Prognose zurückgesetzt! 🔄");
        }
    }
}

function saveTransactionEdit() {
    if (editingDepositId === null) return;

    const found = findDeposit(editingDepositId);
    if (!found) return;
    const { account, deposit } = found;

    const newAmount = Number(document.getElementById("trans-edit-amount").value) || 0;
    const newDate = document.getElementById("trans-edit-date").value;
    const newComment = document.getElementById("trans-edit-comment").value.trim();

    if (newAmount <= 0) {
        alert(t("history.amountInvalid"));
        return;
    }

    // Changing the amount moves the difference from/to the available money
    availableMoney -= newAmount - deposit.amount;

    deposit.amount = newAmount;
    deposit.date = newDate || deposit.date;
    if (newComment) {
        deposit.comment = newComment;
    } else {
        delete deposit.comment;
    }
    recalcAccount(account);

    save();
    closeTransactionEditModal();
    render();
}

function depositMonthly(goalId) {
    const goal = goals.find(g => g.id === goalId);
    if (!goal || goal.monthly <= 0) return;

    // Check whether the goal is already active
    if (!isGoalActive(goal)) {
        const startDate = new Date(goal.startDate);
        const locale = currentLanguage === "en" ? "en-US" : currentLanguage === "fr" ? "fr-FR" : "de-DE";
        const formattedDate = startDate.toLocaleDateString(locale, { month: "long", year: "numeric" });
        const alertMsg = currentLanguage === "en"
            ? `⏳ This goal will only be active from ${formattedDate}. Deposits are only possible then.`
            : currentLanguage === "fr"
            ? `⏳ Cet objectif ne sera actif qu'à partir de ${formattedDate}. Les dépôts ne sont possibles qu'à ce moment-là.`
            : `⏳ Dieses Ziel wird erst ab ${formattedDate} aktiv. Einzahlungen sind erst dann möglich.`;
        alert(alertMsg);
        return;
    }

    if (addDeposit(goalId, goal.monthly, todayIso(), "")) {
        save();
        render();
    }
}

/* =========================================================
   4. SORTING
   ========================================================= */
function getSortedGoals() {
    let sorted = [...goals];

    // Filter by category
    if (selectedCategory) {
        sorted = sorted.filter(g => g.category === selectedCategory);
    }

    if (sortMode === "progress") {
        sorted.sort((a, b) => {
            const savedA = savedForGoal(a.id);
            const savedB = savedForGoal(b.id);
            const pctA = a.target > 0 ? (savedA / a.target) * 100 : 0;
            const pctB = b.target > 0 ? (savedB / b.target) * 100 : 0;
            return pctB - pctA;
        });
    } else if (sortMode === "date") {
        sorted.sort((a, b) => {
            const savedA = savedForGoal(a.id);
            const savedB = savedForGoal(b.id);
            const dateA = getReachDate(a, savedA);
            const dateB = getReachDate(b, savedB);
            return dateA.getTime() - dateB.getTime();
        });
    }

    return sorted;
}

/* =========================================================
   5. RENDERING (build the page from the data)
   ========================================================= */
function updateCategoryFilter() {
    const filterSelect = document.getElementById("filter-category");
    const currentValue = filterSelect.value;

    // Collect all unique categories from the goals
    const categories = new Set();
    goals.forEach(g => {
        if (g.category) {
            categories.add(g.category);
        }
    });

    // Sort the categories
    const sortedCategories = Array.from(categories).sort();

    // Fill the dropdown
    filterSelect.innerHTML = '<option value="">' + t("myGoals.categoryAll") + '</option>';
    sortedCategories.forEach(cat => {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat.charAt(0).toUpperCase() + cat.slice(1);
        filterSelect.appendChild(opt);
    });

    // Keep the selected value
    filterSelect.value = currentValue;
}

function updateAccountSelect() {
    const accountSelect = document.getElementById("g-account-select");
    const currentValue = accountSelect.value;

    // Collect all unique account names
    const uniqueAccounts = new Map();
    accounts.forEach(acc => {
        if (!uniqueAccounts.has(acc.name)) {
            uniqueAccounts.set(acc.name, acc);
        }
    });

    // Sort accounts by name
    const sortedAccounts = Array.from(uniqueAccounts.values()).sort((a, b) => a.name.localeCompare(b.name));

    // Fill the dropdown
    accountSelect.innerHTML = '<option value="">' + t("newGoal.newAccount") + '</option>';
    sortedAccounts.forEach(acc => {
        const opt = document.createElement("option");
        opt.value = acc.name;
        opt.textContent = acc.name;
        accountSelect.appendChild(opt);
    });

    // Keep the selected value
    accountSelect.value = currentValue;
}

function render() {
    // Translate all texts with data-i18n
    updatePageText();

    const availableMoneyInput = document.getElementById("available-money");
    if (availableMoneyInput) {
        availableMoneyInput.value = availableMoney;
        updateAvailableMoneyDisplay();
    }

    updateCategoryFilter();
    updateAccountSelect();

    const goalList = document.getElementById("goal-list");
    const accountList = document.getElementById("account-list");
    const goalSelect = document.getElementById("a-goal");

    /* ---- Goals ---- */
    goalList.innerHTML = "";
    if (goals.length === 0) {
        goalList.innerHTML = '<p class="empty">' + t("empty.noGoals") + '</p>';
    }

    const sortedGoals = getSortedGoals();

    if (goalViewMode === "list") {
        // List view - compact with progress bar
        sortedGoals.forEach(goal => {
            const saved = savedForGoal(goal.id);
            let prozent = goal.target > 0 ? (saved / goal.target) * 100 : 0;
            if (prozent > 100) prozent = 100;

            const reachDate = getReachDate(goal, saved);
            const reachMonth = reachDate.toLocaleDateString("de-CH", { month: "short", year: "numeric" });

            const div = document.createElement("div");
            div.style.cssText = "padding: 8px 12px; border-bottom: 1px solid var(--border); font-size: 12px;";
            div.innerHTML =
                '<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">' +
                '<span style="flex: 1; display: flex; align-items: center; gap: 6px;">' +
                (goal.icon ? '<span style="font-size: 16px;">' + goal.icon + '</span>' : '') +
                '<span>' + goal.name + '</span>' +
                '</span>' +
                '<span style="color: var(--muted); font-size: 10px; margin-right: 8px;">' + chf(saved) + ' / ' + chf(goal.target) + '</span>' +
                '<span style="color: var(--accent); font-weight: 700; font-size: 12px; min-width: 28px; text-align: right;">' + Math.round(prozent) + '%</span>' +
                '</div>' +
                '<div style="display: flex; gap: 8px; align-items: center; margin-bottom: 4px;">' +
                '<div style="width: 100%; height: 4px; background: var(--track); border-radius: 2px; overflow: hidden;">' +
                '<div style="height: 100%; background: linear-gradient(90deg, var(--accent) 0%, var(--accent-dark) 100%); width: ' + prozent + '%;"></div>' +
                '</div>' +
                '<span style="color: var(--muted); font-size: 10px; white-space: nowrap;">📅 ' + reachMonth + '</span>' +
                '</div>';
            goalList.appendChild(div);
        });
    } else {
        // Detail view - with all details
        sortedGoals.forEach(goal => {
            const saved = savedForGoal(goal.id);
            let prozent = goal.target > 0 ? (saved / goal.target) * 100 : 0;
            if (prozent > 100) prozent = 100;
            const fertig = saved >= goal.target;
            const isActive = isGoalActive(goal);

            const div = document.createElement("div");
            div.className = "goal" + (fertig ? " done" : "") + (!isActive ? " inactive" : "");
            div.draggable = true;
            div.dataset.goalId = goal.id;

            const tagsHtml = goal.tags && goal.tags.length > 0
                ? goal.tags.map(t => '<span style="display: inline-block; background: rgba(14, 165, 233, 0.2); color: var(--accent); padding: 2px 8px; border-radius: 12px; font-size: 10px; font-weight: 600; margin-left: 4px;">' + t + '</span>').join('')
                : '';

            const isExpanded = expandedNotes[goal.id] || false;
            const notesHtml = goal.notes
                ? '<div style="margin-top: 8px; padding: 8px; background: rgba(71, 85, 105, 0.2); border-radius: 6px; font-size: 11px; color: var(--muted); line-height: 1.4; cursor: pointer;" onclick="toggleNotes(' + goal.id + ')">' +
                  (isExpanded
                    ? '💬 ' + goal.notes + '<div style="font-size: 10px; margin-top: 4px; color: var(--accent);">▼ ' + t("goal.hideNotes") + '</div>'
                    : '<span style="color: var(--accent); font-weight: 600;">▶ ' + t("goal.showNotes") + '</span>'
                  ) +
                  '</div>'
                : '';

            const goalAccounts = accounts.filter(acc => acc.goalId === goal.id);
            const accountsHtml = goalAccounts.length > 0
                ? '<div style="margin-top: 6px; font-size: 11px; color: var(--muted);">🏦 ' + goalAccounts.map(acc => acc.name).join(', ') + '</div>'
                : '';

            // Show the start date if the goal is in the future or has just become active
            let statusHtml = '';
            if (shouldShowStartDateIcon(goal)) {
                const startDate = new Date(goal.startDate);
                const locale = currentLanguage === "en" ? "en-US" : currentLanguage === "fr" ? "fr-FR" : "de-DE";
                const formattedDate = startDate.toLocaleDateString(locale, { month: "short", year: "numeric" });
                statusHtml = '<span style="font-size: 11px; color: var(--warning); background: rgba(234, 179, 8, 0.2); padding: 2px 8px; border-radius: 8px; margin-left: 4px;">⏳ ' + t("msg.startFrom") + ' ' + formattedDate + '</span>';
            }

            div.innerHTML =
                '<div class="goal-top">' +
                '<div style="display: flex; align-items: center; flex: 1; flex-wrap: wrap; gap: 4px;">' +
                (goal.icon ? '<span style="font-size: 18px; margin-right: 4px;">' + goal.icon + '</span>' : '') +
                '<span class="goal-name">' + goal.name + '</span>' +
                (goalAccounts.length > 0 ? '<span style="font-size: 11px; color: var(--muted); background: rgba(71, 85, 105, 0.2); padding: 2px 8px; border-radius: 8px; margin-left: 4px;">🏦 ' + goalAccounts.map(acc => acc.name).join(', ') + '</span>' : '') +
                statusHtml +
                tagsHtml +
                '</div>' +
                '<span class="goal-pct">' + Math.round(prozent) + ' %</span>' +
                '</div>' +
                '<div class="goal-amounts">' + chf(saved) + ' ' + t("msg.from") + ' ' + chf(goal.target) + '</div>' +
                '<div class="bar"><span style="width:' + prozent + '%"></span></div>' +
                '<div class="goal-foot">' +
                '<span>' + chf(goal.monthly) + ' ' + t("goal.perMonth") + '</span>' +
                '<span class="reach">' + reachText(goal, saved) + '</span>' +
                '</div>' +
                (goal.targetDate ? (function() {
                    const isDateExpanded = expandedDates[goal.id] || false;
                    const req = requiredMonthly(goal, saved);
                    let dateInfo = '<div style="margin-top: 8px; padding: 8px; background: rgba(71, 85, 105, 0.2); border-radius: 6px; font-size: 11px; color: var(--muted); line-height: 1.4; cursor: pointer;" onclick="toggleDate(' + goal.id + ')">';

                    if (isDateExpanded) {
                        let dateText = formatDate(goal.targetDate);
                        if (req !== null) {
                            dateText += ' (' + chf(req) + t("goal.monthlyNeeded") + ')';
                        } else {
                            dateText += ' (' + t("goal.pastDeadline") + ')';
                        }
                        dateInfo += '📅 ' + dateText + '<div style="font-size: 10px; margin-top: 4px; color: var(--accent);">▼ ' + t("goal.hideDate") + '</div>';
                    } else {
                        dateInfo += '<span style="color: var(--accent); font-weight: 600;">▶ ' + t("goal.showDate") + '</span>';
                    }

                    dateInfo += '</div>';
                    return dateInfo;
                })() : '') +
                notesHtml +
                renderHistoryHtml(goal) +
                '<div class="goal-actions">' +
                '<button class="action-btn" onclick="openDepositModal(' + goal.id + ')" ' + (!isActive ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : '') + '>' + t("goal.deposit") + '</button>' +
                (goal.monthly > 0 ? '<button class="action-btn" style="padding: 6px 10px; font-size: 11px; background: rgba(16, 185, 129, 0.1); border: 1px solid var(--success); color: var(--success);" title="' + t("goal.monthly") + '" onclick="depositMonthly(' + goal.id + ')" ' + (!isActive ? 'disabled style="opacity: 0.5; cursor: not-allowed;"' : '') + '>' + chf(goal.monthly) + '</button>' : '') +
                '<button class="del" style="padding: 4px 6px; font-size: 10px;" title="' + t("goal.forecast") + '" onclick="openPrognoseModal(' + goal.id + ')">📈</button>' +
                '<button class="del" style="padding: 4px 6px; font-size: 10px;" title="' + t("goal.edit") + '" onclick="openEditModal(' + goal.id + ')">✎</button>' +
                '<button class="del" style="padding: 4px 6px; font-size: 10px;" title="' + t("goal.delete") + '" onclick="deleteGoal(' + goal.id + ')">🗑</button>' +
                '</div>';
            goalList.appendChild(div);
        });
    }

    // Enable drag and drop only in the detail view
    if (goalViewMode === "normal") {
        setupDragAndDrop();
    }

    /* ---- Fill the goal dropdown in the account form ---- */
    goalSelect.innerHTML = '<option value="">' + t("goal.selectGoal") + '</option>';
    goals.forEach(goal => {
        const opt = document.createElement("option");
        opt.value = goal.id;
        opt.textContent = goal.name;
        goalSelect.appendChild(opt);
    });

    /* ---- Accounts grouped by goal ---- */
    accountList.innerHTML = "";
    if (accounts.length === 0) {
        accountList.innerHTML = '<tr><td colspan="4" class="empty">' + t("empty.noAccounts") + '</td></tr>';
    } else {
        // Show every goal with its accounts
        goals.forEach(goal => {
            const goalAccounts = accounts.filter(acc => acc.goalId === goal.id);

            if (goalAccounts.length > 0) {
                const totalSaved = goalAccounts.reduce((sum, acc) => sum + acc.amount, 0);
                const pct = goal.target > 0 ? Math.round((totalSaved / goal.target) * 100) : 0;
                const progressBar = '<div style="width: 100%; height: 6px; background: var(--track); border-radius: 3px; overflow: hidden;"><div style="height: 100%; background: linear-gradient(90deg, var(--accent) 0%, var(--accent-dark) 100%); width: ' + Math.min(pct, 100) + '%;"></div></div>';

                // Row for the goal (with the total of all its accounts)
                const tr = document.createElement("tr");
                tr.innerHTML =
                    '<td><strong>' + goal.name + '</strong></td>' +
                    '<td></td>' +
                    '<td style="text-align: right;"><strong>' + chf(totalSaved) + '</strong></td>' +
                    '<td style="text-align: right;"><strong>' + chf(goal.target) + '</strong></td>' +
                    '<td style="padding: 6px 8px;">' + progressBar + '<div style="font-size: 9px; color: var(--muted); margin-top: 2px; text-align: center;">' + pct + '%</div></td>' +
                    '<td></td>';
                accountList.appendChild(tr);

                // Rows for the individual accounts (indented)
                goalAccounts.forEach(acc => {
                    const subTr = document.createElement("tr");
                    subTr.innerHTML =
                        '<td style="padding-left: 24px; color: var(--muted); font-size: 12px;">• ' + acc.name + '</td>' +
                        '<td></td>' +
                        '<td style="text-align: right; color: var(--muted); font-size: 12px;">' + chf(acc.amount) + '</td>' +
                        '<td></td>' +
                        '<td></td>' +
                        '<td style="text-align: right; display: flex; justify-content: flex-end; gap: 4px;">' +
                        '<button class="del" style="padding: 4px 6px; font-size: 10px;" title="bearbeiten" onclick="openEditAccountModal(' + acc.id + ')">✎</button>' +
                        '<button class="del" style="padding: 4px 6px; font-size: 10px;" title="löschen" onclick="deleteAccount(' + acc.id + ')">🗑</button>' +
                        '</td>';
                    accountList.appendChild(subTr);
                });
            }
        });

        // Show the account summary (totals per account name)
        const accountTotals = {};
        accounts.forEach(acc => {
            if (!accountTotals[acc.name]) {
                accountTotals[acc.name] = 0;
            }
            accountTotals[acc.name] += acc.amount;
        });

        const uniqueAccountNames = Object.keys(accountTotals).sort();
        if (uniqueAccountNames.length > 0) {
            // Separator
            const spacerTr = document.createElement("tr");
            spacerTr.innerHTML = '<td colspan="6" style="padding: 12px 0; border-top: 2px solid var(--border);"></td>';
            accountList.appendChild(spacerTr);

            // Total row for every account
            const summaryTr = document.createElement("tr");
            summaryTr.innerHTML =
                '<td colspan="6" style="font-size: 11px; color: var(--accent); font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; padding: 8px 0;">' + t("dashboard.accounts") + '</td>';
            accountList.appendChild(summaryTr);

            uniqueAccountNames.forEach(name => {
                const total = accountTotals[name];
                const totalTr = document.createElement("tr");
                totalTr.innerHTML =
                    '<td style="color: var(--muted); font-size: 12px;">💰 ' + name + '</td>' +
                    '<td></td>' +
                    '<td style="text-align: right; font-weight: 600;">' + chf(total) + '</td>' +
                    '<td></td>' +
                    '<td></td>' +
                    '<td></td>';
                accountList.appendChild(totalTr);
            });
        }
    }

    // Render the dashboard
    renderDashboard();
}

/* =========================================================
   6. AVAILABLE MONEY DISPLAY
   ========================================================= */
function updateAvailableMoneyDisplay() {
    const displayEl = document.getElementById("available-money-display");
    if (displayEl) {
        displayEl.textContent = "Verfügbar: " + chf(availableMoney);
    }
    const maxDisplayEl = document.getElementById("max-money-display");
    if (maxDisplayEl) {
        maxDisplayEl.textContent = "/ " + chf(maxMoney);
    }
    const barEl = document.getElementById("available-money-bar");
    if (barEl) {
        let prozent = maxMoney > 0 ? (availableMoney / maxMoney) * 100 : 0;
        if (prozent > 100) prozent = 100;
        if (prozent < 0) prozent = 0;
        barEl.style.width = prozent + "%";
    }
}

/* =========================================================
   6.5. TAB NAVIGATION
   ========================================================= */
function switchTab(tabName) {
    window.scrollTo(0, 0);
    document.querySelectorAll(".tab-content").forEach(tab => {
        tab.classList.add("hidden");
    });
    document.getElementById("tab-" + tabName).classList.remove("hidden");

    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.remove("active");
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add("active");

    localStorage.setItem("currentTab", tabName);
}

/* =========================================================
   6.6. THEME/COLOR SETTINGS
   ========================================================= */
function setColor(color) {
    document.documentElement.setAttribute("data-color", color);
    localStorage.setItem("color", color);
    updateColorButtons();
}

function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
    updateThemeButtons();
}

function setLanguage(lang) {
    currentLanguage = lang;
    localStorage.setItem("language", lang);
    updateLanguageButtons();
    updatePageText();
    render();
    // Re-render the dashboard if the dashboard tab is open
    setTimeout(() => {
        const dashboardTab = document.getElementById("tab-dashboard");
        if (dashboardTab && !dashboardTab.classList.contains("hidden")) {
            renderDashboard();
        }
    }, 100);
}

function updatePageText() {
    // Translate all elements with a data-i18n attribute
    document.querySelectorAll("[data-i18n]").forEach(el => {
        const key = el.dataset.i18n;
        const translated = t(key);

        if (el.tagName === "OPTION") {
            el.textContent = translated;
        } else if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
            el.textContent = translated;
            el.placeholder = translated;
            el.value = translated;
        } else if (el.tagName === "BUTTON") {
            el.textContent = translated;
            el.value = translated;
        } else {
            // For all other elements (h1, h2, h3, label, span, div, etc)
            el.textContent = translated;
        }
    });

    // Auto-translate placeholders with data-i18n-placeholder
    document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
        const key = el.dataset.i18nPlaceholder;
        el.placeholder = t(key);
    });

    // Navigation Labels
    document.querySelectorAll(".nav-label").forEach(label => {
        const parent = label.parentElement;
        if (parent?.dataset.tab === "my-goals") label.textContent = t("nav.myGoals");
        if (parent?.dataset.tab === "new-goal") label.textContent = t("nav.newGoal");
        if (parent?.dataset.tab === "my-accounts") label.textContent = t("nav.myAccounts");
        if (parent?.dataset.tab === "dashboard") label.textContent = t("nav.dashboard");
        if (parent?.dataset.tab === "settings") label.textContent = t("nav.settings");
    });

    // Settings Color Buttons
    document.querySelectorAll(".color-btn").forEach(btn => {
        const color = btn.dataset.color;
        if (color === "blue") btn.textContent = t("settings.blue");
        if (color === "pink") btn.textContent = t("settings.pink");
        if (color === "green") btn.textContent = t("settings.green");
        if (color === "orange") btn.textContent = t("settings.orange");
    });

    // Settings Theme Buttons
    document.querySelectorAll(".theme-btn").forEach(btn => {
        const theme = btn.dataset.theme;
        if (theme === "dark") btn.textContent = t("settings.dark");
        if (theme === "light") btn.textContent = t("settings.light");
    });
}

function updateLanguageButtons() {
    const lang = localStorage.getItem("language") || "de";
    document.querySelectorAll(".lang-btn").forEach(btn => {
        if (btn.dataset.lang === lang) {
            btn.style.borderColor = "var(--accent)";
            btn.style.borderWidth = "2px";
        } else {
            btn.style.borderColor = "var(--border)";
            btn.style.borderWidth = "2px";
        }
    });
}

function updateColorButtons() {
    const color = localStorage.getItem("color") || "blue";
    document.querySelectorAll(".color-btn").forEach(btn => {
        if (btn.dataset.color === color) {
            btn.style.borderColor = "white";
            btn.style.borderWidth = "3px";
        } else {
            btn.style.borderColor = "transparent";
            btn.style.borderWidth = "2px";
        }
    });
}

function updateThemeButtons() {
    const theme = localStorage.getItem("theme") || "dark";
    document.querySelectorAll(".theme-btn").forEach(btn => {
        if (btn.dataset.theme === theme) {
            btn.style.borderColor = "var(--accent)";
            btn.style.borderWidth = "3px";
        } else {
            btn.style.borderColor = "var(--border)";
            btn.style.borderWidth = "2px";
        }
    });
}

function exportData() {
    const data = {
        exportDate: new Date().toISOString(),
        goals: goals,
        accounts: accounts
    };

    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Finanzplaner_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);

            if (!data.goals || !data.accounts) {
                alert("Ungültige Datei! Bitte stelle sicher, dass du eine exportierte Finanzplaner-Datei verwendest.");
                return;
            }

            if (confirm("Möchtest du deine aktuellen Ziele und Konten wirklich durch die importierten Daten ersetzen?")) {
                goals = data.goals || [];
                accounts = data.accounts || [];
                normalizeDeposits();
                save();
                render();
                alert("✅ Daten erfolgreich importiert!");
            }
        } catch (error) {
            alert("❌ Fehler beim Import: " + error.message);
        }
    };
    reader.readAsText(file);

    // Reset the file input
    event.target.value = "";
}

/* =========================================================
   7. EVENT LISTENERS
   ========================================================= */
document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        switchTab(btn.dataset.tab);
    });
});

document.getElementById("sort-goals").addEventListener("change", function (e) {
    sortMode = e.target.value;
    render();
});

document.getElementById("filter-category").addEventListener("change", function (e) {
    selectedCategory = e.target.value;
    render();
});

const availableMoneyInput = document.getElementById("available-money");
if (availableMoneyInput) {
    availableMoneyInput.addEventListener("change", function (e) {
        const newAmount = Number(e.target.value) || 0;
        if (newAmount > 0) {
            maxMoney = newAmount;
            availableMoney = newAmount;
        }
        updateAvailableMoneyDisplay();
        save();
    });

    availableMoneyInput.addEventListener("input", function (e) {
        const newAmount = Number(e.target.value) || 0;
        availableMoney = newAmount;
        updateAvailableMoneyDisplay();
    });
}

/* =========================================================
   8. ACTIONS (add / delete)
   ========================================================= */
function selectIcon(icon, btn) {
    selectedIcon = icon;
    document.getElementById("g-icon").value = icon;

    // Visual feedback: highlight the selected button
    document.querySelectorAll(".icon-btn").forEach(b => {
        b.style.borderColor = "var(--border)";
        b.style.background = "rgba(30, 41, 59, 0.7)";
    });
    btn.style.borderColor = "var(--accent)";
    btn.style.background = "rgba(14, 165, 233, 0.2)";
    btn.style.borderWidth = "2px";
}

function selectEditIcon(icon, btn) {
    document.getElementById("edit-icon").value = icon;

    // Visual feedback: highlight the selected button
    document.querySelectorAll(".icon-btn-edit").forEach(b => {
        b.style.borderColor = "var(--border)";
        b.style.background = "rgba(30, 41, 59, 0.7)";
    });
    btn.style.borderColor = "var(--accent)";
    btn.style.background = "rgba(14, 165, 233, 0.2)";
    btn.style.borderWidth = "2px";
}

function toggleNotes(goalId) {
    expandedNotes[goalId] = !expandedNotes[goalId];
    render();
}

function toggleDate(goalId) {
    expandedDates[goalId] = !expandedDates[goalId];
    render();
}

document.getElementById("goal-form").addEventListener("submit", function (e) {
    e.preventDefault();

    // Convert month/year into a date (target date = last day of month)
    const month = document.getElementById("g-month").value;
    const year = document.getElementById("g-year").value;
    let targetDate = null;
    if (month && year) {
        const lastDay = new Date(year, month, 0).getDate();
        targetDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    }

    // Convert month/year into a date (start date = first day of month)
    const startMonth = document.getElementById("g-start-month").value;
    const startYear = document.getElementById("g-start-year").value;
    let startDate = null;
    if (startMonth && startYear) {
        startDate = `${startYear}-${String(startMonth).padStart(2, "0")}-01`;
    }

    // Category: from the dropdown or entered manually
    const category = document.getElementById("g-category-custom").value.trim() || document.getElementById("g-category").value || "";

    const newGoalId = Date.now();
    const tags = document.getElementById("g-tags").value.trim()
        .split(",")
        .map(t => t.trim())
        .filter(t => t);
    const notes = document.getElementById("g-notes").value.trim();
    const icon = document.getElementById("g-icon").value || "";

    goals.push({
        id: newGoalId,
        name: document.getElementById("g-name").value.trim(),
        target: Number(document.getElementById("g-target").value),
        monthly: Number(document.getElementById("g-monthly").value),
        targetDate: targetDate,
        startDate: startDate,
        category: category,
        tags: tags,
        notes: notes,
        icon: icon
    });

    // Account: pick one from the dropdown or create a new one
    const selectedAccount = document.getElementById("g-account-select").value.trim();
    const customAccount = document.getElementById("g-account-custom").value.trim();

    if (selectedAccount) {
        // Link the existing account (by name) to this new goal
        const existingAccount = accounts.find(a => a.name === selectedAccount);
        if (existingAccount) {
            accounts.push({
                id: Date.now() + Math.random(),
                name: existingAccount.name,
                goalId: newGoalId,
                amount: 0
            });
        }
    } else if (customAccount) {
        // Create a new account with the name from the text field
        accounts.push({
            id: Date.now() + Math.random(),
            name: customAccount,
            goalId: newGoalId,
            amount: 0
        });
    } else {
        // Error: no account selected or entered
        alert("Bitte wähle ein bestehendes Konto oder gebe einen Namen für ein neues Konto ein!");
        goals = goals.filter(g => g.id !== newGoalId);
        return;
    }

    this.reset();
    document.getElementById("g-month").value = "";
    document.getElementById("g-year").value = "";
    document.getElementById("g-date").value = "";
    document.getElementById("g-date-btn").textContent = t("newGoal.selectDate");
    document.getElementById("g-start-month").value = "";
    document.getElementById("g-start-year").value = "";
    document.getElementById("g-start-date-btn").textContent = t("newGoal.noStartDate");
    document.getElementById("g-category").value = "";
    document.getElementById("g-category-custom").value = "";
    save();
    render();
});

document.getElementById("edit-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const goal = goals.find(g => g.id === editingGoalId);
    if (goal) {
        goal.name = document.getElementById("edit-name").value.trim();
        goal.target = Number(document.getElementById("edit-target").value);
        goal.monthly = Number(document.getElementById("edit-monthly").value);

        // Convert month/year into a date (target date = last day of month)
        const month = document.getElementById("edit-month").value;
        const year = document.getElementById("edit-year").value;
        let targetDate = null;
        if (month && year) {
            const lastDay = new Date(year, month, 0).getDate();
            targetDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
        }
        goal.targetDate = targetDate;

        // Convert month/year into a date (start date = first day of month)
        const startMonth = document.getElementById("edit-start-month").value;
        const startYear = document.getElementById("edit-start-year").value;
        let startDate = null;
        if (startMonth && startYear) {
            startDate = `${startYear}-${String(startMonth).padStart(2, "0")}-01`;
        }
        goal.startDate = startDate;

        // Save category: from the dropdown or entered manually
        const category = document.getElementById("edit-category-custom").value.trim() || document.getElementById("edit-category").value || "";
        goal.category = category;

        // Save icon, tags and notes
        goal.icon = document.getElementById("edit-icon").value || "";
        const tags = document.getElementById("edit-tags").value.trim()
            .split(",")
            .map(t => t.trim())
            .filter(t => t);
        goal.tags = tags;
        goal.notes = document.getElementById("edit-notes").value.trim();

        const newAccountName = document.getElementById("edit-account-name-input").value.trim();
        const primaryAccount = accounts.find(a => a.goalId === editingGoalId);
        if (primaryAccount) {
            primaryAccount.name = newAccountName;
        }

        save();
        render();
        closeEditModal();
    }
});

document.getElementById("deposit-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const amount = Number(document.getElementById("deposit-amount").value);
    const date = document.getElementById("deposit-date").value || todayIso();
    const comment = document.getElementById("deposit-comment").value.trim();
    if (amount > 0 && addDeposit(depositingGoalId, amount, date, comment)) {
        // Open the history so the new deposit is visible right away
        expandedHistory[depositingGoalId] = true;
        save();
        closeDepositModal();
        render();
    }
});

document.getElementById("edit-account-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const account = accounts.find(a => a.id === editingAccountId);
    if (account) {
        account.name = document.getElementById("edit-account-name").value.trim();
        save();
        render();
        closeEditAccountModal();
    }
});

document.getElementById("account-form").addEventListener("submit", function (e) {
    e.preventDefault();
    // A starting amount is recorded as an "initial balance" deposit,
    // so the balance always equals the sum of the deposits
    const startAmount = Number(document.getElementById("a-amount").value) || 0;
    const account = {
        id: Date.now(),
        name: document.getElementById("a-name").value.trim(),
        goalId: Number(document.getElementById("a-goal").value),
        amount: 0,
        transactions: []
    };
    if (startAmount > 0) {
        account.transactions.push({ id: newId(), date: todayIso(), amount: startAmount, comment: t("deposit.initialBalance") });
    }
    recalcAccount(account);
    accounts.push(account);
    this.reset();
    save();
    render();
});

function deleteGoal(id) {
    if (confirm("Ziel wirklich löschen? Verbundene Konten werden ebenfalls gelöscht.")) {
        goals = goals.filter(g => g.id !== id);
        accounts = accounts.filter(a => a.goalId !== id);
        save();
        render();
    }
}

let touchStartElement = null;

function setupDragAndDrop() {
    const goalList = document.getElementById("goal-list");
    const goalDivs = goalList.querySelectorAll(".goal");

    // Add or remove the drag-mode-active class depending on dragModeEnabled
    if (dragModeEnabled) {
        goalDivs.forEach(div => div.classList.add("drag-mode-active"));
    } else {
        goalDivs.forEach(div => div.classList.remove("drag-mode-active"));
    }

    goalDivs.forEach(div => {
        // Desktop drag and drop
        div.addEventListener("dragstart", (e) => {
            if (!dragModeEnabled) return;
            draggedGoalId = Number(div.dataset.goalId);
            div.style.opacity = "0.5";
            e.dataTransfer.effectAllowed = "move";
        });

        div.addEventListener("dragend", (e) => {
            div.style.opacity = "1";
            draggedGoalId = null;
        });

        div.addEventListener("dragover", (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            div.style.borderTop = "3px solid var(--accent)";
        });

        div.addEventListener("dragleave", (e) => {
            div.style.borderTop = "none";
        });

        div.addEventListener("drop", (e) => {
            e.preventDefault();
            div.style.borderTop = "none";

            if (draggedGoalId && draggedGoalId !== Number(div.dataset.goalId)) {
                const draggedIndex = goals.findIndex(g => g.id === draggedGoalId);
                const targetIndex = goals.findIndex(g => g.id === Number(div.dataset.goalId));

                if (draggedIndex > -1 && targetIndex > -1) {
                    const draggedGoal = goals[draggedIndex];
                    goals.splice(draggedIndex, 1);
                    goals.splice(targetIndex, 0, draggedGoal);
                    save();
                    render();
                }
            }
        });

        // Touch events for mobile
        div.addEventListener("touchstart", (e) => {
            if (!dragModeEnabled) return;
            const isButton = e.target.closest("button");
            if (isButton) return;

            touchStartElement = div;
            draggedGoalId = Number(div.dataset.goalId);
            div.style.opacity = "0.5";
        }, { passive: false });
    });

    // Global touch events to block scrolling (only while drag mode is active)
    document.addEventListener("touchmove", (e) => {
        if (dragModeEnabled && draggedGoalId !== null) {
            e.preventDefault();
        }
    }, { passive: false });

    document.addEventListener("touchend", (e) => {
        if (!touchStartElement || draggedGoalId === null) {
            draggedGoalId = null;
            touchStartElement = null;
            return;
        }

        const touch = e.changedTouches[0];
        const element = document.elementFromPoint(touch.clientX, touch.clientY);
        const targetDiv = element?.closest(".goal");

        if (targetDiv && targetDiv !== touchStartElement) {
            const targetId = Number(targetDiv.dataset.goalId);
            if (draggedGoalId !== targetId) {
                const draggedIndex = goals.findIndex(g => g.id === draggedGoalId);
                const targetIndex = goals.findIndex(g => g.id === targetId);

                if (draggedIndex > -1 && targetIndex > -1) {
                    const draggedGoal = goals[draggedIndex];
                    goals.splice(draggedIndex, 1);
                    goals.splice(targetIndex, 0, draggedGoal);
                    save();
                    render();
                }
            }
        }

        if (touchStartElement) touchStartElement.style.opacity = "1";
        draggedGoalId = null;
        touchStartElement = null;
    }, { passive: false });
}

/* Open the edit dialog for a single deposit (identified by its id) */
function editTransaction(depositId) {
    const found = findDeposit(depositId);
    if (!found) return;

    editingTransactionGoalId = found.account.goalId;
    editingDepositId = depositId;

    document.getElementById("trans-edit-date").value = found.deposit.date;
    document.getElementById("trans-edit-date").max = todayIso();
    document.getElementById("trans-edit-amount").value = found.deposit.amount;
    document.getElementById("trans-edit-comment").value = found.deposit.comment || "";
    document.getElementById("trans-edit-modal").classList.remove("hidden");
}

/* Delete a deposit and give its amount back to the available money */
function deleteTransaction(depositId) {
    const found = findDeposit(depositId);
    if (!found) return;
    const { account, deposit } = found;

    const question = tf("history.deleteConfirm", { date: formatShortDate(deposit.date), amount: chfExact(deposit.amount) });
    if (confirm(question)) {
        account.transactions = account.transactions.filter(d => d.id !== depositId);
        recalcAccount(account);
        availableMoney += deposit.amount;
        save();
        render();
    }
}

function toggleHistory(goalId) {
    expandedHistory[goalId] = !expandedHistory[goalId];
    if (!expandedHistory[goalId]) showAllHistory[goalId] = false;
    render();
}

function toggleHistoryAll(goalId) {
    showAllHistory[goalId] = !showAllHistory[goalId];
    render();
}

/* Build the collapsible deposit history of a goal card */
function renderHistoryHtml(goal) {
    const deposits = getDeposits(goal.id);
    const isOpen = expandedHistory[goal.id] || false;
    const countText = deposits.length === 1 ? t("history.countOne") : tf("history.count", { n: deposits.length });

    let summary;
    if (deposits.length === 0) {
        summary = t("history.empty");
    } else {
        summary = countText + ' · ' + tf("history.last", { when: relativeWhen(deposits[0].date) });
    }

    let html = '<div class="history' + (isOpen ? ' open' : '') + '">';
    html += '<button type="button" class="history-toggle" onclick="toggleHistory(' + goal.id + ')" aria-expanded="' + isOpen + '">' +
        '<span class="history-caret">▶</span>' +
        '<span class="history-title">' + t("history.title") + '</span>' +
        '<span class="history-summary">' + summary + '</span>' +
        '</button>';

    if (isOpen) {
        if (deposits.length === 0) {
            html += '<div class="history-empty">' + t("history.empty") + '</div>';
        } else {
            const showAll = showAllHistory[goal.id] || false;
            const visible = showAll ? deposits : deposits.slice(0, HISTORY_PREVIEW_COUNT);
            const showAccount = new Set(deposits.map(d => d.accountName)).size > 1;

            html += '<ul class="history-list">';
            visible.forEach(d => {
                const meta = [d.comment ? escapeHtml(d.comment) : '', showAccount ? '🏦 ' + escapeHtml(d.accountName) : '']
                    .filter(Boolean).join(' · ');
                html += '<li class="history-item">' +
                    '<div class="history-date">' + formatShortDate(d.date) + '</div>' +
                    '<div class="history-meta">' + (meta || '&nbsp;') + '</div>' +
                    '<div class="history-amount">+' + chfExact(d.amount) + '</div>' +
                    '<div class="history-actions">' +
                        '<button type="button" class="icon-btn-sm" title="' + t("history.edit") + '" onclick="editTransaction(' + d.id + ')">✎</button>' +
                        '<button type="button" class="icon-btn-sm danger" title="' + t("history.delete") + '" onclick="deleteTransaction(' + d.id + ')">🗑</button>' +
                    '</div>' +
                    '</li>';
            });
            html += '</ul>';

            if (deposits.length > HISTORY_PREVIEW_COUNT) {
                html += '<button type="button" class="history-more" onclick="toggleHistoryAll(' + goal.id + ')">' +
                    (showAll ? t("history.showLess") : tf("history.showAll", { n: deposits.length })) +
                    '</button>';
            }
        }
    }

    html += '</div>';
    return html;
}

function deleteAccount(id) {
    accounts = accounts.filter(a => a.id !== id);
    save();
    render();
}

function switchGoalView(mode) {
    goalViewMode = mode;
    localStorage.setItem("goalViewMode", mode);

    const normalBtn = document.getElementById("view-normal-btn");
    const listBtn = document.getElementById("view-list-btn");

    if (mode === "normal") {
        normalBtn.style.background = "var(--accent)";
        normalBtn.style.color = "white";
        listBtn.style.background = "transparent";
        listBtn.style.color = "var(--muted)";
    } else {
        normalBtn.style.background = "transparent";
        normalBtn.style.color = "var(--muted)";
        listBtn.style.background = "var(--accent)";
        listBtn.style.color = "white";
    }

    render();
}

function toggleDragMode() {
    dragModeEnabled = !dragModeEnabled;
    const btn = document.getElementById("drag-mode-btn");
    const goals = document.querySelectorAll(".goal");

    if (dragModeEnabled) {
        btn.style.background = "var(--accent)";
        btn.style.color = "white";
        btn.textContent = "🔓";
        goals.forEach(g => g.classList.add("drag-mode-active"));
    } else {
        btn.style.background = "transparent";
        btn.style.color = "var(--muted)";
        btn.textContent = "🔒";
        goals.forEach(g => g.classList.remove("drag-mode-active"));
    }
}

function renderDashboard() {
    const container = document.getElementById("dashboard-content");

    if (goals.length === 0) {
        container.innerHTML = '<p class="empty">Keine Ziele noch. Starten Sie mit der Erstellung eines neuen Ziels!</p>';
        return;
    }

    let totalTarget = 0;
    let totalSaved = 0;
    const categoryTotals = {};

    goals.forEach(goal => {
        totalTarget += goal.target;
        const saved = savedForGoal(goal.id);
        totalSaved += saved;

        const cat = goal.category || "Sonstige";
        if (!categoryTotals[cat]) categoryTotals[cat] = { saved: 0, target: 0 };
        categoryTotals[cat].saved += saved;
        categoryTotals[cat].target += goal.target;
    });

    const overallPct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

    let html = '';

    // Overall progress
    html += `
        <div style="background: linear-gradient(135deg, rgba(14, 165, 233, 0.1) 0%, rgba(2, 132, 199, 0.05) 100%); border: 1px solid var(--border); border-radius: 12px; padding: 16px;">
            <div style="font-size: 12px; color: var(--muted); margin-bottom: 8px; font-weight: 700; text-transform: uppercase;">${t("dashboard.overallProgress")}</div>
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
                <div style="flex: 1;">
                    <div style="width: 100%; height: 8px; background: var(--track); border-radius: 4px; overflow: hidden;">
                        <div style="height: 100%; background: linear-gradient(90deg, var(--accent) 0%, var(--accent-dark) 100%); width: ${Math.min(overallPct, 100)}%;"></div>
                    </div>
                </div>
                <div style="font-size: 14px; color: var(--accent); font-weight: 700; min-width: 40px; text-align: right;">${Math.round(overallPct)}%</div>
            </div>
            <div style="font-size: 12px; color: var(--muted);">${chf(totalSaved)} / ${chf(totalTarget)}</div>
        </div>
    `;

    // Top 3 goals by progress
    const topGoals = goals
        .map(g => ({
            ...g,
            saved: savedForGoal(g.id),
            pct: g.target > 0 ? (savedForGoal(g.id) / g.target) * 100 : 0
        }))
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 3);

    html += '<div style="background: linear-gradient(135deg, rgba(14, 165, 233, 0.08) 0%, rgba(2, 132, 199, 0.03) 100%); border: 1px solid var(--border); border-radius: 12px; padding: 16px;">';
    html += `<div style="font-size: 12px; color: var(--muted); margin-bottom: 12px; font-weight: 700; text-transform: uppercase;">${t("dashboard.topGoals")}</div>`;

    topGoals.forEach(goal => {
        const pct = Math.min(goal.pct, 100);
        html += `
            <div style="margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid rgba(71, 85, 105, 0.3);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <div style="font-size: 12px; font-weight: 600; color: var(--ink);">${goal.name}</div>
                    <div style="font-size: 11px; color: var(--accent); font-weight: 700;">${Math.round(pct)}%</div>
                </div>
                <div style="width: 100%; height: 6px; background: var(--track); border-radius: 3px; overflow: hidden;">
                    <div style="height: 100%; background: linear-gradient(90deg, var(--accent) 0%, var(--accent-dark) 100%); width: ${pct}%;"></div>
                </div>
                <div style="font-size: 10px; color: var(--muted); margin-top: 4px;">${chf(goal.saved)} / ${chf(goal.target)}</div>
            </div>
        `;
    });
    html += '</div>';

    // Category breakdown
    const categories = Object.keys(categoryTotals).sort();
    if (categories.length > 0) {
        html += '<div style="background: linear-gradient(135deg, rgba(14, 165, 233, 0.08) 0%, rgba(2, 132, 199, 0.03) 100%); border: 1px solid var(--border); border-radius: 12px; padding: 16px;">';
        html += `<div style="font-size: 12px; color: var(--muted); margin-bottom: 12px; font-weight: 700; text-transform: uppercase;">${t("dashboard.categories")}</div>`;

        categories.forEach(cat => {
            const catTotal = categoryTotals[cat];
            const catPct = catTotal.target > 0 ? (catTotal.saved / catTotal.target) * 100 : 0;
            html += `
                <div style="margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid rgba(71, 85, 105, 0.3);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <div style="font-size: 12px; font-weight: 600;">${cat}</div>
                        <div style="font-size: 10px; color: var(--muted);">${Math.round(catPct)}%</div>
                    </div>
                    <div style="width: 100%; height: 4px; background: var(--track); border-radius: 2px; overflow: hidden;">
                        <div style="height: 100%; background: linear-gradient(90deg, var(--accent) 0%, var(--accent-dark) 100%); width: ${Math.min(catPct, 100)}%;"></div>
                    </div>
                    <div style="font-size: 9px; color: var(--muted); margin-top: 3px;">${chf(catTotal.saved)} / ${chf(catTotal.target)}</div>
                </div>
            `;
        });
        html += '</div>';
    }

    // Account overview (totals per account name + individual goals)
    // Only keep accounts whose goal still exists
    const validAccounts = accounts.filter(acc => goals.some(g => g.id === acc.goalId));

    if (validAccounts.length > 0) {
        const accountTotals = {};
        const accountsByName = {};

        validAccounts.forEach(acc => {
            if (!accountTotals[acc.name]) {
                accountTotals[acc.name] = 0;
                accountsByName[acc.name] = [];
            }
            accountTotals[acc.name] += acc.amount;
            accountsByName[acc.name].push(acc);
        });

        const uniqueAccountNames = Object.keys(accountTotals).sort();
        if (uniqueAccountNames.length > 0) {
            html += '<div style="background: linear-gradient(135deg, rgba(14, 165, 233, 0.08) 0%, rgba(2, 132, 199, 0.03) 100%); border: 1px solid var(--border); border-radius: 12px; padding: 16px;">';
            html += `<div style="font-size: 12px; color: var(--muted); margin-bottom: 12px; font-weight: 700; text-transform: uppercase;">${t("dashboard.accounts")}</div>`;

            uniqueAccountNames.forEach(name => {
                const total = accountTotals[name];
                const accs = accountsByName[name];

                html += `<div style="margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid rgba(71, 85, 105, 0.3);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <div style="font-size: 12px; font-weight: 700; color: var(--ink);">💰 ${name}</div>
                        <div style="font-size: 13px; font-weight: 700; color: var(--accent);">${chf(total)}</div>
                    </div>`;

                // Show the goals for this account
                accs.forEach(acc => {
                    const goal = goals.find(g => g.id === acc.goalId);
                    const goalName = goal ? goal.name : t("goal.deleted");
                    html += `<div style="font-size: 10px; color: var(--muted); padding-left: 12px; margin-bottom: 2px;">├─ ${goalName}: ${chf(acc.amount)}</div>`;
                });

                html += '</div>';
            });

            html += '</div>';
        }
    }

    container.innerHTML = html;
}

/* =========================================================
   9. STARTUP
   ========================================================= */
load();
render();

// Load the saved settings on startup
const savedColor = localStorage.getItem("color") || "blue";
const savedTheme = localStorage.getItem("theme") || "dark";
const savedViewMode = localStorage.getItem("goalViewMode") || "normal";
const savedLanguage = localStorage.getItem("language") || "de";
document.documentElement.setAttribute("data-color", savedColor);
document.documentElement.setAttribute("data-theme", savedTheme);

currentLanguage = savedLanguage;
goalViewMode = savedViewMode;

// Translate texts immediately
updatePageText();

// Restore the last tab
const savedTab = localStorage.getItem("currentTab") || "my-goals";
switchTab(savedTab);

// Update the buttons
updateColorButtons();
updateThemeButtons();
updateLanguageButtons();

// Update the view mode buttons
if (document.getElementById("view-normal-btn")) {
    document.getElementById("view-normal-btn").classList.toggle("active", savedViewMode === "normal");
    document.getElementById("view-list-btn").classList.toggle("active", savedViewMode === "list");
}
