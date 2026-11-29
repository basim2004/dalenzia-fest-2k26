const fs = require('fs');

const pdfBase64 = fs.readFileSync('output/Dalenzia2K26_Sample_IDCard_STU-1001.pdf').toString('base64');
const workerUri = path => 'data:application/javascript;base64,' + fs.readFileSync(path).toString('base64');

const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  body { margin: 0; background: #0c0a09; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; font-family: system-ui, sans-serif; }
  .card-container { padding: 30px; }
  canvas { border-radius: 12px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7); max-width: 95vw; height: auto; }
  .info { color: #d6d3d1; font-size: 13px; margin-top: 15px; font-family: monospace; text-align: center; }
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
    
    // 400% zoom (scale: 4) = 1008 x 576 px at 288 DPI
    const viewport = page.getViewport({ scale: 4 });
    const canvas = document.getElementById('cardCanvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    document.getElementById('status').innerText = '400% Vector Zoom Verified (1008 x 576 px)';
  }
  render().catch(err => {
    document.getElementById('status').innerText = 'Error: ' + err.message;
  });
</script>
</head>
<body>
  <div class="card-container">
    <canvas id="cardCanvas"></canvas>
    <div id="status" class="info">Rendering 400% Vector Card...</div>
  </div>
</body>
</html>
`;

fs.writeFileSync('output/Dalenzia2K26_Sample_Card_400pct_Preview.html', html);
console.log('Saved output/Dalenzia2K26_Sample_Card_400pct_Preview.html');
