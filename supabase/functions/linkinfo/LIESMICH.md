# Daten per Link (Google Maps und Shops)

Liest aus einem Link Name, Preis, Bild (Shops), liefert dem Weinkeller Seite und Flaschenbild (`seite`, `bild`) bzw. Name, Ort, Küche, Bewertung, Preis und Foto (Google Maps).

1. Supabase → Edge Functions → Deploy a new function → Via Editor → Name `linkinfo` → Inhalt von `index.ts` einfügen → Deploy.
   Shop-Links sowie Name und Ort aus Google-Maps-Links gehen damit schon.
2. Für Bewertung, Preis, Küche und Foto: Google-Cloud-Projekt mit Abrechnung, „Places API (New)“ aktivieren, API-Schlüssel erstellen und auf diese API beschränken. Am besten ein Tageslimit (Quota) setzen.
3. Supabase → Edge Functions → Secrets:
   - `GOOGLE_MAPS_KEY` = der Google-Schlüssel
   - `ALLOWED_EMAILS` = E-Mail(s), die den Google-Schlüssel nutzen dürfen, mit Komma getrennt (gilt auch für die Funktion `claude`)
4. App neu öffnen.
