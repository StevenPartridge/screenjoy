// Small stencils of signed light. Spaces leave the stream alone, dots and
// dashes shade it, and the other marks retain increasing amounts of light.
// None of these characters are drawn to the screen.
const tones: Record<string, number> = {
  " ": 0, ".": -0.45, "-": -1, ":": 0.25, "+": 0.55, "*": 0.8, "#": 1,
};

function stencil(height: number, sketch: string) {
  const rows = sketch.split("\n").map(line => " " + line + " ");
  const width = Math.max(...rows.map(line => line.length));
  const data = new Float32Array(width * rows.length);
  rows.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) data[y * width + x] = tones[line[x]];
  });
  return { height, width, rows: rows.length, data };
}

const rabbit = stencil(0.64, `
            ...   ...
           .-*-. .-*-.
           .-##-.-##-.
            -*#*--##-.
            .+##--#*-.
             -##+-#*-
             .+#+*#*..
             .-####**-.
            .-*#######-.
            .-###**--##-.
             -###*+.-*##-.
           .-+####***##*-.
         .--*######*+--..
       .--*######*+---.
      .-+######***+-.
     .-+####******#-.
    .-*####**+***##-.
    .-###*++:++**##-.
  .-.*##**+::.+*##*-.
 .-##*##**+:.--*##-.
 .-##*##***+---+##-.
  .--+########+-*##+.
    .-----------.---.
      .........   ..
`);

const face = stencil(0.86, `
           ........
        .------------.
      .--...:::::...--.
     .-..:++*****++:.--.
    .--:+**#######*+:.--.
    .-:+*########**+:.--.
    .-+*####****++::..--.
    .-+****++::::.....--.
    .-+::.....:+:.....--.
    +----------++--------+
    +----------**--------+
    :-.-------*##-------.:
    .:+.-----+*##+.---..:
     .**++++:*###*::..-.
     .+###**+*###*++:.-.
      :*##*+:-..--::..-
      .+**::+*****+..-.
       :++:--------..-
       .+*++****++:.-.
        :**+:...::.-.
       .-+*######*--.
      .---.+****+----.
    .--.**--...---.**--.
  .----.+##*----.##*----.
.-------.+###--*##+-------.
   .-----.*#----#*-----.
      ...--+----+--..
           .----.
`);

const figure = stencil(0.8, `
        .:++:.
       :*----*:
       +-----++
       :-----*:
        +---*:
      .*:---:*:
    :*##+----*#*:
   :#*---------+#:
   +#-----------#*
   *+-----------+#
   #-----..------#
  :#-------------*:
  ++--+-------*--+:
  *:-:*-------#:--+
  *--++-------+#--+
  +--*---------*--+
  :--*---------*:--
   .*----------++.
   :+-----------#:
   *-----:------*+
  :#-----+-------*:
  *-----:*-------*+
 :#-----+#---*----*:
 ++--:--*#---*+----*:
 :--:---##---:+*----+:
  . *--+**+--+ .::...:
    :--*::*--+
    +--*  +--*
   +---:  :---*:
   ....    .....
`);

const eye = stencil(0.63, `
       ..............
    ..---::+++++::---..
   ..:+***+++++++***+:..
  .:+*+::--------::+**+:.
 .:*+::-+*#####**-..:*##+.
.:*++:-+##**--*#*+-..:+*#*:
:*#+::+##*-----###+:::++*#*:
:+**+++#*---:---*#+:.:+**+:
 .-+*++#*-------*#*::+**-.
  .-+*++**-----*#*++**+-.
    .-+*:+*###**+:**+-.
      .-+***+++***+-.
        ..------..
`);

const moth = stencil(0.61, `
 .---...             ...---.
 .-####*+..       ..+*####-.
  -*****##*+.   .+*##*****-
  .+*---**##+: :+##**---*+.
   -*--#--*##***##*--#--*-
   .+*---*++**#**++*---*+.
    -+**#**+--#--+**#**+-
     .-++++--*#*--++++-.
       .---+**#**+---.
     .-+*##*+-#-+*##*+-.
    .-**--*++-#-++*--**-.
    .+#-+--+*:#:*+--+-#+.
     -**-+*#+.#.+#*+-**-
     .-+###*. : .*###+-.
      .-+#+.     .+#+-.
        .+.       .+.
`);

const fox = stencil(0.59, `
 .-.                 .-.
 -#*-.             .-*#-
 -###+-.         .-+###-
 -#--##*+-------+*##--#-
 -#*--+###########*--*#-
 .*#+-+#**+###+**#+-+#*.
 .+####*+--*#*--+*####+.
 .+*+---*+-*#*-+*---+*+.
 :##-----+*###*+-----##:
 +###*-----*#*-----*###+
 -*##**##--*#*--##**##*-
 .-+*###*+*###*+*###*+-.
   .-+**++*###*++**+-.
     .-+*+*###*+*+-.
       .-**---**-.
         .-+*+-.
`);

const stencils = { rabbit, face, figure, eye, moth, fox };
export type Picture = keyof typeof stencils;

export function lightField(kind: Picture, seed: number, width: number, height: number) {
  const map = stencils[kind];
  const pitch = Math.min(height * map.height / map.rows, width * 0.87 / map.width);
  const room = width - map.width * pitch;
  const left = room * (0.18 + 0.64 * (seed & 255) / 255);
  const top = (height - map.rows * pitch) * (0.32 + 0.4 * ((seed >>> 8) & 255) / 255);

  // Interpolate between samples so even a lane moving through the camera
  // can cross a shadow without snapping from one shade to the next.
  return (x: number, y: number) => {
    const u = (x - left) / pitch;
    const v = (y - top) / pitch;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || i >= map.width - 1 || j < 0 || j >= map.rows - 1) return 0;
    const k = j * map.width + i;
    const d = map.data;
    const a = d[k] + (d[k + 1] - d[k]) * (u - i);
    const b = d[k + map.width] + (d[k + map.width + 1] - d[k + map.width]) * (u - i);
    return a + (b - a) * (v - j);
  };
}
