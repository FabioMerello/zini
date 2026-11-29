/* =========================================================
   config.js – Impostazioni del sito (modificabili senza toccare il resto)
   ========================================================= */
const CONFIG = {
  perPagina: 12,          // quanti locali mostrare per volta nella classifica
  sogliaEconomico: 20,    // filtro rapido "Economici": spesa media a persona in euro
  pagineStatiche: true,   // usa le pagine generate da tools/genera.py per città e categorie
  goatcounter: "",        // codice GoatCounter (es. "francescozini") per statistiche senza cookie; vuoto = disattivato
  social: {               // link ai social: lascia "" per nascondere
    instagram: "",
    tiktok: "",
    youtube: "https://www.youtube.com/"
  }
};
