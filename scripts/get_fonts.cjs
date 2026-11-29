const fs = require('fs');

async function getFont(url, dest) {
  const res = await fetch(url);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  console.log('Saved', dest, buf.length);
}

async function main() {
  if (!fs.existsSync('asset/fonts')) fs.mkdirSync('asset/fonts', { recursive: true });
  // Query Google Fonts API with non-woff2 user agent to get TTF
  const weights = [
    { name: 'Montserrat-ExtraBold.ttf', w: 800 },
    { name: 'Montserrat-SemiBold.ttf', w: 600 },
    { name: 'Montserrat-Bold.ttf', w: 700 },
    { name: 'Montserrat-Regular.ttf', w: 400 }
  ];

  for (const item of weights) {
    const cssRes = await fetch(`https://fonts.googleapis.com/css2?family=Montserrat:wght@${item.w}`, {
      headers: {
        // Old browser user-agent causes Google Fonts to serve true TTF
        'User-Agent': 'Mozilla/5.0 (Windows NT 6.1; WOW64; Trident/7.0; AS; rv:11.0) like Gecko'
      }
    });
    const css = await cssRes.text();
    const urlMatch = css.match(/src:\s*url\((https:\/\/[^)]+)\)/);
    if (urlMatch) {
      await getFont(urlMatch[1], `asset/fonts/${item.name}`);
    } else {
      console.log('No URL match for', item.name, css);
    }
  }
}

main().catch(console.error);
