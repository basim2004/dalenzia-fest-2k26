/**
 * Central Configuration for DALENZIA FEST 2K26 Official Participant ID Card System
 * 
 * Strict Master Template Compliance:
 * - Resolution: 1024 x 585 px (1.75:1 aspect ratio, matching 88.9 x 50.8 mm / 3.5 x 2 in)
 * - Approved Google Fonts: Montserrat & Open Sans only
 * - 5 Dynamic Fields:
 *    1. Participant Name (English only)
 *    2. Team (English only)
 *    3. Category (English only)
 *    4. Chest Number
 *    5. QR Code (uniquely generated verification URL)
 * - Strict QR Placement: Sits completely inside the designated white rounded panel (681, 116, 193x193)
 * - QR Verification URL: https://dalenziafest.in/#verify?chest={chestNo}&id={studentId}
 */

export const ID_CARD_CONFIG = {
  festival: {
    title: 'DALENZIA FEST',
    edition: 'Second Edition',
    dates: '2026 Dec 21, 22, 23',
    venue: 'Masjidul Liwah, Kandu Bazaar, Puthanpalli, Ayiroor',
    institution: 'DALAILUSSUNNA DARS',
    subText: 'PERUMPADAPPU - AYIROOR - MALAPPURAM 679580  Ph +91 8589951951',
    phone: '+91 8589951951',
    theme: 'NUEVA ERA',
    tagline: 'A New Era Begins'
  },

  dimensions: {
    widthMm: 88.9,
    heightMm: 50.8,
    bleedMm: 3.0,
    widthInches: 3.5,
    heightInches: 2.0,
    previewWidthPx: 1024,
    previewHeightPx: 585,
    aspectRatio: 1024 / 585,
    exportDpi: 300,
    minQrSizeMm: 20
  },

  colors: {
    maroon: '#A91F35',
    maroonDark: '#5A040C',
    gold: '#E5A91A',
    goldLight: '#F5C242',
    cream: '#F7F3E9',
    white: '#FFFFFF',
    textDark: '#1C1917',
    textMuted: '#78716C'
  },

  fonts: {
    primary: '"Montserrat", sans-serif',
    secondary: '"Open Sans", sans-serif'
  },

  qr: {
    baseUrl: 'https://dalenziafest.in/#verify',
    errorCorrectionLevel: 'Q',
    margin: 3,
    box: {
      left: 677,
      top: 111,
      width: 206,
      height: 206
    },
    formatUrl: (chestNo, studentId) => 
      `https://dalenziafest.in/#verify?chest=${encodeURIComponent(chestNo || '')}&id=${encodeURIComponent(studentId || '')}`
  },

  dynamicCoords: {
    name: {
      x: 159,
      y: 255,
      maxFontSize: 40,
      minFontSize: 24,
      color: '#FFFFFF',
      font: '"Montserrat", sans-serif',
      fontWeight: '800'
    },
    team: {
      centerX: 245,
      y: 285,
      fontSize: 16.5,
      color: '#1C1917',
      font: '"Montserrat", sans-serif',
      fontWeight: '800'
    },
    category: {
      centerX: 418.5,
      y: 285,
      fontSize: 14,
      subJuniorFontSize: 13,
      color: '#FFFFFF',
      font: '"Montserrat", sans-serif',
      fontWeight: '700'
    },
    chestNo: {
      centerX: 378,
      y: 334.5,
      fontSize: 38,
      color: '#FFFFFF',
      font: '"Montserrat", sans-serif',
      fontWeight: '900'
    }
  },

  assets: {
    masterTemplate: '/assets/brand/official_id_card_master_template.png',
    referenceImage: '/assets/brand/official_id_card_template_reference.jpg',
    darsLogo: '/assets/brand/dars_logo.png',
    nuevaEraLogo: '/assets/brand/official_nueva_era_reverse_white.png'
  },

  sheets: {
    A3_PORTRAIT: {
      id: 'a3_portrait',
      name: 'A3 Portrait (21 Cards)',
      pageWidthMm: 297,
      pageHeightMm: 420,
      columns: 3,
      rows: 7,
      cardsPerPage: 21,
      marginMm: 12,
      gapMm: 3
    },
    A3_LANDSCAPE: {
      id: 'a3_landscape',
      name: 'A3 Landscape (20 Cards)',
      pageWidthMm: 420,
      pageHeightMm: 297,
      columns: 4,
      rows: 5,
      cardsPerPage: 20,
      marginMm: 12,
      gapMm: 3
    },
    A4_PORTRAIT: {
      id: 'a4_portrait',
      name: 'A4 Portrait (10 Cards)',
      pageWidthMm: 210,
      pageHeightMm: 297,
      columns: 2,
      rows: 5,
      cardsPerPage: 10,
      marginMm: 10,
      gapMm: 3
    }
  }
};
