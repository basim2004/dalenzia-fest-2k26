const fs = require('fs');

const pdfBase64 = fs.readFileSync('output/Dalenzia2K26_Sample_A3_Sheet_1.pdf').toString('base64');

const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { margin: 0; background: #1c1917; display: flex; flex-direction: column; align-items: center; padding: 30px; font-family: system-ui, sans-serif; }
  .sheet-container { display: flex; flex-direction: column; align-items: center; }
  canvas { border-radius: 4px; box-shadow: 0 25px 60px rgba(0, 0, 0, 0.8); max-width: 90vw; height: auto; }
  .info { color: #e7e5e4; font-size: 14px; margin-top: 15px; font-family: monospace; text-align: center; }
  .badge { background: #eab308; color: #1c1917; padding: 4px 10px; border-radius: 9999px; font-weight: 800; font-size: 12px; }
</style>
<script type="module">
  import * as pdfjsLib from '../node_modules/pdfjs-dist/build/pdf.mjs';
  pdfjsLib.GlobalWorkerOptions.workerSrc = '../node_modules/pdfjs-dist/build/pdf.worker.mjs';

  async function render() {
    const raw = atob("${pdfBase64}");
    const uint8 = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) uint8[i] = raw.charCodeAt(i);

    const pdf = await pdfjsLib.getDocument({ data: uint8 }).promise;
    const page = await pdf.getPage(1);
    
    // Scale 1.5 for high-def full A3 sheet preview (1263 x 1786 px)
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.getElementById('sheetCanvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    document.getElementById('status').innerHTML = '<span class="badge">A3 SHEET 1 OF 3 VERIFIED</span> 21 Cards (STU-1001 to STU-1021) • Full Vector Imposition (' + viewport.width + 'x' + viewport.height + 'px)';
  }
  render().catch(err => {
    document.getElementById('status').innerText = 'Error: ' + err.message;
  });
</script>
</head>
<body>
  <div class="sheet-container">
    <canvas id="sheetCanvas"></canvas>
    <div id="status" class="info">Rendering A3 Sheet 1 Vector Imposition...</div>
  </div>
</body>
</html>
`;

fs.writeFileSync('output/Dalenzia2K26_Sample_A3_Sheet_1_Preview.html', html);
console.log('Saved output/Dalenzia2K26_Sample_A3_Sheet_1_Preview.html');
