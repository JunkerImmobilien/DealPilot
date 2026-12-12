// tools/rnd-pruefung/gutachten-bauteile.mjs · v7510 (12.12.2026)
// Eingaben der Bauteilanalyse aus den Partner-Gutachten 26HOE05072 (Loehne) und 26HOE03330 (Minden), Bauteil fuer
// Bauteil wie dort (Kap. 4.2.1, 4.2.2). EINE Stelle fuer rnd-bauteilanalyse-pruefen.mjs und rnd-gutachten-test.mjs.
/* ---- Eingaben aus den Gutachten ------------------------------------------------------------
   Loehne Kap. 4.2.1 (S. 34) und 4.2.2 (S. 36/37): alle Gewerke „ca. 1996“, Tragwerk 48 Jahre. */
export const LOEHNE = {
  tragwerk: { bauteile: [{ katalog: 'A1.2' }, { katalog: 'A2.1' }, { katalog: ['A3.1', 'A3.4'] }], dach: { katalog: 'A4.1' } },
  gruppen: {
    B1: [{ katalog: 'B1.1', anteil: 70, jahr: 1996 }, { katalog: 'B2.1', anteil: 30, jahr: 1996 }],
    B2: [{ katalog: 'C1.1', anteil: 70, jahr: 1996 }, { katalog: 'C3.1', anteil: 30, jahr: 1996 }],
    B3: [{ katalog: 'D1.1', anteil: 90, jahr: 1996 }, { katalog: 'D3.5', anteil: 10, jahr: 1996 }],
    B4: [{ katalog: ['E1.1', 'E1.2'], anteil: 50, jahr: 1996 }, { katalog: ['E6.5', 'E6.9'], anteil: 50, jahr: 1996 }],
    B5: [{ katalog: ['F1', 'F2'], anteil: 60, jahr: 1996 }, { katalog: 'F8', anteil: 40, jahr: 1996 }],
    B6: [{ katalog: 'G1.4', anteil: 100, jahr: 1996 }],
    B7: [{ katalog: 'H1.1', anteil: 35, jahr: 1996 }, { katalog: 'H2.1', anteil: 35, jahr: 1996 }, { katalog: 'H4.1', anteil: 30, jahr: 1996 }]
  }
};
/* Minden Kap. 4.2.1 (S. 34) und 4.2.2 (S. 36/37): „Keine / Nie“ = Baujahr 1980 (kein jahr). */
export const MINDEN = {
  tragwerk: { bauteile: [{ katalog: 'A1.2' }, { katalog: 'A2.1' }, { katalog: 'A3.4' }], dach: { katalog: 'A4.1' } },
  gruppen: {
    B1: [{ katalog: 'B1.3', anteil: 70 }, { katalog: 'B2.2', anteil: 30 }],
    B2: [{ katalog: 'C1.1', anteil: 70, jahr: 2006 }, { katalog: 'C3.1', anteil: 30, jahr: 2006 }],
    B3: [{ katalog: 'D1.2', anteil: 90 }, { katalog: 'D3.2', anteil: 10 }],
    B4: [{ katalog: ['E1.1', 'E1.2'], anteil: 50, jahr: 2011 }, { katalog: ['E6.4', 'E6.5'], anteil: 50, jahr: 2011 }],
    B5: [{ katalog: ['F1', 'F2'], anteil: 60, jahr: 2011 }, { katalog: 'F8', anteil: 40, jahr: 2011 }],
    B6: [{ katalog: 'G1.4', anteil: 100, jahr: 1996 }],
    B7: [{ katalog: 'H1.2', anteil: 35, jahr: 2011 }, { katalog: 'H2.3', anteil: 35, jahr: 2011 }, { katalog: 'H4.1', anteil: 30, jahr: 2011 }]
  }
};
export const L_EIN = { baujahr: 1978, stichtag: '2026-10-15', gnd: 80, modPoints: 0 };
export const M_EIN = { baujahr: 1980, stichtag: '2026-10-16', gnd: 80, modPoints: 4 };
