// The Air arena: islands floating in the evening sky. One character = one 32x32 tile. Edit the picture below to change the map.
//   ~  open sky (you can fall)   .  island ground   =  stone bridge, never breaks   G  gate (one opens when the stage timer runs out)
//   1  wooden bridge that falls when stage 2 starts     2  wooden bridge that falls when stage 3 starts     #  edge of the map
//   R  stone pillar (solid)      B  flat stone circle (only looks, you can walk on it)     V  whirl of wind (monsters come out here)
// Layout: one big island in the middle and six round it. The stone bridges alone join every island and every gate, so you can
// always walk everywhere; the wooden ones are short cuts that you lose. An island's real edge is a smooth line drawn from these
// tiles (`airMap` in index.html), so it is a little rounder than the picture.
// Every row must be 50 characters, and the edge must stay '#' or gate. Keep whirls on all sides: monsters only use the ones
// you can't see right now. Test after a change: node tools/arena_tests.js Air
// start = the tile you begin on [column, row]. air = true turns on the rules for bridges, wind and falling.
window.ARENAS = window.ARENAS || {};
window.ARENAS.cloud = {
  tile: 32, start: [25, 19], air: true,
  grid: [
    '#######################GGGG#######################',
    '#~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~......~~~~~~~~~........~~~~~~~~~......~~~~~#',
    '#~~~~........~~~~~~~..V.......~~~~~~~........~~~~#',
    '#~~~.........R~1111............====~.V........~~~#',
    '#~~....R.......1111~..........~====......R.....~~#',
    '#~~..V.........~~~~~~........~~====.........V..~~#',
    '#~~~........V.~~~~~~~~~====~~~~~~~~~R.........~~~#',
    '#~~~~........~~~~~~~~~~====~~~~~~~~~~........~~~~#',
    '#~~~~~......~~~~~~~............~~~~~~~......~~~~~#',
    '#~~~~22~~~===~~~~~..R........R..~~~~~~11~~~22~~~~#',
    '#~~~~22~~~===~~~~................~~~~~11~~~22~~~~#',
    '#~~~~22~~~===~~~..R............R..~~~~11~~~22~~~~#',
    '#~~~~22~~~===~~....................~~~11~~~22~~~~#',
    'G==============....................==============G',
    'G==============........BBBB.....V..==============G',
    'G==============..V.....BBBB........==============G',
    'G==============....................==============G',
    '#~~~~22~~~11~~~....................~~===~~~22~~~~#',
    '#~~~~22~~~11~~~~..R............R..~~~===~~~22~~~~#',
    '#~~~~22~~~11~~~~~................~~~~===~~~22~~~~#',
    '#~~~~22~~~11~~~~~~..R........R..~~~~~===~~~22~~~~#',
    '#~~~~~......~~~~~~~............~~~~~~~......~~~~~#',
    '#~~~~........~~~~~~~~~~====~~~~~~~~~~........~~~~#',
    '#~~~.........R~~~~~~~~~====~~~~~~~~~.V........~~~#',
    '#~~..V.........====~~........~~~~~~.........V..~~#',
    '#~~.....R......====~..........~1111.......R....~~#',
    '#~~~........V.~====............1111~R.........~~~#',
    '#~~~~........~~~~~~~.......V..~~~~~~~........~~~~#',
    '#~~~~~......~~~~~~~~~........~~~~~~~~~......~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~~~~~#',
    '#######################GGGG#######################',
  ],
};
