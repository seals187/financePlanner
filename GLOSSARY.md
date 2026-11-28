# Finanzplaner

Persönliche Sparplanung: Geld wird auf Ziele angespart und der Fortschritt verfolgt.

## Language

**Ziel**:
Ein Sparvorhaben mit Zielbetrag, optional mit monatlicher Rate, Start- und Zieldatum.
_Avoid_: Goal, Sparziel, Topf

**Einzahlung**:
Ein datierter Betrag, der einem Ziel gutgeschrieben wird, optional mit Bemerkung. Es gibt nur Einzahlungen, keine Auszahlungen.
_Avoid_: Transaktion, Buchung, Deposit

**Konto**:
Das reale Bankkonto, auf dem das Geld eines Ziels liegt. Mehrere Ziele können dasselbe Konto nutzen; jedes Ziel führt seinen eigenen Stand.
_Avoid_: Account, Topf

**Stand**:
Die Summe aller Einzahlungen eines Ziels.
_Avoid_: Saldo, amount

**Verfügbares Geld**:
Das noch nicht auf Ziele verteilte Geld. Jede Einzahlung verringert es um ihren Betrag; Bearbeiten oder Löschen einer Einzahlung korrigiert es entsprechend.
_Avoid_: Budget, freies Geld
