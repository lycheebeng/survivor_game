// The Sea arena: a beach that floods. One character = one 32x32 tile. Edit the picture below to change the map.
//   #  reef wall     .  sand, always dry    =  wooden planks, always dry    ~  deep water, always wet
//   1  sand that floods in stage 2          2  sand that floods in stage 3
//   S  the wrecked ship (solid)   R  rock (solid)   P  palm (solid)   G  gate in the wall (one opens when the stage timer runs out)
//   V  bubbling spot in the deep water (monsters come up here)
// Layout: the ship is the landmark in the middle of its own island. Four plank roads lead from it to the gates and to
// four more islands. The water rises with every stage: about a quarter of the map is under water in stage 1, over half in
// stage 3. You are slow in water and sharks hunt there; the planks, the ship's island and the island tops stay dry.
// Every row must be 50 characters, and the edge must stay wall or gate. Keep bubbling spots on all sides: monsters
// only use the ones you can't see right now. The game checks this when it loads.
// start = the tile you begin on [column, row]. sea = true turns on the water rules.
window.ARENAS = window.ARENAS || {};
window.ARENAS.sea = {
  tile: 32,
  start: [25, 21],
  sea: true,
  grid: [
    '#######################GGGG#######################',
    '#~~~~~~~~~~~~~V~~~~~~~~====~~~~~~~~~V~~~~~~~~~~~~#',
    '#~~~V~~~~~~~~~~~~~~~~~~====~~~~~~~~~~~~~~~~~~V~~~#',
    '#~~~~~1111111111~~~~V~~====~~V~~1111122211111~~~~#',
    '#~~~1111222222111R~~~~~====~~~R111222222222111~~~#',
    '#~~11RR222222222111~~~~====~~~111222.....222111~~#',
    '#~~11222......22211~~~~====~~~1122.........2211~~#',
    '#~~1122..P.....============~~11122.......P.2211~~#',
    '#~~122.........============1111122.........2211~~#',
    '#~~1122........============2211122.........2211~~#',
    '#~~11222......222122222====222221222.....222111~~#',
    '#~V111222===22222222..........22222222===2211R~V~#',
    '#~~~11112===221222..............222112===1111~~~~#',
    '#~V~~~111===11222P...............P2211===11~~~~V~#',
    '#~~~~~~~1===1122..................2211===~~~~~~~~#',
    'G==============....SSSSSSSSSSSS....==============G',
    'G==============....SSSSSSSSSSSS....==============G',
    'G==============....SSSSSSSSSSSS....==============G',
    'G==============....SSSSSSSSSSSS....==============G',
    '#~~~~~~11===1122..................2211===1~~~~~~~#',
    '#~~~~1111===11222...............P22211===1111~~V~#',
    '#~V111122===221222..............222222===22111~~~#',
    '#~~1R2222===22222222..........22222222===222111~~#',
    '#~~1222.......222122222====22222122........2211~~#',
    '#~~122.........22111122============........2211~~#',
    '#~~22...........2211111============.........221~~#',
    '#~~122.P.......221111~~============........2211~~#',
    '#~~1222......P22211~~~~====~~~~1122.......P2211~~#',
    '#~~1122222.22222111~~~~====~~~~1112222..2222111~~#',
    '#~~111122222221111~RR~~====~~~~~11122222222111~~~#',
    '#~~~~11111111111~~~~V~~====~~V~~~R1111111111R~~~~#',
    '#~~~V~~~~~~~~V~~~~~~~~~====~~~~~~~~~~~~~~~~~~V~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~====~~~~~~~~~V~~~~~~~~~~~~#',
    '#######################GGGG#######################',
  ],
};
