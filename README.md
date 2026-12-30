# Myötätuuli – Lentävä matto Helsinki

Tyylitelty Eteläsatama. Valitse rakettimies, matto tai lammas. Lennä 12 portin kierros tai lähde vapaalentoon. Hahmot ovat ohjelmallisia 3D-malleja. Meshy-malleja ei ole mukana.

Ohjaa nuolilla, WASD:llä tai kosketusohjaimella. Välilyönti antaa turbon, T tekee kierteen, Esc pysäyttää ja R palauttaa portin eteen neljän sekunnin sakolla.

## Kehitys

Rust 1.85.0, wasm32-unknown-unknown, Node 22 ja npm. Linuxissa asenna kohde komennolla `rustup target add wasm32-unknown-unknown`, suorita `npm ci`, `sh build.sh`, `npm test` ja `python3 -m http.server 8111 --directory public`. Avaa http://localhost:8111.

Rust omistaa kaupungin sijoittelun, radan, lennon ja pisteet. Three.js piirtää maailman. Rapier simuloi rakettimiehen 11 kappaletta ja 10 niveltä 60 Hz:n askelin osuman jälkeen. Törmäyksessä käytetään paikallista tasoa osumakorkeudella. Raajat eivät törmää erikseen koko kaupungin geometriaan.

Vercelin npm run build käyttää valmiiksi käännettyä public/core.b64-tiedostoa. Päivitä se Rust-muutosten yhteydessä build.sh:lla. check.mjs lentää reitin myös ilman palautuksia. ragtest.mjs kokeilee viittä törmäystä ja palautusta.
