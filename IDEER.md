# LootCoin – Idéliste og plan fremover

Denne filen kan du åpne og redigere rett fra **GitHub Mobile-appen** på mobilen.
Endringer her lagres i skyen uten at du trenger PC.

- Live spill: https://dangerface5-lgtm.github.io/lootcoin/
- Ideer & oppgaver (Issues): https://github.com/dangerface5-lgtm/lootcoin/issues

---

## Ferdig bygget
- [x] 3D-verden med **Hjemmeenga**, **Landsbyen**, **Markedstorget**, **Byparken**, **Krystallskogen** og den tropiske ferjeøya **Gulløya** (Nivå 8 + Ferje-pass 350 mynter, ferje 15 mynter ut / gratis hjem, 3 storskatter & `Skatteøya`-portalen!)
- [x] Boligoppgradering: `Telt` → `Hytte` → `Hus` → `Herregård` → `Slott` + egen tomtepynt
- [x] **3D Loot-ekspedisjoner** med tilfeldige løkker, 3 fysiske portaler (`P` på kartet) og fangst-feiring
- [x] **NPC-oppdrag** hos **Bakeren Mia**, **Smeden Tor** og **Gartneren Nora** med tydelige kartpiler
- [x] **Byttehandler (`⇄`)**, **Kjøpesenteret (`🛍`)** *(eget innendørs 3D-rom der du går mellom **Jernvare**, **Klesbutikk**, **Dyrebutikk**, **Sport & Fritid** og **Gull & LT-galleri**!)*, **Gullkasinoet (`K`)**, **Spillhallen (`G`)** (4 minispill: Huskepar, Reaksjon, Treff stjernen & **💣 Kanon 3D** — egen portal, smooth 3D-glidning, motstandervalg, balansert robot-grense & pott!) og **🏛️ Rådhuset (`R`)** *(spillerforslag Nivå 5+, 1/uke, stemmer, admin godkjenn/avslå + varsel!)*
- [x] **Administrator-panel** (Meny → Admin: online spillere, historikk, klokkeslett, søk, JSON-eksport + `admin_player_logs` skisse for server/IP senere)
- [x] **Fiskeplass (`F`)** med hoppende 3D-fisk, vannringer og sjelden **1-av-50 bonus**
- [x] **Kjæledyr & ridehest**: 🐈 **Katt** (nivå 10, 200 mynter – selv-loot rolig), 🐕 **Hund** (nivå 20, 450 mynter – rask selv-loot + kister/oppdragsting!) og **🐴 Hest** (nivå 30, 1500 mynter, +32 % fart – erstatter rulleskøyter & skateboard!). **Alle dyr får eget navn!**
- [x] **Boligoppgradering**: `Telt` → `Hytte` → `Hus` → `Herregård` → `Slott` + **ekstra frodig 3D-blomsterbed** + **flytt alle gjenstander fritt rundt på tomten!** + **inviter venner som synes i 3D på tomten & privat tomt-chat (`🏠 Tomt`)!**
- [x] **3D-vannsklie** (bonusrunde med sveip på mobil og turbo/kombo)
- [x] **Mobilversjon** med flytende 360° touch-joystick, `Handl`-knapp, `Chat`-knapp og app-ikon

## Planlagt videre
- [x] **Supabase & innlogging:** lagre fremgang i skyen så PC og mobil deler samme konto *(klikk **`☁️ Logg inn`** øverst til venstre eller i `Meny` — husk å kjøre `supabase_schema.sql` i Supabase SQL Editor én gang!)*
- [x] **Norske høytider & årstider:** automatisk **🎆 Godt nyttår**, **🎄 God jul**, **🐣 God påske**, **🇳🇴 17. mai**, **🔥 Sankthans**, **🎃 Halloween** + **❄️ vintersnø på fastlandet** *(mens **Gulløya** alltid har sol, strand og palmer!)* + forhåndsvisning i `Meny`
- [x] **Engelsk oversettelse:** oversatt kasino, NPC-oppdrag, portaler, kjæledyr-feiring, loot-feiring, fiske-feiring og mobilknapper (`i18n.js`)
- [ ] **LootCoin (LT) & reklame (klargjøring):** egen tabell/balanse-skisse og reklameplass (uten ekte penger/krypto før senere)
- [x] **Multiplayer (grunnmur + lokal test klar!):** se andre spillere i 3D med klær/navn, turkis prikk på kartet, live chatbobler, land-servere (`Norge`, `Europe`, `Global`) og klar **Supabase Realtime**-kobling (`src/config/supabaseConfig.js`)
- [ ] *(Skriv nye ideer rett under her fra mobilen!)*
