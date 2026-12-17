// npm run card  -> writes test-card.png so you can look at the welcome picture
const fs = require('fs');
const { welcomeCard } = require('./card');
(async () => {
  const names = ['YungShiestyy', 'x_MegaLongUsername_Of_Doom_x'];
  for (let i = 0; i < names.length; i++) {
    const buf = await welcomeCard({ name: names[i], number: 128 + i });
    fs.writeFileSync(i ? 'test-card-long.png' : 'test-card.png', buf);
  }
  console.log('ok');
})();
