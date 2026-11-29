const http = require('http');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const server = http.createServer((req, res) => {
  let file = req.url.split('?')[0];
  if (file === '/') file = '/output/render_test.html';
  const filePath = path.join(process.cwd(), file);
  if (fs.existsSync(filePath)) {
    if (file.endsWith('.html')) res.setHeader('Content-Type', 'text/html');
    else if (file.endsWith('.js') || file.endsWith('.mjs')) res.setHeader('Content-Type', 'application/javascript');
    else if (file.endsWith('.pdf')) res.setHeader('Content-Type', 'application/pdf');
    else res.setHeader('Content-Type', 'application/octet-stream');
    res.end(fs.readFileSync(filePath));
  } else {
    res.statusCode = 404;
    res.end('Not found');
  }
});

server.listen(4567, () => {
  console.log('Server started on 4567');
  try {
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    const cmd = `"${chromePath}" --headless=new --screenshot=output/sample_card_vector_400pct.png --window-size=1150,800 --virtual-time-budget=6000 http://localhost:4567/output/render_test.html`;
    execSync(cmd, { stdio: 'inherit' });
    console.log('Screenshot capture succeeded!');
  } catch (err) {
    console.error('Capture error:', err.message);
  } finally {
    server.close();
  }
});
