// The backstage corridor: where you walk after each stage. One character = one 32x32 tile, like maps/volcano.js.
//   #  wall     .  floor     -  red carpet     G  the door to the next stage
//   A  the element shrine (solid)     e  its pad on the floor: step on it to pick an element
//   T  the shop stall (solid)         s  its pad: step on it to open the shop
// Keep each pad as tall as the corridor, so nobody can walk past it, and keep the order: shrine, shop, door.
// start = the tile you begin on [column, row].
window.ARENAS = window.ARENAS || {};
window.ARENAS.backstage = {
  tile: 32,
  start: [4, 10],
  grid: [
    '##################################',
    '##################################',
    '##################################',
    '##################################',
    '##################################',
    '############AAA#######TTT#########',
    '############AAA#######TTT#########',
    '############AAA#######TTT#########',
    '###.........eee.......sss........#',
    '###---------eee-------sss--------G',
    '###---------eee-------sss--------G',
    '###---------eee-------sss--------G',
    '###.........eee.......sss........#',
    '##################################',
    '##################################',
    '##################################',
    '##################################',
    '##################################',
    '##################################',
  ],
};
