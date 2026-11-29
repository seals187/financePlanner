# financePlanner

Persönliche Sparplanung eines Haushalts: Geld wird auf Ziele angespart oder abbezahlt, die meist auf realen Konten liegen, und der Fortschritt wird verfolgt.

## Ziele und Geld

**Ziel**:
Ein Vorhaben mit Zielbetrag, dessen Fortschritt verfolgt wird, sei es Ansparen oder Abzahlen. Optional mit Monatsrate, Start- und Zieldatum. Liegt auf höchstens einem Konto.
_Avoid_: Goal, Sparziel, Topf

**Monatsrate**:
Der Betrag, den der Haushalt pro Monat für ein Ziel einplant. Jedes Ziel hat seine eigene, von anderen Zielen unabhängige Rate.
_Avoid_: Sparrate pro Konto, monthly

**Einzahlung**:
Ein datierter Betrag, der einem Ziel gutgeschrieben wird, optional mit Bemerkung.
_Avoid_: Transaktion, Deposit

**Startguthaben**:
Eine Einzahlung für Geld, das schon vor dem Erfassen auf dem Konto lag. Zählt zum Stand, aber nicht als „gespart“ in Auswertungen.
_Avoid_: Anfangssaldo, Initial balance

**Umbuchung**:
Das Verschieben eines Betrags von einem Ziel auf ein anderes, auch über Kontogrenzen hinweg. Die einzige Art, wie ein Stand sinken kann; Auszahlungen gibt es nicht.
_Avoid_: Transfer, Auszahlung, Abbuchung

**Bewegung**:
Oberbegriff für Einzahlungen und Umbuchungen, wie sie in der Kontoübersicht erscheinen.
_Avoid_: Buchung, Transaktion

**Stand**:
Die Summe aller Einzahlungen eines Ziels plus eingehende minus ausgehende Umbuchungen. Er fällt nie unter 0: Eine Einzahlung, deren Geld schon weggebucht wurde, kann nicht mehr so weit gekürzt oder gelöscht werden.
_Avoid_: Saldo, amount

**Haushaltsbuch**:
Alles, was der Haushalt festhält: Konten, Ziele, Einzahlungen und Umbuchungen. Jede Änderung daran hält die Regeln dieses Glossars ein oder wird abgelehnt.
_Avoid_: Datenbank, State

**Konto**:
Ein reales Bankkonto (Name, Bank, letzte IBAN-Ziffern), auf dem das Geld eines oder mehrerer Ziele liegt. Sein Betrag ist die Summe der Stände seiner Ziele. Wird es gelöscht, bleiben seine Ziele samt Stand als kontolose Ziele bestehen.
_Avoid_: Account, Topf

**Kontoloses Ziel**:
Ein Ziel, das keinem Konto zugeordnet ist, z.B. eine Abzahlung oder Geld, dessen Ort nicht festgehalten wird.
_Avoid_: Tracking-Ziel, Ziel ohne Konto

**Zufluss pro Monat**:
Die Summe der Monatsraten aller aktiven Ziele eines Kontos.
_Avoid_: Kontobudget

## Planung

**Gesamtfortschritt**:
Die Summe der Stände und Zielbeträge aller Ziele, die zum Gesamtfortschritt zählen. Ein Ziel kann davon ausgenommen werden, etwa eine Abzahlung, deren Geld den Haushalt verlassen hat. Ausgenommene Ziele fehlen in allen Geldsummen und -verläufen, zählen aber weiter als Ziele (erreicht, Kategorie, Meilensteine).
_Avoid_: Gesamtstand, Vermögen, Total

**Geplanter Betrag**:
Was für ein Ziel in einem bestimmten Kalendermonat eingeplant ist: die Monatsrate oder ein abweichender Betrag für genau diesen Monat (z.B. ein 13. Monatslohn im Dezember).
_Avoid_: Override, Prognose-Anpassung

**Prognose**:
Der Monat, in dem die geplanten Beträge den Zielbetrag voraussichtlich erreichen, also der Monat der letzten nötigen Einzahlung. Was im laufenden Monat schon eingezahlt wurde, wird vom geplanten Betrag dieses Monats abgezogen und nicht nochmals eingeplant.
_Avoid_: Erreichdatum, Forecast

**Etappe**:
Ein Zwischenbetrag auf dem Weg zum Zielbetrag (z.B. 1'000, 5'000, 10'000), mit dem Monat, in dem der Plan ihn erreicht. Pro Ziel frei festlegbar; ohne eigene Angabe gibt es runde Schritte (1, 2, 5, 10, 20, 50 …) zwischen 1 % und 90 % des Zielbetrags.
_Avoid_: Meilenstein (das ist ein Ziel in der Dashboard-Liste), Zwischenziel

**Offene Raten**:
Die Anzahl Einzahlungen, die bis zur Prognose noch nötig sind, Monate mit abweichendem geplantem Betrag eingeschlossen.
_Avoid_: Restmonate, Laufzeit

**Nötige Rate**:
Die monatliche Einzahlung, mit der die Prognose spätestens im Monat des Zieldatums liegt; der Zielmonat selbst zählt mit. Monate mit abweichendem geplantem Betrag sind davon abgezogen. Liegt die Rate darunter, verfehlt die Prognose das Zieldatum.
_Avoid_: Soll-Rate

**Aktives Ziel**:
Ein Ziel, dessen Stand den Zielbetrag noch nicht erreicht hat.
_Avoid_: offenes Ziel

**Erreichtes Ziel**:
Ein Ziel, dessen Stand den Zielbetrag erreicht hat. Es bleibt in allen Ansichten sichtbar, ausser der Benutzer blendet erreichte Ziele aus.
_Avoid_: abgeschlossenes Ziel, erledigt

**Kategorie**:
Eine Gruppierung von Zielen (z.B. Auto, Ferien, Hobby, Pflicht, Sicherheit, Wohnen, Sonstiges); bestimmt die Farbe eines Ziels.
_Avoid_: Typ, Gruppe

**Erinnerung**:
Ein Hinweis ab einem festen Tag im Monat, dass für aktive Ziele mit Monatsrate in diesem Monat noch keine Einzahlung erfasst ist.
_Avoid_: Notification, Mahnung

## Zugang und Daten

**Haushalt**:
Der gemeinsame Datenbestand, den alle Benutzer sehen.
_Avoid_: Mandant, Workspace

**Benutzer**:
Eine Person mit Login für den Haushalt. Der erste Benutzer (Admin) entsteht bei der Ersteinrichtung aus der Konfiguration.
_Avoid_: Account, Konto (Konto ist das Bankkonto)

**App-Sperre**:
Automatisches Abmelden nach einer einstellbaren Zeit ohne Aktivität.
_Avoid_: Lock, Bildschirmsperre

**Sicherung**:
Eine vollständige Kopie des Haushalts zu einem Zeitpunkt, automatisch täglich oder von Hand erstellt, aus der wiederhergestellt werden kann.
_Avoid_: Backup, Export
