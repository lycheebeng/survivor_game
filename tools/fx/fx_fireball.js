const { preview } = require('./pix');
const BALL = {4:'...DDDD',5:'.DRRRRRD',6:'RROOOOORD',7:'OOYYYWWORD',8:'OYYYWWWORD',9:'ROOYYYORD',10:'.DRRRRRD',11:'...DDDD'};
const TAILS = [
  {5:'..........R..',6:'....D..RR.RRR',7:'D.DRR.RRROOOO',8:'.DDRRRROOOOOO',9:'...D..RRR.RRR',10:'.......R.....'},
  {6:'..D...R..RRRR',7:'...DDRRRROOOO',8:'D.D.RRRROOOOO',9:'....D.R.RRRRR',10:'..........R..'},
  {5:'........R....',6:'.D..DRR..RRRR',7:'..DDRRRROOOOO',8:'.D.DDRRRROOOO',9:'......D..RRRR'},
];
const g = rows => [...Array(16)].map((_, r) => (rows[r] || '').padEnd(16, '.'));
preview('preview_fireball.png', { fireball: {
  anim: TAILS.map(t => [...Array(16)].map((_, r) => ((t[r] || '').padEnd(13, '.') + (BALL[r] || '')).padEnd(24, '.'))),
  hit: [g({3:'.......Y',4:'...O..OYO..O',5:'.....OYWYO',6:'....OYWWWYO',7:'..YOYWWWWWYOY',8:'....OYWWWYO',9:'.....OYWYO',10:'...O..OYO..O',11:'.......Y'}),
        g({2:'.......R',4:'..O......R',5:'.....Y',7:'.R..Y...Y..O',9:'....O....Y',11:'..R......O',12:'.......R'})],
}});
